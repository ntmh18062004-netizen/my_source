import { test, expect, type Page } from '@playwright/test'
import { AUTH_STATE } from '../../helpers/taisan'
import {
  findInPickerRetry, dmaCode, deleteAssetsByName, LOAI_ROUTE, clickRowAction, createAssetOfType, deleteNhomByCode, deleteRowViaUi, exportExcelRows, gotoList, makeImportXlsx, note,
  openImportWizard, pickComboByKeyword, rowByCode, rowOf, searchServer, setPageSize, toastLoc, toggleColumnInSettings, watchGuards,
} from '../../helpers/danh-muc'

/**
 * E2E: Danh mục > Loại tài sản (/#/tai-san/danh-muc/loai-tai-san) - mã case LTS-xx.
 * Skill đặc tả: man-hinh-loai-tai-san. data-qa đặc thù: btn_them_moi (+ _split), inp_ten_loai_ts, inp_ma_loai_ts, cmb_nhom_tai_san
 * (nút "…" có title "Xem đầy đủ / Tạo mới"), radio_quan_ly_theo_ma/_so_luong, radio_bao_hanh (chỉ hiện khi theo số lượng),
 * ta_mo_ta_loai_ts, row_loai_tai_san, link_ma_<id>, btn_sua_/btn_nhan_ban_/btn_xoa_<id> (hover mới lộ), sel_status, chk_row/chk_all.
 * Bẫy: ô tìm kiếm lọc phía server (debounce 800 ms: chờ response GET chứa từ khóa); lọc cột + Bộ lọc + phân trang là 3 cơ chế khác nhau;
 * lỗi nghiệp vụ (trùng mã) hiện bằng TOAST, lỗi hệ thống mới hiện dialog "Lỗi từ máy chủ"; Xuất Excel xuất theo CỘT ĐANG HIỂN THỊ của trang hiện tại.
 * Dữ liệu: tiền tố E2E-<runId>-..., tự tạo qua UI và dọn cuối spec (xóa tài sản -> loại -> nhóm).
 */
const GRP_CODE = dmaCode('NHOM-01')
const GRP_NAME = `Nhom E2E ${GRP_CODE}`
const A_CODE = dmaCode('LOAI-01')
const A_NAME = `Loai E2E ${A_CODE}`
const A_NOTES = 'Mo ta test E2E'
const B_CODE = dmaCode('LOAI-02')
const B_NAME = `Loai E2E ${B_CODE}`
const C_CODE = dmaCode('LOAI-03') // nhân bản từ A
const D_CODE = dmaCode('LOAI-04') // nhập Excel
const X1_CODE = dmaCode('LOAI-X1') // chọn nhiều + xóa hàng loạt
const X2_CODE = dmaCode('LOAI-X2')
const ASSET_1 = dmaCode('TS-LOAI-1')
const ASSET_2 = dmaCode('TS-LOAI-2')
const RUN_KEY = A_CODE.split('-')[1] // runId: lọc mọi loại của lần chạy

interface TypeInput { code: string; name: string; method?: 'code' | 'quantity'; warranty?: 'warranted' | 'none'; notes?: string }

/** Mở dialog Thêm, điền đủ field, chọn nhóm của lần chạy, Lưu và chờ dialog đóng */
async function createType(page: Page, t: TypeInput): Promise<void> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_loai_ts')).toBeVisible()
  await page.getByTestId('inp_ten_loai_ts').fill(t.name)
  await page.getByTestId('inp_ma_loai_ts').fill(t.code)
  if (t.notes) await page.getByTestId('ta_mo_ta_loai_ts').fill(t.notes)
  await pickComboByKeyword(page, 'cmb_nhom_tai_san', GRP_CODE, GRP_NAME)
  if (t.method === 'quantity') {
    await page.getByTestId('radio_quan_ly_theo_so_luong').click()
    if (t.warranty === 'none') await page.getByTestId('radio_khong_bao_hanh').click()
  }
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 25_000 })
}

/** Tìm theo mã trên lưới (server) rồi trả về đúng 1 dòng */
async function findType(page: Page, code: string): Promise<ReturnType<typeof rowOf>> {
  const row = rowByCode(page, 'row_loai_tai_san', code)
  await searchServer(page, code, row, 1)
  return row
}

const dlgState = async (page: Page, qa: string): Promise<string | null> => page.getByTestId(qa).getAttribute('data-state')

test.describe('Loại tài sản', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000) // BE qua VPN, danh sách hàng nghìn loại: mỗi test cần dư thời gian
    await gotoList(page, LOAI_ROUTE, 'row_loai_tai_san')
  })

  test('LTS-02 Tạo nhanh Nhóm tài sản từ picker "…" rồi chọn vào ô Nhóm tài sản', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('cmb_nhom_tai_san').getByTitle('Xem đầy đủ / Tạo mới').click()
    const picker = page.getByTestId('dlg_picker_nhom_tai_san')
    await expect(picker).toBeVisible()
    await picker.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_nhom_ts').fill(GRP_NAME)
    await page.getByTestId('inp_ma_nhom_ts').fill(GRP_CODE)
    await page.getByTestId('btn_luu').last().click()
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 25_000 })
    // Picker vẫn mở: tìm lại nhóm vừa tạo và chọn bằng double-click
    const row = await findInPickerRetry(picker, GRP_CODE)
    await row.dblclick()
    await expect(picker).toBeHidden()
    await expect(page.getByTestId('cmb_nhom_tai_san')).toContainText(GRP_NAME)
    note(testInfo, `Picker đóng, ô Nhóm tài sản hiện "${GRP_NAME}"`)
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden()
  })

  test('LTS-01 Tạo mới hợp lệ (theo mã), mở lại so sánh từng field', async ({ page }, testInfo) => {
    await createType(page, { code: A_CODE, name: A_NAME, notes: A_NOTES })
    await expect(toastLoc(page).filter({ hasText: 'Thêm loại tài sản thành công' })).toBeVisible()
    const row = await findType(page, A_CODE)
    await expect(row).toContainText(A_NAME)
    await expect(row).toContainText(GRP_NAME)
    await expect(row).toContainText('Quản lý theo mã')
    await expect(row).toContainText('Hoạt động')
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ten_loai_ts')).toHaveValue(A_NAME)
    await expect(page.getByTestId('inp_ma_loai_ts')).toHaveValue(A_CODE)
    await expect(page.getByTestId('ta_mo_ta_loai_ts')).toHaveValue(A_NOTES)
    await expect(page.getByTestId('cmb_nhom_tai_san')).toContainText(GRP_NAME)
    expect(await dlgState(page, 'radio_quan_ly_theo_ma')).toBe('checked')
    await expect(page.getByRole('dialog').getByText('Sửa loại tài sản')).toBeVisible()
    note(testInfo, `Dòng ${A_CODE} hiện đủ Tên/Nhóm/Cách quản lý/Hoạt động; mở lại: Tên, Mã, Mô tả, Nhóm, radio theo mã đều đúng`)
    await page.getByTestId('btn_huy').click()
  })

  test('LTS-08 Tạo loại quản lý theo SỐ LƯỢNG (không bảo hành), mở lại thấy đúng radio', async ({ page }, testInfo) => {
    await createType(page, { code: B_CODE, name: B_NAME, method: 'quantity', warranty: 'none' })
    const row = await findType(page, B_CODE)
    await expect(row).toContainText('Quản lý theo số lượng')
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ma_loai_ts')).toHaveValue(B_CODE)
    expect(await dlgState(page, 'radio_quan_ly_theo_so_luong')).toBe('checked')
    await expect(page.getByTestId('radio_bao_hanh')).toBeVisible()
    expect(await dlgState(page, 'radio_khong_bao_hanh')).toBe('checked')
    note(testInfo, 'Mở lại: radio "Quản lý theo số lượng" + "Không có bảo hành" được chọn đúng như đã lưu')
    await page.getByTestId('btn_huy').click()
  })

  test('LTS-03 Sửa tên loại, các field khác giữ nguyên', async ({ page }, testInfo) => {
    const row = await findType(page, A_CODE)
    await row.locator('[data-qa^="link_ma_"]').click()
    const newName = `${A_NAME} sua`
    await page.getByTestId('inp_ten_loai_ts').fill(newName)
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 25_000 })
    await expect(toastLoc(page).filter({ hasText: 'Cập nhật loại tài sản thành công' })).toBeVisible()
    const row2 = await findType(page, A_CODE)
    await expect(row2).toContainText(newName)
    await row2.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ten_loai_ts')).toHaveValue(newName)
    await expect(page.getByTestId('ta_mo_ta_loai_ts')).toHaveValue(A_NOTES)
    await expect(page.getByTestId('cmb_nhom_tai_san')).toContainText(GRP_NAME)
    note(testInfo, 'Toast "Cập nhật loại tài sản thành công"; lưới và dialog hiện tên mới, Mô tả + Nhóm giữ nguyên')
    await page.getByTestId('btn_huy').click()
  })

  test('LTS-N03 Mã loại tài sản khi Sửa phải bị khóa (skill man-hinh-loai-tai-san mục 3)', async ({ page }, testInfo) => {
    const row = await findType(page, A_CODE)
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ma_loai_ts')).toHaveValue(A_CODE)
    const disabled = await page.getByTestId('inp_ma_loai_ts').isDisabled()
    note(testInfo, disabled ? 'Ô Mã bị khóa ở chế độ Sửa' : 'Ô Mã KHÔNG bị khóa ở chế độ Sửa (sửa tay được)')
    await page.getByTestId('btn_huy').click()
    expect(disabled, 'Skill đặc tả: Mã "Disabled khi ở mode sửa"').toBe(true)
  })

  test('LTS-N02 Nhân bản: chép sẵn field TRỪ mã; thiếu mã bị chặn; nhập mã mới tạo được, bản gốc còn nguyên', async ({ page }, testInfo) => {
    const row = await findType(page, A_CODE)
    await clickRowAction(row, 'btn_nhan_ban_')
    await expect(page.getByRole('dialog').getByText('Thêm mới loại tài sản')).toBeVisible()
    await expect(page.getByTestId('inp_ma_loai_ts')).toHaveValue('')
    await expect(page.getByTestId('inp_ten_loai_ts')).toHaveValue(`${A_NAME} sua`)
    await expect(page.getByTestId('ta_mo_ta_loai_ts')).toHaveValue(A_NOTES)
    await expect(page.getByTestId('cmb_nhom_tai_san')).toContainText(GRP_NAME)
    await page.getByTestId('btn_luu').click()
    await expect(toastLoc(page).filter({ hasText: 'Mã loại tài sản là bắt buộc' })).toBeVisible()
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeVisible()
    await page.getByTestId('inp_ma_loai_ts').fill(C_CODE)
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 25_000 })
    await findType(page, C_CODE)
    await expect(rowByCode(page, 'row_loai_tai_san', A_CODE)).toHaveCount(0) // lưới đang lọc theo C_CODE
    await findType(page, A_CODE)
    note(testInfo, 'Dialog Thêm mới: Mã trống, Tên/Mô tả/Nhóm chép từ bản gốc; lưu thiếu mã báo "Mã loại tài sản là bắt buộc"; mã mới tạo được, bản gốc còn')
    // Dọn ngay bản nhân bản (tên chép từ A nên chứa mã A, làm nhiễu các case tìm kiếm sau)
    const rowC = await findType(page, C_CODE)
    await deleteRowViaUi(page, rowC)
    await expect(rowByCode(page, 'row_loai_tai_san', C_CODE)).toHaveCount(0, { timeout: 20_000 })
  })

  test('LTS-05 Bỏ trống mọi trường bắt buộc: toast liệt kê đủ 3 lỗi, dialog giữ mở, không gọi API tạo', async ({ page }, testInfo) => {
    let posts = 0
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/asset-types')) posts++ })
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Thông tin nhập liệu đang có lỗi' })
    await expect(t).toBeVisible()
    for (const msg of ['Tên loại tài sản là bắt buộc', 'Mã loại tài sản là bắt buộc', 'Nhóm tài sản là bắt buộc']) await expect(t).toContainText(msg)
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeVisible()
    expect(posts).toBe(0)
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await page.getByTestId('btn_huy').click()
  })

  test('LTS-06 Trùng mã loại: toast "đã tồn tại", dialog giữ mở, không có bản ghi thứ 2', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_loai_ts').fill(`Loai trung ${A_CODE}`)
    await page.getByTestId('inp_ma_loai_ts').fill(A_CODE)
    await pickComboByKeyword(page, 'cmb_nhom_tai_san', GRP_CODE, GRP_NAME)
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: /đã tồn tại/ })
    await expect(t).toBeVisible({ timeout: 20_000 })
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await findType(page, A_CODE) // vẫn đúng 1 dòng
  })

  test('LTS-07 Hủy giữa chừng không tạo rác', async ({ page }, testInfo) => {
    const code = dmaCode('LOAI-HUY')
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_loai_ts').fill(`Loai huy ${code}`)
    await page.getByTestId('inp_ma_loai_ts').fill(code)
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden()
    await searchServer(page, code, rowByCode(page, 'row_loai_tai_san', code), 0)
    await expect(page.getByTestId('state_empty')).toBeVisible()
    note(testInfo, 'Không có dòng nào theo mã; lưới hiện "Không có dữ liệu"')
  })

  test('LTS-09 Mặc định "Quản lý theo mã", ô Bảo hành chỉ hiện khi chọn theo số lượng', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    expect(await dlgState(page, 'radio_quan_ly_theo_ma')).toBe('checked')
    await expect(page.getByTestId('radio_bao_hanh')).toHaveCount(0)
    await page.getByTestId('radio_quan_ly_theo_so_luong').click()
    await expect(page.getByTestId('radio_bao_hanh')).toBeVisible()
    expect(await dlgState(page, 'radio_duoc_bao_hanh')).toBe('checked')
    await page.getByTestId('radio_quan_ly_theo_ma').click()
    await expect(page.getByTestId('radio_bao_hanh')).toHaveCount(0)
    note(testInfo, 'Mặc định theo mã, Bảo hành ẩn; chọn theo số lượng thì Bảo hành hiện (mặc định "Được bảo hành"); quay lại theo mã thì ẩn')
    await page.getByTestId('btn_huy').click()
  })

  test('LTS-10 Độ dài tối đa: Mã 50, Tên 200 ký tự', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_loai_ts').fill('M'.repeat(51))
    await page.getByTestId('inp_ten_loai_ts').fill('T'.repeat(201))
    const code = await page.getByTestId('inp_ma_loai_ts').inputValue()
    const name = await page.getByTestId('inp_ten_loai_ts').inputValue()
    note(testInfo, `Nhập 51 ký tự Mã -> còn ${code.length}; nhập 201 ký tự Tên -> còn ${name.length}`)
    expect(code).toHaveLength(50)
    expect(name).toHaveLength(200)
    await page.getByTestId('btn_huy').click()
  })

  test('LTS-11 Tìm kiếm theo mã, một phần tên, từ khóa lạ', async ({ page }, testInfo) => {
    await findType(page, A_CODE)
    await searchServer(page, 'Loai E2E E2E-' + RUN_KEY)
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: RUN_KEY }).first()).toBeVisible({ timeout: 20_000 })
    await searchServer(page, `khong-co-loai-nay-${RUN_KEY}`, page.getByTestId('row_loai_tai_san'), 0)
    await expect(page.getByTestId('state_empty')).toHaveText('Không có dữ liệu', { timeout: 20_000 })
    note(testInfo, 'Theo mã: 1 dòng; theo một phần tên: ra các loại của lần chạy; từ khóa lạ: "Không có dữ liệu"')
  })

  test('LTS-12 Lọc theo cột (icon lọc trên tiêu đề) và Bỏ lọc', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, rowByCode(page, 'row_loai_tai_san', B_CODE), 1) // gồm A, B
    const head = page.getByTestId('th_typeCode')
    await head.hover()
    await head.getByTestId('btn-column-filter-Mã').click()
    await page.getByPlaceholder('Nhập giá trị lọc').fill(B_CODE)
    await page.getByRole('button', { name: 'Áp dụng', exact: true }).click()
    await expect(page.getByTestId('row_loai_tai_san')).toHaveCount(1, { timeout: 10_000 })
    await expect(page.getByTestId('row_loai_tai_san').first()).toContainText(B_CODE)
    await head.hover()
    await head.getByTestId('btn-column-filter-Mã').click()
    await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click()
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: A_CODE })).toHaveCount(1, { timeout: 10_000 })
    note(testInfo, 'Lọc cột Mã = mã B: còn đúng 1 dòng; Bỏ lọc: các loại của lần chạy hiện lại')
  })

  test('LTS-N04 Bộ lọc (drawer): Cách quản lý = Theo số lượng chỉ còn loại theo số lượng; Mặc định khôi phục', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, page.getByTestId('row_loai_tai_san').filter({ hasText: A_CODE }), 1)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_cach_ql_quantity').click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: A_CODE })).toHaveCount(0, { timeout: 20_000 })
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: B_CODE })).toHaveCount(1)
    note(testInfo, 'Lọc Theo số lượng: loại A (theo mã) biến mất, loại B (theo số lượng) còn')
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    // "Bộ lọc mặc định" áp dụng NGAY (đặt lại cả ô tìm kiếm + trạng thái) nên nút Áp dụng bị khóa
    await expect(page.getByTestId('btn_ap_dung_bo_loc')).toBeDisabled()
    await page.getByTestId('btn_dong_bo_loc').click()
    await expect(page.getByTestId('i_tim_kiem')).toHaveValue('')
    await searchServer(page, RUN_KEY, rowByCode(page, 'row_loai_tai_san', A_CODE), 1)
  })

  test('LTS-N08 Lọc trạng thái ở toolbar: "Ngưng hoạt động" không còn loại Hoạt động của lần chạy', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, page.getByTestId('row_loai_tai_san').filter({ hasText: A_CODE }), 1)
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Ngưng hoạt động', exact: true }).click()
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: A_CODE })).toHaveCount(0, { timeout: 20_000 })
    await expect(page.getByTestId('state_empty')).toBeVisible()
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Hoạt động', exact: true }).click()
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: A_CODE })).toHaveCount(1, { timeout: 20_000 })
    note(testInfo, 'Ngưng hoạt động: "Không có dữ liệu" (các loại E2E đều Hoạt động); Hoạt động: loại A hiện lại')
  })

  test('LTS-13 Phân trang: đổi Số dòng/trang và sang trang kế, nhãn "từ-đến / tổng" đổi đúng', async ({ page }, testInfo) => {
    await setPageSize(page, 10)
    await expect(page.getByText(/^1–10 \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_loai_tai_san')).toHaveCount(10)
    await page.getByTitle('Trang sau').click()
    await expect(page.getByText(/^11–\d+ \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    await setPageSize(page, 20)
    await expect(page.getByText(/^1–20 \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    note(testInfo, `Nhãn phân trang: ${await page.getByText(/^1–20 \/ \d+$/).innerText()} sau khi đổi 20 dòng/trang; 10 dòng/trang cho đúng 10 dòng, trang 2 hiện "11–..."`)
  })

  test('LTS-14 Xuất Excel: đúng cột đang hiển thị, đúng dòng đang lọc', async ({ page }, testInfo) => {
    await searchServer(page, A_CODE, rowByCode(page, 'row_loai_tai_san', A_CODE), 1)
    const { fileName, rows } = await exportExcelRows(page)
    expect(fileName).toMatch(/^loai-tai-san_\d{8}\.xlsx$/)
    expect(rows[0]).toEqual(['Mã', 'Tên loại tài sản', 'Nhóm tài sản', 'Cách quản lý', 'Số lượng', 'Chưa sử dụng', 'Đang sử dụng', 'Sửa chữa bảo dưỡng', 'Mất, hủy, thanh lý', 'Hỏng', 'Trạng thái', 'Mô tả'])
    expect(rows).toHaveLength(2)
    expect(rows[1][0]).toBe(A_CODE)
    expect(rows[1][2]).toBe(GRP_NAME)
    expect(rows[1][3]).toBe('Quản lý theo mã')
    expect(rows[1][10]).toBe('Hoạt động')
    expect(rows[1][11]).toBe(A_NOTES)
    note(testInfo, `File ${fileName}: 12 cột tiêu đề, 1 dòng dữ liệu của ${A_CODE}`)
  })

  test('LTS-N05 Ẩn/hiện cột (Thiết lập bảng): ẩn "Nhóm tài sản" thì tiêu đề biến mất và Excel không có cột đó', async ({ page }, testInfo) => {
    await expect(page.getByTestId('th_assetGroupName')).toBeVisible()
    await toggleColumnInSettings(page, 'Nhóm tài sản')
    await expect(page.getByTestId('th_assetGroupName')).toHaveCount(0)
    await searchServer(page, A_CODE, rowByCode(page, 'row_loai_tai_san', A_CODE), 1)
    const { rows } = await exportExcelRows(page)
    expect(rows[0]).not.toContain('Nhóm tài sản')
    expect(rows[0]).toHaveLength(11)
    note(testInfo, 'Ẩn cột Nhóm tài sản: tiêu đề lưới mất, file Excel còn 11 cột (không có "Nhóm tài sản")')
  })

  test('LTS-15 Nhập khẩu từ Excel: 1 dòng hợp lệ được tạo, 1 dòng sai mã nhóm bị báo lỗi rõ', async ({ page }, testInfo) => {
    test.setTimeout(900_000)
    await openImportWizard(page)
    const file = makeImportXlsx(
      ['Mã', 'Tên loại tài sản', 'Mã nhóm tài sản', 'Cách quản lý', 'Mô tả'],
      [[D_CODE, `Loai E2E ${D_CODE}`, GRP_CODE, 'Quản lý theo mã', 'nhap tu excel'], [`${D_CODE}-LOI`, 'Loai sai nhom', `KHONG-CO-${RUN_KEY}`, 'Quản lý theo mã', '']],
      'loai-tai-san.xlsx',
    )
    await page.getByTestId('input_file_import_excel').setInputFiles(file)
    await page.getByTestId('btn_tiep_tuc').click()
    // Bước kiểm tra tải toàn bộ mã loại hiện có (hàng nghìn loại qua VPN) nên rất chậm
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/, { timeout: 600_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const msg = (await page.getByTestId('tbl_kiem_tra_du_lieu').innerText()).replace(/\s+/g, ' ')
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('1', { timeout: 60_000 })
    await page.getByTestId('btn_dong').click()
    const row = await findType(page, D_CODE)
    await expect(row).toContainText(GRP_NAME)
    await expect(row).toContainText('Quản lý theo mã')
    note(testInfo, `Hợp lệ 1 / Không hợp lệ 1; thông báo dòng lỗi: ${msg.slice(0, 200)}; sau nhập: ${D_CODE} hiện trên lưới đúng nhóm`)
  })

  test('LTS-N01 Cột số lượng theo tình trạng khớp tài sản thật (BUG-14 cũ: luôn 0)', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    await createAssetOfType(page, ASSET_1, A_CODE)
    await createAssetOfType(page, ASSET_2, A_CODE, { allocate: true })
    await gotoList(page, LOAI_ROUTE, 'row_loai_tai_san')
    const row = await findType(page, A_CODE)
    const heads = await page.locator('thead th').evaluateAll(ths => ths.map(t => t.getAttribute('data-qa') ?? ''))
    const cells = await row.locator('td').allTextContents()
    const val = (id: string): string => (cells[heads.indexOf(`th_${id}`)] ?? '').trim()
    const got = { total: val('totalQuantity'), notUsed: val('notUsedCount'), inUse: val('inUseCount'), repair: val('underRepairCount'), lost: val('lostDisposedCount'), broken: val('brokenCount') }
    note(testInfo, `Loại ${A_CODE} sau khi thêm 1 tài sản Chưa sử dụng + 1 tài sản Đang sử dụng: ${JSON.stringify(got)}`)
    expect(got).toEqual({ total: '2', notUsed: '1', inUse: '1', repair: '0', lost: '0', broken: '0' })
  })

  test('LTS-17 Xóa loại đã có tài sản tham chiếu bị chặn, bản ghi còn nguyên', async ({ page }, testInfo) => {
    const row = await findType(page, A_CODE)
    await deleteRowViaUi(page, row)
    const t = toastLoc(page).filter({ hasText: /không thể xóa|đang|tham chiếu/i })
    await expect(t.first()).toBeVisible({ timeout: 20_000 })
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await findType(page, A_CODE)
  })

  test('LTS-18 Đổi Cách quản lý khi loại đã có tài sản phải bị chặn hoặc cảnh báo (giả định)', async ({ page }, testInfo) => {
    const row = await findType(page, A_CODE)
    await row.locator('[data-qa^="link_ma_"]').click()
    await page.getByTestId('radio_quan_ly_theo_so_luong').click()
    await page.getByTestId('btn_luu').click()
    await expect(toastLoc(page).first()).toBeVisible({ timeout: 20_000 })
    const text = (await toastLoc(page).first().innerText()).replace(/\s+/g, ' ')
    const closed = await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 10_000 }).then(() => true).catch(() => false)
    note(testInfo, `Sau khi Lưu: ${closed ? 'dialog ĐÓNG (đã lưu đổi sang theo số lượng)' : 'dialog giữ mở'}; toast: ${text}`)
    if (closed) {
      // trả lại như cũ để không làm lệch dữ liệu của lần chạy
      const r = await findType(page, A_CODE)
      await r.locator('[data-qa^="link_ma_"]').click()
      await page.getByTestId('radio_quan_ly_theo_ma').click()
      await page.getByTestId('btn_luu').click()
      await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 25_000 })
    } else await page.getByTestId('btn_huy').click()
    expect(closed, 'Giả định: loại đã có tài sản không được đổi Cách quản lý (hoặc phải cảnh báo)').toBe(false)
  })

  test('LTS-16 Chọn nhiều: BulkActionBar, Chọn tất cả vượt trang, Bỏ chọn; xóa hàng loạt 2 loại', async ({ page }, testInfo) => {
    test.setTimeout(420_000)
    await createType(page, { code: X1_CODE, name: `Loai E2E ${X1_CODE}` })
    await createType(page, { code: X2_CODE, name: `Loai E2E ${X2_CODE}` })
    // (1) Chọn tất cả vượt trang: trên lưới chưa lọc, số "Đã chọn" = tổng bản ghi, không chỉ trang hiện tại
    await page.getByTestId('chk_row').first().click()
    await expect(page.getByText(/Đã chọn 1$/)).toBeVisible()
    // Tổng lấy từ nhãn "Chọn tất cả N" (cùng nguồn với số được chọn; đọc "Tổng số" ở chân bảng có thể chưa kịp cập nhật sau khi vừa tạo bản ghi)
    const total = Number((await page.getByTestId('btn_chon_tat_ca').innerText()).replace(/\D/g, ''))
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 300_000 }) // tải toàn bộ ~3800 loại qua VPN
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    // (2) Xóa hàng loạt 2 loại của mình
    const rows = page.getByTestId('row_loai_tai_san').filter({ hasText: RUN_KEY })
    await searchServer(page, 'LOAI-X', rows, 2)
    await rows.nth(0).getByTestId('chk_row').click()
    await rows.nth(1).getByTestId('chk_row').click()
    await expect(page.getByText(/Đã chọn 2$/)).toBeVisible()
    await page.getByTestId('btn_xoa_nhieu').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: 'Xóa 2 loại tài sản thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: RUN_KEY })).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, `Chọn tất cả: "Đã chọn ${total}" = tổng bản ghi (vượt trang); xóa 2 loại: toast "Xóa 2 loại tài sản thành công", cả 2 biến mất`)
  })

  test('LTS-N06 Hệ thống: F5 giữ nguyên trang, danh sách tải lại, không lỗi console / request 4xx-5xx', async ({ page }, testInfo) => {
    // Request đang bay của trang cũ bị hủy khi tải lại có thể in "Failed to fetch": chỉ ghi nhận, không assert; assert trên phiên làm việc SAU khi tải xong
    const early = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('row_loai_tai_san').first()).toBeVisible({ timeout: 40_000 })
    expect(page.url()).toContain('/danh-muc/loai-tai-san')
    const g = watchGuards(page)
    await page.getByTestId('btn_lam_moi').click()
    await expect(page.getByTestId('row_loai_tai_san').first()).toBeVisible({ timeout: 40_000 })
    note(testInfo, `Khi tải lại: console lỗi ${early.errors.length}, 4xx/5xx ${early.badResponses.length}; sau đó bấm Làm mới: console lỗi ${g.errors.length}, 4xx/5xx ${g.badResponses.length} ${[...early.badResponses, ...g.badResponses].join(' | ')} ${early.errors.slice(0, 1).join(' ').slice(0, 120)}`)
    expect(g.errors).toEqual([])
    expect([...early.badResponses, ...g.badResponses]).toEqual([])
  })

  test('LTS-N07 Ảnh đại diện: chọn ảnh PNG nhỏ thì hiện xem trước (upload CDN)', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
    await page.getByTestId('img_loai_ts').setInputFiles({ name: 'e2e-anh.png', mimeType: 'image/png', buffer: png })
    const preview = page.getByAltText('Ảnh tài sản')
    const err = toastLoc(page).first()
    await expect(preview.or(err)).toBeVisible({ timeout: 30_000 })
    const ok = await preview.isVisible()
    note(testInfo, ok ? 'Ảnh tải lên thành công, có xem trước' : `Tải ảnh thất bại, toast: ${(await err.innerText()).replace(/\s+/g, ' ')}`)
    await page.getByTestId('btn_huy').click()
    expect(ok, 'Upload ảnh đại diện phải thành công').toBe(true)
  })

  test.skip('LTS-19 Phân quyền xem/thêm/sửa/xóa/xuất (Blocked: pool E2E chỉ có tài khoản quản trị)', () => undefined)
  test.skip('LTS-20 Hai người cùng sửa một loại (Blocked: cần 2 phiên song song cùng bản ghi)', () => undefined)

  // Dọn dữ liệu là TEST CUỐI (không dùng afterAll: Playwright chạy afterAll mỗi khi worker bị dựng lại sau test đỏ, sẽ xóa dữ liệu khi các test sau còn cần)
  test('Dọn dữ liệu E2E của lần chạy (qua UI)', async ({ browser }) => {
    test.setTimeout(240_000)
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    const cleanup = async (fn: () => Promise<void>): Promise<void> => { try { await fn() } catch { /* dọn tốt nhất có thể */ } }
    await cleanup(() => deleteAssetsByName(page, dmaCode('TS-LOAI')))
    for (const code of [A_CODE, B_CODE, C_CODE, D_CODE, X1_CODE, X2_CODE]) {
      await cleanup(async () => {
        await gotoList(page, LOAI_ROUTE, 'row_loai_tai_san')
        await searchServer(page, code)
        const row = rowByCode(page, 'row_loai_tai_san', code)
        if ((await row.count()) === 1) {
          await deleteRowViaUi(page, row)
          await expect(row).toHaveCount(0, { timeout: 20_000 })
        }
      })
    }
    await cleanup(() => deleteNhomByCode(page, GRP_CODE))
    await ctx.close()
  })
})
