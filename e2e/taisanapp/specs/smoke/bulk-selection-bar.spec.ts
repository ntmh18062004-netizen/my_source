import { test, expect, type Page } from '@playwright/test'

/**
 * Kiểm thử ĐỌC-ONLY thanh chọn hàng loạt (Đã chọn N | Bỏ chọn | Chọn tất cả N).
 * Chỉ tick checkbox, bấm "Chọn tất cả" (GET), bấm "Bỏ chọn". KHÔNG bấm nút ghi/xóa/duyệt.
 */
const SCREENS: { name: string; url: string }[] = [
  { name: 'Danh sách tài sản (đối chứng)', url: '/#/tai-san/tai-san/danh-sach-tai-san' },
  { name: 'Vật tư - danh sách', url: '/#/tai-san/vat-tu-linh-kien/vat-tu/danh-sach' },
  { name: 'Vật tư - nhập xuất', url: '/#/tai-san/vat-tu-linh-kien/vat-tu/nhap-xuat' },
  { name: 'Vật tư - kiểm kê', url: '/#/tai-san/vat-tu-linh-kien/vat-tu/kiem-ke' },
  { name: 'Linh kiện - danh sách', url: '/#/tai-san/vat-tu-linh-kien/linh-kien/danh-sach' },
  { name: 'Linh kiện - kiểm kê', url: '/#/tai-san/vat-tu-linh-kien/linh-kien/kiem-ke' },
  { name: 'Tài sản cho mượn', url: '/#/tai-san/tai-san/tai-san-cho-muon' },
  { name: 'Tài sản cho thuê', url: '/#/tai-san/tai-san/tai-san-cho-thue' },
  { name: 'Tài sản đi thuê', url: '/#/tai-san/tai-san/tai-san-di-thue' },
  { name: 'Cấp phát - thu hồi', url: '/#/tai-san/tai-san/cap-phat-thu-hoi' },
  { name: 'Điều chuyển', url: '/#/tai-san/tai-san/dieu-chuyen' },
  { name: 'Thanh lý', url: '/#/tai-san/tai-san/thanh-ly' },
  { name: 'Kiểm kê (kế hoạch)', url: '/#/tai-san/kiem-ke/kiem-ke' },
  { name: 'Đánh giá lại tài sản', url: '/#/tai-san/khau-hao/danh-gia-tai-san' },
]

async function openScreen(page: Page, url: string) {
  await page.goto(url)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  // Chờ dòng dữ liệu hiện ra (tối đa 15s) hoặc thông báo rỗng, tránh bỏ qua nhầm khi API còn tải
  await page
    .locator('tbody [role=checkbox], tbody input[type=checkbox]')
    .first()
    .waitFor({ timeout: 15_000 })
    .catch(() => undefined)
}

/** Trả về true nếu màn có hàng dữ liệu để tick */
async function firstRowCheckbox(page: Page) {
  const box = page.locator('tbody [role=checkbox], tbody input[type=checkbox]').first()
  const count = await page.locator('tbody [role=checkbox], tbody input[type=checkbox]').count()
  return count > 0 ? box : null
}

for (const s of SCREENS) {
  test(`thanh chọn hàng loạt - ${s.name}`, async ({ page }) => {
    test.setTimeout(180_000)
    await openScreen(page, s.url)
    const row = await firstRowCheckbox(page)
    test.skip(!row, `${s.name}: không có dòng dữ liệu để tick (URL ${page.url()})`)

    await row!.click()
    const selected = page.locator('span', { hasText: /^Đã chọn \d+$/ }).first()
    await expect(selected, 'Thiếu "Đã chọn N" khi đã tick').toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('button', { name: 'Bỏ chọn' }), 'Thiếu nút "Bỏ chọn"').toBeVisible()
    const selectAll = page.getByRole('button', { name: /^Chọn tất cả/ })
    await expect(selectAll, 'Thiếu nút "Chọn tất cả"').toBeVisible()

    // Chọn tất cả (GET) → "Đã chọn" phải bằng số trên nút
    const label = (await selectAll.textContent()) ?? ''
    const m = label.match(/Chọn tất cả\s*(\d+)/)
    if (m && !(await selectAll.isDisabled())) {
      await selectAll.click()
      const total = Number(m[1])
      await expect(page.locator('span', { hasText: new RegExp(`^Đã chọn ${total}$`) }).first()).toBeVisible({ timeout: 60_000 })
    }

    // Bỏ chọn → thanh biến mất
    await page.getByRole('button', { name: 'Bỏ chọn' }).click()
    await expect(page.getByRole('button', { name: 'Bỏ chọn' })).toHaveCount(0)
  })
}
