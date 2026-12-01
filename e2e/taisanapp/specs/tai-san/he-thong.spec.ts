import { test, expect } from '@playwright/test'
import {
  LIST_ROUTE, QTSD_ROUTE, createAsset, deleteAllByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickCombo, rowAction, runCode, searchAsset,
  submitCreate, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp: HỆ THỐNG (tầng 6) + QUÁ TRÌNH SỬ DỤNG bổ sung (tầng 5). Routes /#/tai-san/tai-san/danh-sach-tai-san, /#/tai-san/tai-san/qua-trinh-su-dung.
 * Case: HT-01 (không lỗi console/request 4xx-5xx), HT-02 (F5), HT-03 (chưa đăng nhập), QTSD-04 (chi tiết khớp sổ), QTSD-06 (lọc trang sổ),
 * QTSD-07 (tài sản đã xóa [giả định]), QTSD-08 (xóa/sửa dòng sổ chưa phát triển).
 * Chưa phủ: HT-04 (cần tài khoản chỉ có quyền xem; pool không có), HT-05 (tooltip/clip: chưa có tiêu chí đo).
 * Dữ liệu E2E-<runId>-*, dọn qua UI ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}
const SEARCH = /Tìm kiếm theo tên tài sản/

test.describe('Hệ thống và Quá trình sử dụng', () => {
  test('HT-01: mở trang không có lỗi JS và không request 4xx/5xx', async ({ page }) => {
    const jsErrors: string[] = []
    const bad: string[] = []
    page.on('pageerror', e => jsErrors.push(e.message))
    page.on('response', r => {
      if (r.status() >= 400 && r.url().includes('/api/')) bad.push(`${r.status()} ${r.request().method()} ${r.url().split('/api/')[1]?.slice(0, 80)}`)
    })
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    expect(jsErrors, `Lỗi JS: ${jsErrors.join(' | ')}`).toEqual([])
    expect(bad, `Request lỗi: ${bad.join(' | ')}`).toEqual([])
  })

  test('HT-02: F5 giữ đúng trang danh sách và vẫn đăng nhập', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
    expect(page.url()).toContain('danh-sach-tai-san')
  })

  test('HT-03: chưa đăng nhập vào thẳng URL → chuyển về trang đăng nhập', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } })
    const page = await ctx.newPage()
    await page.goto(LIST_ROUTE)
    await expect(page).toHaveURL(/auth\/login/, { timeout: 20_000 })
    await ctx.close()
  })

  test('QTSD-04: bảng Quá trình sử dụng trong chi tiết khớp trang sổ (Cấp phát + Ghi tăng)', async ({ page }) => {
    const name = nm('QTSD04')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    const bb = await page.getByTestId('inp_allocationRecordNumber').inputValue()
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
    await submitCreate(page)

    const row = await searchAsset(page, name)
    await row.getByTestId('lnk_asset_code').click()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('dialog_nav').getByTestId('nav_qua-trinh-su-dung').click()
    const table = page.getByTestId('tbl_qua_trinh_su_dung')
    await expect(table).toBeVisible({ timeout: 15_000 })
    await expect(table).toContainText('Cấp phát')
    await expect(table).toContainText('Ghi tăng')
    await expect(table).toContainText(bb)
  })

  test('QTSD-06: lọc trang sổ theo Số biên bản và theo tên', async ({ page }) => {
    const name = nm('QTSD06')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    const bb = await page.getByTestId('inp_allocationRecordNumber').inputValue()
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
    await submitCreate(page)

    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(SEARCH).fill(bb)
    await expect(page.getByTestId('row_bien_ban').filter({ hasText: bb }).first()).toBeVisible({ timeout: 20_000 })
    await page.getByPlaceholder(SEARCH).fill(name)
    await expect(page.getByTestId('row_bien_ban').filter({ hasText: name })).toHaveCount(2, { timeout: 20_000 })
    await page.getByPlaceholder(SEARCH).fill('')
    await expect(page.getByTestId('row_bien_ban').first()).toBeVisible()
  })

  test('QTSD-07 [Giả định]: tài sản đã xóa không còn dòng ở trang sổ', async ({ page }) => {
    const name = nm('QTSD07')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    const del = page.waitForResponse(r => r.request().method() === 'DELETE', { timeout: 20_000 })
    await rowAction(page, row, 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    await del
    await page.goto(QTSD_ROUTE)
    const resp = page.waitForResponse(r => r.url().includes('/reports/asset-ledger') && r.url().includes(encodeURIComponent(name)), { timeout: 15_000 }).catch(() => null)
    await page.getByPlaceholder(SEARCH).fill(name)
    await resp
    await expect(page.getByText(/Tổng số:/)).toBeVisible()
    await expect(page.getByTestId('row_bien_ban').filter({ hasText: name }), 'Tài sản đã xóa vẫn còn dòng ở sổ Quá trình sử dụng').toHaveCount(0, { timeout: 10_000 })
  })

  test('QTSD-08: bấm Xóa dòng sổ của tài sản E2E → thông báo "đang phát triển", dòng sổ vẫn còn', async ({ page }) => {
    const name = nm('QTSD08')
    await createAsset(page, name)
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(SEARCH).fill(name)
    // Chỉ thao tác trên dòng sổ của tài sản do chính lần chạy này tạo
    const mine = page.getByTestId('row_bien_ban').filter({ hasText: name })
    await expect(mine).toHaveCount(1, { timeout: 20_000 })
    await mine.hover()
    await mine.getByTestId('btn_xoa_bien_ban').click({ timeout: 8_000 })
    await expect(toast(page).filter({ hasText: /đang phát triển/ })).toBeVisible({ timeout: 10_000 })
    await expect(mine).toHaveCount(1)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})
