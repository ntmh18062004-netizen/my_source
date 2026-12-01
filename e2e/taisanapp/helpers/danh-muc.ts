import { expect, type Download, type Locator, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RUN_ID, gotoDanhSachTaiSan, rowAction, pickAssetType, pickAssetTypeByKeyword, pickCombo } from './taisan'

/**
 * Mã lần chạy GHIM bằng biến môi trường: Playwright dựng lại worker sau mỗi test đỏ (module nạp lại -> RUN_ID của helpers/taisan.ts đổi),
 * làm các test sau không còn tìm thấy dữ liệu của test trước. Gán ở tiến trình chính khi nạp spec; worker kế thừa qua process.env.
 */
process.env.DMA_RUN ??= RUN_ID
export const DMA_RUN = process.env.DMA_RUN
/** Mã dữ liệu theo lần chạy (ổn định qua các worker): E2E-<runId>-<TAG> */
export const dmaCode = (tag: string): string => `E2E-${DMA_RUN}-${tag}`

/**
 * Helper riêng của mảng "Danh mục A" (Loại tài sản, Nhóm tài sản, Nhà cung cấp, Mẫu văn bản, Lý do cấp phát/thu hồi/thanh lý).
 * Mọi thao tác đi qua UI. Bẫy: combobox FK là TableSearchCombobox (race tải bất đồng bộ) nên gõ + chọn luôn trong toPass;
 * ô tìm kiếm của trang lọc phía server sau debounce 800 ms (phải chờ response GET chứa từ khóa); nút hành động dòng chỉ lộ khi hover.
 */
export const NHOM_ROUTE = '/#/tai-san/danh-muc/nhom-tai-san'
export const LOAI_ROUTE = '/#/tai-san/danh-muc/loai-tai-san'
export const NCC_ROUTE = '/#/tai-san/danh-muc/nha-cung-cap'
export const TPL_ROUTE = '/#/tai-san/danh-muc/template'

/** Toast Sonner (scope vào [data-title]: lỗi hiện cả toast gộp lẫn inline) */
export const toastLoc = (page: Page): Locator => page.locator('[data-title]')

/** Vào trang danh mục và chờ nút Thêm + danh sách tải xong (có dòng hoặc trạng thái rỗng) */
export async function gotoList(page: Page, route: string, rowQa: string, rowTimeout = 40_000): Promise<void> {
  await page.goto(route)
  await expect(page.getByTestId('btn_them_moi').or(page.getByTestId('btn_tai_len'))).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId(rowQa).or(page.getByTestId('state_empty')).first()).toBeVisible({ timeout: rowTimeout })
}

/**
 * Gõ từ khóa vào ô tìm kiếm của trang và chờ response GET chứa từ khóa (lọc phía server, debounce 800 ms).
 * Danh sách tải lại KHÔNG chống out-of-order (đã biết): response cũ (vd lần tải đầu trang) về SAU response đã lọc sẽ ghi đè kết quả lọc.
 * Truyền `until` + `count` để thử lại (xóa ô rồi gõ lại -> request mới) cho tới khi lưới đúng số dòng mong đợi.
 */
export async function searchServer(page: Page, keyword: string, until?: Locator, count = 1): Promise<void> {
  const once = async (): Promise<void> => {
    const input = page.getByTestId('i_tim_kiem')
    await input.fill('')
    // URLSearchParams mã hóa dấu cách thành "+": so khớp trên URL đã giải mã
    const resp = page.waitForResponse(r => r.request().method() === 'GET' && decodeURIComponent(r.url().replace(/\+/g, ' ')).includes(keyword), { timeout: 20_000 }).catch(() => null)
    await input.fill(keyword)
    await resp
  }
  if (!until) return once()
  await expect(async () => {
    await once()
    await expect(until).toHaveCount(count, { timeout: 8_000 })
  }).toPass({ timeout: 90_000 })
}

/** Gõ từ khóa vào ô tìm kiếm lọc phía client (debounce 800 ms, không có request): chờ dòng khớp hiện ra do caller assert */
export async function searchClient(page: Page, keyword: string): Promise<void> {
  await page.getByTestId('i_tim_kiem').fill(keyword)
}

/** Dòng của lưới theo chữ (lọc `hasText` - KHÔNG dùng getByRole name) */
export const rowOf = (page: Page, rowQa: string, text: string): Locator => page.getByTestId(rowQa).filter({ hasText: text })

/** Dòng của lưới theo MÃ (link_ma_<id>): tên bản ghi thường chứa mã (nhân bản chép tên) nên lọc theo chữ của cả dòng sẽ khớp nhầm */
export const rowByCode = (page: Page, rowQa: string, code: string): Locator =>
  page.getByTestId(rowQa).filter({ has: page.locator('[data-qa^="link_ma_"]').filter({ hasText: code }) })

/** Chọn dòng combobox FK bằng cách gõ từ khóa; thử lại cả chuỗi (race tải bất đồng bộ) và xác nhận ô đã hiện nhãn đã chọn */
export async function pickComboByKeyword(page: Page, qa: string, keyword: string, expectLabel: string = keyword): Promise<void> {
  await expect(async () => {
    await page.getByTestId(qa).click()
    // Gõ vào ĐÚNG ô tìm kiếm của combobox (không dùng keyboard toàn cục: click trượt làm chữ rơi vào ô Mã/Tên phía trên)
    const input = page.getByTestId(qa).locator('input')
    await expect(input).toBeVisible({ timeout: 5_000 })
    // (không chờ chữ "Đang tải...": lưới nền của trang cũng có chữ này -> strict mode; vòng toPass đã thử lại)
    await input.fill(keyword)
    const rows = page.locator('table').last().locator('tbody tr').filter({ hasText: keyword })
    await rows.first().click({ timeout: 8_000 })
    await expect(page.getByTestId(qa)).toContainText(expectLabel, { timeout: 5_000 })
  }).toPass({ timeout: 120_000 })
}

/** Xóa 1 dòng trên lưới danh mục (hover -> nút xóa của dòng -> "Xóa" trong alertdialog) */
export async function deleteRowViaUi(page: Page, row: Locator): Promise<void> {
  await expect(async () => {
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_"]').click({ timeout: 4_000 })
    await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
}

/** Hover dòng rồi bấm nút hành động có data-qa bắt đầu bằng `prefix` (btn_sua_, btn_nhan_ban_, btn_xoa_...) */
export async function clickRowAction(row: Locator, prefix: string): Promise<void> {
  await expect(async () => {
    await row.hover()
    await row.locator(`[data-qa^="${prefix}"]`).first().click({ timeout: 4_000 })
  }).toPass({ timeout: 20_000 })
}

/** Bấm xuất Excel, hứng file tải về và đọc thành mảng dòng (dòng 0 = tiêu đề) */
export async function exportExcelRows(page: Page): Promise<{ fileName: string; rows: string[][] }> {
  const [dl]: [Download, void] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByTestId('btn_xuat_excel').click()])
  const path = await dl.path()
  const wb = XLSX.read(readFileSync(path), { type: 'buffer' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' }).map(r => r.map(c => String(c)))
  return { fileName: dl.suggestedFilename(), rows }
}

/** Ẩn/hiện 1 cột trong panel "Thiết lập bảng" theo tên trường (cột "Tên trường") rồi bấm Lưu */
export async function toggleColumnInSettings(page: Page, columnTitle: string): Promise<void> {
  await page.getByTestId('btn_thiet_lap_bang').click()
  const panel = page.locator('aside').filter({ hasText: 'Thiết lập bảng' })
  await expect(panel).toBeVisible()
  await panel.getByPlaceholder('Nhập từ khóa tìm kiếm').fill(columnTitle)
  const row = panel.locator('tbody tr').filter({ has: page.getByText(columnTitle, { exact: true }) }).first()
  await expect(row).toBeVisible()
  await row.getByRole('checkbox').click()
  await panel.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(panel).toBeHidden()
}

/** Đổi "Số dòng/trang" của phân trang (Select Radix không có data-qa: nằm ngay sau nhãn) */
export async function setPageSize(page: Page, size: number): Promise<void> {
  const trigger = page.getByText('Số dòng/trang').locator('xpath=following-sibling::*[1]')
  await trigger.click()
  await page.getByRole('option', { name: String(size), exact: true }).click()
}

/** Thu lỗi console + request 4xx/5xx trong lúc chạy (loại bỏ favicon/hot-update); dùng cho case hệ thống T6 */
export function watchGuards(page: Page): { errors: string[]; badResponses: string[] } {
  const errors: string[] = []
  const badResponses: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('response', r => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.request().method()} ${r.url()}`) })
  return { errors, badResponses }
}

/** Sinh file .xlsx nhập khẩu (dòng 1 = tiêu đề) vào thư mục tạm của hệ điều hành */
export function makeImportXlsx(headers: string[], rows: string[][], fileName = 'nhap.xlsx'): string {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...rows]), 'Sheet1')
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-dma-')), fileName)
  XLSX.writeFile(wb, path)
  return path
}

/** Mở wizard "Nhập khẩu thêm mới" từ mũi tên cạnh nút Thêm */
export async function openImportWizard(page: Page): Promise<void> {
  await page.getByTestId('btn_them_moi_split').click()
  await page.getByTestId('opt_nhap_khau_excel').click()
  await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
}

let unitReady = false
/**
 * Bản riêng của ensureManagingUnit (helpers/taisan.ts) với timeout rộng: dialog "Phân cấp quản lý" tải toàn bộ phòng ban (hàng trăm dòng) qua VPN,
 * 30 s của bản gốc đôi lúc không đủ. Chỉ ghi khi chưa có đơn vị quản lý nào, và chỉ tick MỘT phòng ban mã E2E-….
 */
export async function ensureManagingUnitSlow(page: Page): Promise<void> {
  if (unitReady) return
  await page.goto('/#/tai-san/danh-muc/co-cau-to-chuc')
  await page.getByTestId('btn_phan_cap_quan_ly').click()
  const dlg = page.getByTestId('dlg_quan_ly_tai_san')
  await expect(dlg).toBeVisible()
  const rows = dlg.getByTestId('row_picker_item')
  await expect(rows.first()).toBeVisible({ timeout: 120_000 })
  const hasUnit = (await rows.evaluateAll(els => els.some(el => el.querySelector('[role="checkbox"][aria-checked="true"]')))) as boolean
  if (!hasUnit) {
    await dlg.getByTestId('i_tim_kiem').fill('E2E-')
    const e2eRow = rows.filter({ hasText: 'E2E-' }).first()
    await expect(e2eRow, 'Cần có ít nhất 1 phòng ban mã E2E-… để làm đơn vị quản lý').toBeVisible({ timeout: 60_000 })
    await e2eRow.getByRole('checkbox').click()
    await dlg.getByTestId('btn_dat_lam_don_vi_quan_ly').click()
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Đặt đơn vị quản lý tài sản thành công' })).toBeVisible({ timeout: 30_000 })
  } else {
    await dlg.getByTestId('btn_dong_dialog').click()
  }
  unitReady = true
}

/**
 * Tạo tài sản E2E qua UI gắn vào Loại tài sản có mã/tên chứa `typeKeyword` (loại do chính lần chạy tạo).
 * `allocate` = tick "Đã cấp phát" cho nhân viên đầu danh sách (tài sản Đang sử dụng).
 */
export async function createAssetOfType(page: Page, name: string, typeKeyword: string | undefined, opts: { allocate?: boolean } = {}): Promise<void> {
  await ensureManagingUnitSlow(page)
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_assetName')).toBeVisible()
  await expect(page.getByTestId('inp_assetCode')).not.toHaveValue('', { timeout: 15_000 })
  // Không chỉ định loại: lấy loại "Quản lý theo mã" đầu tiên có sẵn (dữ liệu E2E dùng chung)
  if (typeKeyword) await pickAssetTypeByKeyword(page, typeKeyword)
  else await pickAssetType(page, 'code')
  await page.getByTestId('inp_assetName').fill(name)
  await pickCombo(page, 'cmb_managingDepartmentId')
  await pickCombo(page, 'cmb_responsiblePersonId')
  await pickCombo(page, 'cmb_locationId')
  if (opts.allocate) {
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
  }
  await page.getByTestId('btn_tao_tai_san').click()
  await expect(page.getByTestId('inp_assetName')).toBeHidden({ timeout: 30_000 })
}

/** Ghi "kết quả thực tế" của test vào annotation (đọc lại từ báo cáo JSON khi lập báo cáo case) */
export function note(testInfo: { annotations: Array<{ type: string; description?: string }> }, text: string): void {
  testInfo.annotations.push({ type: 'actual', description: text })
}

/** Xóa Nhóm tài sản E2E theo mã qua trang Nhóm tài sản (lọc phía client; chỉ dòng khớp mã của mình) */
export async function deleteNhomByCode(page: Page, code: string): Promise<void> {
  await gotoList(page, NHOM_ROUTE, 'row_nhom_tai_san', 180_000)
  await page.getByTestId('i_tim_kiem').fill(code)
  const row = page.getByTestId('row_nhom_tai_san').filter({ hasText: code })
  // Không còn (đã xóa trong test) thì thôi: lọc phía client nên chờ ngắn là đủ
  const found = await expect(row).toHaveCount(1, { timeout: 8_000 }).then(() => true).catch(() => false)
  if (!found) return
  await deleteRowViaUi(page, row)
  await expect(page.getByTestId('row_nhom_tai_san').filter({ hasText: code })).toHaveCount(0, { timeout: 20_000 })
}

/** Tạo Loại tài sản tối giản qua UI (nhóm chọn bằng cách gõ mã nhóm) - dùng cho case ràng buộc Nhóm -> Loại */
export async function createAssetTypeInGroup(page: Page, o: { code: string; name: string; groupCode: string; groupName: string }): Promise<void> {
  await gotoList(page, LOAI_ROUTE, 'row_loai_tai_san')
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_loai_ts')).toBeVisible()
  await page.getByTestId('inp_ten_loai_ts').fill(o.name)
  await page.getByTestId('inp_ma_loai_ts').fill(o.code)
  await pickComboByKeyword(page, 'cmb_nhom_tai_san', o.groupCode, o.groupName)
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 25_000 })
}

/** Xóa Loại tài sản E2E theo mã (tìm phía server, chỉ dòng khớp mã của mình); bỏ qua nếu không còn */
export async function deleteTypeByCode(page: Page, code: string): Promise<void> {
  await gotoList(page, LOAI_ROUTE, 'row_loai_tai_san')
  await searchServer(page, code)
  const row = rowOf(page, 'row_loai_tai_san', code)
  if ((await row.count().catch(() => 0)) !== 1) return
  await deleteRowViaUi(page, row)
  await expect(row).toHaveCount(0, { timeout: 20_000 })
}

/**
 * Xóa MỌI tài sản có tên chứa `kw` (chỉ dùng cho dữ liệu E2E của chính lần chạy). Khác deleteAllByName của helpers/taisan.ts: tài sản còn dữ liệu liên quan
 * (đã cấp phát, có đề nghị...) hiện thêm hộp "Xác nhận xóa lần cuối" nên phải bấm tiếp "Xác nhận xóa".
 */
export async function deleteAssetsByName(page: Page, kw: string): Promise<void> {
  for (let guard = 0; guard < 8; guard++) {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(kw)
    const rows = page.getByTestId('row_tai_san').filter({ hasText: kw })
    await expect.poll(async () => rows.count(), { timeout: 15_000 }).toBeGreaterThan(0).catch(() => undefined)
    const n = await rows.count()
    if (n === 0) return
    await rowAction(page, rows.first(), 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    const last = page.getByRole('button', { name: 'Xác nhận xóa', exact: true })
    if (await last.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true).catch(() => false)) await last.click()
    await expect(rows).toHaveCount(n - 1, { timeout: 30_000 })
  }
}

/**
 * Tìm trong picker (ô i_tim_kiem của dialog picker) và chờ đúng 1 dòng khớp. Danh sách nhóm tải lại dùng chung request đang bay (không cache) nên sau khi
 * vừa tạo bản ghi, lần tải kế tiếp có thể chưa chứa bản ghi mới: thử lại bằng cách xóa ô rồi gõ lại để sinh request mới.
 */
export async function findInPickerRetry(picker: Locator, text: string): Promise<Locator> {
  const row = picker.getByTestId('row_picker_item').filter({ hasText: text })
  await expect(async () => {
    await picker.getByTestId('i_tim_kiem').fill('')
    await picker.getByTestId('i_tim_kiem').fill(text)
    await expect(row).toHaveCount(1, { timeout: 25_000 })
  }).toPass({ timeout: 150_000 })
  return row
}
