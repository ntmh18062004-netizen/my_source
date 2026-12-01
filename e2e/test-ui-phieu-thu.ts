/**
 * Script TEST UI — Test field mapping FE-BE cho Phiếu thu
 *
 * Cách dùng:
 *   1. Chạy: npx tsx e2e/test-ui-phieu-thu.ts
 *
 * Tự động:
 *   - Login localhost:3000 (0985908750 / Hoadon@2022!#)
 *   - Navigate đến route #/ketoan/phieu-thu
 *   - Mở dialog Thêm mới → Fill fields → Lưu → Chặn payload + response
 *   - Tìm bản ghi → mở Xem → click Sửa → thay đổi field → Lưu
 *   - Báo cáo field thiếu trong payload, response, và field update sai
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';

// ═══════════════════════════════════════════════════════════
// 🎯 CONFIG
// ═══════════════════════════════════════════════════════════
const CONFIG = {
  route: '#/ketoan/tien-mat/phieu-thu',
  formName: 'Phiếu thu',
  testMode: 'all' as 'all' | 'create-only' | 'update-only' | 'fk-only',

  /** Selector nút Thêm mới */
  addButtonSelector: '[data-qa="btn_them_moi"]',
  /** Selector nút Lưu (create mode) */
  saveButtonSelector: '[data-qa="btn_luu"]',
  /** Selector dialog container */
  dialogSelector: '[role="dialog"]',

  /** FK fields cần kiểm tra đặc biệt */
  fkFields: [
    { dataQa: 'sel_doi_tuong', fkField: 'accountObjectId', displayFields: ['accountObjectCode', 'accountObjectName', 'accountObjectAddress'] },
    { dataQa: 'sel_nhan_vien', fkField: 'employeeId', displayFields: ['employeeCode', 'employeeName'] },
  ],

  waitTime: 500,
  saveWaitTime: 2000,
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
  if (label.includes('mã') || name.includes('code') || dataQa.includes('ma'))
    return `TEST-${Date.now().toString(36).toUpperCase()}-${counter}`;
  if (label.includes('tên') || name.includes('name') || dataQa.includes('ten'))
    return `Test Tự Động ${counter} - ${field.label || field.name}`;
  if (label.includes('địa chỉ') || name.includes('address') || dataQa.includes('dia_chi'))
    return '123 Đường Test, P.Bến Thành, Q.1, TP.HCM';
  if (label.includes('mô tả') || label.includes('ghi chú') || label.includes('lý do') || name.includes('description'))
    return `[TEST AUTO] Lý do nộp test - #${counter}`;
  if (label.includes('số phiếu') || name.includes('refNo') || dataQa.includes('ref_no'))
    return `PT-TEST-${Date.now().toString(36).toUpperCase()}-${counter}`;
  if (label.includes('kèm theo') || name.includes('kemTheo') || dataQa.includes('kem_theo'))
    return `${counter}`;
  if (label.includes('link') || label.includes('url'))
    return `https://test-${counter}.example.com`;
  if (field.type === 'email') return `test-auto-${counter}@example.com`;
  return `TEST-${counter}`;
}

function normalizeForCompare(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/[–—−]/g, '-').trim().toLowerCase();
}

function getFailReason(key: string, expected: string, actual: string): string {
  if (!actual || actual === '(không đọc được)')
    return 'Giá trị trả về rỗng → field có thể không được map với BE hoặc không có trong API response';
  if (expected.length !== actual.length)
    return `Độ dài khác nhau (expected ${expected.length}, actual ${actual.length}) → có thể bị truncate`;
  const expNoNum = normalizeForCompare(expected.replace(/[0-9]/g, ''));
  const actNoNum = normalizeForCompare(actual.replace(/[0-9]/g, ''));
  if (expNoNum === actNoNum)
    return 'Chỉ khác số → định dạng số (dấu phân cách, thập phân) bị thay đổi khi lưu';
  if (actual.includes('??') || actual.includes('�'))
    return 'Lỗi encoding Unicode';
  return 'Giá trị khác biệt → kiểm tra mapping FE-BE, format, hoặc transform trong hook';
}

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, newKey));
    } else {
      result[newKey] = value;
    }
  }
  return result;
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
        const idAttr = htmlEl.id || '';
        const placeholder = inputEl.placeholder || '';
        const type = inputEl.type || el.tagName.toLowerCase();
        const tag = el.tagName.toLowerCase();
        const role = htmlEl.getAttribute('role') || '';
        const value = inputEl.value || '';
        const disabled = htmlEl.hasAttribute('disabled');
        const readOnly = htmlEl.hasAttribute('readonly');

        let label = '';
        if (idAttr) {
          const lbl = scope.querySelector(`label[for="${idAttr}"]`);
          if (lbl) label = lbl.textContent?.trim() || '';
        }
        return {
          dataQa, name, id: idAttr, type, tag, role, placeholder, label,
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
// 🌐 BROWSER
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

function findFieldInPayload(dataQa: string, flatPayload: Record<string, unknown>): string | undefined {
  const lower = dataQa.toLowerCase();

  // Map data-qa pattern → payload key patterns
  const patterns: Record<string, string[]> = {
    'i_nguoi_nop': ['accountObjectName', 'objectName', 'nguoiNop', 'payerName'],
    'i_dia_chi': ['accountObjectAddress', 'address', 'objectAddress', 'diaChi'],
    'i_ly_do_nop': ['description', 'moTa', 'reason'],
    'i_kem_theo': ['kemTheo', 'attachedDocumentCount', 'documentCount', 'attachmentCount'],
    'i_ref_no': ['refNo', 'receiptNo', 'soPhieu'],
    'dt_posted_date': ['postedDate', 'accountingDate', 'ngayHachToan'],
    'dt_ref_date': ['refDate', 'receiptDate', 'ngayChungTu'],
    'sel_ref_type': ['refType', 'receiptType', 'loaiPhieu'],
    'sel_doi_tuong': ['accountObjectId$', 'objectId$', 'customerId$'],
    'sel_nhan_vien': ['employeeId$', 'staffId$', 'nhanVienId$'],
  };

  for (const [prefix, keys] of Object.entries(patterns)) {
    if (lower.startsWith(prefix.toLowerCase())) {
      for (const k of keys) {
        for (const pk of Object.keys(flatPayload)) {
          const pkLower = pk.toLowerCase();
          if (k.endsWith('$')) {
            if (pkLower.endsWith(k.replace('$', ''))) return pk;
          } else if (pkLower === k) {
            return pk;
          } else if (pkLower.includes(k) && pkLower.length < k.length + 10) {
            return pk;
          }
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
      if (match) { inPayload = true; payloadKey = match; }
      else { notes.push('❌ KHÔNG có trong payload gửi lên BE → FE không gửi field này'); }
    }

    let inResponse = false;
    let responseKey: string | undefined;
    if (response) {
      const flatResponse = flattenObject(response);
      const match = findFieldInPayload(key, flatResponse);
      if (match) { inResponse = true; responseKey = match; }
      else { notes.push('❌ KHÔNG có trong response từ BE → không thể hiển thị lại trên UI'); }
    }

    const updateOk = normalizeForCompare(actualValue) === normalizeForCompare(expectedValue);
    if (!updateOk) notes.push(getFailReason(key, expectedValue, actualValue));

    results.push({
      fieldName: key, dataQa: field.dataQa || '', label: field.label || '',
      testValue: expectedValue, inPayload, payloadKey, inResponse, responseKey,
      updateOk, savedValue: actualValue, notes,
    });
  }
  return results;
}

async function checkFkFields(
  payload: Record<string, unknown> | null,
  response: Record<string, unknown> | null,
): Promise<FkCheckResult[]> {
  if (!payload || !response) return [];
  const flatPayload = flattenObject(payload);
  const flatResponse = flattenObject(response);
  const results: FkCheckResult[] = [];

  for (const fkConfig of CONFIG.fkFields) {
    const payloadKeys = Object.keys(flatPayload).filter(k => k.toLowerCase().includes(fkConfig.fkField.toLowerCase()));
    const responseKeys = Object.keys(flatResponse).filter(k => k.toLowerCase().includes(fkConfig.fkField.toLowerCase()));
    const payloadContainsCode = payloadKeys.some(k => k.toLowerCase().includes('code'));
    const payloadContainsName = payloadKeys.some(k => k.toLowerCase().includes('name'));
    const onlyIdInPayload = !payloadContainsCode && !payloadContainsName;
    const responseHasId = responseKeys.some(k => k.toLowerCase().includes('id'));
    const responseHasCode = responseKeys.some(k => k.toLowerCase().includes('code'));
    const responseHasName = responseKeys.some(k => k.toLowerCase().includes('name'));
    const responseMissingDisplay: string[] = [];
    for (const df of fkConfig.displayFields) {
      const hasField = Object.keys(flatResponse).some(k => k.toLowerCase().includes(df.toLowerCase()));
      if (!hasField) responseMissingDisplay.push(df);
    }
    results.push({
      fkFieldConfig: fkConfig, onlyIdInPayload, payloadContainsCode, payloadContainsName,
      responseHasId, responseHasCode, responseHasName, responseMissingDisplay,
      payloadKeys, responseKeys,
    });
  }
  return results;
}

// ═══════════════════════════════════════════════════════════
// 📝 BÁO CÁO
// ═══════════════════════════════════════════════════════════
function generateReport(
  fieldResults: FieldAnalysis[],
  fkResults: FkCheckResult[],
  apiUrl: string,
  outputDir: string,
) {
  const now = new Date().toISOString().replace(/[:.]/g, '-');
  const reportPath = join(outputDir, `test-ui-report-phieu-thu-${now}.md`);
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
    report += `| \`${r.fieldName}\` | ${r.label} | ${(r.testValue || '').substring(0, 30)} | ${(r.savedValue || '').substring(0, 30)} | ${payloadIcon} | ${responseIcon} | ${updateIcon} | ${notes} |\n`;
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
        report += `- **\`${r.fieldName}\`** (${r.label}): Cần yêu cầu BE bổ sung field này hoặc FE tự resolve\n`;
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
      browser = conn.browser; context = conn.context; page = conn.page;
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
    await page.getByRole('button', { name: /Đã hiểu|OK|Đồng ý/i }).click({ timeout: 3000 }).catch(() => {});

    // ================================================================
    // 🔹 PHASE 1: CREATE (Thêm mới)
    // ================================================================
    console.log('\n' + '═'.repeat(60));
    console.log('📋 PHASE 1: CREATE — Thêm mới Phiếu thu');
    console.log('═'.repeat(60));

    // ── Click nút Thêm ──
    console.log('\n📋 Bước 1: Mở dialog Thêm mới...');
    try {
      await page.locator(CONFIG.addButtonSelector).click({ timeout: 5000 });
    } catch {
      await page.getByRole('button', { name: /Thêm/i }).first().click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.waitTime);

    // ── Quét fields ──
    console.log('📋 Bước 2: Quét fields trong dialog...');
    const fields = await scanFields(page);
    if (fields.length === 0) {
      console.log('❌ KHÔNG TÌM THẤY FIELD NÀO!');
      await page.screenshot({ path: 'test-results/test-ui-phieu-thu-no-fields.png', fullPage: true });
      return;
    }

    console.log(`   Tìm thấy ${fields.length} fields:`);
    for (const f of fields) {
      const id = f.dataQa || f.name || f.id;
      const hasQa = f.dataQa ? '✅' : '⚠️';
      console.log(`   ${hasQa} ${id.padEnd(35)} [${f.type}] disabled=${f.disabled} readonly=${f.readOnly} ${f.label || ''}`);
    }

    const missingQa = fields.filter(f => !f.dataQa && !f.disabled && !f.readOnly);
    if (missingQa.length > 0) {
      console.log(`\n⚠️ CẢNH BÁO: ${missingQa.length} fields KHÔNG có data-qa:`);
      missingQa.forEach(f => console.log(`   → ${f.name || f.id} (${f.label || f.placeholder})`));
    }

    // ── Chọn loại phiếu thu trước (Thu tiền khách hàng = 1) ──
    console.log('\n📋 Bước 3: Chọn loại phiếu thu...');
    const refTypeSelect = page.locator('[data-qa="sel_ref_type"]');
    if (await refTypeSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await refTypeSelect.click();
      await page.waitForTimeout(300);
      // Chọn "Thu tiền khách hàng" — option đầu tiên (ReceiptType.ThuKH = 1)
      const firstOption = page.locator('[role="option"]').first();
      if (await firstOption.isVisible({ timeout: 2000 }).catch(() => false)) {
        await firstOption.click();
        console.log('   ✅ Đã chọn: Thu tiền khách hàng');
      }
      await page.waitForTimeout(CONFIG.waitTime);
    }

    // ── Fill dữ liệu ──
    console.log('\n📋 Bước 4: Fill dữ liệu test...');
    clearCapturedData();
    const filledData: Record<string, string> = {};

    for (const field of fields) {
      if (field.disabled || field.readOnly) {
        console.log(`   ⏭️ Bỏ qua disabled/readOnly: ${field.dataQa || field.name}`);
        continue;
      }

      const dataQa = field.dataQa;
      // Bỏ qua các field trong bảng hạch toán (có idx suffix)
      if (dataQa && (dataQa.includes('_line_') || dataQa.startsWith('sel_tk_'))) {
        console.log(`   ⏭️ Bỏ qua field hạch toán: ${dataQa}`);
        continue;
      }
      // Bỏ qua field loại phiếu (đã chọn thủ công)
      if (dataQa === 'sel_ref_type') {
        console.log(`   ⏭️ Bỏ qua (đã chọn): ${dataQa}`);
        continue;
      }

      const locator = getLocator(page, field);
      if (!locator) {
        console.log(`   ❌ Không tìm được locator: ${field.name || field.id}`);
        continue;
      }

      const key = field.dataQa || field.name || field.id;
      const testValue = generateTestValue(field);

      try {
        // ── TableSearchCombobox (sel_doi_tuong, sel_nhan_vien) ──
        if (dataQa === 'sel_doi_tuong' || dataQa === 'sel_nhan_vien') {
          // Click vào combobox input
          const cbInput = locator.locator('input').first();
          if (await cbInput.isVisible({ timeout: 1500 }).catch(() => false)) {
            await cbInput.click();
            await page.waitForTimeout(400);

            // Gõ keyword để search
            await cbInput.fill('');
            await page.waitForTimeout(600);

            // Click option đầu tiên trong table
            const firstRow = page.locator('[role="dialog"] table tbody tr').first();
            if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
              const rowText = await firstRow.textContent();
              await firstRow.click();
              await page.waitForTimeout(300);
              filledData[key] = rowText?.trim().substring(0, 50) || `selected-${key}`;
              console.log(`   ✅ ${key} → chọn "${filledData[key]}"`);
            } else {
              console.log(`   ⚠️ ${key} → table combobox không có dữ liệu`);
            }
          } else {
            console.log(`   ⚠️ ${key} → không tìm thấy input`);
          }
        }
        // ── DatePicker (dt_posted_date, dt_ref_date) ──
        else if (dataQa?.startsWith('dt_')) {
          const dateInput = locator.locator('input').first();
          if (await dateInput.isVisible({ timeout: 1500 }).catch(() => false)) {
            const today = new Date().toISOString().split('T')[0]; // yyyy-MM-dd
            await dateInput.click();
            await page.waitForTimeout(200);
            await dateInput.fill(today);
            filledData[key] = today;
            console.log(`   ✅ ${key} → "${today}"`);
          }
        }
        // ── Select ──
        else if (field.tag === 'select') {
          const options = await locator.locator('option').all();
          if (options.length > 1) {
            await locator.selectOption({ index: 1 });
            filledData[key] = await locator.inputValue();
            console.log(`   ✅ ${key} → "${filledData[key]}"`);
          }
        }
        // ── Input thường ──
        else {
          await locator.fill(testValue);
          filledData[key] = testValue;
          console.log(`   ✅ ${key} → "${testValue}"`);
        }
      } catch (e: any) {
        console.log(`   ❌ ${key} → LỖI: ${e.message}`);
      }
    }

    console.log(`\n   📝 Đã fill ${Object.keys(filledData).length} fields`);

    // ── Lưu (Create) ──
    console.log('\n📋 Bước 5: Lưu (Create) + chặn API...');
    try {
      await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
    } catch {
      await page.getByRole('button', { name: /Lưu/i }).click({ timeout: 5000 });
    }
    await page.waitForTimeout(CONFIG.saveWaitTime);

    // ── Phân tích payload & response ──
    const apiCall = getLastApiCall();
    const apiResponse = getLastApiResponse();
    let payload: Record<string, unknown> | null = null;
    let response: Record<string, unknown> | null = null;

    if (apiCall) {
      console.log(`\n📡 API Gọi: ${apiCall.method} ${apiCall.url}`);
      try {
        payload = JSON.parse(apiCall.postData || '{}');
        console.log(`   Payload keys: ${Object.keys(payload).join(', ')}`);
        // In accountingDetails nếu có
        if (payload && 'accountingDetails' in payload) {
          const details = (payload as any).accountingDetails;
          if (Array.isArray(details) && details.length > 0) {
            console.log(`   accountingDetails[0] keys: ${Object.keys(details[0]).join(', ')}`);
          }
        }
      } catch { console.log('   ⚠️ Không parse được payload'); }
    }

    if (apiResponse) {
      console.log(`📡 Response: ${apiResponse.status} ${apiResponse.url}`);
      try {
        response = JSON.parse(apiResponse.body || '{}');
        if (response?.data) {
          const dataKeys = Object.keys(response.data as Record<string, unknown>);
          console.log(`   Response data keys: ${dataKeys.join(', ')}`);
        }
      } catch { console.log('   ⚠️ Không parse được response'); }
    }

    // ── Phân tích field ──
    const resData = response?.data ? (response.data as Record<string, unknown>) : response;
    const fieldResults = await analyzePayloadResponse(payload, resData, filledData, {}, fields);
    const fkResults = await checkFkFields(payload, resData);

    // ── In kết quả nhanh CREATE ──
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

    // Đóng dialog sau create (nếu còn mở)
    await page.locator('[data-qa="btn_huy"]').click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(CONFIG.waitTime);

    // ================================================================
    // 🔹 PHASE 2: EDIT (Sửa)
    // ================================================================
    console.log('\n' + '═'.repeat(60));
    console.log('📋 PHASE 2: EDIT — Sửa Phiếu thu');
    console.log('═'.repeat(60));

    // Refresh lại danh sách
    await page.locator('[data-qa="btn_lam_moi"]').click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);

    // ── Tìm hàng đầu tiên & click Xem ──
    console.log('\n📋 Bước 6: Tìm bản ghi → click Xem...');
    const firstViewBtn = page.locator('[data-qa^="btn_xem_"]').first();
    const hasRows = await firstViewBtn.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasRows) {
      console.log('⚠️ KHÔNG có bản ghi nào để edit. Bỏ qua phase EDIT.');
    } else {
      await firstViewBtn.click();
      await page.waitForTimeout(CONFIG.pageLoadWaitTime);

      // ── Trong View mode → click Sửa ──
      console.log('📋 Bước 7: Trong View → click Sửa...');
      const editBtn = page.locator('[data-qa="btn_sua"]'); // footer button in view mode
      const hasEditBtn = await editBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (!hasEditBtn) {
        // Có thể đã ghi sổ → click btn_bo_ghi_va_sua
        const unpostBtn = page.locator('[data-qa="btn_bo_ghi_va_sua"]');
        if (await unpostBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          console.log('   → Bản ghi đã ghi sổ, click "Bỏ ghi và sửa"...');
          await unpostBtn.click();
          await page.waitForTimeout(500);
          // Confirm dialog "Bỏ ghi sổ"
          const confirmBtn = page.getByRole('button', { name: /Bỏ ghi sổ/i });
          if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
            await confirmBtn.click();
            await page.waitForTimeout(CONFIG.saveWaitTime);
            console.log('   ✅ Đã bỏ ghi sổ, đang ở edit mode');
          }
        } else {
          console.log('⚠️ Không thể chuyển sang edit mode.');
        }
      } else {
        await editBtn.click();
        await page.waitForTimeout(CONFIG.waitTime);
        console.log('   ✅ Đã chuyển sang Edit mode');
      }

      // ── Sửa field Lý do nộp ──
      console.log('\n📋 Bước 8: Sửa field Lý do nộp...');
      clearCapturedData();

      const descInput = page.locator('[data-qa="i_ly_do_nop"]');
      const descEditable = await descInput.isVisible({ timeout: 2000 }).catch(() => false);

      if (descEditable) {
        const newDesc = `[TEST UPDATE] Lý do nộp đã sửa - ${Date.now()}`;
        await descInput.click();
        await descInput.fill(newDesc);
        console.log(`   ✅ Đã sửa: "${newDesc}"`);

        // ── Lưu ──
        console.log('\n📋 Bước 9: Lưu (Update) + chặn API...');
        try {
          await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
        } catch {
          await page.getByRole('button', { name: /Lưu/i }).click({ timeout: 5000 });
        }
        await page.waitForTimeout(CONFIG.saveWaitTime);

        // Phân tích UPDATE payload
        const updateCall = getLastApiCall();
        const updateResponse = getLastApiResponse();

        if (updateCall) {
          console.log(`\n📡 API UPDATE: ${updateCall.method} ${updateCall.url}`);
          try {
            const updatePayload = JSON.parse(updateCall.postData || '{}');
            console.log(`   Payload keys: ${Object.keys(updatePayload).join(', ')}`);
            // Kiểm tra description có trong payload không
            if ('description' in updatePayload) {
              console.log(`   ✅ description có trong payload: "${updatePayload.description}"`);
            } else {
              console.log(`   ❌ description KHÔNG có trong UPDATE payload!`);
            }
          } catch { console.log('   ⚠️ Không parse được update payload'); }
        }

        if (updateResponse) {
          console.log(`📡 Response UPDATE: ${updateResponse.status}`);
          try {
            const updateRes = JSON.parse(updateResponse.body || '{}');
            if (updateRes?.data) {
              const dataKeys = Object.keys(updateRes.data as Record<string, unknown>);
              console.log(`   Response data keys: ${dataKeys.join(', ')}`);
              if ('description' in (updateRes.data as object)) {
                console.log(`   ✅ description có trong response: "${(updateRes.data as any).description}"`);
              } else {
                console.log(`   ❌ description KHÔNG có trong UPDATE response!`);
              }
            }
          } catch { console.log('   ⚠️ Không parse được update response'); }
        }

        // ── Đóng dialog ──
        await page.locator('[data-qa="btn_huy"]').click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(CONFIG.waitTime);

        // ── Mở lại Xem để đọc dữ liệu ──
        console.log('\n📋 Bước 10: Mở lại View để đọc dữ liệu sau update...');
        await page.locator('[data-qa="btn_lam_moi"]').click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(CONFIG.pageLoadWaitTime);

        const viewBtn = page.locator('[data-qa^="btn_xem_"]').first();
        if (await viewBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
          await viewBtn.click();
          await page.waitForTimeout(CONFIG.pageLoadWaitTime);

          // Đọc lại giá trị description
          const savedDescLocator = page.locator('[data-qa="i_ly_do_nop"]');
          let savedDesc = '';
          try {
            savedDesc = await savedDescLocator.inputValue();
          } catch {
            savedDesc = '(không đọc được)';
          }

          console.log(`\n📊 SO SÁNH UPDATE:`);
          console.log(`   Mong đợi: "${newDesc}"`);
          console.log(`   Thực tế:  "${savedDesc}"`);
          const match = normalizeForCompare(savedDesc) === normalizeForCompare(newDesc);
          console.log(`   Kết quả:  ${match ? '✅ OK' : '❌ KHÔNG KHỚP'}`);

          // Cập nhật field results
          const descResult = fieldResults.find(f => f.fieldName === 'i_ly_do_nop');
          if (descResult) {
            descResult.savedValue = savedDesc;
            descResult.updateOk = match;
            if (!match) {
              descResult.notes.push(getFailReason('i_ly_do_nop', newDesc, savedDesc));
            }
          }
        }
      } else {
        console.log('   ⚠️ Không tìm thấy field Lý do nộp để sửa.');
      }
    }

    // ── Generate báo cáo ──
    const apiUrl = apiCall?.url || '';
    const report = generateReport(fieldResults, fkResults, apiUrl, 'test-results');
    console.log(report);

    // Screenshot
    await page.screenshot({
      path: 'test-results/test-ui-phieu-thu.png',
      fullPage: true,
    });

  } catch (e: any) {
    console.log(`\n❌ LỖI KHÔNG MONG ĐỢI: ${e.message}`);
    await page.screenshot({ path: 'test-results/test-ui-phieu-thu-error.png', fullPage: true }).catch(() => {});
  } finally {
    const usingDaemon = await isDaemonRunning();
    if (!usingDaemon) {
      await browser.close();
    }
    console.log('\n🏁 Test UI hoàn tất.');
  }
}

main().catch(console.error);
