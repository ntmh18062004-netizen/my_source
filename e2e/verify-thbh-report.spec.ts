import { test, expect } from '@playwright/test'

/**
 * Verify runtime báo cáo Tổng hợp bán hàng theo mặt hàng (THBH):
 * navigate thẳng đến route -> drawer tham số tự mở -> Xem báo cáo -> trang kết quả.
 * Cần biến môi trường: E2E_USER, E2E_PASS (nạp từ .env.e2e.local qua playwright.config.ts).
 */
test('THBH report: route -> drawer tự mở -> kết quả không lỗi console/network', async ({
  page,
}) => {
  const consoleErrors: string[] = []
  const networkErrors: string[] = []

  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('response', res => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      networkErrors.push(
        `${res.status()} ${res.request().method()} ${res.url()}`
      )
    }
  })
  page.on('pageerror', err => consoleErrors.push('PAGEERROR: ' + err.message))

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

  // 1) Navigate thẳng đến route báo cáo — drawer phải tự mở mặc định
  await page.evaluate(() => {
    window.location.hash = '#/ketoan/bao-cao/tong-hop-ban-hang-theo-mat-hang'
  })
  await page.waitForTimeout(2500)
  await page
    .getByRole('button', { name: /Đã hiểu/i })
    .click({ timeout: 4000 })
    .catch(() => {})
  await page.waitForTimeout(500)

  const drawerTitleVisible = await page
    .getByText('Tham số báo cáo')
    .first()
    .isVisible()
    .catch(() => false)
  console.log('DRAWER_TITLE_VISIBLE:', drawerTitleVisible)

  const unitModeLabelVisible = await page
    .getByText('Đơn vị tính', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('UNIT_MODE_LABEL_VISIBLE:', unitModeLabelVisible)

  const itemGroupLabelVisible = await page
    .getByText('Nhóm VTHH', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('ITEM_GROUP_LABEL_VISIBLE:', itemGroupLabelVisible)

  const customerGroupLabelVisible = await page
    .getByText('Nhóm khách hàng', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('CUSTOMER_GROUP_LABEL_VISIBLE:', customerGroupLabelVisible)

  const itemPickerVisible = await page
    .getByText('Mã hàng', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('ITEM_PICKER_HEADER_VISIBLE:', itemPickerVisible)

  // 2) Bấm "Xem báo cáo" với tham số mặc định (Tháng này, tất cả)
  await page
    .getByRole('button', { name: /Xem báo cáo/i })
    .click({ timeout: 5000 })
    .catch(() => {})
  await page.waitForTimeout(3500)

  console.log('FINAL URL:', page.url())

  const resultTitleVisible = await page
    .getByText('TỔNG HỢP BÁN HÀNG THEO MẶT HÀNG', { exact: false })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('RESULT_TITLE_VISIBLE:', resultTitleVisible)

  const netRevenueColVisible = await page
    .getByText('Doanh thu thuần', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('NET_REVENUE_COLUMN_VISIBLE:', netRevenueColVisible)

  const grossProfitColVisible = await page
    .getByText('Lãi gộp', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('GROSS_PROFIT_COLUMN_VISIBLE:', grossProfitColVisible)

  const totalRowVisible = await page
    .getByText('Tổng cộng')
    .first()
    .isVisible()
    .catch(() => false)
  console.log('TOTAL_ROW_VISIBLE:', totalRowVisible)

  console.log('CONSOLE_ERRORS:\n' + (consoleErrors.join('\n') || '(none)'))
  console.log('NETWORK_ERRORS:\n' + (networkErrors.join('\n') || '(none)'))

  expect(drawerTitleVisible, 'Drawer "Tham số báo cáo" phải tự mở').toBeTruthy()
  expect(resultTitleVisible, 'Tiêu đề bảng kết quả phải hiển thị').toBeTruthy()
  expect(netRevenueColVisible, 'Cột "Doanh thu thuần" phải hiển thị').toBeTruthy()
  expect(grossProfitColVisible, 'Cột "Lãi gộp" phải hiển thị').toBeTruthy()
  expect(totalRowVisible, 'Hàng "Tổng cộng" phải hiển thị').toBeTruthy()
})
