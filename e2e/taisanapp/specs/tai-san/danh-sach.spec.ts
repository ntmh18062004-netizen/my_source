import { test, expect } from '@playwright/test'
import { AUTH_STATE, createAsset, deleteAllByName, gotoDanhSachTaiSan, runCode } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: MÀN DANH SÁCH (tầng 1). Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: DS-01, DS-04..DS-11 (DS-02/03 phân trang, DS-12 thiết lập bảng: chưa có data-qa cho nút phân trang/panel cột → ghi "chưa phủ").
 * Dữ liệu: 1 tài sản E2E-<runId>-DS tạo qua UI ở beforeAll, dọn ở afterAll.
 */
const NAME = runCode('DS')
const SERIAL = runCode('SN-DS')

test.describe('Màn danh sách tài sản', () => {
  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    await createAsset(page, NAME, { serial: SERIAL })
    await ctx.close()
  })

  test('DS-01: hiển thị đủ cột, dòng Tổng cộng và chân trang tổng số', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    for (const col of ['Mã tài sản', 'Tên tài sản', 'Loại tài sản', 'Số lượng', 'Giá trị', 'Tình trạng']) {
      await expect(page.getByRole('columnheader', { name: new RegExp(col.replace(' ', '\\s*')) }).first(), col).toBeVisible()
    }
    await expect(page.getByText('Tổng cộng', { exact: true })).toBeVisible()
    await expect(page.getByText('Tổng số bản ghi')).toBeVisible()
  })

  test('DS-04: tìm theo MÃ tài sản → đúng 1 dòng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(NAME)
    const row = page.getByTestId('row_tai_san').filter({ hasText: NAME })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    const code = ((await row.getByTestId('lnk_asset_code').textContent()) ?? '').trim()
    await page.getByTestId('i_tim_kiem').fill(code)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: NAME })).toHaveCount(1, { timeout: 20_000 })
    await expect(page.getByTestId('row_tai_san')).toHaveCount(1)
  })

  test('DS-05: tìm theo tên một phần, không phân biệt hoa/thường', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(NAME.toLowerCase())
    await expect(page.getByTestId('row_tai_san').filter({ hasText: NAME })).toHaveCount(1, { timeout: 20_000 })
  })

  test('DS-04b: tìm theo Số serial', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(SERIAL)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: NAME })).toHaveCount(1, { timeout: 20_000 })
  })

  test('DS-06: tìm không có kết quả → trạng thái rỗng, không lỗi', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill('ZZZ-KHONG-TON-TAI-9999')
    await expect(page.getByTestId('row_tai_san')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.getByText(/Tổng số bản ghi\s*0/)).toBeVisible()
  })

  test('DS-07: tìm với ký tự đặc biệt không lỗi', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(`%'"<script>`)
    await expect(page.getByTestId('btn_them_moi')).toBeVisible()
    await expect(page.getByTestId('row_tai_san')).toHaveCount(0, { timeout: 20_000 })
    expect(errors).toEqual([])
  })

  test('DS-09: nút Làm mới tải lại dữ liệu không lỗi', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    const reload = page.waitForResponse(r => r.url().includes('/assets') && r.request().method() === 'GET')
    await page.getByTestId('btn_lam_moi').click()
    expect((await reload).ok()).toBe(true)
  })

  test('DS-10: chọn 2 dòng → thanh hành động hàng loạt hiện đúng số; bỏ chọn thì ẩn', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    const rows = page.getByTestId('row_tai_san')
    await rows.nth(0).getByTestId('chk_row').check()
    await rows.nth(1).getByTestId('chk_row').check()
    await expect(page.getByTestId('bulk_toolbar')).toBeVisible()
    await expect(page.getByTestId('txt_da_chon')).toContainText('2')
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('bulk_toolbar')).toBeHidden()
  })

  test('DS-11: nút Xuất Excel dùng được: bấm ra file .xlsx (xuất từ FE, theo cột đang hiển thị, trang hiện tại)', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    const btn = page.getByTestId('btn_xuat_excel')
    await expect(btn).toBeEnabled()
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), btn.click()])
    expect(download.suggestedFilename()).toMatch(/.xlsx$/i)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    await deleteAllByName(page, NAME).catch(() => undefined)
    await ctx.close()
  })
})
