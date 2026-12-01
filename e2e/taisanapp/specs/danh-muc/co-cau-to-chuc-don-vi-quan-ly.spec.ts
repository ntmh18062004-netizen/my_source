import { gotoDanhSachTaiSan } from '../../helpers/taisan'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

/**
 * E2E: dialog "Khai báo đơn vị quản lý tài sản" (Cơ cấu tổ chức) có cột checkbox + các ô "Đơn vị quản lý"
 * (ví dụ dialog Vị trí) chỉ liệt kê đơn vị đã khai báo.
 *
 * Dữ liệu dùng chung môi trường Development: beforeAll ghi nhớ tập đơn vị quản lý hiện có rồi đặt về rỗng để
 * test xác định; afterAll KHÔNG ĐƯỢC quên khôi phục đúng tập cũ.
 * API gốc đọc từ E2E_API_BASE (mặc định BE thử 5899) - phải là BE đã có tham số lọc `isAssetManagementUnit`.
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5899'
const CO_CAU_ROUTE = '/#/tai-san/danh-muc/co-cau-to-chuc'
const VI_TRI_ROUTE = '/#/tai-san/danh-muc/vi-tri-tai-san'

let originalIds: string[] = []
let token = ''

interface Dept {
  id: string
  code?: string
  name: string
  isAssetManagementUnit?: boolean
}

const authHeaders = () => ({ Authorization: `Bearer ${token}` })

async function getAll(request: APIRequestContext, onlyUnits = false): Promise<Dept[]> {
  const res = await request.get(`${API}/api/base/v1/departments/all${onlyUnits ? '?isAssetManagementUnit=true' : ''}`, {
    headers: authHeaders(),
  })
  const body = await res.json()
  expect(body.success, JSON.stringify(body).slice(0, 200)).toBe(true)
  return body.data as Dept[]
}

async function setUnits(request: APIRequestContext, ids: string[]): Promise<void> {
  const res = await request.put(`${API}/api/base/v1/departments/asset-management-units`, {
    headers: authHeaders(),
    data: { departmentIds: ids },
  })
  expect((await res.json()).success).toBe(true)
}

async function openDialog(page: Page): Promise<void> {
  await page.goto(CO_CAU_ROUTE)
  await page.getByTestId('btn_phan_cap_quan_ly').click()
  await expect(page.getByTestId('dlg_quan_ly_tai_san')).toBeVisible()
  await expect(page.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 30_000 })
}

/** Mở dialog Thêm vị trí (chờ trang tải xong - nút Thêm là split-button) */
async function openViTriCreate(page: Page): Promise<void> {
  await page.goto(VI_TRI_ROUTE)
  await expect(page.getByTestId('page_vi_tri_tai_san')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Tổng số:/)).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('cmb_don_vi_quan_ly')).toBeVisible({ timeout: 15_000 })
}

test.describe.configure({ mode: 'serial' })

test.describe('Khai báo đơn vị quản lý tài sản', () => {
  test.beforeEach(async ({ page, request }) => {
    await page.goto('/#/tai-san/danh-muc/co-cau-to-chuc')
    token = (await page.evaluate(() => localStorage.getItem('vtn_access_token'))) ?? ''
    expect(token).not.toBe('')
    if (originalIds.length === 0 && !test.info().annotations.some(a => a.type === 'saved')) {
      // Dữ liệu E2E (mã E2E-...) không bao giờ là trạng thái gốc - phòng khi lần chạy trước bị lỗi giữa chừng
      originalIds = (await getAll(request, true)).filter(d => !d.code?.startsWith('E2E-')).map(d => d.id)
      test.info().annotations.push({ type: 'saved', description: String(originalIds.length) })
    }
  })

  test.afterAll(async ({ playwright }) => {
    const request = await playwright.request.newContext()
    try {
      await setUnits(request, originalIds) // khôi phục tập đơn vị quản lý ban đầu
    } finally {
      await request.dispose()
    }
  })

  test('cột checkbox: tick ô, click dòng, chọn tất cả kết quả đang lọc', async ({ page, request }) => {
    await setUnits(request, [])
    await openDialog(page)
    const dlg = page.getByTestId('dlg_quan_ly_tai_san')
    const header = dlg.getByTestId('chk_chon_tat_ca_don_vi')
    const rows = dlg.getByTestId('row_picker_item')
    const rowCheckbox = (i: number) => rows.nth(i).getByRole('checkbox')

    await expect(header).toBeVisible()
    await expect(rows.first().getByRole('checkbox')).toBeVisible()
    await expect(header).toHaveAttribute('aria-checked', 'false')

    // Tick ô checkbox 1 lần = đúng 1 lần toggle (không bị cộng thêm toggle của dòng)
    await rowCheckbox(0).click()
    await expect(rowCheckbox(0)).toHaveAttribute('aria-checked', 'true')
    await expect(header).toHaveAttribute('aria-checked', 'mixed')
    await rowCheckbox(0).click()
    await expect(rowCheckbox(0)).toHaveAttribute('aria-checked', 'false')

    // Click ô tên (không phải checkbox) vẫn toggle cả dòng
    await rows.nth(1).locator('td').nth(1).click()
    await expect(rowCheckbox(1)).toHaveAttribute('aria-checked', 'true')
    await rows.nth(1).locator('td').nth(1).click()
    await expect(rowCheckbox(1)).toHaveAttribute('aria-checked', 'false')

    // Chọn tất cả: tác động toàn bộ kết quả đang lọc (kể cả trang khác), bỏ chọn trả về rỗng
    await header.click()
    await expect(header).toHaveAttribute('aria-checked', 'true')
    const count = await rows.count()
    for (let i = 0; i < count; i++) await expect(rowCheckbox(i)).toHaveAttribute('aria-checked', 'true')
    await header.click()
    await expect(header).toHaveAttribute('aria-checked', 'false')
    for (let i = 0; i < count; i++) await expect(rowCheckbox(i)).toHaveAttribute('aria-checked', 'false')
  })

  test('lưu 2 đơn vị -> ô "Đơn vị quản lý" (Vị trí) chỉ hiện 2 đơn vị; dialog Khai báo vẫn tải đủ', async ({ page, request }) => {
    await setUnits(request, [])
    const allDepts = await getAll(request)
    // Dialog Khai báo phải tải TOÀN BỘ phòng ban (không gửi cờ lọc)
    const loadedAll = page.waitForResponse(r => r.url().includes('/departments/all'))
    await openDialog(page)
    expect((await loadedAll).url()).not.toContain('isAssetManagementUnit')

    const dlg = page.getByTestId('dlg_quan_ly_tai_san')
    const rows = dlg.getByTestId('row_picker_item')
    const names = [
      (await rows.nth(0).locator('td').nth(1).innerText()).trim(),
      (await rows.nth(1).locator('td').nth(1).innerText()).trim(),
    ]
    await rows.nth(0).getByRole('checkbox').click()
    await rows.nth(1).getByRole('checkbox').click()
    await dlg.getByTestId('btn_dat_lam_don_vi_quan_ly').click()
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Đặt đơn vị quản lý tài sản thành công' })).toBeVisible({ timeout: 20_000 })

    const units = await getAll(request, true)
    expect(units).toHaveLength(2)
    expect(units.every(u => u.isAssetManagementUnit)).toBe(true)
    expect((await getAll(request)).length).toBe(allDepts.length) // /all không lọc vẫn đủ

    // Dialog Vị trí: ô "Đơn vị quản lý" chỉ nạp đơn vị quản lý
    await openViTriCreate(page)
    const loaded = page.waitForResponse(r => /\/departments\?/.test(r.url()) && r.url().includes('isAssetManagementUnit=true'))
    await page.getByTestId('cmb_don_vi_quan_ly').click()
    const body = await (await loaded).json()
    expect(body.data.total).toBe(2)
    const shown = (body.data.items as Dept[]).map(i => i.name).sort()
    expect(shown).toEqual(units.map(u => u.name).sort())
    expect(names.length).toBe(2)
  })

  test('chưa khai báo đơn vị nào -> ô "Đơn vị quản lý" rỗng', async ({ page, request }) => {
    await setUnits(request, [])
    await openViTriCreate(page)
    const loaded = page.waitForResponse(r => /\/departments\?/.test(r.url()) && r.url().includes('isAssetManagementUnit=true'))
    await page.getByTestId('cmb_don_vi_quan_ly').click()
    const body = await (await loaded).json()
    expect(body.data.total).toBe(0)
  })
  test('form Thêm tài sản: ô "Đơn vị quản lý" chỉ nạp đơn vị quản lý', async ({ page, request }) => {
    const all = await getAll(request)
    await setUnits(request, [all[0].id])
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_them_moi').click()
    const loaded = page.waitForResponse(r => /\/departments\?/.test(r.url()) && r.url().includes('isAssetManagementUnit=true'))
    await page.getByTestId('cmb_managingDepartmentId').click()
    const body = await (await loaded).json()
    expect(body.data.total).toBe(1)
    expect((body.data.items as Dept[])[0].id).toBe(all[0].id)
  })
})
