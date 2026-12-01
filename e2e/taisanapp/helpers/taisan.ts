import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Helper E2E TaiSanApp (danh sách tài sản). Mọi thao tác và assert đi qua UI; chọn bằng data-qa (testIdAttribute = 'data-qa').
 * Bẫy đã gặp: combobox FK là TableSearchCombobox (dropdown là bảng, tải bất đồng bộ, popover là table CUỐI trong body, lưới nền
 * phía sau dialog cũng có dòng trùng) nên luôn lấy `table.last()` và thử lại cả chuỗi mở → chờ tải → chọn trong toPass.
 */
export const RUN_ID = Date.now().toString(36).toUpperCase()
/** Mã dữ liệu theo lần chạy: E2E-<runId>-<TAG> (chỉ xóa bản ghi có tiền tố này, do chính lần chạy tạo) */
export const runCode = (tag: string): string => `E2E-${RUN_ID}-${tag}`

/** File phiên đăng nhập của tài khoản đang chạy (E2E_ACCOUNT=N chọn tài khoản N trong pool; mặc định #1) - dùng cho `browser.newContext` ở beforeAll/afterAll */
export const AUTH_STATE = process.env.E2E_ACCOUNT && process.env.E2E_ACCOUNT !== '1'
  ? `playwright/.auth/taisanapp-${process.env.E2E_ACCOUNT}.json`
  : 'playwright/.auth/taisanapp.json'

export const LIST_ROUTE = '/#/tai-san/tai-san/danh-sach-tai-san'
export const QTSD_ROUTE = '/#/tai-san/tai-san/qua-trinh-su-dung'

export async function gotoDanhSachTaiSan(page: Page): Promise<void> {
  const alreadyOnList = page.url().includes('danh-sach-tai-san')
  await page.goto(LIST_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible()
  // Cùng route chỉ đổi hash → trang không nạp lại và ô tìm kiếm giữ từ khóa cũ (danh sách trống): xóa từ khóa trước
  if (alreadyOnList) {
    // Đang chọn dòng thì thanh hành động thay ô tìm kiếm: bỏ chọn trước
    if (await page.getByTestId('bulk_toolbar').isVisible().catch(() => false)) await page.getByTestId('btn_bo_chon').click()
    const search = page.getByTestId('i_tim_kiem')
    if (await search.inputValue()) await search.fill('')
  }
  // Sau khi chuyển từ màn khác, bấm Thêm mới quá sớm (lưới chưa nạp) không mở được dialog: chờ có dữ liệu rồi mới thao tác
  await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
}

/** Chọn dòng đầu (hoặc dòng khớp `search`) của combobox FK có data-qa `qa` */
export async function pickCombo(page: Page, qa: string, search?: string, nth = 0): Promise<void> {
  await expect(async () => {
    await page.getByTestId(qa).click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    const rows = page.locator('table').last().locator('tbody tr')
    const row = search ? rows.filter({ hasText: search }).first() : rows.nth(nth)
    await row.click({ timeout: 5_000 })
    // chọn xong dropdown đóng (bảng popover biến mất khỏi dưới ô vừa chọn)
    await expect(page.getByText('Đang tải...')).toBeHidden()
  }).toPass({ timeout: 40_000 })
}

let managingUnitReady = false

/**
 * Ô "Đơn vị quản lý" của form tài sản CHỈ liệt kê phòng ban đã khai báo "Là đơn vị quản lý tài sản"
 * (Cơ cấu tổ chức > Phân cấp quản lý). Môi trường chưa khai báo đơn vị nào thì form Thêm không lưu được.
 * Chỉ ghi khi chưa có đơn vị nào được khai báo, và chỉ tick MỘT phòng ban mã E2E-… (không đụng dữ liệu thật).
 * Chạy 1 lần mỗi worker; dùng phiên đang đăng nhập của `page`, xong quay về danh sách tài sản.
 */
export async function ensureManagingUnit(page: Page): Promise<void> {
  if (managingUnitReady) return
  await page.goto('/#/tai-san/danh-muc/co-cau-to-chuc')
  await page.getByTestId('btn_phan_cap_quan_ly').click()
  const dlg = page.getByTestId('dlg_quan_ly_tai_san')
  await expect(dlg).toBeVisible()
  const rows = dlg.getByTestId('row_picker_item')
  await expect(rows.first()).toBeVisible({ timeout: 30_000 })
  const hasUnit = (await rows.evaluateAll(els => els.some(el => el.querySelector('[role="checkbox"][aria-checked="true"]')))) as boolean
  if (!hasUnit) {
    await dlg.getByTestId('i_tim_kiem').fill('E2E-')
    const e2eRow = rows.filter({ hasText: 'E2E-' }).first()
    await expect(e2eRow, 'Cần có ít nhất 1 phòng ban mã E2E-… để làm đơn vị quản lý').toBeVisible({ timeout: 20_000 })
    await e2eRow.getByRole('checkbox').click()
    await dlg.getByTestId('btn_dat_lam_don_vi_quan_ly').click()
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Đặt đơn vị quản lý tài sản thành công' })).toBeVisible({ timeout: 20_000 })
  } else {
    await dlg.getByTestId('btn_dong_dialog').click()
  }
  managingUnitReady = true
  await gotoDanhSachTaiSan(page)
}

/** Loại tài sản E2E cố định, quản lý theo số lượng: tạo 1 lần rồi dùng lại (không xóa vì đã gắn tài sản) */
const QTY_TYPE = 'E2E-QTY-TYPE'
let qtyTypeReady = false

export async function ensureQuantityAssetType(page: Page): Promise<void> {
  if (qtyTypeReady) return
  await page.goto(LOAI_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  // Chờ danh sách tải xong rồi mới tìm (điền ô tìm kiếm quá sớm thì kết quả lọc không về kịp)
  await expect(page.getByTestId('row_loai_tai_san').first()).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('i_tim_kiem').fill(QTY_TYPE)
  const exists = await page.getByTestId('row_loai_tai_san').filter({ hasText: QTY_TYPE }).first()
    .waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false)
  if (!exists) {
    await createAssetType(page, QTY_TYPE, 'quantity').catch(async () => {
      // Mã trùng = loại đã có từ lần trước (kết quả lọc về chậm): đóng dialog rồi coi như đã sẵn sàng
      await expect(page.locator('[data-title]').filter({ hasText: 'đã tồn tại' })).toBeVisible({ timeout: 5_000 })
      await page.getByTestId('btn_huy').click()
    })
  }
  qtyTypeReady = true
  await gotoDanhSachTaiSan(page)
}

/** Mở form Thêm và chờ mã tài sản tự điền (race useEffect gọi next-code) */
export async function openAddDialog(page: Page): Promise<void> {
  await ensureManagingUnit(page)
  await ensureQuantityAssetType(page)
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_assetName')).toBeVisible()
  await expect(page.getByTestId('inp_assetCode')).not.toHaveValue('', { timeout: 15_000 })
}

export type ManagementMethod = 'code' | 'quantity'

/**
 * Chọn Loại tài sản theo Cách quản lý: danh sách loại có hàng trăm dòng E2E do nhiều lần chạy để lại (lẫn theo mã và theo số lượng) nên
 * thử lần lượt từng dòng cho tới khi ô Số lượng đúng trạng thái (khóa = theo mã, mở = theo số lượng).
 */
export async function pickAssetType(page: Page, method: ManagementMethod, nth = 0): Promise<void> {
  // Loại theo số lượng: dùng loại E2E cố định (danh sách loại dùng chung thường không có loại theo số lượng ở 40 dòng đầu)
  if (method === 'quantity' && qtyTypeReady && nth === 0) return pickAssetTypeByKeyword(page, QTY_TYPE)
  let found = 0
  for (let k = 0; k < 40; k++) {
    await page.getByTestId('cmb_baseAssetTypeId').click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    // Bảng popover của combobox có cột "Mã loại tài sản" (lưới nền phía sau dialog không có)
    const rows = page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }).last().locator('tbody tr')
    await expect(rows.first()).toBeVisible({ timeout: 15_000 })
    if (k >= (await rows.count())) throw new Error(`Không có loại tài sản theo ${method} trong 40 dòng đầu (còn ${await rows.count()} dòng)`)
    await rows.nth(k).click()
    await expect(page.getByText('Đang tải...')).toBeHidden()
    const qty = page.getByTestId('inp_quantity')
    await expect(qty).toBeVisible()
    const locked = await qty.isDisabled()
    if ((method === 'code') === locked && found++ === nth) return
  }
  throw new Error(`Không tìm được loại tài sản theo ${method}`)
}

/** dd-MM-yyyy (định dạng ô DatePicker) cho hôm nay + `offsetDays` */
export function vnDate(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`
}

/** Gom toàn bộ chữ + giá trị ô nhập (input/textarea) trên trang: dùng cho chế độ Xem (giá trị nằm trong ô chỉ-đọc) */
export async function shownText(page: Page): Promise<string> {
  return page.evaluate(() => [
    document.body.innerText,
    ...Array.from(document.querySelectorAll('input,textarea')).map(e => (e as HTMLInputElement).value),
  ].join('\n'))
}

export interface FillOptions {
  /** Bỏ qua (để trống) các ô: 'name' | 'type' | 'department' | 'person' | 'location' */
  skip?: Array<'name' | 'type' | 'department' | 'person' | 'location'>
  method?: ManagementMethod
  /** Chọn loại theo mã/số lượng THỨ n (0 = đầu tiên) */
  typeNth?: number
}

/** Điền các ô bắt buộc tối thiểu của tài sản (tên + loại + đơn vị/người quản lý + vị trí); ô bị skip để trống */
export async function fillRequired(page: Page, assetName: string, opts: FillOptions = {}): Promise<void> {
  const skip = new Set(opts.skip ?? [])
  if (!skip.has('type')) await pickAssetType(page, opts.method ?? 'code', opts.typeNth ?? 0)
  // Chọn Loại tài sản tự điền Tên bằng tên loại: skip 'name' phải XÓA ô sau khi chọn loại mới thật sự trống
  await page.getByTestId('inp_assetName').fill(skip.has('name') ? '' : assetName)
  if (!skip.has('department')) await pickCombo(page, 'cmb_managingDepartmentId')
  if (!skip.has('person')) await pickCombo(page, 'cmb_responsiblePersonId')
  if (!skip.has('location')) await pickCombo(page, 'cmb_locationId')
}

/** Tạo xong: bấm "Tạo tài sản" và chờ dialog đóng */
export async function submitCreate(page: Page): Promise<void> {
  await page.getByTestId('btn_tao_tai_san').click()
  await expect(page.getByTestId('inp_assetName')).toBeHidden({ timeout: 25_000 })
}

/** Tạo nhanh một tài sản qua UI (dữ liệu tiền đề) */
export async function createAsset(page: Page, name: string, opts: FillOptions & { serial?: string; quantity?: number } = {}): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
  await fillRequired(page, name, opts)
  if (opts.serial) await page.getByTestId('inp_serialNumber').fill(opts.serial)
  if (opts.quantity) await page.getByTestId('inp_quantity').fill(String(opts.quantity))
  await submitCreate(page)
}

/** Toast Sonner (scope vào [data-title] vì lỗi hiện cả toast gộp lẫn inline) */
export const toast = (page: Page): Locator => page.locator('[data-title]')

/** Tìm tài sản theo tên trên lưới và trả về dòng */
export async function searchAsset(page: Page, name: string): Promise<Locator> {
  await page.getByTestId('i_tim_kiem').fill(name)
  const row = page.getByTestId('row_tai_san').filter({ hasText: name })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  return row
}

/** Xóa tài sản qua UI (menu dòng → Xóa → xác nhận) để dọn dữ liệu do chính lần chạy tạo */
export async function deleteAssetByName(page: Page, name: string): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, name)
  await expect(async () => {
    await row.hover()
    await row.getByTestId('btn_row_menu_khac').click({ timeout: 4_000 })
    await page.getByTestId('act_row_xoa').click({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
  await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
  await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 20_000 })
}

/** Bấm "Tạo tài sản" rồi chờ kết quả (toast bất kỳ): trả về true nếu tạo THÀNH CÔNG (dialog đóng + toast thành công) */
export async function submitAndGetOutcome(page: Page): Promise<boolean> {
  await page.getByTestId('btn_tao_tai_san').click()
  await expect(toast(page).first()).toBeVisible({ timeout: 25_000 })
  return (await toast(page).filter({ hasText: /thành công/i }).count()) > 0
}

/** Mở menu hành động của dòng (hover mới lộ nút) rồi chọn action (vd 'act_row_sua', 'act_row_nhan_ban', 'act_row_xoa') */
export async function rowAction(page: Page, row: Locator, action: string): Promise<void> {
  await expect(async () => {
    await row.hover()
    await row.getByTestId('btn_row_menu_khac').click({ timeout: 4_000 })
    await page.getByTestId(action).click({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

/** Xóa MỌI tài sản có tên chứa `name` (nhân bản sinh nhiều dòng cùng tên) - chỉ dùng cho dữ liệu E2E của chính lần chạy */
export async function deleteAllByName(page: Page, name: string): Promise<void> {
  for (let guard = 0; guard < 6; guard++) {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(name)
    const rows = page.getByTestId('row_tai_san').filter({ hasText: name })
    await expect.poll(async () => rows.count(), { timeout: 12_000 }).toBeGreaterThan(0).catch(() => undefined)
    const n = await rows.count()
    if (n === 0) return
    await rowAction(page, rows.first(), 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    await expect(rows).toHaveCount(n - 1, { timeout: 20_000 })
  }
}

export const NCC_ROUTE = '/#/tai-san/danh-muc/nha-cung-cap'

/** Tạo nhà cung cấp E2E qua màn Danh mục > Nhà cung cấp (mã không tự điền: nhập tay) */
export async function createSupplier(page: Page, name: string): Promise<void> {
  await page.goto(NCC_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_them_moi').click()
  await page.getByTestId('inp_ten_ncc').fill(name)
  await page.getByTestId('inp_ma_ncc').fill(name)
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_ncc')).toBeHidden({ timeout: 20_000 })
}

/** Xóa nhà cung cấp E2E theo tên (chỉ dòng khớp đúng tên của mình) */
export async function deleteSupplier(page: Page, name: string): Promise<void> {
  await page.goto(NCC_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(name)), { timeout: 15_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(name)
  await resp
  const row = page.getByTestId('row_nha_cung_cap').filter({ hasText: name })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  await row.hover()
  await row.locator('[data-qa^="btn_xoa_"]').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(page.getByTestId('row_nha_cung_cap').filter({ hasText: name })).toHaveCount(0, { timeout: 20_000 })
}

export const LOAI_ROUTE = '/#/tai-san/danh-muc/loai-tai-san'

/** Tạo Loại tài sản E2E (nhóm tài sản bắt buộc: chọn dòng đầu) với cách quản lý theo mã hoặc theo số lượng */
export async function createAssetType(page: Page, name: string, method: ManagementMethod): Promise<void> {
  await page.goto(LOAI_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_them_moi').click()
  await page.getByTestId('inp_ten_loai_ts').fill(name)
  await page.getByTestId('inp_ma_loai_ts').fill(name)
  await pickCombo(page, 'cmb_nhom_tai_san')
  await page.getByTestId(method === 'code' ? 'radio_quan_ly_theo_ma' : 'radio_quan_ly_theo_so_luong').click()
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 20_000 })
}

async function searchTypeRow(page: Page, code: string): Promise<Locator> {
  await page.goto(LOAI_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(code)), { timeout: 15_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(code)
  await resp
  const row = page.getByTestId('row_loai_tai_san').filter({ hasText: code })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  return row
}

export interface TypeCounts { total: number; notUsed: number; inUse: number; repair: number; lost: number; broken: number }

/** Đọc các cột số lượng của Loại tài sản (theo vị trí cột lấy từ header th_*) */
export async function readTypeCounts(page: Page, code: string): Promise<TypeCounts> {
  const row = await searchTypeRow(page, code)
  const heads = await page.locator('thead th').evaluateAll(ths => ths.map(t => t.getAttribute('data-qa') ?? ''))
  const cells = await row.locator('td').allTextContents()
  const val = (id: string): number => {
    const i = heads.indexOf(`th_${id}`)
    if (i < 0) throw new Error(`Không thấy cột ${id} (cột đang hiển thị: ${heads.join(',')})`)
    return Number((cells[i] ?? '0').replace(/[^\d-]/g, '') || 0)
  }
  return { total: val('totalQuantity'), notUsed: val('notUsedCount'), inUse: val('inUseCount'), repair: val('underRepairCount'), lost: val('lostDisposedCount'), broken: val('brokenCount') }
}

/** Xóa Loại tài sản E2E theo mã (sau khi đã xóa hết tài sản thuộc loại) */
export async function deleteAssetType(page: Page, code: string): Promise<void> {
  const row = await searchTypeRow(page, code)
  await row.hover()
  await row.locator('[data-qa^="btn_xoa_"]').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(page.getByTestId('row_loai_tai_san').filter({ hasText: code })).toHaveCount(0, { timeout: 20_000 })
}

/** Chọn Loại tài sản trong dialog tài sản bằng cách gõ từ khóa (mã loại) rồi chọn dòng khớp */
export async function pickAssetTypeByKeyword(page: Page, keyword: string): Promise<void> {
  await expect(async () => {
    await page.getByTestId('cmb_baseAssetTypeId').click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 10_000 })
    await page.keyboard.press('Control+A')
    await page.keyboard.type(keyword)
    const rows = page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }).last().locator('tbody tr').filter({ hasText: keyword })
    await rows.first().click({ timeout: 8_000 })
    await expect(page.getByTestId('inp_quantity')).toBeVisible()
  }).toPass({ timeout: 45_000 })
}
