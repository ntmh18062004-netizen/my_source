import { test, expect } from '@playwright/test'

/**
 * TaiSanApp > Việc cần làm > tab "Đề nghị sửa chữa" (nc 2026-10-16).
 * Route: /#/tai-san/van-hanh/viec-can-lam. Dựa vào 5 dòng MOCK (cờ VCL_DE_NGHI_SUA_CHUA_USE_MOCK):
 * QT-2026-0001..0004 Chờ xử lý, QT-2026-0005 Đã xử lý. Không tạo/sửa dữ liệu thật.
 * Case: VCL-SC-01 cột + chân bảng, 02 hover 2 icon, 03 Drawer, 04 bulk 3 mục, 05 Select tình trạng.
 */
async function gotoTabSuaChua(page: import('@playwright/test').Page) {
  await page.goto('/#/tai-san/van-hanh/viec-can-lam')
  await page.getByTestId('tab_de_nghi_sua_chua').click()
  await expect(page.getByTestId('content_de-nghi-sua-chua')).toBeVisible({
    timeout: 30_000,
  })
}

test.describe('Việc cần làm - Đề nghị sửa chữa', () => {
  test('VCL-SC-01: 10 cột theo ảnh + chân bảng "Tổng số bản ghi"', async ({
    page,
  }) => {
    await gotoTabSuaChua(page)
    const header = page.getByTestId('content_de-nghi-sua-chua').locator('thead')
    for (const label of [
      'ID Quy trình',
      'Người tạo',
      'Ngày tạo QT',
      'Tóm tắt nội dung đề xuất',
      'Tên tài sản',
      'Mã tài sản',
      'Trạng thái',
      'SL sửa chữa',
      'Lý do sửa chữa',
      'Tình trạng xử lý',
    ]) {
      await expect(header).toContainText(label)
    }
    await expect(page.getByTestId('lbl_tong_so_ban_ghi')).toContainText(
      'Tổng số bản ghi'
    )
  })

  test('VCL-SC-02: hover dòng chờ xử lý hiện Từ chối + Xác nhận', async ({
    page,
  }) => {
    await gotoTabSuaChua(page)
    const row = page
      .getByTestId('row_viec_can_lam')
      .filter({ hasText: 'QT-2026-0001' })
    await expect(row).toBeVisible({ timeout: 30_000 })
    await row.hover()
    await expect(row.getByTestId('btn_row_tu_choi')).toBeVisible()
    await expect(row.getByTestId('btn_row_xac_nhan')).toBeVisible()
    // Dòng demo: Xác nhận không gọi API, chỉ báo "Dữ liệu mẫu"
    await row.getByTestId('btn_row_xac_nhan').click()
    await expect(page.getByText(/Dữ liệu mẫu/)).toBeVisible()
  })

  test('VCL-SC-03: click dòng mở Drawer rộng có bảng tài sản', async ({
    page,
  }) => {
    await gotoTabSuaChua(page)
    await page
      .getByTestId('row_viec_can_lam')
      .filter({ hasText: 'QT-2026-0004' })
      .click({ position: { x: 200, y: 10 } })
    const drawer = page.getByTestId('drawer_de_nghi_sua_chua')
    await expect(drawer).toBeVisible({ timeout: 20_000 })
    expect((await drawer.boundingBox())?.width ?? 0).toBeGreaterThan(890)
    await expect(drawer.getByTestId('row_drawer_tai_san')).toHaveCount(3)
    await expect(drawer.getByTestId('btn_drawer_xac_nhan')).toBeVisible()
    await expect(drawer.getByTestId('btn_drawer_tu_choi')).toBeVisible()
    await drawer.getByTestId('btn_drawer_dong').click()
    await expect(drawer).toBeHidden()
  })

  test('VCL-SC-04: tick checkbox chỉ hiện Đã chọn / Bỏ chọn / Chọn tất cả', async ({
    page,
  }) => {
    await gotoTabSuaChua(page)
    await page
      .getByTestId('row_viec_can_lam')
      .first()
      .getByTestId('chk_row')
      .check()
    const bar = page.getByTestId('btn_bo_chon')
    await expect(bar).toBeVisible()
    await expect(page.getByText(/Đã chọn 1/)).toBeVisible()
    await expect(page.getByTestId('btn_chon_tat_ca')).toBeVisible()
    // Không có bulk action nghiệp vụ nào
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    // Thanh bulk chỉ có đúng 2 nút: Bỏ chọn + Chọn tất cả (icon hover trong dòng nằm ngoài thanh này)
    const bulkBar = page
      .getByTestId('content_de-nghi-sua-chua')
      .locator('div[class*="min-h-[58px]"]')
    await expect(bulkBar.getByRole('button')).toHaveCount(2)
    await bar.click()
    await expect(page.getByTestId('btn_bo_chon')).toHaveCount(0)
  })

  test('VCL-SC-06: mở tab + Drawer không có lỗi runtime (pageerror)', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await gotoTabSuaChua(page)
    await page
      .getByTestId('row_viec_can_lam')
      .filter({ hasText: 'QT-2026-0001' })
      .click({ position: { x: 200, y: 10 } })
    await expect(page.getByTestId('drawer_de_nghi_sua_chua')).toBeVisible({
      timeout: 20_000,
    })
    expect(errors, errors.join(' | ')).toHaveLength(0)
  })

  test('VCL-SC-05: Select tình trạng mặc định Chờ xử lý, đổi sang Đã xử lý', async ({
    page,
  }) => {
    await gotoTabSuaChua(page)
    const sel = page.getByTestId('sel_tinh_trang_xu_ly')
    await expect(sel).toContainText('Chờ xử lý')
    await sel.click()
    await expect(
      page.getByRole('option', { name: 'Tất cả tình trạng' })
    ).toBeVisible()
    await page.getByRole('option', { name: 'Đã xử lý' }).click()
    await expect(
      page.getByTestId('row_viec_can_lam').filter({ hasText: 'QT-2026-0005' })
    ).toBeVisible({ timeout: 30_000 })
  })
})
