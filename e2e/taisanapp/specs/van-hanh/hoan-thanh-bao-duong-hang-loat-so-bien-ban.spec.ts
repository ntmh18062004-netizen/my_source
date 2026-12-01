import { test, expect, type Page } from '@playwright/test'
import { RUN_ID, createAsset, deleteAssetByName, gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * Dialog "Hoàn thành bảo dưỡng hàng loạt" hiện "Số biên bản" lấy từ các dòng đã tick
 * (nc-ui-co-dinh-bang-nhap-lieu, Bước 4/6). Tự dựng dữ liệu E2E-<runId>-* (3 tài sản theo mã), dọn qua UI cuối spec.
 *   A + B bắt đầu bảo dưỡng CÙNG LÚC (hàng loạt) -> chung 1 số biên bản X; C bắt đầu riêng -> số Y.
 *   Tick A+B -> header = X;  tick A+C -> "Nhiều số biên bản" (tooltip liệt kê X, Y);  tick cả 3 -> Hoàn thành thật.
 */
// Chạy tiếp trên dữ liệu đã dựng (lần trước hỏng giữa chừng): BD_RUN_ID/BD_X/BD_Y -> bỏ qua bước chuẩn bị
const RESUME = process.env.BD_RUN_ID
const ID = RESUME ?? RUN_ID
const A = `E2E-${ID}-BD-A`
const B = `E2E-${ID}-BD-B`
const C = `E2E-${ID}-BD-C`
const PREFIX = `E2E-${ID}-BD`
let soXY: { x: string; y: string } = { x: process.env.BD_X ?? '', y: process.env.BD_Y ?? '' }

const today = (): string => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`
}

test.describe.configure({ mode: 'serial' })

/** Tìm các tài sản E2E của lần chạy ở danh sách, tick các dòng `names`, mở "Bảo dưỡng" hàng loạt, lưu; trả về số biên bản */
async function startMaintenance(page: Page, names: string[]): Promise<string> {
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('i_tim_kiem').fill(PREFIX)
  const rows = page.getByTestId('row_tai_san')
  await expect(rows.filter({ hasText: PREFIX })).toHaveCount(3, { timeout: 20_000 })
  for (const n of names) await rows.filter({ hasText: n }).getByTestId('chk_row').click()
  await expect(page.getByTestId('bulk_toolbar')).toBeVisible()
  await page.getByTestId('btn_menu_khac').click()
  await page.getByTestId('act_bao_duong').click()

  const dlg = page.getByTestId('dialog_bao_duong_tai_san_hang_loat')
  await expect(dlg).toBeVisible({ timeout: 20_000 })
  const code = dlg.getByTestId('inp_recordCode')
  await expect(code).toHaveValue(/^BD-/, { timeout: 15_000 })
  const so = await code.inputValue()
  await dlg.getByTestId('dt_maintenanceDate').fill(today())
  await page.getByTestId('btn_luu').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })
  return so
}

async function gotoDangBaoDuong(page: Page): Promise<void> {
  await page.goto('/#/tai-san/van-hanh/bao-tri')
  await page.getByTestId('tab_dang-bao-duong').click()
  const rows = page.getByTestId('row_dang_bao_duong')
  await expect(rows.first()).toBeVisible({ timeout: 30_000 })
}

test('chuẩn bị: tạo 3 tài sản và bắt đầu bảo dưỡng (A+B hàng loạt, C riêng)', async ({ page }) => {
  test.skip(!!RESUME, 'Chạy tiếp trên dữ liệu đã dựng')
  test.setTimeout(420_000)
  // Bộ chọn Loại tài sản (hàng trăm loại E2E) thỉnh thoảng chập chờn -> thử lại trong tối đa 120 giây/tài sản.
  // Lỗi xảy ra TRƯỚC khi bấm "Tạo" nên thử lại không sinh bản trùng.
  for (const n of [A, B, C]) {
    await expect(async () => createAsset(page, n)).toPass({ timeout: 120_000, intervals: [1_000] })
  }
  const x = await startMaintenance(page, [A, B])
  const y = await startMaintenance(page, [C])
  soXY = { x, y }
  console.log('SO BIEN BAN X =', x, '| Y =', y)
  expect(x).not.toBe(y)
})

test('header "Số biên bản": 1 mã / nhiều mã / chiều cao 30px', async ({ page }) => {
  await gotoDangBaoDuong(page)
  const rows = page.getByTestId('row_dang_bao_duong')
  const mine = rows.filter({ hasText: PREFIX })
  await expect(mine).toHaveCount(3, { timeout: 20_000 })
  const open = async (names: string[]) => {
    for (const n of names) await mine.filter({ hasText: n }).getByTestId('chk_row').click()
    await page.getByTestId('btn_hoan_thanh_bd_hang_loat').click()
    const dlg = page.getByTestId('dialog_hoan_thanh_bao_duong_hang_loat')
    await expect(dlg).toBeVisible()
    return dlg
  }

  // A + B cùng 1 lần bắt đầu -> đúng số X
  let dlg = await open([A, B])
  let code = dlg.getByTestId('inp_recordCode')
  await expect(code).toHaveValue(soXY.x)
  const h = (await code.boundingBox())?.height ?? 0
  console.log('HEADER INPUT HEIGHT =', h, '| computed =', await code.evaluate(e => getComputedStyle(e).height))
  expect(Math.abs(h - 30)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: 'test-results/taisanapp/hoan-thanh-bd-1-ma.png' })
  await page.getByTestId('btn_huy').click()
  await expect(dlg).toBeHidden()

  // Thêm C (khác số) -> "Nhiều số biên bản", tooltip liệt kê X và Y
  await mine.filter({ hasText: C }).getByTestId('chk_row').click()
  await page.getByTestId('btn_hoan_thanh_bd_hang_loat').click()
  dlg = page.getByTestId('dialog_hoan_thanh_bao_duong_hang_loat')
  await expect(dlg).toBeVisible()
  code = dlg.getByTestId('inp_recordCode')
  await expect(code).toHaveValue('Nhiều số biên bản')
  const tip = (await code.getAttribute('title')) ?? ''
  expect(tip).toContain(soXY.x)
  expect(tip).toContain(soXY.y)
  await page.screenshot({ path: 'test-results/taisanapp/hoan-thanh-bd-nhieu-ma.png' })

  // Xóa dòng C trong bảng -> trở lại 1 mã; rồi hoàn thành thật cả A+B (luồng Lưu không đổi)
  const rowC = dlg.getByTestId('row_tai_san_hoan_thanh_bd_hl').filter({ hasText: C })
  await rowC.hover()
  await rowC.getByTestId('btn_xoa_row_hoan_thanh_bd_hl').click()
  await expect(code).toHaveValue(soXY.x)
  await page.getByTestId('btn_luu').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })
  await expect(mine.filter({ hasText: A })).toHaveCount(0, { timeout: 20_000 })
  await expect(mine.filter({ hasText: B })).toHaveCount(0)
})

test('hoàn thành nốt C (dọn trạng thái) rồi xóa 3 tài sản E2E', async ({ page }) => {
  await gotoDangBaoDuong(page)
  const mine = page.getByTestId('row_dang_bao_duong').filter({ hasText: PREFIX })
  await expect(mine).toHaveCount(1, { timeout: 20_000 })
  await mine.getByTestId('chk_row').click()
  await page.getByTestId('btn_hoan_thanh_bd_hang_loat').click()
  const dlg = page.getByTestId('dialog_hoan_thanh_bao_duong_hang_loat')
  await expect(dlg.getByTestId('inp_recordCode')).toHaveValue(soXY.y)
  await page.getByTestId('btn_luu').click()
  await expect(dlg).toBeHidden({ timeout: 25_000 })

  for (const n of [A, B, C]) await deleteAssetByName(page, n)
})
