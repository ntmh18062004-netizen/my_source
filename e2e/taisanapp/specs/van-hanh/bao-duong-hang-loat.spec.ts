import { test, expect, type Page } from '@playwright/test'
import { cleanupMaintenance, completeFromTab, filterTab, gotoBaoTri } from '../../helpers/bao-duong'
import { createAsset, gotoDanhSachTaiSan, runCode, searchAsset, toast, vnDate } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản: bảo dưỡng và hoàn thành HÀNG LOẠT (luồng 2).
 * Routes: /#/tai-san/tai-san/danh-sach-tai-san (tick dòng > Menu khác > Bảo dưỡng), /#/tai-san/van-hanh/bao-tri (tab Đang bảo dưỡng > Hoàn thành hàng loạt).
 * Case: BDD-06..11 (BDD-12 In văn bản: bao-duong-bien-ban.spec.ts). Mỗi test tự tạo cặp tài sản E2E-<runId>-HL*-A/B, dọn qua UI (hoàn thành bảo dưỡng rồi xóa) ở afterAll.
 */
const names: string[] = []
const pair = (tag: string): { tag: string; a: string; b: string } => {
  const t = runCode(tag)
  names.push(`${t}-A`, `${t}-B`)
  return { tag: t, a: `${t}-A`, b: `${t}-B` }
}

/** Tick các tài sản (theo tên đầy đủ) ở Danh sách rồi mở dialog Bảo dưỡng hàng loạt */
async function openBulkStart(page: Page, tag: string, picks: string[]): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(tag)), { timeout: 15_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(tag)
  await resp
  const rows = page.getByTestId('row_tai_san')
  await expect(rows.filter({ hasText: tag })).toHaveCount(2, { timeout: 20_000 })
  for (const n of picks) await rows.filter({ hasText: n }).getByTestId('chk_row').click()
  await expect(page.getByTestId('bulk_toolbar')).toBeVisible()
  await page.getByTestId('btn_menu_khac').click()
  await page.getByTestId('act_bao_duong').click()
  await expect(page.getByTestId('dialog_bao_duong_tai_san_hang_loat')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('dialog_bao_duong_tai_san_hang_loat').getByTestId('inp_recordCode')).toHaveValue(/^BD-/, { timeout: 20_000 })
}

test.describe('Bảo dưỡng hàng loạt', () => {
  test('BDD-06: bảo dưỡng hàng loạt 2 tài sản: cùng 1 số biên bản, cả hai vào tab Đang bảo dưỡng', async ({ page }) => {
    const p = pair('HL06')
    await createAsset(page, p.a)
    await createAsset(page, p.b)
    await openBulkStart(page, p.tag, [p.a, p.b])
    const dlg = page.getByTestId('dialog_bao_duong_tai_san_hang_loat')
    const so = await dlg.getByTestId('inp_recordCode').inputValue()
    await dlg.getByTestId('dt_maintenanceDate').fill(vnDate(0))
    await page.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    await gotoBaoTri(page, 'dang-bao-duong')
    await filterTab(page, p.tag)
    await expect(page.getByTestId('row_dang_bao_duong').filter({ hasText: p.tag })).toHaveCount(2, { timeout: 30_000 })
    await gotoBaoTri(page, 'bien-ban')
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(p.tag)
    const bb = page.getByTestId('row_bien_ban').filter({ hasText: p.tag })
    await expect(bb).toHaveCount(2, { timeout: 25_000 })
    for (const r of await bb.all()) await expect(r).toContainText(so)
  })

  test('BDD-07/08: hàng loạt: bỏ trống ngày và không còn tài sản nào → báo bắt buộc', async ({ page }) => {
    const p = pair('HL07')
    await createAsset(page, p.a)
    await createAsset(page, p.b)
    await openBulkStart(page, p.tag, [p.a])
    const dlg = page.getByTestId('dialog_bao_duong_tai_san_hang_loat')
    await dlg.getByTestId('dt_maintenanceDate').fill('')
    await dlg.getByTestId('dt_maintenanceDate').blur()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText('Ngày bảo dưỡng là bắt buộc').first()).toBeVisible({ timeout: 10_000 })
    await dlg.getByTestId('dt_maintenanceDate').fill(vnDate(0))
    const rowA = dlg.locator('[data-qa^="row_tai_san"]').first()
    await rowA.hover()
    await dlg.getByTestId('btn_xoa_row_ts_hl').first().click()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText('Vui lòng chọn ít nhất 1 tài sản').first()).toBeVisible({ timeout: 10_000 })
  })

  test('BDD-09 [Giả định]: chọn lẫn tài sản đang bảo dưỡng và tài sản mới: phải mở dialog (dòng lỗi giữ lại) hoặc báo rõ lý do', async ({ page }) => {
    const p = pair('HL09')
    await createAsset(page, p.a)
    await createAsset(page, p.b)
    // A bảo dưỡng trước (hàng loạt 1 tài sản) để A đang bảo dưỡng sẵn
    await openBulkStart(page, p.tag, [p.a])
    await page.getByTestId('dialog_bao_duong_tai_san_hang_loat').getByTestId('dt_maintenanceDate').fill(vnDate(0))
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('dialog_bao_duong_tai_san_hang_loat')).toBeHidden({ timeout: 30_000 })
    // Chọn cả A (đang bảo dưỡng) và B (mới) rồi Bảo dưỡng
    await gotoDanhSachTaiSan(page)
    const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(p.tag)), { timeout: 15_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(p.tag)
    await resp
    const rows = page.getByTestId('row_tai_san')
    await expect(rows.filter({ hasText: p.tag })).toHaveCount(2, { timeout: 20_000 })
    for (const n of [p.a, p.b]) await rows.filter({ hasText: n }).getByTestId('chk_row').click()
    await page.getByTestId('btn_menu_khac').click()
    const item = page.getByTestId('act_bao_duong')
    const disabled = await item.evaluate(e => (e as HTMLElement).getAttribute('aria-disabled') === 'true' || (e as HTMLButtonElement).disabled || (e as HTMLElement).hasAttribute('data-disabled'))
    await item.click({ force: true })
    const dialog = page.getByTestId('dialog_bao_duong_tai_san_hang_loat')
    const reason = page.getByText(/đang được bảo dưỡng|Kế hoạch đang|không thể|Chỉ được phép bảo dưỡng|không đủ điều kiện/i).first()
    await expect(dialog.or(reason), `Bảo dưỡng hàng loạt không mở dialog và không báo lý do (mục menu disabled=${disabled})`).toBeVisible({ timeout: 10_000 })
  })

  test('BDD-10/11: hoàn thành hàng loạt: bắt buộc ngày; hoàn thành thì cả hai về tình trạng cũ', async ({ page }) => {
    const p = pair('HL10')
    await createAsset(page, p.a)
    await createAsset(page, p.b)
    await openBulkStart(page, p.tag, [p.a, p.b])
    const start = page.getByTestId('dialog_bao_duong_tai_san_hang_loat')
    await start.getByTestId('dt_maintenanceDate').fill(vnDate(0))
    await page.getByTestId('btn_luu').click()
    await expect(start).toBeHidden({ timeout: 30_000 })

    await gotoBaoTri(page, 'dang-bao-duong')
    await filterTab(page, p.tag)
    const rows = page.getByTestId('row_dang_bao_duong').filter({ hasText: p.tag })
    await expect(rows).toHaveCount(2, { timeout: 30_000 })
    for (const r of await rows.all()) await r.getByTestId('chk_row').click()
    await page.getByTestId('btn_hoan_thanh_bd_hang_loat').click()
    const dlg = page.getByTestId('dialog_hoan_thanh_bao_duong_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    // BDD-11: thiếu ngày
    await dlg.getByTestId('dt_completionDate').fill('')
    await dlg.getByTestId('dt_completionDate').blur()
    await dlg.getByTestId('dt_warehouseDate').fill('')
    await dlg.getByTestId('dt_warehouseDate').blur()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByText('Ngày hoàn thành là bắt buộc').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Ngày đưa vào sử dụng lại là bắt buộc').first()).toBeVisible()
    // BDD-10: điền ngày và hoàn thành
    await dlg.getByTestId('dt_completionDate').fill(vnDate(0))
    await dlg.getByTestId('dt_warehouseDate').fill(vnDate(0))
    await page.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    await expect(toast(page).filter({ hasText: 'Đã hoàn thành bảo dưỡng hàng loạt' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_dang_bao_duong').filter({ hasText: p.tag })).toHaveCount(0, { timeout: 20_000 })
    await gotoDanhSachTaiSan(page)
    const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(p.tag)), { timeout: 15_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(p.tag)
    await resp
    const list = page.getByTestId('row_tai_san').filter({ hasText: p.tag })
    await expect(list).toHaveCount(2, { timeout: 20_000 })
    for (const r of await list.all()) await expect(r).toContainText('Chưa sử dụng')
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(1_200_000)
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await cleanupMaintenance(page, n).catch(() => undefined)
    await ctx.close()
  })
})

void completeFromTab
void searchAsset
