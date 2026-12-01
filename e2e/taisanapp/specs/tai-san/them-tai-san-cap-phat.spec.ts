import { test, expect } from '@playwright/test'
import {
  QTSD_ROUTE, deleteAssetByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickCombo, runCode, searchAsset,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: Thêm tài sản kèm "Đã cấp phát" (ADR-TS013 + quyết định 15/10/2026 về Số biên bản).
 * Route: /#/tai-san/tai-san/danh-sach-tai-san và /#/tai-san/tai-san/qua-trinh-su-dung. Case: NVU-05, NVU-08, NVU-09, NVU-10, QTSD-03.
 * Số biên bản: tick → BE trả số gợi ý (GET /allocations/next-code) điền vào ô, sửa tay được; trùng → toast + dialog giữ mở + không tạo tài sản.
 * Dữ liệu: tên E2E-<runId>-*, dọn qua UI cuối spec. Lưu ý: dữ liệu nền (loại LOAI-01, đơn vị, người, vị trí) là bản ghi E2E có sẵn.
 */
const A = runCode('NVU05')
const B = runCode('NVU09-TRUNG')
const C = runCode('NVU10-KHONG-TICK')
let soBienBanA = ''

test.describe.configure({ mode: 'serial' })

test.describe('Thêm tài sản kèm Đã cấp phát', () => {
  test('NVU-05/08: tick → số biên bản BE điền sẵn → tạo phiếu cấp phát, tài sản Đang sử dụng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, A)
    await page.getByTestId('chk_daCapPhatNgay').check()
    // NVU-08: ô Số biên bản tự có giá trị do BE trả về (dạng CP-xxxxx), không phải SBB tự sinh ở FE
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    soBienBanA = await page.getByTestId('inp_allocationRecordNumber').inputValue()
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')

    await page.getByTestId('btn_tao_tai_san').click()
    await expect(page.locator('[data-title]').filter({ hasText: /Đã tạo phiếu cấp phát/ })).toBeVisible({ timeout: 20_000 })

    const row = await searchAsset(page, A)
    await expect(row).toContainText('Đang sử dụng')
  })

  test('QTSD-03: Quá trình sử dụng có dòng Cấp phát với đúng số biên bản', async ({ page }) => {
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(A)
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: A })
    await expect(rows.filter({ hasText: 'Cấp phát' })).toHaveCount(1, { timeout: 20_000 })
    await expect(rows.filter({ hasText: soBienBanA })).toHaveCount(1)
  })

  test('NVU-09: số biên bản trùng → toast, dialog giữ mở, KHÔNG tạo tài sản', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, B)
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
    await page.getByTestId('inp_allocationRecordNumber').fill(soBienBanA)

    await page.getByTestId('btn_tao_tai_san').click()
    await expect(page.locator('[data-title]').filter({ hasText: /đã tồn tại/ })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('inp_assetName')).toBeVisible() // dialog giữ mở
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('i_tim_kiem').fill(B)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: B })).toHaveCount(0, { timeout: 15_000 })
  })

  test('NVU-10: không tick → không có phiếu, Chưa sử dụng, không lưu số biên bản', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, C)
    await page.getByTestId('btn_tao_tai_san').click()
    const row = await searchAsset(page, C)
    await expect(row).toContainText('Chưa sử dụng')
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(C)
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: C })
    await expect(rows.filter({ hasText: 'Ghi tăng' })).toHaveCount(1, { timeout: 20_000 })
    await expect(rows.filter({ hasText: 'Cấp phát' })).toHaveCount(0)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const name of [A, C]) await deleteAssetByName(page, name).catch(() => undefined)
    await ctx.close()
  })
})
