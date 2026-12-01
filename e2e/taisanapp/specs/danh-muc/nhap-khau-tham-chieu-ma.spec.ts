import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RUN_ID } from '../../helpers/taisan'

/** Bước 'Kiểm tra dữ liệu' của wizard tải TOÀN BỘ danh mục để báo trùng (fetchAllPages, BE ánh xạ từng dòng qua VPN): DB dev có ~3.800 nhóm/loại E2E tồn đọng nên mất ~2-4 phút (E2E 30/10/2026) */
const WIZARD_VALIDATE_MS = 300_000
test.describe.configure({ timeout: 480_000 })

/**
 * E2E: nhập khẩu Excel - cột tham chiếu nhập MÃ (nc-nhap-khau-excel-tham-chieu-ma-2026-10-19).
 * - Nhóm tài sản: "Thuộc nhóm" nhập MÃ; cha nằm ở dòng khác của cùng tệp (cha dưới con) vẫn hợp lệ,
 *   tạo cha trước con; mã cha không tồn tại và nhập TÊN thay mã đều bị chặn dòng.
 * - Tệp mẫu có sheet "Hướng dẫn" nói rõ cột nào nhập MÃ.
 * - Định mức cấp phát: dropdown của nút Thêm có mục "Nhập khẩu thêm mới" (trước đây dropdown rỗng).
 * Dữ liệu tạo ra được xóa cuối test. API gốc suy từ request FE thật gọi (không đoán cổng).
 */
const NHOM_ROUTE = '/#/tai-san/danh-muc/nhom-tai-san'
const DINH_MUC_ROUTE = '/#/tai-san/danh-muc/dinh-muc-cap-phat'
const P = `IMP${RUN_ID}`

/** Tự đăng nhập trong chính context của test (không dùng storageState dùng chung) rồi chuyển route bằng hash, giữ phiên */
test.use({ storageState: { cookies: [], origins: [] } })
async function loginAndGo(page: Page, route: string): Promise<void> {
  const user = process.env.E2E_USER
  const pass = process.env.E2E_PASS
  if (!user || !pass) throw new Error('Thiếu E2E_USER/E2E_PASS trong .env.e2e.local')
  trackApiBase(page)
  await page.goto('/#/auth/login')
  await page.getByLabel(/Mã số thuế.*số điện thoại|Tên đăng nhập/i).fill(user)
  await page.getByLabel('Mật khẩu').fill(pass)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/auth\/login/,{ timeout: 60_000 })
  await page.evaluate(h => { location.hash = h }, route.replace('/#', '#'))
}

let apiBase = ''
const trackApiBase = (page: Page) =>
  page.on('request', r => {
    const m = r.url().match(/^(https?:\/\/[^/]+)\/api\/taisan\//)
    if (m) apiBase = m[1]
  })

function makeXlsx(headers: string[], rows: string[][]): string {
  const aoa = [headers, ...rows]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sheet1')
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-imp-')), 'tham-chieu-ma.xlsx')
  XLSX.writeFile(wb, path)
  return path
}

async function openImportWizard(page: Page, addBtn = 'btn_them_moi'): Promise<void> {
  await page.getByTestId(`${addBtn}_split`).click()
  await page.getByTestId('opt_nhap_khau_excel').click()
  await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
}

interface Group {
  id: string
  groupCode: string
  parentId?: string | null
}

async function listGroups(page: Page, token: string): Promise<Group[]> {
  const res = await page.request.get(`${apiBase}/api/taisan/v1/asset-groups?keyword=${P}&page=1&limit=100`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = await res.json()
  return (body.data?.items ?? []) as Group[]
}

test.describe('Nhập khẩu Excel - cột tham chiếu nhập MÃ', () => {
  test('Nhóm tài sản: cha cùng tệp hợp lệ, mã sai / nhập tên bị chặn, cha tạo trước con', async ({ page }) => {
    await loginAndGo(page, NHOM_ROUTE)
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })

    const file = makeXlsx(['Mã nhóm tài sản', 'Tên nhóm tài sản', 'Thuộc nhóm'], [
      [`${P}_C1`, 'Con 1 (đứng trước cha)', `${P}_P`],
      [`${P}_P`, 'Cha', ''],
      [`${P}_C2`, 'Con mã cha không tồn tại', `${P}_KHONGCO`],
      [`${P}_C3`, 'Con nhập tên thay mã', 'Cha'],
    ])

    await openImportWizard(page)
    await page.getByTestId('input_file_import_excel').setInputFiles(file)
    await page.getByTestId('btn_tiep_tuc').click()

    // Bước kiểm tra: 2 dòng hợp lệ (cha + con cùng tệp), 2 dòng không hợp lệ
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: WIZARD_VALIDATE_MS })
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(2\)/)
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText(`Mã nhóm cha "${P}_KHONGCO" không tồn tại`)
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('nhập MÃ nhóm tài sản (không nhập tên)')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_ket_qua_title')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('txt_success_count')).toHaveText('2')

    const token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    const groups = await listGroups(page, token)
    const parent = groups.find(g => g.groupCode === `${P}_P`)
    const child = groups.find(g => g.groupCode === `${P}_C1`)
    expect(parent, 'nhóm cha được tạo').toBeTruthy()
    expect(child, 'nhóm con được tạo').toBeTruthy()
    expect(child!.parentId, 'con trỏ đúng id cha vừa tạo trong cùng tệp').toBe(parent!.id)
    expect(groups.find(g => g.groupCode === `${P}_C2`)).toBeUndefined()
    expect(groups.find(g => g.groupCode === `${P}_C3`)).toBeUndefined()

    // Dọn dữ liệu: xóa con rồi cha
    for (const g of [child!, parent!]) {
      const del = await page.request.delete(`${apiBase}/api/taisan/v1/asset-groups/${g.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      expect(del.ok(), `xóa ${g.groupCode}`).toBe(true)
    }
  })

  /** Gọi API BE thật bằng token của phiên đang đăng nhập */
  async function api<T>(page: Page, method: 'get' | 'delete' | 'post' | 'put', path: string, data?: unknown): Promise<T> {
    const token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    const res = await page.request[method](`${apiBase}${path}`, { headers: { Authorization: `Bearer ${token}` }, data })
    return (await res.json()) as T
  }
  interface Paged<I> { data?: { items?: I[] } }
  /** Việc dọn dữ liệu tiền đề test tạo ra — luôn chạy sau mỗi test (kể cả khi assert lỗi) */
  const cleanups: Array<() => Promise<void>> = []
  test.afterEach(async () => {
    for (const c of cleanups.splice(0).reverse()) await c().catch(() => undefined)
  })
  const firstOf = async <I,>(page: Page, path: string): Promise<I | undefined> =>
    (await api<Paged<I>>(page, 'get', path)).data?.items?.[0]

  /** Mở wizard, chọn tệp, bấm Tiếp tục, chờ bước kiểm tra tính xong */
  async function uploadAndValidate(page: Page, file: string): Promise<void> {
    await openImportWizard(page)
    await page.getByTestId('input_file_import_excel').setInputFiles(file)
    await page.getByTestId('btn_tiep_tuc').click()
    await expect(page.getByTestId('tab_valid_rows')).toBeVisible({ timeout: WIZARD_VALIDATE_MS })
  }

  test('Loại tài sản: "Mã nhóm tài sản" nhập MÃ hợp lệ, nhập TÊN nhóm bị chặn', async ({ page }) => {
    await loginAndGo(page, '/#/tai-san/danh-muc/loai-tai-san')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    // Chọn nhóm có TÊN KHÁC MÃ: nhóm tên = mã (dữ liệu E2E mồ côi như E2E-BCDC4-BCNHOM) làm dòng "nhập tên" vẫn khớp theo mã -> không còn bị chặn (E2E 30/10)
    interface Grp { id: string; groupCode: string; groupName: string }
    const groups = (await api<Paged<Grp>>(page, 'get', '/api/taisan/v1/asset-groups?page=1&limit=100')).data?.items ?? []
    const group = groups.find(g => g.groupName.trim().toLowerCase() !== g.groupCode.trim().toLowerCase())
    expect(group, 'môi trường có sẵn nhóm tài sản có tên khác mã').toBeTruthy()

    const file = makeXlsx(['Mã', 'Tên loại tài sản', 'Mã nhóm tài sản', 'Cách quản lý', 'Mô tả'], [
      [`${P}_LT1`, 'Loại nhập theo mã nhóm', group!.groupCode, 'Quản lý theo mã', ''],
      [`${P}_LT2`, 'Loại nhập nhầm tên nhóm', group!.groupName, 'Quản lý theo mã', ''],
    ])
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/)
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('nhập MÃ (không nhập tên)')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('1', { timeout: 60_000 })
    const created = await firstOf<{ id: string; typeCode: string; assetGroupId: string }>(
      page, `/api/taisan/v1/asset-types?keyword=${P}_LT1&page=1&limit=5`)
    expect(created?.assetGroupId).toBe(group!.id)
    await api(page, 'delete', `/api/taisan/v1/asset-types/${created!.id}`)
  })

  test('Vị trí: "Thuộc" + "Mã đơn vị quản lý" nhập MÃ, vị trí cha cùng tệp, tên thay mã bị chặn', async ({ page }) => {
    await loginAndGo(page, '/#/tai-san/danh-muc/vi-tri-tai-san')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    // Tiền đề: 1 phòng ban mới được khai báo là đơn vị quản lý tài sản (khôi phục tập cũ + xóa phòng ban sau test)
    const unitsBefore = ((await api<{ data?: { id: string }[] }>(
      page, 'get', '/api/base/v1/departments/all?isAssetManagementUnit=true')).data ?? []).map(d => d.id)
    const created = await api<{ data?: { id: string; code: string; name: string } }>(
      page, 'post', '/api/base/v1/departments', { code: `${P}_PB`, name: `Phòng ${P}`, status: 1 })
    const dept = created.data
    expect(dept, 'tạo được phòng ban tiền đề').toBeTruthy()
    cleanups.push(async () => {
      await api(page, 'put', '/api/base/v1/departments/asset-management-units', { departmentIds: unitsBefore })
      await api(page, 'delete', `/api/base/v1/departments/${dept!.id}`)
    })
    await api(page, 'put', '/api/base/v1/departments/asset-management-units', { departmentIds: [...unitsBefore, dept!.id] })

    const file = makeXlsx(['Mã vị trí', 'Tên vị trí', 'Thuộc', 'Mã đơn vị quản lý'], [
      [`${P}_VC`, 'Vị trí con (đứng trước cha)', `${P}_VP`, dept!.code],
      [`${P}_VP`, 'Vị trí cha', '', dept!.code],
      [`${P}_VX`, 'Vị trí đơn vị nhập tên', '', dept!.name],
    ])
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/)
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('nhập MÃ phòng ban (không nhập tên)')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('2', { timeout: 60_000 })
    const parent = await firstOf<{ id: string }>(page, `/api/taisan/v1/locations?keyword=${P}_VP&page=1&limit=5`)
    const child = await firstOf<{ id: string; parentId?: string | null }>(
      page, `/api/taisan/v1/locations?keyword=${P}_VC&page=1&limit=5`)
    expect(child?.parentId, 'con trỏ đúng id cha tạo trong cùng tệp').toBe(parent!.id)
    await api(page, 'delete', `/api/taisan/v1/locations/${child!.id}`)
    await api(page, 'delete', `/api/taisan/v1/locations/${parent!.id}`)
  })

  test('Nhà cung cấp: "Mã nhóm nhà cung cấp" nhập MÃ hợp lệ, nhập TÊN nhóm bị chặn', async ({ page }) => {
    await loginAndGo(page, '/#/tai-san/danh-muc/nha-cung-cap')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    // Tiền đề: 1 nhóm nhà cung cấp mới (xóa sau test)
    const createdGroup = await api<{ data?: { id: string; code: string; name: string } }>(
      page, 'post', '/api/base/v1/supplier-groups', { code: `${P}_NG`, name: `Nhóm NCC ${P}` })
    const group = createdGroup.data
    expect(group, 'tạo được nhóm nhà cung cấp tiền đề').toBeTruthy()
    cleanups.push(async () => { await api(page, 'delete', `/api/base/v1/supplier-groups/${group!.id}`) })

    const file = makeXlsx(['Mã nhà cung cấp', 'Tên nhà cung cấp', 'Mã nhóm nhà cung cấp'], [
      [`${P}_N1`, 'NCC nhập theo mã nhóm', group!.code],
      [`${P}_N2`, 'NCC nhập nhầm tên nhóm', group!.name],
    ])
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(1\)/)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/)
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('1', { timeout: 60_000 })
    const created = await firstOf<{ id: string; supplierGroupId?: string }>(
      page, `/api/base/v1/suppliers?Term=${P}_N1&Page=1&PageSize=5`)
    expect(created, 'nhà cung cấp được tạo').toBeTruthy()
    cleanups.push(async () => { await api(page, 'delete', `/api/base/v1/suppliers/${created!.id}`) })
    expect(created?.supplierGroupId).toBe(group!.id)
  })

  test('Định mức cấp phát: nhập khẩu 1 định mức 2 loại tài sản bằng MÃ, mã vị trí công việc sai bị chặn', async ({ page }) => {
    await loginAndGo(page, DINH_MUC_ROUTE)
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    // Tiền đề tự tạo (xóa sau test): 1 vị trí công việc, 1 phòng ban, 2 loại tài sản
    const group = await firstOf<{ id: string }>(page, '/api/taisan/v1/asset-groups?page=1&limit=5')
    expect(group, 'môi trường có sẵn nhóm tài sản').toBeTruthy()
    const pos = (await api<{ data?: { id: string; code: string; name: string } }>(
      page, 'post', '/api/base/v1/positions', { code: `${P}_VT`, name: `Vị trí ${P}`, level: 1, status: 1, sortOrder: 0 })).data
    expect(pos, 'tạo được vị trí công việc').toBeTruthy()
    cleanups.push(async () => { await api(page, 'delete', `/api/base/v1/positions/${pos!.id}`) })
    const dep = (await api<{ data?: { id: string; code: string } }>(
      page, 'post', '/api/base/v1/departments', { code: `${P}_PB2`, name: `Phòng ${P}`, status: 1 })).data
    expect(dep, 'tạo được phòng ban').toBeTruthy()
    cleanups.push(async () => { await api(page, 'delete', `/api/base/v1/departments/${dep!.id}`) })
    const types: { id: string; typeCode: string }[] = []
    for (const n of [1, 2]) {
      const t = (await api<{ data?: { id: string; typeCode: string } }>(page, 'post', '/api/taisan/v1/asset-types', {
        typeCode: `${P}_LT${n}`, typeName: `Loại ${P} ${n}`, assetGroupId: group!.id, managementMethod: 1,
      })).data
      expect(t, 'tạo được loại tài sản ' + n).toBeTruthy()
      types.push(t!)
      cleanups.push(async () => { await api(page, 'delete', `/api/taisan/v1/asset-types/${t!.id}`) })
    }
    const position = pos!
    const dept = dep!

    const name = `Định mức ${P}`
    const head = ['Tên định mức cấp phát', 'Loại định mức', 'Mã vị trí công việc', 'Mã nhóm vị trí sử dụng',
      'Mã đơn vị công tác', 'Mô tả', 'Mã loại tài sản', 'Số lượng', 'Ghi chú']
    const file = makeXlsx(head, [
      [name, 'Vị trí công việc', position!.code, '', dept!.code, '', types[0].typeCode, '1', ''],
      [name, 'Vị trí công việc', position!.code, '', dept!.code, '', types[1].typeCode, '2', 'dòng 2'],
      [`${name} sai mã`, 'Vị trí công việc', position!.name, '', dept!.code, '', types[0].typeCode, '1', ''],
    ])
    await uploadAndValidate(page, file)
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/)
    await expect(page.getByTestId('tab_invalid_rows')).toHaveText(/Không hợp lệ \(1\)/)
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('nhập MÃ (không nhập tên)')

    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('1', { timeout: 60_000 })
    const created = await firstOf<{ id: string; lines: unknown[]; positionId?: string }>(
      page, `/api/taisan/v1/allocation-norms?keyword=${encodeURIComponent(name)}&page=1&limit=5`)
    expect(created?.lines, '2 dòng Excel cùng tên gộp thành 1 định mức 2 loại tài sản').toHaveLength(2)
    expect(created?.positionId).toBe(position!.id)
    await api(page, 'delete', `/api/taisan/v1/allocation-norms/${created!.id}`)
  })

  test('Tệp mẫu Nhóm tài sản có sheet "Hướng dẫn" nói rõ cột nhập MÃ', async ({ page }) => {
    await loginAndGo(page, NHOM_ROUTE)
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await openImportWizard(page)

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('btn_tai_mau_0').click()])
    const path = join(mkdtempSync(join(tmpdir(), 'e2e-mau-')), 'mau.xlsx')
    await download.saveAs(path)

    const wb = XLSX.read(readFileSync(path))
    expect(wb.SheetNames[0], 'sheet dữ liệu đứng đầu để wizard đọc').not.toBe('Hướng dẫn')
    expect(wb.SheetNames).toContain('Hướng dẫn')
    const guide = XLSX.utils.sheet_to_json<string[]>(wb.Sheets['Hướng dẫn'], { header: 1 }).flat().join(' | ')
    expect(guide).toContain('Thuộc nhóm')
    expect(guide).toContain('MÃ nhóm tài sản')
    const data = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 }).flat().join(' | ')
    expect(data).toContain('TBMT') // dữ liệu mẫu dùng MÃ
  })

  test('Định mức cấp phát: dropdown của nút Thêm có "Nhập khẩu thêm mới" và mở được wizard', async ({ page }) => {
    await loginAndGo(page, DINH_MUC_ROUTE)
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })

    await page.getByTestId('btn_them_moi_split').click()
    const item = page.getByTestId('opt_nhap_khau_excel')
    await expect(item).toBeVisible()
    await expect(item).toContainText('Nhập khẩu thêm mới')
    const box = await item.boundingBox()
    expect(box!.height, 'mục có chiều cao thật (không còn vệt trắng)').toBeGreaterThan(20)

    await item.click()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toBeVisible()
    await expect(page.getByTestId('dlg_nhap_tu_excel')).toContainText('Nhập khẩu Định mức cấp phát từ Excel')
  })
})
