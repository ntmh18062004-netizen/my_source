import { test, expect, type Locator, type Page } from '@playwright/test'

/**
 * nc 2026-11-03: Tài sản cho thuê / Tài sản cho mượn thiếu thanh cuộn ngang ở CHÂN bảng (dưới thanh phân trang),
 * chuẩn là Tài sản đi thuê (`ComTaiSanTable`: vùng "ghost" cuộn ngang đồng bộ với thân bảng).
 * Mỗi tab kiểm: (1) có thanh cuộn ngang `scroll_ngang_chan_bang` (2) nằm DƯỚI thanh phân trang, sát chân khung
 * (3) kéo thanh này thì thân bảng cuộn ngang theo (và ngược lại). Chỉ đọc, không tạo/sửa dữ liệu.
 */
const DI_THUE = '/#/tai-san/tai-san/tai-san-di-thue'
const CHO_THUE = '/#/tai-san/tai-san/tai-san-cho-thue'
const CHO_MUON = '/#/tai-san/tai-san/tai-san-cho-muon'

/** Thân bảng cuộn ngang = phần tử `overflow-auto` ngay trước thanh phân trang; lấy qua class đặc trưng của thân bảng */
const THAN_BANG = 'div.overflow-auto.scrollbar-hidden'

async function moTrang(page: Page, route: string, pageQa: string): Promise<void> {
  await page.goto(route)
  await expect(page.getByTestId(pageQa)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('scroll_ngang_chan_bang')).toBeVisible({ timeout: 30_000 })
}

async function kiemThanhCuon(page: Page, pageQa: string): Promise<void> {
  const ghost = page.getByTestId('scroll_ngang_chan_bang')
  await expect(ghost).toBeVisible()
  const trang = page.getByTestId(pageQa)

  // (2) Thanh cuộn nằm dưới thanh phân trang và sát chân khung của trang
  const hopTrang = await trang.boundingBox()
  const hopGhost = await ghost.boundingBox()
  expect(hopTrang && hopGhost, 'đo được khung trang và thanh cuộn').toBeTruthy()
  const phanTrang = trang.getByText(/Tổng số|bản ghi|Hiển thị/i).last()
  if (await phanTrang.count()) {
    const hopPhanTrang = await phanTrang.boundingBox()
    if (hopPhanTrang) expect(hopGhost!.y, 'thanh cuộn nằm dưới thanh phân trang').toBeGreaterThanOrEqual(hopPhanTrang.y)
  }
  expect(hopGhost!.y + hopGhost!.height, 'thanh cuộn sát chân khung trang').toBeGreaterThan(hopTrang!.y + hopTrang!.height - 40)

  // (3) Đồng bộ cuộn ngang: ghost → thân bảng, thân bảng → ghost
  const than: Locator = trang.locator(THAN_BANG).first()
  const kichThuoc = await ghost.evaluate(el => ({ rong: el.clientWidth, noiDung: el.scrollWidth }))
  expect(kichThuoc.noiDung, 'tổng độ rộng cột lớn hơn khung → có thể cuộn ngang').toBeGreaterThan(kichThuoc.rong)
  await ghost.evaluate(el => { el.scrollLeft = 160 })
  await expect.poll(() => than.evaluate(el => el.scrollLeft), { timeout: 5_000 }).toBeGreaterThan(100)
  await than.evaluate(el => { el.scrollLeft = 40 })
  await expect.poll(() => ghost.evaluate(el => el.scrollLeft), { timeout: 5_000 }).toBeLessThan(80)
}

test.describe('Cuộn ngang ở chân bảng', () => {
  test('CN-00 chuẩn tham chiếu: Tài sản đi thuê có thanh cuộn ngang ở chân bảng', async ({ page }) => {
    await page.goto(DI_THUE)
    await expect(page.getByTestId('page_tai_san_di_thue')).toBeVisible({ timeout: 30_000 })
    const ghost = page.locator('div.overflow-x-auto.shrink-0').last()
    await expect(ghost).toBeVisible({ timeout: 30_000 })
  })

  test('CN-01 Tài sản cho thuê — tab Hợp đồng thuê tài sản', async ({ page }) => {
    await moTrang(page, CHO_THUE, 'page_tai_san_cho_thue')
    await page.getByTestId('tab_hop_dong').click()
    await kiemThanhCuon(page, 'page_tai_san_cho_thue')
  })

  test('CN-02 Tài sản cho thuê — tab Tài sản đang cho thuê', async ({ page }) => {
    await moTrang(page, CHO_THUE, 'page_tai_san_cho_thue')
    await page.getByTestId('tab_tai_san').click()
    await kiemThanhCuon(page, 'page_tai_san_cho_thue')
  })

  test('CN-03 Tài sản cho mượn — tab Biên bản mượn tài sản', async ({ page }) => {
    await moTrang(page, CHO_MUON, 'page_tai_san_cho_muon')
    await page.getByTestId('tab_bien_ban').click()
    await kiemThanhCuon(page, 'page_tai_san_cho_muon')
  })

  test('CN-04 Tài sản cho mượn — tab Tài sản đang cho mượn', async ({ page }) => {
    await moTrang(page, CHO_MUON, 'page_tai_san_cho_muon')
    await page.getByTestId('tab_tai_san').click()
    await kiemThanhCuon(page, 'page_tai_san_cho_muon')
  })

  test('CN-05 Tài sản cho mượn — tab Cho mượn nội bộ', async ({ page }) => {
    await moTrang(page, CHO_MUON, 'page_tai_san_cho_muon')
    await page.getByTestId('tab_noi_bo').click()
    await kiemThanhCuon(page, 'page_tai_san_cho_muon')
  })
})
