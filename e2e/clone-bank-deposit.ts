/**
 * Script clone MISA Bank Deposit — TỐI ƯU TOKEN
 * Chỉ trích xuất: bố cục vùng, danh sách fields (tên + vị trí + thứ tự), buttons (tên)
 * Bỏ qua: style, className, header, sidebar, navigation, ảnh chụp cho AI
 */
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { writeAnalysisFiles } from './clone-analysis-writer.js';

const CONFIG = {
  targetUrl: 'https://actasp.misa.vn/app/BA/BADepositWithdraw/BADepositWithdrawList/Deposit',
  outputDir: 'exports/clone-results/bank-deposit',
  authFile: 'exports/clone-results/bank-deposit/auth.json',
  viewport: { width: 1440, height: 900 },
};

function waitForEnter(prompt: string): Promise<void> {
  console.log('\n' + prompt);
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once('data', () => { process.stdin.pause(); resolve(); });
  });
}

function isLoginUrl(url: string): boolean {
  return url.includes('/login') || url.includes('/auth') || url.includes('/signin') || url.includes('/id/');
}

/** Kiểm tra trang đã đúng target chưa */
function isTargetPage(url: string): boolean {
  return url.includes('/BADepositWithdraw') || url.includes('/BADeposit');
}

/** Kiểm tra trang đã load đúng chưa bằng DOM element */
async function isPageReady(page: any): Promise<boolean> {
  return page.evaluate(`
    (function() {
      return !!(document.querySelector('.ms-table-viewer') ||
                 document.querySelector('table tbody') ||
                 document.querySelector('[class*="table"] tbody'));
    })()
  `).catch(() => false);
}

// ================================================================
// TRÍCH XUẤT TỐI ƯU — CHỈ LẤY THỨ THIẾT YẾU
// ================================================================

/** Chỉ lấy field có kích thước thực (>20px) và label ý nghĩa */
const EXTRACT_FIELDS_MINIMAL = `
(function() {
  var fs = [];
  document.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    var label = '', id = el.id;
    if (id) { var lbl = document.querySelector('label[for="' + id + '"]'); if (lbl) label = lbl.textContent.trim(); }
    if (!label) {
      var p = el.closest('td,.field,.form-group,.form-item,[class*="field"],[class*="row"],.ms-field');
      if (p) { var lbl = p.querySelector('label,.label,[class*="label"],[class*="title"]'); if (lbl) label = lbl.textContent.trim(); }
    }
    if (!label) { var prev = el.previousElementSibling; if (prev && prev.tagName==='LABEL') label = prev.textContent.trim(); }
    if (!label) label = el.getAttribute('placeholder') || el.getAttribute('aria-label') || '';
    if (!label && el.type === 'checkbox') label = el.name || 'checkbox';
    fs.push({
      l: label.substring(0, 60),
      t: el.getAttribute('type') || 'text',
      r: el.hasAttribute('required') ? 1 : 0,
      ro: (el.readOnly || el.getAttribute('aria-readonly')==='true') ? 1 : 0,
      ph: (el.getAttribute('placeholder') || '').substring(0, 40),
      y: Math.round(r.top),
      x: Math.round(r.left)
    });
  });
  fs.sort(function(a,b) { return Math.abs(a.y-b.y)<25 ? a.x-b.x : a.y-b.y; });
  return fs;
})()`;

/** Chỉ lấy text và vị trí button */
const EXTRACT_BUTTONS_MINIMAL = `
(function() {
  var results = [];
  document.querySelectorAll('button,[role="button"]').forEach(function(el) {
    var t = (el.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'');
    var aria = el.getAttribute('aria-label')||'';
    var txt = t || aria;
    if (!txt || txt.length>60) return;
    var r = el.getBoundingClientRect();
    if (r.width<10 || r.height<10) return;
    results.push({ t: txt, y: Math.round(r.top), x: Math.round(r.left) });
  });
  results.sort(function(a,b) { return a.y-b.y || a.x-b.x; });
  return results;
})()`;

/** Chỉ lấy text của tabs */
const EXTRACT_TABS_MINIMAL = `
(function() {
  var tabs=[];
  document.querySelectorAll('[role="tab"],.tab,[class*="tab-item"],[class*="tab-btn"],.ms-tabs-btn').forEach(function(el){
    var t=(el.textContent||'').trim();
    if(t && tabs.indexOf(t)===-1) tabs.push(t);
  });
  return tabs;
})()`;

/** Trích bảng: chỉ tên cột */
const EXTRACT_TABLE_MINIMAL = `
(function() {
  function extractGrid(hSel, rSel, cSel, ctx) {
    var hdrs=[];
    (ctx||document).querySelectorAll(hSel).forEach(function(h){
      var t=(h.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'').trim();
      if(t) hdrs.push(t);
    });
    if(!hdrs.length) return null;
    var cnt=0;
    (ctx||document).querySelectorAll(rSel).forEach(function(row){
      if(row.querySelector('th,[role="columnheader"]')) return;
      cnt++;
    });
    return { cols: hdrs, rows: cnt };
  }
  var mt=document.querySelector('.ms-table-viewer');
  if(mt){ var r=extractGrid('.ms-th-viewer','.ms-tbody-viewer tr, tbody tr','td,.ms-td-viewer',mt); if(r){ r.type='MISA'; return r; } }
  var r=extractGrid('thead th','tbody tr','td'); if(r&&r.cols.length){ r.type='HTML'; return r; }
  r=extractGrid('[role="columnheader"]','[role="row"]','[role="gridcell"],td'); if(r&&r.cols.length){ r.type='ARIA'; return r; }
  return null;
})()`;

async function main() {
  for (const sub of ['screenshots', 'analysis', 'raw']) {
    mkdirSync(join(CONFIG.outputDir, sub), { recursive: true });
  }

  // === SESSION ===
  let storageState: any = undefined;
  let needLogin = true;
  if (existsSync(CONFIG.authFile)) {
    console.log('🔑 Thử session cũ...');
    try {
      const tb = await chromium.launch({ headless: false });
      const tc = await tb.newContext({ viewport: CONFIG.viewport, locale: 'vi-VN', storageState: CONFIG.authFile });
      const tp = await tc.newPage();
      await tp.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 15_000 });
      await tp.waitForTimeout(3000);
      if (isLoginUrl(tp.url())) {
        console.log('⚠️ Session hết hạn, xóa.');
        unlinkSync(CONFIG.authFile);
      } else {
        console.log('✅ Session còn hiệu lực!');
        needLogin = false;
        await tc.storageState({ path: CONFIG.authFile });
        console.log('💾 Đã cập nhật session.');
      }
      await tb.close();
    } catch (e) {
      console.log('⚠️ Lỗi session cũ:', (e as Error).message);
      if (existsSync(CONFIG.authFile)) unlinkSync(CONFIG.authFile);
    }
  }

  // === MỞ BROWSER ===
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: CONFIG.viewport, locale: 'vi-VN', storageState });
  const page = await context.newPage();

  // === BẮT API (chỉ URL + method) ===
  const apiList: { m: string; u: string }[] = [];
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/') || u.includes('/odata/') || u.includes('/Services/') || u.includes('/v2/')) {
      apiList.push({ m: req.method(), u });
    }
  });

  console.log(`🌐 Mở: ${CONFIG.targetUrl}`);
  await page.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(5000);
  console.log(`   URL hiện tại: ${page.url()}`);

  // === KIỂM TRA & ĐĂNG NHẬP NẾU CẦN ===
  let currentUrl = page.url();
  const isTarget = isTargetPage(currentUrl);

  if (needLogin || isLoginUrl(currentUrl) || !isTarget) {
    if (!needLogin && !isLoginUrl(currentUrl) && !isTarget) {
      console.log('⚠️ Session hợp lệ nhưng redirect sang trang khác.');
      console.log(`   Đang ở: ${currentUrl}`);
      console.log('   Cần điều hướng thủ công đến trang Thu tiền.');
    } else if (needLogin) {
      console.log('🔐 Cần đăng nhập.');
    }
    await waitForEnter('⏳ Đăng nhập + điều hướng đến trang Thu tiền (BADepositWithdrawList/Deposit) → BẤM ENTER...');

    await page.waitForTimeout(3000);
    currentUrl = page.url();
    console.log(`   URL sau ENTER: ${currentUrl}`);

    // Nếu vẫn không đúng trang, thử navigate lại
    if (!isTargetPage(currentUrl)) {
      console.log('   🔄 Thử navigate lại đến URL đích...');
      await page.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.waitForTimeout(5000);
      currentUrl = page.url();
      console.log(`   URL sau navigate: ${currentUrl}`);
      
      if (!isTargetPage(currentUrl)) {
        console.log('   ⚠️ Vẫn không vào được trang đích. Tiếp tục với trang hiện tại...');
      }
    }

    await context.storageState({ path: CONFIG.authFile });
    console.log('💾 Đã lưu session.');
  } else {
    console.log('✅ Trang đích đã sẵn sàng!');
  }

  console.log('✅ Bắt đầu quét UI (tối ưu)...\n');

  // Polyfill cho tsx/esbuild
  await page.addInitScript(`
    if(typeof __name==='undefined') var __name=function(t,v){return t;};
    if(typeof __defProp==='undefined') var __defProp=Object.defineProperty;
    if(typeof __esm==='undefined') var __esm=function(fn,res){return function(){return fn&&(res=fn(fn=0)),res;};};
  `);

  // === CHỈ CHỤP 1 ẢNH FULLPAGE (để user xem, không dùng cho AI) ===
  await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'fullpage.png'), fullPage: true });
  console.log('📸 Đã chụp fullpage (để tham khảo)');

  // === TRÍCH XUẤT DỮ LIỆU TỐI ƯU ===
  const finalUrl = page.url();
  console.log(`   📍 URL cuối: ${finalUrl}`);

  // 1. Fields (phân vùng: filter vs form vs table)
  const allFieldsRaw: any[] = await page.evaluate(EXTRACT_FIELDS_MINIMAL);

  // Phân loại fields theo vị trí: filter thường ở top (<150px từ đỉnh viewport)
  const FILTER_Y_MAX = 150;
  const filterFields = allFieldsRaw.filter(f => f.y < FILTER_Y_MAX);
  const formFields = allFieldsRaw.filter(f => f.y >= FILTER_Y_MAX);

  // 2. Table (deduplicate columns)
  const tableRaw = await page.evaluate(EXTRACT_TABLE_MINIMAL);
  let table: any = null;
  if (tableRaw && tableRaw.cols) {
    // Dedup: loại bỏ cột trùng liên tiếp
    const deduped: string[] = [];
    for (const c of tableRaw.cols) {
      if (c !== deduped[deduped.length - 1]) deduped.push(c);
    }
    table = { cols: deduped, rows: tableRaw.rows, type: tableRaw.type };
  }

  // 3. Buttons
  const buttons = await page.evaluate(EXTRACT_BUTTONS_MINIMAL);

  // 4. Tabs
  const tabs = await page.evaluate(EXTRACT_TABS_MINIMAL);

  // === TẠO BỐ CỤC TỐI ƯU (chỉ layout regions) ===
  const layoutRegions = await page.evaluate(`
    (function() {
      var regions = {};
      var h = document.querySelector('.header,.page-header,.toolbar,[class*="header"]');
      if (h) { var r = h.getBoundingClientRect(); regions.header = { y: Math.round(r.top), h: Math.round(r.height) }; }
      var f = document.querySelector('[class*="filter"],[class*="search"]');
      if (f) { var r = f.getBoundingClientRect(); regions.filter = { y: Math.round(r.top), h: Math.round(r.height) }; }
      var t = document.querySelector('table,.ms-table-viewer,[class*="table"],[class*="grid"]');
      if (t) { var r = t.getBoundingClientRect(); regions.table = { y: Math.round(r.top), h: Math.round(r.height) }; }
      var p = document.querySelector('[class*="pagination"],[class*="pager"]');
      if (p) { var r = p.getBoundingClientRect(); regions.pagination = { y: Math.round(r.top), h: Math.round(r.height) }; }
      return regions;
    })()
  `);

  // === TỔNG HỢP MASTER PAGE ===
  const masterOutput = {
    url: page.url(),
    title: (await page.title()).substring(0, 100),
    layout: layoutRegions,
    filterFields: filterFields.map(f => ({ l: f.l, t: f.t, ph: f.ph, ro: f.ro })),
    table: table ? { cols: table.cols, rows: table.rows, type: table.type } : null,
    buttons: buttons.map(b => b.t),
    tabs: tabs,
  };

  writeFileSync(join(CONFIG.outputDir, 'raw', 'page-snapshot.json'), JSON.stringify(masterOutput, null, 2));
  writeFileSync(join(CONFIG.outputDir, 'analysis', 'api-list.json'), JSON.stringify(apiList, null, 2));

  console.log(`📋 Master Page:`);
  console.log(`   Bố cục: ${Object.keys(layoutRegions).join(', ')}`);
  console.log(`   Filter fields: ${filterFields.length}`);
  console.log(`   Form fields: ${formFields.length}`);
  console.log(`   Table: ${table ? table.cols.length + ' cols x ' + table.rows + ' rows' : 'none'}`);
  console.log(`   Buttons: ${buttons.length}`);
  console.log(`   Tabs: ${tabs.length}`);

  // ================================================================
  // === PHASE 2: CLONE FORM SUB-PAGE ===
  // ================================================================
  console.log('\n🔍 Tìm nút "Thêm" để mở form...');
  const masterUrl = page.url();

  const addBtnSel = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm"):not(:has-text("nhanh"))',
  ];

  let clicked = false;
  let formOutput: any = undefined;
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
    const isSubPage = newUrl !== masterUrl;

    if (isSubPage) {
      console.log(`   🔀 Sub-page: ${newUrl}`);
      await page.waitForTimeout(2000);

      // Chụp ảnh sub-page (để user xem)
      await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'form-subpage.png'), fullPage: true });

      const subFields = await page.evaluate(EXTRACT_FIELDS_MINIMAL);
      const subButtons = await page.evaluate(EXTRACT_BUTTONS_MINIMAL);
      const subTabs = await page.evaluate(EXTRACT_TABS_MINIMAL);
      const subTable = await page.evaluate(EXTRACT_TABLE_MINIMAL);

      // Phân vùng fields trên form
      const FORM_HEADER_Y = 300;
      const formHeaderFields = subFields.filter(f => f.y < FORM_HEADER_Y);
      const formTableFields = subFields.filter(f => f.y >= FORM_HEADER_Y);

      formOutput = {
        type: 'sub-page',
        url: newUrl,
        fields: subFields.map(f => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
        formHeaderFields: formHeaderFields.map(f => ({ l: f.l, t: f.t, r: f.r })),
        buttons: subButtons.map(b => b.t),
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

  // ================================================================
  // === SINH FILE PHÂN TÍCH MARKDOWN (cho DeepSeek không đọc được ảnh) ===
  // ================================================================
  writeAnalysisFiles(CONFIG.outputDir, masterOutput, formOutput, apiList, page.url());

  // === TỔNG KẾT ===
  const totalSize = new TextEncoder().encode(
    JSON.stringify(masterOutput) + JSON.stringify(apiList)
  ).length;
  console.log(`\n✅ HOÀN THÀNH!`);
  console.log(`   📄 Kích thước output: ~${(totalSize / 1024).toFixed(1)}KB (đã tối ưu)`);
  console.log(`   📝 Đã sinh 5 file phân tích .md cho DeepSeek trong analysis/`);

  await browser.close();
  console.log('🔒 Browser đã đóng.');
}

main().catch((e) => { console.error('💥 Lỗi:', e); process.exit(1); });
