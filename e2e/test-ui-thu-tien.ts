/**
 * Script TEST UI — Test field mapping FE-BE cho TGThuDialog (Phiếu thu tiền gửi ngân hàng)
 *
 * Cách dùng:
 *   1. Đảm bảo dev server đang chạy ở localhost:3000
 *   2. Chạy: npx tsx e2e/test-ui-thu-tien.ts
 *
 * Tự động:
 *   - Login localhost:3000 (0985908750 / Hoadon@2022!#)
 *   - Navigate đến #/ketoan/tien-gui/thu-tien
 *   - Mở dialog Thêm mới
 *   - Quét fields
 *   - Fill dữ liệu → Lưu → Chặn payload + response
 *   - Mở lại Edit → Đọc dữ liệu → So sánh
 *   - Báo cáo field thiếu trong payload, response, và field update sai
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';
import { homedir } from 'node:os';

// ── Auto-detect chromium path (tránh version mismatch) ─────────────────
function findChromiumPath(): string | undefined {
  const base = join(homedir(), 'AppData', 'Local', 'ms-playwright');
  if (!existsSync(base)) return undefined;
  const dirs = readdirSync(base, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.startsWith('chromium-') && !d.name.includes('headless'))
    .sort()
    .reverse();
  for (const d of dirs) {
    const exe = join(base, d.name, 'chrome-win64', 'chrome.exe');
    if (existsSync(exe)) {
      console.log(`🔍 Dùng chromium có sẵn: ${exe}`);
      return exe;
    }
  }
  return undefined;
}

// ═══════════════════════════════════════════════════════════
// 🎯 CONFIG
// ═══════════════════════════════════════════════════════════
const CONFIG = {
  /** Hash route của màn hình cần test */
  route: '#/ketoan/tien-gui/thu-tien',

  /** Tên form/dialog (dùng trong báo cáo) */
  formName: 'TGThuDialog-Phieu-Thu',

  /** Loại test: 'all' | 'create-only' | 'update-only' | 'fk-only' */
  testMode: 'all' as 'all' | 'create-only' | 'update-only' | 'fk-only',

  /** Selector nút Thêm mới */
  addButtonSelector: '[data-qa="btn_them_moi"]',

  /** Selector nút Sửa (dòng đầu tiên) - mở view rồi bấm nút Sửa trong dialog */
  editButtonSelector: '[data-qa="thu_btn_sua"]',

  /** Selector nút Lưu */
  saveButtonSelector: '[data-qa="thu_btn_luu"]',

  /** Selector dialog container */
  dialogSelector: '[role="dialog"]',

  /** Danh sách FK combobox cần kiểm tra */
  fkFields: [
    { dataQa: 'thu_sel_doi_tuong', fkField: 'accountObjectID', displayFields: ['accountObjectName', 'accountObjectAddress'] },
    { dataQa: 'thu_sel_nop_vao_tk', fkField: 'bankAccountID', displayFields: ['bankAccountNumber', 'bankName'] },
    { dataQa: 'thu_sel_nhan_vien', fkField: 'employeeID', displayFields: ['employeeName'] },
  ],

  /** Bảng hạch toán FK combobox */
  accountingFkFields: [
    { dataQa: 'thu_sel_tk_no_0', fkField: 'debitAccountId', displayFields: ['debitAccount'] },
    { dataQa: 'thu_sel_tk_co_0', fkField: 'creditAccountId', displayFields: ['creditAccount'] },
  ],

  /** Thời gian chờ (ms) */
  waitTime: 600,
  saveWaitTime: 2500,
  pageLoadWaitTime: 1000,
  comboWaitTime: 400,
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

let counter = 0;

function generateTestValue(field: any): string {
  counter++;
  const label = (field.label || '').toLowerCase();
  const name = (field.name || '').toLowerCase();
  const dataQa = (field.dataQa || '').toLowerCase();

  if (label.includes('email') || name.includes('email') || dataQa.includes('email'))
    return `test-auto-${counter}@example.com`;
  if (label.includes('điện thoại') || label.includes('sđt') || label.includes('phone'))
    return `098${String(counter).padStart(7, '0')}`;
  if (label.includes('mst') || label.includes('mã số thuế') || name.includes('tax'))
    return `0123456${String(counter).padStart(3, '0')}`;
  if (label.includes('số tài khoản') || name.includes('account'))
    return `${counter}234567890`;
  if (field.type === 'number')
    return String(10000 + counter);
  if (label.includes('mã') || name.includes('code'))
    return `TEST-${Date.now().toString(36).toUpperCase()}-${counter}`;
  if (label.includes('tên') || name.includes('name'))
    return `Test Tự Động ${counter}`;
  if (label.includes('địa chỉ') || name.includes('address'))
    return '123 Đường Test, P.Bến Thành, Q.1, TP.HCM';
  if (label.includes('mô tả') || label.includes('ghi chú') || label.includes('diễn giải') || name.includes('description'))
    return `[TEST AUTO] Diễn giải test - #${counter}`;
  if (label.includes('lý do') || name.includes('memo') || dataQa.includes('ly_do'))
    return `[TEST AUTO] Lý do thu test #${counter}`;

  return `TEST-${counter}`;
}

function normalizeForCompare(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/[–—−]/g, '-').trim().toLowerCase();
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
    await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => { });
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
  }, CONFIG.dialogSelector) as any[];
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
// 🔬 COMBOBOX HELPER — Chọn option đầu tiên
// ═══════════════════════════════════════════════════════════

async function selectComboboxOption(page: Page, dataQa: string, label: string): Promise<string> {
  try {
    // Tìm TableSearchCombobox trigger
    const trigger = page.locator(`TableViewSearchCombobox`).filter({ has: page.locator(`[data-qa="${dataQa}"]`) });
    // Hoặc tìm input trong combobox
    const comboboxInput = page.locator(`[data-qa="${dataQa}"] input`).first();
    
    // Click vào combobox để mở popup
    const clickTarget = (await comboboxInput.isVisible({ timeout: 1000 }).catch(() => false)) 
      ? comboboxInput 
      : page.locator(`[data-qa="${dataQa}"]`).first();
    
    await clickTarget.click();
    await page.waitForTimeout(CONFIG.comboWaitTime);

    // Tìm option đầu tiên trong dropdown
    const firstOption = page.locator('[role="option"]').first();
    const optionVisible = await firstOption.isVisible({ timeout: 2000 }).catch(() => false);
    
    if (optionVisible) {
      const optionText = await firstOption.textContent();
      await firstOption.click();
      await page.waitForTimeout(200);
      console.log(`   ✅ ${label} (${dataQa}) → chọn "${optionText?.trim()}"`);
      return optionText?.trim() || '';
    } else {
      // Thử cách khác: gõ text để search
      console.log(`   ⚠️ ${label} (${dataQa}) → không có option, thử gõ text`);
      await page.keyboard.press('Escape');
      return '';
    }
  } catch (e: any) {
    console.log(`   ❌ ${label} (${dataQa}) → LỖI: ${e.message}`);
    return '';
  }
}

// ═══════════════════════════════════════════════════════════
// 📊 PHÂN TÍCH PAYLOAD & RESPONSE
// ═══════════════════════════════════════════════════════════

interface FieldAnalysis {
  fieldName: string;
  dataQa: string;
  label: string;
  testValue: string;
  inPayload: boolean;
  payloadKey?: string;
  inResponse: boolean;
  responseKey?: string;
  updateOk: boolean;
  savedValue: string;
  notes: string[];
}

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, newKey));
    } else if (Array.isArray(value)) {
      // Xử lý mảng: flatten từng phần tử
      (value as unknown[]).forEach((item, idx) => {
        if (item && typeof item === 'object') {
          Object.assign(result, flattenObject(item as Record<string, unknown>, `${newKey}[${idx}]`));
        } else {
          result[`${newKey}[${idx}]`] = item;
        }
      });
    } else {
      result[newKey] = value;
    }
  }
  return result;
}

function findFieldInPayload(dataQa: string, flatPayload: Record<string, unknown>): string | undefined {
  const lower = dataQa.toLowerCase();

  // Map data-qa pattern → payload key patterns
  const patterns: Record<string, string[]> = {
    'i_dia_chi': ['address'],
    'i_ly_do': ['journalMemo', 'memo'],
    'i_ref_no': ['refNoFinance', 'refNoManagement', 'refNo'],
    'i_nop_vao_bank_name': ['bankName'],
    'sel_doi_tuong': ['accountObjectID', 'accountObjectId'],
    'sel_nop_vao_tk': ['bankAccountID', 'bankAccountId'],
    'sel_nhan_vien': ['employeeID', 'employeeId'],
    'sel_ref_type': ['refType', 'reasonTypeID', 'reasonTypeId'],
    'dt_posted_date': ['postedDate'],
    'dt_ref_date': ['refDate'],
    'sel_tk_no': ['debitAccountId'],
    'sel_tk_co': ['creditAccountId'],
    'desc_': ['description'],
    'amt_': ['amount'],
    'sel_doi_': ['accountObjectID', 'accountObjectId'],
    'i_ten_doi_': ['accountObjectName'],
  };

  for (const [prefix, keys] of Object.entries(patterns)) {
    if (lower.includes(prefix.toLowerCase())) {
      for (const k of keys) {
        for (const pk of Object.keys(flatPayload)) {
          const pkLower = pk.toLowerCase();
          if (pkLower === k.toLowerCase()) return pk;
          if (pkLower.includes(k.toLowerCase()) && pkLower.length < k.length + 15) return pk;
        }
      }
    }
  }

  return undefined;
}

async function analyzePayloadResponse(
  payload: Record<string, unknown> | null,
  response: Record<string, unknown> | null,
  filledData: Record<string, string>,
  savedData: Record<string, string>,
  fields: any[],
): Promise<FieldAnalysis[]> {
  const results: FieldAnalysis[] = [];

  for (const field of fields) {
    if (field.disabled || field.readOnly) continue;
    const key = field.dataQa || field.name || field.id;
    const expectedValue = filledData[key] || '';
    const actualValue = savedData[key] || '(không đọc được)';
    const notes: string[] = [];

    let inPayload = false;
    let payloadKey: string | undefined;
    if (payload) {
      const flatPayload = flattenObject(payload);
      const match = findFieldInPayload(key, flatPayload);
      if (match) {
        inPayload = true;
        payloadKey = match;
      } else {
        notes.push('❌ KHÔNG có trong payload gửi lên BE → FE không gửi field này');
      }
    }

    let inResponse = false;
    let responseKey: string | undefined;
    if (response) {
      const flatResponse = flattenObject(response);
      const match = findFieldInPayload(key, flatResponse);
      if (match) {
        inResponse = true;
        responseKey = match;
      } else {
        notes.push('❌ KHÔNG có trong response từ BE → không thể hiển thị lại trên UI');
      }
    }

    const updateOk = normalizeForCompare(actualValue) === normalizeForCompare(expectedValue);
    if (!updateOk) {
      notes.push(getFailReason(key, expectedValue, actualValue));
    }

    results.push({
      fieldName: key,
      dataQa: field.dataQa || '',
      label: field.label || '',
      testValue: expectedValue,
      inPayload,
      payloadKey,
      inResponse,
      responseKey,
      updateOk,
      savedValue: actualValue,
      notes,
    });
  }

  return results;
}

// ═══════════════════════════════════════════════════════════
// 🔬 KIỂM TRA FK SELECT
// ═══════════════════════════════════════════════════════════

interface FkCheckResult {
  fkFieldConfig: typeof CONFIG.fkFields[0];
  onlyIdInPayload: boolean;
  payloadContainsCode: boolean;
  payloadContainsName: boolean;
  responseHasId: boolean;
  responseHasCode: boolean;
  responseHasName: boolean;
  responseMissingDisplay: string[];
  payloadKeys: string[];
  responseKeys: string[];
}

async function checkFkFields(
  payload: Record<string, unknown> | null,
  response: Record<string, unknown> | null,
): Promise<FkCheckResult[]> {
  if (!payload || !response) return [];

  const flatPayload = flattenObject(payload);
  const flatResponse = flattenObject(response);
  const results: FkCheckResult[] = [];

  const allFkFields = [...CONFIG.fkFields, ...CONFIG.accountingFkFields];

  for (const fkConfig of allFkFields) {
    const payloadKeys = Object.keys(flatPayload).filter(k => k.toLowerCase().includes(fkConfig.fkField.toLowerCase()));
    const responseKeys = Object.keys(flatResponse).filter(k => k.toLowerCase().includes(fkConfig.fkField.toLowerCase()));

    const payloadContainsCode = payloadKeys.some(k => k.toLowerCase().includes('code'));
    const payloadContainsName = payloadKeys.some(k => k.toLowerCase().includes('name'));
    const onlyIdInPayload = payloadKeys.length > 0 && !payloadContainsCode && !payloadContainsName;

    const responseHasId = responseKeys.some(k => k.toLowerCase().includes('id') && !k.toLowerCase().includes('code') && !k.toLowerCase().includes('name'));
    const responseHasCode = responseKeys.some(k => k.toLowerCase().includes('code'));
    const responseHasName = responseKeys.some(k => k.toLowerCase().includes('name'));

    const responseMissingDisplay: string[] = [];
    for (const df of fkConfig.displayFields) {
      const hasField = Object.keys(flatResponse).some(k => k.toLowerCase().includes(df.toLowerCase()));
      if (!hasField) responseMissingDisplay.push(df);
    }

    results.push({
      fkFieldConfig: fkConfig,
      onlyIdInPayload,
      payloadContainsCode,
      payloadContainsName,
      responseHasId,
      responseHasCode,
      responseHasName,
      responseMissingDisplay,
      payloadKeys,
      responseKeys,
    });
  }

  return results;
}

// ═══════════════════════════════════════════════════════════
// 📝 BÁO CÁO KẾT QUẢ
// ═══════════════════════════════════════════════════════════

function generateReport(
  fieldResults: FieldAnalysis[],
  fkResults: FkCheckResult[],
  apiUrl: string,
  rawPayload: string | null,
  rawResponse: string | null,
  outputDir: string,
) {
  const now = new Date().toISOString().replace(/[:.]/g, '-');
  const reportPath = join(outputDir, `test-ui-report-${CONFIG.formName.toLowerCase()}-${now}.md`);

  const okCount = fieldResults.filter(r => r.updateOk).length;
  const failCount = fieldResults.filter(r => !r.updateOk).length;
  const missingPayload = fieldResults.filter(r => !r.inPayload);
  const missingResponse = fieldResults.filter(r => !r.inResponse);

  let report = `# 🧪 Báo Cáo Test UI — ${CONFIG.formName}\n\n`;
  report += `- **Thời gian:** ${new Date().toLocaleString('vi-VN')}\n`;
  report += `- **Route:** \`${CONFIG.route}\`\n`;
  report += `- **API gọi:** \`${apiUrl || '(không bắt được)'}\`\n\n`;

  report += `## 📊 Tổng Quan\n\n`;
  report += `| Chỉ số | Kết quả |\n|---|---|\n`;
  report += `| Tổng fields | ${fieldResults.length} |\n`;
  report += `| ✅ Update OK | ${okCount} |\n`;
  report += `| ❌ Update LỖI | ${failCount} |\n`;
  report += `| ⚠️ Thiếu trong Payload | ${missingPayload.length} |\n`;
  report += `| ⚠️ Thiếu trong Response | ${missingResponse.length} |\n`;
  report += `| 🔗 FK fields | ${fkResults.length} |\n\n`;

  report += `## 📋 Chi Tiết Từng Field\n\n`;
  report += `| Field | Label | Test Value | Saved Value | Payload | Response | Update | Ghi chú |\n`;
  report += `|-------|-------|------------|-------------|---------|----------|--------|--------|\n`;

  for (const r of fieldResults) {
    const payloadIcon = r.inPayload ? `✅ \`${r.payloadKey}\`` : '❌ THIẾU';
    const responseIcon = r.inResponse ? `✅ \`${r.responseKey}\`` : '❌ THIẾU';
    const updateIcon = r.updateOk ? '✅ OK' : '❌ LỖI';
    const notes = r.notes.join('<br>');
    report += `| \`${r.fieldName}\` | ${r.label} | ${r.testValue.substring(0, 30)} | ${r.savedValue.substring(0, 30)} | ${payloadIcon} | ${responseIcon} | ${updateIcon} | ${notes} |\n`;
  }

  if (fkResults.length > 0) {
    report += `\n## 🔗 Kiểm Tra FK Select\n\n`;
    report += `| FK Field | Chỉ gửi ID? | Payload có Code? | Payload có Name? | Response có ID? | Response có Code? | Response có Name? | Thiếu display |\n`;
    report += `|----------|------------|-----------------|-----------------|----------------|-----------------|-----------------|--------------|\n`;

    for (const r of fkResults) {
      report += `| \`${r.fkFieldConfig.fkField}\` | ${r.onlyIdInPayload ? '✅ YES' : '❌ NO'} | ${r.payloadContainsCode ? '⚠️ CÓ' : '✅ KHÔNG'} | ${r.payloadContainsName ? '⚠️ CÓ' : '✅ KHÔNG'} | ${r.responseHasId ? '✅' : '❌'} | ${r.responseHasCode ? '✅' : '❌'} | ${r.responseHasName ? '✅' : '❌'} | ${r.responseMissingDisplay.join(', ') || '✅ Đủ'} |\n`;
    }
  }

  if (missingPayload.length > 0 || missingResponse.length > 0 || failCount > 0) {
    report += `\n## 🔧 Hành Động Đề Xuất\n\n`;

    if (missingPayload.length > 0) {
      report += `### Fields thiếu trong Payload (FE không gửi lên BE):\n\n`;
      for (const r of missingPayload) {
        report += `- **\`${r.fieldName}\`** (${r.label}): Kiểm tra hook \`buildFormData\` hoặc logic map DTO → payload\n`;
      }
      report += `\n`;
    }

    if (missingResponse.length > 0) {
      report += `### Fields thiếu trong Response (BE không trả về):\n\n`;
      for (const r of missingResponse) {
        report += `- **\`${r.fieldName}\`** (${r.label}): Cần yêu cầu BE bổ sung field này vào response hoặc FE tự tính\n`;
      }
      report += `\n`;
    }

    if (failCount > 0) {
      report += `### Fields Update Lỗi:\n\n`;
      for (const r of fieldResults.filter(r => !r.updateOk)) {
        report += `- **\`${r.fieldName}\`**: ${r.notes.join(' | ')}\n`;
      }
      report += `\n`;
    }

    for (const r of fkResults.filter(r => r.responseMissingDisplay.length > 0)) {
      report += `### FK \`${r.fkFieldConfig.fkField}\` thiếu display fields:\n`;
      report += `- Response thiếu: ${r.responseMissingDisplay.join(', ')}\n`;
      report += `- Cần: BE trả thêm các field này HOẶC FE tự resolve bằng API khác\n\n`;
    }

    if (!r.onlyIdInPayload) {
      for (const r of fkResults.filter(r => !r.onlyIdInPayload)) {
        report += `### FK \`${r.fkFieldConfig.fkField}\` gửi kèm code/name trong payload:\n`;
        report += `- Payload keys: ${r.payloadKeys.join(', ')}\n`;
        report += `- Cần: Chỉ gửi ID, không gửi code/name (sửa onChange TableSearchCombobox)\n\n`;
      }
    }
  }

  // Raw payload & response
  if (rawPayload) {
    report += `\n## 📡 Raw Payload Gửi Lên BE\n\n`;
    report += '```json\n' + rawPayload + '\n```\n';
  }
  if (rawResponse) {
    report += `\n## 📡 Raw Response Từ BE\n\n`;
    report += '```json\n' + rawResponse + '\n```\n';
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(reportPath, report, 'utf-8');
  console.log(`\n📄 Báo cáo đã lưu: ${reportPath}`);
  return report;
}

// ═══════════════════════════════════════════════════════════
// 🚀 MAIN
// ═══════════════════════════════════════════════════════════

async function main() {
  console.log(`\n🧪 TEST UI — ${CONFIG.formName}`);
  console.log(`   Route: ${AUTH.baseUrl}/${CONFIG.route}`);
  console.log(`   Mode: ${CONFIG.testMode}`);
  console.log('═'.repeat(60));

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
      browser = await chromium.launch({ headless: false, executablePath: findChromiumPath() });
      context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      page = await context.newPage();
    }
  } else {
    console.log('⚠️ Daemon không chạy, mở browser mới.');
    browser = await chromium.launch({ headless: false, executablePath: findChromiumPath() });
    context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    page = await context.newPage();
  }

  setupNetworkInterceptor(page);

  try {
    // ── B1: Login & Navigate ──
    await ensureLoggedIn(page);
    await page.goto(`${AUTH.baseUrl}/${CONFIG.route}`);
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);
    await page.getByRole('button', { name: /Đã hiểu|OK|Đồng ý/i }).click({ timeout: 3000 }).catch(() => { });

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
      await page.screenshot({ path: 'test-results/test-ui-thu-tien-no-fields.png', fullPage: true });
      return;
    }

    console.log(`   Tìm thấy ${fields.length} fields:`);
    for (const f of fields) {
      const id = f.dataQa || f.name || f.id;
      const hasQa = f.dataQa ? '✅' : '⚠️';
      console.log(`   ${hasQa} ${id.padEnd(30)} [${f.type}] ${f.label || ''}`);
    }

    if (CONFIG.testMode === 'create-only' || CONFIG.testMode === 'all') {
      // ── B4: Fill dữ liệu test ──
      console.log('\n📋 Bước 3: Fill dữ liệu test...');
      clearCapturedData();

      const filledData: Record<string, string> = {};
      const comboFields: { dataQa: string; label: string }[] = [];
      const inputFields: any[] = [];

      // Phân loại field
      for (const field of fields) {
        if (field.disabled || field.readOnly) {
          console.log(`   ⏭️ Bỏ qua disabled/readOnly: ${field.dataQa || field.name}`);
          continue;
        }
        if (field.role === 'combobox') {
          comboFields.push({ dataQa: field.dataQa, label: field.label || field.dataQa });
        } else {
          inputFields.push(field);
        }
      }

      // Fill combobox trước (FK)
      console.log('\n   🔗 Fill FK Combobox:');
      
      // 1. Select Lý do thu (Select, không phải combobox) - mặc định 'Thu tiền khách hàng'
      try {
        const refTypeSelect = page.locator('[data-qa="thu_sel_ref_type"]');
        await refTypeSelect.click();
        await page.waitForTimeout(200);
        // Chọn option "Thu tiền khách hàng" (value='0')
        await page.locator('[role="option"]').filter({ hasText: /Thu tiền khách hàng/i }).first().click().catch(async () => {
          // Fallback: chọn option đầu tiên
          await page.locator('[role="option"]').first().click();
        });
        await page.waitForTimeout(300);
        const selectedText = await refTypeSelect.textContent();
        filledData['thu_sel_ref_type'] = selectedText?.trim() || '';
        console.log(`   ✅ thu_sel_ref_type → "${filledData['thu_sel_ref_type']}"`);
      } catch (e: any) {
        console.log(`   ⚠️ thu_sel_ref_type → LỖI: ${e.message}`);
      }

      // 2. Chọn Đối tượng (KH)
      const doiTuongText = await selectComboboxOption(page, 'thu_sel_doi_tuong', 'Đối tượng');
      if (doiTuongText) filledData['thu_sel_doi_tuong'] = doiTuongText;

      // 3. Chọn Nộp vào tài khoản
      const nopVaoTkText = await selectComboboxOption(page, 'thu_sel_nop_vao_tk', 'Nộp vào TK');
      if (nopVaoTkText) filledData['thu_sel_nop_vao_tk'] = nopVaoTkText;

      // 4. Chọn Nhân viên (nếu hiện)
      const nvVisible = await page.locator('[data-qa="thu_sel_nhan_vien"]').isVisible({ timeout: 1000 }).catch(() => false);
      if (nvVisible) {
        const nvText = await selectComboboxOption(page, 'thu_sel_nhan_vien', 'Nhân viên');
        if (nvText) filledData['thu_sel_nhan_vien'] = nvText;
      }

      // Fill input fields
      console.log('\n   ✏️ Fill Input Fields:');
      for (const field of inputFields) {
        const locator = getLocator(page, field);
        if (!locator) {
          console.log(`   ❌ Không tìm được locator: ${field.name || field.id}`);
          continue;
        }

        const key = field.dataQa || field.name || field.id;

        // Skip combobox fields (đã xử lý ở trên)
        if (comboFields.some(c => c.dataQa === key)) continue;
        // Skip ref_no (auto-code, readonly)
        if (key === 'thu_i_ref_no') continue;

        const testValue = generateTestValue(field);

        try {
          if (field.tag === 'select') {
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

      // Fill bảng hạch toán (dòng đầu tiên)
      console.log('\n   📊 Fill Bảng Hạch Toán (dòng 0):');
      try {
        // Diễn giải
        const descLoc = page.locator('[data-qa="thu_desc_0"]');
        if (await descLoc.isVisible({ timeout: 500 }).catch(() => false)) {
          await descLoc.fill('[TEST AUTO] Diễn giải hạch toán test');
          filledData['thu_desc_0'] = '[TEST AUTO] Diễn giải hạch toán test';
          console.log('   ✅ thu_desc_0 → "[TEST AUTO] Diễn giải hạch toán test"');
        }

        // Số tiền
        const amtLoc = page.locator('[data-qa="thu_amt_0"]');
        if (await amtLoc.isVisible({ timeout: 500 }).catch(() => false)) {
          await amtLoc.fill('500000');
          filledData['thu_amt_0'] = '500000';
          console.log('   ✅ thu_amt_0 → "500000"');
        }
      } catch (e: any) {
        console.log(`   ⚠️ Bảng hạch toán: ${e.message}`);
      }

      console.log(`\n   📝 Đã fill ${Object.keys(filledData).length} fields`);

      // ── B5: Lưu & chặn payload/response ──
      console.log('\n📋 Bước 4: Lưu (Create) + chặn API...');
      try {
        await page.locator(CONFIG.saveButtonSelector).first().click({ timeout: 5000 });
      } catch {
        await page.getByRole('button', { name: /Lưu|Cất|Lưu lại/i }).first().click({ timeout: 5000 });
      }
      await page.waitForTimeout(CONFIG.saveWaitTime);

      // Check for validation errors
      const errorDialog = page.locator('[role="alertdialog"]');
      if (await errorDialog.isVisible({ timeout: 1000 }).catch(() => false)) {
        const errorText = await errorDialog.textContent();
        console.log(`\n⚠️ VALIDATION ERROR: ${errorText}`);
        await page.locator('[role="alertdialog"] button').first().click();
        await page.waitForTimeout(500);
      }

      const apiCall = getLastApiCall();
      const apiResponse = getLastApiResponse();

      let payload: Record<string, unknown> | null = null;
      let response: Record<string, unknown> | null = null;
      let rawPayload: string | null = null;
      let rawResponse: string | null = null;

      if (apiCall) {
        console.log(`\n📡 API Gọi: ${apiCall.method} ${apiCall.url}`);
        rawPayload = apiCall.postData || null;
        try {
          payload = JSON.parse(apiCall.postData || '{}');
          console.log(`   Payload keys: ${Object.keys(payload).join(', ')}`);
          // In accountingDetails nếu có
          if (payload?.accountingDetails && Array.isArray(payload.accountingDetails)) {
            console.log(`   accountingDetails[0] keys: ${Object.keys((payload.accountingDetails as any[])[0] || {}).join(', ')}`);
          }
        } catch {
          console.log('   ⚠️ Không parse được payload');
        }
      }

      if (apiResponse) {
        console.log(`📡 Response: ${apiResponse.status} ${apiResponse.url}`);
        rawResponse = apiResponse.body || null;
        try {
          response = JSON.parse(apiResponse.body || '{}');
          if (response?.data) {
            const dataKeys = Object.keys(response.data as Record<string, unknown>);
            console.log(`   Response data keys: ${dataKeys.join(', ')}`);
            // In accountingDetails nếu có
            const respData = response.data as any;
            if (respData?.accountingDetails?.length > 0) {
              console.log(`   accountingDetails[0] keys: ${Object.keys(respData.accountingDetails[0]).join(', ')}`);
            }
          }
        } catch {
          console.log('   ⚠️ Không parse được response');
        }
      }

      // ── Phân tích field trong payload/response ──
      const fieldResults = await analyzePayloadResponse(
        payload,
        response?.data ? (response.data as Record<string, unknown>) : response,
        filledData,
        {},
        fields,
      );

      // ── FK check ──
      const fkResults = await checkFkFields(
        payload,
        response?.data ? (response.data as Record<string, unknown>) : response,
      );

      // ── In kết quả nhanh ──
      console.log('\n' + '═'.repeat(60));
      console.log('📊 PHÂN TÍCH PAYLOAD & RESPONSE (CREATE)');
      console.log('═'.repeat(60));

      const missingPayload = fieldResults.filter(r => !r.inPayload);
      const missingResponse = fieldResults.filter(r => !r.inResponse);

      if (missingPayload.length > 0) {
        console.log(`\n❌ PAYLOAD THIẾU (${missingPayload.length} fields không được gửi lên BE):`);
        missingPayload.forEach(r => console.log(`   → ${r.fieldName} (${r.label})`));
      }

      if (missingResponse.length > 0) {
        console.log(`\n❌ RESPONSE THIẾU (${missingResponse.length} fields không có trong response):`);
        missingResponse.forEach(r => console.log(`   → ${r.fieldName} (${r.label})`));
      }

      if (fkResults.length > 0) {
        console.log(`\n🔗 KIỂM TRA FK:`);
        for (const r of fkResults) {
          console.log(`   → ${r.fkFieldConfig.fkField}:`);
          console.log(`     Payload chỉ gửi ID: ${r.onlyIdInPayload ? '✅ YES' : '❌ NO (gửi cả code/name)'}`);
          console.log(`     Response thiếu display: ${r.responseMissingDisplay.join(', ') || '✅ ĐỦ'}`);
        }
      }

      // ── Generate báo cáo ──
      const apiUrl = apiCall?.url || '';
      const report = generateReport(
        fieldResults, fkResults, apiUrl,
        rawPayload ? JSON.stringify(JSON.parse(rawPayload), null, 2) : null,
        rawResponse ? (() => { try { return JSON.stringify(JSON.parse(rawResponse), null, 2); } catch { return rawResponse; } })() : null,
        'test-results',
      );
      console.log(report);

      // Screenshot
      await page.screenshot({
        path: `test-results/test-ui-${CONFIG.formName.toLowerCase()}.png`,
        fullPage: true,
      });
    }
  } catch (e: any) {
    console.log(`\n❌ LỖI KHÔNG MONG ĐỢI: ${e.message}`);
    console.log(e.stack);
    await page.screenshot({ path: 'test-results/test-ui-thu-tien-error.png', fullPage: true }).catch(() => {});
  } finally {
    const usingDaemon = await isDaemonRunning();
    if (!usingDaemon) {
      await browser.close();
    }
    console.log('\n🏁 Test UI hoàn tất.');
  }
}

main().catch(console.error);
