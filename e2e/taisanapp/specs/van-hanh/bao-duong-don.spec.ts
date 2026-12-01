import { test, expect } from '@playwright/test'
import { cleanupMaintenance, completeFromTab, gotoBaoTri, filterTab, openMaintenanceDialog, rowInProgress, saveInProgress, startInProgress } from '../../helpers/bao-duong'
import { createAsset, gotoDanhSachTaiSan, runCode, searchAsset, toast, vnDate } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản (luồng 2): ghi nhận bảo dưỡng ĐƠN + tab Đang bảo dưỡng.
 * Routes: /#/tai-san/tai-san/danh-sach-tai-san (menu dòng > Bảo dưỡng), /#/tai-san/van-hanh/bao-tri (tab Đang bảo dưỡng, Biên bản).
 * Case: BDG-01, 03..08, 14, 16; BDD-01..05; BDG-02 [giả định]. Dữ liệu E2E-<runId>-BD*: hoàn thành bảo dưỡng rồi xóa qua UI ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

test.describe('Bảo dưỡng đơn', () => {
  test('BDG-01: mở dialog từ Danh sách: số biên bản BD- tự điền, Ngày bảo dưỡng mặc định hôm nay', async ({ page }) => {
    const name = nm('BD01')
    await createAsset(page, name)
    const so = await openMaintenanceDialog(page, name)
    expect(so).toMatch(/^BD-\d+$/)
    await expect(page.getByTestId('dt_maintenanceDate')).toHaveValue(vnDate(0))
  })

  test('BDG-02 [Giả định]: đóng dialog không lưu thì không để lại bản ghi / không đổi tình trạng', async ({ page }) => {
    const name = nm('BD02')
    await createAsset(page, name)
    await openMaintenanceDialog(page, name)
    await page.getByTestId('btn_huy').click()
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await expect(row, 'Đóng dialog không lưu nhưng tài sản đã sang "Đang bảo dưỡng"').not.toContainText('Đang bảo dưỡng')
  })

  test('BDG-03: bỏ trống Ngày bảo dưỡng → "Ngày bảo dưỡng là bắt buộc", dialog giữ mở', async ({ page }) => {
    const name = nm('BD03')
    await createAsset(page, name)
    await openMaintenanceDialog(page, name)
    await page.getByTestId('dt_maintenanceDate').fill('')
    await page.getByTestId('dt_maintenanceDate').blur()
    await page.getByTestId('btn_luu_them').click()
    await expect(page.getByText('Ngày bảo dưỡng là bắt buộc').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('inp_recordCode')).toBeVisible()
  })

  test('BDG-04/05: Đã hoàn thành đổi các ô hiển thị', async ({ page }) => {
    const name = nm('BD04')
    await createAsset(page, name)
    await openMaintenanceDialog(page, name)
    // Chưa tick: có dự kiến, chưa có chi phí thực tế / hạng mục / bảo hành
    await expect(page.getByTestId('dt_expectedCompletionDate')).toBeVisible()
    await expect(page.getByTestId('inp_expectedCost')).toBeVisible()
    await expect(page.getByTestId('inp_actualCost')).toHaveCount(0)
    await expect(page.getByTestId('btn_chi_tiet_hang_muc')).toHaveCount(0)
    await expect(page.getByTestId('btn_bao_hanh')).toHaveCount(0)
    await page.getByTestId('chk_isCompleted').check()
    await expect(page.getByTestId('dt_completionDate')).toBeVisible()
    await expect(page.getByTestId('inp_actualCost')).toBeVisible()
    await expect(page.getByTestId('btn_chi_tiet_hang_muc')).toBeVisible()
    await expect(page.getByTestId('btn_bao_hanh')).toBeVisible()
    await expect(page.getByTestId('dt_expectedCompletionDate')).toHaveCount(0)
    await expect(page.getByTestId('inp_expectedCost')).toHaveCount(0)
  })

  test('BDG-06: tick Đã hoàn thành mà bỏ trống Ngày hoàn thành → "Ngày hoàn thành là bắt buộc"', async ({ page }) => {
    const name = nm('BD06')
    await createAsset(page, name)
    await openMaintenanceDialog(page, name)
    await page.getByTestId('chk_isCompleted').check()
    await page.getByTestId('dt_completionDate').fill('')
    await page.getByTestId('dt_completionDate').blur()
    await page.getByTestId('btn_luu_them').click()
    await expect(page.getByText('Ngày hoàn thành là bắt buộc').first()).toBeVisible({ timeout: 10_000 })
  })

  test('BDG-07 + BDD-01 + BDB-02: lưu đang bảo dưỡng → tài sản Đang bảo dưỡng, ở tab 2, có dòng Bảo dưỡng ở Biên bản', async ({ page }) => {
    const name = nm('BD07')
    await createAsset(page, name)
    const so = await startInProgress(page, name)
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Đang bảo dưỡng')
    const r2 = await rowInProgress(page, name)
    await expect(r2).toContainText(name)
    await gotoBaoTri(page, 'bien-ban')
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
    const bb = page.getByTestId('row_bien_ban').filter({ hasText: name })
    await expect(bb).toHaveCount(1, { timeout: 25_000 })
    await expect(bb).toContainText('Bảo dưỡng')
    await expect(bb).toContainText(so)
  })

  test('BDG-08 + BDB-03: lưu với Đã hoàn thành → tài sản về Chưa sử dụng, không còn ở tab 2, Biên bản có 2 dòng', async ({ page }) => {
    const name = nm('BD08')
    await createAsset(page, name)
    await openMaintenanceDialog(page, name)
    await page.getByTestId('chk_isCompleted').check()
    // Ô Ngày hoàn thành không có giá trị mặc định (khác dialog Hoàn thành đơn): phải nhập
    await page.getByTestId('dt_completionDate').fill(vnDate(0))
    await page.getByTestId('dt_completionDate').blur()
    await page.getByTestId('inp_maintenanceContent').fill('E2E hoàn thành ngay')
    await page.getByTestId('inp_actualCost').fill('500000')
    await page.getByTestId('btn_luu_them').click()
    // Lưu với Đã hoàn thành chạy 2 bước (PUT đang thực hiện rồi POST hoàn thành): toast có thể là một trong hai thông báo thành công
    await expect(toast(page).filter({ hasText: /Đã (lưu thông tin|hoàn thành) bảo dưỡng/ }).first()).toBeVisible({ timeout: 40_000 })
    await expect(page.getByTestId('inp_recordCode')).toBeHidden({ timeout: 40_000 })
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Chưa sử dụng')
    await gotoBaoTri(page, 'dang-bao-duong')
    await filterTab(page, name)
    await expect(page.getByTestId('row_dang_bao_duong').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
    await gotoBaoTri(page, 'bien-ban')
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
    const bb = page.getByTestId('row_bien_ban').filter({ hasText: name })
    await expect(bb).toHaveCount(2, { timeout: 25_000 })
    await expect(bb.filter({ hasText: 'Hoàn thành bảo dưỡng' })).toHaveCount(1)
  })

  test('BDG-14: bảo dưỡng lại tài sản đang bảo dưỡng bị chặn', async ({ page }) => {
    const name = nm('BD14')
    await createAsset(page, name)
    await startInProgress(page, name)
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await row.hover()
    await row.getByTestId('btn_row_menu_khac').click()
    await page.getByTestId('act_row_bao_duong').click()
    await expect(page.getByText(/đang được bảo dưỡng|Chỉ được phép bảo dưỡng/).first()).toBeVisible({ timeout: 30_000 })
  })

  test('BDG-16: nhập tay số biên bản trùng → báo "đã tồn tại", không lưu', async ({ page }) => {
    const nameA = nm('BD16A')
    const nameB = nm('BD16B')
    await createAsset(page, nameA)
    await createAsset(page, nameB)
    const so = await startInProgress(page, nameA)
    await openMaintenanceDialog(page, nameB)
    await page.getByTestId('inp_recordCode').fill(so)
    await page.getByTestId('inp_maintenanceContent').fill('E2E trùng số')
    await page.getByTestId('btn_luu_them').click()
    await expect(page.getByText(/đã tồn tại/).first()).toBeVisible({ timeout: 30_000 })
  })

  test('BDD-02/03/04/05: tab Đang bảo dưỡng: Sửa, Hoàn thành (bắt buộc ngày), không có nút Xóa', async ({ page }) => {
    const name = nm('BDD02')
    await createAsset(page, name)
    await startInProgress(page, name, 'E2E ban đầu')
    let row = await rowInProgress(page, name)
    await row.hover()
    // BDD-05: không có nút xóa
    await expect(row.locator('[data-qa^="btn_xoa"]')).toHaveCount(0)
    // BDD-02: Sửa nội dung
    await row.getByTestId('btn_sua_dang_bao_duong').click()
    await expect(page.getByTestId('inp_maintenanceContent')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('chk_isCompleted')).toBeDisabled()
    await page.getByTestId('btn_huy').click()
    // BDD-03: hoàn thành thiếu ngày
    row = await rowInProgress(page, name)
    await row.hover()
    await row.getByTestId('btn_hoan_thanh_dang_bao_duong').click()
    await expect(page.getByTestId('dt_completionDate')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('dt_completionDate').fill('')
    await page.getByTestId('dt_completionDate').blur()
    await page.getByTestId('dt_warehouseDate').fill('')
    await page.getByTestId('dt_warehouseDate').blur()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText('Ngày hoàn thành bảo dưỡng là bắt buộc').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Ngày đưa vào kho là bắt buộc').first()).toBeVisible()
    await page.getByTestId('btn_huy').click()
    // BDD-04: hoàn thành thành công
    await completeFromTab(page, name)
    await gotoDanhSachTaiSan(page)
    const r = await searchAsset(page, name)
    await expect(r).toContainText('Chưa sử dụng')
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(900_000) // dọn tuần tự từng tài sản (hoàn thành bảo dưỡng rồi xóa) lâu hơn mặc định
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await cleanupMaintenance(page, n).catch(() => undefined)
    await ctx.close()
  })
})
