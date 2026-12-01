import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { createAsset, deleteAllByName, gotoDanhSachTaiSan, runCode, searchAsset } from '../../helpers/taisan'
import { XLS_SHEET, makeXlsx, type XlsRow } from '../../helpers/excel'

/**
 * TaiSanApp > Danh sách tài sản > "Nhập từ Excel" (ExcelImportWizard, server import). Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: XLS-01..XLS-10. File test sinh bằng SheetJS vào thư mục tạm (mẫu: sheet "NK tài sản", dòng 2 tiêu đề, dữ liệu từ dòng 3).
 * Bước wizard: chọn file → (sheet, dòng tiêu đề) → "Tiếp tục" → kiểm tra dữ liệu (tab Tất cả/Hợp lệ/Không hợp lệ) → "Nhập khẩu".
 * Dữ liệu tạo ra có mã/tên E2E-<runId>-XLS*, dọn qua UI ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

async function openWizardWith(page: Page, file: string): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('btn_nhap_excel').click()
  await page.getByTestId('input_file_import_excel').setInputFiles(file)
}

/** Đi tới bước kiểm tra dữ liệu */
async function goValidate(page: Page, file: string): Promise<void> {
  await openWizardWith(page, file)
  await expect(page.getByTestId('btn_tiep_tuc')).toBeEnabled({ timeout: 15_000 })
  await page.getByTestId('btn_tiep_tuc').click()
  await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toBeVisible({ timeout: 30_000 })
}

test.describe('Nhập từ Excel', () => {
  test('XLS-01: mở wizard và tải file mẫu .xlsx đúng cột', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_nhap_excel').click()
    const dl = page.waitForEvent('download', { timeout: 20_000 })
    await page.getByTestId('btn_tai_mau_0').click()
    const file = await dl
    expect(file.suggestedFilename()).toMatch(/\.xlsx$/i)
    const path = await file.path()
    const wb = XLSX.read(readFileSync(path!))
    expect(wb.SheetNames).toContain(XLS_SHEET)
    const header = (XLSX.utils.sheet_to_json(wb.Sheets[XLS_SHEET], { header: 1, blankrows: false }) as string[][])[1]
    expect(header.length).toBe(45)
    for (const h of ['Mã tài sản (*)', 'Tên tài sản (*)', 'Số lượng (*)', 'Mã vị trí tài sản (*)', 'Số biên bản']) expect(header).toContain(h)
  })

  test('XLS-02: nhập file đúng mẫu 3 dòng → 3 tài sản hiện trên lưới', async ({ page }) => {
    const tag = nm('XLS02')
    const rows: XlsRow[] = [1, 2, 3].map(i => ({ code: `${tag}-${i}`, name: `${tag}-${i}` }))
    await goValidate(page, makeXlsx('xls02.xlsx', rows))
    await expect(page.getByTestId('tab_valid_rows')).toContainText('(3)')
    await expect(page.getByTestId('tab_invalid_rows')).toContainText('(0)')
    await page.getByTestId('btn_nhap_khau').click()
    // Bước "Kết quả": "3 dòng thành công"
    await expect(page.getByText(/dòng thành công/)).toBeVisible({ timeout: 40_000 })
    await expect(page.locator('body')).toContainText(/3\s*dòng thành công/)
    await page.getByRole('button', { name: 'Đóng', exact: true }).click()
    await expect(page.getByTestId('btn_nhap_khau')).toBeHidden()
    await page.getByTestId('i_tim_kiem').fill(tag)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: tag })).toHaveCount(3, { timeout: 25_000 })
  })

  test('XLS-03: thiếu Tên tài sản → dòng không hợp lệ "Không được để trống"', async ({ page }) => {
    const tag = runCode('XLS03')
    await goValidate(page, makeXlsx('xls03.xlsx', [{ code: `${tag}-OK`, name: `${tag}-OK` }, { code: `${tag}-X`, name: '' }]))
    await expect(page.getByTestId('tab_invalid_rows')).toContainText('(1)')
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText('Không được để trống')
  })

  test('XLS-04: Mã loại tài sản không tồn tại → "không tồn tại"', async ({ page }) => {
    const tag = runCode('XLS04')
    await goValidate(page, makeXlsx('xls04.xlsx', [{ code: `${tag}-1`, name: `${tag}-1`, assetType: 'ZZ-KHONG-CO-LOAI' }]))
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText(/không tồn tại/i)
  })

  test('XLS-05: Mã tài sản đã tồn tại trong hệ thống → báo lỗi dòng', async ({ page }) => {
    const exist = nm('XLS05-CO-SAN')
    await createAsset(page, exist)
    const row = await searchAsset(page, exist)
    const code = ((await row.getByTestId('lnk_asset_code').textContent()) ?? '').trim()
    await goValidate(page, makeXlsx('xls05.xlsx', [{ code, name: runCode('XLS05-TRUNG') }]))
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText(/đã tồn tại/i)
  })

  test('XLS-06: Số lượng 0 và -1 → "Số lượng phải lớn hơn 0"', async ({ page }) => {
    const tag = runCode('XLS06')
    await goValidate(page, makeXlsx('xls06.xlsx', [{ code: `${tag}-0`, name: `${tag}-0`, quantity: 0 }, { code: `${tag}-N`, name: `${tag}-N`, quantity: -1 }]))
    await page.getByTestId('tab_invalid_rows').click()
    await expect(page.getByTestId('tbl_kiem_tra_du_lieu')).toContainText(/lớn hơn 0/)
    await expect(page.getByTestId('tab_invalid_rows')).toContainText('(2)')
  })

  test('XLS-07: 2 dòng cùng Mã tài sản gộp thành 1 tài sản', async ({ page }) => {
    const tag = nm('XLS07')
    await goValidate(page, makeXlsx('xls07.xlsx', [{ code: tag, name: tag }, { code: tag, name: tag }]))
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByText(/dòng thành công/)).toBeVisible({ timeout: 40_000 })
    await page.getByRole('button', { name: 'Đóng', exact: true }).click()
    await expect(page.getByTestId('btn_nhap_khau')).toBeHidden()
    await page.getByTestId('i_tim_kiem').fill(tag)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: tag })).toHaveCount(1, { timeout: 25_000 })
  })

  test('XLS-08: file .csv không được chấp nhận (chỉ .xlsx)', async ({ page }) => {
    const csv = makeXlsx('e2e.csv', [{ code: 'X', name: 'X' }])
    await openWizardWith(page, csv)
    // Không qua được bước chọn file: không có chọn sheet hoặc nút Tiếp tục bị khóa, và có thông báo về định dạng
    await expect(page.getByTestId('btn_tiep_tuc')).toBeDisabled({ timeout: 10_000 })
  })

  test('XLS-09: file vượt 500 dòng dữ liệu → báo vượt giới hạn', async ({ page }) => {
    await openWizardWith(page, makeXlsx('xls09.xlsx', [], { extraRows: 501 }))
    const next = page.getByTestId('btn_tiep_tuc')
    await expect(next).toBeEnabled({ timeout: 20_000 })
    await next.click()
    await expect(page.getByText(/vượt quá 500|500 dòng/).first()).toBeVisible({ timeout: 40_000 })
  })

  test('XLS-10 [Giả định]: 2 dòng cấp phát cùng Số biên bản → dòng thứ 2 báo lỗi trùng ngay ở bước kiểm tra', async ({ page }) => {
    const tag = runCode('XLS10')
    const bb = runCode('BB-XLS10')
    await goValidate(page, makeXlsx('xls10.xlsx', [
      { code: `${tag}-1`, name: `${tag}-1`, allocEmployee: 'TS-NV0001', allocDate: '15/10/2026', allocRecordNumber: bb },
      { code: `${tag}-2`, name: `${tag}-2`, allocEmployee: 'TS-NV0001', allocDate: '15/10/2026', allocRecordNumber: bb },
    ]))
    // Kỳ vọng giả định: dòng 2 không hợp lệ vì trùng số biên bản với dòng 1 (không nhập khẩu gì để khỏi tạo dữ liệu)
    await expect(page.getByTestId('tab_invalid_rows'), 'Cả 2 dòng cùng Số biên bản đều "Hợp lệ" ở bước kiểm tra').toContainText('(1)')
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})
