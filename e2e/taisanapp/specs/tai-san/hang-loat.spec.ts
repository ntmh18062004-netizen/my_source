import { test, expect, type Page } from '@playwright/test'
import { createAsset, deleteAllByName, gotoDanhSachTaiSan, pickCombo, runCode, toast } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > "Thêm hàng loạt tài sản theo mã" (nút split cạnh Thêm mới). Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: HL-01..HL-06. HL-07 (chỉ liệt kê loại theo mã) và HL-08 (SL rất lớn) chưa phủ: ô Số lượng của dialog hàng loạt luôn mở nên
 * không dò được cách quản lý của loại qua giao diện; giới hạn lô chưa có quy tắc.
 * Dữ liệu E2E-<runId>-*, dọn qua UI (deleteAllByName) ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

async function openBulk(page: Page): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('btn_them_moi_split').click()
  await page.getByTestId('opt_them_hang_loat_tai_san').click()
  await expect(page.getByTestId('btn_bulk_by_code_luu')).toBeVisible({ timeout: 15_000 })
}

/** Điền thông tin chung của lô: loại (chỉ loại theo mã), tên, đơn vị/người quản lý, vị trí, số lượng */
async function fillBulk(page: Page, name: string, quantity: number): Promise<void> {
  await pickCombo(page, 'cmb_baseAssetTypeId')
  await page.getByTestId('inp_assetName').fill(name)
  await pickCombo(page, 'cmb_managingDepartmentId')
  await pickCombo(page, 'cmb_responsiblePersonId')
  await pickCombo(page, 'cmb_locationId')
  await page.getByTestId('inp_quantity').fill(String(quantity))
  await expect(page.getByTestId(`inp_dstt_serialNumber_${quantity - 1}`)).toBeVisible()
}

test.describe('Thêm hàng loạt theo mã', () => {
  test('HL-01: nút split có đúng 2 mục', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_them_moi_split').click()
    await expect(page.locator('[data-qa^="opt_"]')).toHaveCount(2)
    await expect(page.getByTestId('opt_them_moi_tai_san')).toHaveText(/Thêm mới tài sản/)
    await expect(page.getByTestId('opt_them_hang_loat_tai_san')).toHaveText(/Thêm hàng loạt tài sản theo mã/)
  })

  test('HL-03/06: số dòng nhập theo Số lượng; không có mục Đã cấp phát', async ({ page }) => {
    await openBulk(page)
    await page.getByTestId('inp_quantity').fill('5')
    await expect(page.locator('[data-qa^="inp_dstt_serialNumber_"]')).toHaveCount(5)
    await page.getByTestId('inp_quantity').fill('2')
    await expect(page.locator('[data-qa^="inp_dstt_serialNumber_"]')).toHaveCount(2)
    await expect(page.getByTestId('nav_da-cap-phat')).toHaveCount(0)
    await expect(page.getByTestId('nav_danh-sach-tai-san').or(page.getByTestId('nav_thong-tin-chung')).first()).toBeVisible()
  })

  test('HL-02: thêm hàng loạt 3 tài sản hợp lệ → 3 tài sản mã khác nhau', async ({ page }) => {
    const name = nm('HL02')
    await openBulk(page)
    await fillBulk(page, name, 3)
    for (const i of [0, 1, 2]) await page.getByTestId(`inp_dstt_serialNumber_${i}`).fill(runCode(`SN-HL02-${i}`))
    await page.getByTestId('btn_bulk_by_code_luu').click()
    await expect(toast(page).filter({ hasText: /Đã thêm 3 tài sản/ })).toBeVisible({ timeout: 40_000 })
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(name)
    const rows = page.getByTestId('row_tai_san').filter({ hasText: name })
    await expect(rows).toHaveCount(3, { timeout: 20_000 })
    const codes = (await rows.getByTestId('lnk_asset_code').allTextContents()).map(c => c.trim())
    expect(new Set(codes).size).toBe(3)
  })

  test('HL-04: trùng serial trong cùng lô → báo lỗi, không tạo tài sản nào', async ({ page }) => {
    const name = nm('HL04')
    const dup = runCode('SN-HL04-DUP')
    await openBulk(page)
    await fillBulk(page, name, 2)
    await page.getByTestId('inp_dstt_serialNumber_0').fill(dup)
    await page.getByTestId('inp_dstt_serialNumber_1').fill(dup)
    await page.getByTestId('btn_bulk_by_code_luu').click()
    // Hai dòng trùng được đánh dấu "Lỗi" ở cột Mã tài sản của bảng Danh sách tài sản; dialog giữ mở, chưa tạo gì
    await expect(page.getByText('Lỗi', { exact: true })).toHaveCount(2, { timeout: 15_000 })
    await expect(page.getByTestId('btn_bulk_by_code_luu')).toBeVisible() // dialog giữ mở
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
  })

  test('HL-05: thành công một phần: 1 dòng trùng serial với tài sản đã có', async ({ page }) => {
    const exist = nm('HL05-CO-SAN')
    const name = nm('HL05')
    const serialDaCo = runCode('SN-HL05-EXIST')
    await createAsset(page, exist, { serial: serialDaCo })
    await openBulk(page)
    await fillBulk(page, name, 3)
    await page.getByTestId('inp_dstt_serialNumber_0').fill(runCode('SN-HL05-A'))
    await page.getByTestId('inp_dstt_serialNumber_1').fill(serialDaCo) // trùng tài sản đã có (nếu cùng loại)
    await page.getByTestId('inp_dstt_serialNumber_2').fill(runCode('SN-HL05-C'))
    await page.getByTestId('btn_bulk_by_code_luu').click()
    await expect(toast(page).first()).toBeVisible({ timeout: 40_000 })
    const msgs = (await toast(page).allTextContents()).join(' | ')
    // Chỉ có ý nghĩa khi lô và tài sản có sẵn cùng LOẠI (serial chỉ duy nhất trong loại). Ghi lại hành vi thực tế vào thông báo lỗi.
    expect(msgs, `Thông báo thực tế: ${msgs}`).toMatch(/Đã thêm 2 tài sản.*1 dòng lỗi/)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})
