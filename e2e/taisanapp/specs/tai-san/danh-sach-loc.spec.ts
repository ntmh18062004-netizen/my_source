import { test, expect } from '@playwright/test'
import { gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: LỌC theo tình trạng (DS-08). Tách file riêng, không dựng dữ liệu, để một lần Fail không làm
 * Playwright khởi động lại worker và chạy lại beforeAll của spec khác. Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Hiện tượng đã thấy (4 lần, gồm cả nhấn bàn phím và click force; Select "Số dòng/trang" dùng cùng cách chọn thì hoạt động):
 * chọn một tình trạng thì ô vẫn hiển thị "Tất cả tình trạng" và danh sách không lọc.
 */
test.describe('Lọc theo tình trạng', () => {
  test('DS-08: lọc theo tình trạng "Chưa sử dụng" → mọi dòng đúng tình trạng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Chưa sử dụng', exact: true }).click()
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    await expect
      .poll(async () => {
        const texts = await page.getByTestId('row_tai_san').allTextContents()
        return texts.length > 0 && texts.every(t => t.includes('Chưa sử dụng'))
      }, { timeout: 20_000 })
      .toBe(true)
  })

})
