/**
 * Clone MISA — Template (Mẫu) — dùng làm tham khảo build màn hình
 * /tai-san/danh-muc/template
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';

const CONFIG = {
  targetUrl: 'https://amisapp.misa.vn/ams/template',
  outputDir: 'exports/clone-results/misa-template',
  authFile: 'exports/clone-results/auth.json',
  viewport: { width: 1440, height: 900 },
};

function isDaemonRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = createConnection({ port: 9222, host: '127.0.0.1' }, () => { sock.destroy(); resolve(true); });
    sock.on('error', () => resolve(false));
    sock.setTimeout(1000, () => { sock.destroy(); resolve(false); });
  });
}

async function connectToDaemon(): Promise<{ browser: Browser; context: BrowserContext; page: Page } | null> {
  try {
    const browser = await chromium.connectOverCDP('http://localhost:9222');
    const contexts = browser.contexts();
    if (contexts.length === 0) return null;
    const page = await contexts[0].newPage();
    console.log('✅ Đã connect daemon.');
    return { browser, context: contexts[0], page };
  } catch { return null; }
}

function isLoginUrl(url: string): boolean {
  return url.includes('/login') || url.includes('/auth') || url.includes('/signin') || url.includes('/id/');
}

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

const EXTRACT_TABS_MINIMAL = `
(function() {
  var tabs=[];
  document.querySelectorAll('[role="tab"],.tab,[class*="tab-item"],[class*="tab-btn"],.ms-tabs-btn').forEach(function(el){
    var t=(el.textContent||'').trim();
    if(t && tabs.indexOf(t)===-1) tabs.push(t);
  });
  return tabs;
})()`;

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

  let browser: Browser;
  let context: BrowserContext;
  let page: Page;
  let isDaemonMode = false;

  const daemonConn = await isDaemonRunning() ? await connectToDaemon() : null;

  if (daemonConn) {
    isDaemonMode = true;
    browser = daemonConn.browser;
    context = daemonConn.context;
    page = daemonConn.page;
  } else {
    console.log('⚠️ Daemon không chạy. Fallback: tự mở browser.');
    let storageState: any = undefined;
    if (existsSync(CONFIG.authFile)) {
      storageState = CONFIG.authFile;
    }
    browser = await chromium.launch({ headless: false });
    context = await browser.newContext({ viewport: CONFIG.viewport, locale: 'vi-VN', storageState });
    page = await context.newPage();
  }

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

  let currentUrl = page.url();
  if (isLoginUrl(currentUrl)) {
    console.log('⚠️ Session hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập trên browser daemon rồi chạy lại script.');
    await browser.close().catch(() => {});
    process.exit(1);
  }

  if (!isDaemonMode) {
    await context.storageState({ path: CONFIG.authFile });
  }

  await page.addInitScript(`
    if(typeof __name==='undefined') var __name=function(t,v){return t;};
    if(typeof __defProp==='undefined') var __defProp=Object.defineProperty;
    if(typeof __esm==='undefined') var __esm=function(fn,res){return function(){return fn&&(res=fn(fn=0)),res;};};
  `);

  await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'fullpage.png'), fullPage: true });
  console.log('📸 Đã chụp fullpage');

  const allFieldsRaw: any[] = await page.evaluate(EXTRACT_FIELDS_MINIMAL);
  const FILTER_Y_MAX = 150;
  const filterFields = allFieldsRaw.filter((f) => f.y < FILTER_Y_MAX);

  const tableRaw = await page.evaluate(EXTRACT_TABLE_MINIMAL);
  let table: any = null;
  if (tableRaw && tableRaw.cols) {
    const deduped: string[] = [];
    for (const c of tableRaw.cols) {
      if (c !== deduped[deduped.length - 1]) deduped.push(c);
    }
    table = { cols: deduped, rows: tableRaw.rows, type: tableRaw.type };
  }

  const buttons = await page.evaluate(EXTRACT_BUTTONS_MINIMAL);
  const tabs = await page.evaluate(EXTRACT_TABS_MINIMAL);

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

  const masterOutput = {
    url: page.url(),
    title: (await page.title()).substring(0, 100),
    layout: layoutRegions,
    filterFields: filterFields.map((f) => ({ l: f.l, t: f.t, ph: f.ph, ro: f.ro })),
    table: table ? { cols: table.cols, rows: table.rows, type: table.type } : null,
    buttons: buttons.map((b: any) => b.t),
    tabs,
  };

  writeFileSync(join(CONFIG.outputDir, 'raw', 'page-snapshot.json'), JSON.stringify(masterOutput, null, 2));
  writeFileSync(join(CONFIG.outputDir, 'analysis', 'api-list.json'), JSON.stringify(apiList, null, 2));

  console.log(`📋 Master Page:`);
  console.log(`   Bố cục: ${Object.keys(layoutRegions).join(', ')}`);
  console.log(`   Filter fields: ${filterFields.length}`);
  console.log(`   Table: ${table ? table.cols.length + ' cols x ' + table.rows + ' rows' : 'none'}`);
  console.log(`   Buttons: ${buttons.length}`);
  console.log(`   Tabs: ${tabs.length}`);

  console.log('\n🔍 Tìm nút "Thêm" để mở form...');
  const masterUrl = page.url();
  const addBtnSel = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm"):not(:has-text("nhanh"))',
    'button:has-text("Thêm")',
  ];

  let clicked = false;
  let formOutput: any = null;
  for (const sel of addBtnSel) {
    try {
      const btn = page.locator(sel).first();
      if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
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
      await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'form-subpage.png'), fullPage: true });

      const subFields = await page.evaluate(EXTRACT_FIELDS_MINIMAL);
      const subButtons = await page.evaluate(EXTRACT_BUTTONS_MINIMAL);
      const subTabs = await page.evaluate(EXTRACT_TABS_MINIMAL);
      const subTable = await page.evaluate(EXTRACT_TABLE_MINIMAL);

      formOutput = {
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
    } else {
      // Có thể là dialog (không đổi URL) — thử chụp + trích xuất luôn trên page hiện tại
      console.log('   🪟 Có thể mở dưới dạng dialog (URL không đổi) — chụp trạng thái hiện tại');
      await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'form-subpage.png'), fullPage: true });
      const subFields = await page.evaluate(EXTRACT_FIELDS_MINIMAL);
      const subButtons = await page.evaluate(EXTRACT_BUTTONS_MINIMAL);
      const subTabs = await page.evaluate(EXTRACT_TABS_MINIMAL);
      formOutput = {
        type: 'dialog-on-same-url',
        url: newUrl,
        fields: subFields.map((f: any) => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
        buttons: subButtons.map((b: any) => b.t),
        tabs: subTabs,
      };
      writeFileSync(join(CONFIG.outputDir, 'raw', 'form-snapshot.json'), JSON.stringify(formOutput, null, 2));
    }
  } else {
    console.log('   ⚠️ Không tìm thấy nút Thêm.');
  }

  const totalSize = new TextEncoder().encode(JSON.stringify(masterOutput) + JSON.stringify(apiList)).length;
  console.log(`\n✅ HOÀN THÀNH! ~${(totalSize / 1024).toFixed(1)}KB`);
  console.log('🔗 Browser vẫn mở (daemon quản lý).');
}

main().catch((e) => { console.error('💥 Lỗi:', e); process.exit(1); });
