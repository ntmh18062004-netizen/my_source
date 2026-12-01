import { expect, type Locator, type Page } from '@playwright/test'
import { deleteAllByName, gotoDanhSachTaiSan, rowAction, searchAsset, toast } from './taisan'

/**
 * Helper E2E luồng Bảo dưỡng (route /#/tai-san/van-hanh/bao-tri). Mọi thao tác và assert đi qua UI.
 * Lưu ý nghiệp vụ: BE ghi nhận bản ghi "Đang bảo dưỡng" NGAY khi mở dialog Bảo dưỡng (trước khi bấm Lưu), nên trước khi xóa tài sản
 * E2E phải hoàn thành bảo dưỡng (cleanupMaintenance).
 */
export const BAOTRI_ROUTE = '/#/tai-san/van-hanh/bao-tri'
export type BaoTriTab = 'can-bao-duong' | 'dang-bao-duong' | 'theo-doi-cong-suat' | 'bien-ban'

export async function gotoBaoTri(page: Page, tab: BaoTriTab): Promise<void> {
  await page.goto(BAOTRI_ROUTE)
  await page.getByTestId(`tab_${tab}`).click()
}

/** Lọc theo tên trên tab 1/2 (ô tìm kiếm chung `i_tim_kiem`), chờ phản hồi có từ khóa */
export async function filterTab(page: Page, keyword: string): Promise<void> {
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(keyword)), { timeout: 15_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(keyword)
  await resp
}

/** Từ Danh sách tài sản: menu dòng > Bảo dưỡng; chờ dialog tải xong (BE đã bắt đầu bản ghi) và trả về số biên bản BD- */
export async function openMaintenanceDialog(page: Page, assetName: string): Promise<string> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, assetName)
  await rowAction(page, row, 'act_row_bao_duong')
  await expect(page.getByTestId('inp_recordCode')).toHaveValue(/^BD-/, { timeout: 40_000 })
  return page.getByTestId('inp_recordCode').inputValue()
}

/** Lưu bảo dưỡng đang thực hiện (chưa tick Đã hoàn thành) và chờ toast */
export async function saveInProgress(page: Page, content = 'E2E bảo dưỡng'): Promise<void> {
  await page.getByTestId('inp_maintenanceContent').fill(content)
  await page.getByTestId('btn_luu_them').click()
  await expect(toast(page).filter({ hasText: 'Đã lưu thông tin bảo dưỡng' })).toBeVisible({ timeout: 40_000 })
}

/** Dựng nhanh: mở dialog từ danh sách và lưu "đang bảo dưỡng"; trả về số biên bản */
export async function startInProgress(page: Page, assetName: string, content?: string): Promise<string> {
  const so = await openMaintenanceDialog(page, assetName)
  await saveInProgress(page, content)
  return so
}

/** Dòng của tài sản trên tab Đang bảo dưỡng (đã lọc theo tên của mình) */
export async function rowInProgress(page: Page, assetName: string): Promise<Locator> {
  await gotoBaoTri(page, 'dang-bao-duong')
  await filterTab(page, assetName)
  const row = page.getByTestId('row_dang_bao_duong').filter({ hasText: assetName })
  await expect(row).toHaveCount(1, { timeout: 30_000 })
  return row
}

/** Hoàn thành bảo dưỡng (đơn) từ tab Đang bảo dưỡng với ngày mặc định (hôm nay) */
export async function completeFromTab(page: Page, assetName: string): Promise<void> {
  const row = await rowInProgress(page, assetName)
  await row.hover()
  await row.getByTestId('btn_hoan_thanh_dang_bao_duong').click()
  await expect(page.getByTestId('dt_completionDate')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_luu').click()
  await expect(toast(page).filter({ hasText: 'Đã hoàn thành bảo dưỡng' })).toBeVisible({ timeout: 40_000 })
}

/** Dọn: hoàn thành mọi bản ghi đang bảo dưỡng của tài sản rồi xóa tài sản (chỉ tên của chính lần chạy) */
export async function cleanupMaintenance(page: Page, assetName: string): Promise<void> {
  for (let guard = 0; guard < 4; guard++) {
    await gotoBaoTri(page, 'dang-bao-duong')
    await filterTab(page, assetName)
    const row = page.getByTestId('row_dang_bao_duong').filter({ hasText: assetName })
    await page.waitForTimeout(800) // chờ lưới vẽ lại sau phản hồi
    if ((await row.count()) === 0) break
    await row.first().hover()
    await row.first().getByTestId('btn_hoan_thanh_dang_bao_duong').click()
    await expect(page.getByTestId('dt_completionDate')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('dt_completionDate')).toBeHidden({ timeout: 40_000 })
  }
  await deleteAllByName(page, assetName)
}
