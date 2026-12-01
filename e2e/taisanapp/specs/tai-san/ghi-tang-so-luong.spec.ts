import { test, expect } from '@playwright/test'
import {
  QTSD_ROUTE, createAsset, deleteAllByName, gotoDanhSachTaiSan, openAddDialog, pickCombo, rowAction, runCode, searchAsset, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: "Ghi tăng" số lượng cho tài sản đã có (ADR-TS019, modal nhỏ 1 tài sản, KHÔNG hàng loạt).
 * Route: /#/tai-san/tai-san/danh-sach-tai-san và /#/tai-san/tai-san/qua-trinh-su-dung.
 * Case: GT-01 tài sản theo mã bị từ chối đúng câu; GT-02 validate; GT-03 ghi tăng thành công (SL, tình trạng, dòng "Ghi tăng");
 * GT-04 số biên bản trùng; GT-05 ghi tăng kèm cấp phát; GT-06 menu hàng loạt không có "Ghi tăng".
 * Dữ liệu: tên E2E-<runId>-*, dọn qua UI cuối spec.
 */
const QTY = runCode('GT-SL')
const CODE = runCode('GT-MA')
const MSG = 'Chỉ tăng số lượng của tài sản quản lý theo số lượng. Vui lòng chọn lại.'
let soBienBan = ''

test.describe.configure({ mode: 'serial' })

async function openGhiTang(page: import('@playwright/test').Page, name: string): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, name)
  await rowAction(page, row, 'act_row_ghi_tang')
}

async function fillGhiTang(page: import('@playwright/test').Page, quantity: string, price?: string): Promise<void> {
  await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('inp_so_luong_tang').fill(quantity)
  if (price) await page.getByTestId('inp_don_gia').fill(price)
  await pickCombo(page, 'cmb_don_vi_quan_ly')
  await pickCombo(page, 'cmb_nguoi_quan_ly')
  await pickCombo(page, 'cmb_vi_tri_tai_san')
}

test.describe('Ghi tăng số lượng tài sản', () => {
  test('chuẩn bị: tạo 1 tài sản theo số lượng (SL 20) và 1 tài sản theo mã', async ({ page }) => {
    await createAsset(page, QTY, { method: 'quantity', quantity: 20 })
    await createAsset(page, CODE, { method: 'code' })
    await searchAsset(page, QTY)
  })

  test('GT-01: tài sản theo mã → báo đúng câu vi phạm, KHÔNG mở dialog', async ({ page }) => {
    await openGhiTang(page, CODE)
    await expect(toast(page).filter({ hasText: MSG })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toHaveCount(0)
  })

  test('GT-02: bỏ trống bắt buộc → báo lỗi inline + toast, KHÔNG gọi lưu', async ({ page }) => {
    await openGhiTang(page, QTY)
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toBeVisible({ timeout: 20_000 })
    // Số biên bản BE điền sẵn dạng GT-xxxxx (xem trước, không tăng bộ đếm)
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^GT-\d+$/, { timeout: 15_000 })
    await page.getByTestId('btn_luu_ghi_tang').click()
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toBeVisible()
    await expect(toast(page).filter({ hasText: /Số lượng tăng phải lớn hơn 0/ })).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('btn_huy_ghi_tang').click()
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toHaveCount(0)
  })

  test('GT-03: ghi tăng 5 → SL 25, có dòng "Ghi tăng" với đúng số biên bản', async ({ page }) => {
    await openGhiTang(page, QTY)
    await fillGhiTang(page, '5', '1000')
    await expect(page.getByTestId('val_thanh_tien')).toHaveValue(/5[.,]000/)
    soBienBan = await page.getByTestId('inp_so_bien_ban').inputValue()
    expect(soBienBan).toMatch(/^GT-\d+$/)
    await page.getByTestId('btn_luu_ghi_tang').click()
    await expect(toast(page).filter({ hasText: /Đã ghi tăng 5/ })).toBeVisible({ timeout: 25_000 })
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toHaveCount(0)

    const row = await searchAsset(page, QTY)
    await expect(row).toContainText('Chưa sử dụng (25)', { timeout: 20_000 })

    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(QTY)
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: QTY })
    // 1 dòng "Ghi tăng" lúc tạo tài sản + 1 dòng "Ghi tăng" của lần ghi tăng này (mang số biên bản GT-)
    await expect(rows.filter({ hasText: 'Ghi tăng' })).toHaveCount(2, { timeout: 20_000 })
    await expect(rows.filter({ hasText: soBienBan })).toHaveCount(1)
  })

  test('GT-04: số biên bản trùng → hộp lỗi, dialog giữ mở, SL không đổi', async ({ page }) => {
    await openGhiTang(page, QTY)
    await fillGhiTang(page, '1')
    await page.getByTestId('inp_so_bien_ban').fill(soBienBan)
    await page.getByTestId('btn_luu_ghi_tang').click()
    await expect(page.getByText(/đã tồn tại/).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByTestId('btn_huy_ghi_tang').click()
    const row = await searchAsset(page, QTY)
    await expect(row).toContainText('Chưa sử dụng (25)')
  })

  test('GT-05a: khối "Thông tin tài sản" nhãn ở trên, giá trị trong ô chỉ đọc bên dưới', async ({ page }) => {
    await openGhiTang(page, QTY)
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toBeVisible({ timeout: 20_000 })
    const maTs = page.getByTestId('val_Mã tài sản')
    await expect(maTs).toBeVisible()
    await expect(maTs).not.toHaveText('-')
    // Nhãn nằm TRÊN ô giá trị (cùng cột, nhãn có toạ độ y nhỏ hơn ô)
    const label = page.getByTestId('sec_thong_tin_tai_san_danh_dau_mat').getByText('Mã tài sản', { exact: true })
    const lb = await label.boundingBox()
    const vb = await maTs.boundingBox()
    expect(lb && vb && lb.y + lb.height <= vb.y + 1).toBeTruthy()
    await page.getByTestId('btn_huy_ghi_tang').click()
  })

  test('GT-05b: "Thông tin cấp phát" giống form Đã cấp phát: chưa tick thì khóa; tick có ngày hôm nay; Phòng ban có Đơn vị + Người đại diện', async ({ page }) => {
    await openGhiTang(page, QTY)
    await expect(page.getByTestId('dlg_ghi_tang_tai_san')).toBeVisible({ timeout: 20_000 })
    // Chưa tick: ô ngày + đối tượng + nhân viên khóa; KHÔNG có ô số biên bản cấp phát riêng
    await expect(page.getByTestId('dt_ngay_cap_phat')).toBeDisabled()
    await expect(page.getByTestId('r_doi_tuong_nhan_vien')).toBeDisabled()
    await expect(page.getByTestId('inp_so_bien_ban_cap_phat')).toHaveCount(0)
    await page.getByTestId('chk_da_cap_phat').check()
    await expect(page.getByTestId('r_doi_tuong_nhan_vien')).toBeEnabled()
    await expect(page.getByTestId('r_doi_tuong_nhan_vien')).toBeChecked()
    await expect(page.getByTestId('inp_vi_tri_cong_viec')).toBeVisible()
    await expect(page.getByTestId('inp_don_vi_cong_tac')).toBeVisible()
    // Nhánh Phòng ban: Phòng ban* + Đơn vị (chỉ đọc) + Người đại diện
    await page.getByTestId('r_doi_tuong_phong_ban').check()
    await expect(page.getByTestId('cmb_phong_ban_cap_phat')).toBeVisible()
    await expect(page.getByTestId('inp_don_vi')).toBeVisible()
    await expect(page.getByTestId('cmb_nguoi_dai_dien')).toBeVisible()
    // Chọn phòng ban → ô "Đơn vị" (chỉ đọc) tự điền tên phòng ban; Người đại diện chọn được
    await pickCombo(page, 'cmb_phong_ban_cap_phat')
    await expect(page.getByTestId('inp_don_vi')).not.toHaveValue('', { timeout: 10_000 })
    await pickCombo(page, 'cmb_nguoi_dai_dien')
    // Đổi lại Nhân viên: dữ liệu nhánh Phòng ban bị xóa, không rò sang nhánh kia
    await page.getByTestId('r_doi_tuong_nhan_vien').check()
    await expect(page.getByTestId('inp_vi_tri_cong_viec')).toHaveValue('')
    await page.getByTestId('r_doi_tuong_phong_ban').check()
    await expect(page.getByTestId('inp_don_vi')).toHaveValue('')
    await page.getByTestId('btn_huy_ghi_tang').click()
  })

  test('GT-05: ghi tăng kèm "Đã cấp phát" → số biên bản Ghi tăng = số biên bản Cấp phát, phần tăng Đang sử dụng', async ({ page }) => {
    await openGhiTang(page, QTY)
    await fillGhiTang(page, '3')
    const soChung = await page.getByTestId('inp_so_bien_ban').inputValue()
    expect(soChung).toMatch(/^GT-\d+$/)
    await page.getByTestId('chk_da_cap_phat').check()
    await page.getByTestId('r_doi_tuong_nhan_vien').check()
    await pickCombo(page, 'cmb_nhan_vien_cap_phat')
    // Chọn nhân viên tự điền Đơn vị công tác (chỉ đọc) nếu danh mục có dữ liệu
    await page.getByTestId('btn_luu_ghi_tang').click()
    await expect(toast(page).filter({ hasText: /Đã ghi tăng 3/ })).toBeVisible({ timeout: 25_000 })

    const row = await searchAsset(page, QTY)
    await expect(row).toContainText('Chưa sử dụng (25)', { timeout: 20_000 })
    await expect(row).toContainText('Đang sử dụng (3)')

    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(QTY)
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: QTY })
    // Ảnh #4: dòng "Ghi tăng" và dòng "Cấp phát" CÙNG số biên bản
    await expect(rows.filter({ hasText: 'Cấp phát' }).filter({ hasText: soChung })).toHaveCount(1, { timeout: 20_000 })
    await expect(rows.filter({ hasText: 'Ghi tăng' }).filter({ hasText: soChung })).toHaveCount(1)
  })

  test('GT-06: thanh thao tác hàng loạt KHÔNG có "Ghi tăng"', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, QTY)
    await row.getByRole('checkbox').first().click()
    await expect(page.getByTestId('bulk_toolbar')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('btn_menu_khac').click()
    // Menu đã mở (có mục khác như "Hủy tài sản") nhưng KHÔNG có "Ghi tăng": ghi tăng chỉ từng mã, không hàng loạt (ADR-TS019)
    await expect(page.getByTestId('act_huy_tai_san')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('act_ghi_tang')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.getByTestId('btn_bo_chon').click()
  })

  test('GT-07: dropdown tiền tệ dạng bảng 2 cột, chỉ 13 loại (không phải toàn bộ tiền tệ thế giới) - dùng chung form Thêm tài sản', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await page.getByTestId('sel_currency').click()
    const table = page.locator('table').filter({ has: page.getByText('Mã loại tiền tệ') }).last()
    await expect(table.getByText('Tên loại tiền tệ')).toBeVisible({ timeout: 10_000 })
    await expect(table.locator('tbody tr')).toHaveCount(13)
    await table.locator('tbody tr').filter({ hasText: 'Đô la Mỹ' }).click()
    // Combobox hiển thị mã đã chọn dạng chữ (không phải ô input)
    await expect(page.getByTestId('sel_currency')).toContainText('USD')
    await page.getByTestId('btn_huy').click()
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(240_000) // dọn 2 tài sản (1 có phiếu cấp phát + nhiều dòng sổ) qua UI có thể quá 90s mặc định
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await deleteAllByName(page, QTY).catch(() => undefined)
    await deleteAllByName(page, CODE).catch(() => undefined)
    await ctx.close()
  })
})
