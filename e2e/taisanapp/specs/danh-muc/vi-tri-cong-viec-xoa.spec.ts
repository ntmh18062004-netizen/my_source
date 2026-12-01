import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { RUN_ID } from '../../helpers/taisan'

/**
 * E2E: Xóa vị trí công việc (chức vụ) ở màn Vị trí công việc (nc-xoa-co-cau-to-chuc-vi-tri-cong-viec-2026-10-22).
 *
 * Dữ liệu tự tạo qua API (mã E2E-VTX-<RUN_ID>-...) và tự dọn ở afterAll - KHÔNG đụng dữ liệu có sẵn.
 * Dòng "Được đồng bộ": nếu môi trường có chức vụ Synced thật thì kiểm BE 409 thật; phần UI luôn kiểm bằng
 * GIẢ LẬP response danh sách (đồng bộ chức vụ có thể không trả bản ghi nào).
 * API gốc đọc từ E2E_API_BASE (mặc định BE dev 5888).
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5888'
const ROUTE = '/#/tai-san/danh-muc/vi-tri-cong-viec'
const PREFIX = `E2E-VTX-${RUN_ID}`

let token = ''
const createdPositions: string[] = []
const createdEmployees: string[] = []

const headers = () => ({ Authorization: `Bearer ${token}` })

interface Created {
  id: string
  code: string
  name: string
}

async function createPosition(request: APIRequestContext, tag: string): Promise<Created> {
  const code = `${PREFIX}-${tag}`
  const name = `Vị trí ${code}`
  const res = await request.post(`${API}/api/base/v1/positions`, {
    headers: headers(),
    data: { code, name, level: 1, status: 1, sortOrder: 0 },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  createdPositions.push(body.data.id)
  return { id: body.data.id as string, code, name }
}

async function createEmployeeWith(request: APIRequestContext, tag: string, positionId: string): Promise<string> {
  const res = await request.post(`${API}/api/base/v1/employees`, {
    headers: headers(),
    data: { code: `${PREFIX}-NV-${tag}`, fullName: `Nhân viên ${PREFIX}-${tag}`, gender: 0, status: 1, positionId },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  createdEmployees.push(body.data.id)
  return body.data.id as string
}

async function positionExists(request: APIRequestContext, id: string): Promise<boolean> {
  const res = await request.get(`${API}/api/base/v1/positions/${id}`, { headers: headers() })
  const body = await res.json()
  return body.success === true && !!body.data
}

async function openAndSearch(page: Page, keyword: string, expectedRows = 1): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_vi_tri_cong_viec')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await expect(page.getByTestId('row_vi_tri_cong_viec').filter({ hasText: keyword }).first()).toBeVisible({ timeout: 30_000 })
  if (expectedRows > 1) await expect(page.getByTestId('row_vi_tri_cong_viec')).toHaveCount(expectedRows, { timeout: 15_000 })
}

const rowOf = (page: Page, code: string) => page.getByTestId('row_vi_tri_cong_viec').filter({ hasText: code })

/** Toast lỗi BE từ chối xóa (ngắn gọn, đã rút gọn bởi shortenInUseMessage) - lọc theo nội dung */
const rejectToast = (page: Page, text: string) => page.locator('[data-title]').filter({ hasText: text })

async function confirmDelete(page: Page): Promise<void> {
  const dlg = page.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: 'Xóa', exact: true }).click()
}

async function deleteRow(page: Page, p: Created): Promise<void> {
  await rowOf(page, p.code).hover()
  await page.getByTestId(`btn_xoa_${p.id}`).click()
  await confirmDelete(page)
}

test.describe.configure({ mode: 'serial' })

test.describe('Vị trí công việc - Xóa', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ROUTE)
    token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    expect(token).not.toBe('')
  })

  test.afterAll(async ({ playwright }) => {
    const request = await playwright.request.newContext()
    try {
      // Nhân viên trước (đang tham chiếu chức vụ), rồi chức vụ
      for (const id of createdEmployees) await request.delete(`${API}/api/base/v1/employees/${id}`, { headers: headers() })
      for (const id of createdPositions) await request.delete(`${API}/api/base/v1/positions/${id}`, { headers: headers() })
    } finally {
      await request.dispose()
    }
  })

  test('VTX-1: xóa 1 vị trí tự tạo, không tham chiếu -> thành công, dòng biến mất', async ({ page, request }) => {
    const p = await createPosition(request, 'A1')
    await openAndSearch(page, p.code)

    await deleteRow(page, p)

    await expect(page.locator('[data-title]').filter({ hasText: 'Xóa vị trí công việc thành công' })).toBeVisible({ timeout: 15_000 })
    await expect(rowOf(page, p.code)).toHaveCount(0, { timeout: 15_000 })
    expect(await positionExists(request, p.id)).toBe(false)
  })

  test('VTX-2: vị trí đang có nhân viên -> bị chặn kèm lý do; gỡ nhân viên rồi xóa được', async ({ page, request }) => {
    const p = await createPosition(request, 'B1')
    const empId = await createEmployeeWith(request, 'B1', p.id)
    await openAndSearch(page, p.code)

    await deleteRow(page, p)

    const err = rejectToast(page, 'Không thể xóa')
    await expect(err).toBeVisible({ timeout: 15_000 })
    await expect(err).toContainText('đang được sử dụng ở')
    await expect(err).toContainText('nhân viên')
    await expect(rowOf(page, p.code)).toHaveCount(1)
    expect(await positionExists(request, p.id)).toBe(true)

    const del = await request.delete(`${API}/api/base/v1/employees/${empId}`, { headers: headers() })
    expect((await del.json()).success).toBe(true)
    await page.getByTestId('btn_lam_moi').click()
    await deleteRow(page, p)
    await expect(rowOf(page, p.code)).toHaveCount(0, { timeout: 15_000 })
    expect(await positionExists(request, p.id)).toBe(false)
  })

  test('VTX-3: xóa hàng loạt - vị trí sạch xóa được, vị trí có nhân viên báo riêng và còn lại', async ({ page, request }) => {
    const a = await createPosition(request, 'C1')
    const b = await createPosition(request, 'C2')
    const blocked = await createPosition(request, 'C3')
    await createEmployeeWith(request, 'C3', blocked.id)
    await openAndSearch(page, `${PREFIX}-C`, 3)

    await page.getByTestId('chk_all').check()
    await page.getByTestId('btn_xoa_nhieu').click()
    await confirmDelete(page)

    const err = rejectToast(page, '1/3 vị trí công việc không xóa được')
    await expect(err).toBeVisible({ timeout: 20_000 })
    await expect(err).toContainText(blocked.name)
    await expect(err).toContainText('nhân viên')

    expect(await positionExists(request, a.id)).toBe(false)
    expect(await positionExists(request, b.id)).toBe(false)
    expect(await positionExists(request, blocked.id)).toBe(true)
  })

  test('VTX-4: dòng "Được đồng bộ" - BE chặn 409 (nếu có dòng thật) và UI không có Xóa/Sửa (giả lập response)', async ({ page, request }) => {
    // BE thật: chỉ kiểm nếu môi trường có chức vụ Synced
    const all = await (await request.get(`${API}/api/base/v1/positions?Page=1&PageSize=500`, { headers: headers() })).json()
    const realSynced = ((all.data?.items ?? []) as Array<{ id: string; syncStatus?: number }>).find(i => i.syncStatus === 1)
    if (realSynced) {
      const res = await request.delete(`${API}/api/base/v1/positions/${realSynced.id}`, { headers: headers() })
      expect(res.status()).toBe(409)
      expect(JSON.stringify(await res.json())).toContain('SYNCED_READONLY')
      expect(await positionExists(request, realSynced.id)).toBe(true)
    }

    // UI: lật syncStatus của 1 dòng tự tạo ở response danh sách (không đổi dữ liệu thật)
    const normal = await createPosition(request, 'D1')
    const fake = await createPosition(request, 'D2')
    await page.route(/\/api\/base\/v1\/positions\?/, async route => {
      const res = await route.fetch()
      const json = await res.json()
      for (const i of json.data?.items ?? []) if (i.code === fake.code) i.syncStatus = 1
      await route.fulfill({ response: res, json })
    })
    await openAndSearch(page, `${PREFIX}-D`, 2)

    await rowOf(page, fake.code).hover()
    await expect(page.getByTestId(`btn_xem_${fake.id}`)).toHaveCount(1)
    await expect(page.getByTestId(`btn_xoa_${fake.id}`)).toHaveCount(0)
    await expect(page.getByTestId(`btn_sua_${fake.id}`)).toHaveCount(0)
    await expect(page.getByTestId(`btn_xoa_${normal.id}`)).toHaveCount(1)

    await rowOf(page, normal.code).getByTestId('chk_row').check()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(1)
    await rowOf(page, fake.code).getByTestId('chk_row').check()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    await rowOf(page, fake.code).getByTestId('chk_row').uncheck()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(1)
  })
})
