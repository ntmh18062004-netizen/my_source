import { test, expect, type Page } from '@playwright/test'
import {
  QTSD_ROUTE, createAsset, deleteAllByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickCombo, rowAction, runCode, searchAsset,
  submitAndGetOutcome, submitCreate, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: NGHIỆP VỤ tạo tài sản (tầng 4) + dòng sổ ở Quá trình sử dụng (tầng 5).
 * Route /#/tai-san/tai-san/danh-sach-tai-san, /#/tai-san/tai-san/qua-trinh-su-dung.
 * Case: NVU-01..04, 06, 07, 11, 12, 13, 14; QTSD-01, QTSD-02. (NVU-05/08/09/10, QTSD-03: them-tai-san-cap-phat.spec.ts)
 * Ghi chú [Giả định]: NVU-04 (mã trùng nhập tay), NVU-12 (xóa tài sản đã cấp phát).
 * Dữ liệu E2E-<runId>-*, dọn qua UI (deleteAllByName) ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

/** Tạo tài sản kèm "Đã cấp phát" cho nhân viên (hoặc phòng ban) qua UI */
async function createAllocated(page: Page, name: string, opts: { scope?: 'nhanVien' | 'phongBan'; method?: 'code' | 'quantity'; quantity?: number } = {}): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
  await fillRequired(page, name, { method: opts.method })
  if (opts.quantity) await page.getByTestId('inp_quantity').fill(String(opts.quantity))
  await page.getByTestId('chk_daCapPhatNgay').check()
  await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
  if (opts.scope === 'phongBan') {
    await page.getByTestId('r_usageScope_phongBan').check()
    await pickCombo(page, 'cmb_usingDepartmentId')
  } else {
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
  }
  await submitCreate(page)
}

test.describe('Nghiệp vụ tạo tài sản', () => {
  test('NVU-01: theo mã, không cấp phát → Chưa sử dụng, SL 1', async ({ page }) => {
    const name = nm('NVU01')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Chưa sử dụng')
  })

  test('NVU-02: theo số lượng 6 → SL 6, Chưa sử dụng', async ({ page }) => {
    const name = nm('NVU02')
    await createAsset(page, name, { method: 'quantity', quantity: 6 })
    const row = await searchAsset(page, name)
    await expect(row).toContainText('6')
    await expect(row).toContainText('Chưa sử dụng')
  })

  test('NVU-03: tạo liên tiếp 3 tài sản → 3 mã khác nhau', async ({ page }) => {
    const tag = runCode('NVU03')
    names.push(tag)
    for (const i of [1, 2, 3]) await createAsset(page, `${tag}-${i}`)
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(tag)
    const rows = page.getByTestId('row_tai_san').filter({ hasText: tag })
    await expect(rows).toHaveCount(3, { timeout: 20_000 })
    const codes = await rows.getByTestId('lnk_asset_code').allTextContents()
    expect(new Set(codes.map(c => c.trim())).size).toBe(3)
  })

  test('NVU-03b: mã gợi ý của lần mở form kế tiếp KHÁC mã vừa dùng (không gợi ý lại mã đã có)', async ({ page }) => {
    const name = nm('NVU03B')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    const used = ((await row.getByTestId('lnk_asset_code').textContent()) ?? '').trim()
    await openAddDialog(page)
    await expect(page.getByTestId('inp_assetCode'), `Mã gợi ý trùng mã vừa dùng ${used}`).not.toHaveValue(used)
  })

  test('NVU-04 [Giả định]: nhập tay Mã tài sản đã tồn tại phải báo trùng (không âm thầm đổi mã)', async ({ page }) => {
    const nameA = nm('NVU04-A')
    const nameB = nm('NVU04-B')
    await createAsset(page, nameA)
    const rowA = await searchAsset(page, nameA)
    const codeA = ((await rowA.getByTestId('lnk_asset_code').textContent()) ?? '').trim()

    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, nameB)
    await page.getByTestId('inp_assetCode').fill(codeA)
    const ok = await submitAndGetOutcome(page)
    expect(ok, `Mã ${codeA} bị trùng nhưng tài sản vẫn được tạo thành công (BE tự đổi mã, không báo)`).toBe(false)
  })

  test('NVU-06: cấp phát cho PHÒNG BAN → Đang sử dụng', async ({ page }) => {
    const name = nm('NVU06')
    await createAllocated(page, name, { scope: 'phongBan' })
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Đang sử dụng')
  })

  test('NVU-07: theo số lượng 4 kèm cấp phát → cấp đủ 4, Đang sử dụng', async ({ page }) => {
    const name = nm('NVU07')
    await createAllocated(page, name, { method: 'quantity', quantity: 4 })
    const row = await searchAsset(page, name)
    await expect(row).toContainText('Đang sử dụng')
    await expect(row).toContainText('4')
    await expect(row).not.toContainText('Chưa sử dụng')
  })

  test('NVU-11: xóa tài sản (xóa mềm) → biến khỏi lưới', async ({ page }) => {
    const name = nm('NVU11')
    await createAsset(page, name)
    const row = await searchAsset(page, name)
    await rowAction(page, row, 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 20_000 })
  })

  test('NVU-12 [Giả định]: xóa tài sản ĐÃ CẤP PHÁT phải bị chặn hoặc cảnh báo', async ({ page }) => {
    const name = nm('NVU12')
    await createAllocated(page, name)
    const row = await searchAsset(page, name) // chỉ khớp đúng tên của mình
    const deleteResp = page.waitForResponse(r => r.request().method() === 'DELETE', { timeout: 20_000 })
    await rowAction(page, row, 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    const res = await deleteResp
    const body = (await res.json()) as { success?: boolean }
    // Kỳ vọng giả định: BE chặn (success=false). Thực tế: xóa mềm thành công kèm toast "Đã xóa 1 tài sản".
    expect(body.success, 'Tài sản đã cấp phát vẫn bị xóa thành công (không chặn, không cảnh báo)').toBe(false)
  })

  test('NVU-13: bấm Tạo tài sản 2 lần nhanh → chỉ 1 tài sản', async ({ page }) => {
    const name = nm('NVU13')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('btn_tao_tai_san').dblclick()
    await expect(page.getByTestId('inp_assetName')).toBeHidden({ timeout: 25_000 })
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(1, { timeout: 20_000 })
    await page.waitForResponse(r => r.url().includes('/assets') && r.request().method() === 'GET', { timeout: 5_000 }).catch(() => undefined)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(1)
  })

  test('NVU-14: F5 giữa lúc nhập form → không tạo tài sản', async ({ page }) => {
    const name = runCode('NVU14-F5')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await page.getByTestId('inp_assetName').fill(name)
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible()
    await page.getByTestId('i_tim_kiem').fill(name)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 })
  })

  test('QTSD-01/02: tài sản mới sinh đúng 1 dòng "Ghi tăng"; SL theo số lượng khớp', async ({ page }) => {
    const nameMa = nm('QTSD01')
    const nameSl = nm('QTSD02')
    await createAsset(page, nameMa)
    await createAsset(page, nameSl, { method: 'quantity', quantity: 6 })
    for (const [name, qty] of [[nameMa, '1'], [nameSl, '6']] as const) {
      await page.goto(QTSD_ROUTE)
      await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
      const rows = page.getByTestId('row_bien_ban').filter({ hasText: name })
      await expect(rows).toHaveCount(1, { timeout: 20_000 })
      await expect(rows.first()).toContainText('Ghi tăng')
      await expect(rows.first()).toContainText('Chưa sử dụng')
      await expect(rows.first()).toContainText(qty)
    }
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})

// Giữ import `toast` dùng cho các case mở rộng
void toast
