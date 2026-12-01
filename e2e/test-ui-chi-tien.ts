/**
 * Script TEST UI — Test field mapping FE-BE cho Phiếu chi tiền gửi (TGChiDialog)
 *
 * Cách dùng:
 *   1. Chạy: npx tsx e2e/test-ui-chi-tien.ts
 *
 * Tự động:
 *   - Login localhost:3000 (0985908750 / Hoadon@2022!#)
 *   - Navigate đến route #/ketoan/tien-gui/chi-tien
 *   - Mở dialog Thêm mới → Fill fields → Lưu → Chặn payload + response
 *   - Báo cáo field thiếu trong payload, response
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';

// ═══════════════════════════════════════════════════════════
// 🎯 CONFIG
// ═══════════════════════════════════════════════════════════
const CONFIG = {
  route: '#/ketoan/tien-gui/chi-tien',
  formName: 'Phiếu chi tiền gửi (TGChiDialog)',
  testMode: 'create-only' as 'all' | 'create-only' | 'update-only' | 'fk-only',

  /** Selector nút Thêm mới */
  addButtonSelector: '[data-qa="btn_them_moi"]',
  /** Selector nút Lưu (create mode) */
  saveButtonSelector: '[data-qa="pc_btn_luu"]',
  /** Selector dialog container */
  dialogSelector: '[role="dialog"]',

  /** FK fields cần kiểm tra đặc biệt */
  fkFields: [
    { dataQa: 'pc_sel_tk_chi', fkField: 'bankAccountID', displayFields: ['bankAccountNumber', 'bankName'] },
    { dataQa: 'pc_sel_doi_tuong', fkField: 'accountObjectID', displayFields: ['accountObjectCode', 'accountObjectName'] },
    { dataQa: 'pc_sel_nop_vao_tk', fkField: 'toBankAccountID', displayFields: ['toBankAccountNumber', 'toBankName'] },
    { dataQa: 'pc_sel_nhan_vien', fkField: 'employeeID', displayFields: ['employeeCode', 'employeeName'] },
  ],

  waitTime: 600,
  saveWaitTime: 2500,
  pageLoadWaitTime: 1000,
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
// 📡 NETWORK INTERCEPTOR
// ═══════════════════════════════════════════════════════════

interface CapturedRequest {
  url: string;
  method: string;
  postData?: string;
  timestamp: number;
}

interface CapturedResponse {
  url: string;
  status: number;
  body?: string;
  timestamp: number;
}

const capturedRequests: CapturedRequest[] = [];
const capturedResponses: CapturedResponse[] = [];

function setupNetworkInterceptor(page: Page) {
  page.on('request', (request) => {
    if (request.method() === 'POST' || request.method() === 'PUT' || request.method() === 'PATCH') {
      capturedRequests.push({
        url: request.url(),
        method: request.method(),
        postData: request.postData() || undefined,
        timestamp: Date.now(),
      });
    }
  });

  page.on('response', async (response) => {
    const url = response.url();
    const method = response.request().method();
    if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'GET') {
      try {
        const body = await response.text();
        capturedResponses.push({
          url,
          status: response.status(),
          body: body.length < 50000 ? body : body.substring(0, 50000) + '...(truncated)',
          timestamp: Date.now(),
        });
      } catch {
        capturedResponses.push({ url, status: response.status(), timestamp: Date.now() });
      }
    }
  });
}

function clearCapturedData() {
  capturedRequests.length = 0;
  capturedResponses.length = 0;
}

function getLastApiCall(): CapturedRequest | undefined {
  return [...capturedRequests].reverse().find(r =>
    r.postData && !r.url.includes('/auth/') && !r.url.includes('/login')
  );
}

function getLastApiResponse(): CapturedResponse | undefined {
  return [...capturedResponses].reverse().find(r =>
    r.body && !r.url.includes('/auth/') && !r.url.includes('/login')
  );
}

// ═══════════════════════════════════════════════════════════
// 🛠 HELPERS
// ═══════════════════════════════════════════════════════════

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

function normalizeForCompare(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/[–—−]/g, '-').trim().toLowerCase();
}

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, newKey));
    } else if (Array.isArray(value)) {
      result[newKey] = JSON.stringify(value);
    } else {
      result[newKey] = value;
    }
  }
  return result;
}

// ═══════════════════════════════════════════════════════════
// 🌐 BROWSER SETUP
// ═══════════════════════════════════════════════════════════

function isDaemonRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = createConnection({ port: 9222, host: '127.0.0.1' }, () => {
      sock.destroy(); resolve(true);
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
// 🔍 QUÉT FIELDS TRONG DIALOG
// ═══════════════════════════════════════════════════════════

interface ScannedField {
  dataQa: string;
  name: string;
  id: string;
  type: string;
  tag: string;
  role: string;
  placeholder: string;
  label: string;
  disabled: boolean;
  readOnly: boolean;
  value: string;
  y: number;
  x: number;
}

async function scanFields(page: Page): Promise<ScannedField[]> {
  return page.evaluate((dialogSelector) => {
    const dialog = document.querySelector(dialogSelector);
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
  }, CONFIG.dialogSelector) as ScannedField[];
}

// ═══════════════════════════════════════════════════════════
// 🎯 LOCATOR BUILDER
// ═══════════════════════════════════════════════════════════

function getLocator(page: Page, field: ScannedField) {
  if (field.dataQa) return page.locator(`[data-qa="${field.dataQa}"]`).first();
  if (field.name) return page.locator(`[name="${field.name}"]`).first();
  if (field.id) return page.locator(`#${field.id}`).first();
  return null;
}

// ═══════════════════════════════════════════════════════════
// 🚀 MAIN
// ═══════════════════════════════════════════════════════════

async function main() {
  console.log(`\n🧪 TEST UI — ${CONFIG.formName}`);
  console.log(`   Route: ${AUTH.baseUrl}/${CONFIG.route}`);
  console.log(`   Mode: ${CONFIG.testMode}`);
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

  setupNetworkInterceptor(page);

  try {
    // ── B1: Login & Navigate ──
    await ensureLoggedIn(page);
    await page.goto(`${AUTH.baseUrl}/${CONFIG.route}`);
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);

    // Đóng popup nếu có
    await page.getByRole('button', { name: /Đã hiểu|OK|Đồng ý/i }).click({ timeout: 3000 }).catch(() => {});

    // ── B2: Mở dialog Thêm mới ──
    console.log('\n📋 Bước 1: Mở dialog Thêm mới...');
    try {
      await page.locator(CONFIG.addButtonSelector).click({ timeout: 5000 });
    } catch {
      await page.getByRole('button', { name: /Thêm/i }).first().click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.waitTime);

    // ── B3: Quét fields ──
    console.log('📋 Bước 2: Quét fields trong dialog...');
    const fields = await scanFields(page);

    if (fields.length === 0) {
      console.log('❌ KHÔNG TÌM THẤY FIELD NÀO!');
      await page.screenshot({ path: 'test-results/test-ui-chi-tien-no-fields.png', fullPage: true });
      return;
    }

    console.log(`   Tìm thấy ${fields.length} fields:`);
    const editableFields = fields.filter(f => !f.disabled && !f.readOnly);
    for (const f of editableFields) {
      const id = f.dataQa || f.name || f.id;
      const hasQa = f.dataQa ? '✅' : '⚠️';
      console.log(`   ${hasQa} ${id.padEnd(35)} [${f.type}] ${f.label || ''}`);
    }

    const missingQa = editableFields.filter(f => !f.dataQa);
    if (missingQa.length > 0) {
      console.log(`\n⚠️ CẢNH BÁO: ${missingQa.length} fields KHÔNG có data-qa:`);
      missingQa.forEach(f => console.log(`   → ${f.name || f.id} (${f.label || f.placeholder})`));
    }

    // ── B4: Fill dữ liệu test ──
    console.log('\n📋 Bước 3: Fill dữ liệu test...');
    clearCapturedData();

    const filledData: Record<string, string> = {};

    // ── 4a: Chọn Tài khoản chi (TableSearchCombobox) ──
    console.log('\n  🔽 Chọn Tài khoản chi...');
    const tkChiTrigger = page.locator('[data-qa="pc_sel_tk_chi"] input').first();
    try {
      await tkChiTrigger.click({ timeout: 3000 });
      await page.waitForTimeout(800);
      // Đợi kết quả search load
      const firstOption = page.locator('[role="dialog"] [role="option"], [data-qa="pc_sel_tk_chi"] [role="option"]').first();
      const optionVisible = await firstOption.isVisible({ timeout: 5000 }).catch(() => false);
      if (!optionVisible) {
        // Fallback: gõ 1 ký tự để trigger search
        await tkChiTrigger.fill('1');
        await page.waitForTimeout(1000);
      }
      const opt = page.locator('[role="option"]').first();
      if (await opt.isVisible({ timeout: 3000 }).catch(() => false)) {
        const optText = await opt.textContent();
        await opt.click();
        await page.waitForTimeout(500);
        filledData['pc_sel_tk_chi'] = optText?.trim() || '';
        console.log(`   ✅ Tài khoản chi → "${filledData['pc_sel_tk_chi']}"`);
      } else {
        console.log('   ⚠️ Không tìm thấy option cho TK chi');
      }
    } catch (e: any) {
      console.log(`   ❌ TK chi error: ${e.message}`);
    }

    // ── 4b: Chọn Đối tượng (TableSearchCombobox) ──
    console.log('\n  🔽 Chọn Đối tượng...');
    const doiTuongTrigger = page.locator('[data-qa="pc_sel_doi_tuong"] input').first();
    try {
      await doiTuongTrigger.click({ timeout: 3000 });
      await page.waitForTimeout(800);
      const opt = page.locator('[role="option"]').first();
      if (await opt.isVisible({ timeout: 3000 }).catch(() => false)) {
        const optText = await opt.textContent();
        await opt.click();
        await page.waitForTimeout(500);
        filledData['pc_sel_doi_tuong'] = optText?.trim() || '';
        console.log(`   ✅ Đối tượng → "${filledData['pc_sel_doi_tuong']}"`);
      } else {
        // Fallback: gõ ký tự
        await doiTuongTrigger.fill('a');
        await page.waitForTimeout(1000);
        const opt2 = page.locator('[role="option"]').first();
        if (await opt2.isVisible({ timeout: 3000 }).catch(() => false)) {
          const optText = await opt2.textContent();
          await opt2.click();
          await page.waitForTimeout(500);
          filledData['pc_sel_doi_tuong'] = optText?.trim() || '';
          console.log(`   ✅ Đối tượng → "${filledData['pc_sel_doi_tuong']}"`);
        }
      }
    } catch (e: any) {
      console.log(`   ❌ Đối tượng error: ${e.message}`);
    }

    // ── 4c: Chọn Tài khoản nhận (TableSearchCombobox) ──
    console.log('\n  🔽 Chọn Tài khoản nhận...');
    const tkNhanTrigger = page.locator('[data-qa="pc_sel_nop_vao_tk"] input').first();
    try {
      await tkNhanTrigger.click({ timeout: 3000 });
      await page.waitForTimeout(800);
      const opt = page.locator('[role="option"]').first();
      if (await opt.isVisible({ timeout: 3000 }).catch(() => false)) {
        const optText = await opt.textContent();
        await opt.click();
        await page.waitForTimeout(500);
        filledData['pc_sel_nop_vao_tk'] = optText?.trim() || '';
        console.log(`   ✅ Tài khoản nhận → "${filledData['pc_sel_nop_vao_tk']}"`);
      }
    } catch (e: any) {
      console.log(`   ❌ TK nhận error: ${e.message}`);
    }

    // ── 4d: Fill các Input text ──
    console.log('\n  📝 Fill các Input text...');

    // Nội dung thanh toán (journal memo)
    const ndttLocator = page.locator('[data-qa="pc_i_noi_dung_tt"]');
    if (await ndttLocator.isVisible({ timeout: 2000 }).catch(() => false)) {
      const val = `[TEST] Chi tiền kiểm tra ${Date.now()}`;
      await ndttLocator.fill(val);
      filledData['pc_i_noi_dung_tt'] = val;
      console.log(`   ✅ Nội dung TT → "${val}"`);
    }

    // Địa chỉ (auto-fill từ đối tượng, nhưng ta vẫn ghi nhận để so sánh sau)
    await page.waitForTimeout(500);
    const diaChiLocator = page.locator('[data-qa="pc_i_dia_chi"]');
    try {
      const diaChiVal = await diaChiLocator.inputValue();
      filledData['pc_i_dia_chi'] = diaChiVal;
      console.log(`   ✅ Địa chỉ (auto-fill) → "${diaChiVal}"`);
    } catch { /* ignore */ }

    // Bank name (auto-fill từ TK chi)
    const bankNameLocator = page.locator('[data-qa="pc_i_bank_name"]');
    try {
      const bankNameVal = await bankNameLocator.inputValue();
      filledData['pc_i_bank_name'] = bankNameVal;
      console.log(`   ✅ Tên NH (auto-fill) → "${bankNameVal}"`);
    } catch { /* ignore */ }

    // Bank name nhận (auto-fill từ TK nhận)
    const toBankNameLocator = page.locator('[data-qa="pc_i_nop_vao_bank_name"]');
    try {
      const toBankNameVal = await toBankNameLocator.inputValue();
      filledData['pc_i_nop_vao_bank_name'] = toBankNameVal;
      console.log(`   ✅ Tên NH nhận (auto-fill) → "${toBankNameVal}"`);
    } catch { /* ignore */ }

    // ── 4e: Chọn Nhân viên (TableSearchCombobox) ──
    console.log('\n  🔽 Chọn Nhân viên...');
    const nvTrigger = page.locator('[data-qa="pc_sel_nhan_vien"] input').first();
    try {
      await nvTrigger.click({ timeout: 3000 });
      await page.waitForTimeout(800);
      const opt = page.locator('[role="option"]').first();
      if (await opt.isVisible({ timeout: 3000 }).catch(() => false)) {
        const optText = await opt.textContent();
        await opt.click();
        await page.waitForTimeout(500);
        filledData['pc_sel_nhan_vien'] = optText?.trim() || '';
        console.log(`   ✅ Nhân viên → "${filledData['pc_sel_nhan_vien']}"`);
      }
    } catch (e: any) {
      console.log(`   ❌ Nhân viên error: ${e.message}`);
    }

    // ── 4f: Fill Số chứng từ ──
    console.log('\n  📝 Fill Số chứng từ...');
    const refNoLocator = page.locator('[data-qa="pc_i_ref_no"]');
    try {
      const refNoVal = `CT${Date.now().toString(36).toUpperCase()}`;
      await refNoLocator.fill(refNoVal);
      filledData['pc_i_ref_no'] = refNoVal;
      console.log(`   ✅ Số CT → "${refNoVal}"`);
    } catch (e: any) {
      console.log(`   ❌ Số CT error: ${e.message}`);
    }

    // ── 4g: Chọn Loại chứng từ (Select) ──
    console.log('\n  🔽 Chọn Loại chứng từ...');
    const refTypeLocator = page.locator('[data-qa="chi_sel_ref_type"]');
    try {
      await refTypeLocator.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      const options = page.locator('[role="option"]');
      const optCount = await options.count();
      if (optCount > 0) {
        await options.first().click();
        await page.waitForTimeout(300);
        const selectedText = await refTypeLocator.textContent();
        filledData['chi_sel_ref_type'] = selectedText?.trim() || '';
        console.log(`   ✅ Loại CT → "${filledData['chi_sel_ref_type']}"`);
      }
    } catch (e: any) {
      console.log(`   ❌ Loại CT error: ${e.message}`);
    }

    // ── 4h: Chọn Phương thức thanh toán (Select) ──
    console.log('\n  🔽 Chọn Phương thức TT...');
    const pmLocator = page.locator('[data-qa="chi_sel_payment_method"]');
    try {
      await pmLocator.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      const options = page.locator('[role="option"]');
      const optCount = await options.count();
      if (optCount > 1) {
        await options.nth(1).click(); // Chọn option thứ 2 (khác mặc định)
        await page.waitForTimeout(300);
        const selectedText = await pmLocator.textContent();
        filledData['chi_sel_payment_method'] = selectedText?.trim() || '';
        console.log(`   ✅ Phương thức TT → "${filledData['chi_sel_payment_method']}"`);
      }
    } catch (e: any) {
      console.log(`   ❌ Phương thức TT error: ${e.message}`);
    }

    // ── 4i: Fill dòng hạch toán ──
    console.log('\n  📝 Fill dòng hạch toán...');
    // Nhấn Thêm dòng nếu chưa có dòng nào
    const addLineBtn = page.locator('[data-qa="chi_btn_them_dong"]');
    try {
      await addLineBtn.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      console.log('   ✅ Đã thêm dòng hạch toán');
    } catch {
      console.log('   ℹ️ Có thể đã có dòng mặc định');
    }

    // Fill diễn giải dòng 0
    const desc0 = page.locator('[data-qa="chi_desc_0"]');
    try {
      const descVal = '[TEST] Dòng hạch toán 1';
      await desc0.fill(descVal);
      filledData['chi_desc_0'] = descVal;
      console.log(`   ✅ Diễn giải dòng 0 → "${descVal}"`);
    } catch (e: any) {
      console.log(`   ⚠️ Diễn giải dòng 0: ${e.message}`);
    }

    // Fill số tiền dòng 0
    const amt0 = page.locator('[data-qa="chi_amt_0"]');
    try {
      const amtVal = '500000';
      await amt0.fill(amtVal);
      filledData['chi_amt_0'] = amtVal;
      console.log(`   ✅ Số tiền dòng 0 → "${amtVal}"`);
    } catch (e: any) {
      console.log(`   ⚠️ Số tiền dòng 0: ${e.message}`);
    }

    console.log(`\n   📝 Đã fill ${Object.keys(filledData).length} fields`);

    // ── B5: Lưu & chặn payload/response ──
    console.log('\n📋 Bước 4: Lưu (Create) + chặn API...');
    clearCapturedData(); // Clear trước khi lưu để bắt đúng API create

    try {
      await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
    } catch {
      await page.getByRole('button', { name: /Lưu|Cất/i }).click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.saveWaitTime);

    // Kiểm tra toast lỗi
    const toastError = page.locator('[role="alert"], .toast-error, .text-destructive').first();
    const hasToastError = await toastError.isVisible({ timeout: 1000 }).catch(() => false);
    if (hasToastError) {
      const toastText = await toastError.textContent().catch(() => '');
      console.log(`   ⚠️ Toast lỗi: "${toastText}"`);

      // Chụp ảnh dialog để debug
      await page.screenshot({ path: 'test-results/test-ui-chi-tien-error-dialog.png', fullPage: true });

      // Có thể cần thêm dữ liệu bắt buộc - thử fill thêm
      // Đóng toast
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);

      // Thử fill lại ngày
      try {
        const postedDateInput = page.locator('[data-qa="pc_dt_posted_date"] input, [data-qa="pc_dt_posted_date"]').first();
        if (await postedDateInput.isVisible({ timeout: 1000 }).catch(() => false)) {
          await postedDateInput.click();
          await page.waitForTimeout(300);
          // Chọn ngày hiện tại trong calendar
          const todayBtn = page.locator('[role="dialog"] button:has-text("Today"), button:has-text("Hôm nay")').first();
          const todayVisible = await todayBtn.isVisible({ timeout: 1000 }).catch(() => false);
          if (todayVisible) {
            await todayBtn.click();
          } else {
            // Click vào 1 ngày trong calendar
            const dayBtn = page.locator('button[name="day"], [role="gridcell"]:not([disabled])').first();
            if (await dayBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
              await dayBtn.click();
            }
          }
          await page.waitForTimeout(300);
        }
      } catch { /* ignore */ }

      // Fill refDate
      try {
        const refDateInput = page.locator('[data-qa="pc_dt_ref_date"] input, [data-qa="pc_dt_ref_date"]').first();
        if (await refDateInput.isVisible({ timeout: 1000 }).catch(() => false)) {
          await refDateInput.click();
          await page.waitForTimeout(300);
          const dayBtn = page.locator('button[name="day"], [role="gridcell"]:not([disabled])').first();
          if (await dayBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
            await dayBtn.click();
          }
          await page.waitForTimeout(300);
        }
      } catch { /* ignore */ }

      // Thử lưu lại
      try {
        await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
        await page.waitForTimeout(CONFIG.saveWaitTime);
      } catch { /* ignore */ }
    }

    // ── Phân tích payload & response ──
    const apiCall = getLastApiCall();
    const apiResponse = getLastApiResponse();

    let payload: Record<string, unknown> | null = null;
    let response: Record<string, unknown> | null = null;

    if (apiCall) {
      console.log(`\n📡 API Gọi: ${apiCall.method} ${apiCall.url}`);
      try {
        payload = JSON.parse(apiCall.postData || '{}');
        const flatPayload = flattenObject(payload);
        console.log(`   Payload keys (${Object.keys(flatPayload).length}):`);
        for (const [k, v] of Object.entries(flatPayload)) {
          const valStr = typeof v === 'string' ? v.substring(0, 50) : JSON.stringify(v).substring(0, 50);
          console.log(`     ${k}: ${valStr}`);
        }
      } catch {
        console.log('   ⚠️ Không parse được payload');
      }
    } else {
      console.log('   ⚠️ KHÔNG BẮT ĐƯỢC API call nào!');
    }

    if (apiResponse) {
      console.log(`\n📡 Response: ${apiResponse.status} ${apiResponse.url}`);
      try {
        response = JSON.parse(apiResponse.body || '{}');
        if (response?.data) {
          const data = response.data as Record<string, unknown>;
          const flatData = flattenObject(data);
          console.log(`   Response data keys (${Object.keys(flatData).length}):`);
          for (const [k, v] of Object.entries(flatData)) {
            const valStr = typeof v === 'string' ? v.substring(0, 50) : JSON.stringify(v).substring(0, 50);
            console.log(`     ${k}: ${valStr}`);
          }
        }
      } catch {
        console.log('   ⚠️ Không parse được response');
      }
    }

    // ── Phân tích field mapping ──
    console.log('\n' + '═'.repeat(60));
    console.log('📊 PHÂN TÍCH FIELD MAPPING');
    console.log('═'.repeat(60));

    // Map các field có data-qa → tên payload key tương ứng
    const fieldMappings: { dataQa: string; label: string; payloadKey: string; inPayload: boolean; value: string }[] = [];

    const parseFieldMapping = (dataQa: string, label: string) => {
      if (!payload) return { payloadKey: '', inPayload: false };
      const flatP = flattenObject(payload);

      // Map data-qa → payload key patterns cho TGChiDialog
      const qaToPayload: Record<string, string> = {
        'pc_sel_tk_chi': 'bankAccountID',
        'pc_i_bank_name': 'bankName',
        'pc_sel_doi_tuong': 'accountObjectID',
        'pc_i_dia_chi': 'accountObjectAddress',
        'pc_sel_nop_vao_tk': 'toBankAccountID',
        'pc_i_nop_vao_bank_name': 'toBankName',
        'pc_i_noi_dung_tt': 'journalMemo',
        'pc_sel_nhan_vien': 'employeeID',
        'pc_dt_posted_date': 'postedDate',
        'pc_dt_ref_date': 'refDate',
        'pc_i_ref_no': 'refNoManagement',
        'chi_sel_ref_type': 'refType',
        'chi_sel_payment_method': 'paymentMethod',
        'chi_desc_0': 'journalMemo',
        'chi_amt_0': 'totalAmount',
      };

      const expectedKey = qaToPayload[dataQa] || '';
      const inPayload = expectedKey ? Object.keys(flatP).some(k => k.toLowerCase() === expectedKey.toLowerCase() || k.toLowerCase().includes(expectedKey.toLowerCase())) : false;

      return { payloadKey: expectedKey, inPayload };
    };

    // Phân tích từng field
    for (const f of editableFields) {
      const dataQa = f.dataQa || f.name || f.id;
      if (!dataQa) continue;
      const { payloadKey, inPayload } = parseFieldMapping(dataQa, f.label);
      const value = filledData[dataQa] || '';
      fieldMappings.push({ dataQa, label: f.label, payloadKey, inPayload, value });

      const icon = inPayload ? '✅' : '❌';
      const inP = inPayload ? `→ \`${payloadKey}\`` : 'THIẾU';
      console.log(`${icon} ${dataQa.padEnd(30)} ${inP.padEnd(25)} [${value.substring(0, 25)}]`);
    }

    // ── FK analysis ──
    console.log('\n🔗 PHÂN TÍCH FK:');
    if (payload) {
      const flatP = flattenObject(payload);
      for (const fk of CONFIG.fkFields) {
        const hasFkId = Object.keys(flatP).some(k => k.toLowerCase() === fk.fkField.toLowerCase());
        const fkInPayload = Object.keys(flatP).find(k => k.toLowerCase() === fk.fkField.toLowerCase());

        // Check if payload contains code/name alongside ID
        const hasCode = Object.keys(flatP).some(k =>
          k.toLowerCase().includes(fk.fkField.toLowerCase()) && (k.toLowerCase().includes('code') || k.toLowerCase().includes('name'))
        );

        console.log(`   ${fk.dataQa}:`);
        console.log(`     FK ID trong payload: ${hasFkId ? `✅ \`${fkInPayload}\`` : '❌ THIẾU'}`);
        console.log(`     Gửi kèm code/name: ${hasCode ? '⚠️ CÓ (dư thừa)' : '✅ KHÔNG (chỉ gửi ID)'}`);
      }
    }

    // ── FK response check ──
    if (response?.data) {
      const flatR = flattenObject(response.data as Record<string, unknown>);
      console.log('\n📡 FK RESPONSE:');
      for (const fk of CONFIG.fkFields) {
        const missing: string[] = [];
        for (const df of fk.displayFields) {
          const found = Object.keys(flatR).some(k => k.toLowerCase().includes(df.toLowerCase()));
          if (!found) missing.push(df);
        }
        if (missing.length > 0) {
          console.log(`   ❌ ${fk.dataQa}: response THIẾU display: ${missing.join(', ')}`);
        } else {
          console.log(`   ✅ ${fk.dataQa}: response ĐỦ display fields`);
        }
      }
    }

    // ── Báo cáo tổng kết ──
    console.log('\n' + '═'.repeat(60));
    console.log('📊 TỔNG KẾT');
    console.log('═'.repeat(60));

    const missingPayload = fieldMappings.filter(f => !f.inPayload && f.payloadKey);
    const totalFields = fieldMappings.filter(f => f.payloadKey).length;
    const okFields = fieldMappings.filter(f => f.inPayload).length;

    console.log(`   Fields có label và cần gửi: ${totalFields}`);
    console.log(`   ✅ Đã gửi trong payload: ${okFields}`);
    console.log(`   ❌ Thiếu trong payload: ${missingPayload.length}`);

    if (missingPayload.length > 0) {
      console.log('\n🔴 FIELDS THIẾU TRONG PAYLOAD:');
      for (const f of missingPayload) {
        console.log(`   → ${f.dataQa} (${f.label}) — mong đợi key: \`${f.payloadKey}\``);
      }
    }

    // ── API info cho inbox BE nếu cần ──
    if (apiCall) {
      console.log(`\n📋 API info (để gửi inbox BE):`);
      console.log(`   Method: ${apiCall.method}`);
      console.log(`   URL: ${apiCall.url}`);
    }

    // ── Generate báo cáo markdown ──
    const now = new Date().toISOString().replace(/[:.]/g, '-');
    const reportPath = join('test-results', `test-ui-report-chi-tien-${now}.md`);
    mkdirSync('test-results', { recursive: true });

    let report = `# 🧪 Báo Cáo Test UI — ${CONFIG.formName}\n\n`;
    report += `- **Thời gian:** ${new Date().toLocaleString('vi-VN')}\n`;
    report += `- **Route:** \`${CONFIG.route}\`\n`;
    report += `- **API:** \`${apiCall?.method || '?'} ${apiCall?.url || '(không bắt được)'}\`\n\n`;

    report += `## 📊 Tổng Quan\n\n`;
    report += `| Chỉ số | Kết quả |\n|---|---|\n`;
    report += `| Tổng fields (cần gửi payload) | ${totalFields} |\n`;
    report += `| ✅ Đã gửi | ${okFields} |\n`;
    report += `| ❌ Thiếu trong payload | ${missingPayload.length} |\n`;
    report += `| FK fields kiểm tra | ${CONFIG.fkFields.length} |\n\n`;

    report += `## 📋 Chi Tiết Field Mapping\n\n`;
    report += `| data-qa | Label | Payload Key | Trong Payload | Giá trị test |\n`;
    report += `|---------|-------|-------------|--------------|------------|\n`;
    for (const f of fieldMappings) {
      if (!f.payloadKey) continue;
      const icon = f.inPayload ? '✅' : '❌ THIẾU';
      report += `| \`${f.dataQa}\` | ${f.label} | \`${f.payloadKey}\` | ${icon} | ${f.value.substring(0, 40)} |\n`;
    }

    report += `\n## 🔗 FK Analysis\n\n`;
    report += `| FK Field | Chỉ gửi ID? | Response đủ display? |\n`;
    report += `|----------|------------|---------------------|\n`;
    if (payload) {
      const flatP = flattenObject(payload);
      const flatR = response?.data ? flattenObject(response.data as Record<string, unknown>) : {};

      for (const fk of CONFIG.fkFields) {
        const hasId = Object.keys(flatP).some(k => k.toLowerCase() === fk.fkField.toLowerCase());
        const hasExtra = Object.keys(flatP).some(k =>
          k.toLowerCase().includes(fk.fkField.toLowerCase()) && (k.toLowerCase().includes('code') || k.toLowerCase().includes('name'))
        );
        const missing = fk.displayFields.filter(df => !Object.keys(flatR).some(k => k.toLowerCase().includes(df.toLowerCase())));
        const onlyIdOk = hasId && !hasExtra;
        const displayOk = missing.length === 0;

        report += `| \`${fk.fkField}\` | ${onlyIdOk ? '✅ YES' : hasId ? '⚠️ GỬI KÈM CODE/NAME' : '❌ THIẾU'} | ${displayOk ? '✅ ĐỦ' : `❌ THIẾU: ${missing.join(', ')}`} |\n`;
      }
    }

    if (missingPayload.length > 0) {
      report += `\n## 🔧 Hành Động Đề Xuất\n\n`;
      report += `### Fields thiếu trong Payload (FE không gửi lên BE):\n\n`;
      for (const f of missingPayload) {
        report += `- **\`${f.dataQa}\`** (${f.label}): Kiểm tra \`buildFormData\` trong hook — cần map field → \`${f.payloadKey}\`\n`;
      }
    }

    writeFileSync(reportPath, report, 'utf-8');
    console.log(`\n📄 Báo cáo đã lưu: ${reportPath}`);

    // Screenshot
    await page.screenshot({
      path: 'test-results/test-ui-chi-tien-final.png',
      fullPage: true,
    });

  } catch (e: any) {
    console.log(`\n❌ LỖI KHÔNG MONG ĐỢI: ${e.message}`);
    console.log(e.stack);
    await page.screenshot({ path: 'test-results/test-ui-chi-tien-error.png', fullPage: true }).catch(() => {});
  } finally {
    const usingDaemon = await isDaemonRunning();
    if (!usingDaemon) {
      await browser.close();
    }
    console.log('\n🏁 Test UI hoàn tất.');
  }
}

main().catch(console.error);
