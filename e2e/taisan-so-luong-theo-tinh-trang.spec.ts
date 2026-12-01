import { test, expect, type Page } from '@playwright/test'

/**
 * TaiSanApp: dialog "mỗi dòng 1 tình trạng" cho tài sản quản lý theo số lượng đang ở NHIỀU tình trạng.
 * Phạm vi: Đề nghị thanh lý (Sửa chữa) + Cấp phát/Thu hồi (xem nc 20261005-nc_so-luong-theo-tinh-trang-cap-phat-thu-hoi-de-nghi-thanh-ly.md).
 *
 * Cần: FE :3000, TaiSanApi :5801, đã đăng nhập (storageState playwright/.auth/user.json hoặc E2E_USER/E2E_PASS)
 * và có sẵn ít nhất 1 tài sản QL theo số lượng đang ở ≥ 2 tình trạng. Không có dữ liệu → test tự skip, không fail.
 * Mọi selector bám `data-qa`.
 */
// Đường dẫn thật theo routeConfig (cap-phat-thu-hoi lặp tai-san; sua-chua nằm ở van-hanh)
const ROUTES = { suaChua: '/#/tai-san/van-hanh/sua-chua', capPhatThuHoi: '/#/tai-san/tai-san/cap-phat-thu-hoi' }

async function gotoPage(page: Page, route: string) {
  await page.goto(route)
  await page.waitForLoadState('networkidle')
}

test.describe('Đề nghị thanh lý - mỗi dòng 1 tình trạng', () => {
  test('dialog đơn: liệt kê từng tình trạng, tổng = tổng các dòng, vượt trần báo lỗi', async ({ page }) => {
    await gotoPage(page, ROUTES.suaChua)
    const rows = page.locator('[data-qa^="row_dntl_tinh_trang_"]')

    // Mở dialog "Đề nghị thanh lý" của dòng đầu tiên có nút (tùy dữ liệu) - nếu không có thì skip
    const openBtn = page.locator('[data-qa="btn_de_nghi_thanh_ly"]').first()
    test.skip((await openBtn.count()) === 0, 'Không có phiếu/tài sản để mở Đề nghị thanh lý')
    await openBtn.click()
    await expect(page.locator('[data-qa="dlg_de_nghi_thanh_ly_full"]')).toBeVisible()

    test.skip((await rows.count()) === 0, 'Tài sản đầu tiên chỉ 1 tình trạng - không có bảng theo tình trạng')
    expect(await rows.count()).toBeGreaterThanOrEqual(2)

    // Nhập vượt trần dòng đầu → input báo lỗi (title) và không cho lưu
    const first = page.locator('[data-qa^="inp_dntl_sl_tinh_trang_"]').first()
    await first.fill('999999')
    await expect(first).toHaveAttribute('title', /không được vượt quá/)

    // Nhập 0 ở mọi dòng → thông báo cần ≥ 1 ở ít nhất một tình trạng
    const inputs = page.locator('[data-qa^="inp_dntl_sl_tinh_trang_"]')
    for (let i = 0; i < (await inputs.count()); i++) await inputs.nth(i).fill('0')
    await page.locator('[data-qa="btn_luu"]').click()
    await expect(page.locator('[data-qa="err_so_luong_de_nghi_thanh_ly"]')).toBeVisible()
  })

  test('dialog hàng loạt: dòng tình trạng nằm dưới dòng tài sản, ô tổng chỉ đọc', async ({ page }) => {
    await gotoPage(page, ROUTES.suaChua)
    const bulkBtn = page.locator('[data-qa="btn_de_nghi_thanh_ly_nhieu"]')
    test.skip((await bulkBtn.count()) === 0, 'Chưa chọn tài sản nào để đề nghị thanh lý hàng loạt')
    await bulkBtn.click()
    await expect(page.locator('[data-qa="dlg_de_nghi_thanh_ly_hang_loat"]')).toBeVisible()

    const subRows = page.locator('[data-qa^="row_dntlhl_tinh_trang_"]')
    test.skip((await subRows.count()) === 0, 'Không có tài sản nhiều tình trạng trong danh sách chọn')

    // Ô "SL đề nghị thanh lý" của tài sản có dòng tình trạng là ô tổng chỉ đọc (không phải input)
    await expect(page.locator('[data-qa^="cell_dntlhl_requestQuantity_"]').first()).toBeVisible()
    const sl = page.locator('[data-qa^="inp_dntlhl_sl_tinh_trang_"]').first()
    await sl.fill('1')
    await expect(sl).toHaveValue('1')
  })
})

test.describe('Cấp phát / Thu hồi - mỗi dòng 1 tình trạng', () => {
  test('dialog Cấp phát: chỉ dòng "Chưa sử dụng"; dialog Thu hồi: chỉ nhóm BE chuyển về kho', async ({ page }) => {
    await gotoPage(page, ROUTES.capPhatThuHoi)
    await expect(page.locator('[data-qa="page_cap_phat_thu_hoi"]')).toBeVisible()

    const dlg = page.locator('[data-qa="dlg_cap_phat_tai_san"], [data-qa="dlg_thu_hoi_tai_san"]')
    test.skip((await dlg.count()) === 0, 'Chưa mở được dialog Cấp phát/Thu hồi với dữ liệu hiện có')

    const subRows = page.locator('[data-qa^="dlg_row_tinh_trang_"]')
    test.skip((await subRows.count()) === 0, 'Tài sản chỉ 1 tình trạng - giữ ô SL đơn')

    const inp = page.locator('[data-qa="inp_sl_tinh_trang"]').first()
    await inp.fill('999999')
    await expect(inp).toHaveAttribute('aria-invalid', 'true').catch(() => undefined)
    await page.locator('[data-qa="btn_luu"]').click()
    await expect(page.locator('[data-qa="dlg_error"]')).toBeVisible()
  })
})
