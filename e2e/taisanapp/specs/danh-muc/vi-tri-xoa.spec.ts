import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { RUN_ID } from '../../helpers/taisan'

/**
 * E2E: Xóa vị trí tài sản (màn Vị trí) - lý do BE từ chối hiện bằng TOAST ngắn gọn, không dùng hộp thoại dài
 * (22/10/2026, skill nghiep-vu-dong-bo-data-hẹ-thong). Dữ liệu tự tạo qua API (E2E-VTRX-<RUN_ID>-...) và tự dọn.
 * API gốc đọc từ E2E_API_BASE (mặc định BE dev 5888).
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5888'
const ROUTE = '/#/tai-san/danh-muc/vi-tri-tai-san'
const PREFIX = `E2E-VTRX-${RUN_ID}`

let token = ''
/** Theo thứ tự tạo; dọn theo thứ tự ngược (con trước cha) */
const created: string[] = []

const headers = () => ({ Authorization: `Bearer ${token}` })

interface Created {
  id: string
  name: string
}

async function createLocation(request: APIRequestContext, tag: string, parentId?: string): Promise<Created> {
  const name = `Vị trí ${PREFIX}-${tag}`
  const res = await request.post(`${API}/api/taisan/v1/locations`, {
    headers: headers(),
    data: { locationName: name, locationType: parentId ? 1 : 0, manageAsset: true, parentId },
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 300)).toBe(true)
  created.push(body.data.id)
  return { id: body.data.id as string, name }
}

async function locationExists(request: APIRequestContext, id: string): Promise<boolean> {
  const res = await request.get(`${API}/api/taisan/v1/locations/${id}`, { headers: headers() })
  const body = await res.json()
  return body.success === true && !!body.data
}

async function openAndSearch(page: Page, keyword: string, expectedRows = 1): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_vi_tri_tai_san')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await expect(page.getByTestId('row_vi_tri').filter({ hasText: keyword }).first()).toBeVisible({ timeout: 30_000 })
  if (expectedRows > 1) await expect(page.getByTestId('row_vi_tri')).toHaveCount(expectedRows, { timeout: 15_000 })
}

/** Dòng theo ID (qua link tên): theo chữ thì dòng con khớp cả tên cha ở cột "Thuộc" */
const rowOf = (page: Page, d: { id: string }) =>
  page.getByTestId('row_vi_tri').filter({ has: page.getByTestId(`link_ten_${d.id}`) })

async function deleteRow(page: Page, d: Created): Promise<void> {
  await rowOf(page, d).hover()
  await page.getByTestId(`btn_xoa_${d.id}`).click()
  const dlg = page.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: 'Xóa', exact: true }).click()
}

test.describe.configure({ mode: 'serial' })

test.describe('Vị trí - Xóa (toast ngắn gọn)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ROUTE)
    token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    expect(token).not.toBe('')
  })

  test.afterAll(async ({ playwright }) => {
    const request = await playwright.request.newContext()
    try {
      for (const id of [...created].reverse()) await request.delete(`${API}/api/taisan/v1/locations/${id}`, { headers: headers() })
    } finally {
      await request.dispose()
    }
  })

  test('VTRX-1: xóa 1 vị trí sạch -> toast thành công, dòng biến mất', async ({ page, request }) => {
    const v = await createLocation(request, 'A1')
    await openAndSearch(page, v.name)

    await deleteRow(page, v)

    await expect(page.locator('[data-title]').filter({ hasText: 'Xóa vị trí thành công' })).toBeVisible({ timeout: 15_000 })
    await expect(rowOf(page, v)).toHaveCount(0, { timeout: 15_000 })
    expect(await locationExists(request, v.id)).toBe(false)
  })

  test('VTRX-2: xóa vị trí cha còn vị trí con -> TOAST từ chối, KHÔNG còn hộp thoại "Không thể xóa"', async ({ page, request }) => {
    const parent = await createLocation(request, 'B1')
    const child = await createLocation(request, 'B1-CON', parent.id)
    await openAndSearch(page, `${PREFIX}-B1`, 2)

    await deleteRow(page, parent)

    const toast = page.locator('[data-title]').filter({ hasText: 'Không thể xóa' })
    await expect(toast).toBeVisible({ timeout: 15_000 })
    const text = await toast.first().innerText()
    console.log(`Toast từ chối xóa vị trí: ${text}`)
    expect(text.length).toBeLessThan(200)
    // Hộp thoại xác nhận đã đóng và không có hộp thoại lỗi thay thế
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    expect(await locationExists(request, parent.id)).toBe(true)
    expect(await locationExists(request, child.id)).toBe(true)
  })
})
