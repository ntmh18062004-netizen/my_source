import { expect, test, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE, RUN_ID } from '../../helpers/taisan'
import {
  applySelectColumnFilter,
  applyTextColumnFilter,
  cancelDelete,
  confirmDelete,
  deleteAllMine,
  downloadXlsx,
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
 * E2E danh mục "Vị trí công việc" + sub-feature "Nhóm vị trí sử dụng" (agent danhmuc-b, tiền tố VTCV; nhóm: VTCV-NVnn).
 * Routes: /#/tai-san/danh-muc/vi-tri-cong-viec và /#/tai-san/danh-muc/dinh-muc-cap-phat (nhóm quản lý qua picker "…" trong dialog Định mức).
 * Bổ sung cho vi-tri-cong-viec-xoa.spec.ts (xóa chặn, dùng API): spec này đi HOÀN TOÀN qua UI.
 *
 * data-qa: page_vi_tri_cong_viec, row_vi_tri_cong_viec, link_ma_<id> (mở dialog XEM chỉ-đọc), btn_sua_/btn_xoa_/btn_xem_<id> (hover), btn_them_moi;
 * dialog: inp_ma_vi_tri_cong_viec, sel_trang_thai_vi_tri_cong_viec, inp_ten_vi_tri_cong_viec, ta_mo_ta_vi_tri_cong_viec, btn_luu/btn_luu_them/btn_huy;
 * toolbar: i_tim_kiem (server), sel_status, btn_bo_loc, btn_lam_moi, btn_dong_bo_amis, btn_xuat_excel, btn_thiet_lap_bang; bulk: chk_all/chk_row, btn_chon_tat_ca, btn_xuat_excel_da_chon, btn_xoa_nhieu.
 * Nhóm vị trí sử dụng: dlg_picker_nhom_vtsd (btn_them_moi, btn_sua_nhom_vtsd_<id>, btn_xoa_nhom_vtsd_<id>), form inp_ten_nhom_vtsd/inp_ma_nhom_vtsd/ta_ghi_chu_nhom_vtsd.
 * Bẫy: mở Thêm -> mã gợi ý (CVxxx) điền sau ~1 s (đợi ô Mã có giá trị trước khi ghi đè); tìm phía server (waitForResponse).
 */
const ROUTE = '/#/tai-san/danh-muc/vi-tri-cong-viec'
const DMCP_ROUTE = '/#/tai-san/danh-muc/dinh-muc-cap-phat'
// Khi gỡ lỗi từng phần: đặt DMB_RUN_ID cố định + DMB_KEEP=1 để dữ liệu giữ lại giữa các lần chạy (lần chạy chính thức không đặt hai biến này)
const RID = process.env.DMB_RUN_ID ?? RUN_ID
const P = `E2E-${RID}-DMBVC`
const code = (n: string): string => `${P}-${n}`
const nameOf = (n: string): string => `Vi tri cong viec ${P}-${n}`
const grpCode = (n: string): string => `${P}-G${n}`
const grpName = (n: string): string => `Nhom vi tri ${P}-G${n}`

const rows = (page: Page): Locator => page.getByTestId('row_vi_tri_cong_viec')
const rowByName = (page: Page, name: string): Locator => rows(page).filter({ hasText: name })

async function gotoVC(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_vi_tri_cong_viec')).toBeVisible({ timeout: 30_000 })
  await expect(rows(page).first()).toBeVisible({ timeout: 40_000 })
}

async function searchServer(page: Page, keyword: string): Promise<void> {
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && urlHas(r.url(), keyword), { timeout: 25_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await resp
  await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 20_000 })
}

/** Mở dialog Thêm và chờ mã gợi ý BE điền sẵn vào ô Mã (trả về mã gợi ý) */
async function openAdd(page: Page): Promise<string> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeVisible()
  await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).not.toHaveValue('', { timeout: 20_000 })
  return page.getByTestId('inp_ma_vi_tri_cong_viec').inputValue()
}

interface Pos {
  n: string
  code?: string | null // null = xóa trống mã (BE tự sinh); undefined = giữ mã gợi ý
  description?: string
  ngung?: boolean
}

/** Mở Thêm, điền, Lưu; trả về mã đã lưu (mã gợi ý hoặc mã tự đặt) */
async function createPos(page: Page, p: Pos): Promise<string> {
  const suggested = await openAdd(page)
  let used = suggested
  if (p.code) {
    await page.getByTestId('inp_ma_vi_tri_cong_viec').fill(p.code)
    used = p.code
  } else if (p.code === null) {
    await page.getByTestId('inp_ma_vi_tri_cong_viec').fill('')
    used = ''
  }
  await page.getByTestId('inp_ten_vi_tri_cong_viec').fill(nameOf(p.n))
  if (p.description) await page.getByTestId('ta_mo_ta_vi_tri_cong_viec').fill(p.description)
  if (p.ngung) await selectOption(page, 'sel_trang_thai_vi_tri_cong_viec', 'Ngưng')
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm vị trí công việc thành công')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeHidden({ timeout: 10_000 })
  return used
}

async function rowAction(page: Page, name: string, prefix: 'btn_sua_' | 'btn_xoa_', waitFor: Locator): Promise<void> {
  const row = rowByName(page, name)
  await expect(async () => {
    await row.hover()
    await row.locator(`[data-qa^="${prefix}"]`).click({ timeout: 4_000 })
    await expect(waitFor).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

const openEdit = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_sua_', page.getByTestId('inp_ten_vi_tri_cong_viec'))
const openDelete = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_xoa_', page.getByRole('alertdialog'))
const codeOf = async (page: Page, name: string): Promise<string> => ((await rowByName(page, name).locator('[data-qa^="link_ma_"]').innerText()) ?? '').trim()

/** Từ trang Định mức: mở dialog Thêm, chọn loại "Vị trí sử dụng", mở picker "…" của Nhóm vị trí sử dụng */
async function openGroupPicker(page: Page): Promise<Locator> {
  await page.goto(DMCP_ROUTE)
  await expect(page.getByTestId('page_dinh_muc_cap_phat')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('dlg_dinh_muc_cap_phat')).toBeVisible()
  await page.getByTestId('radio_vi_tri_su_dung').click()
  await page.getByTestId('cmb_nhom_vi_tri_su_dung').getByTitle('Xem đầy đủ / Tạo mới').click()
  const dlg = page.getByTestId('dlg_picker_nhom_vtsd')
  await expect(dlg).toBeVisible()
  await expect(dlg.getByTestId('row_picker_item').first().or(dlg.getByText('Không có dữ liệu'))).toBeVisible({ timeout: 20_000 })
  return dlg
}

/** Dialog Thêm/Sửa nhóm (nút Lưu/Hủy trùng data-qa với dialog Định mức full màn hình phía sau) */
const grpDlg = (page: Page): Locator => page.getByRole('dialog').filter({ has: page.getByTestId('inp_ten_nhom_vtsd') })

async function createGroupInPicker(page: Page, dlg: Locator, n: string, note?: string): Promise<void> {
  await dlg.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeVisible()
  await page.getByTestId('inp_ten_nhom_vtsd').fill(grpName(n))
  await page.getByTestId('inp_ma_nhom_vtsd').fill(grpCode(n))
  if (note) await page.getByTestId('ta_ghi_chu_nhom_vtsd').fill(note)
  await grpDlg(page).getByTestId('btn_luu').click()
  await expect(toastBy(page, /Thêm .*thành công/)).toBeVisible({ timeout: 25_000 })
  await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeHidden({ timeout: 10_000 })
}

const groupRow = (dlg: Locator, n: string): Locator => dlg.getByTestId('row_picker_item').filter({ hasText: grpCode(n) })

async function searchGroup(dlg: Locator, keyword: string): Promise<void> {
  await dlg.getByTestId('i_tim_kiem').fill(keyword)
}

test.describe.configure({ mode: 'serial' })

test.describe('Vị trí công việc - CRUD qua UI', () => {
  let suggested01 = ''

  test.beforeEach(async ({ page }) => {
    await gotoVC(page)
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(300_000)
    if (process.env.DMB_KEEP) return
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    try {
      await gotoVC(page)
      await searchServer(page, P)
      await deleteAllMine(page, 'row_vi_tri_cong_viec', P)
      // Nhóm vị trí sử dụng còn sót: xóa từng nhóm trong picker
      const dlg = await openGroupPicker(page)
      await searchGroup(dlg, P)
      for (let guard = 0; guard < 8; guard++) {
        const r = dlg.getByTestId('row_picker_item').filter({ hasText: P }).first()
        if (!(await r.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true).catch(() => false))) break
        await r.hover()
        await r.locator('[data-qa^="btn_xoa_nhom_vtsd_"]').click()
        await confirmDelete(page)
        await expect(toastBy(page, 'Xóa nhóm vị trí sử dụng thành công')).toBeVisible({ timeout: 20_000 })
      }
    } finally {
      await ctx.close()
    }
  })

  test('VTCV-01 Tạo mới với mã gợi ý điền sẵn, mở lại so sánh từng field', async ({ page }) => {
    await searchServer(page, P)
    suggested01 = await createPos(page, { n: '01', description: 'Mo ta vi tri cong viec E2E' })
    expect(suggested01).toMatch(/^CV/i)
    await searchServer(page, nameOf('01'))
    const row = rowByName(page, nameOf('01'))
    await expect(row).toBeVisible({ timeout: 20_000 })
    await expect(row).toContainText(suggested01)
    await expect(row).toContainText('Đang theo dõi')
    await expect(row).toContainText('Tạo tại Tài Sản')
    await openEdit(page, nameOf('01'))
    await expect(page.getByText('Chỉnh sửa vị trí công việc')).toBeVisible()
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).toHaveValue(suggested01)
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue(nameOf('01'))
    await expect(page.getByTestId('ta_mo_ta_vi_tri_cong_viec')).toHaveValue('Mo ta vi tri cong viec E2E')
    await expect(page.getByTestId('sel_trang_thai_vi_tri_cong_viec')).toContainText('Hoạt động')
  })

  test('VTCV-02 Bấm link mã mở dialog XEM chỉ-đọc: mọi ô khóa, không có nút Lưu, có nút Đóng', async ({ page }) => {
    await searchServer(page, nameOf('01'))
    await rowByName(page, nameOf('01')).locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByText('Thông tin vị trí công việc')).toBeVisible()
    for (const qa of ['inp_ma_vi_tri_cong_viec', 'inp_ten_vi_tri_cong_viec', 'inp_don_vi_cong_tac', 'inp_nguon_du_lieu']) {
      await expect(page.getByTestId(qa), qa).toBeDisabled()
    }
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).toHaveValue(suggested01)
    await expect(page.getByTestId('inp_nguon_du_lieu')).toHaveValue('Tạo tại Tài Sản')
    await expect(page.getByTestId('btn_luu')).toHaveCount(0)
    await page.getByTestId('btn_dong').click()
    await expect(page.getByText('Thông tin vị trí công việc')).toBeHidden()
  })

  test('VTCV-03 Tạo với mã tự đặt (ghi đè mã gợi ý): giữ đúng mã', async ({ page }) => {
    await searchServer(page, P)
    await createPos(page, { n: '03', code: code('MA03') })
    await searchServer(page, nameOf('03'))
    await expect(rowByName(page, nameOf('03')).locator('[data-qa^="link_ma_"]')).toHaveText(code('MA03'), { timeout: 20_000 })
  })

  test('VTCV-04 Sửa tên + mô tả, mở lại thấy giá trị mới', async ({ page }) => {
    await searchServer(page, nameOf('01'))
    await openEdit(page, nameOf('01'))
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue(nameOf('01')) // chờ nạp chi tiết
    await page.getByTestId('inp_ten_vi_tri_cong_viec').fill(`${nameOf('01')} sua`)
    await page.getByTestId('ta_mo_ta_vi_tri_cong_viec').fill('Mo ta sau khi sua')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Cập nhật vị trí công việc thành công')).toBeVisible({ timeout: 25_000 })
    await searchServer(page, `${nameOf('01')} sua`)
    await expect(rowByName(page, `${nameOf('01')} sua`)).toBeVisible({ timeout: 20_000 })
    await openEdit(page, `${nameOf('01')} sua`)
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue(`${nameOf('01')} sua`)
    await expect(page.getByTestId('ta_mo_ta_vi_tri_cong_viec')).toHaveValue('Mo ta sau khi sua')
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).toHaveValue(suggested01)
  })

  test('VTCV-05 Trạng thái Ngưng: dòng không còn "Đang theo dõi"; lọc theo trạng thái (server)', async ({ page }) => {
    await searchServer(page, P)
    await createPos(page, { n: '05', ngung: true })
    await searchServer(page, nameOf('05'))
    await expect(rowByName(page, nameOf('05'))).toContainText('Ngừng theo dõi', { timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Đang theo dõi')
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Ngừng theo dõi')
    await expect(rowByName(page, nameOf('05'))).toBeVisible({ timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Tất cả trạng thái')
  })

  test('VTCV-06 Bỏ trống Tên: toast nêu "Tên vị trí công việc", dialog giữ mở', async ({ page }) => {
    await openAdd(page)
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Tên vị trí công việc là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeVisible()
  })

  test('VTCV-07 Khi Thêm, xóa trống Mã vẫn lưu được (BE tự sinh mã CVxxx)', async ({ page }) => {
    await searchServer(page, P)
    await createPos(page, { n: '07', code: null })
    await searchServer(page, nameOf('07'))
    const c = await codeOf(page, nameOf('07'))
    expect(c).toMatch(/^CV/i)
    note(`BE tự sinh mã ${c}`)
  })

  test('VTCV-08 Khi Sửa, xóa trống Mã: toast "Mã vị trí công việc là bắt buộc"', async ({ page }) => {
    await searchServer(page, `${nameOf('01')} sua`)
    await openEdit(page, `${nameOf('01')} sua`)
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).toHaveValue(suggested01)
    await page.getByTestId('inp_ma_vi_tri_cong_viec').fill('')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Mã vị trí công việc là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeVisible()
  })

  test('VTCV-09 Độ dài tối đa Mã 50 / Tên 200 / Mô tả 1000', async ({ page }) => {
    await openAdd(page)
    await page.getByTestId('inp_ma_vi_tri_cong_viec').fill('M'.repeat(60))
    await page.getByTestId('inp_ten_vi_tri_cong_viec').fill('T'.repeat(250))
    await page.getByTestId('ta_mo_ta_vi_tri_cong_viec').fill('D'.repeat(1100))
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).toHaveValue('M'.repeat(50))
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue('T'.repeat(200))
    await expect(page.getByTestId('ta_mo_ta_vi_tri_cong_viec')).toHaveValue('D'.repeat(1000))
  })

  test('VTCV-10 Trùng mã khi TẠO: báo "đã tồn tại", dialog giữ mở, không tạo bản ghi thứ 2', async ({ page }) => {
    await openAdd(page)
    await page.getByTestId('inp_ma_vi_tri_cong_viec').fill(code('MA03'))
    await page.getByTestId('inp_ten_vi_tri_cong_viec').fill(`${nameOf('03')} trung`)
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText(/đã tồn tại/).first()).toBeVisible({ timeout: 20_000 })
    note(`Thông báo: "${await textOf(page.getByText(/đã tồn tại/))}"`)
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await searchServer(page, code('MA03'))
    await expect(rows(page)).toHaveCount(1, { timeout: 20_000 })
    await expect(rows(page).first()).not.toContainText('trung')
  })

  test('VTCV-11 Hủy giữa chừng không tạo rác; mở lại form trống (mã gợi ý mới)', async ({ page }) => {
    await openAdd(page)
    await page.getByTestId('inp_ten_vi_tri_cong_viec').fill(nameOf('11'))
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeHidden()
    await openAdd(page)
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue('')
    await page.getByTestId('btn_huy').click()
    await searchServer(page, nameOf('11'))
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('VTCV-12 "Lưu & Thêm": lưu bản ghi, dialog giữ mở, form trống, mã gợi ý mới khác mã trước', async ({ page }) => {
    await searchServer(page, P)
    const first = await openAdd(page)
    await page.getByTestId('inp_ten_vi_tri_cong_viec').fill(nameOf('12'))
    await page.getByTestId('btn_luu_them').click()
    await expect(toastBy(page, 'Thêm vị trí công việc thành công')).toBeVisible({ timeout: 25_000 })
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toBeVisible()
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec')).toHaveValue('')
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).not.toHaveValue(first, { timeout: 20_000 })
    await page.getByTestId('btn_huy').click()
    await searchServer(page, nameOf('12'))
    await expect(rowByName(page, nameOf('12'))).toBeVisible({ timeout: 20_000 })
    await expect(rowByName(page, nameOf('12'))).toContainText(first)
  })

  test('VTCV-13 Xóa vị trí công việc: Hủy giữ nguyên, Xóa thì dòng biến mất', async ({ page }) => {
    await searchServer(page, P)
    await createPos(page, { n: '13' })
    await searchServer(page, nameOf('13'))
    await expect(rowByName(page, nameOf('13'))).toBeVisible({ timeout: 20_000 })
    await openDelete(page, nameOf('13'))
    await expect(page.getByRole('alertdialog')).toContainText(nameOf('13'))
    await cancelDelete(page)
    await expect(rowByName(page, nameOf('13'))).toHaveCount(1)
    await openDelete(page, nameOf('13'))
    await confirmDelete(page)
    await expect(toastBy(page, 'Xóa vị trí công việc thành công')).toBeVisible({ timeout: 25_000 })
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('VTCV-14 Tìm kiếm theo tên (server); từ khóa lạ -> "Không có dữ liệu"; xóa từ khóa có dòng lại', async ({ page }) => {
    await searchServer(page, `${nameOf('01')} sua`)
    await expect(rowByName(page, `${nameOf('01')} sua`)).toBeVisible({ timeout: 20_000 })
    await searchServer(page, `khong-co-${RID}`)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('i_tim_kiem').fill('')
    await expect(rows(page).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('state_empty')).toHaveCount(0)
  })

  test('VTCV-15 Chọn nhiều + "Xuất Excel đã chọn": file chỉ gồm 2 dòng đã chọn', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('03'))).toBeVisible({ timeout: 20_000 })
    await rowByName(page, `${nameOf('01')} sua`).getByTestId('chk_row').check()
    await rowByName(page, nameOf('03')).getByTestId('chk_row').check()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel_da_chon'))
    expect(data.length).toBe(3)
    const body = data.slice(1).map(r => r.join('|'))
    expect(body.some(l => l.includes(`${nameOf('01')} sua`))).toBe(true)
    expect(body.some(l => l.includes(nameOf('03')))).toBe(true)
  })

  test('VTCV-16 Xuất Excel: đúng cột đang hiển thị và dòng đang lọc', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('03'))).toBeVisible({ timeout: 20_000 })
    const { filename, rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(filename).toMatch(/^vi-tri-cong-viec_\d{8}\.xlsx$/)
    expect(data[0]).toEqual(['Mã vị trí công việc', 'Tên vị trí công việc', 'Đơn vị công tác', 'Trạng thái', 'Nguồn dữ liệu'])
    const line = data.find(r => r[0] === code('MA03'))
    expect(line, 'không thấy vị trí MA03 trong file').toBeTruthy()
    expect(line![1]).toBe(nameOf('03'))
    expect(line![3]).toBe('Đang theo dõi')
    expect(line![4]).toBe('Tạo tại Tài Sản')
  })

  test('VTCV-17 Đồng bộ từ hệ thống: toast "Đồng bộ thành công. thêm X, cập nhật Y, không đổi Z"', async ({ page }) => {
    test.setTimeout(180_000)
    await page.getByTestId('btn_dong_bo_amis').click()
    await expect(toastBy(page, /Đồng bộ (thành công|xong)/)).toBeVisible({ timeout: 150_000 })
    await expect(toastBy(page, /thêm \d+, cập nhật \d+, không đổi \d+/)).toBeVisible()
    note(`Toast: "${await textOf(toastBy(page, /Đồng bộ/))}"`)
  })

  test('VTCV-18 Dòng "Được đồng bộ" chỉ xem: chỉ nút Xem, dialog khóa', async ({ page }) => {
    await setPageSize(page, 100)
    await applySelectColumnFilter(page, 'syncStatus', 'Nguồn dữ liệu', 'Được đồng bộ').catch(() => undefined)
    const synced = rows(page).filter({ hasText: 'Được đồng bộ' }).first()
    const has = await synced.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true).catch(() => false)
    test.skip(!has, 'Môi trường không có vị trí công việc "Được đồng bộ" ở trang đầu để kiểm (Blocked: thiếu dữ liệu)')
    await synced.hover()
    await expect(synced.locator('[data-qa^="btn_xem_"]')).toHaveCount(1)
    await expect(synced.locator('[data-qa^="btn_sua_"]')).toHaveCount(0)
    await expect(synced.locator('[data-qa^="btn_xoa_"]')).toHaveCount(0)
    await synced.locator('[data-qa^="btn_xem_"]').click()
    await expect(page.getByTestId('inp_ma_vi_tri_cong_viec')).toBeDisabled()
    await expect(page.getByTestId('btn_luu')).toHaveCount(0)
  })

  test('VTCV-N01 Chọn tất cả kết quả lọc: "Chọn tất cả N" rồi Bỏ chọn', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('03'))).toBeVisible({ timeout: 20_000 })
    const total = await rows(page).count()
    await rows(page).first().getByTestId('chk_row').check()
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
  })

  test('VTCV-N02 Ẩn cột "Đơn vị công tác" bằng Thiết lập bảng: biến khỏi lưới và file Excel; hiện lại được', async ({ page }) => {
    await expect(page.getByTestId('th_departmentName')).toBeVisible()
    await setColumnVisible(page, 'Đơn vị công tác', false)
    await expect(page.getByTestId('th_departmentName')).toHaveCount(0)
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(data[0]).not.toContain('Đơn vị công tác')
    expect(data[0]).toContain('Mã vị trí công việc')
    await setColumnVisible(page, 'Đơn vị công tác', true)
    await expect(page.getByTestId('th_departmentName')).toBeVisible()
  })

  test('VTCV-N03 Lọc theo cột "Tên vị trí công việc" (icon lọc trên header)', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('03'))).toBeVisible({ timeout: 20_000 })
    await applyTextColumnFilter(page, 'name', 'Tên vị trí công việc', nameOf('03'))
    await expect(rows(page)).toHaveCount(1, { timeout: 15_000 })
    await expect(rows(page).first()).toContainText(nameOf('03'))
  })

  test('VTCV-N04 Phân trang phía server: trang sau/trước, đổi số dòng', async ({ page }) => {
    const m = (await rangeLabel(page).innerText()).match(/1–(\d+) \/ (\d+)/)
    expect(m, 'nhãn phân trang dạng "1–N / tổng"').toBeTruthy()
    const size = Number(m![1])
    const total = Number(m![2])
    expect(total).toBeGreaterThan(size * 2)
    note(`Số dòng/trang mặc định: ${size}; tổng ${total}`)
    const first = ((await rows(page).first().innerText()) ?? '').trim()
    await page.getByTitle('Trang sau').click()
    await expect(rangeLabel(page)).toContainText(`${size + 1}–${size * 2} / ${total}`)
    await expect(rows(page).first()).not.toHaveText(first)
    await page.getByTitle('Trang trước').click()
    await expect(rangeLabel(page)).toContainText(`1–${size} / ${total}`)
    await setPageSize(page, 50)
    await expect(rangeLabel(page)).toContainText(`1–50 / ${total}`)
    await expect(rows(page)).toHaveCount(50, { timeout: 20_000 })
  })

  test('VTCV-N06 Hệ thống: tải trang + F5 không lỗi console, không request 4xx/5xx', async ({ page }) => {
    await page.waitForLoadState('networkidle') // chờ lưới nạp xong, tránh bắt lỗi do request dở dang bị hủy khi F5
    const guards = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('page_vi_tri_cong_viec')).toBeVisible({ timeout: 30_000 })
    await expect(rows(page).first()).toBeVisible({ timeout: 40_000 })
    await page.waitForLoadState('networkidle')
    expect(guards.badResponses, guards.badResponses.join('\n')).toEqual([])
    expect(guards.errors.filter(e => !/favicon|ResizeObserver/i.test(e)), guards.errors.join('\n')).toEqual([])
  })

  // ── Nhóm vị trí sử dụng (picker trong dialog Định mức cấp phát) ──

  test('VTCV-NV01 Nhóm vị trí sử dụng: tạo nhanh trong picker, chọn, ô hiện tên nhóm', async ({ page }) => {
    const dlg = await openGroupPicker(page)
    await createGroupInPicker(page, dlg, '01', 'Ghi chu nhom E2E')
    await searchGroup(dlg, grpCode('01'))
    await expect(groupRow(dlg, '01')).toHaveCount(1, { timeout: 20_000 })
    await expect(groupRow(dlg, '01')).toContainText(grpName('01'))
    await expect(groupRow(dlg, '01')).toContainText('Ghi chu nhom E2E')
    await groupRow(dlg, '01').click()
    await dlg.getByTestId('btn_xac_nhan_chon').click()
    await expect(dlg).toBeHidden()
    await expect(page.getByTestId('cmb_nhom_vi_tri_su_dung')).toContainText(grpName('01'))
  })

  test('VTCV-NV02 Nhóm vị trí sử dụng: bỏ trống Tên/Mã -> toast "bắt buộc", dialog giữ mở; hủy không tạo rác', async ({ page }) => {
    const dlg = await openGroupPicker(page)
    await dlg.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeVisible()
    await grpDlg(page).getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Tên nhóm vị trí sử dụng là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Mã nhóm vị trí sử dụng là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeVisible()
    await page.getByTestId('inp_ten_nhom_vtsd').fill(grpName('02'))
    await page.getByTestId('inp_ma_nhom_vtsd').fill(grpCode('02'))
    await grpDlg(page).getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeHidden()
    await searchGroup(dlg, grpCode('02'))
    await expect(dlg.getByText('Không có dữ liệu')).toBeVisible({ timeout: 20_000 })
  })

  test('VTCV-NV03 Nhóm vị trí sử dụng: trùng mã -> báo lỗi, dialog giữ mở, không có bản ghi thứ 2', async ({ page }) => {
    const dlg = await openGroupPicker(page)
    await dlg.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_nhom_vtsd').fill(`${grpName('01')} trung`)
    await page.getByTestId('inp_ma_nhom_vtsd').fill(grpCode('01'))
    await grpDlg(page).getByTestId('btn_luu').click()
    await expect(page.getByText(/đã tồn tại|đã được sử dụng|trùng/i).first()).toBeVisible({ timeout: 20_000 })
    note(`Thông báo: "${await textOf(page.getByText(/đã tồn tại|đã được sử dụng|trùng/i))}"`)
    await expect(page.getByTestId('inp_ten_nhom_vtsd')).toBeVisible()
    await grpDlg(page).getByTestId('btn_huy').click()
    await searchGroup(dlg, grpCode('01'))
    await expect(groupRow(dlg, '01')).toHaveCount(1, { timeout: 20_000 })
  })

  test('VTCV-NV04 Nhóm vị trí sử dụng: Sửa tên + ghi chú trong picker, mở lại thấy giá trị mới', async ({ page }) => {
    const dlg = await openGroupPicker(page)
    await searchGroup(dlg, grpCode('01'))
    const row = groupRow(dlg, '01')
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_sua_nhom_vtsd_"]').click()
    await expect(page.getByTestId('inp_ten_nhom_vtsd')).toHaveValue(grpName('01'))
    await page.getByTestId('inp_ten_nhom_vtsd').fill(`${grpName('01')} sua`)
    await page.getByTestId('ta_ghi_chu_nhom_vtsd').fill('Ghi chu sau khi sua')
    await grpDlg(page).getByTestId('btn_luu').click()
    await expect(toastBy(page, /Cập nhật .*thành công/)).toBeVisible({ timeout: 25_000 })
    await searchGroup(dlg, grpCode('01'))
    await expect(groupRow(dlg, '01')).toContainText(`${grpName('01')} sua`, { timeout: 20_000 })
    await expect(groupRow(dlg, '01')).toContainText('Ghi chu sau khi sua')
  })

  test('VTCV-NV05 Nhóm vị trí sử dụng: Xóa nhóm chưa dùng (Hủy giữ nguyên, Xóa thì biến mất)', async ({ page }) => {
    const dlg = await openGroupPicker(page)
    await createGroupInPicker(page, dlg, '05')
    await searchGroup(dlg, grpCode('05'))
    const row = groupRow(dlg, '05')
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_nhom_vtsd_"]').click()
    await expect(page.getByRole('alertdialog')).toContainText(grpName('05'))
    await cancelDelete(page)
    await expect(row).toHaveCount(1)
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_nhom_vtsd_"]').click()
    await confirmDelete(page)
    await expect(toastBy(page, 'Xóa nhóm vị trí sử dụng thành công')).toBeVisible({ timeout: 20_000 })
    await expect(groupRow(dlg, '05')).toHaveCount(0, { timeout: 20_000 })
  })

  test('VTCV-N05 Phím tắt danh sách: Insert mở dialog Thêm mới (CLAUDE.md mục 4.6)', async ({ page }) => {
    await page.getByRole('heading', { name: 'Vị trí công việc' }).click()
    await page.keyboard.press('Insert')
    await expect(page.getByTestId('inp_ten_vi_tri_cong_viec'), 'phím tắt Insert không mở dialog Thêm mới').toBeVisible({ timeout: 5_000 })
  })
})
