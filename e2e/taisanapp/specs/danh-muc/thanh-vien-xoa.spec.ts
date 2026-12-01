import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { RUN_ID } from '../../helpers/taisan'

/**
 * E2E: Xóa nhân viên ở màn Thành viên (skill nghiep-vu-dong-bo-data-hẹ-thong, mục 11).
 *
 * Dữ liệu tự tạo qua API (mã E2E-TVX-<RUN_ID>-...) và tự dọn ở afterAll - KHÔNG đụng dữ liệu có sẵn
 * của môi trường dùng chung. Tham chiếu dùng để chặn xóa: nhân viên làm "người quản lý" của 1 vị trí
 * (collection taisan_locations, nơi do EmployeeReferenceChecker quét).
 * API gốc đọc từ E2E_API_BASE (mặc định BE dev 5888) - phải là BE đã có EmployeeReferenceChecker.
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5888'
const ROUTE = '/#/tai-san/danh-muc/thanh-vien'
const PREFIX = `E2E-TVX-${RUN_ID}`

let token = ''
const createdEmployees: string[] = []
const createdLocations: string[] = []
/** URL đầy đủ của các bản ghi tham chiếu khác (kho, phòng ban) để dọn ở afterAll */
const createdOthers: string[] = []

const headers = () => ({ Authorization: `Bearer ${token}` })

interface Created {
  id: string
  code: string
  name: string
}

async function createEmployee(request: APIRequestContext, tag: string): Promise<Created> {
  const code = `${PREFIX}-${tag}`
  const name = `Nhân viên ${code}`
  const res = await request.post(`${API}/api/base/v1/employees`, {
    headers: headers(),
    data: { code, fullName: name, gender: 0, status: 1 },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  createdEmployees.push(body.data.id)
  return { id: body.data.id as string, code, name }
}

async function createLocationManagedBy(request: APIRequestContext, managerId: string, tag: string): Promise<string> {
  const res = await request.post(`${API}/api/taisan/v1/locations`, {
    headers: headers(),
    data: { locationName: `Vị trí ${PREFIX}-${tag}`, locationType: 0, manageAsset: true, managerId },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  createdLocations.push(body.data.id)
  return body.data.id as string
}

async function employeeExists(request: APIRequestContext, id: string): Promise<boolean> {
  const res = await request.get(`${API}/api/base/v1/employees/${id}`, { headers: headers() })
  const body = await res.json()
  return body.success === true && !!body.data
}

async function openAndSearch(page: Page, keyword: string): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_thanh_vien')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await expect(page.getByTestId('row_thanh_vien').filter({ hasText: keyword }).first()).toBeVisible({ timeout: 30_000 })
}

const rowOf = (page: Page, code: string) => page.getByTestId('row_thanh_vien').filter({ hasText: code })

/** Toast lỗi BE từ chối xóa (ngắn gọn, đã rút gọn bởi shortenInUseMessage) - lọc theo nội dung */
const rejectToast = (page: Page, text: string) => page.locator('[data-title]').filter({ hasText: text })

async function confirmDelete(page: Page): Promise<void> {
  const dlg = page.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: 'Xóa', exact: true }).click()
}

test.describe.configure({ mode: 'serial' })

test.describe('Thành viên - Xóa nhân viên', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ROUTE)
    token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    expect(token).not.toBe('')
  })

  test.afterAll(async ({ playwright }) => {
    const request = await playwright.request.newContext()
    try {
      // Vị trí trước (đang tham chiếu nhân viên), rồi nhân viên - lỗi dọn dẹp không làm hỏng kết quả test
      for (const id of createdLocations) await request.delete(`${API}/api/taisan/v1/locations/${id}`, { headers: headers() })
      for (const url of createdOthers) await request.delete(url, { headers: headers() })
      for (const id of createdEmployees) await request.delete(`${API}/api/base/v1/employees/${id}`, { headers: headers() })
    } finally {
      await request.dispose()
    }
  })

  test('TV-XOA-1: xóa 1 nhân viên tự tạo, không tham chiếu -> xóa thành công, dòng biến mất', async ({ page, request }) => {
    const emp = await createEmployee(request, 'A1')
    await openAndSearch(page, emp.code)

    await rowOf(page, emp.code).hover()
    await page.getByTestId(`btn_xoa_${emp.id}`).click()
    await confirmDelete(page)

    await expect(page.locator('[data-title]').filter({ hasText: 'Xóa thành viên thành công' })).toBeVisible({ timeout: 15_000 })
    await expect(rowOf(page, emp.code)).toHaveCount(0, { timeout: 15_000 })
    expect(await employeeExists(request, emp.id)).toBe(false)
  })

  test('TV-XOA-2: nhân viên là người quản lý vị trí -> bị chặn kèm lý do; gỡ tham chiếu rồi xóa được', async ({ page, request }) => {
    const emp = await createEmployee(request, 'B1')
    const locId = await createLocationManagedBy(request, emp.id, 'B1')
    await openAndSearch(page, emp.code)

    await rowOf(page, emp.code).hover()
    await page.getByTestId(`btn_xoa_${emp.id}`).click()
    await confirmDelete(page)

    const err = rejectToast(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 15_000 })
    await expect(err).toContainText('đang được sử dụng ở')
    await expect(err).toContainText('vị trí')
    await expect(rowOf(page, emp.code)).toHaveCount(1)
    expect(await employeeExists(request, emp.id)).toBe(true)

    // Gỡ tham chiếu (xóa vị trí) -> xóa lại được
    const del = await request.delete(`${API}/api/taisan/v1/locations/${locId}`, { headers: headers() })
    expect((await del.json()).success).toBe(true)
    await page.getByTestId('btn_lam_moi').click()
    await rowOf(page, emp.code).hover()
    await page.getByTestId(`btn_xoa_${emp.id}`).click()
    await confirmDelete(page)
    await expect(rowOf(page, emp.code)).toHaveCount(0, { timeout: 15_000 })
    expect(await employeeExists(request, emp.id)).toBe(false)
  })

  for (const ref of [
    { tag: 'E1', label: 'kho (người quản lý)', url: 'api/base/v1/warehouses', body: (m: string, n: string) => ({ name: n, warehouseType: 1, managerId: m, status: 1 }) },
    { tag: 'E2', label: 'phòng ban (người quản lý)', url: 'api/base/v1/departments', body: (m: string, n: string) => ({ code: `${PREFIX}-PB`, name: n, managerId: m, status: 1 }) },
  ]) {
    test(`TV-XOA-2${ref.tag}: nhân viên là ${ref.label} -> bị chặn kèm lý do`, async ({ page, request }) => {
      const emp = await createEmployee(request, ref.tag)
      const res = await request.post(`${API}/${ref.url}`, { headers: headers(), data: ref.body(emp.id, `${ref.label} ${PREFIX}-${ref.tag}`) })
      const body = await res.json()
      expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
      createdOthers.push(`${API}/${ref.url}/${body.data.id}`)

      await openAndSearch(page, emp.code)
      await rowOf(page, emp.code).hover()
      await page.getByTestId(`btn_xoa_${emp.id}`).click()
      await confirmDelete(page)

      const err = rejectToast(page, 'Không thể xóa')
      await expect(err).toBeVisible({ timeout: 15_000 })
      await expect(err).toContainText('đang được sử dụng ở')
      await expect(err).toContainText(ref.label.replace(/\s*\(.*\)/, ''))
      expect(await employeeExists(request, emp.id)).toBe(true)
    })
  }

  test('TV-XOA-2F: nhân viên là thành viên lịch kiểm kê chưa kết thúc (đường dẫn lồng members.employeeId) -> bị chặn', async ({ page, request }) => {
    const emp = await createEmployee(request, 'F1')
    const deps = await (await request.get(`${API}/api/base/v1/departments/all`, { headers: headers() })).json()
    const list = (Array.isArray(deps.data) ? deps.data : (deps.data?.items ?? [])) as Array<{ id: string; code?: string }>
    // Chỉ làm "đơn vị kiểm kê" tham chiếu, không sửa phòng ban này (DB dev có sẵn nhiều phòng ban mã E2E-... của phiên khác)
    const unitId = list[0]?.id
    expect(unitId, `departments/all: success=${deps.success} n=${list.length} msg=${String(deps.message).slice(0, 120)}`).toBeTruthy()
    const res = await request.post(`${API}/api/taisan/v1/inventory-schedules`, {
      headers: headers(),
      data: {
        unitId,
        auditToDate: new Date().toISOString(),
        inventoryType: 0,
        assetSource: 0,
        purpose: `Kiểm kê ${PREFIX}-F1`,
        notifyAuditors: false,
        members: [{ employeeId: emp.id, role: 0 }],
      },
    })
    const body = await res.json()
    expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
    createdOthers.push(`${API}/api/taisan/v1/inventory-schedules/${body.data.id}`)

    await openAndSearch(page, emp.code)
    await rowOf(page, emp.code).hover()
    await page.getByTestId(`btn_xoa_${emp.id}`).click()
    await confirmDelete(page)

    const err = rejectToast(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 15_000 })
    await expect(err).toContainText('đang được sử dụng ở')
    await expect(err).toContainText('lịch kiểm kê chưa kết thúc')
    expect(await employeeExists(request, emp.id)).toBe(true)
  })

  test('TV-XOA-3: xóa hàng loạt - dòng sạch xóa được, dòng bị tham chiếu báo riêng và còn lại', async ({ page, request }) => {
    const a = await createEmployee(request, 'C1')
    const b = await createEmployee(request, 'C2')
    const blocked = await createEmployee(request, 'C3')
    await createLocationManagedBy(request, blocked.id, 'C3')
    await openAndSearch(page, `${PREFIX}-C`)
    await expect(page.getByTestId('row_thanh_vien')).toHaveCount(3, { timeout: 15_000 })

    await page.getByTestId('chk_all').check()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)

    const err = rejectToast(page, '1/3 thành viên không xóa được')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(blocked.name)
    const text = await err.first().innerText()
    console.log(`Toast xóa hàng loạt: ${text}`)
    expect(text.length).toBeLessThan(200)
    await expect(err).toContainText('vị trí')

    expect(await employeeExists(request, a.id)).toBe(false)
    expect(await employeeExists(request, b.id)).toBe(false)
    expect(await employeeExists(request, blocked.id)).toBe(true)
  })

  test('TV-XOA-4: dòng "Được đồng bộ" - UI không có Xóa/Sửa, chọn dòng thì ẩn Xóa hàng loạt; BE chặn 409', async ({ page, request }) => {
    // Tìm 1 nhân viên Synced (syncStatus = 1) có sẵn trong môi trường
    let synced: { id: string; code: string; fullName: string } | undefined
    let total = 0
    for (let p = 1; p <= 50 && !synced; p++) {
      const res = await request.get(`${API}/api/base/v1/employees?Page=${p}&PageSize=100`, { headers: headers() })
      const data = (await res.json()).data
      const items = (data?.items ?? []) as Array<{ id: string; code: string; fullName: string; syncStatus?: number }>
      total = data?.total ?? total
      synced = items.find(i => i.syncStatus === 1)
      if (items.length < 100) break
    }
    console.log(`Tổng nhân viên: ${total}; có dòng Synced: ${!!synced}`)
    test.skip(!synced, 'Môi trường không có nhân viên "Được đồng bộ" để kiểm')
    const s = synced!

    // BE: xóa dòng Synced bị từ chối
    const res = await request.delete(`${API}/api/base/v1/employees/${s.id}`, { headers: headers() })
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(res.status()).toBe(409)
    expect(JSON.stringify(body)).toContain('SYNCED_READONLY')
    expect(await employeeExists(request, s.id)).toBe(true)

    // UI
    await openAndSearch(page, s.code)
    await rowOf(page, s.code).first().hover()
    await expect(page.getByTestId(`btn_xem_${s.id}`)).toHaveCount(1)
    await expect(page.getByTestId(`btn_xoa_${s.id}`)).toHaveCount(0)
    await expect(page.getByTestId(`btn_sua_${s.id}`)).toHaveCount(0)

    await rowOf(page, s.code).first().getByTestId('chk_row').check()
    await expect(page.getByTestId('btn_bo_chon')).toBeVisible()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
  })

  test('TV-XOA-4b (GIẢ LẬP response danh sách): dòng bị đánh dấu Synced - không có Xóa/Sửa; chọn cùng dòng thường thì ẩn Xóa hàng loạt', async ({ page, request }) => {
    const normal = await createEmployee(request, 'D1')
    const fake = await createEmployee(request, 'D2')

    // Chỉ lật syncStatus ở response danh sách (không đổi dữ liệu thật) để kiểm logic hiển thị của FE
    await page.route(/\/api\/base\/v1\/employees\?/, async route => {
      const res = await route.fetch()
      const json = await res.json()
      for (const i of json.data?.items ?? []) if (i.code === fake.code) i.syncStatus = 1
      await route.fulfill({ response: res, json })
    })
    await openAndSearch(page, `${PREFIX}-D`)
    await expect(page.getByTestId('row_thanh_vien')).toHaveCount(2, { timeout: 15_000 })

    await rowOf(page, fake.code).hover()
    await expect(page.getByTestId(`btn_xem_${fake.id}`)).toHaveCount(1)
    await expect(page.getByTestId(`btn_xoa_${fake.id}`)).toHaveCount(0)
    await expect(page.getByTestId(`btn_sua_${fake.id}`)).toHaveCount(0)
    await expect(page.getByTestId(`btn_xoa_${normal.id}`)).toHaveCount(1) // dòng thường vẫn có Xóa

    // Chỉ chọn dòng thường -> có Xóa hàng loạt; thêm dòng Synced -> ẩn
    await rowOf(page, normal.code).getByTestId('chk_row').check()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(1)
    await rowOf(page, fake.code).getByTestId('chk_row').check()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    await rowOf(page, fake.code).getByTestId('chk_row').uncheck()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(1)
  })

  test('TV-XOA-5: dữ liệu E2E đã được dọn', async ({ request }) => {
    // Chạy sau cùng (serial): các nhân viên còn lại (blocked) sẽ do afterAll dọn; ở đây chỉ chắc BE không còn trả bản ghi đã xóa mềm
    const res = await request.get(`${API}/api/base/v1/employees?Term=${PREFIX}-A1&Page=1&PageSize=20`, { headers: headers() })
    const items = ((await res.json()).data?.items ?? []) as unknown[]
    expect(items).toHaveLength(0)
  })
})
