import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  createAsset, deleteAllByName, gotoDanhSachTaiSan, rowAction, runCode, searchAsset, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: dialog full màn "In tem" (nc-in-tem-tai-san-full-man-2026-10-24).
 * Mở từ bulk "In tem" (tick checkbox) và "In tem" trong menu "..." của dòng.
 * Case: IT-01 chuẩn bị; IT-02 mở từ bulk (số bản in mặc định = tổng số lượng, Tổng cộng); IT-03 sửa/validate số lượng + xóa dòng;
 * IT-04 Chọn nhanh (không trùng dòng); IT-05 đổi khổ giấy (kích thước tem, mẫu tự đổi, lề mặc định); IT-06 danh sách mẫu;
 * IT-07 Lưu thiết lập → mở lại vẫn giữ (BE thật); IT-08 vượt giới hạn tem/lần in; IT-09 xem trước đúng số trang;
 * IT-10 mở từ menu "..." của dòng; IT-11 dọn dữ liệu.
 * Dữ liệu: tên E2E-<runId>-TEM-*, dọn qua UI cuối spec. Thiết lập in tem lưu theo người dùng nên cuối spec đặt lại về mặc định.
 */
const PREFIX = runCode('TEM')
const QTY = `${PREFIX}-SL`
const CODE = `${PREFIX}-MA`

test.describe.configure({ mode: 'serial' })

const dlg = (page: Page): Locator => page.getByTestId('dlg_in_tem')
const rowsOf = (page: Page): Locator => dlg(page).getByTestId('row_in_tem_asset')
const total = (page: Page): Locator => dlg(page).getByTestId('txt_in_tem_tong_cong')

/** Tick các dòng khớp tên rồi mở "In tem" ở thanh hàng loạt */
async function openFromBulk(page: Page): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('i_tim_kiem').fill(PREFIX)
  const rows = page.getByTestId('row_tai_san').filter({ hasText: PREFIX })
  await expect(rows).toHaveCount(2, { timeout: 20_000 })
  await rows.nth(0).getByTestId('chk_row').check()
  await rows.nth(1).getByTestId('chk_row').check()
  await page.getByTestId('btn_in_tem').click()
  await expect(dlg(page)).toBeVisible({ timeout: 20_000 })
  await expect(rowsOf(page)).toHaveCount(2)
}

async function rowByName(page: Page, name: string): Promise<Locator> {
  const row = rowsOf(page).filter({ hasText: name })
  await expect(row).toHaveCount(1)
  return row
}

/** Rê chuột vào dòng để ô "Số lượng bản in" thành ô nhập, rồi điền */
async function setCopies(page: Page, name: string, value: string): Promise<void> {
  const row = await rowByName(page, name)
  await row.hover()
  const input = row.getByTestId('inp_in_tem_so_luong')
  await expect(input).toBeVisible()
  await input.fill(value)
  await input.blur() // validate onBlur: lỗi hiện sau khi rời ô
}

/** Bấm "Đồng ý" khi dữ liệu sai: toast tổng hợp, dialog xem trước KHÔNG mở */
async function expectConfirmBlocked(page: Page, text: RegExp | string): Promise<void> {
  await page.getByTestId('btn_in_tem_dong_y').click()
  await expect(toast(page).filter({ hasText: text })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('dlg_in_tem_xem_truoc')).toHaveCount(0)
}

async function closeDialog(page: Page): Promise<void> {
  await page.getByTestId('btn_in_tem_huy').click()
  await expect(dlg(page)).toHaveCount(0)
}

async function pickPaper(page: Page, label: RegExp | string): Promise<void> {
  // Radix Select đôi khi chưa mở listbox kịp sau lần chọn trước → mở lại và thử lại cho đến khi chọn được
  await expect(async () => {
    await page.getByTestId('sel_in_tem_kho_giay').click()
    await page.getByRole('option', { name: label }).click({ timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
}

test.describe('In tem tài sản full màn', () => {
  test('IT-01 chuẩn bị: 1 tài sản theo số lượng (SL 3) và 1 tài sản theo mã', async ({ page }) => {
    await createAsset(page, QTY, { method: 'quantity', quantity: 3 })
    await createAsset(page, CODE, { method: 'code' })
    await searchAsset(page, QTY)
  })

  test('IT-02 bulk "In tem": mở dialog nhiều dòng, số bản in mặc định = tổng số lượng, Tổng cộng đúng', async ({ page }) => {
    await openFromBulk(page)
    await expect((await rowByName(page, QTY)).getByTestId('txt_in_tem_so_luong')).toHaveText('3')
    await expect((await rowByName(page, CODE)).getByTestId('txt_in_tem_so_luong')).toHaveText('1')
    await expect(total(page)).toHaveText('4')
    // mặc định theo ảnh MISA: khổ A4 24 tem, kích thước tem 70x35mm, "Xem trước" bật khi có dòng
    await expect(page.getByTestId('txt_in_tem_kich_thuoc_tem')).toContainText('70x35mm')
    await expect(page.getByTestId('btn_in_tem_xem_truoc')).toBeEnabled()
    await closeDialog(page)
  })

  test('IT-03 sửa số lượng: lỗi hiện sau blur, "Đồng ý" báo lỗi tổng hợp và không mở xem trước, sửa hợp lệ cập nhật Tổng cộng, xóa dòng', async ({ page }) => {
    await openFromBulk(page)
    await setCopies(page, QTY, '')
    await expect(dlg(page).getByTestId('err_in_tem_so_luong')).toHaveText('Số lượng bản in là bắt buộc')
    await expectConfirmBlocked(page, /Số lượng bản in là bắt buộc/)

    await setCopies(page, QTY, '1000')
    await expect(dlg(page).getByTestId('err_in_tem_so_luong')).toHaveText('Số lượng bản in phải từ 1 đến 999')
    await expectConfirmBlocked(page, /phải từ 1 đến 999/)

    await setCopies(page, QTY, '5')
    await expect(dlg(page).getByTestId('err_in_tem_so_luong')).toHaveCount(0)
    await expect(total(page)).toHaveText('6')
    await expect(page.getByTestId('btn_in_tem_dong_y')).toBeEnabled()

    const code = await rowByName(page, CODE)
    await code.hover()
    await code.getByTestId('btn_in_tem_xoa_dong').click()
    await expect(rowsOf(page)).toHaveCount(1)
    await expect(total(page)).toHaveText('5')
    await closeDialog(page)
  })

  test('IT-04 "Chọn nhanh" thêm tài sản; tài sản đã có không bị trùng dòng', async ({ page }) => {
    await openFromBulk(page)
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    const picker = page.getByTestId('dlg_picker_in_tem')
    await expect(picker).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(CODE)
    const item = picker.getByTestId('row_picker_item').filter({ hasText: CODE })
    await expect(item).toHaveCount(1, { timeout: 20_000 })
    // đã có sẵn ở bảng cha → dòng khóa (opacity-60, icon ✓, không có checkbox) nên không thêm lần 2
    await expect(item).toHaveClass(/opacity-60/)
    await expect(item.getByTestId('chk_picker_row')).toHaveCount(0)
    await picker.getByTestId('btn_huy').click()
    await expect(rowsOf(page)).toHaveCount(2)

    // xóa CODE khỏi bảng rồi thêm lại bằng Chọn nhanh
    const code = await rowByName(page, CODE)
    await code.hover()
    await code.getByTestId('btn_in_tem_xoa_dong').click()
    await expect(rowsOf(page)).toHaveCount(1)
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    await picker.getByTestId('i_tim_kiem').fill(CODE)
    const again = picker.getByTestId('row_picker_item').filter({ hasText: CODE })
    await expect(again).toHaveCount(1, { timeout: 20_000 })
    await again.getByTestId('chk_picker_row').check()
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(rowsOf(page)).toHaveCount(2)
    await expect(total(page)).toHaveText('4')
    await closeDialog(page)
  })

  test('IT-05 đổi khổ giấy: kích thước tem, mẫu tự đổi khi tem hẹp, lề mặc định theo khổ, Lấy lại mặc định', async ({ page }) => {
    await openFromBulk(page)
    await pickPaper(page, /Cuộn Tze251 24mm/)
    await expect(page.getByTestId('txt_in_tem_kich_thuoc_tem')).toContainText('22x50mm')
    // tem hẹp chỉ dùng Mẫu tem 1 → mẫu đang chọn (Mẫu tem 2) tự chuyển
    await expect(toast(page).filter({ hasText: 'Mẫu tem được đổi' })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('sel_in_tem_mau_tem')).toContainText('Mẫu tem 1')

    await pickPaper(page, /Khổ A4 - 65 tem/)
    await expect(page.getByTestId('txt_in_tem_kich_thuoc_tem')).toContainText('38x21mm')

    // sửa lề rồi "Lấy lại mặc định" về lề của khổ đang chọn
    await page.getByTestId('grp_in_tem_tuy_chinh').click()
    const top = page.getByTestId('inp_in_tem_le_tren')
    const before = await top.inputValue()
    await top.fill('20')
    await expect(top).toHaveValue('20')
    await page.getByTestId('btn_in_tem_mac_dinh_giay_in').click()
    await expect(top).toHaveValue(before)
    await closeDialog(page)
  })

  test('IT-06 "Danh sách mẫu": hiện đủ mẫu hợp lệ, chọn rồi Đồng ý mới áp dụng, Hủy thì không', async ({ page }) => {
    await openFromBulk(page)
    await page.getByTestId('btn_in_tem_danh_sach_mau').click()
    const list = page.getByTestId('dlg_in_tem_danh_sach_mau')
    await expect(list).toBeVisible()
    await expect(list.getByRole('button', { name: /Mẫu tem \d/ })).toHaveCount(4)
    await list.getByTestId('opt_mau_tem_MAU_TEM_4').click()
    await list.getByTestId('btn_mau_tem_huy').click()
    await expect(page.getByTestId('sel_in_tem_mau_tem')).toContainText('Mẫu tem 2')

    await page.getByTestId('btn_in_tem_danh_sach_mau').click()
    await list.getByTestId('opt_mau_tem_MAU_TEM_4').click()
    await list.getByTestId('btn_mau_tem_dong_y').click()
    await expect(list).toHaveCount(0)
    await expect(page.getByTestId('sel_in_tem_mau_tem')).toContainText('Mẫu tem 4')
    await closeDialog(page)
  })

  test('IT-07 Lưu thiết lập (BE thật): mở lại dialog giữ đúng khổ giấy, mẫu, lề, cỡ chữ', async ({ page }) => {
    await openFromBulk(page)
    await pickPaper(page, /Khổ A4 - 32 tem/)
    await page.getByTestId('sel_in_tem_mau_tem').click()
    await page.getByRole('option', { name: 'Mẫu tem 3' }).click()
    await page.getByTestId('grp_in_tem_tuy_chinh').click()
    await page.getByTestId('inp_in_tem_le_tren').fill('15')
    await page.getByTestId('grp_in_tem_hien_thi').click()
    await page.getByTestId('sel_in_tem_co_assetName').click()
    await page.getByRole('option', { name: '12', exact: true }).click()
    await page.getByTestId('btn_in_tem_luu_thiet_lap').click()
    await expect(toast(page).filter({ hasText: 'Đã lưu thiết lập in tem' })).toBeVisible({ timeout: 15_000 })
    await closeDialog(page)

    await openFromBulk(page)
    await expect(page.getByTestId('sel_in_tem_kho_giay')).toContainText('Khổ A4 - 32 tem', { timeout: 15_000 })
    await expect(page.getByTestId('txt_in_tem_kich_thuoc_tem')).toContainText('48x34mm')
    await expect(page.getByTestId('sel_in_tem_mau_tem')).toContainText('Mẫu tem 3')
    await page.getByTestId('grp_in_tem_tuy_chinh').click()
    await expect(page.getByTestId('inp_in_tem_le_tren')).toHaveValue('15')
    await page.getByTestId('grp_in_tem_hien_thi').click()
    await expect(page.getByTestId('sel_in_tem_co_assetName')).toContainText('12')
    await closeDialog(page)
  })

  test('IT-08 vượt giới hạn tem/lần in của khổ: banner đỏ + "Đồng ý" báo lỗi, không mở xem trước', async ({ page }) => {
    await openFromBulk(page)
    // 3 dòng x 999 không có sẵn → dùng 2 dòng: 999 + 999 = 1998 chưa vượt khổ tờ (2.400) nhưng vượt khổ cuộn (1.000)
    await setCopies(page, QTY, '999')
    await setCopies(page, CODE, '999')
    await pickPaper(page, /Cuộn Tze251 24mm/)
    await expect(page.getByTestId('msg_in_tem_vuot_gioi_han')).toContainText('vượt giới hạn 1.000 tem/lần in')
    await expectConfirmBlocked(page, /vượt giới hạn 1.000 tem/)
    await pickPaper(page, /Khổ A4 - 24 tem/)
    await expect(page.getByTestId('msg_in_tem_vuot_gioi_han')).toHaveCount(0)
    await expect(page.getByTestId('btn_in_tem_dong_y')).toBeEnabled()
    await closeDialog(page)
  })

  test('IT-09 xem trước: 27 tem khổ A4 24 tem → 2 trang, trang 1 đủ 24 tem; nút In có sẵn', async ({ page }) => {
    await openFromBulk(page)
    await pickPaper(page, /Khổ A4 - 24 tem/)
    await setCopies(page, QTY, '3')
    await setCopies(page, CODE, '24')
    await expect(total(page)).toHaveText('27')
    await page.getByTestId('btn_in_tem_dong_y').click()
    const preview = page.getByTestId('dlg_in_tem_xem_truoc')
    await expect(preview).toBeVisible()
    await expect(preview.getByTestId('txt_in_tem_tong_trang')).toContainText('27 tem - 2 trang')
    await expect(preview.getByTestId('btn_in_tem_in')).toBeEnabled()
    await expect(preview.getByTestId('in_tem_sheet').first().getByTestId('in_tem_label')).toHaveCount(24)
    await preview.getByTestId('btn_dong_dialog').click()
    await expect(preview).toHaveCount(0)
    await closeDialog(page)
  })

  test('IT-10 menu "..." của dòng: "In tem" mở dialog đúng 1 dòng, số bản in = tổng số lượng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, QTY)
    await rowAction(page, row, 'act_row_in_tem')
    await expect(dlg(page)).toBeVisible({ timeout: 20_000 })
    await expect(rowsOf(page)).toHaveCount(1)
    await expect(rowsOf(page).first()).toContainText(QTY)
    await expect(total(page)).toHaveText('3')
    await closeDialog(page)
  })

  test('IT-11 dọn dữ liệu: đặt lại thiết lập mặc định và xóa tài sản E2E', async ({ page }) => {
    await openFromBulk(page)
    await pickPaper(page, /Khổ A4 - 24 tem/)
    await page.getByTestId('sel_in_tem_mau_tem').click()
    await page.getByRole('option', { name: 'Mẫu tem 2' }).click()
    await page.getByTestId('grp_in_tem_tuy_chinh').click()
    await page.getByTestId('btn_in_tem_mac_dinh_giay_in').click()
    await page.getByTestId('grp_in_tem_hien_thi').click()
    await page.getByTestId('btn_in_tem_mac_dinh_hien_thi').click()
    await page.getByTestId('btn_in_tem_luu_thiet_lap').click()
    await expect(toast(page).filter({ hasText: 'Đã lưu thiết lập in tem' })).toBeVisible({ timeout: 15_000 })
    await closeDialog(page)
    await deleteAllByName(page, PREFIX)
  })
})
