/**
 * Script TEST UI — Kiểm tra theme UI-spec 2026-07-08 (font + màu) áp dụng cho
 * cả nội dung portal (Dialog/Select) trong module KetoanApp.
 *
 * Chạy: npx tsx e2e/test-ui-ketoan-theme-check.ts
 */
import { chromium, Page } from 'playwright';

const AUTH = {
  baseUrl: 'http://localhost:3002',
  username: '0985908750',
  password: 'Hoadon@2022!#',
};

async function fontOf(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily).catch(() => null);
}

async function main() {
  console.log('\n🧪 KIỂM TRA THEME KETOANAPP (font + portal)');
  console.log('═'.repeat(60));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page: Page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

  try {
    // ── Login ──
    await page.goto(AUTH.baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    const passInput = page.locator('input[type="password"]').first();
    const needLogin = await passInput.isVisible({ timeout: 3000 }).catch(() => false);
    if (needLogin) {
      console.log('🔐 Đang đăng nhập...');
      await page.getByPlaceholder(/0123456789/).first().fill(AUTH.username);
      await passInput.fill(AUTH.password);
      await page.getByRole('button', { name: /Đăng nhập/i }).click();
      await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(2500);
    } else {
      console.log('✅ Đã có session, không cần login');
    }

    // ── Navigate đến Danh sách khách hàng ──
    console.log('\n📋 Navigate đến Danh sách khách hàng...');
    await page.goto(`${AUTH.baseUrl}/#/ketoan/danh-muc/khach-hang`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: /Đã hiểu|OK/i }).click({ timeout: 3000 }).catch(() => {});

    await page.screenshot({ path: 'test-results/theme-01-master-page.png', fullPage: true });
    const fontMaster = await fontOf(page, 'body');
    console.log(`   font-family (body): ${fontMaster}`);

    // ── Mở dialog "Thêm khách hàng" ──
    console.log('\n📋 Mở dialog Thêm khách hàng...');
    await page.locator('[data-qa="btn_them_moi"]').click({ timeout: 5000 });
    await page.waitForTimeout(800);

    const dialog = page.locator('[role="dialog"]');
    const dialogVisible = await dialog.isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`   ${dialogVisible ? '✅' : '❌'} Dialog đã mở`);

    const fontDialog = await fontOf(page, '[role="dialog"]');
    const hasKetoanAppClass = await dialog.first().evaluate((el) => el.className.includes('ketoan-app')).catch(() => false);
    console.log(`   font-family (dialog): ${fontDialog}`);
    console.log(`   ${hasKetoanAppClass ? '✅' : '❌'} Dialog có class "ketoan-app"`);

    await page.screenshot({ path: 'test-results/theme-02-dialog-open.png', fullPage: true });

    // ── Mở Select "Giới tính" (sel_gender) để kiểm tra font trong portal dropdown ──
    console.log('\n📋 Mở Select giới tính (kiểm tra portal dropdown)...');
    const selGender = page.locator('[data-qa="sel_gender"]').first();
    const selVisible = await selGender.isVisible({ timeout: 3000 }).catch(() => false);
    if (selVisible) {
      await selGender.click();
      await page.waitForTimeout(500);
      const listbox = page.locator('[role="listbox"]').first();
      const listboxVisible = await listbox.isVisible({ timeout: 2000 }).catch(() => false);
      console.log(`   ${listboxVisible ? '✅' : '❌'} Dropdown listbox mở`);
      if (listboxVisible) {
        const fontDropdown = await fontOf(page, '[role="listbox"]');
        console.log(`   font-family (select dropdown/portal): ${fontDropdown}`);
        await page.screenshot({ path: 'test-results/theme-03-select-dropdown.png', fullPage: true });
      }
      await page.keyboard.press('Escape').catch(() => {});
    } else {
      console.log('   ⚠️ Không tìm thấy sel_gender — bỏ qua bước này');
    }

    console.log('\n' + '═'.repeat(60));
    if (consoleErrors.length > 0) {
      console.log(`❌ CONSOLE ERRORS (${consoleErrors.length}):`);
      consoleErrors.forEach((e) => console.log(`   → ${e}`));
    } else {
      console.log('✅ Không có console error nào');
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
