import { test, expect } from '@playwright/test'
import { createAsset, deleteAllByName, pickCombo, rowAction, runCode, searchAsset, toast } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > dialog SỬA: tick "Đã cấp phát" cho tài sản còn trong kho, chưa có người giữ (ADR-TS013, BE-3).
 * Route /#/tai-san/tai-san/danh-sach-tai-san. Case: TSD-26 (Sửa tick mới tạo phiếu, tài sản Đang sử dụng), TSD-27 (đã có người giữ → mục ẩn).
 * Dữ liệu E2E-<runId>-SUACP, dọn qua UI ở afterAll.
 */
const NAME = runCode('SUACP')

test.describe.configure({ mode: 'serial' })

test.describe('Sửa tài sản: Đã cấp phát', () => {
  test('TSD-26: tài sản chưa có người giữ → Sửa hiện mục Đã cấp phát; tick + lưu tạo phiếu, Đang sử dụng', async ({ page }) => {
    await createAsset(page, NAME)
    const row = await searchAsset(page, NAME)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('nav_da-cap-phat')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: /Đã tạo phiếu cấp phát/ })).toBeVisible({ timeout: 25_000 })
    const row2 = await searchAsset(page, NAME)
    await expect(row2).toContainText('Đang sử dụng')
  })

  test('TSD-27: tài sản đã có người giữ → Sửa KHÔNG hiện mục Đã cấp phát', async ({ page }) => {
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    const row = await searchAsset(page, NAME)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('btn_luu')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('nav_da-cap-phat')).toHaveCount(0)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await deleteAllByName(page, NAME).catch(() => undefined)
    await ctx.close()
  })
})
