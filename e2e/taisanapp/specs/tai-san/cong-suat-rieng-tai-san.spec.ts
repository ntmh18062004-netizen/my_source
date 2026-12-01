import { execSync } from 'node:child_process'
import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, rowAction, runCode, searchAsset } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > form Xem/Sửa/Thêm: mục "Công suất" - "Thiết lập công suất riêng cho tài sản"
 * (nc-cong-suat-rieng-tai-san-form-2026-10-23). Case: CSR-01..07.
 * Ma trận: A (chưa cập nhật công suất), B (đã cập nhật + đã riêng), C (đã cập nhật + chưa riêng), Xem, Loại chưa có thiết lập, validate, Thêm mới.
 * Dữ liệu (phòng ban, nhân viên, vị trí, loại tài sản, thiết lập công suất, tài sản) tự tạo qua API với tiền tố E2E-… và tự dọn.
 * API base: E2E_TAISAN_API (mặc định http://localhost:5888 = BE dev của user; chạy BE bản mới thì đặt cổng khác).
 */
const API = process.env.E2E_TAISAN_API ?? 'http://localhost:5888'
const TRACK = `${API}/api/taisan/v1/maintenance-tracking`

type Api<T> = { ok: boolean; body: { success: boolean; data: T; message?: string } }

async function call<T = unknown>(page: Page, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, data?: unknown): Promise<Api<T>> {
  const t = await page.evaluate(() => localStorage.getItem('vtn_access_token'))
  if (!t) throw new Error('Chưa đăng nhập: không có vtn_access_token')
  const res = await page.request.fetch(url, {
    method,
    data: data === undefined ? undefined : JSON.stringify(data),
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
  })
  return { ok: res.ok(), body: await res.json() }
}

async function must<T>(p: Promise<Api<T>>, what: string): Promise<T> {
  const r = await p
  expect(r.body.success, `${what}: ${JSON.stringify(r.body)}`).toBeTruthy()
  return r.body.data
}

interface Capacity {
  hasOwnSetting: boolean
  hasCapacityUpdates: boolean
  isPeriodicUpdate: boolean
  updateCycle: string | null
  customStartDate: string | null
  planId: string | null
}
interface Detail { id: string; assetName: string; capacity: Capacity | null; baseAssetTypeId: string }

const names = {
  dept: runCode('CSR-PB'), emp: runCode('CSR-NV'), loc: runCode('CSR-VT'),
  typeCs: runCode('CSR-TYPE-CS'), typeNo: runCode('CSR-TYPE-NO'), unit: runCode('CSR-KM'),
  aInherit: runCode('CSR-A-THEO-LOAI'), aOwn: runCode('CSR-A-RIENG'), bOwn: runCode('CSR-B-RIENG'), cInherit: runCode('CSR-C-THEO-LOAI'), noSetting: runCode('CSR-KHONG-TL'), legacy: runCode('CSR-CU'),
}
const ids: Record<string, string> = {}
const seeded: { assets: string[]; types: string[]; settings: string[]; units: string[] } = { assets: [], types: [], settings: [], units: [] }

async function seedAsset(page: Page, name: string, typeId: string, extra: Record<string, unknown> = {}): Promise<string> {
  const d = await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/assets`, {
    baseAssetTypeId: typeId, assetName: name, quantity: 1, originalPrice: 1000000, usefulLifeMonths: 36, purchaseDate: '2026-01-01',
    managingDepartmentId: ids.dept, responsiblePersonId: ids.emp, locationId: ids.loc, ...extra,
  }), `tạo tài sản ${name}`)
  seeded.assets.push(d.id)
  return d.id
}

async function detail(page: Page, id: string): Promise<Detail> {
  return must<Detail>(call(page, 'GET', `${API}/api/taisan/v1/assets/${id}`), 'đọc tài sản')
}

/** "Cập nhật công suất" qua dòng Theo dõi công suất */
async function recordCapacity(page: Page, assetId: string, capacity: number, date: string): Promise<void> {
  const d = await detail(page, assetId)
  await must(call(page, 'PUT', `${TRACK}/capacity/${d.capacity!.planId}`, { currentCapacity: capacity, recordedDate: date }), 'cập nhật công suất')
}

async function openEdit(page: Page, name: string): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, name)
  await rowAction(page, row, 'act_row_sua')
  await expect(page.getByTestId('btn_luu')).toBeVisible({ timeout: 15_000 })
}

const section = (page: Page) => page.locator('#sec-cong-suat')

test.describe.configure({ mode: 'serial' })

test.describe('Form tài sản: mục Công suất - thiết lập công suất riêng', () => {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })

    ids.dept = (await must<{ id: string }>(call(page, 'POST', `${API}/api/base/v1/departments`, { code: names.dept, name: names.dept, status: 1 }), 'tạo phòng ban')).id
    await must(call(page, 'PUT', `${API}/api/base/v1/departments/asset-management-units`, { departmentIds: [ids.dept] }), 'đặt đơn vị quản lý')
    ids.emp = (await must<{ id: string }>(call(page, 'POST', `${API}/api/base/v1/employees`, { code: names.emp, fullName: names.emp, departmentId: ids.dept, status: 1 }), 'tạo nhân viên')).id
    ids.loc = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/locations`, { locationCode: names.loc, locationName: names.loc, locationType: 3 }), 'tạo vị trí')).id

    // Loại theo Mã CÓ thiết lập công suất (mốc 01/01/2026, định kỳ Tháng) và loại theo Mã KHÔNG có thiết lập
    ids.typeCs = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/asset-types`, { typeName: names.typeCs, managementMethod: 1 }), 'tạo loại có thiết lập')).id
    ids.typeNo = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/asset-types`, { typeName: names.typeNo, managementMethod: 1 }), 'tạo loại không thiết lập')).id
    seeded.types.push(ids.typeCs, ids.typeNo)
    ids.unit = (await must<{ id: string }>(call(page, 'POST', `${TRACK}/capacity-units`, { name: names.unit }), 'tạo đơn vị đo')).id
    seeded.units.push(ids.unit)
    const setting = await must<{ id: string }>(call(page, 'POST', `${TRACK}/capacity-settings`, {
      assetTypeId: ids.typeCs, capacityUnitId: ids.unit, updateStartBasis: 'CUSTOM_DATE', customStartDate: '2026-01-01',
      isPeriodicUpdate: true, updateCycle: 'MONTHLY',
    }), 'tạo thiết lập công suất')
    seeded.settings.push(setting.id)

    const own = { hasOwnCapacitySetting: true, capacitySetting: { updateStartBasis: 'CUSTOM_DATE', customStartDate: '2026-11-01', isPeriodicUpdate: true, updateCycle: 'MONTHLY' } }
    await seedAsset(page, names.aInherit, ids.typeCs)
    await seedAsset(page, names.aOwn, ids.typeCs, own)
    ids.bOwn = await seedAsset(page, names.bOwn, ids.typeCs, own)
    ids.cInherit = await seedAsset(page, names.cInherit, ids.typeCs)
    await seedAsset(page, names.noSetting, ids.typeNo)
    await recordCapacity(page, ids.bOwn, 28, '2026-11-02')
    await recordCapacity(page, ids.cInherit, 10, '2026-10-23')
    await page.close()
  })

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    for (const id of seeded.assets) await call(page, 'DELETE', `${API}/api/taisan/v1/assets/${id}`)
    for (const id of seeded.settings) await call(page, 'DELETE', `${TRACK}/capacity-settings/${id}`)
    for (const id of seeded.units) await call(page, 'DELETE', `${TRACK}/capacity-units/${id}`)
    for (const id of seeded.types) await call(page, 'DELETE', `${API}/api/taisan/v1/asset-types/${id}`)
    await page.close()
  })

  test('CSR-01 (A, chưa cập nhật, chưa tích riêng): checkbox sửa được, các ô khóa + tự điền theo Loại; tích thì mở ô', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await openEdit(page, names.aInherit)
    const sec = section(page)
    await expect(sec).toBeVisible()
    await expect(sec.getByText('Cập nhật công suất từ ngày')).toBeVisible()
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeEnabled()
    await expect(sec.getByTestId('chk_cong_suat_rieng')).not.toBeChecked()
    // Ô ngày khóa hiển thị dạng ô chỉ đọc (nền xám), không có ô nhập
    await expect(sec.getByTestId('dp_cong_suat_tu_ngay')).toHaveCount(0)
    await expect(sec.getByTestId('txt_cong_suat_tu_ngay')).toContainText(/01.01.2026/)
    await expect(sec.getByTestId('chk_nhac_lich_cong_suat')).toBeDisabled()
    await expect(sec.getByTestId('chk_nhac_lich_cong_suat')).toBeChecked()
    await expect(sec.getByTestId('sel_dinh_ky_cap_nhat')).toBeDisabled()
    await expect(sec.getByTestId('sel_dinh_ky_cap_nhat')).toContainText('Tháng')
    await expect(sec.getByTestId('inp_cong_suat_luy_ke')).toHaveCount(0)
    await expect(sec.getByTestId('txt_cong_suat_luy_ke')).toHaveCount(0)

    await sec.getByTestId('chk_cong_suat_rieng').check()
    await expect(sec.getByTestId('dp_cong_suat_tu_ngay')).toBeEnabled()
    await expect(sec.getByTestId('chk_nhac_lich_cong_suat')).toBeEnabled()
    await expect(sec.getByTestId('sel_dinh_ky_cap_nhat')).toBeEnabled()

    // Bỏ tích lại: ô khóa + tự điền theo Loại
    await sec.getByTestId('chk_cong_suat_rieng').uncheck()
    await expect(sec.getByTestId('dp_cong_suat_tu_ngay')).toHaveCount(0)
    await expect(sec.getByTestId('txt_cong_suat_tu_ngay')).toContainText(/01.01.2026/)
    expect(errors).toEqual([])
  })

  test('CSR-02 (A): tích riêng + đổi ngày + tắt nhắc lịch rồi Lưu -> BE lưu quy tắc riêng; mở lại còn nguyên', async ({ page }) => {
    await openEdit(page, names.aInherit)
    const sec = section(page)
    await sec.getByTestId('chk_cong_suat_rieng').check()
    const date = sec.getByTestId('dp_cong_suat_tu_ngay')
    await date.fill('05-12-2026')
    await date.blur()
    await sec.getByTestId('chk_nhac_lich_cong_suat').uncheck()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('btn_luu')).toBeHidden({ timeout: 25_000 })

    const id = seeded.assets[0]
    const cap = (await detail(page, id)).capacity!
    expect(cap.hasOwnSetting).toBeTruthy()
    expect(cap.customStartDate?.slice(0, 10)).toBe('2026-12-05')
    expect(cap.isPeriodicUpdate).toBeFalsy()
  })

  test('CSR-03 (B, đã cập nhật + đã riêng): khóa checkbox/ngày/Loại, hiện Công suất lũy kế + Xem lịch sử, chỉ sửa nhắc lịch', async ({ page }) => {
    await openEdit(page, names.bOwn)
    const sec = section(page)
    await expect(sec.getByText('Ngày cập nhật gần nhất')).toBeVisible()
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeDisabled()
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeChecked()
    await expect(sec.getByTestId('txt_cong_suat_tu_ngay')).toContainText(/02.11.2026/)
    await expect(sec.getByTestId('txt_cong_suat_luy_ke')).toContainText('28')
    await expect(sec.getByTestId('btn_xem_lich_su_cong_suat')).toBeVisible()
    await expect(sec.getByTestId('chk_nhac_lich_cong_suat')).toBeEnabled()
    await expect(sec.getByTestId('sel_dinh_ky_cap_nhat')).toBeEnabled()
    // Đã cập nhật công suất: không đổi được Loại tài sản (ô Loại chỉ đọc, không còn combobox)
    await expect(page.getByTestId('cmb_baseAssetTypeId')).toHaveCount(0)

    await sec.getByTestId('btn_xem_lich_su_cong_suat').click()
    const history = page.getByTestId('dlg_lich_su_cong_suat')
    await expect(history).toBeVisible({ timeout: 15_000 })
    await history.getByTestId('btn_dong_dialog').click()
    await expect(history).toBeHidden({ timeout: 10_000 })

    await sec.getByTestId('chk_nhac_lich_cong_suat').uncheck()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('btn_luu')).toBeHidden({ timeout: 25_000 })
    const cap = (await detail(page, ids.bOwn)).capacity!
    expect(cap.isPeriodicUpdate).toBeFalsy()
    expect(cap.hasOwnSetting).toBeTruthy()
    expect(cap.customStartDate?.slice(0, 10)).toBe('2026-11-01')
  })

  test('CSR-04 (C, đã cập nhật + chưa riêng): khóa hết, hiện Công suất lũy kế', async ({ page }) => {
    await openEdit(page, names.cInherit)
    const sec = section(page)
    await expect(sec.getByText('Ngày cập nhật gần nhất')).toBeVisible()
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeDisabled()
    await expect(sec.getByTestId('chk_cong_suat_rieng')).not.toBeChecked()
    await expect(sec.getByTestId('chk_nhac_lich_cong_suat')).toBeDisabled()
    await expect(sec.getByTestId('sel_dinh_ky_cap_nhat')).toBeDisabled()
    await expect(sec.getByTestId('txt_cong_suat_luy_ke')).toContainText('10')
    await expect(page.getByTestId('cmb_baseAssetTypeId')).toHaveCount(0)
  })

  test('CSR-05 (Xem): mọi ô chỉ đọc; Loại chưa có thiết lập công suất thì ẩn mục', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, names.bOwn)
    await row.click()
    const sec = section(page)
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeVisible({ timeout: 20_000 })
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeDisabled()
    await expect(sec.getByTestId('txt_dinh_ky_cap_nhat')).toBeVisible()
    await page.getByTestId('btn_dong').click()
    await expect(sec).toBeHidden({ timeout: 10_000 })

    const row2 = await searchAsset(page, names.noSetting)
    await row2.click()
    await expect(section(page)).toBeHidden({ timeout: 20_000 })
    await expect(page.getByTestId('nav_cong-suat')).toHaveCount(0)
  })

  test('CSR-06 (validate): tích riêng mà xóa ngày -> báo lỗi, không gọi lưu', async ({ page }) => {
    await openEdit(page, names.aOwn)
    const sec = section(page)
    await sec.getByTestId('dp_cong_suat_tu_ngay').fill('')
    await sec.getByTestId('dp_cong_suat_tu_ngay').blur()
    await expect(sec.getByText('Vui lòng chọn ngày bắt đầu cập nhật công suất')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('btn_luu')).toBeVisible()
    await expect(sec.getByText('Vui lòng chọn ngày bắt đầu cập nhật công suất')).toBeVisible()
  })

  test('CSR-07 (Thêm mới): chọn Loại có thiết lập công suất -> hiện mục + nav; Loại không có -> ẩn', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_assetName')).toBeVisible()
    await expect(page.getByTestId('nav_cong-suat')).toHaveCount(0)

    const pick = async (name: string) => {
      await page.getByTestId('cmb_baseAssetTypeId').click()
      await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
      await page.getByTestId('cmb_baseAssetTypeId').locator('input').first().fill(name).catch(() => undefined)
      const rows = page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }).last().locator('tbody tr')
      await rows.filter({ hasText: name }).first().click({ timeout: 15_000 })
    }
    await pick(names.typeCs)
    await expect(page.getByTestId('nav_cong-suat')).toBeVisible({ timeout: 15_000 })
    const sec = section(page)
    await expect(sec.getByTestId('chk_cong_suat_rieng')).toBeEnabled()
    await expect(sec.getByTestId('txt_cong_suat_tu_ngay')).toContainText(/01.01.2026/)

    await pick(names.typeNo)
    await expect(page.getByTestId('nav_cong-suat')).toHaveCount(0, { timeout: 15_000 })
    await page.getByTestId('btn_huy').click()
  })

  test('CSR-08 (dữ liệu cũ): tài sản có assetTypeId khác baseAssetTypeId vẫn hiện mục Công suất theo capacity của BE (xem + sửa)', async ({ page }) => {
    // Cần mongosh tới Mongo của BE cô lập (E2E_MONGO_PORT, mặc định bỏ qua) để dựng dữ liệu cũ: Loại lưu lệch giữa 2 field
    test.skip(!process.env.E2E_MONGO_PORT, 'Không có E2E_MONGO_PORT để dựng dữ liệu tài sản cũ')
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    const id = await seedAsset(page, names.legacy, ids.typeCs)
    const db = process.env.E2E_MONGO_DB ?? 'Sasuco_Taisan_E2E_CongSuat'
    const update = `db.taisan_assets.updateOne({_id: ObjectId('${id}')}, {$set: {assetTypeId: ObjectId('${ids.typeCs}'), baseAssetTypeId: ObjectId('${ids.typeNo}')}})`
    execSync(`mongosh --quiet --port ${process.env.E2E_MONGO_PORT} ${db} --eval "${update}"`)
    const cap = (await detail(page, id)).capacity
    expect(cap, 'BE tra thiết lập theo assetTypeId nên vẫn trả capacity').not.toBeNull()

    await openEdit(page, names.legacy)
    await expect(section(page)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('nav_cong-suat')).toBeVisible()
    await expect(section(page).getByTestId('chk_cong_suat_rieng')).toBeEnabled()
    await section(page).getByTestId('chk_cong_suat_rieng').check()
    await expect(section(page).getByTestId('dp_cong_suat_tu_ngay')).toBeEnabled()
  })
})
