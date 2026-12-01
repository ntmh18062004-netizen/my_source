/**
 * Script TEST UI — Trả lại hàng bán: smoke test master page + dialog create
 *
 * Chạy: npx tsx e2e/test-ui-tra-lai-hang-ban.ts
 */
import { chromium, Page } from 'playwright';

const CONFIG = {
  route: '#/ketoan/ban-hang/tra-lai-hang-ban',
  formName: 'Trả lại hàng bán',
  addButtonSelector: '[data-qa="btn_create"]',
  waitTime: 500,
  pageLoadWaitTime: 2000,
};

const AUTH = {
  baseUrl: 'http://localhost:3000',
  username: '0985908750',
  password: 'Hoadon@2022!#',
};

async function main() {
  console.log(`\n🧪 TEST UI — ${CONFIG.formName}`);
  console.log(`   Route: ${AUTH.baseUrl}/${CONFIG.route}`);
  console.log('═'.repeat(60));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page: Page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

  try {
    // ── Login ──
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
    } else {
      console.log('✅ Đã có session, không cần login');
    }

    // ── Navigate ──
    console.log('📋 Navigate đến Trả lại hàng bán...');
    await page.goto(`${AUTH.baseUrl}/${CONFIG.route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);
    await page.getByRole('button', { name: /Đã hiểu|OK/i }).click({ timeout: 3000 }).catch(() => {});

    const pageTitle = await page.locator('text=Trả lại hàng bán').first().isVisible({ timeout: 5000 }).catch(() => false);
    console.log(`   ${pageTitle ? '✅' : '❌'} Tiêu đề trang "Trả lại hàng bán" hiển thị`);

    const navItem = page.locator('[data-qa="nav_tra-lai-hang-ban"]');
    const navVisible = await navItem.isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`   ${navVisible ? '✅' : '⚠️'} Sidebar item "nav_tra-lai-hang-ban" hiển thị`);

    const headerTexts = await page.locator('table thead th, [role="columnheader"]').allTextContents().catch(() => []);
    console.log(`   📊 Cột hiển thị: ${headerTexts.filter(Boolean).join(' | ')}`);

    await page.screenshot({ path: 'test-results/tlhb-01-master-page.png', fullPage: true });

    // ── Mở dialog Thêm ──
    console.log('\n📋 Click Thêm...');
    await page.locator(CONFIG.addButtonSelector).click({ timeout: 5000 });
    await page.waitForTimeout(CONFIG.waitTime);

    const dialog = page.locator('[role="dialog"]');
    const dialogVisible = await dialog.isVisible({ timeout: 3000 }).catch(() => false);
    if (!dialogVisible) {
      console.log('❌ Dialog không mở được!');
      await page.screenshot({ path: 'test-results/tlhb-error-no-dialog.png', fullPage: true });
      return;
    }
    console.log('✅ Dialog đã mở');
    await page.waitForTimeout(800);

    const checks: [string, string][] = [
      ['rad_giam_tru_cn', 'Radio Giảm trừ công nợ'],
      ['rad_tra_lai_tien_mat', 'Radio Trả lại tiền mặt'],
      ['chk_kiem_phieu_nhap_kho', 'Checkbox Kiểm phiếu nhập kho'],
      ['tab_giam-cong-no', 'Tab Giảm trừ công nợ'],
      ['tab_phieu-nhap', 'Tab Phiếu nhập'],
      ['tab_hoa-don', 'Tab Hóa đơn'],
      ['swt_hien_thi_tai_khoan', 'Switch Hiển thị tài khoản'],
      ['btn_add_line', 'Nút Thêm dòng'],
    ];
    for (const [dq, label] of checks) {
      const visible = await page.locator(`[data-qa="${dq}"]`).first().isVisible({ timeout: 2000 }).catch(() => false);
      console.log(`   ${visible ? '✅' : '❌'} ${label} (data-qa="${dq}")`);
    }

    const checkboxChecked = await page.locator('[data-qa="chk_kiem_phieu_nhap_kho"]').isChecked().catch(() => null);
    console.log(`   ${checkboxChecked ? '✅' : '❌'} Checkbox "Kiểm phiếu nhập kho" mặc định checked = ${checkboxChecked}`);

    const radioChecked = await page.locator('[data-qa="rad_giam_tru_cn"]').isChecked().catch(() => null);
    console.log(`   ${radioChecked ? '✅' : '❌'} Radio "Giảm trừ công nợ" mặc định checked = ${radioChecked}`);

    const tableHeaders = await page.locator('[role="dialog"] table thead th, [role="dialog"] [role="columnheader"]').allTextContents().catch(() => []);
    console.log(`   📊 Cột bảng Hàng tiền: ${tableHeaders.filter(Boolean).join(' | ')}`);

    await page.screenshot({ path: 'test-results/tlhb-02-dialog-create.png', fullPage: true });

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
