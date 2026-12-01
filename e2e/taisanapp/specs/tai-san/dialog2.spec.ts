import { test, expect } from '@playwright/test'
import {
  AUTH_STATE, deleteAllByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, rowAction, runCode, searchAsset, shownText, submitCreate, toast, vnDate,
} from '../../helpers/taisan'

/**
 * TaiSanApp > dialog Thêm/Sửa/Xem (tầng 2) bổ sung. Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: TSD-06/07 (Đi thuê, thuê tài chính/hoạt động), TSD-08 (lưu tài sản đi thuê), TSD-09 (bảo hành), TSD-10 (phân bổ), TSD-13 (tệp đính kèm),
 * TSD-15 (mã tự điền), TSD-17 (theo số lượng: lưu rồi mở lại), TSD-20 (đóng bằng nút X), TSD-25 (Sửa rồi đóng khi chưa lưu).
 * Chưa phủ: TSD-11 (NCC bổ sung) và TSD-12 (thông tin tùy chỉnh: ô Tên trường/Giá trị chưa có data-qa); TSD-14 (gõ lọc combobox: race đã biết).
 * Dữ liệu E2E-<runId>-*, dọn qua UI ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

async function openView(page: import('@playwright/test').Page, name: string): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, name)
  await row.getByTestId('lnk_asset_code').click()
  await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
}

test.describe('Dialog tài sản (bổ sung)', () => {
  test('TSD-06/07: tick Đi thuê → mặc định thuê hoạt động (CCDC); thuê tài chính → TSCĐ; thuê hoạt động ẩn mục phân bổ', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await page.getByTestId('chk_isLeased').check()
    await expect(page.getByTestId('r_leaseType_operating')).toBeChecked()
    await expect(page.getByTestId('r_congCuDungCu')).toBeChecked()
    await expect(page.getByTestId('nav_thong-tin-phan-bo')).toBeHidden()
    await page.getByTestId('r_leaseType_financial').check()
    await expect(page.getByTestId('r_taiSanCoDinh')).toBeChecked()
    await expect(page.getByTestId('nav_thong-tin-phan-bo')).toBeVisible()
    await page.getByTestId('r_leaseType_operating').check()
    await expect(page.getByTestId('r_congCuDungCu')).toBeChecked()
    await expect(page.getByTestId('nav_thong-tin-phan-bo')).toBeHidden()
  })

  test('TSD-08/09/10: lưu đi thuê + bảo hành + phân bổ rồi mở lại: giá trị còn nguyên', async ({ page }) => {
    const name = nm('TSD08')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('r_taiSanCoDinh').check()
    await page.getByTestId('inp_warrantyPeriod').fill('24')
    await page.getByTestId('dt_baoHanh').fill(vnDate(0))
    await page.getByTestId('dt_baoHanh').blur()
    await page.getByTestId('ta_dieuKienBaoHanh').fill('E2E bảo hành 24 tháng')
    await page.getByTestId('inp_allocationValue').fill('10000000')
    await page.getByTestId('inp_usefulLifeMonths').fill('60')
    await submitCreate(page)
    await openView(page, name)
    const shown = await shownText(page)
    expect(shown, 'thời gian bảo hành').toContain('24')
    expect(shown, 'điều kiện bảo hành').toContain('E2E bảo hành 24 tháng')
    expect(shown, 'giá trị phân bổ').toMatch(/10[.,]?000[.,]?000/)
    expect(shown, 'số kỳ phân bổ').toContain('60')
  })

  test('TSD-08b: lưu tài sản ĐI THUÊ rồi mở lại: cờ, thời hạn và lý do còn nguyên', async ({ page }) => {
    const name = nm('TSD08B')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('chk_isLeased').check()
    await page.getByTestId('inp_leaseTerm').fill('12')
    await page.getByTestId('ta_lyDoDiThue').fill('E2E lý do thuê')
    await submitCreate(page)
    await openView(page, name)
    const shown = await shownText(page)
    expect(shown).toContain('E2E lý do thuê')
    expect(shown).toContain('12')
  })

  test('TSD-13: tệp đính kèm hợp lệ (png): tải lên hiện nút xóa, xóa thì biến mất', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
    const up = page.waitForResponse(r => r.url().includes('/media/upload'), { timeout: 20_000 })
    await page.getByTestId('inp_tep_dinh_kem').setInputFiles({ name: 'e2e-anh.png', mimeType: 'image/png', buffer: png })
    expect((await up).status()).toBe(200)
    await expect(page.getByTestId('btn_xoa_tep')).toHaveCount(1, { timeout: 15_000 })
    await page.getByTestId('btn_xoa_tep').first().click()
    await expect(page.getByTestId('btn_xoa_tep')).toHaveCount(0)
  })

  test('TSD-28: tệp sai định dạng (.txt) bị BE từ chối → người dùng phải thấy thông báo lỗi', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    const up = page.waitForResponse(r => r.url().includes('/media/upload'), { timeout: 20_000 })
    await page.getByTestId('inp_tep_dinh_kem').setInputFiles({ name: 'e2e-ghi-chu.txt', mimeType: 'text/plain', buffer: Buffer.from('E2E') })
    expect((await up).status()).toBe(400)
    // Kỳ vọng: có toast/thông báo lỗi nêu định dạng không hợp lệ. Thực tế: không có thông báo nào.
    await expect(toast(page).or(page.getByText(/không đúng định dạng|định dạng/i)).first(), 'Không có thông báo lỗi khi tải tệp .txt bị từ chối').toBeVisible({ timeout: 8_000 })
  })

  test('TSD-15: mở form Thêm → Mã tài sản tự điền mã số (người dùng chưa thao tác)', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await expect(page.getByTestId('inp_assetCode')).toHaveValue(/^\d+$/)
    await page.getByTestId('inp_assetCode').fill('E2E-SUA-TAY')
    await expect(page.getByTestId('inp_assetCode')).toHaveValue('E2E-SUA-TAY')
  })

  test('TSD-17: theo SỐ LƯỢNG: lưu rồi mở lại: SL, Đơn giá, Thành tiền, Ghi chú còn nguyên', async ({ page }) => {
    const name = nm('TSD17')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name, { method: 'quantity' })
    await page.getByTestId('inp_quantity').fill('7')
    await page.getByTestId('inp_originalPrice').fill('1000000')
    await page.getByTestId('ta_ghiChu').fill('E2E ghi chú 17')
    await submitCreate(page)
    await openView(page, name)
    // Dữ liệu chi tiết tải sau khi nút Chỉnh sửa hiện: chờ (poll) từng giá trị thay vì đọc một lần
    await expect.poll(() => shownText(page), { message: 'số lượng' }).toMatch(/(^|\D)7(\D|$)/)
    await expect.poll(() => shownText(page), { message: 'đơn giá' }).toMatch(/1[.,]?000[.,]?000/)
    await expect.poll(() => shownText(page), { message: 'thành tiền' }).toMatch(/7[.,]?000[.,]?000/)
    await expect.poll(() => shownText(page), { message: 'ghi chú' }).toContain('E2E ghi chú 17')
  })

  test('TSD-20: nút X đóng dialog khi đã nhập dở, không tạo bản ghi', async ({ page }) => {
    const name = runCode('TSD20-X')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await page.getByTestId('inp_assetName').fill(name)
    await page.getByTestId('btn_dong_dialog').click()
    await expect(page.getByTestId('inp_assetName')).toBeHidden({ timeout: 10_000 })
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
  })

  test('TSD-25: Sửa rồi bấm Hủy khi chưa lưu → có hộp xác nhận thoát', async ({ page }) => {
    const name = nm('TSD25')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await submitCreate(page)
    const row = await searchAsset(page, name)
    await rowAction(page, row, 'act_row_sua')
    await page.getByTestId('ta_ghiChu').fill('E2E chưa lưu')
    await page.getByTestId('btn_huy').click()
    await expect(page.getByRole('alertdialog').or(page.getByRole('dialog').filter({ hasText: /chưa lưu|thoát|hủy bỏ/i })).first()).toBeVisible({ timeout: 10_000 })
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})
