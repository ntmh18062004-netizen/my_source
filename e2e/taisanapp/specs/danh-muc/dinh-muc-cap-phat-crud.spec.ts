import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE, RUN_ID, createAssetType, deleteAssetType } from '../../helpers/taisan'
import {
  cancelDelete,
  confirmDelete,
  deleteAllMine,
  downloadXlsx,
  makeXlsx,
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
  urlHas,
} from '../../helpers/danh-muc-b'

/**
 * E2E danh mục "Định mức cấp phát" (agent danhmuc-b, tiền tố DMCP). Route: /#/tai-san/danh-muc/dinh-muc-cap-phat.
 * Dialog Thêm/Sửa là FULL MÀN HÌNH (dlg_dinh_muc_cap_phat): 2 loại định mức (Vị trí công việc / Vị trí sử dụng), bảng dòng "Thông tin định mức"
 * (cmb_loai_tai_san_<i>, inp_so_luong_<i>, inp_ghi_chu_dong_<i>, btn_them_dong, btn_chon_nhanh -> dlg_chon_nhanh_loai_tai_san).
 * Dữ liệu nền (đơn vị công tác, vị trí công việc, loại tài sản) TỰ TẠO qua UI ở beforeAll và dọn ở afterAll.
 *
 * data-qa: page_dinh_muc_cap_phat, row_dinh_muc_cap_phat, link_ten_<id>, btn_sua_/btn_xoa_<id> (hover), btn_them_moi (+ _split, opt_nhap_khau_excel);
 * dialog: radio_loai_dinh_muc (radio_vi_tri_cong_viec / radio_vi_tri_su_dung), cmb_don_vi_cong_tac, cmb_ma_vi_tri_cong_viec, inp_ten_vi_tri_cong_viec (khóa),
 * cmb_nhom_vi_tri_su_dung, inp_ten_dinh_muc, ta_mo_ta_dinh_muc, sel_trang_thai, btn_huy/btn_luu_va_them_moi/btn_luu/btn_dong; toolbar: i_tim_kiem (server), sel_status, btn_bo_loc (chk_loai_dm_*), ...
 * Bẫy: BE KHÔNG kiểm trùng định mức (cùng đơn vị + vị trí) và dòng trùng loại tài sản chỉ bị BE từ chối; "SL tài sản định mức" ở lưới là số header luôn = 1 (không phải số lượng dòng).
 */
const ROUTE = '/#/tai-san/danh-muc/dinh-muc-cap-phat'
const CCTC_ROUTE = '/#/tai-san/danh-muc/co-cau-to-chuc'
const VTCV_ROUTE = '/#/tai-san/danh-muc/vi-tri-cong-viec'
// Khi gỡ lỗi từng phần: đặt DMB_RUN_ID cố định + DMB_KEEP=1 để dữ liệu giữ lại giữa các lần chạy (lần chạy chính thức không đặt hai biến này)
const RID = process.env.DMB_RUN_ID ?? RUN_ID
const P = `E2E-${RID}-DMBDM`
const normName = (n: string): string => `Dinh muc ${P}-${n}`
const DEPT = `${P}-PD`
const POS = `${P}-PV`
const T1 = `${P}-T1`
const T2 = `${P}-T2`
const T3 = `${P}-T3`
const T4 = `${P}-T4`
const GRP = `${P}-G1`
const grpName = `Nhom vi tri ${GRP}`

const rows = (page: Page): Locator => page.getByTestId('row_dinh_muc_cap_phat')
const rowByName = (page: Page, name: string): Locator => rows(page).filter({ hasText: name })

async function gotoDM(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_dinh_muc_cap_phat')).toBeVisible({ timeout: 30_000 })
  await expect(rows(page).first().or(page.getByTestId('state_empty'))).toBeVisible({ timeout: 40_000 })
}

async function searchServer(page: Page, keyword: string): Promise<void> {
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && urlHas(r.url(), keyword), { timeout: 25_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await resp
  await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 20_000 })
}

const dlg = (page: Page): Locator => page.getByTestId('dlg_dinh_muc_cap_phat')

async function openAddNorm(page: Page): Promise<void> {
  await page.getByTestId('btn_them_moi').click()
  await expect(dlg(page)).toBeVisible()
  await expect(page.getByTestId('inp_ten_dinh_muc')).toBeVisible()
}

interface Line {
  type: string
  qty?: number
  note?: string
}

async function addLine(page: Page, idx: number, l: Line): Promise<void> {
  await page.getByTestId('btn_them_dong').click()
  await pickComboKeyword(page, `cmb_loai_tai_san_${idx}`, l.type)
  if (l.qty !== undefined) await page.getByTestId(`inp_so_luong_${idx}`).fill(String(l.qty))
  if (l.note) await page.getByTestId(`inp_ghi_chu_dong_${idx}`).fill(l.note)
}

interface Norm {
  n: string
  usage?: boolean // true = loại Vị trí sử dụng (chọn nhóm GRP)
  dept?: string
  desc?: string
  lines: Line[]
}

async function fillNorm(page: Page, m: Norm): Promise<void> {
  if (m.usage) await page.getByTestId('radio_vi_tri_su_dung').click()
  await pickComboKeyword(page, 'cmb_don_vi_cong_tac', m.dept ?? DEPT)
  if (m.usage) await pickComboKeyword(page, 'cmb_nhom_vi_tri_su_dung', GRP)
  else await pickComboKeyword(page, 'cmb_ma_vi_tri_cong_viec', POS)
  await page.getByTestId('inp_ten_dinh_muc').fill(normName(m.n))
  if (m.desc) await page.getByTestId('ta_mo_ta_dinh_muc').fill(m.desc)
  for (let i = 0; i < m.lines.length; i++) await addLine(page, i, m.lines[i])
}

/** Tạo định mức qua dialog và lưu (dialog đóng, toast thành công) */
async function createNorm(page: Page, m: Norm): Promise<void> {
  await openAddNorm(page)
  await fillNorm(page, m)
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm định mức cấp phát thành công')).toBeVisible({ timeout: 30_000 })
  await expect(dlg(page)).toBeHidden({ timeout: 15_000 })
}

async function rowAction(page: Page, name: string, prefix: 'btn_sua_' | 'btn_xoa_', waitFor: Locator): Promise<void> {
  const row = rowByName(page, name)
  await expect(async () => {
    await row.hover()
    await row.locator(`[data-qa^="${prefix}"]`).click({ timeout: 4_000 })
    await expect(waitFor).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

const openEditNorm = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_sua_', page.getByText('Sửa định mức cấp phát'))
const openDeleteNorm = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_xoa_', page.getByRole('alertdialog'))

/** Thông tin nền do spec tự tạo qua UI */
async function createDept(page: Page, code: string): Promise<void> {
  await page.goto(CCTC_ROUTE)
  await expect(page.getByTestId('row_co_cau_to_chuc').first()).toBeVisible({ timeout: 60_000 })
  await page.getByTestId('btn_them_moi').click()
  await page.getByTestId('inp_ma_phong_ban').fill(code)
  await page.getByTestId('inp_ten_phong_ban').fill(`Phong ban ${code}`)
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm phòng ban thành công')).toBeVisible({ timeout: 25_000 })
}

async function createPosition(page: Page, code: string): Promise<void> {
  await page.goto(VTCV_ROUTE)
  await expect(page.getByTestId('row_vi_tri_cong_viec').first()).toBeVisible({ timeout: 40_000 })
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).not.toHaveValue('', { timeout: 20_000 })
  await page.getByTestId('inp_ma_vi_tri_cong_viec').fill(code)
  await page.getByTestId('inp_ten_vi_tri_cong_viec').fill(`Vi tri cong viec ${code}`)
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm vị trí công việc thành công')).toBeVisible({ timeout: 25_000 })
}

/** Xóa mọi bản ghi E2E của lần chạy ở 1 danh mục (tìm theo tiền tố, chọn tất cả, xóa nhiều) - trả về true nếu có dữ liệu để xóa */
async function bulkDeleteByPrefix(page: Page, route: string, rowQa: string, searchWait: 'client' | 'server', doneToast: RegExp): Promise<void> {
  await page.goto(route)
  await expect(page.getByTestId(rowQa).first().or(page.getByTestId('state_empty'))).toBeVisible({ timeout: 60_000 })
  if (searchWait === 'server') await searchServer(page, P)
  else await page.getByTestId('i_tim_kiem').fill(P)
  void doneToast
  await deleteAllMine(page, rowQa, P)
}

async function cleanupAll(browser: Browser): Promise<void> {
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  try {
    await bulkDeleteByPrefix(page, ROUTE, 'row_dinh_muc_cap_phat', 'server', /Xóa .*định mức cấp phát thành công|không xóa được|thất bại/)
    await bulkDeleteByPrefix(page, VTCV_ROUTE, 'row_vi_tri_cong_viec', 'server', /Xóa .*vị trí công việc thành công|không xóa được/)
    await bulkDeleteByPrefix(page, CCTC_ROUTE, 'row_co_cau_to_chuc', 'client', /Xóa .*đơn vị|không xóa được/)
    for (const t of [T1, T2, T3, T4]) await deleteAssetType(page, t).catch(() => undefined)
    // Nhóm vị trí sử dụng: xóa trong picker
    await page.goto(ROUTE)
    await expect(page.getByTestId('page_dinh_muc_cap_phat')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('radio_vi_tri_su_dung').click()
    await page.getByTestId('cmb_nhom_vi_tri_su_dung').getByTitle('Xem đầy đủ / Tạo mới').click()
    const picker = page.getByTestId('dlg_picker_nhom_vtsd')
    await expect(picker).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(P)
    for (let guard = 0; guard < 4; guard++) {
      const r = picker.getByTestId('row_picker_item').filter({ hasText: P }).first()
      if (!(await r.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true).catch(() => false))) break
      await r.hover()
      await r.locator('[data-qa^="btn_xoa_nhom_vtsd_"]').click()
      await confirmDelete(page)
      await expect(toastBy(page, 'Xóa nhóm vị trí sử dụng thành công')).toBeVisible({ timeout: 20_000 })
    }
  } finally {
    await ctx.close()
  }
}


test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000)
  if (process.env.DMB_SKIP_SETUP) return
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  try {
    await createDept(page, DEPT)
    await createPosition(page, POS)
    for (const t of [T1, T2]) {
      await page.goto('about:blank') // nạp mới trang Loại tài sản mỗi lần (tạo liên tiếp trên cùng 1 trang làm combobox Nhóm tài sản mở hỏng)
      await createAssetType(page, t, 'quantity')
    }
  } finally {
    await ctx.close()
  }
})

test.afterAll(async ({ browser }) => {
  test.setTimeout(300_000)
  if (process.env.DMB_KEEP) return
  await cleanupAll(browser)
})

test.describe('Định mức cấp phát - CRUD qua UI', () => {
  test.describe.configure({ mode: 'serial' })

  test.beforeEach(async ({ page }) => {
    await gotoDM(page)
  })


  test('DMCP-01 Tạo theo Vị trí công việc, mở lại so sánh từng field và dòng định mức', async ({ page }) => {
    await searchServer(page, P)
    await createNorm(page, { n: '01', desc: 'Mo ta dinh muc E2E', lines: [{ type: T1, qty: 3, note: 'Ghi chu dong E2E' }] })
    await searchServer(page, normName('01'))
    const row = rowByName(page, normName('01'))
    await expect(row).toBeVisible({ timeout: 20_000 })
    await expect(row).toContainText(POS)
    await expect(row).toContainText(`Vi tri cong viec ${POS}`)
    await expect(row).toContainText(`Phong ban ${DEPT}`)
    await expect(row).toContainText('Vị trí công việc')
    await expect(row).toContainText('Đang theo dõi')
    await row.locator('[data-qa^="link_ten_"]').click()
    await expect(page.getByText('Sửa định mức cấp phát')).toBeVisible()
    await expect(page.getByTestId('inp_ten_dinh_muc')).toHaveValue(normName('01'))
    await expect(page.getByTestId('cmb_don_vi_cong_tac')).toContainText(`Phong ban ${DEPT}`)
    await expect(page.getByTestId('cmb_ma_vi_tri_cong_viec')).toContainText(POS)
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue(`Vi tri cong viec ${POS}`)
    await expect(page.getByTestId('ta_mo_ta_dinh_muc')).toHaveValue('Mo ta dinh muc E2E')
    await expect(page.getByTestId('sel_trang_thai')).toContainText('Đang theo dõi')
    await expect(page.getByTestId('cmb_loai_tai_san_0')).toContainText(T1)
    await expect(page.getByTestId('inp_so_luong_0')).toHaveValue('3')
    await expect(page.getByTestId('inp_ghi_chu_dong_0')).toHaveValue('Ghi chu dong E2E')
    await expect(page.getByTestId('cmb_loai_tai_san_1')).toHaveCount(0) // đúng 1 dòng
  })

  test('DMCP-02 Sửa: khóa loại định mức/đơn vị/vị trí/loại tài sản; đổi tên, SL, trạng thái rồi mở lại', async ({ page }) => {
    await searchServer(page, normName('01'))
    await openEditNorm(page, normName('01'))
    await expect(page.getByTestId('inp_ten_dinh_muc')).toHaveValue(normName('01'))
    await expect(page.getByTestId('radio_vi_tri_cong_viec')).toBeDisabled()
    await expect(page.getByTestId('radio_vi_tri_su_dung')).toBeDisabled()
    await expect(page.getByTestId('btn_chon_nhanh')).toHaveCount(0)
    await expect(page.getByTestId('btn_them_dong')).toHaveCount(0)
    await expect(page.getByTestId('cmb_don_vi_cong_tac').locator('button').first()).toBeDisabled()
    await page.getByTestId('inp_ten_dinh_muc').fill(`${normName('01')} sua`)
    await page.getByTestId('inp_so_luong_0').fill('7')
    await selectOption(page, 'sel_trang_thai', 'Ngừng theo dõi')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Cập nhật định mức cấp phát thành công')).toBeVisible({ timeout: 30_000 })
    await expect(dlg(page)).toBeHidden({ timeout: 15_000 })
    await searchServer(page, `${normName('01')} sua`)
    await expect(rowByName(page, `${normName('01')} sua`)).toContainText('Ngừng theo dõi', { timeout: 20_000 })
    await openEditNorm(page, `${normName('01')} sua`)
    await expect(page.getByTestId('inp_so_luong_0')).toHaveValue('7')
    await expect(page.getByTestId('inp_ghi_chu_dong_0')).toHaveValue('Ghi chu dong E2E') // không đổi ghi chú
    await expect(page.getByTestId('cmb_loai_tai_san_0')).toContainText(T1)
    await expect(page.getByTestId('sel_trang_thai')).toContainText('Ngừng theo dõi')
    await expect(page.getByTestId('ta_mo_ta_dinh_muc')).toHaveValue('Mo ta dinh muc E2E')
  })

  test('DMCP-03 Xóa định mức: Hủy giữ nguyên, Xóa thì dòng biến mất', async ({ page }) => {
    await searchServer(page, P)
    await createNorm(page, { n: '03', lines: [{ type: T1 }] })
    await searchServer(page, normName('03'))
    await expect(rowByName(page, normName('03'))).toBeVisible({ timeout: 20_000 })
    await openDeleteNorm(page, normName('03'))
    await expect(page.getByRole('alertdialog')).toContainText(normName('03'))
    await cancelDelete(page)
    await expect(rowByName(page, normName('03'))).toHaveCount(1)
    await openDeleteNorm(page, normName('03'))
    await confirmDelete(page)
    await expect(toastBy(page, 'Xóa định mức cấp phát thành công')).toBeVisible({ timeout: 25_000 })
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-04 Bỏ trống bắt buộc: toast nêu Tên/Đơn vị công tác/Mã vị trí công việc/loại tài sản, dialog giữ mở', async ({ page }) => {
    await openAddNorm(page)
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Tên định mức cấp phát là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Đơn vị công tác là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Mã vị trí công việc là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Vui lòng chọn ít nhất một loại tài sản')).toBeVisible()
    await expect(dlg(page)).toBeVisible()
  })

  test('DMCP-05 Thiếu dòng loại tài sản: toast "Vui lòng chọn ít nhất một loại tài sản...", dialog giữ mở', async ({ page }) => {
    await openAddNorm(page)
    await pickComboKeyword(page, 'cmb_don_vi_cong_tac', DEPT)
    await pickComboKeyword(page, 'cmb_ma_vi_tri_cong_viec', POS)
    await page.getByTestId('inp_ten_dinh_muc').fill(normName('05'))
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Vui lòng chọn ít nhất một loại tài sản trong bảng "Thông tin định mức"')).toBeVisible()
    await expect(toastBy(page, 'Tên định mức cấp phát là bắt buộc')).toHaveCount(0)
    await expect(dlg(page)).toBeVisible()
  })

  test('DMCP-06 Số lượng = 0: toast "Số lượng của mỗi loại tài sản phải lớn hơn 0"', async ({ page }) => {
    await openAddNorm(page)
    await fillNorm(page, { n: '06', lines: [{ type: T1, qty: 0 }] })
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Số lượng của mỗi loại tài sản phải lớn hơn 0')).toBeVisible()
    await expect(dlg(page)).toBeVisible()
  })

  test('DMCP-07 Loại Vị trí công việc thiếu Mã vị trí: toast nêu "Mã vị trí công việc"', async ({ page }) => {
    await openAddNorm(page)
    await pickComboKeyword(page, 'cmb_don_vi_cong_tac', DEPT)
    await page.getByTestId('inp_ten_dinh_muc').fill(normName('07'))
    await addLine(page, 0, { type: T1 })
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Mã vị trí công việc là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Tên định mức cấp phát là bắt buộc')).toHaveCount(0)
    await expect(dlg(page)).toBeVisible()
  })

  test('DMCP-08 Ô số lượng chỉ nhận chữ số ("abc-5x" -> "5")', async ({ page }) => {
    await openAddNorm(page)
    await addLine(page, 0, { type: T1 })
    await page.getByTestId('inp_so_luong_0').fill('abc-5x')
    await expect(page.getByTestId('inp_so_luong_0')).toHaveValue('5')
  })

  test('DMCP-09 Hủy giữa chừng không tạo rác; mở lại form trống', async ({ page }) => {
    await openAddNorm(page)
    await fillNorm(page, { n: '09', lines: [{ type: T1 }] })
    await page.getByTestId('btn_huy').click()
    await expect(dlg(page)).toBeHidden()
    await openAddNorm(page)
    await expect(page.getByTestId('inp_ten_dinh_muc')).toHaveValue('')
    await expect(page.getByTestId('cmb_loai_tai_san_0')).toHaveCount(0)
    await page.getByTestId('btn_huy').click()
    await searchServer(page, normName('09'))
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-10 "Lưu và thêm mới": lưu bản ghi, dialog giữ mở với form trống', async ({ page }) => {
    await searchServer(page, P)
    await openAddNorm(page)
    await fillNorm(page, { n: '10', lines: [{ type: T2, qty: 2 }] })
    await page.getByTestId('btn_luu_va_them_moi').click()
    await expect(toastBy(page, 'Thêm định mức cấp phát thành công')).toBeVisible({ timeout: 30_000 })
    await expect(dlg(page)).toBeVisible()
    await expect(page.getByTestId('inp_ten_dinh_muc')).toHaveValue('')
    await expect(page.getByTestId('cmb_loai_tai_san_0')).toHaveCount(0)
    await page.mouse.move(600, 400) // chuột đang đậu trên toast (góc phải trên) làm toast không tự tắt và che nút Hủy
    await expect(toastBy(page, 'Thêm định mức cấp phát thành công')).toBeHidden({ timeout: 15_000 })
    await page.getByTestId('btn_huy').click()
    await searchServer(page, normName('10'))
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-11 "Chọn nhanh" loại tài sản: tick 2 loại -> 2 dòng SL 1; loại đã có bị khóa', async ({ page }) => {
    await openAddNorm(page)
    await page.getByTestId('btn_chon_nhanh').click()
    const quick = page.getByTestId('dlg_chon_nhanh_loai_tai_san')
    await expect(quick).toBeVisible()
    await quick.getByTestId('i_tim_kiem').fill(`${P}-T`)
    const r1 = quick.getByTestId('row_picker_item').filter({ hasText: T1 })
    const r2 = quick.getByTestId('row_picker_item').filter({ hasText: T2 })
    await expect(r1).toHaveCount(1, { timeout: 20_000 })
    await expect(r2).toHaveCount(1)
    await r1.getByTestId('chk_picker_row').check()
    await r2.getByTestId('chk_picker_row').check()
    await expect(quick.getByTestId('txt_picker_selected_count')).toContainText('2')
    await quick.getByTestId('btn_xac_nhan_chon').click()
    await expect(quick).toBeHidden()
    await expect(page.getByTestId('cmb_loai_tai_san_0')).toContainText(`${P}-T`)
    await expect(page.getByTestId('cmb_loai_tai_san_1')).toContainText(`${P}-T`)
    await expect(page.getByTestId('inp_so_luong_0')).toHaveValue('1')
    await expect(page.getByTestId('inp_so_luong_1')).toHaveValue('1')
    // Mở lại: 2 loại đã có trong bảng bị vô hiệu (không chọn trùng)
    await page.getByTestId('btn_chon_nhanh').click()
    await quick.getByTestId('i_tim_kiem').fill(`${P}-T`)
    await expect(quick.getByTestId('row_picker_item').filter({ hasText: T1 })).toHaveCount(1, { timeout: 20_000 })
    await expect(quick.getByTestId('row_picker_item').filter({ hasText: T1 }).getByTestId('chk_picker_row')).toHaveCount(0) // dòng khóa chỉ hiện dấu ✓, không có ô tick
    await quick.getByTestId('btn_huy').click()
  })

  test('DMCP-12 Loại Vị trí sử dụng: tạo nhanh Nhóm vị trí sử dụng ngay trong picker, chọn, lưu', async ({ page }) => {
    await searchServer(page, P)
    await openAddNorm(page)
    await page.getByTestId('radio_vi_tri_su_dung').click()
    await pickComboKeyword(page, 'cmb_don_vi_cong_tac', DEPT)
    await page.getByTestId('cmb_nhom_vi_tri_su_dung').getByTitle('Xem đầy đủ / Tạo mới').click()
    const picker = page.getByTestId('dlg_picker_nhom_vtsd')
    await expect(picker).toBeVisible()
    await picker.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_nhom_vtsd').fill(grpName)
    await page.getByTestId('inp_ma_nhom_vtsd').fill(GRP)
    await page.getByRole('dialog').filter({ has: page.getByTestId('inp_ten_nhom_vtsd') }).getByTestId('btn_luu').click() // trùng data-qa với nút Lưu của dialog Định mức phía sau
    await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeHidden({ timeout: 20_000 })
    await picker.getByTestId('i_tim_kiem').fill(GRP)
    const g = picker.getByTestId('row_picker_item').filter({ hasText: GRP })
    await expect(g).toHaveCount(1, { timeout: 20_000 })
    await g.click()
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(page.getByTestId('cmb_nhom_vi_tri_su_dung')).toContainText(grpName)
    await page.getByTestId('inp_ten_dinh_muc').fill(normName('12'))
    await addLine(page, 0, { type: T2, qty: 4 })
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Thêm định mức cấp phát thành công')).toBeVisible({ timeout: 30_000 })
    await searchServer(page, normName('12'))
    const row = rowByName(page, normName('12'))
    await expect(row).toBeVisible({ timeout: 20_000 })
    await expect(row).toContainText(grpName)
    await expect(row).toContainText('Vị trí sử dụng')
    await row.locator('[data-qa^="link_ten_"]').click()
    await expect(page.getByTestId('radio_vi_tri_su_dung')).toBeDisabled()
    await expect(page.getByTestId('cmb_nhom_vi_tri_su_dung')).toContainText(grpName)
    await expect(page.getByTestId('inp_so_luong_0')).toHaveValue('4')
  })

  test('DMCP-13 Loại Vị trí sử dụng thiếu Nhóm vị trí sử dụng: toast nêu "Nhóm vị trí sử dụng"', async ({ page }) => {
    await openAddNorm(page)
    await page.getByTestId('radio_vi_tri_su_dung').click()
    await pickComboKeyword(page, 'cmb_don_vi_cong_tac', DEPT)
    await page.getByTestId('inp_ten_dinh_muc').fill(normName('13'))
    await addLine(page, 0, { type: T1 })
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Nhóm vị trí sử dụng là bắt buộc')).toBeVisible()
    await expect(dlg(page)).toBeVisible()
  })

  test('DMCP-14 Tìm kiếm theo tên (server); từ khóa lạ -> "Không có dữ liệu"; xóa từ khóa có dòng lại', async ({ page }) => {
    await searchServer(page, normName('10'))
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
    await searchServer(page, `khong-co-${RID}`)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('i_tim_kiem').fill('')
    await expect(rows(page).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('state_empty')).toHaveCount(0)
  })

  test('DMCP-15 Bộ lọc trạng thái: định mức Ngừng theo dõi (01) chỉ hiện ở "Ngừng theo dõi"', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, `${normName('01')} sua`)).toBeVisible({ timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Đang theo dõi')
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
    await expect(rowByName(page, `${normName('01')} sua`)).toHaveCount(0, { timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Ngừng theo dõi')
    await expect(rowByName(page, `${normName('01')} sua`)).toBeVisible({ timeout: 20_000 })
    await expect(rowByName(page, normName('10'))).toHaveCount(0, { timeout: 20_000 })
  })

  test('DMCP-16 Bộ lọc "Loại định mức": chỉ "Vị trí sử dụng" thì không còn định mức loại Vị trí công việc', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_loai_dm_usage_position').click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(rowByName(page, normName('12'))).toBeVisible({ timeout: 20_000 })
    await expect(rowByName(page, normName('10'))).toHaveCount(0, { timeout: 20_000 })
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    await page.getByTestId('btn_dong_bo_loc').click() // "Bộ lọc mặc định" chỉ đặt lại, không đóng drawer
    // "Bộ lọc mặc định" đặt lại CẢ từ khóa tìm kiếm: tìm lại để thấy định mức Vị trí công việc (không còn bị lọc loại)
    await expect(page.getByTestId('i_tim_kiem')).toHaveValue('')
    await searchServer(page, normName('10'))
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-17 Chọn nhiều + xóa hàng loạt 2 định mức', async ({ page }) => {
    await searchServer(page, P)
    await createNorm(page, { n: '17A', lines: [{ type: T1 }] })
    await createNorm(page, { n: '17B', lines: [{ type: T1 }] })
    await searchServer(page, normName('17'))
    await expect(rowByName(page, normName('17B'))).toBeVisible({ timeout: 20_000 })
    await rowByName(page, normName('17A')).getByTestId('chk_row').check()
    await rowByName(page, normName('17B')).getByTestId('chk_row').check()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)
    await expect(toastBy(page, 'Xóa 2 định mức cấp phát thành công')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-18 Xuất Excel: đúng cột đang hiển thị và dòng đang lọc', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
    const { filename, rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(filename).toMatch(/^dinh-muc-cap-phat_\d{8}\.xlsx$/)
    expect(data[0]).toEqual(['Tên định mức cấp phát', 'Mã vị trí công việc', 'Tên vị trí công việc', 'Đơn vị công tác', 'Nhóm vị trí sử dụng', 'SL tài sản định mức', 'Loại định mức cấp phát', 'Mô tả', 'Trạng thái'])
    const line = data.find(r => r[0] === normName('10'))
    expect(line, 'không thấy định mức 10 trong file').toBeTruthy()
    expect(line![1]).toBe(POS)
    expect(line![3]).toBe(`Phong ban ${DEPT}`)
    expect(line![6]).toBe('Vị trí công việc')
    expect(line![8]).toBe('Đang theo dõi')
    expect(data.slice(1).every(r => r[0].includes(P))).toBe(true)
  })

  test('DMCP-19 Nhập khẩu từ Excel: mở wizard từ mũi tên cạnh nút Thêm', async ({ page }) => {
    await openImportWizard(page)
    await expect(page.getByRole('heading', { name: 'Nhập khẩu Định mức cấp phát từ Excel' })).toBeVisible()
    await expect(page.getByTestId('txt_dinh_dang_file')).toContainText('500 dòng')
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeHidden()
  })

  test('DMCP-N01 Hai dòng cùng một loại tài sản: BE từ chối, dialog giữ mở, không tạo định mức', async ({ page }) => {
    await openAddNorm(page)
    await fillNorm(page, { n: 'N01', lines: [{ type: T1 }, { type: T1 }] })
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Thêm định mức cấp phát thành công')).toHaveCount(0, { timeout: 8_000 })
    await expect(page.getByTestId('inp_ten_dinh_muc')).toBeVisible()
    // Có thông báo lỗi (toast nghiệp vụ hoặc hộp "Lỗi từ máy chủ")
    await expect(toastBy(page, /./).or(page.getByRole('dialog').filter({ hasText: 'Lỗi' })).first()).toBeVisible()
    note(`Thông báo: "${(await textOf(toastBy(page, /./))) || (await textOf(page.getByRole('dialog').filter({ hasText: 'Lỗi' })))}"`)
    await page.getByTestId('btn_huy').click()
    await searchServer(page, normName('N01'))
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-N02 Nhập khẩu Excel: 2 dòng cùng tên định mức gộp thành 1 định mức có 2 dòng loại tài sản', async ({ page }) => {
    const HEAD = ['Tên định mức cấp phát', 'Loại định mức', 'Mã vị trí công việc', 'Mã nhóm vị trí sử dụng', 'Mã đơn vị công tác', 'Mô tả', 'Mã loại tài sản', 'Số lượng', 'Ghi chú']
    await searchServer(page, P)
    await openImportWizard(page)
    await page.getByTestId('input_file_import_excel').setInputFiles(makeXlsx(HEAD, [
      [normName('IMP'), 'Vị trí công việc', POS, '', DEPT, 'Nhap tu Excel', T1, '5', 'Dong 1'],
      [normName('IMP'), 'Vị trí công việc', POS, '', DEPT, 'Nhap tu Excel', T2, '2', 'Dong 2'],
    ]))
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(\d+\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(0\)/)
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText(/^[12]$/, { timeout: 60_000 })
    await page.getByTestId('btn_dong').click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeHidden()
    // Sau wizard nhập khẩu, thao tác hover/click dòng không còn nhận (nghi lớp phủ modal còn sót): nạp lại trang để đối chiếu dữ liệu
    await page.reload()
    await expect(rows(page).first().or(page.getByTestId('state_empty'))).toBeVisible({ timeout: 40_000 })
    await searchServer(page, normName('IMP'))
    await expect(rows(page).filter({ hasText: normName('IMP') })).toHaveCount(1, { timeout: 20_000 }) // gộp thành 1 định mức
    await openEditNorm(page, normName('IMP'))
    await expect(page.getByTestId('inp_so_luong_0')).toHaveValue('5')
    await expect(page.getByTestId('inp_so_luong_1')).toHaveValue('2')
    await expect(page.getByTestId('inp_ghi_chu_dong_1')).toHaveValue('Dong 2')
    await expect(page.getByTestId('ta_mo_ta_dinh_muc')).toHaveValue('Nhap tu Excel')
  })

  test('VTCV-N07 Xóa Vị trí công việc đang dùng trong định mức: bị chặn nêu "định mức cấp phát"', async ({ page }) => {
    await page.goto(VTCV_ROUTE)
    await expect(page.getByTestId('row_vi_tri_cong_viec').first()).toBeVisible({ timeout: 40_000 })
    const resp = page.waitForResponse(r => r.request().method() === 'GET' && urlHas(r.url(), POS), { timeout: 20_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(POS)
    await resp
    const row = page.getByTestId('row_vi_tri_cong_viec').filter({ hasText: POS })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_"]').click()
    await confirmDelete(page)
    const err = toastBy(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(/định mức cấp phát/i)
    note(`Toast: "${await textOf(err)}"`)
    await expect(row).toHaveCount(1)
  })

  test('CCTC-N06 Xóa Phòng ban (đơn vị công tác) đang dùng trong định mức: bị chặn nêu "định mức cấp phát"', async ({ page }) => {
    await page.goto(CCTC_ROUTE)
    await expect(page.getByTestId('row_co_cau_to_chuc').first()).toBeVisible({ timeout: 60_000 })
    await page.getByTestId('i_tim_kiem').fill(DEPT)
    const row = page.getByTestId('row_co_cau_to_chuc').filter({ has: page.getByText(DEPT, { exact: true }) })
    await expect(row).toBeVisible({ timeout: 30_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_"]').click()
    await confirmDelete(page)
    const err = toastBy(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(/định mức cấp phát/i)
    note(`Toast: "${await textOf(err)}"`)
    await expect(row).toHaveCount(1)
  })

  test('VTCV-NV06 Xóa Nhóm vị trí sử dụng đang dùng trong định mức: bị chặn; gỡ định mức rồi xóa được', async ({ page }) => {
    // Định mức 12 (Vị trí sử dụng) dùng nhóm GRP
    const openPicker = async (): Promise<Locator> => {
      await page.getByTestId('btn_them_moi').click()
      await page.getByTestId('radio_vi_tri_su_dung').click()
      await page.getByTestId('cmb_nhom_vi_tri_su_dung').getByTitle('Xem đầy đủ / Tạo mới').click()
      const picker = page.getByTestId('dlg_picker_nhom_vtsd')
      await expect(picker).toBeVisible()
      await picker.getByTestId('i_tim_kiem').fill(GRP)
      await expect(picker.getByTestId('row_picker_item').filter({ hasText: GRP })).toHaveCount(1, { timeout: 20_000 })
      return picker
    }
    const delGroup = async (picker: Locator): Promise<void> => {
      const g = picker.getByTestId('row_picker_item').filter({ hasText: GRP })
      await g.hover()
      await g.locator('[data-qa^="btn_xoa_nhom_vtsd_"]').click()
      await confirmDelete(page)
    }
    let picker = await openPicker()
    await delGroup(picker)
    await expect(toastBy(page, /./).first()).toBeVisible({ timeout: 20_000 })
    const msg = await textOf(toastBy(page, /./))
    note(`Toast khi xóa nhóm đang dùng: "${msg}"`)
    expect(msg, 'phải là thông báo từ chối, không phải thành công').not.toMatch(/thành công/i)
    await expect(picker.getByTestId('row_picker_item').filter({ hasText: GRP })).toHaveCount(1)
    await page.reload()
    await expect(page.getByTestId('page_dinh_muc_cap_phat')).toBeVisible({ timeout: 30_000 })
    // Gỡ định mức dùng nhóm (định mức 12) rồi xóa nhóm
    await searchServer(page, normName('12'))
    await openDeleteNorm(page, normName('12'))
    await confirmDelete(page)
    await expect(toastBy(page, 'Xóa định mức cấp phát thành công')).toBeVisible({ timeout: 25_000 })
    picker = await openPicker()
    await delGroup(picker)
    await expect(toastBy(page, 'Xóa nhóm vị trí sử dụng thành công')).toBeVisible({ timeout: 20_000 })
  })

  test('DMCP-N03 Chọn tất cả kết quả lọc: "Chọn tất cả N" rồi Bỏ chọn', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, normName('10'))).toBeVisible({ timeout: 20_000 })
    const total = await rows(page).count()
    expect(total).toBeGreaterThanOrEqual(2)
    await rows(page).first().getByTestId('chk_row').check()
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
  })

  test('DMCP-N04 Ẩn cột "Mô tả" bằng Thiết lập bảng: biến khỏi lưới và file Excel; hiện lại được', async ({ page }) => {
    await expect(page.getByTestId('th_description')).toBeVisible()
    await setColumnVisible(page, 'Mô tả', false)
    await expect(page.getByTestId('th_description')).toHaveCount(0)
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(data[0]).not.toContain('Mô tả')
    expect(data[0]).toContain('Tên định mức cấp phát')
    await setColumnVisible(page, 'Mô tả', true)
    await expect(page.getByTestId('th_description')).toBeVisible()
  })

  test('DMCP-N05 Phân trang: đổi số dòng/trang và trang trước/sau cập nhật nhãn đúng', async ({ page }) => {
    await setPageSize(page, 10)
    await expect(rangeLabel(page)).toContainText(/1–\d+ \/ \d+/)
    const m = (await rangeLabel(page).innerText()).match(/1–(\d+) \/ (\d+)/)
    expect(m).toBeTruthy()
    const total = Number(m![2])
    expect(Number(m![1])).toBe(Math.min(10, total))
    await expect(rows(page)).toHaveCount(Math.min(10, total))
    if (total > 10) {
      await page.getByTitle('Trang sau').click()
      await expect(rangeLabel(page)).toContainText(`11–${Math.min(20, total)} / ${total}`)
    } else {
      await expect(page.getByTitle('Trang sau')).toBeDisabled()
    }
  })

  test('DMCP-N07 Hệ thống: tải trang + F5 không lỗi console, không request 4xx/5xx', async ({ page }) => {
    await page.waitForLoadState('networkidle') // chờ lưới nạp xong, tránh bắt lỗi do request dở dang bị hủy khi F5
    const guards = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('page_dinh_muc_cap_phat')).toBeVisible({ timeout: 30_000 })
    await expect(rows(page).first().or(page.getByTestId('state_empty'))).toBeVisible({ timeout: 40_000 })
    await page.waitForLoadState('networkidle')
    expect(guards.badResponses, guards.badResponses.join('\n')).toEqual([])
    expect(guards.errors.filter(e => !/favicon|ResizeObserver/i.test(e)), guards.errors.join('\n')).toEqual([])
  })

})

// Case đã biết là Fail (lỗi sản phẩm / giả định chưa chốt): describe RIÊNG, chạy độc lập để không làm các case khác bị bỏ qua
test.describe('Định mức cấp phát - lỗi đã biết', () => {
  test.describe.configure({ mode: 'default' })
  test.beforeEach(async ({ page }) => {
    await gotoDM(page)
  })


  test('DMCP-21 Xóa Loại tài sản đang nằm trong dòng định mức: bị chặn nêu lý do (giả định)', async ({ page }) => {
    test.setTimeout(180_000)
    // Loại tài sản riêng của case này (T4): nếu BE cho xóa thì không ảnh hưởng các case khác
    await createAssetType(page, T4, 'quantity')
    await gotoDM(page)
    await searchServer(page, P)
    await createNorm(page, { n: '21', lines: [{ type: T4 }] })
    await page.goto('/#/tai-san/danh-muc/loai-tai-san')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('row_loai_tai_san').first()).toBeVisible({ timeout: 40_000 })
    const resp = page.waitForResponse(r => r.request().method() === 'GET' && urlHas(r.url(), T4), { timeout: 20_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(T4)
    await resp
    const row = page.getByTestId('row_loai_tai_san').filter({ hasText: T4 })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_"]').click()
    await confirmDelete(page)
    // Mong muốn: bị chặn bằng toast "Không thể xóa" và dòng còn nguyên
    const blocked = await toastBy(page, 'Không thể xóa').waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false)
    const stillThere = await page.getByTestId('row_loai_tai_san').filter({ hasText: T4 }).count()
    expect(blocked && stillThere === 1, 'Loại tài sản đang nằm trong định mức vẫn xóa được (không bị chặn)').toBe(true)
  })

  test('DMCP-20 Trùng định mức (cùng đơn vị + cùng vị trí công việc): cảnh báo/chặn, không tạo bản ghi thứ 2 (giả định)', async ({ page }) => {
    await searchServer(page, P)
    // Định mức 10 đã dùng đơn vị DEPT + vị trí POS: tạo thêm định mức thứ 2 cùng cặp đó
    await openAddNorm(page)
    await fillNorm(page, { n: '20', lines: [{ type: T1 }] })
    await page.getByTestId('btn_luu').click()
    // Mong muốn: BE/FE báo trùng, dialog giữ mở, không có bản ghi mới
    const created = await toastBy(page, 'Thêm định mức cấp phát thành công').waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false)
    expect(created, 'BE cho phép tạo 2 định mức cùng đơn vị + cùng vị trí công việc (không báo trùng)').toBe(false)
    await expect(dlg(page)).toBeVisible()
  })

  test('DMCP-N06 Phím tắt danh sách: Insert mở dialog Thêm mới (CLAUDE.md mục 4.6)', async ({ page }) => {
    await page.getByRole('heading', { name: 'Định mức cấp phát' }).click()
    await page.keyboard.press('Insert')
    await expect(dlg(page), 'phím tắt Insert không mở dialog Thêm mới').toBeVisible({ timeout: 5_000 })
  })

  test('DMCP-N08 Sau khi mở rồi đóng wizard Nhập khẩu, trang vẫn tương tác được (không kẹt pointer-events)', async ({ page }) => {
    await openImportWizard(page)
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeHidden()
    const pe = await page.evaluate(() => getComputedStyle(document.body).pointerEvents)
    note(`Sau khi đóng wizard: body pointer-events = ${pe}`)
    await page.getByTestId('btn_them_moi').click({ timeout: 5_000 })
    await expect(dlg(page)).toBeVisible()
  })

})
