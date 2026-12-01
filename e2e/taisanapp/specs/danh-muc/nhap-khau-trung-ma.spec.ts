import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RUN_ID } from '../../helpers/taisan'

/** Bước 'Kiểm tra dữ liệu' của wizard tải TOÀN BỘ danh mục để báo trùng (fetchAllPages, BE ánh xạ từng dòng qua VPN): DB dev có ~3.800 nhóm/loại E2E tồn đọng nên mất ~2-4 phút (E2E 30/10/2026) */
const WIZARD_VALIDATE_MS = 300_000
test.describe.configure({ timeout: 480_000 })

/**
 * E2E: nhập khẩu danh mục (wizard client) - báo trùng mã ngay ở bước "Kiểm tra dữ liệu" và giới hạn 500 dòng
 * (cập nhật theo tinh thần nhập Vật tư/Linh kiện, 22/10/2026). Kiểm trên màn Nhà cung cấp (đại diện: cùng cơ chế
 * `uniqueKeyField` + `loadExistingKeys` + `clientLimits` được gắn cho Nhóm tài sản, Loại tài sản, Vị trí, Nhà cung cấp).
 * Dữ liệu tạo ra được xóa cuối test. API gốc suy từ request FE thật gọi.
 */
const NCC_ROUTE = '/#/tai-san/danh-muc/nha-cung-cap'
const P = `DUP${RUN_ID}`

test.use({ storageState: { cookies: [], origins: [] } })

let apiBase = ''
const trackApiBase = (page: Page) =>
  page.on('request', r => {
    const m = r.url().match(/^(https?:\/\/[^/]+)\/api\/(taisan|base)\//)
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

async function api<T>(page: Page, method: 'get' | 'delete', path: string): Promise<T> {
  const token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
  const res = await page.request[method](`${apiBase}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  return (await res.json()) as T
}

function makeXlsx(headers: string[], rows: string[][]): string {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...rows]), 'Sheet1')
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-dup-')), 'nhap.xlsx')
  XLSX.writeFile(wb, path)
  return path
}

async function openWizard(page: Page): Promise<void> {
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('btn_them_moi_split').click()
  await page.getByTestId('opt_nhap_khau_excel').click()
  await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
}

const HEADERS = ['Mã nhà cung cấp', 'Tên nhà cung cấp']

test.describe('Nhập khẩu danh mục - trùng mã và giới hạn dòng', () => {
  const cleanups: Array<() => Promise<void>> = []
  test.afterEach(async () => {
    for (const c of cleanups.splice(0).reverse()) await c().catch(() => undefined)
  })

  test('Báo trùng mã ngay ở bước kiểm tra: trùng hệ thống (không phân biệt hoa/thường) và trùng trong tệp', async ({ page }) => {
    await loginAndGo(page, NCC_ROUTE)

    // Lần 1: nhập 1 nhà cung cấp mới
    await openWizard(page)
    await page.getByTestId('input_file_import_excel').setInputFiles(makeXlsx(HEADERS, [[`${P}_A`, 'NCC A']]))
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/, { timeout: WIZARD_VALIDATE_MS })
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('1', { timeout: 60_000 })
    const created = await api<{ data?: { items?: Array<{ id: string }> } }>(page, 'get', `/api/base/v1/suppliers?Term=${P}_A&Page=1&PageSize=5`)
    const id = created.data?.items?.[0]?.id
    expect(id, 'nhà cung cấp lần 1 được tạo').toBeTruthy()
    cleanups.push(async () => { await api(page, 'delete', `/api/base/v1/suppliers/${id}`) })
    await page.getByTestId('btn_dong').click()

    // Lần 2: mã trùng hệ thống nhưng viết thường, 1 mã mới, 1 mã mới lặp lại trong tệp
    await openWizard(page)
    await page.getByTestId('input_file_import_excel').setInputFiles(makeXlsx(HEADERS, [
      [`${P}_A`.toLowerCase(), 'NCC A trùng hệ thống'],
      [`${P}_C`, 'NCC C'],
      [`${P}_C`, 'NCC C lặp trong tệp'],
    ]))
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/, { timeout: WIZARD_VALIDATE_MS })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(2\)/)
    await page.getByTestId('tab_invalid_rows').click()
    const tbl = page.getByTestId('tbl_kiem_tra_du_lieu')
    await expect(tbl).toContainText('này đã tồn tại')
    await expect(tbl).toContainText('bị trùng lặp trong tệp (đã xuất hiện ở dòng 3)')
  })

  test('Giới hạn 500 dòng: hiện trong gợi ý định dạng, tệp 501 dòng bị chặn ngay ở bước chọn tệp', async ({ page }) => {
    await loginAndGo(page, NCC_ROUTE)
    await openWizard(page)
    await expect(page.getByTestId('txt_dinh_dang_file')).toContainText('tối đa 5MB, 500 dòng')

    const rows = Array.from({ length: 501 }, (_, i) => [`${P}_R${i}`, `NCC ${i}`])
    await page.getByTestId('input_file_import_excel').setInputFiles(makeXlsx(HEADERS, rows))
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByText('vượt quá giới hạn 500 dòng')).toBeVisible({ timeout: 30_000 })
    // Vẫn ở bước chọn tệp, chưa sang bước kiểm tra
    await expect(page.getByTestId('tab_valid_rows')).toHaveCount(0)
  })
})
