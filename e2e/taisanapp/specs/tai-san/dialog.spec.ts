import { test, expect } from '@playwright/test'
import {
  createAsset, deleteAllByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickAssetType, pickCombo, rowAction, runCode, searchAsset,
  submitAndGetOutcome, submitCreate,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > dialog Thêm/Sửa/Xem/Nhân bản (tầng 2). Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: TSD-01..05, 16, 18, 19, 21, 22, 23, 24. Loại tài sản chọn theo Cách quản lý bằng pickAssetType (xem helper).
 * Dữ liệu E2E-<runId>-*, dọn qua UI (deleteAllByName) ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

test.describe('Dialog tài sản', () => {
  test('TSD-01: thêm theo MÃ hợp lệ → hiện trên lưới, Chưa sử dụng', async ({ page }) => {
    const name = nm('TSD01')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Chưa sử dụng')
    await expect(row.getByTestId('lnk_asset_code')).toHaveText(/\d+/)
  })

  test('TSD-02/05: theo SỐ LƯỢNG: Thành tiền = SL × Đơn giá, lưu đúng SL 5', async ({ page }) => {
    const name = nm('TSD02')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name, { method: 'quantity' })
    await page.getByTestId('inp_quantity').fill('3')
    await page.getByTestId('inp_originalPrice').fill('1500000')
    await expect(page.getByTestId('inp_quantityTotalValue')).toHaveValue(/4\.500\.000|4,500,000|4500000/)
    await page.getByTestId('inp_quantity').fill('5')
    await expect(page.getByTestId('inp_quantityTotalValue')).toHaveValue(/7\.500\.000|7,500,000|7500000/)
    await submitCreate(page)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('5')
    await expect(row).toContainText('Chưa sử dụng')
  })

  test('TSD-03: form theo MÃ: SL khóa =1, có radio TSCĐ/CCDC, Đi thuê, Mã/Serial', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'code')
    await expect(page.getByTestId('inp_quantity')).toBeDisabled()
    await expect(page.getByTestId('inp_quantity')).toHaveValue('1')
    for (const qa of ['r_taiSanCoDinh', 'r_congCuDungCu', 'chk_isLeased', 'inp_assetCode', 'inp_serialNumber']) {
      await expect(page.getByTestId(qa), qa).toBeVisible()
    }
    await expect(page.getByTestId('inp_quantityTotalValue')).toBeHidden()
  })

  test('TSD-04: form theo SỐ LƯỢNG: SL nhập được; ẩn Đi thuê/TSCĐ-CCDC; có Thành tiền', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'quantity')
    await expect(page.getByTestId('inp_quantity')).toBeEnabled()
    await expect(page.getByTestId('inp_quantityTotalValue')).toBeVisible()
    for (const qa of ['chk_isLeased', 'r_taiSanCoDinh', 'r_congCuDungCu']) {
      await expect(page.getByTestId(qa), qa).toBeHidden()
    }
  })

  test('TSD-16: lưu rồi mở lại (Xem): mọi field đã nhập còn nguyên', async ({ page }) => {
    const name = nm('TSD16')
    const serial = runCode('SN-16')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('inp_serialNumber').fill(serial)
    await page.getByTestId('ta_specification').fill('E2E-QC-16')
    await page.getByTestId('inp_contractNumber').fill('HD-E2E-16')
    await page.getByTestId('ta_ghiChu').fill('E2E ghi chú 16')
    await submitCreate(page)

    const row = await searchAsset(page, name)
    await row.getByTestId('lnk_asset_code').click()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
    const expected: Array<[string, string]> = [
      ['inp_assetName', name], ['inp_serialNumber', serial], ['ta_specification', 'E2E-QC-16'],
      ['inp_contractNumber', 'HD-E2E-16'], ['ta_ghiChu', 'E2E ghi chú 16'],
    ]
    // Chế độ Xem: giá trị nằm trong ô chỉ-đọc (input/textarea) hoặc chữ → gom cả hai rồi so từng field
    const shown = await page.evaluate(() => [
      document.body.innerText,
      ...Array.from(document.querySelectorAll('input,textarea')).map(e => (e as HTMLInputElement).value),
    ].join('\n'))
    for (const [qa, v] of expected) expect(shown, qa).toContain(v)
  })

  test('TSD-19/21: Hủy giữa chừng không tạo rác; mở lại form trống', async ({ page }) => {
    const name = runCode('TSD19-HUY')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await page.getByTestId('inp_assetName').fill(name)
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_assetName')).toBeHidden()
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
    await openAddDialog(page)
    await expect(page.getByTestId('inp_assetName')).toHaveValue('')
  })

  test('TSD-22/24: Sửa trường được phép lưu đúng; Xem là chỉ đọc', async ({ page }) => {
    const name = nm('TSD22')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    await rowAction(page, row, 'act_row_sua')
    await page.getByTestId('ta_ghiChu').fill('E2E sửa 22')
    await page.getByTestId('ta_specification').fill('E2E-QC-22')
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('inp_assetName')).toBeHidden({ timeout: 25_000 })

    const row2 = await searchAsset(page, name)
    await row2.getByTestId('lnk_asset_code').click()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('E2E sửa 22', { exact: true }).first()).toBeAttached()
    await expect(page.getByText('E2E-QC-22', { exact: true }).first()).toBeAttached()
    // Xem là chỉ đọc: không có ô nhập tên và không có nút Lưu
    await expect(page.getByTestId('inp_assetName')).toHaveCount(0)
    await expect(page.getByTestId('btn_luu')).toHaveCount(0)
  })

  test('TSD-23: Sửa Vị trí tài sản CHƯA phát sinh nghiệp vụ → lưu được (ADR-TS017); phía ĐÃ phát sinh bị khóa do NAVF-04 phủ', async ({ page }) => {
    const name = nm('TSD23')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    await rowAction(page, row, 'act_row_sua')
    await pickCombo(page, 'cmb_locationId', undefined, 1)
    await page.getByTestId('btn_luu').click()
    // Chưa có nghiệp vụ nào → BE cho đổi Vị trí: không có lỗi "Không được sửa trực tiếp", dialog Sửa đóng
    await expect(page.getByText(/Không được sửa trực tiếp/)).toHaveCount(0)
    await expect(page.getByTestId('btn_luu')).toBeHidden({ timeout: 20_000 })
  })

  test('TSD-18: Nhân bản: mã MỚI (khác mã gốc), lưu thêm 1 tài sản', async ({ page }) => {
    const name = nm('TSD18')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    const codeGoc = (await row.getByTestId('lnk_asset_code').textContent())?.trim() ?? ''
    await rowAction(page, row, 'act_row_nhan_ban')
    // Form nhân bản mở với mã cũ rồi thay bằng mã gợi ý mới: chờ mã khác mã gốc
    await expect(page.getByTestId('inp_assetCode')).not.toHaveValue(codeGoc, { timeout: 15_000 })
    await expect(page.getByTestId('inp_assetCode')).not.toHaveValue('')
    await expect(page.getByTestId('inp_assetName')).toHaveValue(name)
    expect(await submitAndGetOutcome(page)).toBe(true)
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(2, { timeout: 20_000 })
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})
