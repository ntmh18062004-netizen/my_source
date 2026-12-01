import { expect, test, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE, RUN_ID, pickCombo } from '../../helpers/taisan'
import {
  applyTextColumnFilter,
  cancelDelete,
  confirmDelete,
  deleteAllMine,
  downloadXlsx,
  openComboRows,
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
 * E2E danh mục "Cơ cấu tổ chức" (agent danhmuc-b, tiền tố CCTC). Route: /#/tai-san/danh-muc/co-cau-to-chuc.
 * Bổ sung cho co-cau-to-chuc-don-vi-quan-ly.spec.ts (dialog Phân cấp, dùng API) và co-cau-to-chuc-xoa.spec.ts (xóa, dùng API):
 * spec này đi HOÀN TOÀN qua UI - tạo/sửa/mở lại so từng field, validate, trùng mã, cây cha-con, tìm kiếm/lọc/chọn nhiều/Excel/phân trang,
 * đồng bộ chỉ-xem, Phân cấp quản lý (đặt rồi gỡ ngay trong cùng test để không đổi tập đơn vị quản lý thật).
 *
 * data-qa: page_co_cau_to_chuc, row_co_cau_to_chuc, link_ma_<id>, btn_sua_/btn_xoa_/btn_xem_<id> (lộ khi hover), btn_toggle_<id> (+/-),
 * dialog: inp_ma_phong_ban, inp_ma_tham_chieu, inp_ten_phong_ban, ta_mo_ta, sel_trang_thai, cmb_nguoi_quan_ly, cmb_phong_ban_cap_tren, btn_luu/btn_huy;
 * toolbar: i_tim_kiem, sel_status, btn_bo_loc, btn_lam_moi, btn_dong_bo_amis, btn_xuat_excel, btn_thiet_lap_bang; bulk: chk_all/chk_row, btn_chon_tat_ca, btn_bo_chon, btn_xoa_nhieu.
 * Bẫy: danh sách tải TOÀN BỘ đơn vị 1 lần (>1000 dòng, phân trang/tìm kiếm phía client, debounce 800 ms) nên luôn lọc theo tiền tố mã của lần chạy trước khi thao tác;
 * "không có dòng" phải assert bằng state_empty (toHaveCount(0) ngay sau fill sẽ đạt giả).
 */
const ROUTE = '/#/tai-san/danh-muc/co-cau-to-chuc'
// Khi gỡ lỗi từng phần: đặt DMB_RUN_ID cố định + DMB_KEEP=1 để dữ liệu giữ lại giữa các lần chạy (lần chạy chính thức không đặt hai biến này)
const RID = process.env.DMB_RUN_ID ?? RUN_ID
const P = `E2E-${RID}-DMBCC`
const code = (n: string): string => `${P}-${n}`
const nameOf = (c: string): string => `Phong ban ${c}`

const rows = (page: Page): Locator => page.getByTestId('row_co_cau_to_chuc')
/** Dòng theo mã (qua chữ ĐÚNG của link mã: dòng con khớp cả mã cha ở cột "Thuộc" nếu lọc theo hasText) */
const rowByCode = (page: Page, c: string): Locator => rows(page).filter({ has: page.getByText(c, { exact: true }) })

async function gotoCCTC(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_co_cau_to_chuc')).toBeVisible({ timeout: 30_000 })
  await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
}

/** Gõ từ khóa (lọc client, debounce 800 ms) và chờ có dòng khớp mã `expectCode` */
async function searchAndWait(page: Page, keyword: string, expectCode?: string): Promise<void> {
  await page.getByTestId('i_tim_kiem').fill(keyword)
  if (expectCode) await expect(rowByCode(page, expectCode)).toBeVisible({ timeout: 30_000 })
}

interface Dept {
  code: string
  name: string
  description?: string
  refCode?: string
  ngung?: boolean
  parentCode?: string
  manager?: boolean
}

/** Mở dialog Thêm, điền, Lưu, chờ toast + dialog đóng; trả về nhãn người quản lý đã chọn (nếu có) */
async function createDept(page: Page, d: Dept): Promise<string> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
  await page.getByTestId('inp_ma_phong_ban').fill(d.code)
  await page.getByTestId('inp_ten_phong_ban').fill(d.name)
  if (d.refCode) await page.getByTestId('inp_ma_tham_chieu').fill(d.refCode)
  if (d.description) await page.getByTestId('ta_mo_ta').fill(d.description)
  if (d.ngung) await selectOption(page, 'sel_trang_thai', 'Ngưng')
  let manager = ''
  if (d.manager) {
    await pickCombo(page, 'cmb_nguoi_quan_ly', undefined, 1) // dòng 0 là "(Không chọn)"
    manager = ((await page.getByTestId('cmb_nguoi_quan_ly').innerText()) ?? '').trim()
  }
  if (d.parentCode) await pickComboKeyword(page, 'cmb_phong_ban_cap_tren', d.parentCode)
  await page.getByTestId('btn_luu').click()
  await expect(toastBy(page, 'Thêm phòng ban thành công')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByTestId('inp_ma_phong_ban')).toBeHidden({ timeout: 10_000 })
  return manager
}

async function openEditByButton(page: Page, c: string): Promise<void> {
  const row = rowByCode(page, c)
  await expect(async () => {
    await row.hover()
    await row.locator('[data-qa^="btn_sua_"]').click({ timeout: 4_000 })
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

interface FormExpect {
  code: string
  name: string
  description?: string
  refCode?: string
  status?: string
  parent?: string
  manager?: string
}

async function expectForm(page: Page, f: FormExpect): Promise<void> {
  await expect(page.getByTestId('inp_ma_phong_ban')).toHaveValue(f.code)
  await expect(page.getByTestId('inp_ten_phong_ban')).toHaveValue(f.name)
  await expect(page.getByTestId('ta_mo_ta')).toHaveValue(f.description ?? '')
  await expect(page.getByTestId('inp_ma_tham_chieu')).toHaveValue(f.refCode ?? '')
  await expect(page.getByTestId('sel_trang_thai')).toContainText(f.status ?? 'Hoạt động')
  if (f.parent) await expect(page.getByTestId('cmb_phong_ban_cap_tren')).toContainText(f.parent)
  else await expect(page.getByTestId('cmb_phong_ban_cap_tren')).toContainText('Chọn phòng ban cấp trên')
  if (f.manager) await expect(page.getByTestId('cmb_nguoi_quan_ly')).toContainText(f.manager)
  else await expect(page.getByTestId('cmb_nguoi_quan_ly')).toContainText('Chọn người quản lý')
}

/** Số trong "Tổng số: N bản ghi" của phân trang */
async function totalRecords(page: Page): Promise<number> {
  const t = (await page.getByText(/Tổng số:/).first().innerText()).replace(/[^\d]/g, '')
  return Number(t)
}

test.describe.configure({ mode: 'serial' })

test.describe('Cơ cấu tổ chức - CRUD qua UI', () => {
  let manager01 = ''

  test.beforeEach(async ({ page }) => {
    await gotoCCTC(page)
  })

  test.afterAll(async ({ browser }) => {
    // Dọn mọi đơn vị E2E của lần chạy này qua UI (chọn tất cả kết quả lọc theo tiền tố -> Xóa nhiều; con xóa trước cha)
    test.setTimeout(300_000)
    if (process.env.DMB_KEEP) return
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    try {
      await gotoCCTC(page)
      await page.getByTestId('i_tim_kiem').fill(P)
      await deleteAllMine(page, 'row_co_cau_to_chuc', P)
    } finally {
      await ctx.close()
    }
  })

  test('CCTC-01 Tạo phòng ban hợp lệ, mở lại so sánh từng field', async ({ page }) => {
    await searchAndWait(page, P)
    const c = code('01')
    manager01 = await createDept(page, { code: c, name: nameOf(c), description: 'Mo ta E2E co cau', refCode: `ref-${RID}-01`, manager: true })
    await searchAndWait(page, P, c)
    const row = rowByCode(page, c)
    await expect(row).toContainText(nameOf(c))
    await expect(row).toContainText('Đang theo dõi')
    await expect(row).toContainText('Tạo tại Tài Sản')
    await expect(row).toContainText(`REF-${RID}-01`) // BE chuẩn hóa mã tham chiếu thành CHỮ HOA
    // Mở lại bằng link mã: so sánh TỪNG field đã nhập
    await row.getByText(c, { exact: true }).click()
    await expect(page.getByText('Chỉnh sửa phòng ban')).toBeVisible()
    await expectForm(page, { code: c, name: nameOf(c), description: 'Mo ta E2E co cau', refCode: `REF-${RID}-01`, manager: manager01 })
  })

  test('CCTC-02 Sửa tên + mô tả + mã tham chiếu, mở lại thấy giá trị mới', async ({ page }) => {
    const c = code('01')
    await searchAndWait(page, P, c)
    await openEditByButton(page, c)
    await page.getByTestId('inp_ten_phong_ban').fill(`${nameOf(c)} sua`)
    await page.getByTestId('ta_mo_ta').fill('Mo ta sau khi sua')
    await page.getByTestId('inp_ma_tham_chieu').fill(`ref-${RID}-01b`)
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Cập nhật phòng ban thành công')).toBeVisible({ timeout: 25_000 })
    await searchAndWait(page, P, c)
    await expect(rowByCode(page, c)).toContainText(`${nameOf(c)} sua`)
    await rowByCode(page, c).getByText(c, { exact: true }).click()
    await expectForm(page, { code: c, name: `${nameOf(c)} sua`, description: 'Mo ta sau khi sua', refCode: `REF-${RID}-01B`, manager: manager01 })
  })

  test('CCTC-03 Trạng thái Ngưng hiện "Ngừng theo dõi"; lọc theo trạng thái', async ({ page }) => {
    const c = code('03')
    await searchAndWait(page, P)
    await createDept(page, { code: c, name: nameOf(c), ngung: true })
    await searchAndWait(page, P, c)
    await expect(rowByCode(page, c)).toContainText('Ngừng theo dõi')
    await selectOption(page, 'sel_status', 'Đang theo dõi')
    await expect(rowByCode(page, code('01'))).toBeVisible()
    await expect(rowByCode(page, c)).toHaveCount(0)
    await selectOption(page, 'sel_status', 'Ngừng theo dõi')
    await expect(rowByCode(page, c)).toBeVisible()
    await expect(rowByCode(page, code('01'))).toHaveCount(0)
    await selectOption(page, 'sel_status', 'Tất cả')
    await rowByCode(page, c).getByText(c, { exact: true }).click()
    await expect(page.getByTestId('sel_trang_thai')).toContainText('Ngưng')
  })

  test('CCTC-04 Bỏ trống Mã + Tên: toast "bắt buộc", dialog giữ mở', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Mã phòng ban là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Tên phòng ban là bắt buộc')).toBeVisible()
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
  })

  test('CCTC-05 Chỉ thiếu Mã: toast nêu "Mã phòng ban"', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_phong_ban').fill(nameOf(code('05')))
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Mã phòng ban là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Tên phòng ban là bắt buộc')).toHaveCount(0)
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
  })

  test('CCTC-06 Chỉ thiếu Tên: toast nêu "Tên phòng ban"', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_phong_ban').fill(code('06'))
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, 'Tên phòng ban là bắt buộc')).toBeVisible()
    await expect(toastBy(page, 'Mã phòng ban là bắt buộc')).toHaveCount(0)
    await expect(page.getByTestId('inp_ten_phong_ban')).toBeVisible()
  })

  test('CCTC-07 Độ dài tối đa Mã 50 / Tên 200', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_phong_ban').fill('M'.repeat(60))
    await page.getByTestId('inp_ten_phong_ban').fill('T'.repeat(250))
    await expect(page.getByTestId('inp_ma_phong_ban')).toHaveValue('M'.repeat(50))
    await expect(page.getByTestId('inp_ten_phong_ban')).toHaveValue('T'.repeat(200))
  })

  test('CCTC-N01 Mã tham chiếu sai định dạng bị chặn, dialog giữ mở', async ({ page }) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_phong_ban').fill(code('N01'))
    await page.getByTestId('inp_ten_phong_ban').fill(nameOf(code('N01')))
    await page.getByTestId('inp_ma_tham_chieu').fill('ma sai!@#')
    await page.getByTestId('btn_luu').click()
    await expect(toastBy(page, "Mã tham chiếu chỉ gồm chữ, số, '_', '.', '-'")).toBeVisible()
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await searchAndWait(page, code('N01'))
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('CCTC-08 Trùng mã phòng ban: báo lỗi, dialog giữ mở, không có bản ghi thứ 2', async ({ page }) => {
    const c = code('01')
    await searchAndWait(page, P, c)
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_phong_ban').fill(c)
    await page.getByTestId('inp_ten_phong_ban').fill(`${nameOf(c)} trung`)
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText(/đã tồn tại/).first()).toBeVisible({ timeout: 20_000 })
    note(`Thông báo: "${await textOf(page.getByText(/đã tồn tại/))}"; dialog giữ mở`)
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeVisible()
    await page.keyboard.press('Escape') // đóng toast/hộp lỗi nếu có
    const huy = page.getByTestId('btn_huy')
    if (await huy.isVisible()) await huy.click()
    await page.getByTestId('btn_lam_moi').click()
    await searchAndWait(page, c, c)
    await expect(rows(page).filter({ hasText: `${nameOf(c)} trung` })).toHaveCount(0)
    await expect(rowByCode(page, c)).toHaveCount(1)
  })

  test('CCTC-09 Hủy giữa chừng không tạo rác; mở lại form trống', async ({ page }) => {
    const c = code('09')
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ma_phong_ban').fill(c)
    await page.getByTestId('inp_ten_phong_ban').fill(nameOf(c))
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_ma_phong_ban')).toBeHidden()
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ma_phong_ban')).toHaveValue('')
    await expect(page.getByTestId('inp_ten_phong_ban')).toHaveValue('')
    await page.getByTestId('btn_huy').click()
    await searchAndWait(page, c)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('CCTC-10 Cây cha-con: chọn Phòng ban cấp trên, cột Thuộc, mở lại thấy cha', async ({ page }) => {
    const p = code('10P')
    const ch = code('10C')
    await searchAndWait(page, P)
    await createDept(page, { code: p, name: nameOf(p) })
    await createDept(page, { code: ch, name: nameOf(ch), parentCode: p })
    await searchAndWait(page, `${P}-10`, ch)
    await expect(rowByCode(page, p)).toBeVisible()
    await expect(rowByCode(page, ch).locator(`td[title="${nameOf(p)}"]`)).toHaveCount(1) // cột "Thuộc" của dòng con = tên cha
    await expect(rowByCode(page, p).locator('[data-qa^="btn_toggle_"]')).toHaveCount(1) // cha có nút +/-
    await rowByCode(page, ch).getByText(ch, { exact: true }).click()
    await expectForm(page, { code: ch, name: nameOf(ch), parent: nameOf(p) })
  })

  test('CCTC-11 Combobox cấp trên không liệt kê chính nó và hậu duệ (chặn vòng lặp)', async ({ page }) => {
    const p = code('10P')
    const ch = code('10C')
    await searchAndWait(page, `${P}-10`, p)
    await openEditByButton(page, p)
    // Đối chứng: đơn vị khác (01) VẪN hiện trong dropdown
    const list = await openComboRows(page, 'cmb_phong_ban_cap_tren', code('01'))
    await expect(list.filter({ hasText: code('01') }).first()).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('cmb_phong_ban_cap_tren').locator('input').fill(p)
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    await expect(list.filter({ hasText: p })).toHaveCount(0)
    await page.getByTestId('cmb_phong_ban_cap_tren').locator('input').fill(ch)
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    await expect(list.filter({ hasText: ch })).toHaveCount(0)
  })

  test('CCTC-12 Mở/thu gọn nhánh bằng nút +/- khi không lọc', async ({ page }) => {
    // Không lọc: tìm 1 nút +/- bất kỳ (đơn vị cha có con) qua các trang, dùng "Tổng số" làm thước đo
    await setPageSize(page, 100)
    const toggle = rows(page).locator('[data-qa^="btn_toggle_"]').first()
    for (let i = 0; i < 12 && (await toggle.count()) === 0; i++) {
      await page.getByTitle('Trang sau').click()
      await expect(rangeLabel(page)).toBeVisible()
    }
    await expect(toggle, 'không có đơn vị cha nào có nút +/-').toHaveCount(1)
    const before = await totalRecords(page)
    await expect(toggle).toHaveAttribute('title', 'Thu gọn')
    await toggle.click()
    await expect(toggle).toHaveAttribute('title', 'Mở rộng')
    expect(await totalRecords(page)).toBeLessThan(before)
    await toggle.click()
    await expect(toggle).toHaveAttribute('title', 'Thu gọn')
    expect(await totalRecords(page)).toBe(before)
  })

  test('CCTC-13 Xóa phòng ban tự tạo: Hủy giữ nguyên, Xóa thì dòng biến mất', async ({ page }) => {
    // Môi trường dùng chung: phiên khác có thể chọn đơn vị E2E mới tạo (đầu danh sách) làm đơn vị sử dụng tài sản -> BE chặn xóa ("Không thể xóa").
    // Gặp đúng tình huống đó thì tạo đơn vị khác và thử lại (tối đa 3 lần); mọi kết quả khác vẫn là Fail.
    await searchAndWait(page, P)
    let done = false
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const c = attempt === 0 ? code('13') : code(`13R${attempt}`)
      await createDept(page, { code: c, name: nameOf(c) })
      await searchAndWait(page, P, c)
      const del = async (): Promise<void> => {
        await expect(async () => {
          await rowByCode(page, c).hover()
          await rowByCode(page, c).locator('[data-qa^="btn_xoa_"]').click({ timeout: 4_000 })
          await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 4_000 })
        }).toPass({ timeout: 30_000 })
      }
      await del()
      await expect(page.getByRole('alertdialog')).toContainText(`"${nameOf(c)}"`)
      await cancelDelete(page)
      await expect(rowByCode(page, c)).toHaveCount(1)
      await del()
      await confirmDelete(page)
      const result = toastBy(page, /Xóa đơn vị thành công|Không thể xóa/).first()
      await expect(result).toBeVisible({ timeout: 25_000 })
      const msg = await textOf(result)
      if (/Không thể xóa/.test(msg)) {
        note(`Lần ${attempt + 1}: BE chặn xóa vì đơn vị vừa tạo đã bị phiên khác dùng ("${msg}"); thử lại với đơn vị khác`)
        continue
      }
      await expect(rowByCode(page, c)).toHaveCount(0, { timeout: 20_000 })
      done = true
    }
    expect(done, 'không xóa được đơn vị mới tạo sau 3 lần (liên tục bị tham chiếu)').toBe(true)
  })

  test('CCTC-14 Tìm kiếm theo mã; từ khóa lạ -> "Không có dữ liệu"; xóa từ khóa có dòng lại', async ({ page }) => {
    await searchAndWait(page, code('01'), code('01'))
    await page.getByTestId('i_tim_kiem').fill(`khong-co-${RID}`)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('i_tim_kiem').fill('')
    await expect(rows(page).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('state_empty')).toHaveCount(0)
  })

  test('CCTC-15 Chọn nhiều dòng -> BulkActionBar; Chọn tất cả; Bỏ chọn', async ({ page }) => {
    await searchAndWait(page, P, code('01'))
    const total = await rows(page).count()
    expect(total).toBeGreaterThanOrEqual(3)
    await rowByCode(page, code('01')).getByTestId('chk_row').check()
    await rowByCode(page, code('03')).getByTestId('chk_row').check()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()
    await expect(page.getByTestId('i_tim_kiem')).toHaveCount(0) // thanh hành động thay cho toolbar
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible()
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
    await expect(page.getByTestId('btn_bo_chon')).toHaveCount(0)
  })

  test('CCTC-16 Xuất Excel đúng cột đang hiển thị và dòng đang lọc', async ({ page }) => {
    await searchAndWait(page, P, code('01'))
    const { filename, rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(filename).toMatch(/^co-cau-to-chuc_\d{8}\.xlsx$/)
    expect(data[0]).toEqual(['Mã đơn vị', 'Tên đơn vị', 'Tên viết tắt', 'Mã tham chiếu', 'Thuộc', 'Địa chỉ', 'Là đơn vị quản lý', 'Trạng thái', 'Nguồn dữ liệu'])
    const line = data.find(r => r[0] === code('01'))
    expect(line, 'không thấy dòng của đơn vị 01 trong file').toBeTruthy()
    expect(line![1]).toBe(`${nameOf(code('01'))} sua`)
    expect(line![7]).toBe('Đang theo dõi')
    expect(line![8]).toBe('Tạo tại Tài Sản')
    expect(data.slice(1).every(r => r[0].startsWith(P))).toBe(true) // chỉ dòng đang lọc
  })

  test('CCTC-17 Nút Làm mới tải lại, dòng vừa tạo còn nguyên', async ({ page }) => {
    await searchAndWait(page, P, code('01'))
    await page.getByTestId('btn_lam_moi').click()
    await expect(page.getByTestId('state_loading')).toBeVisible()
    await expect(rowByCode(page, code('01'))).toBeVisible({ timeout: 40_000 })
  })

  test('CCTC-18 Phân cấp quản lý: đặt đơn vị E2E làm đơn vị quản lý, thấy dấu tick, ô "Đơn vị quản lý" của Vị trí liệt kê; rồi gỡ', async ({ page }) => {
    test.setTimeout(150_000)
    const c = code('01')
    const setUnit = async (tick: boolean): Promise<void> => {
      await page.getByTestId('btn_phan_cap_quan_ly').click()
      const dlg = page.getByTestId('dlg_quan_ly_tai_san')
      await expect(dlg).toBeVisible()
      await expect(dlg.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 30_000 })
      await dlg.getByTestId('i_tim_kiem').fill(c)
      const row = dlg.getByTestId('row_picker_item').filter({ hasText: c })
      await expect(row).toHaveCount(1, { timeout: 20_000 })
      const box = row.getByRole('checkbox')
      if (tick) await box.check()
      else await box.uncheck()
      await dlg.getByTestId('btn_dat_lam_don_vi_quan_ly').click()
      await expect(toastBy(page, 'Đặt đơn vị quản lý tài sản thành công')).toBeVisible({ timeout: 30_000 })
      await expect(dlg).toBeHidden()
    }
    await searchAndWait(page, P, c)
    try {
      await setUnit(true)
      await searchAndWait(page, P, c)
      await expect(rowByCode(page, c).locator('td[title="Có"]')).toHaveCount(1, { timeout: 30_000 })
      // Mở lại dialog: đơn vị vẫn được tick
      await page.getByTestId('btn_phan_cap_quan_ly').click()
      const dlg = page.getByTestId('dlg_quan_ly_tai_san')
      await expect(dlg.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 30_000 })
      await dlg.getByTestId('i_tim_kiem').fill(c)
      await expect(dlg.getByTestId('row_picker_item').filter({ hasText: c }).getByRole('checkbox')).toHaveAttribute('aria-checked', 'true', { timeout: 20_000 })
      await dlg.getByTestId('btn_huy').click()
      // Liên màn hình: ô "Đơn vị quản lý" của dialog Vị trí liệt kê đơn vị này
      await page.goto('/#/tai-san/danh-muc/vi-tri-tai-san')
      await expect(page.getByTestId('page_vi_tri_tai_san')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByText(/Tổng số:/)).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 40_000 })
      await page.getByTestId('btn_them_moi').click()
      const list = await openComboRows(page, 'cmb_don_vi_quan_ly', c)
      await expect(list.filter({ hasText: c })).toHaveCount(1, { timeout: 20_000 })
    } finally {
      await page.goto(ROUTE)
      await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
      await searchAndWait(page, P, c)
      await setUnit(false)
      await searchAndWait(page, P, c)
      await expect(rowByCode(page, c).locator('td[title="Có"]')).toHaveCount(0, { timeout: 30_000 })
    }
  })

  test('CCTC-19 Phân cấp quản lý: Hủy không đổi gì', async ({ page }) => {
    const c = code('01')
    await searchAndWait(page, P, c)
    await page.getByTestId('btn_phan_cap_quan_ly').click()
    const dlg = page.getByTestId('dlg_quan_ly_tai_san')
    await expect(dlg.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 30_000 })
    await dlg.getByTestId('i_tim_kiem').fill(c)
    const row = dlg.getByTestId('row_picker_item').filter({ hasText: c })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.getByRole('checkbox').check()
    await dlg.getByTestId('btn_huy').click()
    await expect(dlg).toBeHidden()
    await expect(rowByCode(page, c).locator('td[title="Có"]')).toHaveCount(0)
    await page.getByTestId('btn_phan_cap_quan_ly').click()
    await dlg.getByTestId('i_tim_kiem').fill(c)
    await expect(dlg.getByTestId('row_picker_item').filter({ hasText: c }).getByRole('checkbox')).toHaveAttribute('aria-checked', 'false', { timeout: 20_000 })
    await dlg.getByTestId('btn_huy').click()
  })

  test('CCTC-20 Đồng bộ từ hệ thống: toast kết quả "thêm X, cập nhật Y, không đổi Z"', async ({ page }) => {
    test.setTimeout(180_000)
    await page.getByTestId('btn_dong_bo_amis').click()
    await expect(toastBy(page, /Đồng bộ (thành công|xong)/)).toBeVisible({ timeout: 150_000 })
    await expect(toastBy(page, /thêm \d+, cập nhật \d+, không đổi \d+/)).toBeVisible()
    note(`Toast: "${await textOf(toastBy(page, /Đồng bộ/))}"`)
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
  })

  test('CCTC-21 Dòng "Được đồng bộ" chỉ xem: chỉ nút Xem, dialog khóa, "Mã tham chiếu" sửa được', async ({ page }) => {
    await page.getByTestId('i_tim_kiem').fill('Được đồng bộ')
    const row = rows(page).filter({ has: page.getByTestId('badge_nguon_du_lieu_1') }).first()
    await expect(row).toBeVisible({ timeout: 30_000 })
    await row.hover()
    await expect(row.locator('[data-qa^="btn_xem_"]')).toHaveCount(1)
    await expect(row.locator('[data-qa^="btn_sua_"]')).toHaveCount(0)
    await expect(row.locator('[data-qa^="btn_xoa_"]')).toHaveCount(0)
    await row.locator('[data-qa^="btn_xem_"]').click()
    await expect(page.getByText('Chi tiết cơ cấu tổ chức')).toBeVisible()
    await expect(page.getByTestId('note_don_vi_dong_bo')).toBeVisible()
    for (const qa of ['inp_ten_don_vi', 'inp_ma_don_vi', 'inp_ten_viet_tat', 'inp_dia_chi', 'inp_thuoc_don_vi', 'inp_cap_to_chuc']) {
      await expect(page.getByTestId(qa), qa).toBeDisabled()
    }
    await expect(page.getByTestId('inp_ma_tham_chieu')).toBeEnabled()
    await page.getByTestId('btn_dong_dialog').click()
    await expect(page.getByTestId('note_don_vi_dong_bo')).toBeHidden()
  })

  test('CCTC-22 Lọc theo Cấp tổ chức (Bộ lọc) và lọc theo cột Mã đơn vị', async ({ page }) => {
    const all = await totalRecords(page)
    // Bộ lọc > Cấp tổ chức: tick 1 cấp -> danh sách thu hẹp; Mặc định -> trả về đủ
    await page.getByTestId('btn_bo_loc').click()
    const level = page.locator('[data-qa^="chk_cap_to_chuc_"]').first()
    await expect(level).toBeVisible({ timeout: 20_000 })
    await level.click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect.poll(() => totalRecords(page), { timeout: 20_000 }).not.toBe(all)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    await page.getByTestId('btn_dong_bo_loc').click() // "Bộ lọc mặc định" chỉ đặt lại, không đóng drawer
    await expect.poll(() => totalRecords(page), { timeout: 20_000 }).toBe(all)
    // Lọc cột "Mã đơn vị" chứa tiền tố mã của lần chạy -> chỉ còn đơn vị E2E của mình
    await applyTextColumnFilter(page, 'code', 'Mã đơn vị', P)
    await expect(rowByCode(page, code('01'))).toBeVisible({ timeout: 20_000 })
    expect(await totalRecords(page)).toBeLessThan(all)
    expect(await rows(page).filter({ hasText: P }).count()).toBe(await rows(page).count())
  })

  test('CCTC-N02 Ẩn cột "Địa chỉ" bằng Thiết lập bảng: biến khỏi lưới và khỏi file Excel; hiện lại được', async ({ page }) => {
    await searchAndWait(page, P, code('01'))
    await expect(page.getByTestId('th_address')).toBeVisible()
    await setColumnVisible(page, 'Địa chỉ', false)
    await expect(page.getByTestId('th_address')).toHaveCount(0)
    const { rows: data } = await downloadXlsx(page, page.getByTestId('btn_xuat_excel'))
    expect(data[0]).not.toContain('Địa chỉ')
    expect(data[0]).toContain('Mã đơn vị')
    await setColumnVisible(page, 'Địa chỉ', true)
    await expect(page.getByTestId('th_address')).toBeVisible()
  })

  test('CCTC-N03 Phân trang: 20 dòng/trang, sang trang sau/trước, đổi số dòng', async ({ page }) => {
    const total = await totalRecords(page)
    expect(total).toBeGreaterThan(40)
    await expect(rangeLabel(page)).toContainText(`1–20 / ${total}`)
    await expect(rows(page)).toHaveCount(20)
    await page.getByTitle('Trang sau').click()
    await expect(rangeLabel(page)).toContainText(`21–40 / ${total}`)
    await page.getByTitle('Trang trước').click()
    await expect(rangeLabel(page)).toContainText(`1–20 / ${total}`)
    await setPageSize(page, 50)
    await expect(rangeLabel(page)).toContainText(`1–50 / ${total}`)
    await expect(rows(page)).toHaveCount(50)
    await page.getByTitle('Trang cuối').click()
    await expect(page.getByTitle('Trang sau')).toBeDisabled()
  })

  test('CCTC-N05 Hệ thống: tải trang + F5 không lỗi console, không request 4xx/5xx', async ({ page }) => {
    await page.waitForLoadState('networkidle') // chờ lưới nạp xong, tránh bắt lỗi do request dở dang bị hủy khi F5
    const guards = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('page_co_cau_to_chuc')).toBeVisible({ timeout: 30_000 })
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 })
    await page.waitForLoadState('networkidle')
    expect(guards.badResponses, guards.badResponses.join('\n')).toEqual([])
    expect(guards.errors.filter(e => !/favicon|ResizeObserver/i.test(e)), guards.errors.join('\n')).toEqual([])
  })

  test('CCTC-N04 Phím tắt danh sách: Insert/Ctrl+1 mở dialog Thêm mới (CLAUDE.md mục 4.6)', async ({ page }) => {
    await page.getByRole('heading', { name: 'Cơ cấu tổ chức' }).click() // bỏ focus khỏi ô nhập
    await page.keyboard.press('Insert')
    await expect(page.getByTestId('inp_ma_phong_ban'), 'phím tắt Insert không mở dialog Thêm mới').toBeVisible({ timeout: 5_000 })
  })
})
