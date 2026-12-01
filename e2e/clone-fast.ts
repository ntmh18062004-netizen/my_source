/**
 * Clone script — ATTACH VÀO DAEMON (không mở browser mới)
 * Yêu cầu: daemon đang chạy (npx tsx e2e/playwright-daemon.ts)
 * 
 * Cách dùng:
 *   1. Chạy daemon 1 lần: npx tsx e2e/playwright-daemon.ts
 *   2. Chạy clone bao nhiêu lần tùy ý: npx tsx e2e/clone-fast.ts
 *   3. Browser không bao giờ đóng, session không bao giờ mất
 */
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const CONFIG = {
  daemonCdp: 'http://localhost:9222',
  targetUrl: process.env.CLONE_URL || 'https://actasp.misa.vn/app/BA/BADepositWithdraw/BADepositWithdrawList/Deposit',
  outputDir: 'exports/clone-results/misa-deposit',
  viewport: { width: 1440, height: 900 },
};

// ================================================================
// TRÍCH XUẤT TỐI ƯU (chỉ label, type, vị trí — không style)
// ================================================================

const EXTRACT_FIELDS = `
(function(){
  var fs=[];
  document.querySelectorAll('input:not([type="hidden"]),select,textarea').forEach(function(el){
    var r=el.getBoundingClientRect();
    if(r.width<20||r.height<20) return;
    var label='',id=el.id;
    if(id){var lbl=document.querySelector('label[for="'+id+'"]');if(lbl)label=lbl.textContent.trim();}
    if(!label){var p=el.closest('td,.field,.form-group,.form-item,[class*="field"],[class*="row"],.ms-field');if(p){var lbl=p.querySelector('label,.label,[class*="label"],[class*="title"]');if(lbl)label=lbl.textContent.trim();}}
    if(!label){var prev=el.previousElementSibling;if(prev&&prev.tagName==='LABEL')label=prev.textContent.trim();}
    if(!label)label=el.getAttribute('placeholder')||el.getAttribute('aria-label')||'';
    fs.push({l:label.substring(0,60),t:el.getAttribute('type')||'text',r:el.hasAttribute('required')?1:0,ro:(el.readOnly||el.getAttribute('aria-readonly')==='true')?1:0,ph:(el.getAttribute('placeholder')||'').substring(0,40),y:Math.round(r.top),x:Math.round(r.left)});
  });
  fs.sort(function(a,b){return Math.abs(a.y-b.y)<25?a.x-b.x:a.y-b.y;});
  return fs;
})()`;

const EXTRACT_BUTTONS = `
(function(){
  var r=[];
  document.querySelectorAll('button,[role="button"]').forEach(function(el){
    var t=(el.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'');
    if(!t||t.length>60) return;
    var rect=el.getBoundingClientRect();
    if(rect.width<10||rect.height<10) return;
    r.push({t:t,y:Math.round(rect.top),x:Math.round(rect.left)});
  });
  r.sort(function(a,b){return a.y-b.y||a.x-b.x;});
  return r;
})()`;

const EXTRACT_TABLE = `
(function(){
  function g(hS,rS,cS,ctx){
    var h=[];(ctx||document).querySelectorAll(hS).forEach(function(e){var t=(e.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'').trim();if(t)h.push(t);});
    if(!h.length)return null;
    var c=0;(ctx||document).querySelectorAll(rS).forEach(function(row){if(!row.querySelector('th,[role="columnheader"]'))c++;});
    return{cols:h,rows:c};
  }
  var mt=document.querySelector('.ms-table-viewer');
  if(mt){var r=g('.ms-th-viewer','.ms-tbody-viewer tr, tbody tr','td,.ms-td-viewer',mt);if(r){r.type='MISA';return r;}}
  var r=g('thead th','tbody tr','td');if(r&&r.cols.length){r.type='HTML';return r;}
  r=g('[role="columnheader"]','[role="row"]','[role="gridcell"],td');if(r&&r.cols.length){r.type='ARIA';return r;}
  return null;
})()`;

const EXTRACT_TABS = `
(function(){
  var tabs=[];
  document.querySelectorAll('[role="tab"],.tab,[class*="tab-item"],[class*="tab-btn"],.ms-tabs-btn').forEach(function(el){
    var t=(el.textContent||'').trim();
    if(t&&tabs.indexOf(t)===-1)tabs.push(t);
  });
  return tabs;
})()`;

async function main() {
  for (const sub of ['screenshots', 'analysis', 'raw']) {
    mkdirSync(join(CONFIG.outputDir, sub), { recursive: true });
  }

  // === ATTACH VÀO DAEMON ===
  console.log(`🔗 Attach vào daemon: ${CONFIG.daemonCdp}...`);
  const browser = await chromium.connectOverCDP(CONFIG.daemonCdp);
  const defaultContext = browser.contexts()[0];
  const pages = defaultContext.pages();
  
  // Tìm page đang ở URL đích hoặc mở page mới
  let page = pages.find(p => p.url().includes('BADeposit')) || pages[0];
  if (!page) {
    page = await defaultContext.newPage();
  }
  
  console.log(`   📍 Page hiện tại: ${page.url()}`);

  // Nếu không đúng trang đích, thử navigate
  if (!page.url().includes('BADeposit')) {
    console.log(`   🔄 Navigate đến: ${CONFIG.targetUrl}`);
    await page.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 15_000 });
    await page.waitForTimeout(3000);
    console.log(`   📍 Sau navigate: ${page.url()}`);
  }

  // === BẮT API (từ page hiện tại) ===
  const apiList: { m: string; u: string }[] = [];
  const onReq = (req: any) => {
    const u = req.url();
    if (u.includes('/api/') || u.includes('/odata/') || u.includes('/Services/') || u.includes('/v2/')) {
      apiList.push({ m: req.method(), u });
    }
  };
  page.on('request', onReq);

  console.log('✅ Bắt đầu quét UI (attach mode)...\n');

  // === MASTER PAGE ===
  await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'fullpage.png'), fullPage: true });
  console.log('📸 Đã chụp fullpage');

  const allFields: any[] = await page.evaluate(EXTRACT_FIELDS);
  const filterFields = allFields.filter((f: any) => f.y < 150);
  const tableRaw = await page.evaluate(EXTRACT_TABLE);
  
  // Dedup table columns
  let table: any = null;
  if (tableRaw?.cols) {
    const deduped: string[] = [];
    for (const c of tableRaw.cols) {
      if (c !== deduped[deduped.length - 1]) deduped.push(c);
    }
    table = { cols: deduped, rows: tableRaw.rows, type: tableRaw.type };
  }

  const buttons = await page.evaluate(EXTRACT_BUTTONS);
  const tabs = await page.evaluate(EXTRACT_TABS);

  const masterUrl = page.url();

  // === OUTPUT MASTER ===
  const layoutRegions: any = {};
  const masterOutput = {
    url: masterUrl,
    title: (await page.title()).substring(0, 100),
    layout: layoutRegions,
    filterFields: filterFields.map((f: any) => ({ l: f.l, t: f.t, ph: f.ph })),
    table,
    buttons: buttons.map((b: any) => b.t),
    tabs,
  };

  writeFileSync(join(CONFIG.outputDir, 'raw', 'page-snapshot.json'), JSON.stringify(masterOutput, null, 2));
  writeFileSync(join(CONFIG.outputDir, 'analysis', 'api-list.json'), JSON.stringify(apiList, null, 2));

  console.log(`📋 Master: ${filterFields.length} filter fields, ${allFields.length - filterFields.length} form fields`);
  console.log(`📊 Table: ${table ? table.cols.length + ' cols x ' + table.rows + ' rows' : 'none'}`);
  console.log(`🔘 Buttons: ${buttons.length}`);
  console.log(`📑 Tabs: ${tabs.length}`);

  // ================================================================
  // === PHASE 2: CLONE FORM ===
  // ================================================================
  console.log('\n🔍 Tìm nút "Thêm"...');

  const addBtnSel = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm"):not(:has-text("nhanh"))',
  ];

  let clicked = false;
  for (const sel of addBtnSel) {
    try {
      const btn = page.locator(sel).first();
      if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
        const txt = ((await btn.textContent().catch(() => '')) || '').trim().substring(0, 40);
        console.log(`   🖱️ Bấm: "${txt}"`);
        await btn.click();
        clicked = true;
        break;
      }
    } catch { /* skip */ }
  }

  if (clicked) {
    await page.waitForTimeout(2000);
    const newUrl = page.url();

    if (newUrl !== masterUrl) {
      console.log(`   🔀 Sub-page: ${newUrl}`);
      await page.waitForTimeout(2000);

      await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'form-subpage.png'), fullPage: true });

      const subFields = await page.evaluate(EXTRACT_FIELDS);
      const subButtons = await page.evaluate(EXTRACT_BUTTONS);
      const subTabs = await page.evaluate(EXTRACT_TABS);
      const subTable = await page.evaluate(EXTRACT_TABLE);

      const formOutput = {
        type: 'sub-page',
        url: newUrl,
        fields: subFields.map((f: any) => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
        buttons: subButtons.map((b: any) => b.t),
        tabs: subTabs,
        table: subTable ? { cols: subTable.cols, rows: subTable.rows, type: subTable.type } : null,
      };

      writeFileSync(join(CONFIG.outputDir, 'raw', 'form-snapshot.json'), JSON.stringify(formOutput, null, 2));

      console.log(`   🪟 Form: ${subFields.length} fields, ${subButtons.length} buttons`);
      console.log(`   📑 Tabs: ${subTabs.join(', ')}`);
      console.log(`   📊 Table: ${subTable ? subTable.cols.length + ' cols x ' + subTable.rows + ' rows' : 'none'}`);

      await page.goBack();
      await page.waitForTimeout(1500);
      console.log('   ↩️ Đã quay lại Master Page');
    }
  } else {
    console.log('   ⚠️ Không tìm thấy nút Thêm.');
  }

  // Dọn dẹp listener
  page.off('request', onReq);

  // KHÔNG ĐÓNG BROWSER — daemon quản lý
  console.log(`\n✅ HOÀN THÀNH! Browser vẫn mở cho lần clone sau.`);
  console.log(`   📄 Output: ${CONFIG.outputDir}/raw/`);

  await browser.close(); // disconnectOverCDP, không đóng browser thật
}

main().catch((e) => { console.error('💥 Lỗi:', e); process.exit(1); });
