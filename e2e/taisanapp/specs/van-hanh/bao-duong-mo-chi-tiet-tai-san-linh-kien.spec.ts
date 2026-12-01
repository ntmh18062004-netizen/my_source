import { test, expect, type Page } from '@playwright/test'
import { runCode } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản + Bảo dưỡng linh kiện: bấm Mã tài sản / Mã linh kiện ở các tab phải mở form chi tiết
 * VÀ gọi API theo id thật (GET /assets/{id}, GET /components/{id}) để hiện đúng dữ liệu (không dùng dữ liệu mock).
 * Case: MCT-01..05. Dữ liệu E2E-… tự tạo qua API và tự dọn.
 * API base: E2E_TAISAN_API (mặc định http://localhost:5888 = BE dev của user; chạy BE bản mới thì đặt cổng khác).
 */
const API = process.env.E2E_TAISAN_API ?? 'http://localhost:5888'
const TRACK = `${API}/api/taisan/v1/maintenance-tracking`
const BAOTRI = '/#/tai-san/van-hanh/bao-tri'
const LK = '/#/tai-san/van-hanh/bao-duong-linh-kien'

type Api<T> = { ok: boolean; body: { success: boolean; data: T; message?: string; errorDetails?: unknown } }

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

const n = {
  dept: runCode('MCT-PB'), emp: runCode('MCT-NV'), loc: runCode('MCT-VT'), type: runCode('MCT-LOAI'), unit: runCode('MCT-KM'),
  asset: runCode('MCT-TS'), lkType: runCode('MCT-LKTYPE'), lk: runCode('MCT-LK'),
}
const ids: Record<string, string> = {}

/** Chờ 1 GET thành công tới đường dẫn chi tiết theo id (bằng chứng form đã gọi API thật) */
const waitDetailGet = (page: Page, pathPart: string) =>
  page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(pathPart) && r.ok(), { timeout: 20_000 })

async function gotoTab(page: Page, route: string, tab: string, keyword: string): Promise<void> {
  await page.goto(route)
  await page.getByTestId(`tab_${tab}`).click()
  await page.getByTestId('i_tim_kiem').fill(keyword)
}

test.describe.configure({ mode: 'serial' })

test.describe('Bảo dưỡng tài sản / linh kiện: bấm mã mở chi tiết theo id thật', () => {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto(BAOTRI)
    await expect(page.getByText('Bảo dưỡng tài sản').first()).toBeVisible({ timeout: 30_000 })

    ids.dept = (await must<{ id: string }>(call(page, 'POST', `${API}/api/base/v1/departments`, { code: n.dept, name: n.dept, status: 1 }), 'phòng ban')).id
    await must(call(page, 'PUT', `${API}/api/base/v1/departments/asset-management-units`, { departmentIds: [ids.dept] }), 'đơn vị quản lý')
    ids.emp = (await must<{ id: string }>(call(page, 'POST', `${API}/api/base/v1/employees`, { code: n.emp, fullName: n.emp, departmentId: ids.dept, status: 1 }), 'nhân viên')).id
    ids.loc = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/locations`, { locationCode: n.loc, locationName: n.loc, locationType: 3 }), 'vị trí')).id

    // Tài sản theo Mã, Loại có thiết lập công suất => có dòng ở tab "Theo dõi công suất"
    ids.type = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/asset-types`, { typeName: n.type, managementMethod: 1 }), 'loại tài sản')).id
    ids.unit = (await must<{ id: string }>(call(page, 'POST', `${TRACK}/capacity-units`, { name: n.unit }), 'đơn vị đo')).id
    ids.setting = (await must<{ id: string }>(call(page, 'POST', `${TRACK}/capacity-settings`, {
      assetTypeId: ids.type, capacityUnitId: ids.unit, updateStartBasis: 'CUSTOM_DATE', customStartDate: '2026-01-01', isPeriodicUpdate: true, updateCycle: 'MONTHLY',
    }), 'thiết lập công suất')).id
    ids.asset = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/assets`, {
      baseAssetTypeId: ids.type, assetName: n.asset, quantity: 1, originalPrice: 1000000, usefulLifeMonths: 36, purchaseDate: '2026-01-01',
      managingDepartmentId: ids.dept, responsiblePersonId: ids.emp, locationId: ids.loc,
    }), 'tài sản')).id

    // "Nhắc nhở trước" 30 ngày của người dùng (tab Cần bảo dưỡng lọc theo số ngày này)
    await must(call(page, 'PUT', `${TRACK}/reminder-settings`, { daysBeforeDue: 30, notifyInApp: true, notifyEmail: false }), 'nhắc hạn')

    // Kế hoạch bảo dưỡng theo lịch của tài sản, chu kỳ 1 ngày => đến hạn ngay, hiện ở tab "Cần bảo dưỡng"
    ids.plan = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/maintenances`, {
      planName: n.asset + '-KH', planType: 0, assetIds: [ids.asset], frequencyDays: 1, setupDate: '2026-01-01', notes: 'E2E',
    }), 'kế hoạch bảo dưỡng')).id

    // Linh kiện có quy định bảo dưỡng Ngày tự chọn đã qua => hiện ở tab "Cần bảo dưỡng"
    ids.lkType = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/component-types`, { name: n.lkType }), 'loại linh kiện')).id
    ids.lk = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/components`, {
      managementUnitId: ids.dept, componentTypeId: ids.lkType, code: n.lk, name: n.lk, purchaseDate: '2026-01-01', status: 0,
      currencyCode: 'VND', amount: 100000, exchangeRate: 1, amountVnd: 100000,
      maintenanceRules: [{ content: 'Vệ sinh E2E', isRecurring: false, startBasis: 'CUSTOM_DATE', startDate: '2026-01-05' }],
    }), 'linh kiện')).id
    await page.close()
  })

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto(BAOTRI)
    await expect(page.getByText('Bảo dưỡng tài sản').first()).toBeVisible({ timeout: 30_000 })
    if (ids.plan) await call(page, 'DELETE', `${API}/api/taisan/v1/maintenances/${ids.plan}`)
    if (ids.asset) await call(page, 'DELETE', `${API}/api/taisan/v1/assets/${ids.asset}`)
    if (ids.lk) await call(page, 'DELETE', `${API}/api/taisan/v1/components/${ids.lk}`)
    if (ids.setting) await call(page, 'DELETE', `${TRACK}/capacity-settings/${ids.setting}`)
    if (ids.unit) await call(page, 'DELETE', `${TRACK}/capacity-units/${ids.unit}`)
    if (ids.type) await call(page, 'DELETE', `${API}/api/taisan/v1/asset-types/${ids.type}`)
    if (ids.lkType) await call(page, 'DELETE', `${API}/api/taisan/v1/component-types/${ids.lkType}`)
    await page.close()
  })

  test('MCT-01: Bảo dưỡng tài sản > Theo dõi công suất: bấm Mã tài sản -> GET /assets/{id} và form hiện dữ liệu thật', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await gotoTab(page, BAOTRI, 'theo-doi-cong-suat', n.asset)
    const link = page.locator('tr').filter({ hasText: n.asset }).getByTestId('lnk_asset_code')
    await expect(link).toHaveCount(1, { timeout: 30_000 })

    const get = waitDetailGet(page, `/api/taisan/v1/assets/${ids.asset}`)
    await link.click()
    await get
    // Dữ liệu thật: mục "Công suất" chỉ hiện khi form đã nạp Loại có thiết lập công suất từ BE
    await expect(page.locator('#sec-cong-suat')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(n.asset).first()).toBeVisible()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('MCT-02: Bảo dưỡng tài sản > Cần bảo dưỡng: bấm Mã tài sản -> GET /assets/{id}', async ({ page }) => {
    await gotoTab(page, BAOTRI, 'can-bao-duong', n.asset)
    const link = page.locator('tr').filter({ hasText: n.asset }).getByTestId('lnk_asset_code')
    await expect(link).toHaveCount(1, { timeout: 30_000 })
    const get = waitDetailGet(page, `/api/taisan/v1/assets/${ids.asset}`)
    await link.click()
    await get
    await expect(page.locator('#sec-cong-suat')).toBeVisible({ timeout: 20_000 })
  })

  test('MCT-03: Bảo dưỡng tài sản > Đang bảo dưỡng: bấm Mã tài sản -> GET /assets/{id}', async ({ page }) => {
    // Bắt đầu bảo dưỡng kế hoạch của tài sản qua API => dòng chuyển sang tab Đang bảo dưỡng
    await page.goto(BAOTRI)
    const start = await call<unknown>(page, 'POST', `${TRACK}/due/bulk-start`, { ids: [ids.plan] })
    expect(start.body.success, JSON.stringify(start.body)).toBeTruthy()
    await gotoTab(page, BAOTRI, 'dang-bao-duong', n.asset)
    const link = page.locator('tr').filter({ hasText: n.asset }).getByTestId('lnk_asset_code')
    await expect(link).toHaveCount(1, { timeout: 30_000 })
    const get = waitDetailGet(page, `/api/taisan/v1/assets/${ids.asset}`)
    await link.click()
    await get
    await expect(page.locator('#sec-cong-suat')).toBeVisible({ timeout: 20_000 })
  })

  test('MCT-04: Bảo dưỡng linh kiện > Cần bảo dưỡng: bấm Mã linh kiện -> GET /components/{id} và modal hiện dữ liệu', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await gotoTab(page, LK, 'can-bao-duong', n.lk)
    const link = page.locator('tr').filter({ hasText: n.lk }).getByTestId('lnk_ma_linh_kien')
    await expect(link, 'dòng linh kiện phải có link Mã linh kiện').toHaveCount(1, { timeout: 30_000 })
    const get = waitDetailGet(page, `/api/taisan/v1/components/${ids.lk}`)
    await link.click()
    await get
    await expect(page.getByText(n.lk).first()).toBeVisible()
    expect(errors).toEqual([])
  })
})
