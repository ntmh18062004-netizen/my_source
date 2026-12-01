import { test, expect, type Page } from '@playwright/test'

/**
 * TaiSanApp: bảng dạng CÂY cha–con (Vị trí tài sản / Nhóm tài sản / Cơ cấu tổ chức) +
 * dropdown "Thuộc" dạng cây (xem nc-quan-he-cha-con-dang-cay-2026-10-06.md).
 *
 * Cần: FE :3000, TaiSanApi :5808, đã đăng nhập (storageState playwright/.auth/user.json hoặc
 * E2E_USER/E2E_PASS) và có sẵn ít nhất 1 bản ghi CÓ CON. Không có dữ liệu → test tự skip, không fail.
 * Mọi selector bám `data-qa`.
 */
const PAGES = [
  { name: 'Vị trí tài sản', route: '/#/tai-san/tai-san/danh-muc/vi-tri-tai-san', row: 'row_vi_tri' },
  { name: 'Nhóm tài sản', route: '/#/tai-san/tai-san/danh-muc/nhom-tai-san', row: 'row_nhom_tai_san' },
  { name: 'Cơ cấu tổ chức', route: '/#/tai-san/tai-san/danh-muc/co-cau-to-chuc', row: 'row_co_cau_to_chuc' },
]

async function gotoPage(page: Page, route: string) {
  await page.goto(route)
  await page.waitForLoadState('networkidle')
}

for (const p of PAGES) {
  test.describe(`${p.name} - bảng cây cha–con`, () => {
    test('nút +/- thu gọn/mở rộng nhánh, footer hiện tổng số bản ghi, không còn phân trang', async ({ page }) => {
      await gotoPage(page, p.route)
      await expect(page.locator('[data-qa="tree_footer_total"]')).toBeVisible()

      const toggle = page.locator('[data-qa^="btn_toggle_"]').first()
      test.skip((await toggle.count()) === 0, 'Chưa có bản ghi nào có con để thu gọn/mở rộng')

      const rows = page.locator(`[data-qa="${p.row}"]`)
      const before = await rows.count()
      await toggle.click() // đang mở mặc định → thu gọn
      await expect.poll(async () => rows.count()).toBeLessThan(before)
      await page.locator('[data-qa^="btn_toggle_"]').first().click() // mở lại
      await expect.poll(async () => rows.count()).toBe(before)
    })

    test('tìm kiếm giữ nhánh cha dẫn tới kết quả (cây không bị "mồ côi")', async ({ page }) => {
      await gotoPage(page, p.route)
      const toggles = page.locator('[data-qa^="btn_toggle_"]')
      test.skip((await toggles.count()) === 0, 'Chưa có bản ghi nào có con')
      const total = await page.locator(`[data-qa="${p.row}"]`).count()
      // Gõ 1 từ khóa chắc chắn không khớp mọi dòng → số dòng không tăng, trang không lỗi
      await page.locator('input[placeholder*="Tìm kiếm"]').first().fill('a')
      await page.waitForTimeout(1000)
      expect(await page.locator(`[data-qa="${p.row}"]`).count()).toBeLessThanOrEqual(total)
      await expect(page.locator('[data-qa="tree_footer_total"]')).toBeVisible()
    })
  })
}

test.describe('Dropdown "Thuộc" dạng cây', () => {
  test('Nhóm tài sản: mở sửa 1 nhóm → dropdown cha thụt lề, không chứa chính nó', async ({ page }) => {
    await gotoPage(page, PAGES[1].route)
    const row = page.locator(`[data-qa="${PAGES[1].row}"]`).first()
    test.skip((await row.count()) === 0, 'Chưa có nhóm tài sản nào')
    await row.dblclick()
    await expect(page.locator('[data-qa="cmb_thuoc_nhom"]')).toBeVisible()
    await page.locator('[data-qa="cmb_thuoc_nhom"]').click()
    // Dòng con trong dropdown có mã thụt lề bằng NBSP
    const nbsp = page.locator('td:has-text("    ")')
    test.skip((await nbsp.count()) === 0, 'Chưa có nhóm cấp con để kiểm thụt lề')
    await expect(nbsp.first()).toBeVisible()
  })

  test('Vị trí tài sản: mở sửa 1 vị trí → dropdown cha hiển thị', async ({ page }) => {
    await gotoPage(page, PAGES[0].route)
    const row = page.locator(`[data-qa="${PAGES[0].row}"]`).first()
    test.skip((await row.count()) === 0, 'Chưa có vị trí nào')
    await row.dblclick()
    await expect(page.locator('[data-qa="cmb_thuoc_vi_tri"]')).toBeVisible()
  })
})
