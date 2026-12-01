/**
 * Script clone MISA — PUVoucherDetail (Phiếu mua hàng)
 * 
 * Mục tiêu: Capture TẤT CẢ trạng thái của form khi thay đổi:
 *   - Loại mua hàng (trong nước / nhập khẩu)
 *   - Thanh toán (chưa thanh toán / thanh toán ngay)
 *   - Kèm hóa đơn (có / không)
 *   - Và các select khác làm thay đổi layout form
 * 
 * Chạy: npx tsx e2e/clone-pu-voucher-detail.ts
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';

const CONFIG = {
  // Master page của Mua hàng
  masterUrl: 'https://actasp.misa.vn/app/PU/PUPurchase/PUPurchaseList',
  outputDir: 'exports/clone-results/pu-voucher-detail',
  authFile: 'exports/clone-results/auth.json',
  viewport: { width: 1440, height: 900 },
};

function isDaemonRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = createConnection({ port: 9222, host: '127.0.0.1' }, () => {
      sock.destroy();
      resolve(true);
    });
    sock.on('error', () => resolve(false));
    sock.setTimeout(1000, () => { sock.destroy(); resolve(false); });
  });
}

async function connectToDaemon(): Promise<{ browser: Browser; context: BrowserContext; page: Page } | null> {
  try {
    console.log('🔗 Đang connect vào daemon (CDP port 9222)...');
    const browser = await chromium.connectOverCDP('http://localhost:9222');
    const contexts = browser.contexts();
    if (contexts.length === 0) return null;
    const context = contexts[0];
    const page = await context.newPage();
    console.log('✅ Đã connect vào daemon!');
    return { browser, context, page };
  } catch (e) {
    console.log('⚠️ Không connect được daemon:', (e as Error).message);
    return null;
  }
}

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

function isTargetPage(url: string): boolean {
  return url.includes('/PUPurchase') || url.includes('/PUVoucherDetail');
}

// ================================================================
// TRÍCH XUẤT FIELDS TỐI ƯU (có thêm thông tin về select/combobox)
// ================================================================
const EXTRACT_ALL_FIELDS = `
(function() {
  var fs = [];
  // Lấy tất cả input, select, textarea
  document.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    
    var label = '', id = el.id;
    if (id) { var lbl = document.querySelector('label[for="' + id.replace(/"/g,'\\\\"') + '"]'); if (lbl) label = lbl.textContent.trim(); }
    if (!label) {
      var p = el.closest('td,.field,.form-group,.form-item,[class*="field"],[class*="row"],.ms-field,.col');
      if (p) { var lbl = p.querySelector('label,.label,[class*="label"],[class*="title"]'); if (lbl) label = lbl.textContent.trim(); }
    }
    if (!label) { var prev = el.previousElementSibling; if (prev && prev.tagName==='LABEL') label = prev.textContent.trim(); }
    if (!label) label = el.getAttribute('placeholder') || el.getAttribute('aria-label') || '';
    
    // Lấy tag name và type
    var tag = el.tagName.toLowerCase();
    var type = el.getAttribute('type') || 'text';
    
    // Lấy options nếu là select
    var options = [];
    if (tag === 'select') {
      el.querySelectorAll('option').forEach(function(o) {
        options.push({ v: o.value, t: o.textContent.trim() });
      });
    }
    
    // Lấy value hiện tại
    var val = el.value || '';
    
    // Check nếu là checkbox
    var checked = el.checked ? 1 : 0;
    
    fs.push({
      l: label.substring(0, 80),
      t: type,
      tag: tag,
      r: el.hasAttribute('required') ? 1 : 0,
      ro: (el.readOnly || el.getAttribute('aria-readonly')==='true') ? 1 : 0,
      ph: (el.getAttribute('placeholder') || '').substring(0, 40),
      y: Math.round(r.top),
      x: Math.round(r.left),
      w: Math.round(r.width),
      h: Math.round(r.height),
      val: val.substring(0, 60),
      checked: checked,
      opts: options,
      name: (el.getAttribute('name') || '').substring(0, 40)
    });
  });
  // Sort theo vị trí: từ trên xuống, trái qua phải
  fs.sort(function(a,b) { return Math.abs(a.y-b.y)<20 ? a.x-b.x : a.y-b.y; });
  return fs;
})()`;

const EXTRACT_BUTTONS = `
(function() {
  var results = [];
  document.querySelectorAll('button,[role="button"],.ms-button').forEach(function(el) {
    var t = (el.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'');
    var aria = el.getAttribute('aria-label')||'';
    var txt = t || aria;
    if (!txt || txt.length>60) return;
    var r = el.getBoundingClientRect();
    if (r.width<10 || r.height<10) return;
    var cls = (el.className||'').toString().substring(0, 50);
    results.push({ t: txt, y: Math.round(r.top), x: Math.round(r.left), cls: cls });
  });
  results.sort(function(a,b) { return a.y-b.y || a.x-b.x; });
  return results;
})()`;

const EXTRACT_TABS = `
(function() {
  var tabs=[];
  document.querySelectorAll('[role="tab"],.tab,[class*="tab-item"],[class*="tab-btn"],.ms-tabs-btn,.ms-tab').forEach(function(el){
    var t=(el.textContent||'').trim();
    if(t && tabs.indexOf(t)===-1) tabs.push(t);
  });
  return tabs;
})()`;

const EXTRACT_TABLE = `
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

/** Tìm và click nút "Thêm" */
async function clickAddButton(page: Page): Promise<boolean> {
  const selectors = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm"):not(:has-text("nhanh"))',
    'button:has-text("Thêm")',
  ];
  for (const sel of selectors) {
    try {
      const btn = page.locator(sel).first();
      if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
        const txt = ((await btn.textContent().catch(() => '')) || '').trim().substring(0, 40);
        console.log(`   🖱️ Bấm: "${txt}"`);
        await btn.click();
        return true;
      }
    } catch { /* skip */ }
  }
  return false;
}

/** Thu thập toàn bộ snapshot của form hiện tại */
async function captureFormSnapshot(page: Page, stateName: string): Promise<any> {
  await page.waitForTimeout(500);
  const fields = await page.evaluate(EXTRACT_ALL_FIELDS);
  const buttons = await page.evaluate(EXTRACT_BUTTONS);
  const tabs = await page.evaluate(EXTRACT_TABS);
  const table = await page.evaluate(EXTRACT_TABLE);

  // Phân loại fields theo vị trí
  const headerFields = fields.filter(f => f.y < 250);
  const bodyFields = fields.filter(f => f.y >= 250 && f.y < 600);
  const tableFields = fields.filter(f => f.y >= 600);

  const snapshot = {
    state: stateName,
    url: page.url(),
    totalFields: fields.length,
    headerFields: headerFields.map(f => ({ l: f.l, t: f.t, tag: f.tag, r: f.r, ro: f.ro, ph: f.ph, val: f.val, opts: f.opts, name: f.name })),
    bodyFields: bodyFields.map(f => ({ l: f.l, t: f.t, tag: f.tag, r: f.r, ro: f.ro, ph: f.ph, val: f.val, opts: f.opts, name: f.name })),
    tableFields: tableFields.map(f => ({ l: f.l, t: f.t, tag: f.tag, r: f.r, ro: f.ro, ph: f.ph, val: f.val, opts: f.opts, name: f.name })),
    allFields: fields.map(f => ({ l: f.l, t: f.t, tag: f.tag, r: f.r, ro: f.ro, ph: f.ph, val: f.val, opts: f.opts, name: f.name })),
    buttons: buttons.map(b => ({ t: b.t, cls: b.cls })),
    tabs: tabs,
    table: table ? { cols: table.cols, rows: table.rows, type: table.type } : null,
  };

  writeFileSync(
    join(CONFIG.outputDir, 'raw', `snapshot-${stateName.replace(/\s+/g, '-')}.json`),
    JSON.stringify(snapshot, null, 2)
  );
  console.log(`   📸 Snapshot "${stateName}": ${fields.length} fields, ${buttons.length} buttons`);
  return snapshot;
}

/** Tìm select bằng label và chọn option */
async function selectOption(page: Page, labelPattern: string, optionText: string): Promise<boolean> {
  try {
    // Tìm field có label khớp
    const allFields = await page.evaluate(EXTRACT_ALL_FIELDS);
    const match = allFields.find(f => f.l.includes(labelPattern));
    if (!match) {
      console.log(`   ⚠️ Không tìm thấy field có label chứa "${labelPattern}"`);
      return false;
    }
    console.log(`   🔍 Field: "${match.l}" (tag=${match.tag}, type=${match.t})`);
    
    if (match.tag === 'select') {
      // HTML Select
      await page.selectOption(`select[name="${match.name}"]`, { label: optionText }).catch(() => {});
      // Fallback: tìm bằng text content
      if (!match.name) {
        const sel = page.locator('select').filter({ hasText: match.l }).first();
        if (await sel.count() > 0) {
          await sel.selectOption({ label: optionText });
        }
      }
      return true;
    } else {
      // Có thể là combobox (input + dropdown)
      // Click vào input để mở dropdown
      const inputX = match.x + match.w / 2;
      const inputY = match.y + match.h / 2;
      await page.mouse.click(inputX, inputY);
      await page.waitForTimeout(800);
      
      // Tìm option trong dropdown
      const dropdownItems = page.locator('[role="option"], .ms-dropdown-item, .ms-combobox-item, .dx-item');
      const count = await dropdownItems.count();
      console.log(`   📋 Dropdown có ${count} items`);
      
      for (let i = 0; i < Math.min(count, 30); i++) {
        const item = dropdownItems.nth(i);
        const text = (await item.textContent().catch(() => '')) || '';
        if (text.trim() === optionText || text.includes(optionText)) {
          await item.click();
          await page.waitForTimeout(500);
          return true;
        }
      }
      
      // Đóng dropdown nếu không tìm thấy
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      return false;
    }
  } catch (e) {
    console.log(`   ❌ Lỗi khi select: ${(e as Error).message}`);
    return false;
  }
}

/** Chụp ảnh form */
async function screenshotForm(page: Page, name: string) {
  await page.screenshot({ 
    path: join(CONFIG.outputDir, 'screenshots', `${name}.png`), 
    fullPage: true 
  });
  console.log(`   📸 Ảnh: ${name}.png`);
}

async function main() {
  for (const sub of ['screenshots', 'analysis', 'raw']) {
    mkdirSync(join(CONFIG.outputDir, sub), { recursive: true });
  }

  // === KẾT NỐI BROWSER ===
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
      console.log('🔑 Dùng shared session:', CONFIG.authFile);
      storageState = CONFIG.authFile;
    } else {
      console.log('🆕 Chưa có session. Sẽ cần đăng nhập thủ công.');
    }
    browser = await chromium.launch({ headless: false });
    context = await browser.newContext({ viewport: CONFIG.viewport, locale: 'vi-VN', storageState });
    page = await context.newPage();
  }

  // === NAVIGATE ===
  console.log(`🌐 Mở: ${CONFIG.masterUrl}`);
  await page.goto(CONFIG.masterUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(5000);
  let currentUrl = page.url();
  console.log(`   URL hiện tại: ${currentUrl}`);

  // === LOGIN NẾU CẦN ===
  if (isLoginUrl(currentUrl)) {
    if (isDaemonMode) {
      console.log('⚠️ Daemon session hết hạn! Vui lòng đăng nhập lại trên browser daemon.');
      await waitForEnter('⏳ Đăng nhập trên browser daemon → BẤM ENTER...');
    } else {
      console.log('🔐 Cần đăng nhập thủ công.');
      await waitForEnter('⏳ Đăng nhập trên browser → BẤM ENTER...');
    }
    await page.goto(CONFIG.masterUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(5000);
    currentUrl = page.url();
    console.log(`   URL sau đăng nhập: ${currentUrl}`);
  }

  if (!isTargetPage(currentUrl)) {
    console.log('   🔄 Thử navigate lại...');
    await page.goto(CONFIG.masterUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(5000);
    currentUrl = page.url();
    console.log(`   URL sau navigate: ${currentUrl}`);
  }

  // Lưu session
  if (!isDaemonMode) {
    await context.storageState({ path: CONFIG.authFile });
    console.log('💾 Đã lưu session.');
  }

  console.log('✅ Trang đã sẵn sàng! Bắt đầu quét form...\n');

  // ================================================================
  // PHASE 1: MỞ FORM — CLICK "THÊM"
  // ================================================================
  const masterUrl = page.url();
  const clicked = await clickAddButton(page);
  
  if (!clicked) {
    console.log('❌ Không tìm thấy nút "Thêm". Thử URL trực tiếp...');
    await page.goto('https://actasp.misa.vn/app/popup/PUVoucherDetail', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(5000);
  } else {
    await page.waitForTimeout(3000);
  }

  const formUrl = page.url();
  console.log(`🪟 Form URL: ${formUrl}`);

  if (!formUrl.includes('PUVoucherDetail')) {
    console.log('⚠️ Không mở được form PUVoucherDetail. URL hiện tại:', formUrl);
    console.log('   Thử điều hướng trực tiếp...');
    await page.goto('https://actasp.misa.vn/app/popup/PUVoucherDetail', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(5000);
  }

  // ================================================================
  // PHASE 2: CAPTURE DEFAULT STATE
  // ================================================================
  console.log('\n═══ CAPTURE TRẠNG THÁI MẶC ĐỊNH ═══');
  await screenshotForm(page, '00-default');
  const defaultSnapshot = await captureFormSnapshot(page, 'default');

  // ================================================================
  // PHASE 3: IDENTIFY KEY CONTROLS
  // ================================================================
  console.log('\n═══ PHÂN TÍCH CÁC SELECT/LỰA CHỌN CHÍNH ═══');
  
  // Tìm tất cả các select/combobox có thể thay đổi form
  const allFields = defaultSnapshot.allFields;
  const selects = allFields.filter((f: any) => 
    f.tag === 'select' || (f.opts && f.opts.length > 0) || 
    f.l.includes('Loại') || f.l.includes('Thanh toán') || 
    f.l.includes('Hóa đơn') || f.l.includes('hóa đơn') ||
    f.l.includes('Nhà cung cấp') || f.l.includes('Kho') ||
    f.l.includes('Kèm')
  );
  
  console.log('📋 Các select/combobox quan trọng:');
  selects.forEach((s: any) => {
    console.log(`   - "${s.l}" (tag=${s.tag}, type=${s.t})`);
    if (s.opts && s.opts.length > 0) {
      console.log(`     Options: ${s.opts.map((o: any) => o.t).join(' | ')}`);
    }
  });

  // ================================================================
  // PHASE 4: TEST TỪNG THAY ĐỔI SELECT
  // ================================================================
  const results: any[] = [{ state: 'default', fields: defaultSnapshot.allFields }];

  // Danh sách các thay đổi cần test
  const testCases = [
    { label: 'Loại', option: 'Mua hàng trong nước', desc: 'loai-mua-hang-trong-nuoc' },
    { label: 'Loại', option: 'Mua hàng nhập khẩu', desc: 'loai-mua-hang-nhap-khau' },
    { label: 'Thanh toán', option: 'Chưa thanh toán', desc: 'chua-thanh-toan' },
    { label: 'Thanh toán', option: 'Thanh toán ngay', desc: 'thanh-toan-ngay' },
    { label: 'Kèm', option: 'Kèm hóa đơn', desc: 'kem-hoa-don' },
    { label: 'Kèm', option: 'Không kèm hóa đơn', desc: 'khong-kem-hoa-don' },
  ];

  // Reset form về default trước mỗi test
  for (const tc of testCases) {
    console.log(`\n--- Test: Chọn "${tc.option}" cho field chứa "${tc.label}" ---`);
    
    // Reload form để reset
    await page.reload();
    await page.waitForTimeout(3000);
    
    const success = await selectOption(page, tc.label, tc.option);
    if (success) {
      await page.waitForTimeout(1500); // Đợi form cập nhật
      const snapshot = await captureFormSnapshot(page, tc.desc);
      await screenshotForm(page, tc.desc);
      
      // So sánh với default để tìm field thay đổi
      const defaultFields = defaultSnapshot.allFields;
      const newFields = snapshot.allFields;
      
      const added = newFields.filter((nf: any) => 
        !defaultFields.some((df: any) => df.l === nf.l)
      );
      const removed = defaultFields.filter((df: any) => 
        !newFields.some((nf: any) => nf.l === df.l)
      );
      const changed = newFields.filter((nf: any) => {
        const match = defaultFields.find((df: any) => df.l === nf.l);
        return match && (match.ro !== nf.ro || match.val !== nf.val);
      });
      
      console.log(`   🔄 Thay đổi: +${added.length} thêm, -${removed.length} ẩn, ~${changed.length} đổi`);
      if (added.length > 0) console.log(`   ➕ Thêm: ${added.map((f: any) => f.l).join(', ')}`);
      if (removed.length > 0) console.log(`   ➖ Ẩn: ${removed.map((f: any) => f.l).join(', ')}`);
      if (changed.length > 0) console.log(`   🔄 Đổi: ${changed.map((f: any) => f.l).join(', ')}`);
      
      results.push({
        state: tc.desc,
        option: tc.option,
        fields: newFields,
        added: added.map((f: any) => f.l),
        removed: removed.map((f: any) => f.l),
        changed: changed.map((f: any) => f.l),
      });
    } else {
      console.log(`   ⚠️ Không chọn được "${tc.option}"`);
    }
  }

  // ================================================================
  // PHASE 5: COMBINATION TESTS
  // ================================================================
  console.log('\n═══ TEST KẾT HỢP ═══');
  
  // Test 1: Mua hàng trong nước + Thanh toán ngay + Kèm hóa đơn
  console.log('\n--- Test kết hợp: Trong nước + Thanh toán ngay + Kèm HĐ ---');
  await page.reload();
  await page.waitForTimeout(3000);
  await selectOption(page, 'Loại', 'Mua hàng trong nước');
  await page.waitForTimeout(1000);
  await selectOption(page, 'Thanh toán', 'Thanh toán ngay');
  await page.waitForTimeout(1000);
  await selectOption(page, 'Kèm', 'Kèm hóa đơn');
  await page.waitForTimeout(1500);
  const combo1 = await captureFormSnapshot(page, 'combo-trong-nuoc-tt-ngay-kem-hd');
  await screenshotForm(page, 'combo-trong-nuoc-tt-ngay-kem-hd');
  results.push({ state: 'combo-trong-nuoc-tt-ngay-kem-hd', fields: combo1.allFields });

  // Test 2: Mua hàng trong nước + Chưa thanh toán + Không kèm HĐ
  console.log('\n--- Test kết hợp: Trong nước + Chưa TT + Không kèm HĐ ---');
  await page.reload();
  await page.waitForTimeout(3000);
  await selectOption(page, 'Loại', 'Mua hàng trong nước');
  await page.waitForTimeout(1000);
  await selectOption(page, 'Thanh toán', 'Chưa thanh toán');
  await page.waitForTimeout(1000);
  await selectOption(page, 'Kèm', 'Không kèm hóa đơn');
  await page.waitForTimeout(1500);
  const combo2 = await captureFormSnapshot(page, 'combo-trong-nuoc-chua-tt-khong-hd');
  await screenshotForm(page, 'combo-trong-nuoc-chua-tt-khong-hd');
  results.push({ state: 'combo-trong-nuoc-chua-tt-khong-hd', fields: combo2.allFields });

  // ================================================================
  // PHASE 6: TỔNG HỢP & LƯU KẾT QUẢ
  // ================================================================
  console.log('\n═══ TỔNG HỢP KẾT QUẢ ═══');
  
  // Lưu kết quả tổng hợp
  const summary = {
    targetUrl: CONFIG.masterUrl,
    formUrl: formUrl,
    timestamp: new Date().toISOString(),
    defaultState: {
      totalFields: defaultSnapshot.totalFields,
      headerFields: defaultSnapshot.headerFields,
      bodyFields: defaultSnapshot.bodyFields,
      tableFields: defaultSnapshot.tableFields,
      buttons: defaultSnapshot.buttons,
      tabs: defaultSnapshot.tabs,
      table: defaultSnapshot.table,
    },
    testResults: results.map(r => ({
      state: r.state,
      option: r.option || '',
      totalFields: r.fields.length,
      added: r.added || [],
      removed: r.removed || [],
      changed: r.changed || [],
    })),
  };

  writeFileSync(join(CONFIG.outputDir, 'raw', 'summary.json'), JSON.stringify(summary, null, 2));
  
  // Lưu toàn bộ fields inventory
  const allUniqueFields = new Map<string, any>();
  for (const r of results) {
    for (const f of r.fields) {
      if (!allUniqueFields.has(f.l)) {
        allUniqueFields.set(f.l, f);
      }
    }
  }

  const fieldsInventory = Array.from(allUniqueFields.values()).map(f => ({
    label: f.l,
    type: f.t,
    tag: f.tag,
    required: f.r,
    readOnly: f.ro,
    placeholder: f.ph,
    name: f.name,
    value: f.val,
    options: f.opts || [],
  }));

  writeFileSync(join(CONFIG.outputDir, 'analysis', 'fields-inventory.json'), JSON.stringify(fieldsInventory, null, 2));

  console.log(`\n✅ HOÀN THÀNH!`);
  console.log(`   📊 Tổng số trạng thái đã test: ${results.length}`);
  console.log(`   📋 Tổng số field duy nhất: ${allUniqueFields.size}`);
  console.log(`   📁 Output: ${CONFIG.outputDir}`);

  if (!isDaemonMode) {
    await context.storageState({ path: CONFIG.authFile });
    console.log('💾 Đã lưu session. 🔄 Browser vẫn mở.');
  }
}

main().catch((e) => { console.error('💥 Lỗi:', e); process.exit(1); });
