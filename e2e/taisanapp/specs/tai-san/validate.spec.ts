import { test, expect } from '@playwright/test'
import {
  createAsset, deleteAssetByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickAssetType, runCode, submitAndGetOutcome, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > dialog Thêm: VALIDATE (tầng 3). Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: VLD-01..06 (bỏ trống từng ô bắt buộc), VLD-10 (trùng serial), VLD-12 (SL 0, giả định), VLD-14 (tên 256 ký tự, giả định), VLD-15 (HTML).
 * Lỗi validate hiện ở cả toast gộp "Vui lòng kiểm tra lại thông tin" lẫn inline dưới ô: toast scope [data-title], inline bắt theo text.
 * Dữ liệu E2E-<runId>-*, dọn qua UI ở afterAll.
 */
const REQUIRED: Array<{ id: string; skip: 'name' | 'type' | 'department' | 'person' | 'location'; msg: string }> = [
  { id: 'VLD-01', skip: 'name', msg: 'Vui lòng nhập tên tài sản' },
  { id: 'VLD-02', skip: 'type', msg: 'Vui lòng chọn loại tài sản' },
  { id: 'VLD-03', skip: 'person', msg: 'Vui lòng chọn người quản lý' },
  { id: 'VLD-04', skip: 'department', msg: 'Vui lòng chọn đơn vị quản lý' },
  { id: 'VLD-05', skip: 'location', msg: 'Vui lòng chọn vị trí tài sản' },
]
const created: string[] = []

test.describe('Validate form Thêm tài sản', () => {
  for (const c of REQUIRED) {
    test(`${c.id}: bỏ trống ${c.skip} → báo "${c.msg}", dialog giữ mở`, async ({ page }) => {
      await gotoDanhSachTaiSan(page)
      await openAddDialog(page)
      await fillRequired(page, runCode(c.id), { skip: [c.skip] })
      await page.getByTestId('btn_tao_tai_san').click()
      await expect(toast(page).filter({ hasText: 'Vui lòng kiểm tra lại thông tin' })).toBeVisible()
      await expect(page.getByText(c.msg, { exact: true }).first()).toBeVisible()
      await expect(page.getByTestId('inp_assetName')).toBeVisible()
    })
  }

  test('VLD-10: trùng Số serial cùng loại theo mã → lỗi tại ô serial, không tạo bản ghi thứ 2', async ({ page }) => {
    const nameA = runCode('VLD10-A')
    const nameB = runCode('VLD10-B')
    const serial = runCode('SN-DUP')
    created.push(nameA)
    await createAsset(page, nameA, { serial })

    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'code')
    // cùng loại với A: danh sách loại sắp xếp ổn định nên dòng đầu theo mã giống nhau giữa 2 lần chọn
    await fillRequired(page, nameB, { skip: ['type'] })
    await page.getByTestId('inp_serialNumber').fill(` ${serial.toLowerCase()} `)
    await page.getByTestId('btn_tao_tai_san').click()
    await expect(toast(page).filter({ hasText: /đã tồn tại/ })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('inp_assetName')).toBeVisible()
    await page.getByTestId('btn_huy').click()
    await page.getByTestId('i_tim_kiem').fill(nameB)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: nameB })).toHaveCount(0, { timeout: 15_000 })
  })

  test('VLD-12 [Giả định]: Số lượng 0 (loại theo số lượng) phải bị chặn hoặc báo rõ', async ({ page }) => {
    const name = runCode('VLD12')
    created.push(name)
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name, { method: 'quantity' })
    await page.getByTestId('inp_quantity').fill('0')
    // Kỳ vọng giả định: bị chặn (dialog giữ mở, không toast thành công). Thực tế theo code: FE không chặn, BE đổi 0 thành 1.
    const createdOk = await submitAndGetOutcome(page)
    expect(createdOk, 'Số lượng 0 đã được tạo thành công (không bị chặn)').toBe(false)
  })

  test('VLD-14 [Giả định]: Tên 256 ký tự phải bị chặn hoặc báo giới hạn độ dài', async ({ page }) => {
    const name = 'T'.repeat(256)
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    created.push(name)
    await fillRequired(page, name)
    const createdOk = await submitAndGetOutcome(page)
    expect(createdOk, 'Tên 256 ký tự đã được tạo thành công (không có giới hạn độ dài)').toBe(false)
  })

  test('VLD-15: Tên chứa HTML/script không chạy script, hiển thị dạng text', async ({ page }) => {
    const tag = runCode('VLD15')
    const name = `${tag}-<b>X</b><img src=x onerror=window.__xss=1>`
    created.push(name)
    let dialogs = 0
    page.on('dialog', d => { dialogs++; void d.dismiss() })
    await createAsset(page, name)
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(tag)
    const row = page.getByTestId('row_tai_san').filter({ hasText: tag })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await expect(row).toContainText('<b>X</b>')
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
    expect(dialogs).toBe(0)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const name of created) {
      const key = name.length > 60 ? name.slice(0, 60) : name
      await deleteAssetByName(page, key.replace(/<.*$/, '')).catch(() => undefined)
    }
    await ctx.close()
  })
})
