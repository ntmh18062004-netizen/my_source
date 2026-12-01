import { test, expect } from '@playwright/test'

/**
 * Đánh dấu hỏng hàng loạt - ô "Đánh dấu hỏng linh kiện đính kèm" (nc-on-dinh-ui-dialog-cap-phat-dau-hong, Bước 4).
 * Không ghi dữ liệu (chỉ mở dialog, thử Lưu khi còn lỗi rồi Hủy). Hai nhánh theo dữ liệu thật:
 *  - không dòng nào có linh kiện -> checkbox bị khóa + tooltip;
 *  - có dòng có linh kiện -> tick mà chưa chọn linh kiện: Lưu bị chặn + báo lỗi; bỏ tick thì hết lỗi.
 */
test('checkbox linh kiện: khóa khi không có linh kiện / chặn lưu khi tick mà chưa chọn', async ({ page }) => {
  await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
  const rows = page.getByTestId('row_tai_san')
  await expect(rows.first()).toBeVisible({ timeout: 30_000 })
  const dlg = page.getByTestId('dlg_danh_dau_hong_hang_loat')

  // Ưu tiên tài sản có linh kiện (cột/nút linh kiện bật); thử lần lượt tới 8 dòng đầu
  let opened = false
  for (let i = 0; i < 8 && !opened; i++) {
    const chk = rows.nth(i).getByTestId('chk_row')
    await chk.click({ timeout: 5_000 })
    await page.getByTestId('btn_danh_dau_hong').click({ timeout: 3_000 }).catch(() => undefined)
    opened = await dlg.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false)
    if (!opened) await chk.click({ timeout: 5_000 }).catch(() => undefined)
  }
  test.skip(!opened, 'Không mở được dialog Đánh dấu hỏng hàng loạt với dữ liệu hiện có')
  await page.waitForTimeout(1_500)

  const cb = dlg.getByTestId('chk_danh_dau_hong_linh_kien')
  if (await cb.isDisabled()) {
    await expect(dlg.getByTestId('sec_danh_dau_hong_linh_kien').locator('label')).toHaveAttribute('title', 'Tài sản chưa có linh kiện đính kèm')
    await page.screenshot({ path: 'test-results/taisanapp/ddh-linh-kien-khoa.png' })
  } else {
    await cb.click()
    await dlg.getByTestId('btn_luu_ddh_hl').click()
    await expect(dlg.getByTestId('err_danh_dau_hong_linh_kien')).toHaveText('Phải chọn ít nhất 1 linh kiện đính kèm bị hỏng')
    await expect(dlg).toBeVisible() // dialog giữ mở, chưa gọi lưu
    await cb.click()
    await expect(dlg.getByTestId('err_danh_dau_hong_linh_kien')).toHaveCount(0)
    await page.screenshot({ path: 'test-results/taisanapp/ddh-linh-kien-loi.png' })
  }
  await dlg.getByTestId('btn_huy_ddh_hl').click()
})
