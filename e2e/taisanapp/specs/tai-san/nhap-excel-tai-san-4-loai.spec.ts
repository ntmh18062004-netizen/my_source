import { expect, test, type Page } from '@playwright/test'
import { readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as XLSX from 'xlsx'
import { createAsset, deleteAllByName, gotoDanhSachTaiSan, runCode, searchAsset } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > "Nhập từ Excel" 4 loại cho tài sản ĐÃ CÓ (nc-nhap-excel-tai-san-4-loai-2026-10-22):
 * ghi tăng số lượng, cập nhật, thanh lý, hỏng/đang sửa chữa. Server import: BE đọc tệp, tra mã, gọi lại nghiệp vụ từng dòng.
 * Mã tham chiếu (đơn vị, người, vị trí...) lấy từ sheet "Danh sách" của CHÍNH tệp mẫu BE dựng (cũng kiểm tra tệp mẫu).
 * Tài sản test tạo qua UI với tên E2E-<runId>-*, dọn ở afterAll.
 */
test.describe.configure({ mode: 'serial' })

const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

/** Mục menu "Nhập từ Excel" -> data-qa của từng loại (khớp `TAI_SAN_IMPORT_TYPES`) */
const OPT = {
  update: 'opt_nhap_khau_cap_nhat',
  increase: 'opt_nhap_khau_ghi_tang_so_luong',
  brokenRepair: 'opt_nhap_khau_hong_sua_chua',
  liquidation: 'opt_nhap_khau_thanh_ly',
} as const

async function openImport(page: Page, opt: string): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('btn_nhap_excel_split').click()
  await page.getByTestId(opt).click()
  await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
}

/** Mở wizard của 1 loại rồi tải tệp mẫu BE; trả đường dẫn tệp đã tải */
async function downloadTemplate(page: Page, opt: string): Promise<string> {
  await openImport(page, opt)
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('btn_tai_mau_0').click()])
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-mau-')), dl.suggestedFilename())
  await dl.saveAs(path)
  await page.getByTestId('btn_dong_dialog').click().catch(() => page.keyboard.press('Escape'))
  return path
}

function sheetRows(path: string, sheet?: string): string[][] {
  const wb = XLSX.read(readFileSync(path), { type: 'buffer' })
  const ws = wb.Sheets[sheet ?? wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, defval: '' })
}

/** Lấy mã đầu tiên của 1 cột bảng tra trong sheet "Danh sách" của tệp mẫu */
function lookupCodes(path: string, title: string): string[] {
  const rows = sheetRows(path, 'Danh sách')
  const col = (rows[0] ?? []).indexOf(title)
  if (col < 0) return []
  return rows.slice(1).map(r => String(r[col] ?? '')).filter(Boolean).map(v => v.split(' <<')[0].trim())
}

/** Dựng tệp nhập đúng bố cục: dòng 1 "Mục đích", dòng 2 tiêu đề (lấy từ tệp mẫu BE), dữ liệu từ dòng 3 */
function makeFile(templatePath: string, rows: Array<Record<string, string | number>>): string {
  const headers = (sheetRows(templatePath)[1] ?? []).map(String)
  const clean = (h: string) => h.split(' (*)').join('').trim()
  const aoa = [['Mục đích: nhập thử E2E'], headers, ...rows.map(r => headers.map(h => r[clean(h)] ?? ''))]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sheet1')
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-nk4-')), 'nhap.xlsx')
  XLSX.writeFile(wb, path)
  return path
}

async function uploadAndValidate(page: Page, file: string): Promise<void> {
  await page.getByTestId('input_file_import_excel').setInputFiles(file)
  await page.getByTestId('btn_tiep_tuc').click()
  await expect(page.getByTestId('tab_valid_rows')).toBeVisible({ timeout: 90_000 })
}

/** Gốc API suy từ request FE thật gọi (không đoán cổng) */
let apiBase = ''
test.beforeEach(({ page }) => {
  page.on('request', r => {
    const m = r.url().match(/^(https?:\/\/[^/]+)\/api\/taisan\//)
    if (m) apiBase = m[1]
  })
})

/** Mã tài sản theo tên (API thật bằng token của phiên đang đăng nhập) */
async function assetCodeOf(page: Page, name: string): Promise<string> {
  const token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
  const res = await page.request.get(`${apiBase}/api/taisan/v1/assets?keyword=${encodeURIComponent(name)}&page=1&limit=5`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = (await res.json()) as { data?: { items?: Array<{ assetCode?: string; code?: string }> } }
  const item = body.data?.items?.[0]
  const code = item?.assetCode ?? item?.code
  expect(code, `tìm thấy mã tài sản của ${name}`).toBeTruthy()
  return code!
}

test.afterAll(async ({ browser }) => {
  test.setTimeout(420_000)
  const page = await (await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })).newPage()
  for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
})

/** 2 tài sản dùng chung cho các loại: theo số lượng (SL 20) và theo mã */
const QTY = nm('NK-GT-SL')
const CODE = nm('NK-GT-MA')
const EXTRA = nm('NK-CN-3')
const EXTRA2 = nm('NK-CN-4')

test.describe('Nhập từ Excel - Ghi tăng tài sản theo số lượng', () => {

  test('chuẩn bị: 1 tài sản theo số lượng (SL 20) và 1 tài sản theo mã', async ({ page }) => {
    await createAsset(page, QTY, { method: 'quantity', quantity: 20 })
    await createAsset(page, CODE, { method: 'code' })
    await searchAsset(page, QTY)
  })

  test('GT-XLS: tệp mẫu BE, dòng hợp lệ ghi tăng + cấp phát kèm, dòng sai bị chặn đúng lý do', async ({ page }) => {
    const template = await downloadTemplate(page, OPT.increase)
    const header = (sheetRows(template)[1] ?? []).map(String)
    expect(header).toContain('Số biên bản')
    expect(header).toContain('Mã đơn vị quản lý (*)')
    expect(header).toContain('Mã tài sản (*)')
    expect(header).toContain('Số lượng tăng (*)')
    expect(header).toHaveLength(15)

    const dept = lookupCodes(template, 'Cơ cấu tổ chức')[0]
    const emp = lookupCodes(template, 'Nhân viên')[0]
    const loc = lookupCodes(template, 'Vị trí tài sản')[0]
    expect(dept && emp && loc, 'môi trường có đơn vị, nhân viên, vị trí').toBeTruthy()
    const qtyCode = await assetCodeOf(page, QTY)
    const maCode = await assetCodeOf(page, CODE)
    await gotoDanhSachTaiSan(page)
    const base = {
      'Mã đơn vị quản lý': dept, 'Mã người quản lý': emp, 'Mã vị trí tài sản': loc, 'Ngày ghi tăng': '15/10/2026',
    }
    const rec = `GT-${runCode('R')}`
    const file = makeFile(template, [
      { ...base, 'Mã tài sản': qtyCode, 'Số lượng tăng': 5, 'Đơn giá': 1000 },
      { ...base, 'Mã tài sản': qtyCode, 'Số lượng tăng': 2, 'Số biên bản': rec, 'Đối tượng sử dụng': 'Nhân viên', 'Mã nhân viên': emp, 'Ngày cấp phát': '15/10/2026' },
      { ...base, 'Mã tài sản': maCode, 'Số lượng tăng': 1 },
      { ...base, 'Mã tài sản': `KHONGCO-${runCode('X')}`, 'Số lượng tăng': 1 },
      { ...base, 'Mã tài sản': qtyCode, 'Số lượng tăng': 1, 'Số biên bản': rec },
      { ...base, 'Mã tài sản': qtyCode, 'Số lượng tăng': 2, 'Đơn giá': 1000, 'Thành tiền': 9999 },
    ])

    await openImport(page, OPT.increase)
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(4\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('Chỉ tăng số lượng của tài sản quản lý theo số lượng')
    await expect(tbl).toContainText('Mã tài sản không tồn tại trong hệ thống')
    await expect(tbl).toContainText('Số biên bản trùng với dòng 4 trong tệp')
    await expect(tbl).toContainText('Thành tiền không khớp Đơn giá x Số lượng tăng')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('2', { timeout: 90_000 })
    await page.getByTestId('btn_dong').click()

    // 20 + 5 (chưa sử dụng) + 2 (cấp phát kèm cho nhân viên -> đang sử dụng)
    const row = await searchAsset(page, QTY)
    await expect(row).toContainText('Chưa sử dụng (25)', { timeout: 30_000 })
    await expect(row).toContainText('Đang sử dụng (2)')
  })
})

test.describe('Nhập từ Excel - Cập nhật thông tin tài sản', () => {
  test('chuẩn bị: thêm 1 tài sản theo mã chưa phát sinh nghiệp vụ', async ({ page }) => {
    await createAsset(page, EXTRA, { method: 'code' })
    await createAsset(page, EXTRA2, { method: 'code' })
    await searchAsset(page, EXTRA)
  })

  test('CN-XLS: ô trống giữ nguyên, sửa tên/ghi chú; Số lượng, Phân loại, mã lặp, không có cột nào bị chặn; khóa nghiệp vụ báo ở bước nhập', async ({ page }) => {
    const template = await downloadTemplate(page, OPT.update)
    const header = (sheetRows(template)[1] ?? []).map(String)
    expect(header).toContain('Mã tài sản (*)')
    expect(header).toHaveLength(19)
    const loc2 = lookupCodes(template, 'Vị trí tài sản')[1] ?? lookupCodes(template, 'Vị trí tài sản')[0]

    const qtyCode = await assetCodeOf(page, QTY)
    const maCode = await assetCodeOf(page, CODE)
    const extraCode = await assetCodeOf(page, EXTRA)
    const extra2Code = await assetCodeOf(page, EXTRA2)
    await gotoDanhSachTaiSan(page)
    const renamed = `${CODE} đã sửa`
    const file = makeFile(template, [
      { 'Mã tài sản': maCode, 'Tên tài sản': renamed, 'Ghi chú': 'ghi chú từ Excel', 'Nguồn gốc': 'Việt Nam' },
      { 'Mã tài sản': qtyCode, 'Giá trị': 123456 },
      { 'Mã tài sản': qtyCode, 'Ghi chú': 'lặp mã' },
      { 'Mã tài sản': `KHONGCO-${runCode('U')}`, 'Ghi chú': 'x' },
      { 'Mã tài sản': extraCode, 'Số lượng': 7, 'Phân loại tài sản': 'Khác' },
      { 'Mã tài sản': extra2Code },
    ])
    await openImport(page, OPT.update)
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(4\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('Mã tài sản trùng với dòng 4 trong tệp')
    await expect(tbl).toContainText('Mã tài sản không tồn tại trong hệ thống')
    await expect(tbl).toContainText('Không sửa được số lượng qua Cập nhật')
    await expect(tbl).toContainText('Chỉ nhận giá trị Tài sản cố định hoặc Công cụ dụng cụ')
    await expect(tbl).toContainText('Không có cột nào để cập nhật')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('2', { timeout: 90_000 })
    await page.getByTestId('btn_dong').click()
    names.push(renamed)
    const row = await searchAsset(page, renamed)
    await expect(row).toBeVisible()

    // Tài sản đã phát sinh nghiệp vụ (QTY có cấp phát kèm): đổi vị trí khóa -> BE từ chối, báo theo dòng ở bước nhập
    const lockFile = makeFile(template, [{ 'Mã tài sản': qtyCode, 'Mã vị trí tài sản': loc2 }])
    await openImport(page, OPT.update)
    await uploadAndValidate(page, lockFile)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/, { timeout: 60_000 })
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_failed_count')).toHaveText('1', { timeout: 90_000 })
    // Lý do thất bại nằm trong tệp "dòng thất bại" tải về từ bước Kết quả
    const [failedDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('btn_tai_nhap_khau_that_bai').click()])
    const failedPath = join(mkdtempSync(join(tmpdir(), 'e2e-fail-')), failedDl.suggestedFilename())
    await failedDl.saveAs(failedPath)
    expect(JSON.stringify(sheetRows(failedPath))).toContain('Không được sửa trực tiếp')
  })
})

/** Hôm nay dạng dd/mm/yyyy (ngày thanh lý phải >= ngày phát sinh mới nhất của tài sản; tài sản test vừa tạo hôm nay) */
function todayVn(): string {
  const d = new Date()
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

test.describe('Nhập từ Excel - Thanh lý tài sản', () => {
  test('TL-XLS: gom 2 dòng cùng Quyết định + Ngày thành 1 phiếu, lô xác định theo tình trạng; dòng sai bị chặn đúng lý do', async ({ page }) => {
    const template = await downloadTemplate(page, OPT.liquidation)
    const header = (sheetRows(template)[1] ?? []).map(String)
    expect(header).toContain('Mã tài sản (*)')
    expect(header).toContain('Quyết định thanh lý (*)')
    expect(header).toHaveLength(21)

    const extraCode = await assetCodeOf(page, EXTRA)
    const extra2Code = await assetCodeOf(page, EXTRA2)
    const qtyCode = await assetCodeOf(page, QTY)
    const maCodeName = `${CODE} đã sửa`
    const maCode = await assetCodeOf(page, maCodeName)
    await gotoDanhSachTaiSan(page)
    const dq = `QD-${runCode('TL')}`
    const today = todayVn()
    const file = makeFile(template, [
      { 'Mã tài sản': extraCode, 'Ngày thanh lý': today, 'Số lượng thanh lý': 1, 'Quyết định thanh lý': dq, 'Giá trị thanh lý': 1000, 'Lý do thanh lý': 'Hết khấu hao' },
      { 'Mã tài sản': qtyCode, 'Tình trạng sử dụng': 'Đang sử dụng', 'Ngày thanh lý': today, 'Số lượng thanh lý': 1, 'Quyết định thanh lý': dq },
      { 'Mã tài sản': qtyCode, 'Tình trạng sử dụng': 'Đang sử dụng', 'Ngày thanh lý': today, 'Số lượng thanh lý': 5, 'Quyết định thanh lý': `${dq}-B` },
      { 'Mã tài sản': maCode, 'Tình trạng sử dụng': 'Hỏng', 'Ngày thanh lý': today, 'Số lượng thanh lý': 1, 'Quyết định thanh lý': dq },
      { 'Mã tài sản': `KHONGCO-${runCode('T')}`, 'Ngày thanh lý': today, 'Số lượng thanh lý': 1, 'Quyết định thanh lý': dq },
      { 'Mã tài sản': extra2Code, 'Tình trạng sử dụng': 'Tạm', 'Ngày thanh lý': today, 'Số lượng thanh lý': 1, 'Quyết định thanh lý': dq },
      { 'Mã tài sản': extra2Code, 'Ngày thanh lý': today, 'Số lượng thanh lý': 1 },
    ])
    await openImport(page, OPT.liquidation)
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 90_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(5\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('Số lượng thanh lý vượt số lượng của lô')
    await expect(tbl).toContainText('Không có lô nào khớp')
    await expect(tbl).toContainText('Mã tài sản không tồn tại trong hệ thống')
    await expect(tbl).toContainText('Chỉ nhận giá trị Chưa sử dụng, Đang sử dụng, Hỏng hoặc Chờ báo hỏng')
    await expect(tbl).toContainText('Không được để trống')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('2', { timeout: 90_000 })
    await page.getByTestId('btn_dong').click()

    // Tài sản theo mã đã thanh lý; tài sản theo số lượng còn 1 đang sử dụng + đã thanh lý 1
    const extraRow = await searchAsset(page, EXTRA)
    await expect(extraRow).toContainText('Đã thanh lý', { timeout: 30_000 })
    const qtyRow = await searchAsset(page, QTY)
    await expect(qtyRow).toContainText('Đang sử dụng (1)', { timeout: 30_000 })
    await expect(qtyRow).toContainText('Đã thanh lý (1)')
  })
})

test.describe('Nhập từ Excel - Hỏng / đang sửa chữa', () => {
  const HA = nm('NK-HS-A')
  const HB = nm('NK-HS-B')
  const HC = nm('NK-HS-C')
  const HQ = nm('NK-HS-Q')

  test('chuẩn bị: 3 tài sản theo mã và 1 tài sản theo số lượng', async ({ page }) => {
    for (const n of [HA, HB, HC]) await createAsset(page, n, { method: 'code' })
    await createAsset(page, HQ, { method: 'quantity', quantity: 10 })
  })

  test('HS-XLS: (a) chỉ hỏng, (b) chỉ sửa, (c) cả hai; dòng sai bị chặn đúng lý do', async ({ page }) => {
    const template = await downloadTemplate(page, OPT.brokenRepair)
    const header = (sheetRows(template)[1] ?? []).map(String)
    expect(header).toContain('Mã tài sản (*)')
    expect(header).toContain('Ngày đánh dấu hỏng')
    expect(header).toContain('Ngày sửa chữa')
    expect(header).toHaveLength(22)

    const a = await assetCodeOf(page, HA)
    const b = await assetCodeOf(page, HB)
    const c = await assetCodeOf(page, HC)
    const q = await assetCodeOf(page, HQ)
    const extra2 = await assetCodeOf(page, EXTRA2)
    await gotoDanhSachTaiSan(page)
    const today = todayVn()
    const t = new Date(Date.now() + 86_400_000)
    const tomorrow = `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()}`
    const file = makeFile(template, [
      { 'Mã tài sản': a, 'Ngày đánh dấu hỏng': today, 'Lý do hỏng': 'Vỡ màn hình' },
      { 'Mã tài sản': b, 'Ngày sửa chữa': today, 'Chi phí dự kiến': 500000, 'Nội dung sửa chữa': 'Thay linh kiện' },
      { 'Mã tài sản': c, 'Ngày đánh dấu hỏng': today, 'Ngày sửa chữa': today },
      { 'Mã tài sản': q, 'Ngày đánh dấu hỏng': today, 'Số lượng hỏng': 3, 'Ngày sửa chữa': today, 'Số lượng sửa chữa': 2 },
      { 'Mã tài sản': extra2 },
      { 'Mã tài sản': `KHONGCO-${runCode('H')}`, 'Ngày đánh dấu hỏng': today },
      { 'Mã tài sản': extra2, 'Ngày đánh dấu hỏng': today, 'Số lượng hỏng': 2 },
      { 'Mã tài sản': q, 'Ngày đánh dấu hỏng': today, 'Số lượng hỏng': 1, 'Ngày sửa chữa': today, 'Số lượng sửa chữa': 2 },
      { 'Mã tài sản': extra2, 'Ngày đánh dấu hỏng': tomorrow },
    ])
    await openImport(page, OPT.brokenRepair)
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(4\)/, { timeout: 90_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(5\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('Cần nhập Ngày đánh dấu hỏng và/hoặc Ngày sửa chữa')
    await expect(tbl).toContainText('Mã tài sản không tồn tại trong hệ thống')
    await expect(tbl).toContainText('Tài sản quản lý theo mã chỉ có số lượng 1')
    await expect(tbl).toContainText('Số lượng sửa chữa không được lớn hơn Số lượng hỏng')
    await expect(tbl).toContainText('Ngày đánh dấu hỏng không được ở tương lai')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_failed_count')).toBeVisible({ timeout: 120_000 })
    const [failDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('btn_tai_nhap_khau_that_bai').click()])
    const failPath = join(mkdtempSync(join(tmpdir(), 'e2e-fail-')), failDl.suggestedFilename())
    await failDl.saveAs(failPath)
    const failText = JSON.stringify(sheetRows(failPath))
    expect(failText, 'chỉ 5 dòng không hợp lệ, không có lỗi khi tạo').not.toContain('Không tạo được')
    expect(failText).not.toContain('Đã đánh dấu hỏng, chưa đưa đi sửa')
    await expect(page.getByTestId('txt_success_count')).toHaveText('4')
    await page.getByTestId('btn_dong').click()

    await expect(await searchAsset(page, HA)).toContainText('Đã hỏng', { timeout: 30_000 })
    await expect(await searchAsset(page, HB)).toContainText('Đang sửa chữa', { timeout: 30_000 })
    await expect(await searchAsset(page, HC)).toContainText('Đang sửa chữa', { timeout: 30_000 })
    const qRow = await searchAsset(page, HQ)
    await expect(qRow).toContainText('Đang sửa chữa (2)', { timeout: 30_000 })
    await expect(qRow).toContainText('Đã hỏng (1)')
  })

  test('HS-XLS: tài sản đã Hỏng không đánh dấu hỏng lại; đang sửa chữa không lập phiếu thứ hai', async ({ page }) => {
    const template = await downloadTemplate(page, OPT.brokenRepair)
    const a = await assetCodeOf(page, HA)
    const b = await assetCodeOf(page, HB)
    await gotoDanhSachTaiSan(page)
    const today = todayVn()
    const file = makeFile(template, [
      { 'Mã tài sản': a, 'Ngày đánh dấu hỏng': today },
      { 'Mã tài sản': b, 'Ngày sửa chữa': today },
    ])
    await openImport(page, OPT.brokenRepair)
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(2\)/, { timeout: 60_000 })
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('đã ở tình trạng Hỏng')
    await expect(tbl).toContainText('không cho phép lập phiếu sửa chữa')
  })
})
