import { test, expect, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AUTH_STATE } from '../../helpers/taisan'
import {
  TPL_ROUTE, clickRowAction, deleteRowViaUi, dmaCode, exportExcelRows, gotoList, note, rowOf, searchServer, setPageSize, toastLoc,
  toggleColumnInSettings, watchGuards,
} from '../../helpers/danh-muc'

/**
 * E2E: Danh mục > Mẫu văn bản (/#/tai-san/danh-muc/template) - mã case TPL-xx (TPL-nn tương ứng MVB-nn trong TestCase_Danh_muc.xlsx).
 * Chỉ có luồng "Tải lên" (không sửa nội dung tệp) + "Sửa tên mẫu": tên mẫu = TÊN TỆP bỏ đuôi; tệp upload lên CDN (BaseIndex Media) rồi BE lưu fileUrl + fileId.
 * data-qa: btn_tai_len, sel_loai_mau (Select Radix, 17 loại), dropzone_file_mau, inp_file_mau (input file ẩn: setInputFiles), btn_remove_file, btn_luu, btn_huy,
 * row_template, btn_sua_ten_<id>, btn_tai_xuong_<id>, btn_xoa_<id>, inp_ten_mau_moi (dialog Sửa tên), chk_loai_mau_<nhãn>/chk_dinh_dang_.<đuôi> (Bộ lọc).
 * Bẫy: Select Loại mẫu là Radix (click rồi chọn role=option); tệp ảo dùng buffer (setInputFiles bỏ qua thuộc tính accept); "Tải xuống" mở TAB MỚI tới CDN.
 * Dữ liệu: tên tệp E2E-<runId>-TPL-nn.<đuôi>; dọn qua UI ở test cuối (xóa mẫu theo tên).
 */
const NAME = (tag: string): string => dmaCode(`TPL-${tag}`)
const T1 = NAME('01') // docx (loại Điều chuyển)
const T2P = NAME('02P') // pdf (Cấp phát)
const T2X = NAME('02X') // xlsx (Kiểm kê)
const T3 = NAME('03') // dùng cho sửa tên / tải xuống / lọc
const T4 = NAME('04') // loại Bảo dưỡng
const X1 = NAME('X1')
const X2 = NAME('X2')
const RUN_KEY = T1.split('-')[1]

const DOCX = readFileSync(join(process.cwd(), 'e2e/taisanapp/fixtures/mau-in-bien-ban-e2e.docx'))
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')
const XLSX_BUF = ((): Buffer => {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['mau E2E']]), 'Sheet1')
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
})()

interface Upload { name: string; ext: 'docx' | 'pdf' | 'xlsx'; type: string }

const MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
const BUF = { docx: DOCX, pdf: PDF, xlsx: XLSX_BUF }

/** Mở dialog Tải lên, chọn loại + tệp ảo, bấm Lưu, chờ dialog đóng */
async function uploadTemplate(page: Page, u: Upload): Promise<void> {
  await page.getByTestId('btn_tai_len').click()
  await expect(page.getByTestId('sel_loai_mau')).toBeVisible()
  await pickType(page, u.type)
  await page.getByTestId('inp_file_mau').setInputFiles({ name: `${u.name}.${u.ext}`, mimeType: MIME[u.ext], buffer: BUF[u.ext] })
  await expect(page.getByRole('dialog').getByText(`${u.name}.${u.ext}`)).toBeVisible()
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('sel_loai_mau')).toBeHidden({ timeout: 60_000 })
}

async function pickType(page: Page, label: string): Promise<void> {
  await page.getByTestId('sel_loai_mau').click()
  await page.getByRole('option', { name: label, exact: true }).click()
}

async function findTpl(page: Page, name: string): Promise<ReturnType<typeof rowOf>> {
  const row = rowOf(page, 'row_template', name)
  await searchServer(page, name, row, 1)
  return row
}

const cancel = async (page: Page): Promise<void> => { await page.getByTestId('btn_huy').click(); await expect(page.getByTestId('sel_loai_mau')).toBeHidden() }

test.describe('Mẫu văn bản', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000)
    await gotoList(page, TPL_ROUTE, 'row_template')
  })

  test('TPL-01 Tải lên mẫu .docx: dòng hiện tên = tên tệp bỏ đuôi, định dạng docx, đúng Loại mẫu', async ({ page }, testInfo) => {
    await uploadTemplate(page, { name: T1, ext: 'docx', type: 'Điều chuyển' })
    await expect(toastLoc(page).filter({ hasText: 'Tải lên mẫu văn bản thành công' })).toBeVisible()
    const row = await findTpl(page, T1)
    await expect(row).toContainText('docx')
    await expect(row).toContainText('Điều chuyển')
    const cells = (await row.locator('td').allTextContents()).map(c => c.trim()).filter(Boolean)
    note(testInfo, `Dòng ${T1}: ${cells.join(' | ')}`)
  })

  test('TPL-02 Tải lên mẫu .pdf (Cấp phát) và .xlsx (Kiểm kê): định dạng + Loại mẫu đúng', async ({ page }, testInfo) => {
    await uploadTemplate(page, { name: T2P, ext: 'pdf', type: 'Cấp phát' })
    await uploadTemplate(page, { name: T2X, ext: 'xlsx', type: 'Kiểm kê' })
    const r1 = await findTpl(page, T2P)
    await expect(r1).toContainText('pdf')
    await expect(r1).toContainText('Cấp phát')
    const r2 = await findTpl(page, T2X)
    await expect(r2).toContainText('xlsx')
    await expect(r2).toContainText('Kiểm kê')
    note(testInfo, 'pdf -> "pdf"/"Cấp phát"; xlsx -> "xlsx"/"Kiểm kê"')
  })

  test('TPL-N05 Select Loại mẫu liệt kê đủ 17 loại đúng thứ tự', async ({ page }, testInfo) => {
    await page.getByTestId('btn_tai_len').click()
    await page.getByTestId('sel_loai_mau').click()
    const opts = (await page.getByRole('option').allTextContents()).map(s => s.trim())
    note(testInfo, `${opts.length} loại: ${opts.join(', ')}`)
    expect(opts).toEqual([
      'Cho mượn tài sản', 'Cho thuê tài sản', 'Kiểm kê', 'Thanh lý tài sản', 'Thu hồi tài sản cho mượn', 'Thu hồi tài sản cho thuê', 'Bảo dưỡng', 'Cấp phát', 'Điều chuyển',
      'Mua sử dụng ngay vật tư', 'Nhập kho linh kiện', 'Nhập kho linh kiện - tháo dỡ', 'Nhập kho vật tư', 'Sửa chữa', 'Thu hồi', 'Xuất kho linh kiện', 'Xuất kho vật tư',
    ])
    // Select Radix: chọn một loại để đóng danh sách (Esc không đóng được) rồi Hủy dialog
    await page.getByRole('option', { name: 'Kiểm kê', exact: true }).click()
    // Dialog có thể đã đóng theo cú nhấp chọn: chỉ Hủy khi còn mở
    if (await page.getByTestId('btn_huy').isVisible()) await cancel(page)
  })

  test('TPL-03 Sửa tên mẫu: để trống bị chặn, tên mới hiện trên lưới', async ({ page }, testInfo) => {
    await uploadTemplate(page, { name: T3, ext: 'docx', type: 'Bảo dưỡng' })
    const row = await findTpl(page, T3)
    await clickRowAction(row, 'btn_sua_ten_')
    await expect(page.getByRole('dialog').getByText('Sửa tên mẫu')).toBeVisible()
    await expect(page.getByTestId('inp_ten_mau_moi')).toHaveValue(T3)
    await page.getByTestId('inp_ten_mau_moi').fill('')
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Tên mẫu là bắt buộc' })
    await expect(t).toBeVisible()
    await expect(page.getByTestId('inp_ten_mau_moi')).toBeVisible()
    await page.getByTestId('inp_ten_mau_moi').fill(`${T3}-sua`)
    await page.getByTestId('btn_luu').click()
    await expect(toastLoc(page).filter({ hasText: 'Sửa tên mẫu thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('inp_ten_mau_moi')).toBeHidden()
    const row2 = await findTpl(page, `${T3}-sua`)
    await expect(row2).toContainText('Bảo dưỡng')
    note(testInfo, `Để trống: toast "${(await t.first().innerText()).replace(/\s+/g, ' ')}"; tên mới "${T3}-sua" hiện trên lưới, Loại mẫu giữ nguyên`)
  })

  test('TPL-04 Tải xuống: trình duyệt yêu cầu đúng tệp .docx trên CDN (mở tab mới)', async ({ page }, testInfo) => {
    const row = await findTpl(page, `${T3}-sua`)
    // Tab mới tới tệp .docx có thể bị tải xuống ngay (URL tab = ":" / about:blank): bắt REQUEST điều hướng thay vì đọc URL tab
    const reqPromise = page.context().waitForEvent('request', { predicate: r => /\.docx(\?|$)/i.test(r.url()), timeout: 20_000 })
    const opened: string[] = []
    page.context().on('page', p => opened.push(p.url()))
    await clickRowAction(row, 'btn_tai_xuong_')
    const req = await reqPromise
    // Tab mới tới tệp .docx bị tải xuống ngay rồi tự đóng nên không quan sát được tab: chỉ kiểm yêu cầu tới CDN
    note(testInfo, `Bấm Tải xuống: trình duyệt yêu cầu tệp tại ${req.url()} (số tab mở ra quan sát được: ${opened.length})`)
    expect(req.url()).toMatch(/^https?:\/\/.+\.docx(\?.*)?$/i)
    for (const p of page.context().pages().slice(1)) await p.close().catch(() => undefined)
  })

  test('TPL-06 Bỏ trống Loại mẫu và Tệp: toast liệt kê 2 lỗi, dialog giữ mở, không tạo bản ghi', async ({ page }, testInfo) => {
    let posts = 0
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/print-templates')) posts++ })
    await page.getByTestId('btn_tai_len').click()
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Thông tin nhập liệu đang có lỗi' })
    await expect(t).toBeVisible()
    await expect(t).toContainText('Loại mẫu là bắt buộc')
    await expect(t).toContainText('Vui lòng chọn tệp mẫu văn bản')
    await expect(page.getByTestId('sel_loai_mau')).toBeVisible()
    expect(posts).toBe(0)
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('TPL-07 Có tệp nhưng thiếu Loại mẫu: toast nêu "Loại mẫu", không nêu lỗi tệp', async ({ page }, testInfo) => {
    await page.getByTestId('btn_tai_len').click()
    await page.getByTestId('inp_file_mau').setInputFiles({ name: `${NAME('07')}.docx`, mimeType: MIME.docx, buffer: DOCX })
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Loại mẫu là bắt buộc' })
    await expect(t).toBeVisible()
    await expect(t).not.toContainText('Vui lòng chọn tệp')
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('TPL-08 Có Loại mẫu nhưng thiếu tệp: toast nêu chọn tệp, không nêu lỗi Loại mẫu', async ({ page }, testInfo) => {
    await page.getByTestId('btn_tai_len').click()
    await pickType(page, 'Kiểm kê')
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Vui lòng chọn tệp mẫu văn bản' })
    await expect(t).toBeVisible()
    await expect(t).not.toContainText('Loại mẫu là bắt buộc')
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('TPL-09 Tệp sai định dạng (.txt): báo "Chỉ chấp nhận tệp ..." và không tạo mẫu', async ({ page }, testInfo) => {
    await page.getByTestId('btn_tai_len').click()
    await pickType(page, 'Kiểm kê')
    await page.getByTestId('inp_file_mau').setInputFiles({ name: `${NAME('09')}.txt`, mimeType: 'text/plain', buffer: Buffer.from('khong phai mau') })
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Chỉ chấp nhận tệp' })
    await expect(t).toBeVisible()
    await expect(t).toContainText('.doc, .docx, .pdf, .xlsx, .xls')
    await expect(page.getByTestId('sel_loai_mau')).toBeVisible()
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('TPL-10 Tệp vượt 10MB (10MB + 1 byte): báo "Dung lượng tệp tối đa 10MB"', async ({ page }, testInfo) => {
    await page.getByTestId('btn_tai_len').click()
    await pickType(page, 'Kiểm kê')
    await page.getByTestId('inp_file_mau').setInputFiles({ name: `${NAME('10')}.docx`, mimeType: MIME.docx, buffer: Buffer.alloc(10 * 1024 * 1024 + 1) })
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Dung lượng tệp tối đa 10MB' })
    await expect(t).toBeVisible()
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await cancel(page)
  })

  test('TPL-11 Bỏ tệp đã chọn (nút X): quay lại vùng chọn tệp', async ({ page }, testInfo) => {
    await page.getByTestId('btn_tai_len').click()
    await page.getByTestId('inp_file_mau').setInputFiles({ name: `${NAME('11')}.docx`, mimeType: MIME.docx, buffer: DOCX })
    await expect(page.getByTestId('btn_remove_file')).toBeVisible()
    await expect(page.getByTestId('dropzone_file_mau')).toHaveCount(0)
    await page.getByTestId('btn_remove_file').click()
    await expect(page.getByTestId('dropzone_file_mau')).toBeVisible()
    note(testInfo, 'Bấm X: tệp biến mất, vùng kéo-thả "Chọn tệp" hiện lại')
    await cancel(page)
  })

  test('TPL-12 Hủy giữa chừng không tạo rác', async ({ page }, testInfo) => {
    const n = NAME('HUY')
    await page.getByTestId('btn_tai_len').click()
    await pickType(page, 'Kiểm kê')
    await page.getByTestId('inp_file_mau').setInputFiles({ name: `${n}.docx`, mimeType: MIME.docx, buffer: DOCX })
    await cancel(page)
    await searchServer(page, n, rowOf(page, 'row_template', n), 0)
    await expect(page.getByTestId('state_empty')).toBeVisible()
    note(testInfo, 'Không có dòng nào theo tên; lưới hiện "Không có dữ liệu"')
  })

  test('TPL-13 Tìm kiếm theo tên (server): có kết quả, từ khóa lạ -> Không có dữ liệu', async ({ page }, testInfo) => {
    await findTpl(page, T1)
    await searchServer(page, `khong-co-mau-nay-${RUN_KEY}`, page.getByTestId('row_template'), 0)
    await expect(page.getByTestId('state_empty')).toHaveText('Không có dữ liệu', { timeout: 20_000 })
    note(testInfo, 'Theo tên: 1 dòng; từ khóa lạ: "Không có dữ liệu"')
  })

  test('TPL-14 Bộ lọc "Loại mẫu": chọn loại khác thì mẫu ẩn, chọn đúng loại thì hiện', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, rowOf(page, 'row_template', T1), 1)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_loai_mau_Kiểm kê').click() // T1 là Điều chuyển; T2X là Kiểm kê
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(rowOf(page, 'row_template', T1)).toHaveCount(0, { timeout: 20_000 })
    await expect(rowOf(page, 'row_template', T2X)).toHaveCount(1)
    note(testInfo, `Lọc Loại mẫu = Kiểm kê: ${T1} (Điều chuyển) ẩn, ${T2X} (Kiểm kê) hiện`)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    // "Bộ lọc mặc định" áp dụng NGAY (đặt lại cả ô tìm kiếm + trạng thái) nên nút Áp dụng bị khóa
    await expect(page.getByTestId('btn_ap_dung_bo_loc')).toBeDisabled()
    await page.getByTestId('btn_dong_bo_loc').click()
    await expect(page.getByTestId('i_tim_kiem')).toHaveValue('')
    await searchServer(page, RUN_KEY, rowOf(page, 'row_template', T1), 1)
  })

  test('TPL-15 Bộ lọc "Định dạng tệp" = XLSX: mẫu .docx/.pdf biến mất, mẫu .xlsx còn', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, rowOf(page, 'row_template', T1), 1)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_dinh_dang_.xlsx').click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(rowOf(page, 'row_template', T1)).toHaveCount(0, { timeout: 20_000 })
    await expect(rowOf(page, 'row_template', T2X)).toHaveCount(1)
    note(testInfo, `Lọc .xlsx: ${T1} (.docx) ẩn, ${T2X} (.xlsx) hiện`)
  })

  test('TPL-N03 Lọc theo cột Tên mẫu văn bản (icon lọc trên tiêu đề) và Bỏ lọc', async ({ page }, testInfo) => {
    await searchServer(page, RUN_KEY, rowOf(page, 'row_template', T1), 1)
    const head = page.getByTestId('th_templateName')
    await head.hover()
    await head.getByTestId('btn-column-filter-Tên mẫu văn bản').click()
    await page.getByPlaceholder('Nhập giá trị lọc').fill(T2P)
    await page.getByRole('button', { name: 'Áp dụng', exact: true }).click()
    await expect(page.getByTestId('row_template')).toHaveCount(1, { timeout: 10_000 })
    await expect(page.getByTestId('row_template').first()).toContainText(T2P)
    await head.hover()
    await head.getByTestId('btn-column-filter-Tên mẫu văn bản').click()
    await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click()
    await expect(rowOf(page, 'row_template', T1)).toHaveCount(1, { timeout: 10_000 })
    note(testInfo, `Lọc cột tên = ${T2P}: còn đúng 1 dòng; Bỏ lọc: các mẫu của lần chạy hiện lại`)
  })

  test('TPL-17 Xuất Excel: đúng cột đang hiển thị, đúng dòng đang lọc', async ({ page }, testInfo) => {
    await findTpl(page, T1)
    const { fileName, rows } = await exportExcelRows(page)
    expect(fileName).toMatch(/^mau-van-ban_\d{8}\.xlsx$/)
    expect(rows[0]).toEqual(['Tên mẫu văn bản', 'Định dạng tệp', 'Loại mẫu', 'Ngày cập nhật', 'Người thực hiện'])
    expect(rows).toHaveLength(2)
    expect(rows[1].slice(0, 3)).toEqual([T1, '.docx', 'Điều chuyển'])
    note(testInfo, `File ${fileName}: 5 cột tiêu đề; dòng: ${rows[1].join(' | ')}`)
  })

  test('TPL-N02 Ẩn/hiện cột (Thiết lập bảng): ẩn "Loại mẫu" thì tiêu đề biến mất và Excel không có cột đó', async ({ page }, testInfo) => {
    await expect(page.getByTestId('th_templateType')).toBeVisible()
    await toggleColumnInSettings(page, 'Loại mẫu')
    await expect(page.getByTestId('th_templateType')).toHaveCount(0)
    await findTpl(page, T1)
    const { rows } = await exportExcelRows(page)
    expect(rows[0]).not.toContain('Loại mẫu')
    expect(rows[0]).toHaveLength(4)
    note(testInfo, 'Ẩn cột Loại mẫu: tiêu đề lưới mất, file Excel còn 4 cột')
  })

  test('TPL-N01 Phân trang: đổi Số dòng/trang và sang trang kế', async ({ page }, testInfo) => {
    await setPageSize(page, 10)
    await expect(page.getByText(/^1–\d+ \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    const total = Number((await page.getByText(/^1–\d+ \/ \d+$/).innerText()).split('/')[1])
    note(testInfo, `Tổng ${total} mẫu; nhãn: ${await page.getByText(/^1–\d+ \/ \d+$/).innerText()}`)
    test.skip(total <= 10, `Chỉ có ${total} mẫu văn bản: không đủ dữ liệu để sang trang 2 (không tạo thêm hàng chục mẫu)`)
    await page.getByTitle('Trang sau').click()
    await expect(page.getByText(/^11–\d+ \/ \d+$/)).toBeVisible({ timeout: 20_000 })
  })

  test('TPL-18 Đổi tên mẫu trùng tên mẫu khác phải bị chặn hoặc cảnh báo (giả định)', async ({ page }, testInfo) => {
    await uploadTemplate(page, { name: T4, ext: 'docx', type: 'Bảo dưỡng' })
    const row = await findTpl(page, T4)
    await clickRowAction(row, 'btn_sua_ten_')
    await page.getByTestId('inp_ten_mau_moi').fill(T1) // trùng tên mẫu TPL-01
    await page.getByTestId('btn_luu').click()
    // Toast của lần tải lên trước có thể còn hiện: chỉ nhận toast của thao tác đổi tên
    const result = toastLoc(page).filter({ hasText: /Sửa tên mẫu thành công|tồn tại|trùng|thất bại|lỗi/i }).first()
    await expect(result).toBeVisible({ timeout: 20_000 })
    const text = (await result.innerText()).replace(/\s+/g, ' ')
    const closed = await expect(page.getByTestId('inp_ten_mau_moi')).toBeHidden({ timeout: 10_000 }).then(() => true).catch(() => false)
    note(testInfo, `Sau Lưu: ${closed ? 'dialog ĐÓNG (đã đổi tên trùng)' : 'dialog giữ mở'}; toast: ${text}`)
    if (!closed) await page.getByTestId('btn_huy').click()
    else {
      // Đã đổi trùng tên: trả lại tên cũ (phân biệt bằng Loại mẫu Bảo dưỡng) để không làm lệch dữ liệu các case sau
      await searchServer(page, T1)
      const dup = rowOf(page, 'row_template', T1).filter({ hasText: 'Bảo dưỡng' })
      await expect(dup).toHaveCount(1, { timeout: 20_000 })
      await clickRowAction(dup, 'btn_sua_ten_')
      await page.getByTestId('inp_ten_mau_moi').fill(T4)
      await page.getByTestId('btn_luu').click()
      await expect(page.getByTestId('inp_ten_mau_moi')).toBeHidden({ timeout: 20_000 })
    }
    expect(closed, 'Giả định: tên mẫu trùng tên mẫu khác bị chặn (hoặc cảnh báo)').toBe(false)
  })

  test('TPL-19 Tệp có MIME application/octet-stream: nếu CDN từ chối thì thông báo phải nêu rõ lý do', async ({ page }, testInfo) => {
    const n = NAME('19')
    await page.getByTestId('btn_tai_len').click()
    await pickType(page, 'Kiểm kê')
    await page.getByTestId('inp_file_mau').setInputFiles({ name: `${n}.docx`, mimeType: 'application/octet-stream', buffer: DOCX })
    await page.getByTestId('btn_luu').click()
    const errTitle = page.getByText('Lỗi từ máy chủ')
    let accepted = false
    await expect(async () => {
      const err = await errTitle.isVisible()
      accepted = await page.getByTestId('sel_loai_mau').isHidden()
      expect(err || accepted).toBe(true)
    }).toPass({ timeout: 90_000 })
    if (accepted) {
      note(testInfo, 'CDN chấp nhận tệp (dialog đóng, không bị từ chối)')
      test.skip(true, 'CDN chấp nhận MIME application/octet-stream nên không có thông báo lỗi để đánh giá')
    }
    // Hộp thoại lỗi: tổ tiên role=dialog/alertdialog gần nhất của nút "Đóng"
    const closeBtn = page.getByRole('button', { name: 'Đóng', exact: true }).last()
    const errBox = closeBtn.locator('xpath=ancestor::*[@role="dialog" or @role="alertdialog"][1]')
    const msg = (await errBox.innerText()).replace(/\s+/g, ' ')
    note(testInfo, `Bị từ chối, hộp thoại: ${msg.slice(0, 250)}`)
    await closeBtn.click()
    await page.getByTestId('btn_huy').click()
    expect(msg).toMatch(/không được hỗ trợ|không hỗ trợ|định dạng/i)
  })

  test('TPL-16 Chọn nhiều: BulkActionBar, Chọn tất cả vượt trang, Bỏ chọn; xóa hàng loạt 2 mẫu', async ({ page }, testInfo) => {
    test.setTimeout(420_000)
    await uploadTemplate(page, { name: X1, ext: 'docx', type: 'Kiểm kê' })
    await uploadTemplate(page, { name: X2, ext: 'docx', type: 'Kiểm kê' })
    await page.getByTestId('chk_row').first().click()
    await expect(page.getByText(/Đã chọn 1$/)).toBeVisible()
    // Tổng lấy từ nhãn "Chọn tất cả N" (cùng nguồn với số được chọn; đọc "Tổng số" ở chân bảng có thể chưa kịp cập nhật sau khi vừa tạo bản ghi)
    const total = Number((await page.getByTestId('btn_chon_tat_ca').innerText()).replace(/\D/g, ''))
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 180_000 })
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    const rows = page.getByTestId('row_template').filter({ hasText: RUN_KEY })
    await searchServer(page, '-X', rows, 2)
    await rows.nth(0).getByTestId('chk_row').click()
    await rows.nth(1).getByTestId('chk_row').click()
    await expect(page.getByText(/Đã chọn 2$/)).toBeVisible()
    await page.getByTestId('btn_xoa_nhieu').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: /Xóa 2 mẫu/ })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_template').filter({ hasText: RUN_KEY })).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, `Chọn tất cả: "Đã chọn ${total}" = tổng bản ghi (vượt trang); xóa 2 mẫu: ${(await toastLoc(page).first().innerText()).replace(/\s+/g, ' ')}; cả 2 biến mất`)
  })

  test('TPL-05 Xóa mẫu: xác nhận "Xóa", dòng biến mất', async ({ page }, testInfo) => {
    const row = await findTpl(page, T1)
    await deleteRowViaUi(page, row)
    await expect(toastLoc(page).filter({ hasText: /Xóa mẫu văn bản thành công/ })).toBeVisible({ timeout: 20_000 })
    await expect(rowOf(page, 'row_template', T1)).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, `Toast: ${(await toastLoc(page).first().innerText()).replace(/\s+/g, ' ')}; dòng biến mất`)
  })

  test('TPL-N04 Hệ thống: F5 giữ nguyên trang, danh sách tải lại, không lỗi console / request 4xx-5xx', async ({ page }, testInfo) => {
    // Request đang bay của trang cũ bị hủy khi tải lại có thể in "Failed to fetch": chỉ ghi nhận, không assert; assert trên phiên làm việc SAU khi tải xong
    const early = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('btn_tai_len')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('row_template').first()).toBeVisible({ timeout: 40_000 })
    expect(page.url()).toContain('/danh-muc/template')
    const g = watchGuards(page)
    await page.getByTestId('btn_lam_moi').click()
    await expect(page.getByTestId('row_template').first()).toBeVisible({ timeout: 40_000 })
    note(testInfo, `Khi tải lại: console lỗi ${early.errors.length}, 4xx/5xx ${early.badResponses.length}; sau đó bấm Làm mới: console lỗi ${g.errors.length}, 4xx/5xx ${g.badResponses.length} ${[...early.badResponses, ...g.badResponses].join(' | ')} ${early.errors.slice(0, 1).join(' ').slice(0, 120)}`)
    expect(g.errors).toEqual([])
    expect([...early.badResponses, ...g.badResponses]).toEqual([])
  })

  test.skip('TPL-20 Phân quyền xem/tải lên/sửa/xóa/xuất (Blocked: pool E2E chỉ có tài khoản quản trị)', () => undefined)

  test('Dọn dữ liệu E2E của lần chạy (qua UI)', async ({ browser }) => {
    test.setTimeout(240_000)
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    for (const n of [T1, T2P, T2X, `${T3}-sua`, T3, T4, X1, X2, NAME('19')]) {
      try {
        await gotoList(page, TPL_ROUTE, 'row_template')
        await searchServer(page, n)
        const row = rowOf(page, 'row_template', n)
        if ((await row.count()) === 1) {
          await deleteRowViaUi(page, row)
          await expect(row).toHaveCount(0, { timeout: 20_000 })
        }
      } catch { /* dọn tốt nhất có thể */ }
    }
    await ctx.close()
  })
})
