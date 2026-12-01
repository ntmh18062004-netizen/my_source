import { test, expect, type Page } from '@playwright/test'
import { RUN_ID, createAsset, deleteAssetByName, gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * Bảng "Hoàn thành sửa chữa" (tài sản theo SỐ LƯỢNG): tick/bỏ tick dòng không đổi chiều cao dòng và độ rộng
 * (nc-ui-co-dinh-bang-nhap-lieu, Bước 3/6). Tự dựng dữ liệu E2E-<runId>-HTSC (SL 3 -> hỏng 2 -> sửa chữa 1),
 * đo ở dialog Hoàn thành rồi hoàn thành thật + xóa tài sản. Chạy tiếp: HTSC_RUN_ID=<runId> (tài sản đã tạo, bỏ qua bước tạo).
 */
const RESUME = process.env.HTSC_RUN_ID
const NAME = `E2E-${RESUME ?? RUN_ID}-HTSC`
const SEC = 'sec_tai_san_hoan_thanh_sua_chua'

test.describe.configure({ mode: 'serial' })

async function measure(page: Page) {
  return page.evaluate(s => {
    const root = document.querySelector(`[data-qa="${s}"]`)!
    const tr = root.querySelector('tbody tr') as HTMLElement
    const table = root.querySelector('table') as HTMLElement
    const size = (e: Element) => {
      const b = e.getBoundingClientRect()
      return { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }
    }
    return { row: size(tr), table: size(table), cols: Array.from(root.querySelectorAll('thead th')).map(th => Math.round(th.getBoundingClientRect().width)) }
  }, SEC)
}

test('chuẩn bị 1: tạo tài sản theo số lượng và đánh dấu hỏng 2', async ({ page }) => {

  test.skip(process.env.HTSC_SKIP1 === '1', 'Đã đánh dấu hỏng ở lần chạy trước')
  test.setTimeout(300_000)
  if (!RESUME) await expect(async () => createAsset(page, NAME, { method: 'quantity', quantity: 3 })).toPass({ timeout: 120_000, intervals: [1_000] })
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('i_tim_kiem').fill(NAME)
  const row = page.getByTestId('row_tai_san').filter({ hasText: NAME })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  await row.getByTestId('chk_row').click()
  await page.getByTestId('btn_danh_dau_hong').click()
  const dlg = page.getByTestId('dlg_danh_dau_hong_hang_loat')
  await expect(dlg).toBeVisible()
  await dlg.locator('[data-qa^="inp_sl_hong_"]:not([data-qa$="_info_icon"])').first().fill('2')
  // Số gợi ý có thể trùng khi nhiều phiên test chạy song song -> dùng số riêng của lần chạy
  await dlg.getByTestId('inp_so_bien_ban').fill(`DDH-${RESUME ?? RUN_ID}`)
  await dlg.getByTestId('btn_luu_ddh_hl').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })
})

test('chuẩn bị 1b: đánh dấu hỏng nốt 1 chiếc còn lại (cả 3 cùng nhóm "Đã hỏng")', async ({ page }) => {
  // Tài sản có 2 nhóm (chưa sử dụng + đã hỏng) thì BE bắt chọn lô khi sửa chữa -> làm hỏng hết để chỉ còn 1 nhóm
  test.skip(process.env.HTSC_SKIP1B === '1', 'Đã hỏng đủ 3 ở lần chạy trước')
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('i_tim_kiem').fill(NAME)
  const row = page.getByTestId('row_tai_san').filter({ hasText: NAME })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  await row.getByTestId('chk_row').click()
  await page.getByTestId('btn_danh_dau_hong').click()
  const dlg = page.getByTestId('dlg_danh_dau_hong_hang_loat')
  await expect(dlg).toBeVisible()
  const sl = dlg.locator('[data-qa^="inp_sl_hong_"]:not([data-qa$="_info_icon"])').first()
  await sl.fill('1')
  await dlg.getByTestId('inp_so_bien_ban').fill(`DDH2-${RESUME ?? RUN_ID}`)
  await dlg.getByTestId('btn_luu_ddh_hl').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })
})

test('chuẩn bị 2: bắt đầu sửa chữa 1 chiếc', async ({ page }) => {

  await page.goto('/#/tai-san/van-hanh/sua-chua')
  const row = page.getByTestId('row_tai_san_can_sua_chua').filter({ hasText: NAME })
  await expect(row.first()).toBeVisible({ timeout: 30_000 })
  await row.first().hover()
  await row.first().getByTestId('row_sua_chua').click()
  const dlg = page.getByTestId('dlg_sua_chua_bao_hanh_full')
  await expect(dlg).toBeVisible({ timeout: 20_000 })
  const chk = page.getByTestId('chk_row_scobh_qty').first()
  await expect(async () => {
    if ((await chk.getAttribute('data-state')) !== 'checked') await chk.click()
    await expect(chk).toHaveAttribute('data-state', 'checked', { timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  await page.getByTestId('inp_scobh_repairQuantity').fill('1')
  await dlg.getByTestId('inp_reportNo').fill(`SC-${RESUME ?? RUN_ID}`)
  await dlg.getByTestId('sel_severity').selectOption({ index: 1 })
  await page.getByTestId('btn_save').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })
})

test('đo bảng Hoàn thành sửa chữa: tick/bỏ tick không đổi chiều cao dòng và độ rộng', async ({ page }) => {
  await page.goto('/#/tai-san/van-hanh/sua-chua')
  await page.getByTestId('tab_dang_sua_chua').click()
  const row = page.getByTestId('row_dang_sua_chua').filter({ hasText: NAME })
  await expect(row.first()).toBeVisible({ timeout: 30_000 })
  await row.first().hover()
  await row.first().getByTestId('row_hoan_thien').click()
  const dlg = page.getByTestId('dlg_hoan_thanh_sua_chua_full')
  await expect(dlg).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId(SEC)).toBeVisible()

  const chk = page.getByTestId('chk_row_htsc_qty').first()
  await chk.scrollIntoViewIfNeeded()
  await expect(async () => {
    if ((await chk.getAttribute('data-state')) === 'checked') await chk.click()
    await expect(chk).toHaveAttribute('data-state', 'unchecked', { timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  await page.waitForTimeout(500)
  const before = await measure(page)
  await chk.click()
  await expect(chk).toHaveAttribute('data-state', 'checked')
  await page.waitForTimeout(500)
  const after = await measure(page)
  await page.screenshot({ path: 'test-results/taisanapp/htsc-after-tick.png' })
  await chk.click()
  await expect(chk).toHaveAttribute('data-state', 'unchecked')
  await page.waitForTimeout(500)
  const back = await measure(page)
  console.log('HTSC BEFORE', JSON.stringify(before.row), 'AFTER', JSON.stringify(after.row), 'BACK', JSON.stringify(back.row))
  expect(after.row.h).toBe(before.row.h)
  expect(back.row.h).toBe(before.row.h)
  expect(after.table).toEqual(before.table)
  expect(after.cols).toEqual(before.cols)

  // Hoàn thành thật để trả tài sản về trạng thái bình thường (dọn dữ liệu)
  await chk.click()
  await expect(chk).toHaveAttribute('data-state', 'checked')
  const done = page.getByTestId('inp_htsc_completedQuantity')
  if (!(await done.inputValue())) await done.fill('1')
  await page.getByTestId('btn_save').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })
})

test('dọn dữ liệu: xóa tài sản E2E', async ({ page }) => {
  await deleteAssetByName(page, NAME)
})
