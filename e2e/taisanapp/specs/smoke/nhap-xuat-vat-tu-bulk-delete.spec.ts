import { test, expect } from '@playwright/test'

/**
 * Luồng GHI (chỉ chạy trên BE cô lập, không chạy trên DB dùng chung):
 * tick hàng loạt → "Chọn tất cả" → Xóa → xác nhận → số dòng giảm đúng.
 */
const URL = '/#/tai-san/vat-tu-linh-kien/vat-tu/nhap-xuat'
const ROW_CB = 'tbody [role=checkbox], tbody input[type=checkbox]'

test('Nhập xuất vật tư - xóa hàng loạt sau "Chọn tất cả"', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto(URL)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.locator(ROW_CB).first().waitFor({ timeout: 15_000 })
  const before = await page.locator(ROW_CB).count()
  test.skip(before < 2, `Cần ít nhất 2 dòng để test, hiện có ${before}`)

  await page.locator(ROW_CB).first().click()
  await expect(page.locator('span', { hasText: /^Đã chọn \d+$/ }).first()).toBeVisible({ timeout: 10_000 })
  const selectAll = page.getByRole('button', { name: /^Chọn tất cả/ })
  await expect(selectAll).toBeVisible()
  const total = Number(((await selectAll.textContent()) ?? '').match(/(\d+)/)?.[1] ?? 0)
  if (!(await selectAll.isDisabled())) await selectAll.click()
  await expect(page.locator('span', { hasText: new RegExp(`^Đã chọn ${total}$`) }).first()).toBeVisible({ timeout: 30_000 })

  await page.getByRole('button', { name: 'Xóa', exact: true }).first().click()
  // Hộp xác nhận (ConfirmDialog) không có role=dialog: chờ nút "Hủy" rồi bấm "Xóa" nằm sau thanh
  await expect(page.getByRole('button', { name: 'Hủy', exact: true })).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Xóa', exact: true }).last().click()

  // Sau khi xóa phải không còn dòng nào (đã xóa đủ mọi phiếu đã chọn, kể cả ở trang 2)
  await expect(page.locator(ROW_CB)).toHaveCount(0, { timeout: 60_000 })
})
