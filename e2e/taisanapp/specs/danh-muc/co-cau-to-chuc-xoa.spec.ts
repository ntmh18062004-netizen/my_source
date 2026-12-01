import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { RUN_ID } from '../../helpers/taisan'

/**
 * E2E: Xóa đơn vị ở màn Cơ cấu tổ chức (nc-xoa-co-cau-to-chuc-vi-tri-cong-viec-2026-10-22).
 *
 * Dữ liệu tự tạo qua API (mã E2E-CCX-<RUN_ID>-...) và tự dọn ở afterAll - KHÔNG đụng dữ liệu có sẵn.
 * Riêng ca "Được đồng bộ" dùng 1 đơn vị Synced có sẵn của môi trường và CHỈ ĐỌC/thử xóa (BE phải từ chối).
 * API gốc đọc từ E2E_API_BASE (mặc định BE dev 5888).
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5888'
const ROUTE = '/#/tai-san/danh-muc/co-cau-to-chuc'
const PREFIX = `E2E-CCX-${RUN_ID}`

let token = ''
/** Theo thứ tự tạo; dọn theo thứ tự ngược (con trước cha) */
const createdDepartments: string[] = []
const createdEmployees: string[] = []

const headers = () => ({ Authorization: `Bearer ${token}` })

interface Created {
  id: string
  code: string
  name: string
}

async function createDepartment(request: APIRequestContext, tag: string, parentId?: string): Promise<Created> {
  const code = `${PREFIX}-${tag}`
  const name = `Đơn vị ${code}`
  const res = await request.post(`${API}/api/base/v1/departments`, {
    headers: headers(),
    data: { code, name, status: 1, parentDepartmentId: parentId },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  createdDepartments.push(body.data.id)
  return { id: body.data.id as string, code, name }
}

async function createEmployeeIn(request: APIRequestContext, tag: string, departmentId: string): Promise<string> {
  const res = await request.post(`${API}/api/base/v1/employees`, {
    headers: headers(),
    data: { code: `${PREFIX}-NV-${tag}`, fullName: `Nhân viên ${PREFIX}-${tag}`, gender: 0, status: 1, departmentId },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  createdEmployees.push(body.data.id)
  return body.data.id as string
}

async function departmentExists(request: APIRequestContext, id: string): Promise<boolean> {
  const res = await request.get(`${API}/api/base/v1/departments/${id}`, { headers: headers() })
  const body = await res.json()
  return body.success === true && !!body.data
}

async function openAndSearch(page: Page, keyword: string, expectedRows = 1): Promise<void> {
  await page.goto(ROUTE)
  // `beforeEach` đã mở đúng URL này: goto cùng hash KHÔNG nạp lại trang, còn `/all` của lần mở trước có thể chạy giữa lúc test tạo cha và con
  // (cây có cha, thiếu con - E2E 30/10 CCX-3). Nạp lại để `/all` luôn chạy SAU khi dữ liệu đã tạo xong.
  await page.reload()
  await expect(page.getByTestId('page_co_cau_to_chuc')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await expect(page.getByTestId('row_co_cau_to_chuc').filter({ hasText: keyword }).first()).toBeVisible({ timeout: 30_000 })
  if (expectedRows > 1) await expect(page.getByTestId('row_co_cau_to_chuc')).toHaveCount(expectedRows, { timeout: 15_000 })
}

/** Dòng theo ID đơn vị (qua link mã): theo chữ thì dòng con khớp cả mã cha vì cột "Thuộc" chứa tên cha */
const rowOf = (page: Page, d: { id: string }) =>
  page.getByTestId('row_co_cau_to_chuc').filter({ has: page.getByTestId(`link_ma_${d.id}`) })

/** Toast lỗi BE từ chối xóa (ngắn gọn, đã rút gọn bởi shortenInUseMessage) - lọc theo nội dung */
const rejectToast = (page: Page, text: string) => page.locator('[data-title]').filter({ hasText: text })

async function confirmDelete(page: Page): Promise<void> {
  const dlg = page.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: 'Xóa', exact: true }).click()
}

async function deleteRow(page: Page, d: Created): Promise<void> {
  await rowOf(page, d).hover()
  await page.getByTestId(`btn_xoa_${d.id}`).click()
  await confirmDelete(page)
}

test.describe.configure({ mode: 'serial' })

test.describe('Cơ cấu tổ chức - Xóa đơn vị', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ROUTE)
    token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    expect(token).not.toBe('')
  })

  test.afterAll(async ({ playwright }) => {
    const request = await playwright.request.newContext()
    try {
      // Nhân viên trước (đang tham chiếu đơn vị), rồi đơn vị theo thứ tự ngược (con trước cha)
      for (const id of createdEmployees) await request.delete(`${API}/api/base/v1/employees/${id}`, { headers: headers() })
      for (const id of [...createdDepartments].reverse()) await request.delete(`${API}/api/base/v1/departments/${id}`, { headers: headers() })
    } finally {
      await request.dispose()
    }
  })

  test('CCX-1: xóa 1 đơn vị tự tạo, không tham chiếu -> thành công, dòng biến mất', async ({ page, request }) => {
    const d = await createDepartment(request, 'A1')
    await openAndSearch(page, d.code)

    await deleteRow(page, d)

    await expect(page.locator('[data-title]').filter({ hasText: 'Xóa đơn vị thành công' })).toBeVisible({ timeout: 15_000 })
    await expect(rowOf(page, d)).toHaveCount(0, { timeout: 15_000 })
    expect(await departmentExists(request, d.id)).toBe(false)
  })

  test('CCX-2: đơn vị đang có nhân viên -> bị chặn kèm lý do; gỡ nhân viên rồi xóa được', async ({ page, request }) => {
    const d = await createDepartment(request, 'B1')
    const empId = await createEmployeeIn(request, 'B1', d.id)
    await openAndSearch(page, d.code)

    await deleteRow(page, d)

    const err = rejectToast(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 15_000 })
    await expect(err).toContainText('đang được sử dụng ở')
    await expect(err).toContainText('nhân viên')
    await expect(rowOf(page, d)).toHaveCount(1)
    expect(await departmentExists(request, d.id)).toBe(true)

    // Gỡ tham chiếu (xóa nhân viên) -> xóa lại được
    const del = await request.delete(`${API}/api/base/v1/employees/${empId}`, { headers: headers() })
    expect((await del.json()).success).toBe(true)
    await page.getByTestId('btn_lam_moi').click()
    await deleteRow(page, d)
    await expect(rowOf(page, d)).toHaveCount(0, { timeout: 15_000 })
    expect(await departmentExists(request, d.id)).toBe(false)
  })

  test('CCX-3: xóa đơn vị cha còn đơn vị con -> bị chặn do "phòng ban con"', async ({ page, request }) => {
    const parent = await createDepartment(request, 'C1')
    const child = await createDepartment(request, 'C1-CON', parent.id)
    await openAndSearch(page, parent.code, 2)

    await deleteRow(page, parent)

    const err = rejectToast(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 15_000 })
    await expect(err).toContainText('đang được sử dụng ở')
    await expect(err).toContainText('phòng ban con')
    // Toast phải NGẮN: không liệt kê số lượng / mã phiếu như message gốc của BE
    const text = await err.first().innerText()
    console.log(`Toast từ chối xóa: ${text}`)
    expect(text.length).toBeLessThan(160)
    expect(text).not.toMatch(/\d+ phòng ban con|\(E2E-/)
    expect(await departmentExists(request, parent.id)).toBe(true)
    expect(await departmentExists(request, child.id)).toBe(true)
  })

  test('CCX-4: chọn cả cha lẫn con, xóa hàng loạt -> con xóa trước, cả hai thành công', async ({ page, request }) => {
    const parent = await createDepartment(request, 'D1')
    const child = await createDepartment(request, 'D1-CON', parent.id)
    await openAndSearch(page, `${PREFIX}-D1`, 2)

    // Chọn cha trước rồi mới chọn con: nếu xóa theo thứ tự chọn thì cha sẽ bị chặn
    await rowOf(page, parent).first().getByTestId('chk_row').check()
    await rowOf(page, child).first().getByTestId('chk_row').check()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)

    await expect(page.locator('[data-title]').filter({ hasText: 'Xóa 2 đơn vị thành công' })).toBeVisible({ timeout: 20_000 })
    expect(await departmentExists(request, child.id)).toBe(false)
    expect(await departmentExists(request, parent.id)).toBe(false)
  })

  test('CCX-5: xóa hàng loạt - đơn vị sạch xóa được, đơn vị có nhân viên báo riêng và còn lại', async ({ page, request }) => {
    const clean = await createDepartment(request, 'E1')
    const blocked = await createDepartment(request, 'E2')
    await createEmployeeIn(request, 'E2', blocked.id)
    await openAndSearch(page, `${PREFIX}-E`, 2)

    await page.getByTestId('chk_all').check()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)

    const err = rejectToast(page, '1/2 đơn vị không xóa được')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(blocked.name)
    await expect(err).toContainText('nhân viên')

    expect(await departmentExists(request, clean.id)).toBe(false)
    expect(await departmentExists(request, blocked.id)).toBe(true)
  })

  test('CCX-6: đơn vị "Được đồng bộ" THẬT - UI không có Xóa/Sửa, chọn thì ẩn Xóa hàng loạt; BE chặn 409', async ({ page, request }) => {
    const all = await (await request.get(`${API}/api/base/v1/departments/all`, { headers: headers() })).json()
    const list = (Array.isArray(all.data) ? all.data : (all.data?.items ?? [])) as Array<{ id: string; code: string; name: string; syncStatus?: number }>
    const synced = list.find(d => d.syncStatus === 1)
    test.skip(!synced, 'Môi trường không có đơn vị "Được đồng bộ" để kiểm')
    const s = synced!

    // BE: xóa dòng Synced bị từ chối, bản ghi còn nguyên
    const res = await request.delete(`${API}/api/base/v1/departments/${s.id}`, { headers: headers() })
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(res.status()).toBe(409)
    expect(JSON.stringify(body)).toContain('SYNCED_READONLY')
    expect(await departmentExists(request, s.id)).toBe(true)

    // UI
    await openAndSearch(page, s.code)
    await rowOf(page, s).first().hover()
    await expect(page.getByTestId(`btn_xem_${s.id}`)).toHaveCount(1)
    await expect(page.getByTestId(`btn_xoa_${s.id}`)).toHaveCount(0)
    await expect(page.getByTestId(`btn_sua_${s.id}`)).toHaveCount(0)
    await rowOf(page, s).first().getByTestId('chk_row').check()
    await expect(page.getByTestId('btn_bo_chon')).toBeVisible()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
  })
})
