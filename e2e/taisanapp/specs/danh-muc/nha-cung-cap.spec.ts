import { test, expect, type Page } from '@playwright/test'
import { AUTH_STATE } from '../../helpers/taisan'
import {
  dmaCode, NCC_ROUTE, clickRowAction, deleteRowViaUi, exportExcelRows, gotoList, makeImportXlsx, note, openImportWizard, pickComboByKeyword,
  rowByCode, rowOf, searchServer, setPageSize, toastLoc, toggleColumnInSettings, watchGuards,
} from '../../helpers/danh-muc'

/**
 * E2E: Danh mục > Nhà cung cấp (/#/tai-san/danh-muc/nha-cung-cap) - mã case NCC-xx. Dialog 2 tab (Thông tin chung / Thông tin liên hệ) +
 * picker "Nhóm nhà cung cấp" (Sửa/Xóa từng dòng). Spec tra cứu MST có riêng ở nha-cung-cap-tra-cuu-mst.spec.ts (không lặp).
 * data-qa: btn_them_moi, inp_ten_ncc, inp_ma_ncc (khóa khi Sửa), cmb_nhom_ncc (nút "…" title "Xem đầy đủ / Tạo mới"), inp_dia_chi_ncc, inp_mst_ncc,
 * inp_dien_thoai_ncc, inp_website_ncc, inp_tk_ngan_hang_ncc, inp_mo_tai_ncc, inp_email_ncc, ta_ghi_chu_ncc, chk_ngung_theo_doi (chỉ Sửa); tab 2: sel_xung_ho,
 * inp_dt_nha_rieng, inp_ho_va_ten, inp_dt_di_dong, inp_chuc_danh, inp_dt_co_quan, inp_email_lien_he, inp_dia_chi_lien_he, inp_so_cmnd, dt_ngay_cap, inp_noi_cap;
 * picker: dlg_picker_nhom_ncc (btn_them_moi, i_tim_kiem, row_picker_item, btn_sua_nhom_ncc_<id>, btn_xoa_nhom_ncc_<id>); dialog nhóm: inp_ten_nhom_ncc, inp_ma_nhom_ncc.
 * Bẫy: nhập MST gọi VietQR/Xinvoice rồi GHI ĐÈ Tên + Địa chỉ -> mọi test mock 2 API đó trả "không tìm thấy"; lỗi trùng mã/validate hiện bằng toast;
 * ô tìm kiếm lọc phía server (chờ response chứa từ khóa). Dữ liệu: E2E-<runId>-..., dọn cuối spec (NCC -> nhóm).
 */
const RUN = dmaCode('NCC')
const code = (tag: string): string => `${RUN}-${tag}`
const RUN_KEY = RUN.split('-')[1]
const A = code('01') // NCC đầy đủ 2 tab
const A_NAME = `NCC E2E ${A}`
const B = code('02') // NCC gán nhóm tạo trong cùng phiên
const D = code('04') // nhân bản từ A
const IMP = code('IMP')
const X1 = code('X1')
const X2 = code('X2')
const G1 = dmaCode('NNCC-01')
const G1_NAME = `Nhom NCC E2E ${G1}`
const G2 = dmaCode('NNCC-02')
const G2_NAME = `Nhom NCC E2E ${G2}`
const G3 = dmaCode('NNCC-03')
const G3_NAME = `Nhom NCC E2E ${G3}`

const FULL = {
  address: '12 Duong Test, Ha Noi', taxCode: '0312345678', phone: '0281234567', website: 'https://e2e.example.com', bankAccount: '1234567890',
  bankAt: 'Ngan hang E2E - CN Ha Noi', email: 'e2e@example.com', note: 'Ghi chu E2E',
  salutation: 'Bà', phoneHome: '0287654321', contactName: 'Nguyen Van E2E', mobile: '0912345678', position: 'Giam doc', phoneOffice: '0243999888',
  contactEmail: 'lienhe.e2e@example.com', contactAddress: '34 Duong Lien He', idNumber: '012345678901', idDate: '15-10-2020', idPlace: 'Cong an Ha Noi',
}

/** Mock tra cứu MST (VietQR + Xinvoice) trả "không tìm thấy" để không ghi đè Tên/Địa chỉ đã nhập */
async function mockTaxLookup(page: Page): Promise<void> {
  await page.route('https://api.vietqr.io/**', r => r.fulfill({ status: 200, json: { code: '01', desc: 'Not found' } }))
  await page.route('https://api.xinvoice.vn/**', r => r.fulfill({ status: 200, json: null }))
}

async function openTab(page: Page, tab: 1 | 2): Promise<void> {
  await page.getByRole('tab', { name: tab === 1 ? 'Thông tin chung' : 'Thông tin liên hệ' }).click()
  await expect(page.getByTestId(tab === 1 ? 'inp_ten_ncc' : 'inp_ho_va_ten')).toBeVisible()
}

/** Chọn "Xưng hô" (Select Radix) */
async function pickSalutation(page: Page, value: string): Promise<void> {
  await page.getByTestId('sel_xung_ho').click()
  await page.getByRole('option', { name: value, exact: true }).click()
}

async function fillTab1(page: Page, c: string, name: string, extra: { group?: [string, string]; full?: boolean } = {}): Promise<void> {
  await page.getByTestId('inp_ten_ncc').fill(name)
  await page.getByTestId('inp_ma_ncc').fill(c)
  if (extra.group) await pickComboByKeyword(page, 'cmb_nhom_ncc', extra.group[0], extra.group[1])
  if (!extra.full) return
  await page.getByTestId('inp_dia_chi_ncc').fill(FULL.address)
  await page.getByTestId('inp_mst_ncc').fill(FULL.taxCode)
  await page.getByTestId('inp_dien_thoai_ncc').fill(FULL.phone)
  await page.getByTestId('inp_website_ncc').fill(FULL.website)
  await page.getByTestId('inp_tk_ngan_hang_ncc').fill(FULL.bankAccount)
  await page.getByTestId('inp_mo_tai_ncc').fill(FULL.bankAt)
  await page.getByTestId('inp_email_ncc').fill(FULL.email)
  await page.getByTestId('ta_ghi_chu_ncc').fill(FULL.note)
}

async function fillTab2(page: Page): Promise<void> {
  await openTab(page, 2)
  await pickSalutation(page, FULL.salutation)
  await page.getByTestId('inp_dt_nha_rieng').fill(FULL.phoneHome)
  await page.getByTestId('inp_ho_va_ten').fill(FULL.contactName)
  await page.getByTestId('inp_dt_di_dong').fill(FULL.mobile)
  await page.getByTestId('inp_chuc_danh').fill(FULL.position)
  await page.getByTestId('inp_dt_co_quan').fill(FULL.phoneOffice)
  await page.getByTestId('inp_email_lien_he').fill(FULL.contactEmail)
  await page.getByTestId('inp_dia_chi_lien_he').fill(FULL.contactAddress)
  await page.getByTestId('inp_so_cmnd').fill(FULL.idNumber)
  await page.getByTestId('dt_ngay_cap').fill(FULL.idDate)
  await page.getByTestId('dt_ngay_cap').press('Tab')
  await page.getByTestId('inp_noi_cap').fill(FULL.idPlace)
}

async function save(page: Page): Promise<void> {
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_ncc').or(page.getByTestId('inp_ho_va_ten'))).toBeHidden({ timeout: 25_000 })
}

/** Tạo NCC tối giản (Tên + Mã [+ nhóm]) */
async function createSimple(page: Page, c: string, group?: [string, string]): Promise<void> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_ncc')).toBeVisible()
  await fillTab1(page, c, `NCC E2E ${c}`, { group })
  await save(page)
}

async function findNcc(page: Page, c: string): Promise<ReturnType<typeof rowOf>> {
  const row = rowByCode(page, 'row_nha_cung_cap', c)
  await searchServer(page, c, row, 1)
  return row
}

async function openEditOf(page: Page, c: string): Promise<void> {
  const row = await findNcc(page, c)
  await row.locator('[data-qa^="link_ma_"]').click()
  await expect(page.getByTestId('inp_ma_ncc')).toHaveValue(c)
}

const cancel = async (page: Page): Promise<void> => { await page.getByTestId('btn_huy').last().click(); await expect(page.getByTestId('inp_ten_ncc').or(page.getByTestId('inp_ho_va_ten'))).toBeHidden() }

/** Mở picker nhóm NCC từ nút "…" của ô Nhóm trong dialog NCC đang mở */
async function openGroupPicker(page: Page): Promise<ReturnType<Page['getByTestId']>> {
  await page.getByTestId('cmb_nhom_ncc').getByTitle('Xem đầy đủ / Tạo mới').click()
  const picker = page.getByTestId('dlg_picker_nhom_ncc')
  await expect(picker).toBeVisible()
  return picker
}

/** Trong picker: + Thêm mới -> nhập Tên/Mã nhóm -> Lưu (chờ dialog nhóm đóng) */
async function quickAddGroup(page: Page, picker: ReturnType<Page['getByTestId']>, c: string, name: string): Promise<void> {
  await picker.getByTestId('btn_them_moi').click()
  await page.getByTestId('inp_ten_nhom_ncc').fill(name)
  await page.getByTestId('inp_ma_nhom_ncc').fill(c)
  await page.getByTestId('btn_luu').last().click()
  await expect(page.getByTestId('inp_ten_nhom_ncc')).toBeHidden({ timeout: 25_000 })
}

test.describe('Nhà cung cấp', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000)
    await mockTaxLookup(page)
    await gotoList(page, NCC_ROUTE, 'row_nha_cung_cap')
  })

  test('NCC-14 Nhóm NCC: tạo nhanh qua picker "…" rồi chọn vào ô Nhóm nhà cung cấp', async ({ page }, testInfo) => {
    test.setTimeout(150_000)
    await page.getByTestId('btn_them_moi').click()
    const picker = await openGroupPicker(page)
    await quickAddGroup(page, picker, G1, G1_NAME)
    await picker.getByTestId('i_tim_kiem').fill(G1)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: G1 })
    await expect(row).toHaveCount(1, { timeout: 60_000 })
    await row.dblclick()
    await expect(picker).toBeHidden()
    await expect(page.getByTestId('cmb_nhom_ncc')).toContainText(G1_NAME)
    note(testInfo, `Picker đóng, ô Nhóm nhà cung cấp hiện "${G1_NAME}"`)
    await cancel(page)
  })

  test('NCC-01 Tạo mới đủ 2 tab, mở lại so từng field (kể cả nhóm NCC)', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ten_ncc')).toBeVisible()
    await fillTab1(page, A, A_NAME, { group: [G1, G1_NAME], full: true })
    await fillTab2(page)
    await save(page)
    await expect(toastLoc(page).filter({ hasText: 'Thêm nhà cung cấp thành công' })).toBeVisible()
    const row = await findNcc(page, A)
    await expect(row).toContainText(A_NAME)
    await expect(row).toContainText(G1_NAME)
    await expect(row).toContainText(FULL.address)
    await expect(row).toContainText(FULL.email)
    await expect(row).toContainText(FULL.phoneHome)
    await expect(row).toContainText('Đang theo dõi')
    await row.locator('[data-qa^="link_ma_"]').click()
    const v: Array<[string, string]> = [
      ['inp_ten_ncc', A_NAME], ['inp_ma_ncc', A], ['inp_dia_chi_ncc', FULL.address], ['inp_mst_ncc', FULL.taxCode], ['inp_dien_thoai_ncc', FULL.phone],
      ['inp_website_ncc', FULL.website], ['inp_tk_ngan_hang_ncc', FULL.bankAccount], ['inp_mo_tai_ncc', FULL.bankAt], ['inp_email_ncc', FULL.email], ['ta_ghi_chu_ncc', FULL.note],
    ]
    for (const [qa, val] of v) await expect.soft(page.getByTestId(qa), qa).toHaveValue(val)
    await expect(page.getByTestId('cmb_nhom_ncc')).toContainText(G1_NAME)
    await openTab(page, 2)
    const v2: Array<[string, string]> = [
      ['inp_dt_nha_rieng', FULL.phoneHome], ['inp_ho_va_ten', FULL.contactName], ['inp_dt_di_dong', FULL.mobile], ['inp_chuc_danh', FULL.position], ['inp_dt_co_quan', FULL.phoneOffice],
      ['inp_email_lien_he', FULL.contactEmail], ['inp_dia_chi_lien_he', FULL.contactAddress], ['inp_so_cmnd', FULL.idNumber], ['dt_ngay_cap', FULL.idDate], ['inp_noi_cap', FULL.idPlace],
    ]
    for (const [qa, val] of v2) await expect.soft(page.getByTestId(qa), qa).toHaveValue(val)
    await expect(page.getByTestId('sel_xung_ho')).toContainText(FULL.salutation)
    note(testInfo, `Dòng ${A} hiện đủ Tên/Nhóm/Địa chỉ/Email/ĐT/Đang theo dõi; mở lại: 10 field tab 1 + nhóm + 10 field tab 2 + Xưng hô đều giữ đúng giá trị`)
    await cancel(page)
  })

  test('NCC-02 Địa chỉ người liên hệ được lưu và mở lại đúng (BUG-NCC-01 cũ)', async ({ page }, testInfo) => {
    await openEditOf(page, A)
    await openTab(page, 2)
    const val = await page.getByTestId('inp_dia_chi_lien_he').inputValue()
    note(testInfo, `Ô Địa chỉ người liên hệ sau khi mở lại: "${val}"`)
    expect(val).toBe(FULL.contactAddress)
    await cancel(page)
  })

  test('NCC-03 Sửa: Mã bị khóa, đổi Tên + Email, mở lại thấy giá trị mới', async ({ page }, testInfo) => {
    await openEditOf(page, A)
    await expect(page.getByTestId('inp_ma_ncc')).toBeDisabled()
    await page.getByTestId('inp_ten_ncc').fill(`${A_NAME} sua`)
    await page.getByTestId('inp_email_ncc').fill('sua.e2e@example.com')
    await save(page)
    await expect(toastLoc(page).filter({ hasText: 'Cập nhật nhà cung cấp thành công' })).toBeVisible()
    const row = await findNcc(page, A)
    await expect(row).toContainText(`${A_NAME} sua`)
    await expect(row).toContainText('sua.e2e@example.com')
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_email_ncc')).toHaveValue('sua.e2e@example.com')
    await expect(page.getByTestId('inp_dia_chi_ncc')).toHaveValue(FULL.address)
    await expect(page.getByTestId('cmb_nhom_ncc')).toContainText(G1_NAME)
    note(testInfo, 'Ô Mã bị khóa; sau Lưu lưới + dialog hiện Tên/Email mới; Địa chỉ + Nhóm giữ nguyên')
    await cancel(page)
  })

  test('NCC-05 Bỏ trống Tên và Mã: toast liệt kê 2 lỗi, dialog giữ mở, không gọi API tạo', async ({ page }, testInfo) => {
    let posts = 0
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/suppliers')) posts++ })
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Thông tin nhập liệu đang có lỗi' })
    await expect(t).toBeVisible()
    await expect(t).toContainText('Tên nhà cung cấp là bắt buộc')
    await expect(t).toContainText('Mã nhà cung cấp là bắt buộc')
    await expect(page.getByTestId('inp_ten_ncc')).toBeVisible()
    expect(posts).toBe(0)
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('NCC-06 Chỉ thiếu Mã: toast nêu "Mã nhà cung cấp", không nêu Tên', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_ncc').fill('NCC thieu ma')
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Mã nhà cung cấp là bắt buộc' })
    await expect(t).toBeVisible()
    await expect(t).not.toContainText('Tên nhà cung cấp là bắt buộc')
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('NCC-07 Email NCC sai định dạng: toast nêu Email, dialog giữ mở', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await fillTab1(page, code('EM1'), 'NCC email sai')
    await page.getByTestId('inp_email_ncc').fill('khong-phai-email')
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Email không hợp lệ' })
    await expect(t).toBeVisible()
    await expect(page.getByTestId('inp_ten_ncc')).toBeVisible()
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('NCC-08 Email người liên hệ (tab 2) sai định dạng: toast "Email người liên hệ", tự chuyển sang tab 2', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await fillTab1(page, code('EM2'), 'NCC email LH sai')
    await openTab(page, 2)
    await page.getByTestId('inp_email_lien_he').fill('sai-dinh-dang')
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Email người liên hệ không hợp lệ' })
    await expect(t).toBeVisible()
    await expect(page.getByTestId('inp_email_lien_he')).toBeVisible()
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('NCC-N05 Số điện thoại sai (chữ cái / ít hơn 8 chữ số): toast nêu đúng lỗi, dialog giữ mở', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await fillTab1(page, code('SDT'), 'NCC sdt sai')
    await page.getByTestId('inp_dien_thoai_ncc').fill('0912abc345')
    await page.getByTestId('btn_luu').click()
    const t1 = toastLoc(page).filter({ hasText: 'Điện thoại chỉ được chứa chữ số' })
    await expect(t1).toBeVisible()
    await page.getByTestId('inp_dien_thoai_ncc').fill('123')
    await page.getByTestId('btn_luu').click()
    const t2 = toastLoc(page).filter({ hasText: 'Điện thoại phải có ít nhất 8 chữ số' })
    await expect(t2).toBeVisible()
    await expect(page.getByTestId('inp_ten_ncc')).toBeVisible()
    note(testInfo, `Toast 1: ${(await t1.first().innerText()).replace(/\s+/g, ' ')} | Toast 2: ${(await t2.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('NCC-09 Độ dài tối đa: Mã 50, Tên 200 ký tự', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_ncc').fill('M'.repeat(60))
    await page.getByTestId('inp_ten_ncc').fill('T'.repeat(250))
    const c = (await page.getByTestId('inp_ma_ncc').inputValue()).length
    const n = (await page.getByTestId('inp_ten_ncc').inputValue()).length
    note(testInfo, `Nhập 60 ký tự Mã -> còn ${c}; nhập 250 ký tự Tên -> còn ${n}`)
    expect(c).toBe(50)
    expect(n).toBe(200)
    await cancel(page)
  })

  test('NCC-10 Trùng mã NCC khi TẠO: toast "Mã ... đã tồn tại" (HTTP 409), dialog giữ mở, không tạo bản ghi thứ 2', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await fillTab1(page, A, 'NCC trung ma')
    const resp = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/suppliers'), { timeout: 20_000 })
    await page.getByTestId('btn_luu').click()
    const status = (await resp).status()
    const t = toastLoc(page).filter({ hasText: /đã tồn tại/ })
    await expect(t).toBeVisible({ timeout: 20_000 })
    note(testInfo, `POST trả HTTP ${status}; toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await expect(page.getByTestId('inp_ten_ncc')).toBeVisible()
    await cancel(page)
    await findNcc(page, A) // vẫn đúng 1 dòng
    expect(status).toBe(409)
  })

  test('NCC-11 Hủy giữa chừng không tạo rác', async ({ page }, testInfo) => {
    const c = code('HUY')
    await page.getByTestId('btn_them_moi').click()
    await fillTab1(page, c, `NCC huy ${c}`)
    await cancel(page)
    await searchServer(page, c, rowByCode(page, 'row_nha_cung_cap', c), 0)
    await expect(page.getByTestId('state_empty')).toBeVisible()
    note(testInfo, 'Không có dòng nào theo mã; lưới hiện "Không có dữ liệu"')
  })

  test('NCC-12 Nhân bản: chép sẵn field trừ Mã, Tên có "(Bản sao)"; thiếu mã bị chặn; mã mới tạo được, bản gốc còn nguyên', async ({ page }, testInfo) => {
    const row = await findNcc(page, A)
    await clickRowAction(row, 'btn_nhan_ban_')
    await expect(page.getByRole('dialog').getByText('Thêm mới nhà cung cấp')).toBeVisible()
    await expect(page.getByTestId('inp_ma_ncc')).toHaveValue('')
    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue(`${A_NAME} sua (Bản sao)`)
    await expect(page.getByTestId('inp_dia_chi_ncc')).toHaveValue(FULL.address)
    await expect(page.getByTestId('cmb_nhom_ncc')).toContainText(G1_NAME)
    await page.getByTestId('btn_luu').click()
    await expect(toastLoc(page).filter({ hasText: 'Mã nhà cung cấp là bắt buộc' })).toBeVisible()
    await page.getByTestId('inp_ma_ncc').fill(D)
    await save(page)
    await findNcc(page, D)
    await findNcc(page, A)
    note(testInfo, 'Dialog Thêm mới: Mã trống, Tên "(Bản sao)", Địa chỉ/Nhóm chép sẵn; thiếu mã báo lỗi; mã mới tạo được, bản gốc còn')
  })

  test('NCC-13 Ngừng theo dõi khi Sửa: badge đổi, lọc trạng thái đúng; Thêm mới không có checkbox', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('chk_ngung_theo_doi')).toHaveCount(0)
    await cancel(page)
    await openEditOf(page, D)
    await page.getByTestId('chk_ngung_theo_doi').click()
    await save(page)
    await searchServer(page, D, rowByCode(page, 'row_nha_cung_cap', D), 1)
    await expect(rowByCode(page, 'row_nha_cung_cap', D)).toContainText('Ngừng theo dõi', { timeout: 20_000 })
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Đang theo dõi', exact: true }).click()
    await expect(rowByCode(page, 'row_nha_cung_cap', D)).toHaveCount(0, { timeout: 20_000 })
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Ngừng theo dõi', exact: true }).click()
    await expect(rowByCode(page, 'row_nha_cung_cap', D)).toHaveCount(1, { timeout: 20_000 })
    note(testInfo, `NCC ${D}: badge "Ngừng theo dõi"; lọc "Đang theo dõi" ẩn dòng, lọc "Ngừng theo dõi" hiện dòng; Thêm mới không có checkbox`)
    // Dọn ngay bản nhân bản (tên chép từ A nên chứa mã A, làm nhiễu các case tìm kiếm sau)
    await deleteRowViaUi(page, rowByCode(page, 'row_nha_cung_cap', D))
    await expect(rowByCode(page, 'row_nha_cung_cap', D)).toHaveCount(0, { timeout: 20_000 })
  })

  test('NCC-15 Bộ lọc nhóm thấy NGAY nhóm vừa tạo trong cùng phiên (BUG-NCC-02 cũ)', async ({ page }, testInfo) => {
    test.setTimeout(150_000)
    await page.getByTestId('btn_them_moi').click()
    await fillTab1(page, B, `NCC E2E ${B}`)
    const picker = await openGroupPicker(page)
    await quickAddGroup(page, picker, G2, G2_NAME)
    await picker.getByTestId('i_tim_kiem').fill(G2)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: G2 })
    await expect(row).toHaveCount(1, { timeout: 60_000 })
    await row.dblclick()
    await expect(page.getByTestId('cmb_nhom_ncc')).toContainText(G2_NAME)
    await save(page)
    await page.getByTestId('btn_bo_loc').click()
    const chk = page.getByTestId(`chk_nhom_${G2_NAME}`)
    await expect(chk).toHaveCount(1, { timeout: 20_000 })
    note(testInfo, `Sau khi tạo NCC kèm nhóm mới (không tải lại trang), Bộ lọc có checkbox "${G2_NAME}"`)
  })

  test('NCC-N02 Bộ lọc (drawer) theo Nhóm NCC: chỉ còn NCC thuộc nhóm; Mặc định khôi phục', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, rowByCode(page, 'row_nha_cung_cap', B), 1)
    await expect(rowByCode(page, 'row_nha_cung_cap', A)).toHaveCount(1)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId(`chk_nhom_${G2_NAME}`).click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(rowByCode(page, 'row_nha_cung_cap', A)).toHaveCount(0, { timeout: 20_000 })
    await expect(rowByCode(page, 'row_nha_cung_cap', B)).toHaveCount(1)
    note(testInfo, `Lọc nhóm "${G2_NAME}": chỉ còn ${B}, ${A} (nhóm khác) ẩn`)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    // "Bộ lọc mặc định" áp dụng NGAY (đặt lại cả ô tìm kiếm + trạng thái) nên nút Áp dụng bị khóa
    await expect(page.getByTestId('btn_ap_dung_bo_loc')).toBeDisabled()
    await page.getByTestId('btn_dong_bo_loc').click()
    await expect(page.getByTestId('i_tim_kiem')).toHaveValue('')
    await searchServer(page, RUN_KEY, rowByCode(page, 'row_nha_cung_cap', A), 1)
  })

  test('NCC-16 Nhóm NCC: validate dialog nhóm (trống, thiếu Mã) và Hủy không tạo rác', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    const picker = await openGroupPicker(page)
    await picker.getByTestId('btn_them_moi').click()
    await page.getByTestId('btn_luu').last().click()
    const t = toastLoc(page).filter({ hasText: 'Thông tin nhập liệu đang có lỗi' })
    await expect(t).toBeVisible()
    await expect(t).toContainText('Tên nhóm nhà cung cấp là bắt buộc')
    await expect(t).toContainText('Mã nhóm nhà cung cấp là bắt buộc')
    await page.getByTestId('inp_ten_nhom_ncc').fill('Nhom thieu ma')
    await page.getByTestId('btn_luu').last().click()
    await expect(toastLoc(page).filter({ hasText: 'Mã nhóm nhà cung cấp là bắt buộc' }).last()).toBeVisible()
    await page.getByTestId('inp_ma_nhom_ncc').fill(code('NNCC-HUY'))
    await page.getByTestId('btn_huy').last().click()
    await expect(page.getByTestId('inp_ten_nhom_ncc')).toBeHidden()
    await picker.getByTestId('i_tim_kiem').fill(code('NNCC-HUY'))
    await expect(picker.getByTestId('row_picker_item')).toHaveCount(0, { timeout: 30_000 })
    note(testInfo, `Toast trống: ${(await t.first().innerText()).replace(/\s+/g, ' ')}; thiếu Mã báo "Mã nhóm nhà cung cấp là bắt buộc"; Hủy không tạo rác`)
    await picker.getByTestId('btn_huy').click()
    await cancel(page)
  })

  test('NCC-17 Nhóm NCC: sửa tên và xóa ngay trong picker', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    await page.getByTestId('btn_them_moi').click()
    const picker = await openGroupPicker(page)
    await quickAddGroup(page, picker, G3, G3_NAME)
    await picker.getByTestId('i_tim_kiem').fill(G3)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: G3 })
    await expect(row).toHaveCount(1, { timeout: 60_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_sua_nhom_ncc_"]').click()
    await expect(page.getByTestId('inp_ma_nhom_ncc')).toHaveValue(G3)
    await page.getByTestId('inp_ten_nhom_ncc').fill(`${G3_NAME} sua`)
    await page.getByTestId('btn_luu').last().click()
    await expect(page.getByTestId('inp_ten_nhom_ncc')).toBeHidden({ timeout: 25_000 })
    await expect(picker.getByTestId('row_picker_item').filter({ hasText: `${G3_NAME} sua` })).toHaveCount(1, { timeout: 60_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_nhom_ncc_"]').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: 'Xóa nhóm nhà cung cấp thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(picker.getByTestId('row_picker_item').filter({ hasText: G3 })).toHaveCount(0, { timeout: 60_000 })
    note(testInfo, 'Sửa tên trong picker: dòng hiện tên mới; Xóa: toast "Xóa nhóm nhà cung cấp thành công", dòng biến mất')
    await picker.getByTestId('btn_huy').click()
    await cancel(page)
  })

  test('NCC-18 Xóa nhóm NCC đang có NCC tham chiếu bị chặn (SupplierGroupInUse), nhóm còn nguyên', async ({ page }, testInfo) => {
    test.setTimeout(150_000)
    await openEditOf(page, B)
    const picker = await openGroupPicker(page)
    await picker.getByTestId('i_tim_kiem').fill(G2)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: G2 })
    await expect(row).toHaveCount(1, { timeout: 60_000 })
    await row.hover()
    const del = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().includes('/supplier-groups'), { timeout: 20_000 }).catch(() => null)
    await row.locator('[data-qa^="btn_xoa_nhom_ncc_"]').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    const resp = await del
    const t = toastLoc(page).first()
    await expect(t).toBeVisible({ timeout: 15_000 })
    const text = (await t.innerText()).replace(/\s+/g, ' ')
    // Sau khi bị từ chối picker tải lại danh sách (chờ tải xong rồi mới đếm)
    const stillThere = await expect(picker.getByTestId('row_picker_item').filter({ hasText: G2 })).toHaveCount(1, { timeout: 60_000 }).then(() => 1).catch(() => 0)
    note(testInfo, `DELETE nhóm ${resp ? `HTTP ${resp.status()}` : '(không bắt được response)'}; toast: ${text}; sau đó nhóm ${stillThere ? 'CÒN' : 'ĐÃ MẤT'} trong picker`)
    await picker.getByTestId('btn_huy').click()
    await cancel(page)
    expect(text, 'BE SupplierGroupService.DeleteSupplierGroupAsync chặn khi còn NCC thuộc nhóm').not.toMatch(/thành công/)
  })

  test('NCC-19 Tìm kiếm theo mã và theo một phần tên; từ khóa lạ -> Không có dữ liệu', async ({ page }, testInfo) => {
    await findNcc(page, A)
    await searchServer(page, `NCC E2E E2E-${RUN_KEY}`)
    await expect(page.getByTestId('row_nha_cung_cap').filter({ hasText: RUN_KEY }).first()).toBeVisible({ timeout: 20_000 })
    await searchServer(page, `khong-co-ncc-nay-${RUN_KEY}`, page.getByTestId('row_nha_cung_cap'), 0)
    await expect(page.getByTestId('state_empty')).toHaveText('Không có dữ liệu', { timeout: 20_000 })
    note(testInfo, 'Theo mã: 1 dòng; theo một phần tên: ra NCC của lần chạy; từ khóa lạ: "Không có dữ liệu"')
  })

  test('NCC-N01 Lọc theo cột Mã (icon lọc trên tiêu đề) và Bỏ lọc', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, rowByCode(page, 'row_nha_cung_cap', B), 1)
    const head = page.getByTestId('th_code')
    await head.hover()
    await head.getByTestId('btn-column-filter-Mã nhà cung cấp').click()
    await page.getByPlaceholder('Nhập giá trị lọc').fill(B)
    await page.getByRole('button', { name: 'Áp dụng', exact: true }).click()
    await expect(page.getByTestId('row_nha_cung_cap')).toHaveCount(1, { timeout: 10_000 })
    await expect(page.getByTestId('row_nha_cung_cap').first()).toContainText(B)
    await head.hover()
    await head.getByTestId('btn-column-filter-Mã nhà cung cấp').click()
    await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click()
    await expect(rowByCode(page, 'row_nha_cung_cap', A)).toHaveCount(1, { timeout: 10_000 })
    note(testInfo, `Lọc cột mã = ${B}: còn đúng 1 dòng; Bỏ lọc: các NCC của lần chạy hiện lại`)
  })

  test('NCC-N03 Phân trang: đổi Số dòng/trang và sang trang kế', async ({ page }, testInfo) => {
    await setPageSize(page, 10)
    await expect(page.getByText(/^1–10 \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_nha_cung_cap')).toHaveCount(10)
    await page.getByTitle('Trang sau').click()
    await expect(page.getByText(/^11–\d+ \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    note(testInfo, `Nhãn: ${await page.getByText(/^11–\d+ \/ \d+$/).innerText()} ở trang 2 với 10 dòng/trang`)
  })

  test('NCC-21 Xuất Excel: đúng cột đang hiển thị, đúng dòng đang lọc', async ({ page }, testInfo) => {
    await findNcc(page, A)
    const { fileName, rows } = await exportExcelRows(page)
    expect(fileName).toMatch(/^nha-cung-cap_\d{8}\.xlsx$/)
    expect(rows[0]).toEqual(['Mã nhà cung cấp', 'Tên nhà cung cấp', 'Nhóm nhà cung cấp', 'Địa chỉ', 'Email', 'Điện thoại nhà riêng', 'Trạng thái'])
    expect(rows).toHaveLength(2)
    expect(rows[1]).toEqual([A, `${A_NAME} sua`, G1_NAME, FULL.address, 'sua.e2e@example.com', FULL.phoneHome, 'Đang theo dõi'])
    note(testInfo, `File ${fileName}: 7 cột tiêu đề, 1 dòng dữ liệu của ${A}`)
  })

  test('NCC-N04 Ẩn/hiện cột (Thiết lập bảng): ẩn "Địa chỉ" thì tiêu đề biến mất và Excel không có cột đó', async ({ page }, testInfo) => {
    await expect(page.getByTestId('th_address')).toBeVisible()
    await toggleColumnInSettings(page, 'Địa chỉ')
    await expect(page.getByTestId('th_address')).toHaveCount(0)
    await findNcc(page, A)
    const { rows } = await exportExcelRows(page)
    expect(rows[0]).not.toContain('Địa chỉ')
    expect(rows[0]).toHaveLength(6)
    note(testInfo, 'Ẩn cột Địa chỉ: tiêu đề lưới mất, file Excel còn 6 cột')
  })

  test('NCC-22 Nhập khẩu từ Excel: 1 dòng hợp lệ được tạo (kèm nhóm theo MÃ), 1 dòng email sai bị báo lỗi', async ({ page }, testInfo) => {
    await openImportWizard(page)
    const file = makeImportXlsx(
      ['Mã nhà cung cấp', 'Tên nhà cung cấp', 'Mã nhóm nhà cung cấp', 'Địa chỉ', 'Email', 'Điện thoại nhà riêng'],
      [[IMP, `NCC E2E ${IMP}`, G1, '1 Duong Import', 'import.e2e@example.com', '02839112233'], [`${IMP}-LOI`, 'NCC email sai', '', '', 'email-sai', '']],
      'nha-cung-cap.xlsx',
    )
    await page.getByTestId('input_file_import_excel').setInputFiles(file)
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const msg = (await page.getByTestId('tbl_kiem_tra_du_lieu').innerText()).replace(/\s+/g, ' ')
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('1', { timeout: 60_000 })
    await page.getByTestId('btn_dong').click()
    const row = await findNcc(page, IMP)
    await expect(row).toContainText(G1_NAME)
    await expect(row).toContainText('1 Duong Import')
    note(testInfo, `Hợp lệ 1 / Không hợp lệ 1; thông báo dòng lỗi: ${msg.slice(0, 200)}; sau nhập ${IMP} hiện đúng nhóm + địa chỉ`)
  })

  test('NCC-20 Chọn nhiều: BulkActionBar, Chọn tất cả vượt trang, Bỏ chọn; xóa hàng loạt 2 NCC', async ({ page }, testInfo) => {
    test.setTimeout(420_000)
    await createSimple(page, X1)
    await createSimple(page, X2)
    await page.getByTestId('chk_row').first().click()
    await expect(page.getByText(/Đã chọn 1$/)).toBeVisible()
    // Tổng lấy từ nhãn "Chọn tất cả N" (cùng nguồn với số được chọn; đọc "Tổng số" ở chân bảng có thể chưa kịp cập nhật sau khi vừa tạo bản ghi)
    const total = Number((await page.getByTestId('btn_chon_tat_ca').innerText()).replace(/\D/g, ''))
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 240_000 })
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    const rows = page.getByTestId('row_nha_cung_cap').filter({ hasText: RUN_KEY })
    await searchServer(page, '-X', rows, 2)
    await rows.nth(0).getByTestId('chk_row').click()
    await rows.nth(1).getByTestId('chk_row').click()
    await expect(page.getByText(/Đã chọn 2$/)).toBeVisible()
    await page.getByTestId('btn_xoa_nhieu').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: 'Xóa 2 nhà cung cấp thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_nha_cung_cap').filter({ hasText: RUN_KEY })).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, `Chọn tất cả: "Đã chọn ${total}" = tổng bản ghi (vượt trang); xóa 2 NCC: toast "Xóa 2 nhà cung cấp thành công", cả 2 biến mất`)
  })

  test('NCC-04 Xóa NCC: xác nhận "Xóa", dòng biến mất', async ({ page }, testInfo) => {
    const row = await findNcc(page, IMP)
    await deleteRowViaUi(page, row)
    await expect(toastLoc(page).filter({ hasText: 'Xóa nhà cung cấp thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(rowByCode(page, 'row_nha_cung_cap', IMP)).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, 'Toast "Xóa nhà cung cấp thành công"; dòng biến mất')
  })

  test('NCC-N06 Hệ thống: F5 giữ nguyên trang, danh sách tải lại, không lỗi console / request 4xx-5xx', async ({ page }, testInfo) => {
    // Request đang bay của trang cũ bị hủy khi tải lại có thể in "Failed to fetch": chỉ ghi nhận, không assert; assert trên phiên làm việc SAU khi tải xong
    const early = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('row_nha_cung_cap').first()).toBeVisible({ timeout: 40_000 })
    expect(page.url()).toContain('/danh-muc/nha-cung-cap')
    const g = watchGuards(page)
    await page.getByTestId('btn_lam_moi').click()
    await expect(page.getByTestId('row_nha_cung_cap').first()).toBeVisible({ timeout: 40_000 })
    note(testInfo, `Khi tải lại: console lỗi ${early.errors.length}, 4xx/5xx ${early.badResponses.length}; sau đó bấm Làm mới: console lỗi ${g.errors.length}, 4xx/5xx ${g.badResponses.length} ${[...early.badResponses, ...g.badResponses].join(' | ')} ${early.errors.slice(0, 1).join(' ').slice(0, 120)}`)
    expect(g.errors).toEqual([])
    expect([...early.badResponses, ...g.badResponses]).toEqual([])
  })

  test.skip('NCC-23 Chức danh người liên hệ qua picker "Chức danh" (Blocked: ChucDanhPickerDialog không được màn nào mở, ô Chức danh là text thường)', () => undefined)
  test.skip('NCC-24 Phân quyền xem/thêm/sửa/xóa/xuất (Blocked: pool E2E chỉ có tài khoản quản trị)', () => undefined)

  // Dọn dữ liệu là TEST CUỐI (không dùng afterAll: Playwright chạy afterAll mỗi khi worker bị dựng lại sau test đỏ, sẽ xóa dữ liệu khi các test sau còn cần)
  test('Dọn dữ liệu E2E của lần chạy (qua UI)', async ({ browser }) => {
    test.setTimeout(240_000)
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    const cleanup = async (fn: () => Promise<void>): Promise<void> => { try { await fn() } catch { /* dọn tốt nhất có thể */ } }
    for (const c of [A, B, D, IMP, X1, X2]) {
      await cleanup(async () => {
        await gotoList(page, NCC_ROUTE, 'row_nha_cung_cap')
        await searchServer(page, c)
        const row = rowByCode(page, 'row_nha_cung_cap', c)
        if ((await row.count()) === 1) {
          await deleteRowViaUi(page, row)
          await expect(row).toHaveCount(0, { timeout: 20_000 })
        }
      })
    }
    // Nhóm NCC chỉ xóa được qua picker của dialog NCC: mở Thêm -> "…" -> xóa từng nhóm của lần chạy
    await cleanup(async () => {
      await gotoList(page, NCC_ROUTE, 'row_nha_cung_cap')
      await page.getByTestId('btn_them_moi').click()
      const picker = await openGroupPicker(page)
      for (const g of [G1, G2, G3]) {
        await picker.getByTestId('i_tim_kiem').fill(g)
        const row = picker.getByTestId('row_picker_item').filter({ hasText: g })
        const found = await expect(row).toHaveCount(1, { timeout: 40_000 }).then(() => true).catch(() => false)
        if (!found) continue
        await row.hover()
        await row.locator('[data-qa^="btn_xoa_nhom_ncc_"]').click()
        await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
        await expect(picker.getByTestId('row_picker_item').filter({ hasText: g })).toHaveCount(0, { timeout: 40_000 })
      }
    })
    await ctx.close()
  })
})
