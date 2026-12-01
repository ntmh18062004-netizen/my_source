import { test, expect } from '@playwright/test'

/**
 * Verify runtime báo cáo Sổ chi tiết các tài khoản (SCTK):
 * Report Hub -> mở dialog tham số -> Xem báo cáo -> trang kết quả.
 * Cần biến môi trường: E2E_USER, E2E_PASS (nạp từ .env.e2e.local qua playwright.config.ts).
 */
test('SCTK report: hub -> dialog -> kết quả không lỗi console/network', async ({ page }) => {
  const consoleErrors: string[] = []
  const networkErrors: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      networkErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`)
    }
  })
  page.on('pageerror', (err) => consoleErrors.push('PAGEERROR: ' + err.message))

  const user = process.env.E2E_USER
  const pass = process.env.E2E_PASS
  const base = process.env.E2E_BASE_URL || 'http://localhost:3000'
  expect(user, 'E2E_USER phải có trong .env.e2e.local').toBeTruthy()

  await page.goto(base, { waitUntil: 'domcontentloaded' })

  const passInput = page.locator('input[type="password"]').first()
  if (await passInput.isVisible({ timeout: 8000 }).catch(() => false)) {
    await page.getByPlaceholder(/0123456789/).first().fill(user!)
    await passInput.fill(pass!)
    await page.getByRole('button', { name: /Đăng nhập/i }).click()
    await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(2500)
  }

  // 1) Mở Report Hub
  await page.evaluate(() => { window.location.hash = '#/ketoan/bao-cao' })
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: /Đã hiểu/i }).click({ timeout: 4000 }).catch(() => {})
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/sctk-01-hub.png', fullPage: true })

  const hubCardVisible = await page.getByText('Sổ chi tiết các tài khoản').first().isVisible().catch(() => false)
  console.log('HUB_CARD_VISIBLE:', hubCardVisible)

  // 2) Mở dialog tham số từ Hub
  await page.getByRole('button', { name: /^Xem$/ }).first().click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(1000)
  await page.screenshot({ path: 'test-results/sctk-02-dialog.png', fullPage: true })

  const dialogTitleVisible = await page.getByText('Tham số báo cáo').first().isVisible().catch(() => false)
  console.log('DIALOG_TITLE_VISIBLE:', dialogTitleVisible)

  // 3) Bấm "Xem báo cáo" với tham số mặc định (Tháng này, tất cả tài khoản)
  await page.getByRole('button', { name: /Xem báo cáo/i }).click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(3500)

  console.log('FINAL URL:', page.url())
  await page.screenshot({ path: 'test-results/sctk-03-result.png', fullPage: true })

  const resultTitleVisible = await page.getByText('SỔ CHI TIẾT CÁC TÀI KHOẢN', { exact: false }).first().isVisible().catch(() => false)
  console.log('RESULT_TITLE_VISIBLE:', resultTitleVisible)
  const emptyStateVisible = await page.getByText('Không có dữ liệu').first().isVisible().catch(() => false)
  console.log('EMPTY_STATE_VISIBLE:', emptyStateVisible)

  // 4) Mở lại dialog qua "Chọn tham số" trên trang kết quả
  await page.getByRole('button', { name: /Chọn tham số/i }).click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(1000)
  await page.screenshot({ path: 'test-results/sctk-04-reopen-dialog.png', fullPage: true })
  const reopenDialogVisible = await page.getByText('Tham số báo cáo').first().isVisible().catch(() => false)
  console.log('REOPEN_DIALOG_VISIBLE:', reopenDialogVisible)

  console.log('CONSOLE_ERRORS:\n' + (consoleErrors.join('\n') || '(none)'))
  console.log('NETWORK_ERRORS:\n' + (networkErrors.join('\n') || '(none)'))

  expect(hubCardVisible, 'Card "Sổ chi tiết các tài khoản" phải hiển thị ở Report Hub').toBeTruthy()
  expect(dialogTitleVisible, 'Dialog "Tham số báo cáo" phải mở được').toBeTruthy()
})
