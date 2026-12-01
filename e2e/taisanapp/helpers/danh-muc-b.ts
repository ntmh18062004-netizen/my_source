import { expect, test, type Download, type Locator, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Helper riêng của agent danhmuc-b (Cơ cấu tổ chức, Vị trí tài sản, Thành viên, Vị trí công việc, Định mức cấp phát).
 * Mọi thao tác và assert đi qua UI (data-qa; testIdAttribute = 'data-qa').
 *
 * Bẫy đã gặp:
 * - Toast Sonner có nhiều lớp: lọc `[data-title]` theo nội dung (lỗi validate hiện cả toast gộp lẫn inline).
 * - `TableSearchCombobox`: ô data-qa là KHUNG; click khung mới xuất hiện input; dropdown là `table` CUỐI trong body;
 *   gõ từ khóa có debounce nên phải thử lại cả chuỗi mở -> gõ -> chọn trong toPass.
 * - Nút hành động dòng (sửa/xóa) chỉ lộ khi hover dòng.
 * - Xác nhận xóa là nút "Xóa" trong alertdialog.
 */

/** Ghi 1 câu "kết quả thực tế" quan sát được vào báo cáo JSON (annotation type=actual) */
export const note = (text: string): void => { test.info().annotations.push({ type: 'actual', description: text }) }

/** URL (đã giải mã, '+' = khoảng trắng) có chứa `text` - dùng cho waitForResponse theo từ khóa tìm kiếm (khoảng trắng được mã hóa '+', không phải %20) */
export const urlHas = (url: string, text: string): boolean => decodeURIComponent(url.replace(/\+/g, ' ')).includes(text)

/** Văn bản hiện tại của phần tử đầu tiên khớp (không chờ lâu: toast có thể biến mất) */
export async function textOf(l: Locator): Promise<string> {
  return ((await l.first().textContent({ timeout: 1_500 }).catch(() => '')) ?? '').trim()
}

/** Toast (Sonner) chứa chữ `text`; scope `[data-title]` để không khớp nhầm lỗi inline */
export const toastBy = (page: Page, text: string | RegExp): Locator => page.locator('[data-title]').filter({ hasText: text })

/** Chọn 1 mục của Radix Select (trigger có data-qa) theo nhãn hiển thị */
export async function selectOption(page: Page, qa: string, label: string): Promise<void> {
  await expect(async () => {
    await page.getByTestId(qa).click({ timeout: 4_000 })
    await page.getByRole('option', { name: label, exact: true }).click({ timeout: 4_000 })
  }).toPass({ timeout: 20_000 })
  await expect(page.getByTestId(qa)).toContainText(label)
}

/** Xác nhận hộp thoại xóa (nút "Xóa" trong alertdialog) */
export async function confirmDelete(page: Page): Promise<void> {
  const dlg = page.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: 'Xóa', exact: true }).click()
}

/** Bấm "Hủy" trong hộp thoại xác nhận xóa */
export async function cancelDelete(page: Page): Promise<void> {
  const dlg = page.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: 'Hủy', exact: true }).click()
  await expect(dlg).toBeHidden()
}

/**
 * Chọn 1 dòng của combobox bảng (TableSearchCombobox) bằng cách gõ `keyword` rồi bấm dòng khớp.
 * Thử lại cả chuỗi vì dropdown tải bất đồng bộ (race giữa lần tải rỗng và lần tải theo từ khóa).
 */
export async function pickComboKeyword(page: Page, qa: string, keyword: string): Promise<void> {
  await expect(async () => {
    const box = page.getByTestId(qa)
    // Chưa mở: bấm khung để hiện ô nhập; đã mở (có input) thì dùng luôn
    if (!(await box.locator('input').count())) await box.click({ timeout: 4_000 })
    await expect(page.getByText('Đang tải...')).toHaveCount(0, { timeout: 10_000 })
    await box.locator('input').fill(keyword)
    await expect(page.getByText('Đang tải...')).toHaveCount(0, { timeout: 10_000 })
    const row = page.locator('table').last().locator('tbody tr').filter({ hasText: keyword }).first()
    await row.click({ timeout: 6_000 })
    // chọn xong: ô không còn input mở (hiện nhãn đã chọn)
    await expect(box.locator('input')).toHaveCount(0, { timeout: 4_000 })
  }).toPass({ timeout: 45_000 })
}

/** Mở combobox bảng, chờ tải xong (và gõ `keyword` nếu có); trả về các dòng đang hiển thị trong dropdown */
export async function openComboRows(page: Page, qa: string, keyword?: string): Promise<Locator> {
  const box = page.getByTestId(qa)
  await box.click()
  await expect(page.getByText('Đang tải...')).toHaveCount(0, { timeout: 15_000 })
  if (keyword) {
    await box.locator('input').fill(keyword)
    await expect(page.getByText('Đang tải...')).toHaveCount(0, { timeout: 15_000 })
  }
  return page.locator('table').last().locator('tbody tr')
}

/** Tải file Excel bằng cách bấm `trigger`, đọc sheet đầu thành mảng 2 chiều (dòng 0 = tiêu đề) */
export async function downloadXlsx(page: Page, trigger: Locator): Promise<{ filename: string; rows: string[][] }> {
  const [download]: [Download, void] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), trigger.click()])
  const path = await download.path()
  const wb = XLSX.read(readFileSync(path), { type: 'buffer' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, defval: '' }).map(r => r.map(c => String(c)))
  return { filename: download.suggestedFilename(), rows }
}

/**
 * Mở panel "Thiết lập bảng", đặt/bỏ tick cột có tên trường `columnTitle`, bấm Lưu.
 * Hàng của panel là phần tử chứa đúng 1 checkbox; chọn hàng sâu nhất chứa chữ tên trường.
 */
export async function setColumnVisible(page: Page, columnTitle: string, visible: boolean): Promise<void> {
  await page.getByTestId('btn_thiet_lap_bang').click()
  const panel = page.locator('aside').filter({ hasText: 'Thiết lập bảng' })
  await expect(panel).toBeVisible()
  const box = panel.locator('tbody tr').filter({ has: page.getByText(columnTitle, { exact: true }) }).first().getByRole('checkbox')
  if (visible) await box.check()
  else await box.uncheck()
  await panel.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(panel).toBeHidden({ timeout: 10_000 })
}

/** Bộ lọc theo cột (icon lọc lộ khi hover header): điều kiện văn bản "Chứa" rồi Áp dụng */
export async function applyTextColumnFilter(page: Page, columnId: string, label: string, value: string, operator = 'Chứa'): Promise<void> {
  await page.getByTestId(`th_${columnId}`).hover()
  await page.getByTestId(`btn-column-filter-${label}`).click()
  // Toán tử mặc định của popup là "Bằng": chọn rõ toán tử cần dùng
  await page.locator('[data-radix-popper-content-wrapper]').last().getByRole('combobox').click()
  await page.getByRole('option', { name: operator, exact: true }).click()
  await page.getByPlaceholder('Nhập giá trị lọc').fill(value)
  await page.getByRole('button', { name: 'Áp dụng' }).click()
}

/** Lọc cột kiểu select (vd Trạng thái): chọn giá trị trong dropdown rồi Áp dụng */
export async function applySelectColumnFilter(page: Page, columnId: string, label: string, optionLabel: string): Promise<void> {
  await page.getByTestId(`th_${columnId}`).hover()
  await page.getByTestId(`btn-column-filter-${label}`).click()
  await page.locator('[data-radix-popper-content-wrapper]').last().getByRole('combobox').click()
  await page.getByRole('option', { name: optionLabel, exact: true }).click()
  await page.getByRole('button', { name: 'Áp dụng' }).click()
}

/** Nhãn "a–b / total" của thanh phân trang (TsTablePagination) */
export const rangeLabel = (page: Page): Locator => page.getByText(/\d+–\d+ \/ \d+/)

/** Đổi "Số dòng/trang" (Select Radix không có data-qa: nằm ngay sau nhãn) */
export async function setPageSize(page: Page, size: number): Promise<void> {
  await page.getByText('Số dòng/trang').locator('xpath=following-sibling::*[1]').click()
  await page.getByRole('option', { name: String(size), exact: true }).click()
}

/** Sinh file .xlsx nhập khẩu (dòng 1 = tiêu đề) vào thư mục tạm của hệ điều hành; trả về đường dẫn */
export function makeXlsx(headers: string[], dataRows: string[][], fileName = 'nhap.xlsx'): string {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...dataRows]), 'Sheet1')
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-dmb-')), fileName)
  XLSX.writeFile(wb, path)
  return path
}

/** Mở wizard "Nhập khẩu thêm mới" từ mũi tên cạnh nút Thêm */
export async function openImportWizard(page: Page): Promise<void> {
  await page.getByTestId('btn_them_moi_split').click()
  await page.getByTestId('opt_nhap_khau_excel').click()
  await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
}

/** Thu lỗi console + request 4xx/5xx trong lúc chạy (cho case hệ thống T6) */
export function watchGuards(page: Page): { errors: string[]; badResponses: string[] } {
  const errors: string[] = []
  const badResponses: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('response', r => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.request().method()} ${r.url()}`) })
  return { errors, badResponses }
}

/**
 * Xóa AN TOÀN mọi dòng của lần chạy (tiền tố `prefix`) trên 1 lưới danh mục: chỉ bấm "Chọn tất cả" khi MỌI dòng đang hiện đều chứa tiền tố
 * (bộ lọc/tìm kiếm đã áp dụng xong - ô tìm kiếm có debounce 800 ms nên chọn quá sớm sẽ chọn cả danh sách chưa lọc) và số dòng chọn <= `max`.
 * Trả về số dòng đã gửi xóa (0 = không có gì để xóa). Gọi SAU KHI đã gõ tiền tố vào ô tìm kiếm.
 */
export async function deleteAllMine(page: Page, rowQa: string, prefix: string, max = 60): Promise<number> {
  const all = page.getByTestId(rowQa)
  const mine = all.filter({ hasText: prefix })
  const found = await mine.first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false)
  if (!found) return 0
  await expect(async () => {
    expect(await all.count(), 'lưới còn dòng không thuộc lần chạy (bộ lọc chưa áp dụng xong)').toBe(await mine.count())
  }).toPass({ timeout: 20_000 })
  await page.getByTestId('chk_all').check()
  const label = await page.getByText(/^Đã chọn \d+$/).first().innerText({ timeout: 10_000 })
  const n = Number(label.replace(/[^\d]/g, ''))
  if (!(n > 0 && n <= max)) {
    await page.getByTestId('btn_bo_chon').click()
    throw new Error(`Dừng xóa: số dòng chọn (${n}) vượt ngưỡng an toàn ${max} - có thể đang chọn nhầm dữ liệu không thuộc lần chạy`)
  }
  await page.getByTestId('btn_xoa_nhieu').click()
  await confirmDelete(page)
  await expect(page.getByRole('alertdialog')).toBeHidden({ timeout: 90_000 })
  return n
}
