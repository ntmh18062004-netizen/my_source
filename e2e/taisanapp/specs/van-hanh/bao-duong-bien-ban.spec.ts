import { test, expect, type Page } from '@playwright/test'
import { cleanupMaintenance, gotoBaoTri, startInProgress } from '../../helpers/bao-duong'
import { createAsset, gotoDanhSachTaiSan, runCode, searchAsset, toast } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản > tab Biên bản + Quá trình sử dụng + In văn bản (luồng 2).
 * Routes: /#/tai-san/van-hanh/bao-tri (tab Biên bản), /#/tai-san/tai-san/qua-trinh-su-dung.
 * Case: BDB-01, 04..10, BDD-12. Dữ liệu E2E-<runId>-BB*: hoàn thành bảo dưỡng rồi xóa qua UI ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}
const SEARCH_BB = /Tìm kiếm theo tên tài sản/

async function bienBanRows(page: Page, keyword: string) {
  await gotoBaoTri(page, 'bien-ban')
  await page.getByPlaceholder(SEARCH_BB).fill(keyword)
  return page.getByTestId('row_bien_ban').filter({ hasText: keyword })
}

test.describe('Biên bản bảo dưỡng', () => {
  test('BDB-01: tab Biên bản chỉ có nghiệp vụ Bảo dưỡng / Hoàn thành bảo dưỡng', async ({ page }) => {
    await gotoBaoTri(page, 'bien-ban')
    await expect(page.getByTestId('row_bien_ban').first()).toBeVisible({ timeout: 30_000 })
    const texts = await page.getByTestId('row_bien_ban').allTextContents()
    expect(texts.length).toBeGreaterThan(0)
    const other = texts.filter(t => !/bảo dưỡng/i.test(t))
    expect(other, `Dòng không phải Bảo dưỡng/Hoàn thành bảo dưỡng: ${other.slice(0, 2).join(' | ')}`).toHaveLength(0)
  })

  test('BDB-04/05/06/07: xem biên bản, số biên bản khóa khi sửa, sửa nội dung không đổi tình trạng, không có nút Xóa', async ({ page }) => {
    test.setTimeout(300_000) // tạo tài sản + bắt đầu bảo dưỡng + 3 lần nạp tab, vượt mặc định
    const name = nm('BB04')
    await createAsset(page, name)
    const so = await startInProgress(page, name, 'E2E nội dung gốc')
    let rows = await bienBanRows(page, name)
    await expect(rows).toHaveCount(1, { timeout: 25_000 })
    // BDB-07: không có nút xóa
    await rows.first().hover()
    await expect(rows.first().locator('[data-qa^="btn_xoa"]')).toHaveCount(0)
    // BDB-04: xem
    await rows.first().getByTestId('lnk_so_bien_ban').click()
    await expect(page.getByTestId('inp_recordCode')).toHaveValue(so, { timeout: 20_000 })
    // Dialog Xem không đóng bằng Esc và nút Đóng không có data-qa ổn định: nạp lại trang để sang bước Sửa
    await page.reload()
    // BDB-05/06: sửa
    rows = await bienBanRows(page, name)
    await expect(rows).toHaveCount(1, { timeout: 25_000 })
    await rows.first().hover()
    await rows.first().getByTestId('btn_sua_bien_ban').click()
    await expect(page.getByTestId('inp_recordCode')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('inp_recordCode'), 'Số biên bản đã ghi sổ phải khóa khi sửa').toBeDisabled()
    // Theo thiết kế (lockRecordedFields): "Nội dung bảo dưỡng" và "Đã hoàn thành" bị khóa khi sửa; "Mô tả chi tiết" vẫn sửa được
    await expect(page.getByTestId('inp_maintenanceContent')).toBeDisabled()
    await page.getByTestId('ta_detailDescription').fill('E2E mô tả đã sửa', { timeout: 20_000 })
    // Dialog sửa biên bản chỉ có nút "Lưu" (btn_luu); "Lưu & Thêm" chỉ có khi ghi nhận mới
    await expect(page.getByTestId('btn_luu'), 'Nút Lưu của dialog sửa biên bản phải bấm được').toBeEnabled({ timeout: 30_000 })
    await page.getByTestId('btn_luu').click({ timeout: 20_000 })
    await expect(page.getByTestId('inp_recordCode')).toBeHidden({ timeout: 30_000 })
    // tình trạng tài sản và số dòng sổ không đổi
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Đang bảo dưỡng')
    rows = await bienBanRows(page, name)
    await expect(rows).toHaveCount(1, { timeout: 25_000 })
  })

  test('BDB-08: trang Quá trình sử dụng có dòng Bảo dưỡng cùng số biên bản', async ({ page }) => {
    const name = nm('BB08')
    await createAsset(page, name)
    const so = await startInProgress(page, name)
    await page.goto('/#/tai-san/tai-san/qua-trinh-su-dung')
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: name })
    await expect(rows).toHaveCount(2, { timeout: 25_000 }) // Ghi tăng + Bảo dưỡng
    await expect(rows.filter({ hasText: 'Bảo dưỡng' })).toContainText(so)
  })

  test('BDB-09: số BD- gợi ý của dialog hàng loạt không tăng khi mở lại', async ({ page }) => {
    const tag = nm('BB09')
    await createAsset(page, tag)
    const open = async (): Promise<string> => {
      await gotoDanhSachTaiSan(page)
      const row = await searchAsset(page, tag)
      await row.getByTestId('chk_row').click()
      await page.getByTestId('btn_menu_khac').click()
      await page.getByTestId('act_bao_duong').click()
      const code = page.getByTestId('dialog_bao_duong_tai_san_hang_loat').getByTestId('inp_recordCode')
      await expect(code).toHaveValue(/^BD-/, { timeout: 20_000 })
      const v = await code.inputValue()
      await page.getByTestId('btn_huy').click()
      await expect(page.getByTestId('dialog_bao_duong_tai_san_hang_loat')).toBeHidden()
      return v
    }
    const first = await open()
    const second = await open()
    expect(second, 'Mở lại dialog thì số gợi ý phải giữ nguyên (xem trước, không tăng bộ đếm)').toBe(first)
  })

  test('BDD-12/BDB-10: In văn bản mở dialog Tạo văn bản (tab Đang bảo dưỡng và tab Biên bản)', async ({ page }) => {
    const name = nm('BB10')
    await createAsset(page, name)
    await startInProgress(page, name)
    // tab Đang bảo dưỡng
    await gotoBaoTri(page, 'dang-bao-duong')
    const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(name)), { timeout: 15_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(name)
    await resp
    const r2 = page.getByTestId('row_dang_bao_duong').filter({ hasText: name })
    await expect(r2).toHaveCount(1, { timeout: 25_000 })
    await r2.getByTestId('chk_row').click()
    await page.getByTestId('btn_in_van_ban_bao_tri_nhieu').click()
    await expect(page.getByTestId('btn_tao_van_ban')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_huy_tao_van_ban').click()
    // tab Biên bản
    const rows = await bienBanRows(page, name)
    await expect(rows).toHaveCount(1, { timeout: 25_000 })
    await rows.first().getByTestId('chk_row_bien_ban').click()
    // tab Biên bản dùng dialog "In biên bản" (nút In + Tải về), không còn "Tạo văn bản"
    await page.getByTestId('btn_in_van_ban_bien_ban').click()
    await expect(page.getByTestId('btn_in_van_ban')).toBeVisible({ timeout: 20_000 })
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(1_200_000)
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await cleanupMaintenance(page, n).catch(() => undefined)
    await ctx.close()
  })
})

void toast
