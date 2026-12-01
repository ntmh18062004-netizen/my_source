import { test, expect, type Route } from '@playwright/test'
import { gotoBaoTri } from '../../helpers/bao-duong'

/**
 * TaiSanApp > Bảo dưỡng > tab "Theo dõi công suất": nút "Xóa" hàng loạt trên BulkActionBar.
 * Chỉ kiểm nối dây UI (API được mock): BE đã có test tích hợp riêng
 * (MaintenanceCapacityDeleteBatchApiTests).
 */
const json = (route: Route, body: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

const rows = ['A', 'B', 'C'].map(k => ({
  id: `cap-${k}`, planName: `Kế hoạch ${k}`, assetCode: `TS-${k}`, assetName: `Tài sản ${k}`,
  assetTypeName: 'Loại IT', currentCapacity: 10, capacityUnit: 'Km', assetStatus: 'IN_USE',
}))

test.describe('Theo dõi công suất: xóa hàng loạt', () => {
  test('BDC-01: tick 2 dòng → Xóa → xác nhận gửi đúng ids, báo gộp lỗi từng dòng', async ({ page }) => {
    let posted: { ids: string[] } | null = null
    await page.route('**/maintenance-tracking/capacity?**', route =>
      route.request().method() === 'GET'
        ? json(route, { success: true, data: { items: rows, total: 3, page: 1, limit: 20, totalPages: 1 } })
        : route.fallback())
    await page.route('**/maintenance-tracking/capacity/delete-batch', route => {
      posted = route.request().postDataJSON()
      return json(route, { success: true, data: { succeeded: 1, failed: [{ id: 'cap-B', message: 'Không tìm thấy' }], started: [] } })
    })

    await gotoBaoTri(page, 'theo-doi-cong-suat')
    const rowLocs = page.getByTestId('row_theo_doi_cong_suat')
    await expect(rowLocs).toHaveCount(3, { timeout: 30_000 })

    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    await rowLocs.nth(0).getByTestId('chk_row').check()
    await rowLocs.nth(1).getByTestId('chk_row').check()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()

    await page.getByTestId('btn_xoa_nhieu').click()
    await expect(page.getByText('xóa 2 bản ghi theo dõi công suất đã chọn')).toBeVisible()
    await page.getByRole('button', { name: 'Xóa', exact: true }).last().click()

    await expect(page.getByText('Đã xóa 1 bản ghi theo dõi công suất')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('TS-B: Không tìm thấy')).toBeVisible()
    expect(posted).toEqual({ ids: ['cap-A', 'cap-B'] })
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
  })

  test('BDC-02: hủy hộp xác nhận không gọi API và giữ lựa chọn', async ({ page }) => {
    let called = false
    await page.route('**/maintenance-tracking/capacity?**', route =>
      route.request().method() === 'GET'
        ? json(route, { success: true, data: { items: rows, total: 3, page: 1, limit: 20, totalPages: 1 } })
        : route.fallback())
    await page.route('**/maintenance-tracking/capacity/delete-batch', route => { called = true; return json(route, { success: true, data: { succeeded: 0, failed: [] } }) })

    await gotoBaoTri(page, 'theo-doi-cong-suat')
    const rowLocs = page.getByTestId('row_theo_doi_cong_suat')
    await expect(rowLocs).toHaveCount(3, { timeout: 30_000 })
    await rowLocs.nth(2).getByTestId('chk_row').check()
    await page.getByTestId('btn_xoa_nhieu').click()
    await page.getByRole('button', { name: /Hủy|Đóng/ }).last().click()

    expect(called).toBe(false)
    await expect(page.getByText('Đã chọn 1', { exact: true })).toBeVisible()
  })
})
