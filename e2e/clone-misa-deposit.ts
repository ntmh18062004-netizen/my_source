/**
 * Script clone trang MISA BADepositWithdrawList/Deposit
 * Dùng Playwright mở browser, tự động tái sử dụng session (auth.json),
 * chụp ảnh + trích xuất UI → tạo báo cáo phân tích
 */
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const CONFIG = {
  targetUrl: 'https://actasp.misa.vn/app/BA/BADepositWithdraw/BADepositWithdrawList/Deposit',
  outputDir: 'exports/clone-results/misa-deposit',
  authFile: 'exports/clone-results/misa-deposit/auth.json',
  viewport: { width: 1440, height: 900 },
};

/**
 * Đợi user bấm Enter tại terminal
 */
function waitForEnter(prompt: string): Promise<void> {
  console.log('\n' + prompt);
  return new Promise((resolve) => {
    const stdin = process.stdin;
    stdin.resume();
    stdin.once('data', () => {
      stdin.pause();
      resolve();
    });
  });
}

/**
 * Kiểm tra URL hiện tại có phải trang login không
 */
function isLoginUrl(url: string): boolean {
  return url.includes('/login') || url.includes('/auth') || url.includes('/signin') || url.includes('/id');
}

async function main() {
  for (const sub of ['screenshots', 'analysis', 'raw']) {
    mkdirSync(join(CONFIG.outputDir, sub), { recursive: true });
  }

  // === QUẢN LÝ SESSION ===
  let storageState: any = undefined;
  let needLogin = true;

  if (existsSync(CONFIG.authFile)) {
    console.log('🔑 Tìm thấy session đã lưu. Đang thử dùng lại...');
    try {
      storageState = CONFIG.authFile;
      // Mở browser với session cũ
      const testBrowser = await chromium.launch({ headless: false });
      const testContext = await testBrowser.newContext({
        viewport: CONFIG.viewport,
        locale: 'vi-VN',
        storageState: CONFIG.authFile,
      });
      const testPage = await testContext.newPage();
      await testPage.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 15_000 });
      await testPage.waitForTimeout(3000);

      if (isLoginUrl(testPage.url())) {
        console.log('⚠️ Session đã hết hạn (bị redirect về login). Xóa session cũ...');
        unlinkSync(CONFIG.authFile);
        storageState = undefined;
      } else {
        console.log('✅ Session còn hiệu lực! Bỏ qua bước đăng nhập.');
        needLogin = false;
        // Lưu session đã refresh (cập nhật thời hạn token)
        await testContext.storageState({ path: CONFIG.authFile });
        console.log('💾 Đã cập nhật session mới nhất.');
      }
      await testBrowser.close();
    } catch (e) {
      console.log('⚠️ Không dùng được session cũ:', (e as Error).message);
      storageState = undefined;
      if (existsSync(CONFIG.authFile)) unlinkSync(CONFIG.authFile);
    }
  }

  // === MỞ BROWSER CHÍNH ===
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: CONFIG.viewport,
    locale: 'vi-VN',
    storageState,
  });
  const page = await context.newPage();

  // === BẮT API CALLS ===
  const apiRequests: any[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('/api/') || url.includes('/odata/') || url.includes('/Services/') || url.includes('/v2/')) {
      apiRequests.push({
        method: req.method(),
        url,
        postData: req.postData(),
        timestamp: Date.now(),
      });
    }
  });
  page.on('response', async (res) => {
    const url = res.url();
    if (url.includes('/api/') || url.includes('/odata/') || url.includes('/Services/') || url.includes('/v2/')) {
      try {
        const body = await res.text();
        const existing = apiRequests.find(r => r.url === url && r.method === res.request().method());
        if (existing && body.length < 5000) {
          existing.responseBody = body.substring(0, 2000);
          existing.status = res.status();
        }
      } catch { /* bỏ qua */ }
    }
  });

  // === MỞ TRANG ===
  console.log(`🌐 Mở: ${CONFIG.targetUrl}`);
  // MISA có polling liên tục → không dùng networkidle
  await page.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);

  // === ĐĂNG NHẬP NẾU CẦN ===
  if (needLogin || isLoginUrl(page.url())) {
    if (!needLogin) {
      console.log('⚠️ Session cũ không hoạt động. Cần đăng nhập lại.');
    }
    console.log('🔐 Cần đăng nhập thủ công.');
    await waitForEnter('⏳ Hãy đăng nhập trên browser, sau đó điều hướng đến trang đích. Xong thì BẤM ENTER...');

    await page.waitForTimeout(2000);
    console.log(`   URL hiện tại: ${page.url()}`);

    // LƯU SESSION cho lần sau
    await context.storageState({ path: CONFIG.authFile });
    console.log('💾 Đã lưu session vào auth.json cho lần sau!');
  } else {
    console.log('✅ Dùng session đã lưu, không cần đăng nhập.');
    await page.waitForTimeout(3000);
  }

  console.log('✅ Trang đã sẵn sàng! Bắt đầu quét UI...');

  // Polyfill esbuild helpers (tsx transform thêm __name, __defProp)
  await page.addInitScript(`
    if (typeof __name === 'undefined') var __name = function(t, v) { return t; };
    if (typeof __defProp === 'undefined') var __defProp = Object.defineProperty;
    if (typeof __esm === 'undefined') var __esm = function(fn, res) { return function() { return fn && (res = fn(fn = 0)), res; }; };
  `);

  // === CHỤP ẢNH TOÀN TRANG ===
  await page.screenshot({
    path: join(CONFIG.outputDir, 'screenshots', 'fullpage.png'),
    fullPage: true,
  });
  console.log('📸 Đã chụp fullpage');

  // === CHỤP TỪNG VÙNG ===
  const regionSelectors: Record<string, string[]> = {
    header: ['.toolbar', '.page-header', '.header', '[class*="toolbar"]', '[class*="header"]'],
    filter: ['.filter', '.search-area', '[class*="filter"]', '[class*="search"]'],
    table: ['table', '.table', '.grid', '[class*="table"]', '[class*="grid"]'],
    pagination: ['.pagination', '.pager', '[class*="pagination"]', '[class*="pager"]'],
    sidebar: ['.sidebar', '.menu', '.nav', '[class*="sidebar"]', '[class*="menu"]'],
  };

  for (const [name, selectors] of Object.entries(regionSelectors)) {
    for (const sel of selectors) {
      try {
        const el = page.locator(sel).first();
        if (await el.count() > 0 && await el.isVisible().catch(() => false)) {
          await el.screenshot({ path: join(CONFIG.outputDir, 'screenshots', `${name}.png`) });
          console.log(`📸 Đã chụp ${name} (${sel})`);
          break;
        }
      } catch { /* bỏ qua */ }
    }
  }

  // === TRÍCH XUẤT DOM (từng phần riêng) ===

  // 1. Fields
  const fields = await page.evaluate(`
    (function() {
      var fields = [];
      var formElements = document.querySelectorAll('input:not([type="hidden"]), select, textarea');
      formElements.forEach(function(el) {
        var id = el.id;
        var label = '';
        if (id) {
          var lbl = document.querySelector('label[for="' + id + '"]');
          if (lbl) label = (lbl.textContent || '').trim();
        }
        if (!label) {
          var parent = el.closest('td, .field, .form-group, .form-item, .ant-form-item, .dx-field');
          if (parent) {
            var lbl = parent.querySelector('label, .label, .field-label');
            if (lbl) label = (lbl.textContent || '').trim();
          }
        }
        if (!label) label = el.getAttribute('placeholder') || '';

        fields.push({
          tag: el.tagName.toLowerCase(),
          type: el.getAttribute('type') || 'text',
          name: el.getAttribute('name') || '',
          id: id || '',
          placeholder: el.getAttribute('placeholder') || '',
          label: label,
          required: el.hasAttribute('required'),
          readOnly: el.hasAttribute('readonly') || el.getAttribute('aria-readonly') === 'true',
          disabled: el.hasAttribute('disabled'),
          maxLength: el.getAttribute('maxlength') || '',
          className: el.className || ''
        });
      });
      return fields;
    })()
  `);

  // 2. Table / Grid (hỗ trợ cả <table> HTML và DevExtreme/AG Grid)
  const tableInfo = await page.evaluate(`
    (function() {
      // Hàm trích xuất headers + rows từ 1 grid
      function extractGrid(headerSelector, rowSelector, cellSelector, gridEl, skipRowCheck) {
        var ctx = gridEl || document;
        var headers = [];
        ctx.querySelectorAll(headerSelector).forEach(function(h) {
          var text = (h.textContent || '').trim().replace(/[\\u0000-\\u001F]/g, '').trim();
          if (text) headers.push(text);
        });
        if (headers.length === 0) return null;

        var sampleRows = [], rowCount = 0;
        ctx.querySelectorAll(rowSelector).forEach(function(row) {
          if (!skipRowCheck && row.querySelector('th, [role="columnheader"]')) return;
          rowCount++;
          if (sampleRows.length >= 5) return;
          var cells = [];
          row.querySelectorAll(cellSelector).forEach(function(td) {
            var text = (td.textContent || '').trim().replace(/[\\u0000-\\u001F]/g, '').trim();
            cells.push(text);
          });
          if (cells.length > 0) sampleRows.push(cells);
        });

        return { headers: headers, sampleRows: sampleRows, rowCount: rowCount, gridType: '' };
      }

      // 1. MISA custom table: ms-table-viewer (tbody ảo .ms-tbody-viewer)
      var misaTable = document.querySelector('.ms-table-viewer');
      if (misaTable) {
        var result = extractGrid('.ms-th-viewer', '.ms-tbody-viewer tr, tbody tr', 'td, .ms-td-viewer', misaTable);
        if (result && result.headers.length > 0) {
          result.gridType = 'MISA ms-table-viewer';
          return result;
        }
      }

      // 2. Thử <table> HTML chuẩn
      var result = extractGrid('thead th', 'tbody tr', 'td');
      if (result && result.headers.length > 0) { result.gridType = 'HTML table'; return result; }

      // 3. Thử [role="grid"] (ARIA grid)
      result = extractGrid('[role="columnheader"]', '[role="row"]', '[role="gridcell"], td');
      if (result && result.headers.length > 0) { result.gridType = 'ARIA grid'; return result; }

      // 3. Thử DevExtreme dx-datagrid
      var dxGrid = document.querySelector('.dx-datagrid');
      if (dxGrid) {
        result = extractGrid('.dx-header-row td[role="columnheader"], .dx-header-row td', 'tr.dx-data-row', 'td', dxGrid);
        if (result) { result.gridType = 'DevExtreme dx-datagrid'; return result; }
      }

      // 4. Thử AG Grid
      var agGrid = document.querySelector('.ag-root');
      if (agGrid) {
        result = extractGrid('.ag-header-cell-text', '.ag-row', '.ag-cell');
        if (result) { result.gridType = 'AG Grid'; return result; }
      }

      // 5. Thử MUI DataGrid
      var muiGrid = document.querySelector('.MuiDataGrid-root');
      if (muiGrid) {
        result = extractGrid('.MuiDataGrid-columnHeader', '.MuiDataGrid-row', '.MuiDataGrid-cell');
        if (result) { result.gridType = 'MUI DataGrid'; return result; }
      }

      // 6. Thử Ant Design Table
      var antTable = document.querySelector('.ant-table');
      if (antTable) {
        result = extractGrid('.ant-table-thead th', '.ant-table-tbody tr', 'td', antTable);
        if (result) { result.gridType = 'Ant Design Table'; return result; }
      }

      return null;
    })()
  `);

  // 3. Buttons
  const buttons = await page.evaluate(`
    (function() {
      var results = [];
      document.querySelectorAll('button, [role="button"], a.btn, [class*="btn"]').forEach(function(el) {
        var text = (el.textContent || '').trim().replace(/[\\u0000-\\u001F]/g, '');
        var ariaLabel = el.getAttribute('aria-label') || '';
        var title = el.getAttribute('title') || '';
        var displayText = text || ariaLabel || title;
        if (displayText && displayText.length <= 60) {
          var style = window.getComputedStyle(el);
          results.push({
            text: displayText,
            tag: el.tagName.toLowerCase(),
            className: el.className || '',
            title: title,
            backgroundColor: style.backgroundColor,
            color: style.color
          });
        }
      });
      return results;
    })()
  `);

  // 4. Navigation
  const navigation = await page.evaluate(`
    (function() {
      var nav = {};

      var breadcrumb = [];
      document.querySelectorAll('[class*="breadcrumb"] *, .breadcrumb *').forEach(function(el) {
        var t = (el.textContent || '').trim();
        if (t && t.length < 50 && breadcrumb.indexOf(t) === -1) breadcrumb.push(t);
      });
      if (breadcrumb.length) nav.breadcrumb = breadcrumb;

      var tabs = [];
      document.querySelectorAll('[role="tab"], .tab, [class*="tab-item"]').forEach(function(el) {
        var t = (el.textContent || '').trim();
        if (t && tabs.indexOf(t) === -1) tabs.push(t);
      });
      if (tabs.length) nav.tabs = tabs;

      var menuItems = [];
      document.querySelectorAll('[class*="menu"] a, [class*="nav"] a, .sidebar a, [class*="sidebar"] a').forEach(function(el) {
        var t = (el.textContent || '').trim();
        if (t && t.length < 50 && menuItems.indexOf(t) === -1) menuItems.push(t);
      });
      if (menuItems.length) nav.menuItems = menuItems;

      return nav;
    })()
  `);

  const snapshot = {
    title: await page.title(),
    url: page.url(),
    fields,
    table: tableInfo,
    buttons,
    navigation,
  };

  // Lưu dữ liệu
  writeFileSync(
    join(CONFIG.outputDir, 'raw', 'page-snapshot.json'),
    JSON.stringify({ ...snapshot, timestamp: new Date().toISOString() }, null, 2)
  );
  writeFileSync(
    join(CONFIG.outputDir, 'analysis', 'api-requests.json'),
    JSON.stringify(apiRequests, null, 2)
  );

  // ================================================================
  // === PHASE 2: CLONE FORM THÊM MỚI (SUB-PAGE HOẶC DIALOG) =======
  // ================================================================
  console.log('\n🔍 Đang tìm nút "Thêm" để mở form...');

  /** Lưu URL master trước khi bấm */
  const masterUrl = page.url();

  /** Snapshot của form thêm mới (sub-page hoặc dialog) */
  let formSnapshot: any = null;

  // Tìm nút Thêm chính (không phải "Thêm nhanh")
  const addBtnSelectors = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm"):not(:has-text("nhanh"))',
    'button.ms-button-primary:has-text("Thêm")',
  ];

  let addClicked = false;
  for (const sel of addBtnSelectors) {
    try {
      const btn = page.locator(sel).first();
      if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
        const btnText = (await btn.textContent().catch(() => '') || '').trim().substring(0, 40);
        console.log(`   🖱️ Bấm nút: "${btnText}"`);
        await btn.click();
        addClicked = true;
        break;
      }
    } catch { /* bỏ qua */ }
  }

  if (!addClicked) {
    console.log('   ⚠️ Không tìm thấy nút "Thêm" để bấm.');
  } else {
    await page.waitForTimeout(2000);

    // === KIỂM TRA SUB-PAGE NAVIGATION (MISA mở sub-page thay vì dialog) ===
    const newUrl = page.url();
    const isSubPage = newUrl !== masterUrl;

    if (isSubPage) {
      console.log(`   🔀 Sub-page: ${newUrl}`);
      await page.waitForTimeout(2000);

      // Chụp ảnh fullpage của sub-page
      await page.screenshot({
        path: join(CONFIG.outputDir, 'screenshots', 'form-subpage.png'),
        fullPage: true,
      });
      console.log('📸 Đã chụp fullpage sub-page');

      // === TRÍCH FORM FIELDS TRÊN SUB-PAGE ===
      const subFields = await page.evaluate(`
        (function() {
          var fs = [];
          document.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
            var id = el.id;
            var label = '';
            if (id) {
              var lbl = document.querySelector('label[for="' + id + '"]');
              if (lbl) label = (lbl.textContent || '').trim();
            }
            if (!label) {
              var p = el.closest('td, .field, .form-group, .form-item, [class*="field"], [class*="row"], .ms-field');
              if (p) {
                var lbl = p.querySelector('label, .label, [class*="label"], [class*="title"]');
                if (lbl) label = (lbl.textContent || '').trim();
              }
            }
            if (!label) {
              // Tìm label liền kề trước đó
              var prev = el.previousElementSibling;
              if (prev && prev.tagName === 'LABEL') label = (prev.textContent || '').trim();
            }
            if (!label) label = el.getAttribute('placeholder') || el.getAttribute('aria-label') || '';

            var rect = el.getBoundingClientRect();
            // Bỏ qua element ẩn hoặc quá nhỏ
            if (rect.width < 10 || rect.height < 10) return;

            fs.push({
              tag: el.tagName.toLowerCase(),
              type: el.getAttribute('type') || '',
              name: el.getAttribute('name') || '',
              id: id || '',
              placeholder: el.getAttribute('placeholder') || '',
              label: label,
              required: el.hasAttribute('required'),
              readOnly: el.hasAttribute('readonly') || el.getAttribute('aria-readonly') === 'true',
              disabled: el.hasAttribute('disabled'),
              maxLength: el.getAttribute('maxlength') || '',
              className: (el.className || '').substring(0, 80),
              top: Math.round(rect.top),
              left: Math.round(rect.left),
            });
          });
          // Sắp xếp theo vị trí
          fs.sort(function(a, b) {
            if (Math.abs(a.top - b.top) < 25) return a.left - b.left;
            return a.top - b.top;
          });
          return fs;
        })()
      `);

      // === TRÍCH BUTTONS TRÊN SUB-PAGE ===
      const subButtons = await page.evaluate(`
        (function() {
          var results = [];
          document.querySelectorAll('button, [role="button"]').forEach(function(el) {
            var text = (el.textContent || '').trim().replace(/[\\u0000-\\u001F]/g, '');
            var ariaLabel = el.getAttribute('aria-label') || '';
            var title = el.getAttribute('title') || '';
            var displayText = text || ariaLabel || title;
            if (displayText && displayText.length <= 60) {
              var style = window.getComputedStyle(el);
              var rect = el.getBoundingClientRect();
              results.push({
                text: displayText,
                tag: el.tagName.toLowerCase(),
                className: (el.className || '').substring(0, 60),
                backgroundColor: style.backgroundColor,
                color: style.color,
                top: Math.round(rect.top),
                left: Math.round(rect.left),
              });
            }
          });
          results.sort(function(a, b) { return a.top - b.top || a.left - b.left; });
          return results;
        })()
      `);

      // === TRÍCH TABS TRÊN SUB-PAGE ===
      const subTabs = await page.evaluate(`
        (function() {
          var tabs = [];
          document.querySelectorAll('[role="tab"], .tab, [class*="tab-item"], [class*="tab-btn"], .ms-tabs-btn').forEach(function(el) {
            var t = (el.textContent || '').trim();
            if (t && tabs.indexOf(t) === -1) tabs.push(t);
          });
          return tabs;
        })()
      `);

      // === TRÍCH TABLE TRÊN SUB-PAGE (nếu có) ===
      const subTable = await page.evaluate(`
        (function() {
          function extractGrid(hSel, rSel, cSel, ctx) {
            var hdrs = [];
            (ctx || document).querySelectorAll(hSel).forEach(function(h) {
              var t = (h.textContent || '').trim().replace(/[\\u0000-\\u001F]/g, '').trim();
              if (t) hdrs.push(t);
            });
            if (hdrs.length === 0) return null;
            var rows = [], cnt = 0;
            (ctx || document).querySelectorAll(rSel).forEach(function(row) {
              if (row.querySelector('th, [role="columnheader"]')) return;
              cnt++;
              if (rows.length >= 5) return;
              var cells = [];
              row.querySelectorAll(cSel).forEach(function(td) {
                cells.push((td.textContent || '').trim().replace(/[\\u0000-\\u001F]/g, '').trim());
              });
              if (cells.length > 0) rows.push(cells);
            });
            return { headers: hdrs, sampleRows: rows, rowCount: cnt };
          }
          // MISA table trên sub-page
          var mt = document.querySelector('.ms-table-viewer');
          if (mt) { var r = extractGrid('.ms-th-viewer', '.ms-tbody-viewer tr, tbody tr', 'td, .ms-td-viewer', mt); if (r) { r.gridType = 'MISA ms-table-viewer'; return r; } }
          // HTML table
          var r = extractGrid('thead th', 'tbody tr', 'td'); if (r && r.headers.length > 0) { r.gridType = 'HTML table'; return r; }
          return null;
        })()
      `);

      formSnapshot = {
        type: 'sub-page',
        url: newUrl,
        title: await page.title(),
        fields: subFields,
        buttons: subButtons,
        tabs: subTabs,
        table: subTable,
      };

      // === QUAY LẠI MASTER PAGE ===
      await page.goBack();
      await page.waitForTimeout(1500);
      console.log('   ↩️ Đã quay lại Master Page');
    } else {
      // === FALLBACK: DIALOG/MODAL ===
      const dialogSelectors = [
        '[role="dialog"]', '.ms-dialog', '.ms-modal', '.ms-popup',
        '.modal', '.dialog', '[class*="dialog"]', '[class*="modal"]', '.popup',
      ];
      let dialogEl: any = null;
      for (const sel of dialogSelectors) {
        const el = page.locator(sel).first();
        if (await el.count() > 0 && await el.isVisible().catch(() => false)) {
          const inputCount = await el.locator('input:not([type="hidden"]), select, textarea').count().catch(() => 0);
          if (inputCount > 0) { dialogEl = el; console.log(`   ✅ Dialog (${inputCount} inputs, ${sel})`); break; }
        }
      }

      if (dialogEl) {
        await dialogEl.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'form-dialog.png') });
        console.log('📸 Đã chụp dialog');

        const dFields = await page.evaluate(`
          (function() {
            var d = document.querySelector('[role="dialog"], .ms-dialog, .modal, .dialog, [class*="dialog"], [class*="modal"]');
            if (!d) return [];
            var fs = [];
            d.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
              var label = '';
              if (el.id) { var lbl = d.querySelector('label[for="' + el.id + '"]'); if (lbl) label = (lbl.textContent || '').trim(); }
              if (!label) label = el.getAttribute('placeholder') || '';
              var rect = el.getBoundingClientRect();
              fs.push({ tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || 'text', name: el.getAttribute('name')||'', label: label, placeholder: el.getAttribute('placeholder')||'', required: el.hasAttribute('required'), className: (el.className||'').substring(0,60), top: Math.round(rect.top), left: Math.round(rect.left) });
            });
            fs.sort(function(a,b) { return Math.abs(a.top-b.top)<20 ? a.left-b.left : a.top-b.top; });
            return fs;
          })()
        `);

        const dButtons = await page.evaluate(`
          (function() {
            var d = document.querySelector('[role="dialog"], .ms-dialog, .modal, .dialog, [class*="dialog"], [class*="modal"]');
            if (!d) return [];
            var results = [];
            var footer = d.querySelector('[class*="footer"]');
            (footer || d).querySelectorAll('button').forEach(function(el) {
              var t = (el.textContent||'').trim();
              if (t && t.length <= 40) { var s = window.getComputedStyle(el); results.push({ text: t, backgroundColor: s.backgroundColor, color: s.color }); }
            });
            return results;
          })()
        `);

        formSnapshot = { type: 'dialog', fields: dFields, buttons: dButtons };
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        console.log('   ❎ Đã đóng dialog');
      } else {
        console.log('   ⚠️ Không tìm thấy dialog sau khi bấm nút Thêm.');
      }
    }
  }

  // Lưu form snapshot
  if (formSnapshot) {
    writeFileSync(
      join(CONFIG.outputDir, 'raw', 'form-snapshot.json'),
      JSON.stringify({ ...formSnapshot, timestamp: new Date().toISOString() }, null, 2)
    );
  }

  // === TỔNG KẾT ===
  console.log('\n✅ HOÀN THÀNH! Kết quả lưu tại:', CONFIG.outputDir);
  console.log(`   📋 Master Page: ${snapshot.fields.length} fields`);
  console.log(`   📊 ${snapshot.table?.headers?.length || 0} table columns (${snapshot.table?.rowCount || 0} rows)`);
  console.log(`   🔘 ${snapshot.buttons.length} buttons`);
  console.log(`   🌐 ${apiRequests.length} API requests`);
  if (formSnapshot) {
    const fType = formSnapshot.type === 'sub-page' ? 'Sub-page' : 'Dialog';
    console.log(`   🪟 ${fType} Form: ${formSnapshot.fields?.length || 0} fields, ${formSnapshot.buttons?.length || 0} buttons`);
    if (formSnapshot.tabs?.length) console.log(`   📑 Form tabs: ${formSnapshot.tabs.join(', ')}`);
    if (formSnapshot.table?.headers?.length) console.log(`   📊 Form table: ${formSnapshot.table.headers.length} columns (${formSnapshot.table.rowCount} rows)`);
  }
  if (snapshot.navigation.breadcrumb) {
    console.log(`   🧭 Breadcrumb: ${snapshot.navigation.breadcrumb.join(' > ')}`);
  }

  console.log('\n📸 Ảnh chụp: screenshots/ (fullpage, header, filter, table, pagination, sidebar, form-subpage|form-dialog)');
  console.log('📄 Dữ liệu: raw/page-snapshot.json + raw/form-snapshot.json');
  console.log('🔌 API: analysis/api-requests.json');

  // 🔄 Giữ browser mở để tái sử dụng cho lần clone tiếp theo
  console.log('🔄 Browser vẫn mở — tái sử dụng cho lần clone sau.');
}

main().catch((err) => {
  console.error('❌ Lỗi:', err);
  process.exit(1);
});
