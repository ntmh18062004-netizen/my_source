import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'

/**
 * nc 2026-10-28 (20261028-nc_tim-kiem-moi-cot): ô tìm kiếm tìm được MỌI cột đang hiển thị.
 * Nhóm 1: Tài sản đi thuê / Tài sản cho thuê / Tài sản cho mượn. UI thật trên BE cô lập.
 * Dữ liệu nạp trước bằng scratchpad/seed-ui.mjs + seed-ui-mongo.mjs (file seed-ui.json cùng thư mục).
 * Chỉ đọc: không tạo/sửa/xóa. Mỗi ca: gõ từ khóa → chờ dòng đúng xuất hiện → kiểm dòng khác không khớp.
 */
const SEED_FILE =
  process.env.UITEST_SEED_FILE ??
  'C:/Users/JDC540~1/AppData/Local/Temp/claude/c--Users-jdx-dev05-Source-Sasuco-web/7d5f6bac-e981-46db-bee8-d96c4994852d/scratchpad/seed-ui.json'
const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')) as {
  tag: string
  assets: { financial: { name: string }; operating: { name: string } }
}
const T = seed.tag
const FIN = seed.assets.financial.name // Thuê tài chính, 07/03/2026, 987654, 13 tháng
const OPE = seed.assets.operating.name // Thuê hoạt động, 20/05/2026, 555111, 6 tháng

const DI_THUE = '/#/tai-san/tai-san/tai-san-di-thue'
const CHO_THUE = '/#/tai-san/tai-san/tai-san-cho-thue'
const CHO_MUON = '/#/tai-san/tai-san/tai-san-cho-muon'

async function search(page: Page, keyword: string): Promise<void> {
  const box = page.getByTestId('i_tim_kiem')
  await box.fill(keyword)
}

// ───────── Tài sản đi thuê ─────────

test.describe('Tài sản đi thuê — tìm theo mọi cột', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(DI_THUE)
    await expect(page.getByTestId('page_tai_san_di_thue')).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByTestId('i_tim_kiem')).toHaveAttribute(
      'placeholder',
      'Nhập từ khóa để tìm trên mọi cột'
    )
  })

  test('DT-01 ngày dd/MM/yyyy "Ngày đi thuê" khớp đúng tài sản', async ({
    page,
  }) => {
    await search(page, '07/03/2026')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(0)
  })

  test('DT-02 ngày dd-MM-yyyy gõ vào vẫn khớp', async ({ page }) => {
    await search(page, '07-03-2026')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(0)
  })

  test('DT-03 ngày khác của tài sản kia khớp tài sản thuê hoạt động', async ({
    page,
  }) => {
    await search(page, '20/05/2026')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(0)
  })

  test('DT-04 "Giá trị đi thuê" (số) khớp theo chuỗi số', async ({ page }) => {
    await search(page, '987654')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(0)
  })

  test('DT-05 "Thời hạn đi thuê" (số tháng) khớp', async ({ page }) => {
    await search(page, '555111')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(1, { timeout: 20_000 })
  })

  test('DT-06 nhãn "Thuê tài chính" (gõ đúng nhãn) khớp theo mã financial', async ({
    page,
  }) => {
    await search(page, 'Thuê tài chính')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(0)
  })

  test('DT-07 nhãn "Thuê hoạt động" khớp theo mã operating', async ({
    page,
  }) => {
    await search(page, 'Thuê hoạt động')
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(0)
  })

  test('DT-08 chữ trên cột "Số hợp đồng" / "Lý do đi thuê" vẫn khớp', async ({
    page,
  }) => {
    await search(page, `Lý do thuê TC ${T}`)
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: FIN })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_tai_san').filter({ hasText: OPE })
    ).toHaveCount(0)
  })

  test('DT-09 từ khóa không khớp cột nào → không có dòng', async ({ page }) => {
    await search(page, `khong-co-${T}-zzz`)
    await expect(page.getByTestId('row_tai_san')).toHaveCount(0, {
      timeout: 20_000,
    })
  })
})

// ───────── Tài sản cho thuê ─────────

test.describe('Tài sản cho thuê — tìm theo mọi cột', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(CHO_THUE)
    await expect(page.getByTestId('page_tai_san_cho_thue')).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByTestId('i_tim_kiem')).toHaveAttribute(
      'placeholder',
      'Nhập từ khóa để tìm trên mọi cột'
    )
  })

  test('CT-01 hợp đồng: "Ngày cho thuê" dd/MM/yyyy khớp', async ({ page }) => {
    await search(page, '02/04/2026')
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-B-${T}` })
    ).toHaveCount(0)
  })

  test('CT-02 hợp đồng: "Doanh thu cho thuê" (số) khớp', async ({ page }) => {
    await search(page, '543219')
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-B-${T}` })
    ).toHaveCount(0)
  })

  test('CT-03 hợp đồng: nhãn "Đang cho thuê" khớp trạng thái LEASING', async ({
    page,
  }) => {
    await search(page, 'Đang cho thuê')
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-B-${T}` })
    ).toHaveCount(0)
  })

  test('CT-04 hợp đồng: nhãn "Đã hoàn thành" khớp trạng thái RECOVERED', async ({
    page,
  }) => {
    await search(page, 'Đã hoàn thành')
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-B-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-A-${T}` })
    ).toHaveCount(0)
  })

  test('CT-05 hợp đồng: "Lý do thuê" (chữ) khớp', async ({ page }) => {
    await search(page, `Lý do cho thuê UI ${T}`)
    await expect(
      page.getByTestId('row_hop_dong').filter({ hasText: `BBCT-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
  })

  test('CT-06 tab tài sản: "Ngày cho thuê" dd/MM/yyyy khớp dòng', async ({
    page,
  }) => {
    await page.getByTestId('tab_tai_san').click()
    await search(page, '02/04/2026')
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_thue')
        .filter({ hasText: `MA-UI-HD-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_thue')
        .filter({ hasText: `MA-UI-TC-${T}` })
    ).toHaveCount(0)
  })

  test('CT-07 tab tài sản: "Thời hạn" "5 ngày" (số + nhãn đơn vị) khớp dòng', async ({
    page,
  }) => {
    await page.getByTestId('tab_tai_san').click()
    await search(page, '5 ngày')
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_thue')
        .filter({ hasText: `MA-UI-HD-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_thue')
        .filter({ hasText: `MA-UI-TC-${T}` })
    ).toHaveCount(0)
  })

  test('CT-08 tab tài sản: "Doanh thu" dòng (số) khớp (chỉ dòng đang cho thuê)', async ({
    page,
  }) => {
    await page.getByTestId('tab_tai_san').click()
    // Dòng của hợp đồng đã thu hồi (RECOVERED, doanh thu 2222) không nằm trong tab "đang cho thuê" nên không khớp
    await search(page, '543219')
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_thue')
        .filter({ hasText: `MA-UI-HD-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await search(page, '2222')
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_thue')
        .filter({ hasText: `MA-UI-TC-${T}` })
    ).toHaveCount(0, { timeout: 20_000 })
  })
})

// ───────── Tài sản cho mượn ─────────

test.describe('Tài sản cho mượn — tìm theo mọi cột', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(CHO_MUON)
    await expect(page.getByTestId('page_tai_san_cho_muon')).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByTestId('i_tim_kiem')).toHaveAttribute(
      'placeholder',
      'Nhập từ khóa để tìm trên mọi cột'
    )
  })

  test('CM-01 biên bản: "Ngày cho mượn" dd/MM/yyyy khớp', async ({ page }) => {
    await search(page, '09/08/2026')
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-B-${T}` })
    ).toHaveCount(0)
  })

  test('CM-02 biên bản: nhãn "Đang cho mượn" khớp trạng thái LOANING', async ({
    page,
  }) => {
    await search(page, 'Đang cho mượn')
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-B-${T}` })
    ).toHaveCount(0)
  })

  test('CM-03 biên bản: nhãn "Đã thu hồi" khớp trạng thái RETURNED', async ({
    page,
  }) => {
    await search(page, 'Đã thu hồi')
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-B-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-A-${T}` })
    ).toHaveCount(0)
  })

  test('CM-04 biên bản: "Bên mượn" (chữ) khớp', async ({ page }) => {
    await search(page, `Ben muon UI A ${T}`)
    await expect(
      page
        .getByTestId('row_bien_ban_cho_muon')
        .filter({ hasText: `BBCM-UI-A-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
  })

  test('CM-05 tab tài sản: "Số lượng" (số) khớp dòng', async ({ page }) => {
    await page.getByTestId('tab_tai_san').click()
    await search(page, '7')
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_muon')
        .filter({ hasText: `MA-UI-HD-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
  })

  test('CM-06 tab tài sản: "Thời hạn" "3 tháng" khớp dòng', async ({
    page,
  }) => {
    await page.getByTestId('tab_tai_san').click()
    await search(page, '3 tháng')
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_muon')
        .filter({ hasText: `MA-UI-HD-${T}` })
    ).toHaveCount(1, { timeout: 20_000 })
    await expect(
      page
        .getByTestId('row_tai_san_dang_cho_muon')
        .filter({ hasText: `MA-UI-TC-${T}` })
    ).toHaveCount(0)
  })
})
