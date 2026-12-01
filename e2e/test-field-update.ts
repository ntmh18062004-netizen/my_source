/**
 * Script TEST FIELD UPDATE — Dùng chung cho mọi dialog/form
 *
 * Cách dùng:
 *   1. Sửa CONFIG bên dưới (route, dialog selector, form name)
 *   2. Chạy: npx tsx e2e/test-field-update.ts
 *
 * Script tự động:
 *   - Login (nếu cần) với credentials mặc định
 *   - Navigate đến màn hình
 *   - Mở dialog Thêm mới
 *   - Quét toàn bộ fields
 *   - Fill dữ liệu test
 *   - Lưu
 *   - Mở lại dialog Sửa
 *   - Đọc giá trị sau lưu → so sánh → báo cáo
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { createConnection } from 'node:net';

// ═══════════════════════════════════════════════════════════
// 🎯 CONFIG — SỬA TẠI ĐÂY
// ═══════════════════════════════════════════════════════════
const CONFIG = {
  /** Hash route của màn hình cần test */
  route: '#/ketoan/danh-muc/nhan-vien',

  /** Tên form/dialog (dùng trong báo cáo) */
  formName: 'Nhân viên',

  /** Selector nút Thêm mới */
  addButtonSelector: '[data-qa="btn_them_moi"]',

  /** Selector nút Sửa (dòng đầu tiên trong table) */
  editButtonSelector: '[data-qa="btn_sua"]',

  /** Selector nút Lưu trong dialog */
  saveButtonSelector: '[data-qa="btn_luu"]',

  /** Selector dialog container */
  dialogSelector: '[role="dialog"]',

  /** Thời gian chờ giữa các thao tác (ms) */
  waitTime: 500,

  /** Thời gian chờ sau khi lưu (ms) */
  saveWaitTime: 1500,

  /** Thời gian chờ load trang (ms) */
  pageLoadWaitTime: 800,
};

// ═══════════════════════════════════════════════════════════
// 🔑 CREDENTIALS
// ═══════════════════════════════════════════════════════════
const AUTH = {
  baseUrl: 'http://localhost:3000',
  username: '0985908750',
  password: 'Hoadon@2022!#',
};

// ═══════════════════════════════════════════════════════════
// 🛠 HELPERS
// ═══════════════════════════════════════════════════════════

let counter = 0;

function generateTestValue(field: any): string {
  counter++;
  const label = (field.label || '').toLowerCase();
  const name = (field.name || '').toLowerCase();
  const dataQa = (field.dataQa || '').toLowerCase();

  if (label.includes('email') || name.includes('email') || dataQa.includes('email'))
    return `test-auto-${counter}@example.com`;
  if (label.includes('điện thoại') || label.includes('sđt') || label.includes('phone') || name.includes('phone') || dataQa.includes('phone'))
    return `098${String(counter).padStart(7, '0')}`;
  if (label.includes('mst') || label.includes('mã số thuế') || name.includes('tax') || dataQa.includes('tax'))
    return `0123456${String(counter).padStart(3, '0')}`;
  if (label.includes('số tài khoản') || name.includes('account') || dataQa.includes('account'))
    return `${counter}234567890`;
  if (field.type === 'number')
    return String(10000 + counter);
  if (label.includes('mã') || name.includes('code') || dataQa.includes('ma'))
    return `TEST-${Date.now().toString(36).toUpperCase()}-${counter}`;
  if (label.includes('tên') || name.includes('name') || dataQa.includes('ten'))
    return `Test Tự Động ${counter} - ${field.label || field.name}`;
  if (label.includes('địa chỉ') || name.includes('address') || dataQa.includes('dia_chi'))
    return '123 Đường Test, P.Bến Thành, Q.1, TP.HCM';
  if (label.includes('mô tả') || label.includes('ghi chú') || name.includes('description') || dataQa.includes('mo_ta'))
    return `[TEST AUTO] Mô tả kiểm tra field update - #${counter}`;
  if (label.includes('link') || label.includes('url') || label.includes('website'))
    return `https://test-${counter}.example.com`;
  if (field.type === 'email') return `test-auto-${counter}@example.com`;
  if (field.type === 'tel') return `098${String(counter).padStart(7, '0')}`;

  return `TEST-${counter}`;
}

function normalizeForCompare(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/[–—−]/g, '-')
    .trim()
    .toLowerCase();
}

function getFailReason(key: string, expected: string, actual: string): string {
  if (!actual || actual === '(không đọc được)')
    return 'Giá trị trả về rỗng → field có thể không được map với BE hoặc không có trong API response';
  if (expected.length !== actual.length)
    return `Độ dài khác nhau (mong đợi ${expected.length}, thực tế ${actual.length}) → có thể bị truncate`;
  const expNoNum = normalizeForCompare(expected.replace(/[0-9]/g, ''));
  const actNoNum = normalizeForCompare(actual.replace(/[0-9]/g, ''));
  if (expNoNum === actNoNum)
    return 'Chỉ khác số → định dạng số (dấu phân cách, thập phân) bị thay đổi khi lưu';
  if (actual.includes('??') || actual.includes('�'))
    return 'Lỗi encoding Unicode → BE không hỗ trợ UTF-8 hoặc double-encode';
  return 'Giá trị khác biệt → kiểm tra mapping FE-BE, format, hoặc transform trong hook';
}

// ═══════════════════════════════════════════════════════════
// 🌐 BROWSER SETUP
// ═══════════════════════════════════════════════════════════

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
    const browser = await chromium.connectOverCDP('http://localhost:9222');
    const contexts = browser.contexts();
    if (contexts.length === 0) return null;
    const page = await contexts[0].newPage();
    console.log('✅ Đã connect daemon CDP.');
    return { browser, context: contexts[0], page };
  } catch { return null; }
}

async function ensureLoggedIn(page: Page): Promise<void> {
  await page.goto(AUTH.baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(CONFIG.pageLoadWaitTime);

  // Kiểm tra xem có cần login không
  const passInput = page.locator('input[type="password"]').first();
  const needLogin = await passInput.isVisible({ timeout: 3000 }).catch(() => false);

  if (needLogin) {
    console.log('🔐 Đang đăng nhập...');
    await page.getByPlaceholder(/0123456789/).first().fill(AUTH.username);
    await passInput.fill(AUTH.password);
    await page.getByRole('button', { name: /Đăng nhập/i }).click();
    await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2500);
    console.log('✅ Đăng nhập OK');
  } else {
    console.log('✅ Đã có session, không cần login');
  }
}

// ═══════════════════════════════════════════════════════════
// 🔍 QUÉT FIELDS
// ═══════════════════════════════════════════════════════════

async function scanFields(page: Page): Promise<any[]> {
  return page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const scope = dialog || document;

    const inputs = scope.querySelectorAll(
      'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [role="combobox"]'
    );

    return Array.from(inputs)
      .map((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return null;

        const htmlEl = el as HTMLElement;
        const inputEl = el as HTMLInputElement;

        const dataQa = htmlEl.getAttribute('data-qa') || '';
        const name = inputEl.name || '';
        const id = htmlEl.id || '';
        const placeholder = inputEl.placeholder || '';
        const type = inputEl.type || el.tagName.toLowerCase();
        const tag = el.tagName.toLowerCase();
        const role = htmlEl.getAttribute('role') || '';
        const value = inputEl.value || '';
        const disabled = htmlEl.hasAttribute('disabled');
        const readOnly = htmlEl.hasAttribute('readonly');

        let label = '';
        if (id) {
          const lbl = scope.querySelector(`label[for="${id}"]`);
          if (lbl) label = lbl.textContent?.trim() || '';
        }

        return {
          dataQa, name, id, type, tag, role, placeholder, label,
          disabled, readOnly, value,
          y: Math.round(rect.top), x: Math.round(rect.left),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a!.y - b!.y || a!.x - b!.x);
  }) as any[];
}

// ═══════════════════════════════════════════════════════════
// 🎯 LOCATOR BUILDER
// ═══════════════════════════════════════════════════════════

function getLocator(page: Page, field: any) {
  if (field.dataQa) return page.locator(`[data-qa="${field.dataQa}"]`);
  if (field.name) return page.locator(`[name="${field.name}"]`);
  if (field.id) return page.locator(`#${field.id}`);
  return null;
}

// ═══════════════════════════════════════════════════════════
// 🚀 MAIN
// ═══════════════════════════════════════════════════════════

async function main() {
  console.log(`\n🧪 TEST FIELD UPDATE — ${CONFIG.formName}`);
  console.log(`   Route: ${AUTH.baseUrl}/${CONFIG.route}`);
  console.log('═'.repeat(60));

  // ── Kết nối browser ──
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;

  const daemon = await isDaemonRunning();
  if (daemon) {
    const conn = await connectToDaemon();
    if (conn) {
      browser = conn.browser;
      context = conn.context;
      page = conn.page;
    } else {
      browser = await chromium.launch({ headless: false });
      context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      page = await context.newPage();
    }
  } else {
    console.log('⚠️ Daemon không chạy, mở browser mới.');
    browser = await chromium.launch({ headless: false });
    context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    page = await context.newPage();
  }

  try {
    // ── B1: Login & Navigate ──
    await ensureLoggedIn(page);
    await page.goto(`${AUTH.baseUrl}/${CONFIG.route}`);
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);

    // Đóng popup thông báo nếu có
    await page.getByRole('button', { name: /Đã hiểu|OK|Đồng ý/i }).click({ timeout: 3000 }).catch(() => {});

    // ── B2: Mở dialog Thêm mới ──
    console.log('\n📋 Bước 1: Mở dialog Thêm mới...');
    try {
      await page.locator(CONFIG.addButtonSelector).click({ timeout: 5000 });
    } catch {
      // Fallback: tìm button có text "Thêm"
      await page.getByRole('button', { name: /Thêm/i }).first().click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.waitTime);

    // ── B3: Quét fields ──
    console.log('📋 Bước 2: Quét fields trong dialog...');
    const fields = await scanFields(page);

    if (fields.length === 0) {
      console.log('❌ KHÔNG TÌM THẤY FIELD NÀO TRONG DIALOG!');
      console.log('   Kiểm tra: dialog đã mở chưa? Selector dialog đúng không?');
      await page.screenshot({ path: 'test-results/field-update-no-fields.png', fullPage: true });
      return;
    }

    console.log(`   Tìm thấy ${fields.length} fields:`);
    for (const f of fields) {
      const id = f.dataQa || f.name || f.id;
      const hasQa = f.dataQa ? '✅' : '⚠️';
      console.log(`   ${hasQa} ${id.padEnd(30)} [${f.type}] ${f.label || ''}`);
    }

    const missingQa = fields.filter(f => !f.dataQa && !f.disabled && !f.readOnly);
    if (missingQa.length > 0) {
      console.log(`\n⚠️ CẢNH BÁO: ${missingQa.length} fields KHÔNG có data-qa:`);
      missingQa.forEach(f => console.log(`   → ${f.name || f.id} (${f.label || f.placeholder})`));
    }

    // ── B4: Fill dữ liệu test ──
    console.log('\n📋 Bước 3: Fill dữ liệu test...');
    const filledData: Record<string, string> = {};

    for (const field of fields) {
      if (field.disabled || field.readOnly) {
        console.log(`   ⏭️ Bỏ qua field disabled/readOnly: ${field.dataQa || field.name}`);
        continue;
      }

      const locator = getLocator(page, field);
      if (!locator) {
        console.log(`   ❌ Không tìm được locator cho: ${field.name || field.id}`);
        continue;
      }

      const key = field.dataQa || field.name || field.id;
      const testValue = generateTestValue(field);

      try {
        if (field.role === 'combobox') {
          // SearchCombobox: click mở → chọn option đầu tiên
          await locator.click();
          await page.waitForTimeout(300);
          const firstOption = page.locator('[role="option"]').first();
          if (await firstOption.isVisible({ timeout: 2000 }).catch(() => false)) {
            const optionText = await firstOption.textContent();
            await firstOption.click();
            await page.waitForTimeout(200);
            filledData[key] = optionText?.trim() || '';
            console.log(`   ✅ ${key} → chọn "${filledData[key]}"`);
          } else {
            console.log(`   ⚠️ ${key} → combobox không có option`);
          }
        } else if (field.tag === 'select') {
          const options = await locator.locator('option').all();
          if (options.length > 1) {
            await locator.selectOption({ index: 1 });
            filledData[key] = await locator.inputValue();
            console.log(`   ✅ ${key} → "${filledData[key]}"`);
          }
        } else {
          await locator.fill(testValue);
          filledData[key] = testValue;
          console.log(`   ✅ ${key} → "${testValue}"`);
        }
      } catch (e: any) {
        console.log(`   ❌ ${key} → LỖI: ${e.message}`);
      }
    }

    console.log(`\n   📝 Đã fill ${Object.keys(filledData).length} fields`);

    // ── B5: Lưu ──
    console.log('\n📋 Bước 4: Lưu...');
    try {
      await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
    } catch {
      await page.getByRole('button', { name: /Lưu|Cất|Lưu lại/i }).click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.saveWaitTime);

    // Kiểm tra có lỗi validate không
    const validationError = await page.locator('[role="alert"], .text-destructive, [data-qa="validation-error"]').first().isVisible({ timeout: 1000 }).catch(() => false);
    if (validationError) {
      const errorText = await page.locator('[role="alert"], .text-destructive').first().textContent().catch(() => '');
      console.log(`   ❌ LỖI VALIDATE: ${errorText}`);
      // Đóng dialog
      await page.getByRole('button', { name: /Hủy|Đóng|Cancel/i }).click({ timeout: 3000 }).catch(() => {});
      return;
    }

    // Kiểm tra toast thành công
    const toast = await page.locator('[data-sonner-toaster] li, .toast').first().textContent().catch(() => '');
    console.log(`   Toast: ${toast || '(không có toast)'}`);

    // ── B6: Tìm bản ghi vừa tạo → mở Sửa ──
    console.log('\n📋 Bước 5: Mở lại dialog Sửa để đọc dữ liệu...');

    // Tìm theo mã (nếu có)
    const maKey = Object.keys(filledData).find(k => k.includes('ma') || k.includes('code'));
    if (maKey && filledData[maKey]) {
      try {
        await page.locator('[data-qa="i_keyword"]').fill(filledData[maKey]);
        await page.locator('[data-qa="btn_tim_kiem"]').click();
        await page.waitForTimeout(1000);
      } catch { /* fallback */ }
    }

    // Bấm Sửa dòng đầu tiên
    await page.waitForTimeout(500);
    try {
      await page.locator(CONFIG.editButtonSelector).first().click({ timeout: 5000 });
    } catch {
      await page.locator('.icon-primary').first().click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.waitTime);

    // ── B7: Đọc lại dữ liệu ──
    console.log('📋 Bước 6: Đọc lại dữ liệu sau lưu...');
    const savedData: Record<string, string> = {};

    for (const field of fields) {
      if (field.disabled || field.readOnly) continue;

      const locator = getLocator(page, field);
      if (!locator) continue;

      const key = field.dataQa || field.name || field.id;

      try {
        if (field.role === 'combobox') {
          savedData[key] = (await locator.textContent())?.trim() || '';
        } else {
          savedData[key] = (await locator.inputValue()) || '';
        }
      } catch {
        savedData[key] = '(không đọc được)';
      }
    }

    // ── B8: So sánh & báo cáo ──
    console.log('\n' + '═'.repeat(60));
    console.log(`📊 KẾT QUẢ TEST FIELD UPDATE — ${CONFIG.formName}`);
    console.log('═'.repeat(60));

    const results: { field: string; expected: string; actual: string; ok: boolean; note: string }[] = [];

    for (const [key, expectedValue] of Object.entries(filledData)) {
      const actualValue = savedData[key] || '(không đọc được)';
      const ok = normalizeForCompare(actualValue) === normalizeForCompare(expectedValue);

      results.push({
        field: key,
        expected: expectedValue,
        actual: actualValue,
        ok,
        note: ok ? '✅ OK' : getFailReason(key, expectedValue, actualValue),
      });
    }

    const okCount = results.filter(r => r.ok).length;
    const failCount = results.filter(r => !r.ok).length;

    console.log(`✅ OK: ${okCount}  ❌ LỖI: ${failCount}  📋 Tổng: ${results.length}`);
    console.log('─'.repeat(60));

    for (const r of results) {
      console.log(`${r.ok ? '✅' : '❌'} ${r.field}`);
      if (!r.ok) {
        console.log(`   Mong đợi: "${r.expected}"`);
        console.log(`   Thực tế:  "${r.actual}"`);
        console.log(`   Lý do:    ${r.note}`);
      }
    }

    if (failCount > 0) {
      console.log('─'.repeat(60));
      console.log('🔧 HÀNH ĐỘNG ĐỀ XUẤT:');
      const fails = results.filter(r => !r.ok);
      fails.forEach((r, i) => {
        console.log(`  ${i + 1}. ${r.field}: ${r.note}`);
      });
    }

    console.log('═'.repeat(60));

    // Chụp ảnh dialog để user xem
    await page.screenshot({ path: `test-results/field-update-${CONFIG.formName.replace(/\s+/g, '-').toLowerCase()}.png`, fullPage: true });

  } catch (e: any) {
    console.log(`\n❌ LỖI KHÔNG MONG ĐỢI: ${e.message}`);
    await page.screenshot({ path: 'test-results/field-update-error.png', fullPage: true });
  } finally {
    // KHÔNG đóng browser nếu dùng daemon
    const usingDaemon = await isDaemonRunning();
    if (!usingDaemon) {
      await browser.close();
    }
    console.log('\n🏁 Test hoàn tất.');
  }
}

main().catch(console.error);
