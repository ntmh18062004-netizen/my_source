import { expect, test, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE, RUN_ID, pickCombo } from '../../helpers/taisan'
import {
  applyTextColumnFilter,
  cancelDelete,
  confirmDelete,
  deleteAllMine,
  downloadXlsx,
  openComboRows,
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
 * E2E danh mục "Thành viên" (nhân viên; agent danhmuc-b, tiền tố TVIEN). Route: /#/tai-san/danh-muc/thanh-vien.
 * Bổ sung cho thanh-vien-xoa.spec.ts (xóa chặn, dùng API): spec này đi HOÀN TOÀN qua UI. Lưu ý: màn CÓ dialog Thêm/Sửa/Xem (ThanhVienDialog).
 *
 * data-qa: page_thanh_vien, row_thanh_vien, link_ma_<id>, btn_sua_/btn_xoa_/btn_xem_<id> (hover), btn_them_moi;
 * dialog: dlg_thanh_vien, inp_ma_nv, sel_gioi_tinh, inp_ho_ten, inp_dien_thoai, inp_email, dt_ngay_sinh, sel_trang_thai, cmb_phong_ban, cmb_chuc_vu, btn_luu/btn_huy;
 * toolbar: i_tim_kiem (tìm phía SERVER, debounce 800 ms), sel_status, btn_bo_loc (Loại thành viên), btn_lam_moi, btn_dong_bo_amis, btn_xuat_excel, btn_thiet_lap_bang;
 * bulk: chk_all/chk_row, btn_chon_tat_ca, btn_xuat_excel_da_chon, btn_xoa_nhieu.
 * Bẫy: tìm kiếm là request GET có từ khóa (chờ waitForResponse), phân trang phía server; "không có dòng" assert bằng state_empty;
 * thành viên mới không nhập Mã -> BE tự sinh mã tiền tố TS-.
 */
const ROUTE = '/#/tai-san/danh-muc/thanh-vien'
// Khi gỡ lỗi từng phần: đặt DMB_RUN_ID cố định + DMB_KEEP=1 để dữ liệu giữ lại giữa các lần chạy (lần chạy chính thức không đặt hai biến này)
const RID = process.env.DMB_RUN_ID ?? RUN_ID
const P = `E2E-${RID}-DMBTV`
const code = (n: string): string => `${P}-${n}`
const nameOf = (n: string): string => `Thanh vien ${P}-${n}`

const rows = (page: Page): Locator => page.getByTestId('row_thanh_vien')
const rowByName = (page: Page, name: string): Locator => rows(page).filter({ hasText: name })

async function gotoTV(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_thanh_vien')).toBeVisible({ timeout: 30_000 })
  await expect(rows(page).first()).toBeVisible({ timeout: 40_000 })
}

/** Tìm phía server: gõ từ khóa và chờ response GET chứa từ khóa, rồi chờ lưới hết trạng thái tải */
async function searchServer(page: Page, keyword: string): Promise<void> {
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && urlHas(r.url(), keyword), { timeout: 25_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await resp
  await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 20_000 })
}

interface Member {
  n: string
  code?: string
  phone?: string
  email?: string
  nu?: boolean
  dob?: string
  ngung?: boolean
  fk?: boolean
}

interface Created {
  dept: string
  pos: string
}

/** Mở dialog Thêm, điền, Lưu; `fk` = chọn dòng đầu Phòng ban + Chức vụ (trả về nhãn đã chọn) */
async function createMember(page: Page, m: Member): Promise<Created> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
  await page.getByTestId('inp_ho_ten').fill(nameOf(m.n))
  if (m.code) await page.getByTestId('inp_ma_nv').fill(m.code)
  if (m.phone) await page.getByTestId('inp_dien_thoai').fill(m.phone)
  if (m.email) await page.getByTestId('inp_email').fill(m.email)
  if (m.nu) await selectOption(page, 'sel_gioi_tinh', 'Nữ')
  if (m.dob) {
    await page.getByTestId('dt_ngay_sinh').fill(m.dob)
    await page.getByTestId('dt_ngay_sinh').blur()
  }
  if (m.ngung) await selectOption(page, 'sel_trang_thai', 'Ngưng')
  const out: Created = { dept: '', pos: '' }
  if (m.fk) {
    await pickCombo(page, 'cmb_phong_ban')
    await pickCombo(page, 'cmb_chuc_vu')
    out.dept = ((await page.getByTestId('cmb_phong_ban').innerText()) ?? '').trim()
    out.pos = ((await page.getByTestId('cmb_chuc_vu').innerText()) ?? '').trim()
  }
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm nhân viên thành công')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByTestId('inp_ho_ten')).toBeHidden({ timeout: 10_000 })
  return out
}

async function rowAction(page: Page, name: string, prefix: 'btn_sua_' | 'btn_xoa_', waitFor: Locator): Promise<void> {
  const row = rowByName(page, name)
  await expect(async () => {
    await row.hover()
    await row.locator(`[data-qa^="${prefix}"]`).click({ timeout: 4_000 })
    await expect(waitFor).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

const openEdit = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_sua_', page.getByTestId('inp_ho_ten'))
const openDelete = (page: Page, name: string): Promise<void> => rowAction(page, name, 'btn_xoa_', page.getByRole('alertdialog'))

/** Mã nhân viên hiển thị ở link của dòng */
const codeOf = async (page: Page, name: string): Promise<string> => ((await rowByName(page, name).locator('[data-qa^="link_ma_"]').innerText()) ?? '').trim()

test.describe.configure({ mode: 'serial' })

test.describe('Thành viên - CRUD qua UI', () => {
  let fk: Created = { dept: '', pos: '' }
  let autoCode01 = ''

  test.beforeEach(async ({ page }) => {
    await gotoTV(page)
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(300_000)
    if (process.env.DMB_KEEP) return
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    try {
      await gotoTV(page)
      await searchServer(page, P)
      await deleteAllMine(page, 'row_thanh_vien', P)
    } finally {
      await ctx.close()
    }
  })

  test('TVIEN-01 Tạo mới để trống Mã -> BE tự sinh TS-..., mở lại so sánh từng field', async ({ page }) => {
    await searchServer(page, P)
    fk = await createMember(page, { n: '01', phone: '0912345678', email: `tv.${RID.toLowerCase()}@example.com`, nu: true, dob: '15-06-1990', fk: true })
    await searchServer(page, nameOf('01'))
    const row = rowByName(page, nameOf('01'))
    await expect(row).toBeVisible({ timeout: 20_000 })
    await expect(row).toContainText('Đang làm việc')
    await expect(row).toContainText('0912345678')
    await expect(row).toContainText(fk.dept)
    await expect(row).toContainText(fk.pos)
    autoCode01 = await codeOf(page, nameOf('01'))
    expect(autoCode01).toMatch(/^TS-/)
    note(`BE tự sinh mã ${autoCode01}; phòng ban "${fk.dept}", chức vụ "${fk.pos}"`)
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByText('Sửa nhân viên')).toBeVisible()
    await expect(page.getByTestId('inp_ma_nv')).toHaveValue(autoCode01)
    await expect(page.getByTestId('inp_ho_ten')).toHaveValue(nameOf('01'))
    await expect(page.getByTestId('inp_dien_thoai')).toHaveValue('0912345678')
    await expect(page.getByTestId('inp_email')).toHaveValue(`tv.${RID.toLowerCase()}@example.com`)
    await expect(page.getByTestId('sel_gioi_tinh')).toContainText('Nữ')
    await expect(page.getByTestId('dt_ngay_sinh')).toHaveValue('15-06-1990')
    await expect(page.getByTestId('sel_trang_thai')).toContainText('Hoạt động')
    await expect(page.getByTestId('cmb_phong_ban')).toContainText(fk.dept)
    await expect(page.getByTestId('cmb_chuc_vu')).toContainText(fk.pos)
  })

  test('TVIEN-02 Tạo mới có nhập mã tự đặt: giữ đúng mã', async ({ page }) => {
    await searchServer(page, P)
    await createMember(page, { n: '02', code: code('MA02') })
    await searchServer(page, nameOf('02'))
    await expect(rowByName(page, nameOf('02')).locator('[data-qa^="link_ma_"]')).toHaveText(code('MA02'), { timeout: 20_000 })
    await rowByName(page, nameOf('02')).locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ma_nv')).toHaveValue(code('MA02'))
  })

  test('TVIEN-03 Sửa họ tên + điện thoại, mở lại thấy giá trị mới', async ({ page }) => {
    await searchServer(page, nameOf('01'))
    await openEdit(page, nameOf('01'))
    await expect(page.getByTestId('inp_ho_ten')).toHaveValue(nameOf('01')) // chờ nạp chi tiết xong
    await page.getByTestId('inp_ho_ten').fill(`${nameOf('01')} sua`)
    await page.getByTestId('inp_dien_thoai').fill('0987654321')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Cập nhật nhân viên thành công')).toBeVisible({ timeout: 25_000 })
    await searchServer(page, `${nameOf('01')} sua`)
    const row = rowByName(page, `${nameOf('01')} sua`)
    await expect(row).toBeVisible({ timeout: 20_000 })
    await expect(row).toContainText('0987654321')
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ho_ten')).toHaveValue(`${nameOf('01')} sua`)
    await expect(page.getByTestId('inp_dien_thoai')).toHaveValue('0987654321')
    // các field không sửa phải còn nguyên (bắt lỗi "mất field" khi PUT ghi đè)
    await expect(page.getByTestId('inp_ma_nv')).toHaveValue(autoCode01)
    await expect(page.getByTestId('inp_email')).toHaveValue(`tv.${RID.toLowerCase()}@example.com`)
    await expect(page.getByTestId('sel_gioi_tinh')).toContainText('Nữ')
    await expect(page.getByTestId('dt_ngay_sinh')).toHaveValue('15-06-1990')
    await expect(page.getByTestId('cmb_phong_ban')).toContainText(fk.dept)
    await expect(page.getByTestId('cmb_chuc_vu')).toContainText(fk.pos)
  })

  test('TVIEN-04 Trạng thái Ngưng hiện "Đã nghỉ việc"; lọc theo trạng thái (server)', async ({ page }) => {
    await searchServer(page, P)
    await createMember(page, { n: '04', ngung: true })
    await searchServer(page, nameOf('04'))
    await expect(rowByName(page, nameOf('04'))).toContainText('Đã nghỉ việc', { timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Đang làm việc')
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Đã nghỉ việc')
    await expect(rowByName(page, nameOf('04'))).toBeVisible({ timeout: 20_000 })
    await selectOption(page, 'sel_status', 'Tất cả trạng thái')
    await rowByName(page, nameOf('04')).locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('sel_trang_thai')).toContainText('Ngưng')
  })

  test('TVIEN-05 Bỏ trống Họ tên: toast nêu "Họ tên", dialog giữ mở', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Họ tên là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
  })

  test('TVIEN-06 Điện thoại sai định dạng: toast nêu "Điện thoại"', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ho_ten').fill(nameOf('06'))
    await page.getByTestId('inp_dien_thoai').fill('12345')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Điện thoại không hợp lệ')).toBeVisible()
    await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
  })

  test('TVIEN-07 Email sai định dạng: toast nêu "Email"', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ho_ten').fill(nameOf('07'))
    await page.getByTestId('inp_email').fill('khong-phai-email')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Email không hợp lệ')).toBeVisible()
    await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
  })

  test('TVIEN-08 Khi Sửa, xóa trống Mã NV: toast "Mã nhân viên là bắt buộc"', async ({ page }) => {
    await searchServer(page, `${nameOf('01')} sua`)
    await openEdit(page, `${nameOf('01')} sua`)
    await expect(page.getByTestId('inp_ma_nv')).toHaveValue(autoCode01)
    await page.getByTestId('inp_ma_nv').fill('')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Mã nhân viên là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
  })

  test('TVIEN-09 Độ dài tối đa Họ tên 200 / Điện thoại 20', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ho_ten').fill('H'.repeat(250))
    await page.getByTestId('inp_dien_thoai').fill('9'.repeat(30))
    await expect(page.getByTestId('inp_ho_ten')).toHaveValue('H'.repeat(200))
    await expect(page.getByTestId('inp_dien_thoai')).toHaveValue('9'.repeat(20))
  })

  test('TVIEN-10 Trùng mã NV khi TẠO: toast "Mã ... đã tồn tại", dialog giữ mở, không có bản ghi thứ 2', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ho_ten').fill(`${nameOf('02')} trung`)
    await page.getByTestId('inp_ma_nv').fill(code('MA02'))
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, `Mã ${code('MA02')} đã tồn tại`)).toBeVisible({ timeout: 20_000 })
    note(`Toast: "${await textOf(toastBy(page, 'đã tồn tại'))}"`)
    await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await searchServer(page, code('MA02'))
    await expect(rows(page)).toHaveCount(1, { timeout: 20_000 })
    await expect(rows(page).first()).not.toContainText('trung')
  })

  test('TVIEN-11 Trùng mã NV khi SỬA (đổi sang mã người khác): báo lỗi, giữ mã cũ', async ({ page }) => {
    await searchServer(page, P)
    await createMember(page, { n: '11' })
    await searchServer(page, nameOf('11'))
    const own = await codeOf(page, nameOf('11'))
    await openEdit(page, nameOf('11'))
    await expect(page.getByTestId('inp_ma_nv')).toHaveValue(own)
    await page.getByTestId('inp_ma_nv').fill(code('MA02'))
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText(/đã tồn tại/).first()).toBeVisible({ timeout: 20_000 })
    note(`Thông báo: "${await textOf(page.getByText(/đã tồn tại/))}"`)
    await expect(page.getByTestId('inp_ho_ten')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('btn_lam_moi').click()
    await expect(rowByName(page, nameOf('11')).locator('[data-qa^="link_ma_"]')).toHaveText(own, { timeout: 20_000 })
  })

  test('TVIEN-12 Hủy giữa chừng không tạo rác; mở lại form trống', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ho_ten').fill(nameOf('12'))
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ho_ten')).toBeHidden()
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ho_ten')).toHaveValue('')
    await expect(page.getByTestId('inp_ma_nv')).toHaveValue('')
    await page.getByTestId('btn_huy').click()
    await searchServer(page, nameOf('12'))
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('TVIEN-13 Xóa thành viên: Hủy giữ nguyên, Xóa thì dòng biến mất', async ({ page }) => {
    // Môi trường dùng chung: phiên khác có thể chọn thành viên E2E mới tạo (đầu danh sách) làm người giữ tài sản -> BE chặn xóa (409).
    // Khi gặp đúng tình huống đó thì tạo thành viên khác và thử lại (tối đa 3 lần); lỗi khác 409 vẫn là Fail.
    await searchServer(page, P)
    let done = false
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const n = attempt === 0 ? '13' : `13R${attempt}`
      await createMember(page, { n })
      await searchServer(page, nameOf(n))
      await expect(rowByName(page, nameOf(n))).toBeVisible({ timeout: 20_000 })
      await openDelete(page, nameOf(n))
      await expect(page.getByRole('alertdialog')).toContainText(`"${nameOf(n)}"`)
      await cancelDelete(page)
      await expect(rowByName(page, nameOf(n))).toHaveCount(1)
      await openDelete(page, nameOf(n))
      const delResp = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().includes('/employees/'), { timeout: 60_000 })
      await confirmDelete(page)
      const resp = await delResp
      const body = await resp.text().catch(() => '')
      if (resp.status() === 409 && body.includes('EMPLOYEE_IN_USE')) {
        note(`Lần ${attempt + 1}: BE chặn xóa 409 vì thành viên vừa tạo đã bị tài sản của phiên khác tham chiếu (${body.slice(0, 120)}); thử lại với thành viên khác`)
        await page.getByTestId('btn_lam_moi').click()
        continue
      }
      expect(resp.status(), `DELETE trả ${resp.status()}: ${body.slice(0, 200)}`).toBeLessThan(300)
      await expect(toastBy(page, 'Xóa thành viên thành công')).toBeVisible({ timeout: 25_000 })
      await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
      done = true
    }
    expect(done, 'không xóa được thành viên mới tạo sau 3 lần (liên tục bị tham chiếu)').toBe(true)
  })

  test('TVIEN-14 Tìm kiếm theo tên (server); từ khóa lạ -> "Không có dữ liệu"; xóa từ khóa có dòng lại', async ({ page }) => {
    await searchServer(page, `${nameOf('01')} sua`)
    await expect(rowByName(page, `${nameOf('01')} sua`)).toBeVisible({ timeout: 20_000 })
    await searchServer(page, `khong-co-${RID}`)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('i_tim_kiem').fill('')
    await expect(rows(page).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('state_empty')).toHaveCount(0)
  })

  test('TVIEN-15 Bộ lọc "Loại thành viên": mở/áp dụng được, lọc đúng (server)', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('01'))).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_loai_thanh_vien_owner').click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    // Thành viên E2E là "Nhân viên/Người dùng": lọc chỉ "Chủ sở hữu" thì không còn dòng nào của lần chạy
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    await page.getByTestId('btn_dong_bo_loc').click() // "Bộ lọc mặc định" chỉ đặt lại, không đóng drawer
    await expect(rowByName(page, nameOf('01'))).toBeVisible({ timeout: 20_000 })
  })

  test('TVIEN-16 Chọn nhiều dòng + "Xuất Excel đã chọn": file chỉ có 2 dòng đã chọn', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('02'))).toBeVisible({ timeout: 20_000 })
    await rowByName(page, `${nameOf('01')} sua`).getByTestId('chk_row').check()
    await rowByName(page, nameOf('02')).getByTestId('chk_row').check()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel_da_chon'))
    expect(data.length).toBe(3) // tiêu đề + 2 dòng
    const body = data.slice(1).map(r => r.join('|'))
    expect(body.some(l => l.includes(`${nameOf('01')} sua`))).toBe(true)
    expect(body.some(l => l.includes(nameOf('02')))).toBe(true)
  })

  test('TVIEN-17 Xuất Excel: đúng cột đang hiển thị và dòng đang lọc', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('02'))).toBeVisible({ timeout: 20_000 })
    const { filename, rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(filename).toMatch(/^thanh-vien_\d{8}\.xlsx$/)
    expect(data[0]).toEqual(['Họ và tên', 'Số điện thoại', 'Mã nhân viên', 'Email công ty', 'Đơn vị công tác', 'Vị trí công việc', 'Loại thành viên', 'Trạng thái', 'Ngày nghỉ việc', 'Email tài khoản', 'Nguồn dữ liệu'])
    const line = data.find(r => r[0] === `${nameOf('01')} sua`)
    expect(line, 'không thấy thành viên 01 trong file').toBeTruthy()
    expect(line![1]).toBe('0987654321')
    expect(line![2]).toBe(autoCode01)
    expect(line![4]).toBe(fk.dept)
    expect(line![7]).toBe('Đang làm việc')
    expect(line![10]).toBe('Tạo tại Tài Sản')
  })

  test('TVIEN-18 Đồng bộ từ hệ thống: toast "Đồng bộ thành công. Phòng ban: ... | Chức vụ: ... | Nhân viên: ..."', async ({ page }) => {
    test.setTimeout(240_000)
    await page.getByTestId('btn_dong_bo_amis').click()
    await expect(toastBy(page, /Đồng bộ (thành công|xong)/)).toBeVisible({ timeout: 200_000 })
    await expect(toastBy(page, /Phòng ban:.*\|.*Chức vụ:.*\|.*Nhân viên:/)).toBeVisible()
    note(`Toast: "${await textOf(toastBy(page, /Đồng bộ/))}"`)
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
  })

  test('TVIEN-19 Dòng "Được đồng bộ" chỉ xem: chỉ nút Xem, dialog khóa, không có nút Lưu', async ({ page }) => {
    await setPageSize(page, 100)
    await expect(rangeLabel(page)).toContainText(/1–100 \/ /)
    // Dòng "Được đồng bộ" có thể nằm ở trang cuối: thử trang đầu, trang cuối rồi lùi vài trang
    const synced = rows(page).filter({ has: page.locator('[data-qa^="badge_nguon_du_lieu_"]', { hasText: 'Được đồng bộ' }) }).first()
    let has = await synced.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true).catch(() => false)
    if (!has) await page.getByTitle('Trang cuối').click()
    for (let i = 0; i < 4 && !has; i++) {
      has = await synced.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true).catch(() => false)
      if (!has) await page.getByTitle('Trang trước').click()
    }
    test.skip(!has, 'Không tìm thấy thành viên "Được đồng bộ" ở trang đầu và 5 trang cuối (Blocked: thiếu dữ liệu nguồn đồng bộ trong môi trường)')
    await synced.hover()
    await expect(synced.locator('[data-qa^="btn_xem_"]')).toHaveCount(1)
    await expect(synced.locator('[data-qa^="btn_sua_"]')).toHaveCount(0)
    await expect(synced.locator('[data-qa^="btn_xoa_"]')).toHaveCount(0)
    await synced.locator('[data-qa^="btn_xem_"]').click()
    await expect(page.getByText('Chi tiết nhân viên')).toBeVisible()
    await expect(page.getByTestId('inp_ho_ten')).toBeDisabled()
    await expect(page.getByTestId('inp_ma_nv')).toBeDisabled()
    await expect(page.getByTestId('btn_luu')).toHaveCount(0)
    await page.getByTestId('btn_dong').click()
  })

  test('TVIEN-20 Phân trang phía server: trang sau/trước, đổi số dòng', async ({ page }) => {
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

  test('TVIEN-N01 Chọn tất cả kết quả lọc: "Chọn tất cả N" rồi Bỏ chọn', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('02'))).toBeVisible({ timeout: 20_000 })
    const total = await rows(page).count()
    await rows(page).first().getByTestId('chk_row').check()
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
  })

  test('TVIEN-N02 Ẩn cột "Email công ty" bằng Thiết lập bảng: biến khỏi lưới và file Excel; hiện lại được', async ({ page }) => {
    await expect(page.getByTestId('th_companyEmail')).toBeVisible()
    await setColumnVisible(page, 'Email công ty', false)
    await expect(page.getByTestId('th_companyEmail')).toHaveCount(0)
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(data[0]).not.toContain('Email công ty')
    expect(data[0]).toContain('Họ và tên')
    await setColumnVisible(page, 'Email công ty', true)
    await expect(page.getByTestId('th_companyEmail')).toBeVisible()
  })

  test('TVIEN-N03 Lọc theo cột "Họ và tên" (icon lọc trên header): chỉ còn thành viên khớp', async ({ page }) => {
    await searchServer(page, P)
    await expect(rowByName(page, nameOf('02'))).toBeVisible({ timeout: 20_000 })
    await applyTextColumnFilter(page, 'fullName', 'Họ và tên', nameOf('02'))
    await expect(rows(page)).toHaveCount(1, { timeout: 15_000 })
    await expect(rows(page).first()).toContainText(nameOf('02'))
  })

  test('TVIEN-N04 Liên màn hình: thành viên mới tạo xuất hiện ở ô "Người quản lý" của dialog Cơ cấu tổ chức', async ({ page }) => {
    await page.goto('/#/tai-san/danh-muc/co-cau-to-chuc')
    await expect(page.getByTestId('page_co_cau_to_chuc')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
    const list = await openComboRows(page, 'cmb_nguoi_quan_ly', `${nameOf('02')}`)
    await expect(list.filter({ hasText: nameOf('02') })).toHaveCount(1, { timeout: 20_000 })
    await page.keyboard.press('Escape')
  })

  test('TVIEN-N06 Hệ thống: tải trang + F5 không lỗi console, không request 4xx/5xx', async ({ page }) => {
    await page.waitForLoadState('networkidle') // chờ lưới nạp xong, tránh bắt lỗi do request dở dang bị hủy khi F5
    const guards = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('page_thanh_vien')).toBeVisible({ timeout: 30_000 })
    await expect(rows(page).first()).toBeVisible({ timeout: 40_000 })
    await page.waitForLoadState('networkidle')
    expect(guards.badResponses, guards.badResponses.join('\n')).toEqual([])
    expect(guards.errors.filter(e => !/favicon|ResizeObserver/i.test(e)), guards.errors.join('\n')).toEqual([])
  })

  test('TVIEN-N05 Phím tắt danh sách: Insert mở dialog Thêm mới (CLAUDE.md mục 4.6)', async ({ page }) => {
    await page.getByRole('heading', { name: 'Thành viên' }).click()
    await page.keyboard.press('Insert')
    await expect(page.getByTestId('inp_ho_ten'), 'phím tắt Insert không mở dialog Thêm mới').toBeVisible({ timeout: 5_000 })
  })
})
