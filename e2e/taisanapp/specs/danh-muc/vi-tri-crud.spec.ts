import { expect, test, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE, RUN_ID, deleteAssetByName, ensureManagingUnit, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickCombo, submitCreate } from '../../helpers/taisan'
import {
  applySelectColumnFilter,
  confirmDelete,
  deleteAllMine,
  downloadXlsx,
  makeXlsx,
  openComboRows,
  openImportWizard,
  pickComboKeyword,
  rangeLabel,
  selectOption,
  setColumnVisible,
  setPageSize,
  note,
  textOf,
  toastBy,
  watchGuards,
} from '../../helpers/danh-muc-b'

/**
 * E2E danh mục "Vị trí tài sản" (agent danhmuc-b, tiền tố VTTS). Route: /#/tai-san/danh-muc/vi-tri-tai-san.
 * Bổ sung cho vi-tri-xoa.spec.ts (xóa chặn, dùng API): spec này đi HOÀN TOÀN qua UI.
 *
 * data-qa: page_vi_tri_tai_san, row_vi_tri, link_ten_<id>, btn_sua_/btn_xoa_<id> (hover), btn_them_moi (+ _split, opt_nhap_khau_excel),
 * dialog: inp_ten_vi_tri, inp_ma_vi_tri, cmb_thuoc_vi_tri, chk_quan_ly_tai_san, chk_quan_ly_vat_tu, cmb_don_vi_quan_ly (+ nút "…" -> dlg_picker_don_vi_quan_ly),
 * ta_ghi_chu_vi_tri, btn_luu/btn_huy; toolbar: i_tim_kiem, sel_status, btn_bo_loc, btn_lam_moi, btn_xuat_excel, btn_thiet_lap_bang; bulk: chk_all/chk_row, btn_chon_tat_ca, btn_xoa_nhieu.
 * Bẫy: danh sách tải TOÀN BỘ vị trí 1 lần, tìm kiếm/phân trang phía client (debounce 800 ms); ô "Đơn vị quản lý" chỉ liệt kê phòng ban đã khai báo
 * "Là đơn vị quản lý tài sản" (ensureManagingUnit) - spec chỉ CHỌN đơn vị có sẵn, không đổi cờ đơn vị thật (riêng CCTC-23 đặt/gỡ cờ trên đơn vị E2E của chính lần chạy).
 */
const ROUTE = '/#/tai-san/danh-muc/vi-tri-tai-san'
const CCTC_ROUTE = '/#/tai-san/danh-muc/co-cau-to-chuc'
// Khi gỡ lỗi từng phần: đặt DMB_RUN_ID cố định + DMB_KEEP=1 để dữ liệu giữ lại giữa các lần chạy (lần chạy chính thức không đặt hai biến này)
const RID = process.env.DMB_RUN_ID ?? RUN_ID
const P = `E2E-${RID}-DMBVT`
const code = (n: string): string => `${P}-${n}`
const nameOf = (n: string): string => `Vi tri ${code(n)}`
const assetName = `Tai san ${P}-TS20`

const rows = (page: Page): Locator => page.getByTestId('row_vi_tri')
/** Dòng theo TÊN trong link tên (khớp CHÍNH XÁC): ô "Thuộc" của dòng con cũng chứa tên cha nên không dùng getByText/hasText trên cả dòng */
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const rowByName = (page: Page, name: string): Locator =>
  rows(page).filter({ has: page.locator('[data-qa^="link_ten_"]').filter({ hasText: new RegExp(`^${escapeRe(name)}$`) }) })

async function gotoVT(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_vi_tri_tai_san')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Tổng số:/)).toBeVisible({ timeout: 40_000 })
  await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 40_000 })
}

async function searchAndWait(page: Page, keyword: string, expectName?: string): Promise<void> {
  await page.getByTestId('i_tim_kiem').fill(keyword)
  if (expectName) await expect(rowByName(page, expectName)).toBeVisible({ timeout: 30_000 })
}

interface Loc {
  n: string
  notes?: string
  parentName?: string
  onlyAsset?: boolean
  unitKeyword?: string
}

/** Mở dialog Thêm, điền, Lưu; trả về nhãn "Đơn vị quản lý" đã chọn (dòng đầu của dropdown nếu không chỉ định) */
async function createLoc(page: Page, l: Loc): Promise<string> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_vi_tri')).toBeVisible()
  await page.getByTestId('inp_ten_vi_tri').fill(nameOf(l.n))
  await page.getByTestId('inp_ma_vi_tri').fill(code(l.n))
  if (l.notes) await page.getByTestId('ta_ghi_chu_vi_tri').fill(l.notes)
  if (l.onlyAsset) await page.getByTestId('chk_quan_ly_vat_tu').uncheck()
  if (l.unitKeyword) await pickComboKeyword(page, 'cmb_don_vi_quan_ly', l.unitKeyword)
  else await pickCombo(page, 'cmb_don_vi_quan_ly')
  const unit = ((await page.getByTestId('cmb_don_vi_quan_ly').innerText()) ?? '').trim()
  if (l.parentName) await pickComboKeyword(page, 'cmb_thuoc_vi_tri', l.parentName)
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm vị trí thành công')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByTestId('inp_ten_vi_tri')).toBeHidden({ timeout: 10_000 })
  return unit
}

async function rowAction(page: Page, name: string, prefix: 'btn_sua_' | 'btn_xoa_', waitFor: Locator): Promise<void> {
  const row = rowByName(page, name)
  await expect(async () => {
    await row.hover()
    await row.locator(`[data-qa^="${prefix}"]`).click({ timeout: 4_000 })
    await expect(waitFor).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

const openEdit = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_sua_', page.getByTestId('inp_ten_vi_tri'))
const openDelete = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_xoa_', page.getByRole('alertdialog'))

async function totalRecords(page: Page): Promise<number> {
  return Number((await textOf(page.getByText(/Tổng số:/))).replace(/[^\d]/g, ''))
}


test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  try {
    await ensureManagingUnit(page) // đảm bảo ô "Đơn vị quản lý" có ít nhất 1 đơn vị để chọn
  } finally {
    await ctx.close()
  }
})

test.afterAll(async ({ browser }) => {
  test.setTimeout(300_000)
  if (process.env.DMB_KEEP) return
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  try {
    await deleteAssetByName(page, assetName).catch(() => undefined)
    await gotoVT(page)
    // Xóa nhiều chạy song song nên cha có thể bị chặn lượt đầu (VTTS-N05): lặp vài vòng tới khi hết dòng của lần chạy
    for (let round = 0; round < 4; round++) {
      await page.getByTestId('i_tim_kiem').fill(P)
      if ((await deleteAllMine(page, 'row_vi_tri', P)) === 0) break
      await page.getByTestId('btn_xoa_nhieu').waitFor({ state: 'hidden', timeout: 30_000 }).catch(async () => { await page.getByTestId('btn_bo_chon').click() })
      await page.getByTestId('btn_lam_moi').click()
      await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 40_000 })
    }
  } finally {
    await ctx.close()
  }
})

test.describe('Vị trí tài sản - CRUD qua UI', () => {
  test.describe.configure({ mode: 'serial' })
  let unit = ''
  let unitCode = ''


  test.beforeEach(async ({ page }) => {
    await gotoVT(page)
  })


  test('VTTS-01 Tạo vị trí hợp lệ (mặc định quản lý Tài sản + Vật tư), mở lại so sánh từng field', async ({ page }) => {
    await searchAndWait(page, P)
    await page.getByTestId('btn_them_moi').click()
    // Mặc định: cả 2 phạm vi quản lý được tick
    await expect(page.getByTestId('chk_quan_ly_tai_san')).toBeChecked()
    await expect(page.getByTestId('chk_quan_ly_vat_tu')).toBeChecked()
    await page.getByTestId('btn_huy').click()
    unit = await createLoc(page, { n: '01', notes: 'Ghi chu vi tri E2E' })
    expect(unit.length).toBeGreaterThan(0)
    await searchAndWait(page, P, nameOf('01'))
    const row = rowByName(page, nameOf('01'))
    await expect(row).toContainText(code('01'))
    await expect(row).toContainText('Tất cả')
    await expect(row).toContainText(unit)
    await expect(row).toContainText('Đang theo dõi')
    await row.getByText(nameOf('01'), { exact: true }).click()
    await expect(page.getByText('Sửa vị trí')).toBeVisible()
    await expect(page.getByTestId('inp_ten_vi_tri')).toHaveValue(nameOf('01'))
    await expect(page.getByTestId('inp_ma_vi_tri')).toHaveValue(code('01'))
    await expect(page.getByTestId('ta_ghi_chu_vi_tri')).toHaveValue('Ghi chu vi tri E2E')
    await expect(page.getByTestId('cmb_don_vi_quan_ly')).toContainText(unit)
    await expect(page.getByTestId('cmb_thuoc_vi_tri')).toContainText('Chọn vị trí cha')
    await expect(page.getByTestId('chk_quan_ly_tai_san')).toBeChecked()
    await expect(page.getByTestId('chk_quan_ly_vat_tu')).toBeChecked()
    // Lấy MÃ của đơn vị quản lý (cột đầu của dropdown) để dùng cho file nhập khẩu ở VTTS-18
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('btn_them_moi').click()
    const list = await openComboRows(page, 'cmb_don_vi_quan_ly', unit)
    const firstCell = await textOf(list.filter({ hasText: unit }).first().locator('td').first())
    unitCode = firstCell
    expect(unitCode.length).toBeGreaterThan(0)
    await page.keyboard.press('Escape')
  })

  test('VTTS-02 Sửa tên + ghi chú; khi Sửa khóa checkbox phạm vi quản lý', async ({ page }) => {
    await searchAndWait(page, P, nameOf('01'))
    await openEdit(page, nameOf('01'))
    await expect(page.getByTestId('chk_quan_ly_tai_san')).toBeDisabled()
    await expect(page.getByTestId('chk_quan_ly_vat_tu')).toBeDisabled()
    await page.getByTestId('inp_ten_vi_tri').fill(`${nameOf('01')} sua`)
    await page.getByTestId('ta_ghi_chu_vi_tri').fill('Ghi chu sau khi sua')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Cập nhật vị trí thành công')).toBeVisible({ timeout: 25_000 })
    await searchAndWait(page, P, `${nameOf('01')} sua`)
    await rowByName(page, `${nameOf('01')} sua`).getByText(`${nameOf('01')} sua`, { exact: true }).click()
    await expect(page.getByTestId('inp_ten_vi_tri')).toHaveValue(`${nameOf('01')} sua`)
    await expect(page.getByTestId('ta_ghi_chu_vi_tri')).toHaveValue('Ghi chu sau khi sua')
    await expect(page.getByTestId('inp_ma_vi_tri')).toHaveValue(code('01'))
    await expect(page.getByTestId('cmb_don_vi_quan_ly')).toContainText(unit)
  })

  test('VTTS-04 Bỏ trống bắt buộc: toast nêu Tên/Mã/Đơn vị quản lý, dialog giữ mở', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Tên vị trí là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Mã vị trí là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Đơn vị quản lý là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ten_vi_tri')).toBeVisible()
  })

  test('VTTS-05 Chỉ thiếu Đơn vị quản lý: toast nêu "Đơn vị quản lý"', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_vi_tri').fill(nameOf('05'))
    await page.getByTestId('inp_ma_vi_tri').fill(code('05'))
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Đơn vị quản lý là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Tên vị trí là bắt buộc')).toHaveCount(0)
    await expect(page.getByTestId('inp_ten_vi_tri')).toBeVisible()
  })

  test('VTTS-06 Bỏ cả 2 phạm vi quản lý: "Chọn ít nhất một phạm vi quản lý"', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_vi_tri').fill(nameOf('06'))
    await page.getByTestId('inp_ma_vi_tri').fill(code('06'))
    await pickCombo(page, 'cmb_don_vi_quan_ly')
    await page.getByTestId('chk_quan_ly_tai_san').uncheck()
    await page.getByTestId('chk_quan_ly_vat_tu').uncheck()
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Chọn ít nhất một phạm vi quản lý')).toBeVisible()
    await expect(page.getByTestId('inp_ten_vi_tri')).toBeVisible()
  })

  test('VTTS-07 Phạm vi chỉ "Tài sản": cột Quản lý hiện "Tài sản"', async ({ page }) => {
    await searchAndWait(page, P)
    await createLoc(page, { n: '07', onlyAsset: true })
    await searchAndWait(page, P, nameOf('07'))
    const cells = rowByName(page, nameOf('07')).locator('td[title="Tài sản"]')
    await expect(cells).toHaveCount(1)
    await expect(rowByName(page, nameOf('07')).locator('td[title="Tất cả"]')).toHaveCount(0)
  })

  test('VTTS-08 Độ dài tối đa Mã 50 / Tên 200', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_vi_tri').fill('M'.repeat(60))
    await page.getByTestId('inp_ten_vi_tri').fill('T'.repeat(250))
    await expect(page.getByTestId('inp_ma_vi_tri')).toHaveValue('M'.repeat(50))
    await expect(page.getByTestId('inp_ten_vi_tri')).toHaveValue('T'.repeat(200))
  })

  test('VTTS-09 Chọn Đơn vị quản lý qua picker "…": ô hiện tên đơn vị đã chọn', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('cmb_don_vi_quan_ly').getByTitle('Xem đầy đủ / Tạo mới').click()
    const dlg = page.getByTestId('dlg_picker_don_vi_quan_ly')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 20_000 })
    const target = dlg.getByTestId('row_picker_item').first()
    const rowText = (await target.innerText()) ?? ''
    await target.click()
    await dlg.getByTestId('btn_xac_nhan_chon').click()
    await expect(dlg).toBeHidden()
    const shown = ((await page.getByTestId('cmb_don_vi_quan_ly').innerText()) ?? '').trim()
    expect(shown.length).toBeGreaterThan(0)
    expect(shown).not.toContain('Chọn đơn vị quản lý')
    expect(rowText).toContain(shown) // ô hiện đúng tên đơn vị của dòng đã chọn
  })

  test('VTTS-10 Trùng mã vị trí: báo lỗi, dialog giữ mở, không có bản ghi thứ 2', async ({ page }) => {
    await searchAndWait(page, P, `${nameOf('01')} sua`)
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_vi_tri').fill(`${nameOf('01')} trung`)
    await page.getByTestId('inp_ma_vi_tri').fill(code('01'))
    await pickCombo(page, 'cmb_don_vi_quan_ly')
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText(/đã tồn tại|đã được sử dụng|trùng/i).first()).toBeVisible({ timeout: 20_000 })
    note(`Thông báo: "${await textOf(page.getByText(/đã tồn tại|đã được sử dụng|trùng/i))}"`)
    await expect(page.getByTestId('inp_ten_vi_tri')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('btn_lam_moi').click()
    await searchAndWait(page, code('01'), `${nameOf('01')} sua`)
    await expect(rows(page).filter({ hasText: `${nameOf('01')} trung` })).toHaveCount(0)
    await expect(rows(page).filter({ hasText: code('01') })).toHaveCount(1)
  })

  test('VTTS-11 Hủy giữa chừng không tạo rác; mở lại form trống', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_vi_tri').fill(nameOf('11'))
    await page.getByTestId('inp_ma_vi_tri').fill(code('11'))
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ten_vi_tri')).toBeHidden()
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ten_vi_tri')).toHaveValue('')
    await expect(page.getByTestId('inp_ma_vi_tri')).toHaveValue('')
    await page.getByTestId('btn_huy').click()
    await searchAndWait(page, code('11'))
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('VTTS-12 Cây cha-con: gán vị trí cha, xóa cha khi còn con bị chặn (toast), xóa con rồi xóa cha được', async ({ page }) => {
    await searchAndWait(page, P)
    await createLoc(page, { n: '12P' })
    await createLoc(page, { n: '12C', parentName: nameOf('12P') })
    await searchAndWait(page, `${P}-12`, nameOf('12C'))
    // Cột "Thuộc" của dòng con: BE/FE hiển thị ĐƯỜNG DẪN "Cha / Con" (fullPath của chính vị trí) chứ không chỉ tên cha - xem câu hỏi gửi BA
    await expect(rowByName(page, nameOf('12C')).locator(`td[title^="${nameOf('12P')} /"]`)).toHaveCount(1)
    note(`Cột Thuộc của vị trí con hiển thị: "${(await rowByName(page, nameOf('12C')).locator('td').nth(4).getAttribute('title')) ?? ''}"`)
    await expect(rowByName(page, nameOf('12P')).locator('[data-qa^="btn_toggle_"]')).toHaveCount(1)
    await rowByName(page, nameOf('12C')).getByText(nameOf('12C'), { exact: true }).click()
    await expect(page.getByTestId('cmb_thuoc_vi_tri')).toContainText(nameOf('12P'))
    await page.getByTestId('btn_huy').click()
    // Xóa cha khi còn con: bị chặn bằng toast ngắn, không còn hộp thoại
    await openDelete(page, nameOf('12P'))
    await confirmDelete(page)
    await expect(toastBy(page, 'Không thể xóa')).toBeVisible({ timeout: 20_000 })
    note(`Toast: "${await textOf(toastBy(page, 'Không thể xóa'))}"`)
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(rowByName(page, nameOf('12P'))).toHaveCount(1)
    // Xóa con rồi xóa cha
    await openDelete(page, nameOf('12C'))
    await confirmDelete(page)
    await expect(rowByName(page, nameOf('12C'))).toHaveCount(0, { timeout: 20_000 })
    await openDelete(page, nameOf('12P'))
    await confirmDelete(page)
    await expect(rowByName(page, nameOf('12P'))).toHaveCount(0, { timeout: 20_000 })
  })

  test('VTTS-13 Tìm kiếm theo mã; từ khóa lạ -> "Không có dữ liệu"; xóa từ khóa có dòng lại', async ({ page }) => {
    await searchAndWait(page, code('07'), nameOf('07'))
    await page.getByTestId('i_tim_kiem').fill(`khong-co-${RID}`)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('i_tim_kiem').fill('')
    await expect(rows(page).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('state_empty')).toHaveCount(0)
  })

  test('VTTS-14 Bộ lọc trạng thái: vị trí mới (Đang theo dõi) chỉ hiện ở "Đang theo dõi"', async ({ page }) => {
    await searchAndWait(page, P, nameOf('07'))
    await selectOption(page, 'sel_status', 'Ngừng theo dõi')
    await expect(rowByName(page, nameOf('07'))).toHaveCount(0)
    await selectOption(page, 'sel_status', 'Đang theo dõi')
    await expect(rowByName(page, nameOf('07'))).toBeVisible()
  })

  test('VTTS-15 Chọn nhiều + xóa hàng loạt 2 vị trí độc lập', async ({ page }) => {
    await searchAndWait(page, P)
    await createLoc(page, { n: '15A' })
    await createLoc(page, { n: '15B' })
    await searchAndWait(page, `${P}-15`, nameOf('15B'))
    await rowByName(page, nameOf('15A')).getByTestId('chk_row').check()
    await rowByName(page, nameOf('15B')).getByTestId('chk_row').check()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)
    await expect(toastBy(page, 'Xóa 2 vị trí thành công')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('Đã chọn')).toHaveCount(0)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('VTTS-16 Xuất Excel đúng cột đang hiển thị và dòng đang lọc', async ({ page }) => {
    await searchAndWait(page, P, `${nameOf('01')} sua`)
    const { filename, rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(filename).toMatch(/^vi-tri-tai-san_\d{8}\.xlsx$/)
    expect(data[0]).toEqual(['Tên vị trí', 'Mã vị trí', 'Quản lý', 'Thuộc', 'Đơn vị quản lý', 'Trạng thái'])
    const line = data.find(r => r[1] === code('01'))
    expect(line, 'không thấy vị trí 01 trong file').toBeTruthy()
    expect(line![0]).toBe(`${nameOf('01')} sua`)
    expect(line![2]).toBe('Tất cả')
    expect(line![4]).toBe(unit)
    expect(line![5]).toBe('Đang theo dõi')
    expect(data.slice(1).every(r => r[1].startsWith(P))).toBe(true)
  })

  test('VTTS-17 Nhập khẩu từ Excel: mở wizard từ mũi tên cạnh nút Thêm', async ({ page }) => {
    await openImportWizard(page)
    await expect(page.getByText('Nhập khẩu Vị trí tài sản từ Excel')).toBeVisible()
    await expect(page.getByTestId('txt_dinh_dang_file')).toContainText('500 dòng')
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeHidden()
  })

  test('VTTS-18 Nhập khẩu: dòng đúng tạo được (cha-con theo mã), dòng sai mã đơn vị / trùng mã báo lỗi rõ', async ({ page }) => {
    expect(unitCode, 'cần mã đơn vị quản lý đọc ở VTTS-01').not.toBe('')
    const HEAD = ['Mã vị trí', 'Tên vị trí', 'Thuộc', 'Mã đơn vị quản lý']
    await openImportWizard(page)
    await page.getByTestId('input_file_import_excel').setInputFiles(makeXlsx(HEAD, [
      [code('IMP1'), nameOf('IMP1'), '', unitCode],
      [code('IMP2'), nameOf('IMP2'), code('IMP1'), unitCode],
      [code('IMP3'), nameOf('IMP3'), '', 'KHONGCO-DV'],
      [code('01').toLowerCase(), nameOf('IMP4'), '', unitCode],
    ]))
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(2\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('này đã tồn tại') // trùng mã (không phân biệt hoa/thường)
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('2', { timeout: 60_000 })
    await page.getByTestId('btn_dong').click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeHidden()
    await searchAndWait(page, `${P}-IMP`, nameOf('IMP2'))
    await expect(rowByName(page, nameOf('IMP1'))).toBeVisible()
    await expect(rowByName(page, nameOf('IMP2')).locator(`td[title^="${nameOf('IMP1')} /"]`)).toHaveCount(1) // IMP2 thuộc IMP1 (Thuộc hiện đường dẫn "Cha / Con")
    await expect(rows(page).filter({ hasText: nameOf('IMP3') })).toHaveCount(0)
  })

  test('VTTS-19 Đổi trạng thái sang "Ngừng theo dõi": dialog Sửa không có ô Trạng thái (thiết kế khớp MISA)', async ({ page }) => {
    await searchAndWait(page, P, `${nameOf('01')} sua`)
    await openEdit(page, `${nameOf('01')} sua`)
    await expect(page.getByTestId('btn_luu')).toBeVisible()
    await expect(page.getByRole('dialog').getByText('Trạng thái')).toHaveCount(0)
    await expect(page.getByRole('dialog').getByText('Ngừng theo dõi')).toHaveCount(0)
  })

  test('VTTS-20 Xóa vị trí đang có tài sản bị chặn kèm lý do; xóa tài sản rồi xóa vị trí được', async ({ page }) => {
    test.setTimeout(240_000)
    await searchAndWait(page, P)
    await createLoc(page, { n: '20' })
    // Tạo tài sản gắn vào vị trí này (tên/loại/đơn vị/người quản lý lấy mặc định, vị trí chọn theo từ khóa)
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, assetName, { skip: ['location'] })
    await pickComboKeyword(page, 'cmb_locationId', nameOf('20'))
    await submitCreate(page)
    await gotoVT(page)
    await searchAndWait(page, code('20'), nameOf('20'))
    await openDelete(page, nameOf('20'))
    await confirmDelete(page)
    const err = toastBy(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(/tài sản/i)
    note(`Toast: "${await textOf(err)}"`)
    await expect(rowByName(page, nameOf('20'))).toHaveCount(1)
    await deleteAssetByName(page, assetName)
    await gotoVT(page)
    await searchAndWait(page, code('20'), nameOf('20'))
    await openDelete(page, nameOf('20'))
    await confirmDelete(page)
    await expect(rowByName(page, nameOf('20'))).toHaveCount(0, { timeout: 20_000 })
  })

  test('VTTS-N01 Chọn tất cả kết quả lọc: "Chọn tất cả N" rồi Bỏ chọn', async ({ page }) => {
    await searchAndWait(page, P, nameOf('07'))
    const total = await rows(page).count()
    await rows(page).first().getByTestId('chk_row').check()
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible()
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
  })

  test('VTTS-N02 Lọc theo cột Trạng thái (icon lọc trên header) và Bộ lọc > Đơn vị quản lý', async ({ page }) => {
    await searchAndWait(page, P, nameOf('07'))
    await applySelectColumnFilter(page, 'isActive', 'Trạng thái', 'Ngừng theo dõi')
    await expect(rowByName(page, nameOf('07'))).toHaveCount(0)
    await applySelectColumnFilter(page, 'isActive', 'Trạng thái', 'Đang theo dõi')
    await expect(rowByName(page, nameOf('07'))).toBeVisible()
    // Bộ lọc > Đơn vị quản lý: tick đúng đơn vị của vị trí 07 -> vị trí 07 còn lại
    await page.getByTestId('btn_bo_loc').click()
    const unitBox = page.locator('label').filter({ hasText: unit }).first().locator('[role="checkbox"]')
    await expect(unitBox, `Bộ lọc không liệt kê đơn vị quản lý "${unit}"`).toBeVisible({ timeout: 20_000 })
    await unitBox.click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(rowByName(page, nameOf('07'))).toBeVisible()
  })

  test('VTTS-N03 Ẩn cột "Mã vị trí" bằng Thiết lập bảng: biến khỏi lưới và khỏi file Excel; hiện lại được', async ({ page }) => {
    await searchAndWait(page, P, nameOf('07'))
    await expect(page.getByTestId('th_locationCode')).toBeVisible()
    await setColumnVisible(page, 'Mã vị trí', false)
    await expect(page.getByTestId('th_locationCode')).toHaveCount(0)
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(data[0]).not.toContain('Mã vị trí')
    expect(data[0]).toContain('Tên vị trí')
    await setColumnVisible(page, 'Mã vị trí', true)
    await expect(page.getByTestId('th_locationCode')).toBeVisible()
  })

  test('VTTS-N04 Phân trang: 20 dòng/trang, trang sau/trước, đổi số dòng', async ({ page }) => {
    const total = await totalRecords(page)
    expect(total).toBeGreaterThan(20)
    await expect(rangeLabel(page)).toContainText(`1–20 / ${total}`)
    await expect(rows(page)).toHaveCount(20)
    await page.getByTitle('Trang sau').click()
    await expect(rangeLabel(page)).toContainText(/21–\d+ \/ /)
    await page.getByTitle('Trang trước').click()
    await expect(rangeLabel(page)).toContainText(`1–20 / ${total}`)
    await setPageSize(page, 50)
    await expect(rangeLabel(page)).toContainText(`1–${Math.min(50, total)} / ${total}`)
  })

  test('VTTS-N07 Hệ thống: tải trang + F5 không lỗi console, không request 4xx/5xx', async ({ page }) => {
    await page.waitForLoadState('networkidle') // chờ lưới nạp xong, tránh bắt lỗi do request dở dang bị hủy khi F5
    const guards = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('page_vi_tri_tai_san')).toBeVisible({ timeout: 30_000 })
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
    await page.waitForLoadState('networkidle')
    expect(guards.badResponses, guards.badResponses.join('\n')).toEqual([])
    expect(guards.errors.filter(e => !/favicon|ResizeObserver/i.test(e)), guards.errors.join('\n')).toEqual([])
  })

  test('CCTC-23 Xóa đơn vị đang là đơn vị quản lý của Vị trí: bị chặn nêu "vị trí"; gỡ vị trí rồi xóa được', async ({ page }) => {
    test.setTimeout(240_000)
    const dCode = code('D23')
    const dName = `Phong ban ${dCode}`
    const rowsCC = page.getByTestId('row_co_cau_to_chuc')
    const rowDept = (): Locator => rowsCC.filter({ has: page.getByText(dCode, { exact: true }) })
    const flagDialog = async (tick: boolean): Promise<void> => {
      await page.getByTestId('btn_phan_cap_quan_ly').click()
      const dlg = page.getByTestId('dlg_quan_ly_tai_san')
      await expect(dlg.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 30_000 })
      await dlg.getByTestId('i_tim_kiem').fill(dCode)
      const row = dlg.getByTestId('row_picker_item').filter({ hasText: dCode })
      await expect(row).toHaveCount(1, { timeout: 20_000 })
      if (tick) await row.getByRole('checkbox').check()
      else await row.getByRole('checkbox').uncheck()
      await dlg.getByTestId('btn_dat_lam_don_vi_quan_ly').click()
      await expect(toastBy(page, 'Đặt đơn vị quản lý tài sản thành công')).toBeVisible({ timeout: 30_000 })
      await expect(dlg).toBeHidden()
    }
    const gotoCC = async (): Promise<void> => {
      await page.goto(CCTC_ROUTE)
      await expect(rowsCC.first()).toBeVisible({ timeout: 60_000 })
      await page.getByTestId('i_tim_kiem').fill(dCode)
    }
    // 1) tạo đơn vị E2E, 2) đánh dấu đơn vị quản lý (cửa sổ ngắn), 3) tạo vị trí dùng đơn vị này, 4) gỡ cờ
    await gotoCC()
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_phong_ban').fill(dCode)
    await page.getByTestId('inp_ten_phong_ban').fill(dName)
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Thêm phòng ban thành công')).toBeVisible({ timeout: 25_000 })
    await expect(rowDept()).toBeVisible({ timeout: 30_000 })
    let flagged = false
    try {
      await flagDialog(true)
      flagged = true
      await page.goto(ROUTE)
      await expect(page.getByTestId('page_vi_tri_tai_san')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByText(/Tổng số:/)).toBeVisible({ timeout: 30_000 })
      await page.getByTestId('btn_them_moi').click()
      await page.getByTestId('inp_ten_vi_tri').fill(nameOf('23'))
      await page.getByTestId('inp_ma_vi_tri').fill(code('23'))
      await pickComboKeyword(page, 'cmb_don_vi_quan_ly', dCode)
      await page.getByTestId('btn_luu').click()
      await expect(toastBy(page, 'Thêm vị trí thành công')).toBeVisible({ timeout: 25_000 })
    } finally {
      if (flagged) {
        await gotoCC()
        await expect(rowDept()).toBeVisible({ timeout: 30_000 })
        await flagDialog(false)
      }
    }
    // 5) xóa đơn vị khi vị trí còn dùng nó: bị chặn
    await gotoCC()
    await expect(rowDept()).toBeVisible({ timeout: 30_000 })
    const delDept = async (): Promise<void> => {
      await expect(async () => {
        await rowDept().hover()
        await rowDept().locator('[data-qa^="btn_xoa_"]').click({ timeout: 4_000 })
        await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 4_000 })
      }).toPass({ timeout: 30_000 })
      await confirmDelete(page)
    }
    await delDept()
    const err = toastBy(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(/vị trí/i)
    note(`Toast: "${await textOf(err)}"`)
    await expect(rowDept()).toHaveCount(1)
    // 6) xóa vị trí rồi xóa lại đơn vị
    await page.goto(ROUTE)
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
    await searchAndWait(page, code('23'), nameOf('23'))
    await openDelete(page, nameOf('23'))
    await confirmDelete(page)
    await expect(rowByName(page, nameOf('23'))).toHaveCount(0, { timeout: 20_000 })
    await gotoCC()
    await expect(rowDept()).toBeVisible({ timeout: 30_000 })
    await delDept()
    await expect(toastBy(page, 'Xóa đơn vị thành công')).toBeVisible({ timeout: 25_000 })
    await expect(rowDept()).toHaveCount(0, { timeout: 20_000 })
  })

})

// Case đã biết là Fail (lỗi sản phẩm / giả định chưa chốt): describe RIÊNG, chạy độc lập để không làm các case khác bị bỏ qua
test.describe('Vị trí tài sản - lỗi đã biết', () => {
  test.describe.configure({ mode: 'default' })
  test.beforeEach(async ({ page }) => {
    await gotoVT(page)
  })


  test('VTTS-N06 Phím tắt danh sách: Insert mở dialog Thêm mới (CLAUDE.md mục 4.6)', async ({ page }) => {
    await page.getByRole('heading', { name: 'Vị trí tài sản' }).click()
    await page.keyboard.press('Insert')
    await expect(page.getByTestId('inp_ten_vi_tri'), 'phím tắt Insert không mở dialog Thêm mới').toBeVisible({ timeout: 5_000 })
  })

  test('VTTS-N05 Xóa hàng loạt cha + con chọn CÙNG lúc: cả hai xóa được (con xóa trước cha)', async ({ page }) => {
    await searchAndWait(page, P)
    await createLoc(page, { n: '30P' })
    await createLoc(page, { n: '30C', parentName: nameOf('30P') })
    await searchAndWait(page, `${P}-30`, nameOf('30C'))
    await rowByName(page, nameOf('30P')).getByTestId('chk_row').check()
    await rowByName(page, nameOf('30C')).getByTestId('chk_row').check()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)
    await expect(toastBy(page, /Xóa .*(thành công|mục)/)).toBeVisible({ timeout: 30_000 })
    note(`Toast kết quả xóa hàng loạt cha+con: "${await textOf(toastBy(page, /Xóa/))}"`)
    await expect(toastBy(page, 'Xóa 2 vị trí thành công'), 'Xóa hàng loạt cha+con phải thành công cả 2 (xử lý con trước cha như màn Cơ cấu tổ chức)').toBeVisible()
    await page.getByTestId('btn_lam_moi').click()
    await searchAndWait(page, `${P}-30`)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 30_000 })
  })

  test('VTTS-N08 Sau khi mở rồi đóng wizard Nhập khẩu, trang vẫn tương tác được (không kẹt pointer-events)', async ({ page }) => {
    await openImportWizard(page)
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeHidden()
    const pe = await page.evaluate(() => getComputedStyle(document.body).pointerEvents)
    note(`Sau khi đóng wizard: body pointer-events = ${pe}`)
    await page.getByTestId('btn_them_moi').click({ timeout: 5_000 })
    await expect(page.getByTestId('inp_ten_vi_tri')).toBeVisible()
  })

})
