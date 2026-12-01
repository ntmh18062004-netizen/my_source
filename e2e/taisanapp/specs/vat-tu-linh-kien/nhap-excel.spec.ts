import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RUN_ID } from '../../helpers/taisan'

/**
 * E2E: "Nhập từ Excel" của Danh sách vật tư và Danh sách linh kiện (nc-nhap-excel-vat-tu-linh-kien-2026-10-22).
 * Server import: BE đọc tệp mẫu MISA (dòng 1 "Mục đích", tiêu đề dòng 2), kiểm tra và lưu từng dòng.
 * Mã tham chiếu lấy từ sheet "Danh sách" của CHÍNH tệp mẫu BE dựng (cũng kiểm tra tệp mẫu).
 * Dữ liệu tạo ra được xóa cuối test. API gốc suy từ request FE thật gọi.
 */
const VAT_TU_ROUTE = '/#/tai-san/vat-tu-linh-kien/vat-tu/danh-sach'
const LINH_KIEN_ROUTE = '/#/tai-san/vat-tu-linh-kien/linh-kien/danh-sach'
const P = `IMP${RUN_ID}`

test.use({ storageState: { cookies: [], origins: [] } })

let apiBase = ''
const trackApiBase = (page: Page) =>
  page.on('request', r => {
    const m = r.url().match(/^(https?:\/\/[^/]+)\/api\/taisan\//)
    if (m) apiBase = m[1]
  })

async function loginAndGo(page: Page, route: string): Promise<void> {
  const user = process.env.E2E_USER
  const pass = process.env.E2E_PASS
  if (!user || !pass) throw new Error('Thiếu E2E_USER/E2E_PASS trong .env.e2e.local')
  trackApiBase(page)
  await page.goto('/#/auth/login')
  await page.getByLabel(/Mã số thuế.*số điện thoại|Tên đăng nhập/i).fill(user)
  await page.getByLabel('Mật khẩu').fill(pass)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/auth\/login/, { timeout: 60_000 })
  await page.evaluate(h => { location.hash = h }, route.replace('/#', '#'))
}

async function api<T>(page: Page, method: 'get' | 'delete' | 'post', path: string, data?: unknown): Promise<T> {
  const token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
  const res = await page.request[method](`${apiBase}${path}`, { headers: { Authorization: `Bearer ${token}` }, data })
  return (await res.json()) as T
}

interface Paged<I> { data?: { items?: I[] } }

/** Mở wizard rồi tải tệp mẫu do BE dựng; trả đường dẫn tệp đã tải */
async function openWizardAndDownloadTemplate(page: Page, openBtn = 'btn_nhap_khau_excel'): Promise<string> {
  await expect(page.getByTestId(openBtn)).toBeVisible({ timeout: 30_000 })
  await page.getByTestId(openBtn).click()
  await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('btn_tai_mau_0').click()])
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-mau-')), download.suggestedFilename())
  await download.saveAs(path)
  return path
}

/** Đọc cột bảng tra của sheet "Danh sách" theo tiêu đề cột: trả mã (phần trước " <<") hoặc tên */
function lookupValues(templatePath: string, title: string): string[] {
  const wb = XLSX.read(readFileSync(templatePath), { type: 'buffer' })
  const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets['Danh sách'], { header: 1, defval: '' })
  const col = (rows[0] ?? []).indexOf(title)
  if (col < 0) return []
  return rows.slice(1).map(r => String(r[col] ?? '')).filter(Boolean).map(v => v.split(' <<')[0].trim())
}

/** Dựng tệp nhập đúng bố cục MISA: dòng 1 "Mục đích", dòng 2 tiêu đề, dữ liệu từ dòng 3 */
function makeImportFile(sheet: string, headers: string[], rows: Array<Record<string, string>>): string {
  const clean = (h: string) => h.replace(/\s*\(\*\)\s*$/, '')
  const aoa = [
    ['Mục đích: nhập thử E2E'],
    headers,
    ...rows.map(r => headers.map(h => r[clean(h)] ?? '')),
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), sheet)
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-nk-')), 'nhap-thu.xlsx')
  XLSX.writeFile(wb, path)
  return path
}

/** Tiêu đề dòng 2 của sheet dữ liệu trong tệp mẫu */
function templateHeaders(templatePath: string, sheet: string): string[] {
  const wb = XLSX.read(readFileSync(templatePath), { type: 'buffer' })
  const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[sheet], { header: 1, defval: '' })
  return (rows[1] ?? []).map(String)
}

async function uploadAndValidate(page: Page, file: string): Promise<void> {
  await page.getByTestId('input_file_import_excel').setInputFiles(file)
  await page.getByTestId('btn_tiep_tuc').click()
  await expect(page.getByTestId('tab_valid_rows')).toBeVisible({ timeout: 60_000 })
}

test.describe('Nhập từ Excel - Vật tư và Linh kiện', () => {
  const cleanups: Array<() => Promise<void>> = []
  test.afterEach(async () => {
    for (const c of cleanups.splice(0).reverse()) await c().catch(() => undefined)
  })

  test('Vật tư: tệp mẫu BE, mã trống tự sinh, mã nhập thì check trùng, mã tham chiếu sai bị chặn', async ({ page }) => {
    await loginAndGo(page, VAT_TU_ROUTE)
    const template = await openWizardAndDownloadTemplate(page)

    // Tệp mẫu bám bố cục MISA
    const wb = XLSX.read(readFileSync(template), { type: 'buffer' })
    expect(wb.SheetNames).toEqual(['NK danh mục vật tư', 'Danh sách'])
    const headers = templateHeaders(template, 'NK danh mục vật tư')
    expect(headers).toEqual([
      'Mã đơn vị quản lý (*)', 'Mã vật tư', 'Tên vật tư (*)', 'Mã loại vật tư', 'Loại vật tư', 'Đơn vị tính',
      'Quy cách vật tư', 'Nguồn gốc', 'Mã vị trí vật tư', 'Số lượng tồn kho', 'Giá trị tồn kho',
    ])

    const dept = lookupValues(template, 'Cơ cấu tổ chức')[0]
    const loc = lookupValues(template, 'Vị trí vật tư')[0]
    expect(dept, 'cần có đơn vị quản lý trong dữ liệu').toBeTruthy()
    expect(loc, 'cần có vị trí trong dữ liệu').toBeTruthy()
    const base = { 'Mã đơn vị quản lý': dept }

    const file = makeImportFile('NK danh mục vật tư', headers, [
      { ...base, 'Tên vật tư': `${P} Giấy A4 (mã trống)`, 'Mã vị trí vật tư': loc, 'Số lượng tồn kho': '10', 'Giá trị tồn kho': '1000000' },
      { ...base, 'Mã vật tư': `${P}_B`, 'Tên vật tư': `${P} Bút bi` },
      { ...base, 'Mã vật tư': `${P}_B`, 'Tên vật tư': `${P} Bút bi trùng trong tệp` },
      { ...base, 'Mã vật tư': `${P}_D`, 'Tên vật tư': `${P} Sai loại`, 'Mã loại vật tư': 'KHONG_CO_LOAI' },
      { ...base, 'Mã vật tư': `${P}_E`, 'Tên vật tư': `${P} Thiếu vị trí`, 'Số lượng tồn kho': '5' },
      { ...base, 'Mã vật tư': `${P}_F`, 'Tên vật tư': `${P} Sai đơn vị tính`, 'Đơn vị tính': 'ĐVT-KHÔNG-TỒN-TẠI' },
    ])

    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(4\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('Mã vật tư trùng với dòng 4 trong tệp')
    await expect(tbl).toContainText('Mã loại vật tư không tồn tại')
    await expect(tbl).toContainText('Bắt buộc nhập khi có số lượng tồn kho')
    await expect(tbl).toContainText('Đơn vị tính chưa có trong danh mục')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_ket_qua_title')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('txt_success_count')).toHaveText('2')

    // Dữ liệu thật trên BE: mã trống được sinh, tồn đầu = SL 10, đơn giá 100.000
    const list = await api<Paged<{ id: string; supplyCode: string; supplyName: string }>>(page, 'get', `/api/taisan/v1/supplies?keyword=${P}&page=1&limit=50`)
    const items = list.data?.items ?? []
    items.forEach(i => cleanups.push(async () => { await api(page, 'delete', `/api/taisan/v1/supplies/${i.id}`) }))
    expect(items).toHaveLength(2)
    expect(items.map(i => i.supplyName)).toEqual(expect.arrayContaining([`${P} Bút bi`, `${P} Giấy A4 (mã trống)`]))
    const auto = items.find(i => i.supplyName.includes('mã trống'))!
    expect(auto.supplyCode, 'mã tự sinh').toMatch(/^VT\d{7}$/)
    expect(items.find(i => i.supplyName.endsWith('Bút bi'))!.supplyCode).toBe(`${P}_B`)
    const detail = await api<{ data?: { openingBalances?: Array<{ quantity: number; unitPrice: number }> } }>(page, 'get', `/api/taisan/v1/supplies/${auto.id}`)
    expect(detail.data?.openingBalances?.[0]).toMatchObject({ quantity: 10, unitPrice: 100000 })

    // Nhập lại mã đã có trong hệ thống: bị chặn "đã tồn tại"
    await page.getByTestId('btn_dong').click().catch(() => page.keyboard.press('Escape'))
    await page.getByTestId('btn_nhap_khau_excel').click()
    const again = makeImportFile('NK danh mục vật tư', headers, [{ ...base, 'Mã vật tư': `${P}_B`, 'Tên vật tư': `${P} Bút bi lần 2` }])
    await uploadAndValidate(page, again)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/, { timeout: 60_000 })
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('Mã vật tư đã tồn tại trong hệ thống')
  })

  test('Linh kiện: tệp mẫu BE, mã trống tự sinh, quy tắc theo Tình trạng, ngày sai và mã sai bị chặn', async ({ page }) => {
    await loginAndGo(page, LINH_KIEN_ROUTE)
    const template = await openWizardAndDownloadTemplate(page)

    const wb = XLSX.read(readFileSync(template), { type: 'buffer' })
    expect(wb.SheetNames).toEqual(['NK linh kiện', 'Danh sách'])
    const headers = templateHeaders(template, 'NK linh kiện')
    expect(headers).toHaveLength(19)
    expect(headers[0]).toBe('Mã đơn vị quản lý (*)')
    expect(headers).toContain('Mã TS')

    const dept = lookupValues(template, 'Đơn vị quản lý')[0]
    const type = lookupValues(template, 'Loại linh kiện')[0]
    const loc = lookupValues(template, 'Vị trí linh kiện')[0]
    expect(dept, 'cần có đơn vị quản lý trong dữ liệu').toBeTruthy()
    expect(type, 'cần có loại linh kiện (có mã) trong dữ liệu').toBeTruthy()
    expect(loc, 'cần có vị trí trong dữ liệu').toBeTruthy()
    const base = { 'Mã đơn vị quản lý': dept, 'Mã loại linh kiện': type, 'Ngày mua': '15/10/2026' }

    const file = makeImportFile('NK linh kiện', headers, [
      { ...base, 'Tên linh kiện': `${P} RAM (mã trống)`, 'Giá trị': '500000', 'Serial': `${P}-SN1`, 'Tình trạng': 'Tồn kho', 'Mã vị trí linh kiện': loc, 'Thời gian bảo hành': '12' },
      { ...base, 'Mã linh kiện': `${P}_B`, 'Tên linh kiện': `${P} Ổ cứng`, 'Mã vị trí linh kiện': loc },
      { ...base, 'Tên linh kiện': `${P} Thiếu vị trí`, 'Tình trạng': 'Tồn kho' },
      { ...base, 'Tên linh kiện': `${P} Thiếu tài sản`, 'Tình trạng': 'Lắp vào tài sản' },
      { ...base, 'Tên linh kiện': `${P} Ngày sai`, 'Ngày mua': '31/02/abc', 'Mã vị trí linh kiện': loc },
      { ...base, 'Mã loại linh kiện': 'KHONG_CO_LOAI', 'Tên linh kiện': `${P} Sai loại`, 'Mã vị trí linh kiện': loc },
    ])

    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 60_000 })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(4\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('Bắt buộc nhập khi Tình trạng là Tồn kho')
    await expect(tbl).toContainText('Bắt buộc nhập khi Tình trạng là Lắp vào tài sản')
    await expect(tbl).toContainText('Không đúng định dạng dd/mm/yyyy')
    await expect(tbl).toContainText('Mã loại linh kiện không tồn tại')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_ket_qua_title')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('txt_success_count')).toHaveText('2')

    const list = await api<Paged<{ id: string; code: string; name: string }>>(page, 'get', `/api/taisan/v1/components?keyword=${P}&page=1&limit=50`)
    const items = list.data?.items ?? []
    items.forEach(i => cleanups.push(async () => { await api(page, 'delete', `/api/taisan/v1/components/${i.id}`) }))
    expect(items).toHaveLength(2)
    expect(items.map(i => i.name)).toEqual(expect.arrayContaining([`${P} Ổ cứng`, `${P} RAM (mã trống)`]))
    expect(items.find(i => i.name.includes('mã trống'))!.code, 'mã tự sinh').toMatch(/^LK\d{7}$/)
    expect(items.find(i => i.name.endsWith('Ổ cứng'))!.code).toBe(`${P}_B`)

    // Nhập lại mã đã có: bị chặn
    await page.getByTestId('btn_dong').click().catch(() => page.keyboard.press('Escape'))
    await page.getByTestId('btn_nhap_khau_excel').click()
    const again = makeImportFile('NK linh kiện', headers, [{ ...base, 'Mã linh kiện': `${P}_B`, 'Tên linh kiện': `${P} Ổ cứng lần 2`, 'Mã vị trí linh kiện': loc }])
    await uploadAndValidate(page, again)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/, { timeout: 60_000 })
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('Mã linh kiện đã tồn tại trong hệ thống')
  })
})
