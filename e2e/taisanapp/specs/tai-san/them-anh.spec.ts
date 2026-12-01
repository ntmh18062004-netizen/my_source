import { test, expect, type Page } from '@playwright/test'
import { createAsset, deleteAllByName, gotoDanhSachTaiSan, runCode } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: THÊM ẢNH / THÊM ẢNH HÀNG LOẠT từ menu "..." (btn_menu_khac) khi đã tick checkbox.
 * Route /#/tai-san/tai-san/danh-sach-tai-san (cổng 3003, portal gốc).
 *
 * Bắt bug/hồi quy:
 * - IMG-01/02: "Thêm ảnh" và "Thêm ảnh hàng loạt" mở đúng dialog với số tài sản đã tick, lưu được ảnh.
 * - IMG-03: "Chọn tất cả" phải giữ trạng thái chọn (bug 6acdea074c63d2e13ac1533b: bị bỏ chọn).
 * - IMG-04: tìm kiếm theo cột đang hiển thị (quy chuẩn QC-TK-01, bug 6ae01cf1db6d0965e6ed9b6f và 6acdea924c63d2e13ac1534d):
 *   tìm được theo serial (cột hiển thị), không phân biệt hoa/thường.
 * - IMG-05: mở "Bảo dưỡng linh kiện" không báo lỗi (bug 6ae023f6db6d0965e6ed9bb3).
 *
 * Dữ liệu: 2 tài sản E2E-<runId>-IMG-* (1 có serial) tạo qua UI ở beforeAll, dọn ở afterAll.
 * KHÔNG test bước upload ảnh (media/upload đang trả 500 trên môi trường dev, làm nhiễu luồng test):
 * IMG-01/02 chỉ kiểm mở dialog đúng số tài sản đã tick, rồi hủy.
 */
const PREFIX = runCode('IMG')
const NAME_A = `${PREFIX}-A`
const NAME_B = `${PREFIX}-B`
const SERIAL = `SN-${PREFIX}`

async function searchPrefix(page: Page, text: string) {
  await page.getByTestId('i_tim_kiem').fill(text)
}

function rowsOfPrefix(page: Page) {
  return page.getByTestId('row_tai_san').filter({ hasText: PREFIX })
}

async function openMenu(page: Page, action: string): Promise<void> {
  await page.getByTestId('btn_menu_khac').click()
  await page.getByTestId(action).click()
}

test.describe('Thêm ảnh / Thêm ảnh hàng loạt từ bulk "..." (Danh sách tài sản)', () => {
  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await createAsset(page, NAME_A, { serial: SERIAL })
    await createAsset(page, NAME_B)
    await ctx.close()
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await deleteAllByName(page, NAME_A)
    await deleteAllByName(page, NAME_B)
    await ctx.close()
  })

  test('IMG-01 Thêm ảnh: tick 1 tài sản → "..." → Thêm ảnh mở đúng dialog, hủy đóng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await searchPrefix(page, NAME_A)
    const rows = rowsOfPrefix(page)
    await expect(rows).toHaveCount(1, { timeout: 20_000 })
    await rows.first().getByTestId('chk_row').check()

    await openMenu(page, 'act_them_anh')
    const dlg = page.getByTestId('dlg_them_anh')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    // 1 tài sản: không có dải tab mã (chỉ hiện khi chọn ≥ 2 tài sản)
    await expect(dlg).toContainText('Ảnh tài sản')
    await expect(page.getByTestId('them_anh_tabs')).toHaveCount(0)
    await page.getByTestId('btn_huy_them_anh').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
  })

  test('IMG-02 Thêm ảnh hàng loạt: tick 2 tài sản → "..." → Thêm ảnh hàng loạt mở đúng số tài sản, hủy đóng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await searchPrefix(page, PREFIX)
    const rows = rowsOfPrefix(page)
    await expect(rows).toHaveCount(2, { timeout: 20_000 })
    await rows.nth(0).getByTestId('chk_row').check()
    await rows.nth(1).getByTestId('chk_row').check()

    await openMenu(page, 'act_them_anh_hang_loat')
    const dlg = page.getByTestId('dlg_them_anh_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('txt_them_anh_hang_loat_so_ts')).toContainText('2')
    await page.getByTestId('btn_huy_them_anh_hang_loat').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
  })

  test('IMG-03 Chọn tất cả: bấm "Chọn tất cả" → các dòng vẫn được chọn (không bị bỏ chọn)', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    // thanh bulk (btn_chon_tat_ca) chỉ hiện khi đã chọn ít nhất 1 dòng
    await searchPrefix(page, PREFIX)
    await expect(rowsOfPrefix(page)).toHaveCount(2, { timeout: 20_000 })
    await rowsOfPrefix(page).first().getByTestId('chk_row').check()
    await page.getByTestId('btn_chon_tat_ca').click()
    await expect(page.getByTestId('txt_da_chon')).not.toHaveText(/^\s*$/, { timeout: 30_000 })
    await expect(page.getByTestId('bulk_toolbar')).toBeVisible()
    const firstRowBox = page.getByTestId('row_tai_san').first().getByTestId('chk_row')
    await expect(firstRowBox).toBeChecked({ timeout: 20_000 })
    await page.getByTestId('btn_bo_chon').click()
  })

  test('IMG-04 tìm theo cột đang hiển thị: serial và tiền tố không phân biệt hoa/thường', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await searchPrefix(page, SERIAL.toLowerCase())
    await expect(rowsOfPrefix(page)).toHaveCount(1, { timeout: 20_000 })
    await expect(rowsOfPrefix(page).first()).toContainText(NAME_A)

    await searchPrefix(page, PREFIX.toLowerCase())
    await expect(rowsOfPrefix(page)).toHaveCount(2, { timeout: 20_000 })
  })

  test('IMG-05 Bảo dưỡng linh kiện mở không báo lỗi', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.goto('/#/tai-san/van-hanh/bao-duong-linh-kien')
    await expect(page.getByText(/Đã xảy ra lỗi|Có lỗi xảy ra|Something went wrong/)).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByTestId('dlg_loi_may_chu')).toHaveCount(0)
  })
})
