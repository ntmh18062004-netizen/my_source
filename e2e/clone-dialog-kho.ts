/**
 * Clone Dialog "Thêm" — Kho (DIStock)
 *
 * Mục tiêu: Vào https://actasp.misa.vn/app/DI/DIStock → bấm "Thêm" → clone dialog/popup
 * Đầu ra: src/modules/KetoanApp/Docs/1.danh-muc/kho/
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';

const CONFIG = {
  targetUrl: 'https://actasp.misa.vn/app/DI/DIStock',
  outputDir: 'exports/clone-results/kho',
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
  return url.includes('/login') || url.includes('/auth') || url.includes('/signin');
}

// ── Extract scripts (chỉ trong dialog) ───────────────────────────────────────

const EXTRACT_DIALOG_FIELDS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var fs = [];
  scope.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    var label = '', id = el.id;
    if (id) { var lbl = scope.querySelector('label[for="' + id + '"]'); if (lbl) label = lbl.textContent.trim(); }
    if (!label) {
      var p = el.closest('td,.field,.form-group,.form-item,.row,.ms-field');
      if (p) { var lbl = p.querySelector('label,.label'); if (lbl) label = lbl.textContent.trim(); }
    }
    if (!label) label = el.getAttribute('placeholder') || '';
    fs.push({
      l: label.substring(0, 60),
      t: el.getAttribute('type') || 'text',
      r: el.hasAttribute('required') ? 1 : 0,
      ro: (el.readOnly || el.getAttribute('aria-readonly')==='true') ? 1 : 0,
      ph: (el.getAttribute('placeholder') || '').substring(0, 40),
      y: Math.round(r.top), x: Math.round(r.left)
    });
  });
  fs.sort(function(a,b) { return Math.abs(a.y-b.y)<25 ? a.x-b.x : a.y-b.y; });
  return fs;
})()`;

const EXTRACT_DIALOG_BUTTONS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var btns = [];
  scope.querySelectorAll('button,[role="button"]').forEach(function(el) {
    var t = (el.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'');
    if (!t || t.length>60) return;
    var r = el.getBoundingClientRect();
    if (r.width<10 || r.height<10) return;
    btns.push(t);
  });
  return [...new Set(btns)];
})()`;

const EXTRACT_DIALOG_TABLE = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  function extract(hSel, rSel) {
    var hdrs=[];
    scope.querySelectorAll(hSel).forEach(function(h){ var t=(h.textContent||'').trim(); if(t) hdrs.push(t); });
    if(!hdrs.length) return null;
    var cnt=0;
    scope.querySelectorAll(rSel).forEach(function(row){ if(!row.querySelector('th,[role="columnheader"]')) cnt++; });
    return { cols: hdrs, rows: cnt };
  }
  return extract('thead th','tbody tr') || extract('[role="columnheader"]','[role="row"]');
})()`;

const EXTRACT_DIALOG_TABS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var tabs=[];
  scope.querySelectorAll('[role="tab"],.tab,.ms-tabs-btn').forEach(function(el){
    var t=(el.textContent||'').trim();
    if(t && tabs.indexOf(t)===-1) tabs.push(t);
  });
  return tabs;
})()`;

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  for (const sub of ['screenshots', 'analysis', 'raw']) {
    mkdirSync(join(CONFIG.outputDir, sub), { recursive: true });
  }

  let browser: Browser, context: BrowserContext, page: Page, isDaemonMode = false;
  const daemonConn = await isDaemonRunning() ? await connectToDaemon() : null;

  if (daemonConn) {
    isDaemonMode = true;
    browser = daemonConn.browser; context = daemonConn.context; page = daemonConn.page;
  } else {
    console.log('⚠️ Fallback: tự mở browser.');
    const storageState = existsSync(CONFIG.authFile) ? CONFIG.authFile : undefined;
    if (storageState) console.log('🔑 Dùng session:', CONFIG.authFile);
    browser = await chromium.launch({ headless: false });
    context = await browser.newContext({ viewport: CONFIG.viewport, locale: 'vi-VN', storageState });
    page = await context.newPage();
  }

  // ── Vào trang ──
  console.log(`🌐 Vào: ${CONFIG.targetUrl}`);
  await page.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(3000);

  // Xử lý login redirect
  if (isLoginUrl(page.url())) {
    if (isDaemonMode) {
      console.log('⏳ Đợi session...');
      await page.waitForURL('**' + new URL(CONFIG.targetUrl).pathname + '**', { timeout: 60_000 }).catch(() => {});
    } else {
      console.log('🔐 Đăng nhập trên browser...');
      await page.waitForURL('**' + new URL(CONFIG.targetUrl).pathname + '**', { timeout: 120_000 }).catch(() => {});
    }
    await page.waitForTimeout(2000);
  }

  if (!isDaemonMode) await context.storageState({ path: CONFIG.authFile });

  // ── Bấm "Thêm" ──
  console.log('🔍 Tìm nút "Thêm"...');
  const addSelectors = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm")',
    'button:has-text("Thêm mới")',
    'button:has-text("Thêm")',
  ];
  let clicked = false;
  for (const sel of addSelectors) {
    const btn = page.locator(sel).first();
    if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
      const txt = ((await btn.textContent().catch(() => '')) || '').trim().substring(0, 30);
      await btn.click();
      clicked = true;
      console.log(`   🖱️ Bấm: "${txt}"`);
      break;
    }
  }
  if (!clicked) { console.log('   ❌ Không tìm thấy nút Thêm!'); return; }

  await page.waitForTimeout(2000);

  // ── Phát hiện loại dialog ──
  const dlgType = await page.evaluate(() => {
    if (document.querySelector('.modal,.dialog,[role="dialog"]')) return 'modal';
    if (document.querySelector('.drawer')) return 'drawer';
    if (document.querySelector('.popup')) return 'popup';
    return 'subpage';
  });
  console.log(`   📦 Loại: ${dlgType}`);

  // ── Chụp ảnh dialog ──
  // Thử chụp chỉ dialog, fallback toàn trang
  const dialogSel = '.modal,.dialog,[role="dialog"],.popup,.drawer';
  const dialogEl = page.locator(dialogSel).first();
  if (await dialogEl.count() > 0 && await dialogEl.isVisible().catch(() => false)) {
    await dialogEl.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'dialog.png') });
  } else {
    await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'dialog.png'), fullPage: true });
  }
  console.log('📸 Đã chụp dialog');

  // ── Trích xuất fields ──
  const fields = await page.evaluate(EXTRACT_DIALOG_FIELDS);
  const buttons = await page.evaluate(EXTRACT_DIALOG_BUTTONS);
  const table = await page.evaluate(EXTRACT_DIALOG_TABLE);
  const tabs = await page.evaluate(EXTRACT_DIALOG_TABS);

  const DIALOG_HEADER_Y = 300;
  const headerFields = fields.filter(f => f.y < DIALOG_HEADER_Y);
  const detailFields = fields.filter(f => f.y >= DIALOG_HEADER_Y);

  const output = {
    url: page.url(),
    dialogType: dlgType,
    title: (await page.title()).substring(0, 100),
    headerFields: headerFields.map(f => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
    detailFields: detailFields.map(f => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
    table: table ? { cols: table.cols, rows: table.rows } : null,
    buttons,
    tabs,
    allFieldsRaw: fields.map(f => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
  };

  writeFileSync(join(CONFIG.outputDir, 'raw', 'dialog-snapshot.json'), JSON.stringify(output, null, 2));

  // ── REPORT ──
  console.log(`\n📊 Kết quả:`);
  console.log(`   Fields header: ${headerFields.length}`);
  headerFields.forEach(f => console.log(`      - ${f.l || '(không label)'} [${f.t}]`));
  console.log(`   Fields detail: ${detailFields.length}`);
  console.log(`   Table: ${table ? table.cols.length + ' cols x ' + table.rows + ' rows' : 'không có'}`);
  if (table) table.cols.forEach(c => console.log(`      - ${c}`));
  console.log(`   Buttons: ${buttons.join(', ')}`);
  console.log(`   Tabs: ${tabs.join(', ') || 'không có'}`);
  console.log(`\n✅ Đã lưu vào: ${CONFIG.outputDir}`);

  // ── Copy sang docs ──
  const docsDir = 'src/modules/KetoanApp/Docs/1.danh-muc/kho';
  try {
    copyFileSync(
      join(CONFIG.outputDir, 'screenshots', 'dialog.png'),
      join(docsDir, 'screenshots', 'dialog.png')
    );
    copyFileSync(
      join(CONFIG.outputDir, 'raw', 'dialog-snapshot.json'),
      join(docsDir, 'raw', 'dialog-snapshot.json')
    );
    console.log(`📋 Đã copy sang: ${docsDir}`);
  } catch (e) {
    console.log('⚠️ Không copy được sang docs:', e);
  }

  // 🔄 Giữ browser mở
  console.log('🔄 Browser vẫn mở — tái sử dụng cho lần clone sau.');
  if (isDaemonMode) await page.close();
}

main().catch(console.error);
