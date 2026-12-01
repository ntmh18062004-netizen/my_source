import { test, expect, type Page } from '@playwright/test'
import {
  QTSD_ROUTE, createAssetType, deleteAllByName, deleteAssetType, gotoDanhSachTaiSan, openAddDialog, pickAssetTypeByKeyword, pickCombo, readTypeCounts,
  rowAction, runCode, searchAsset, submitAndGetOutcome, submitCreate, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp: KỊCH BẢN XUYÊN MÀN HÌNH (tầng 5), dùng Loại tài sản RIÊNG của lần chạy để số liệu ở Danh mục > Loại tài sản chính xác
 * (không bị dữ liệu của phiên khác làm nhiễu). Routes: /#/tai-san/tai-san/danh-sach-tai-san, /#/tai-san/tai-san/qua-trinh-su-dung,
 * /#/tai-san/danh-muc/loai-tai-san. Case: LNV-01..LNV-05 (LNV-06 phân quyền: chưa chạy, không có tài khoản chỉ-xem).
 * Báo cáo bc-17 chưa đối chiếu (thuộc luồng 3). Dữ liệu E2E-<runId>-*, dọn: tài sản trước, loại sau.
 */
const TYPE_MA = runCode('LTS-MA')
const TYPE_SL = runCode('LTS-SL')
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

async function createInType(page: Page, typeCode: string, name: string, opts: { allocate?: boolean; quantity?: number; recordNumber?: string } = {}): Promise<string> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
  await pickAssetTypeByKeyword(page, typeCode)
  await page.getByTestId('inp_assetName').fill(name)
  await pickCombo(page, 'cmb_managingDepartmentId')
  await pickCombo(page, 'cmb_responsiblePersonId')
  await pickCombo(page, 'cmb_locationId')
  if (opts.quantity) await page.getByTestId('inp_quantity').fill(String(opts.quantity))
  let recordNumber = ''
  if (opts.allocate) {
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    if (opts.recordNumber) await page.getByTestId('inp_allocationRecordNumber').fill(opts.recordNumber)
    recordNumber = await page.getByTestId('inp_allocationRecordNumber').inputValue()
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
  }
  return recordNumber
}

test.describe('Xuyên màn hình', () => {
  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await createAssetType(page, TYPE_MA, 'code')
    await createAssetType(page, TYPE_SL, 'quantity')
    await ctx.close()
  })

  test('LNV-01: tạo theo mã + Đã cấp phát → danh sách, sổ, chi tiết, Loại tài sản cùng phản ánh đúng', async ({ page }) => {
    const name = nm('LNV01')
    const before = await readTypeCounts(page, TYPE_MA)
    const bb = await createInType(page, TYPE_MA, name, { allocate: true })
    await submitCreate(page)
    // 1. Danh sách
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Đang sử dụng')
    // 2. Sổ Quá trình sử dụng
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
    const ledger = page.getByTestId('row_bien_ban').filter({ hasText: name })
    await expect(ledger).toHaveCount(2, { timeout: 20_000 })
    await expect(ledger.filter({ hasText: 'Cấp phát' })).toContainText(bb)
    await expect(ledger.filter({ hasText: 'Ghi tăng' })).toHaveCount(1)
    // 3. Chi tiết tài sản
    await gotoDanhSachTaiSan(page)
    const row2 = await searchAsset(page, name)
    await row2.getByTestId('lnk_asset_code').click()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('dialog_nav').getByTestId('nav_qua-trinh-su-dung').click()
    await expect(page.getByTestId('tbl_qua_trinh_su_dung')).toContainText('Cấp phát', { timeout: 15_000 })
    // 4. Danh mục Loại tài sản: tổng +1, Đang sử dụng +1, Chưa sử dụng không đổi
    const after = await readTypeCounts(page, TYPE_MA)
    expect(after.total - before.total, `Số lượng loại: ${JSON.stringify(before)} → ${JSON.stringify(after)}`).toBe(1)
    expect(after.inUse - before.inUse, 'Đang sử dụng của loại').toBe(1)
    expect(after.notUsed - before.notUsed, 'Chưa sử dụng của loại').toBe(0)
  })

  test('LNV-02: theo số lượng 6 + Đã cấp phát: Loại tài sản tổng +6, Đang sử dụng +6 (cấp đủ theo ADR-TS013)', async ({ page }) => {
    const name = nm('LNV02')
    const before = await readTypeCounts(page, TYPE_SL)
    await createInType(page, TYPE_SL, name, { allocate: true, quantity: 6 })
    await submitCreate(page)
    const after = await readTypeCounts(page, TYPE_SL)
    expect(after.total - before.total, `Loại SL: ${JSON.stringify(before)} → ${JSON.stringify(after)}`).toBe(6)
    expect(after.inUse - before.inUse, 'Đang sử dụng').toBe(6)
    expect(after.notUsed - before.notUsed, 'Chưa sử dụng').toBe(0)
    expect(after.inUse + after.notUsed + after.repair + after.lost + after.broken, 'Tổng các tình trạng = tổng số lượng').toBe(after.total)
  })

  test('LNV-03: hủy giữa chừng → danh sách và sổ không có bản ghi nào', async ({ page }) => {
    const name = runCode('LNV03-HUY')
    await createInType(page, TYPE_MA, name)
    await page.getByTestId('btn_huy').click()
    await expect(page.getByTestId('inp_assetName')).toBeHidden()
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
    await expect(page.getByText(/Tổng số:/)).toBeVisible()
    await expect(page.getByTestId('row_bien_ban').filter({ hasText: name })).toHaveCount(0, { timeout: 10_000 })
  })

  test('LNV-04: tạo rồi xóa → tài sản biến khỏi danh sách', async ({ page }) => {
    const name = nm('LNV04')
    await createInType(page, TYPE_MA, name)
    await submitCreate(page)
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Chưa sử dụng')
    const del = page.waitForResponse(r => r.request().method() === 'DELETE', { timeout: 20_000 })
    await rowAction(page, row, 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    await del
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
  })

  test('LNV-05: số biên bản trùng làm rollback: không tài sản mồ côi ở danh sách và sổ; tài sản gốc còn nguyên', async ({ page }) => {
    const nameA = nm('LNV05-A')
    const nameB = nm('LNV05-B')
    const bb = await createInType(page, TYPE_MA, nameA, { allocate: true })
    await submitCreate(page)
    await createInType(page, TYPE_MA, nameB, { allocate: true, recordNumber: bb })
    const ok = await submitAndGetOutcome(page)
    expect(ok, 'Tạo với số biên bản trùng lại thành công').toBe(false)
    await expect(toast(page).filter({ hasText: /đã tồn tại/ })).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('i_tim_kiem').fill(nameB)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: nameB })).toHaveCount(0, { timeout: 15_000 })
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(nameB)
    await expect(page.getByText(/Tổng số:/)).toBeVisible()
    await expect(page.getByTestId('row_bien_ban').filter({ hasText: nameB })).toHaveCount(0, { timeout: 10_000 })
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(nameA)
    await expect(page.getByTestId('row_bien_ban').filter({ hasText: nameA })).toHaveCount(2, { timeout: 15_000 })
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    for (const t of [TYPE_MA, TYPE_SL]) await deleteAssetType(page, t).catch(() => undefined)
    await ctx.close()
  })
})
