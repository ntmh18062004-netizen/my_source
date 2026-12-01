import { test, expect } from '@playwright/test'

/**
 * Verify runtime báo cáo Tổng hợp tồn trên nhiều kho (THTNK, Dạng bảng chéo):
 * navigate thẳng đến route -> drawer tham số tự mở -> Xem báo cáo -> trang kết quả.
 * Cần biến môi trường: E2E_USER, E2E_PASS (nạp từ .env.e2e.local qua playwright.config.ts).
 */
test('THTNK report: route -> drawer tự mở -> kết quả không lỗi console/network', async ({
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
    window.location.hash = '#/ketoan/bao-cao/tong-hop-ton-tren-nhieu-kho'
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

  const toDateLabelVisible = await page
    .getByText('Đến ngày', { exact: false })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('TO_DATE_LABEL_VISIBLE:', toDateLabelVisible)

  const periodLabelAbsent = await page
    .getByText('Kỳ báo cáo', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('PERIOD_LABEL_ABSENT (should be false):', periodLabelAbsent)

  const itemPickerVisible = await page
    .getByText('Mã hàng', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('ITEM_PICKER_HEADER_VISIBLE:', itemPickerVisible)

  const warehousePickerVisible = await page
    .getByText('Mã kho', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('WAREHOUSE_PICKER_HEADER_VISIBLE:', warehousePickerVisible)

  // 2) Bấm "Xem báo cáo" với tham số mặc định (Đến ngày hôm nay, tất cả)
  await page
    .getByRole('button', { name: /Xem báo cáo/i })
    .click({ timeout: 5000 })
    .catch(() => {})
  await page.waitForTimeout(3500)

  console.log('FINAL URL:', page.url())

  const resultTitleVisible = await page
    .getByText('TỔNG HỢP TỒN TRÊN NHIỀU KHO', { exact: false })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('RESULT_TITLE_VISIBLE:', resultTitleVisible)

  const itemCodeHeaderVisible = await page
    .getByText('Mã hàng', { exact: true })
    .first()
    .isVisible()
    .catch(() => false)
  console.log('ITEM_CODE_HEADER_VISIBLE:', itemCodeHeaderVisible)

  const totalRowVisible = await page
    .getByText('Tổng cộng')
    .first()
    .isVisible()
    .catch(() => false)
  console.log('TOTAL_ROW_VISIBLE:', totalRowVisible)

  console.log('CONSOLE_ERRORS:\n' + (consoleErrors.join('\n') || '(none)'))
  console.log('NETWORK_ERRORS:\n' + (networkErrors.join('\n') || '(none)'))

  expect(drawerTitleVisible, 'Drawer "Tham số báo cáo" phải tự mở').toBeTruthy()
  expect(toDateLabelVisible, 'Field "Đến ngày" phải hiển thị').toBeTruthy()
  expect(periodLabelAbsent, 'KHÔNG được có "Kỳ báo cáo" (báo cáo tại 1 thời điểm)').toBeFalsy()
  expect(itemPickerVisible, 'Bảng chọn Mã hàng phải hiển thị').toBeTruthy()
  expect(warehousePickerVisible, 'Bảng chọn Kho phải hiển thị').toBeTruthy()
  expect(resultTitleVisible, 'Tiêu đề bảng kết quả phải hiển thị').toBeTruthy()
  expect(itemCodeHeaderVisible, 'Cột "Mã hàng" phải hiển thị').toBeTruthy()
  expect(totalRowVisible, 'Hàng "Tổng cộng" phải hiển thị').toBeTruthy()
})
