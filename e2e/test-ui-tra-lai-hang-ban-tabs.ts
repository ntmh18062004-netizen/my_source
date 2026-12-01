/**
 * Screenshot 3 tab con (Phiếu nhập, Hóa đơn, Phiếu chi) của dialog Trả lại hàng bán
 * để đối chiếu với ảnh mẫu.
 */
import { chromium, Page } from 'playwright';

const AUTH = {
  baseUrl: 'http://localhost:3000',
  username: '0985908750',
  password: 'Hoadon@2022!#',
};

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page: Page = await context.newPage();

  await page.goto(AUTH.baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const passInput = page.locator('input[type="password"]').first();
  if (await passInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await page.getByPlaceholder(/0123456789/).first().fill(AUTH.username);
    await passInput.fill(AUTH.password);
    await page.getByRole('button', { name: /Đăng nhập/i }).click();
    await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2500);
  }

  await page.goto(`${AUTH.baseUrl}/#/ketoan/ban-hang/tra-lai-hang-ban`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: /Đã hiểu|OK/i }).click({ timeout: 3000 }).catch(() => {});

  await page.locator('[data-qa="btn_create"]').click({ timeout: 5000 });
  await page.waitForTimeout(1000);

  // Tab Phiếu nhập
  await page.locator('[data-qa="tab_phieu-nhap"]').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/tlhb-tab-phieu-nhap.png', fullPage: true });
  console.log('✅ Screenshot Phiếu nhập');

  // Tab Hóa đơn
  await page.locator('[data-qa="tab_hoa-don"]').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/tlhb-tab-hoa-don.png', fullPage: true });
  console.log('✅ Screenshot Hóa đơn');

  // Chuyển Trả lại tiền mặt → tab Phiếu chi
  await page.locator('[data-qa="rad_tra_lai_tien_mat"]').click();
  await page.waitForTimeout(400);
  const phieuChiTab = page.locator('[data-qa="tab_phieu-chi"]');
  if (await phieuChiTab.isVisible({ timeout: 2000 }).catch(() => false)) {
    await phieuChiTab.click();
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: 'test-results/tlhb-tab-phieu-chi.png', fullPage: true });
  console.log('✅ Screenshot Phiếu chi');

  await browser.close();
}

main().catch((e) => { console.error('FATAL:', e); process.exit(1); });
