import { test, expect, type Page } from '@playwright/test'
import { runCode } from '../../helpers/taisan'

/**
 * TaiSanApp: KHUNG CHUẨN của 19 trang danh sách thuộc phạm vi triển khai (CLAUDE.md mục 4 - "7 thứ bắt buộc").
 * Mỗi trang 4 case: KC-<mã>-01 mở trang sạch (heading, không lỗi console, không request 4xx/5xx, không hộp thoại lỗi);
 * KC-<mã>-02 khung có đủ ô tìm kiếm / bộ lọc / làm mới / thiết lập bảng / xuất Excel / chọn tất cả; KC-<mã>-03 tương tác: chọn tất cả,
 * Làm mới gọi lại API, tìm không có kết quả rồi xóa từ khóa; KC-<mã>-04 xuất Excel tải được file .xlsx và F5 vẫn ở đúng trang.
 *
 * Route thật = `/#/tai-san` + path trong `pageIdToPath` (routes/routeConfig.tsx). data-qa khác nhau theo trang (hậu tố `_1`, `_lk_1`, tiền tố
 * `report_`) nên so khớp theo `[data-qa*="..."]`. Bẫy: nhiễu console `DialogContent requires a DialogTitle` (a11y của Radix) không tính là lỗi.
 */
interface PageDef { code: string; route: string; title: string }

const PAGES: PageDef[] = [
  { code: 'CCTC', route: '/danh-muc/co-cau-to-chuc', title: 'Cơ cấu tổ chức' },
  { code: 'DMCP', route: '/danh-muc/dinh-muc-cap-phat', title: 'Định mức cấp phát' },
  { code: 'VTCV', route: '/danh-muc/vi-tri-cong-viec', title: 'Vị trí công việc' },
  { code: 'LTS', route: '/danh-muc/loai-tai-san', title: 'Loại tài sản' },
  { code: 'NCC', route: '/danh-muc/nha-cung-cap', title: 'Nhà cung cấp' },
  { code: 'NTS', route: '/danh-muc/nhom-tai-san', title: 'Nhóm tài sản' },
  { code: 'TPL', route: '/danh-muc/template', title: 'Mẫu văn bản' },
  { code: 'TV', route: '/danh-muc/thanh-vien', title: 'Thành viên' },
  { code: 'VT', route: '/danh-muc/vi-tri-tai-san', title: 'Vị trí tài sản' },
  { code: 'SC', route: '/van-hanh/sua-chua', title: 'Sửa chữa tài sản' },
  { code: 'SCLK', route: '/van-hanh/sua-chua-linh-kien', title: 'Sửa chữa linh kiện' },
  { code: 'BT', route: '/van-hanh/bao-tri', title: 'Bảo dưỡng tài sản' },
  { code: 'BDLK', route: '/van-hanh/bao-duong-linh-kien', title: 'Bảo dưỡng linh kiện' },
  { code: 'VCL', route: '/van-hanh/viec-can-lam', title: 'Việc cần làm' },
  { code: 'CPTH', route: '/tai-san/cap-phat-thu-hoi', title: 'Cấp phát - Thu hồi' },
  { code: 'DS', route: '/tai-san/danh-sach-tai-san', title: 'Danh sách tài sản' },
  { code: 'CM', route: '/tai-san/tai-san-cho-muon', title: 'Tài sản cho mượn' },
  { code: 'CT', route: '/tai-san/tai-san-cho-thue', title: 'Tài sản cho thuê' },
  { code: 'DT', route: '/tai-san/tai-san-di-thue', title: 'Tài sản đi thuê' },
]

const NOISE = /DialogContent|DialogTitle|hide the|Warning:|favicon|ResizeObserver/i
const NO_RESULT_KEYWORD = `zzz-khong-co-${runCode('KC').toLowerCase()}`

const qa = (page: Page, part: string) => page.locator(`[data-qa*="${part}"]`)

async function openPage(page: Page, def: PageDef): Promise<void> {
  await page.goto(`/#/tai-san${def.route}`)
  await expect(page.locator('h1,h2').filter({ hasText: def.title }).first()).toBeVisible({ timeout: 45_000 })
  // chờ dữ liệu đầu tiên về (lưới có dòng hoặc đã hiện trạng thái rỗng)
  await page.waitForLoadState('networkidle', { timeout: 45_000 }).catch(() => undefined)
}

for (const def of PAGES) {
  test.describe(`Khung chuẩn - ${def.title}`, () => {
    test(`KC-${def.code}-01 mở trang sạch: heading, không lỗi console, không request 4xx/5xx, không hộp thoại lỗi`, async ({ page }) => {
      const consoleErrors: string[] = []
      const badResponses: string[] = []
      page.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) consoleErrors.push(m.text().slice(0, 200)) })
      page.on('response', r => { if (r.status() >= 400 && r.url().includes('/api/')) badResponses.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 100)}`) })

      await openPage(page, def)
      await expect(page.getByTestId('dlg_loi_may_chu')).toHaveCount(0)
      await expect(page.getByText(/Đã xảy ra lỗi|Có lỗi xảy ra|Something went wrong/)).toHaveCount(0)
      expect(badResponses, `Request lỗi khi mở ${def.title}`).toEqual([])
      expect(consoleErrors, `Lỗi console khi mở ${def.title}`).toEqual([])
    })

    test(`KC-${def.code}-02 khung trang: ô tìm kiếm, bộ lọc, làm mới, thiết lập bảng, xuất Excel, chọn tất cả`, async ({ page }) => {
      await openPage(page, def)
      await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
      await expect(qa(page, 'btn_bo_loc').first()).toBeVisible()
      await expect(qa(page, 'btn_lam_moi').first()).toBeVisible()
      await expect(qa(page, 'btn_thiet_lap').first()).toBeVisible()
      await expect(qa(page, 'btn_xuat_excel').first()).toBeVisible()
      await expect(qa(page, 'chk_all').first()).toBeVisible()
    })

    test(`KC-${def.code}-03 tương tác: chọn tất cả/bỏ chọn, Làm mới gọi lại API, tìm không có kết quả rồi xóa từ khóa`, async ({ page }) => {
      await openPage(page, def)
      const rowCheckbox = qa(page, 'chk_row').first()
      const rowCount = await qa(page, 'chk_row').count()
      test.skip(rowCount === 0, `${def.title}: không có dòng dữ liệu để chọn (môi trường trống)`)

      await qa(page, 'chk_all').first().click()
      await expect(rowCheckbox).toBeChecked({ timeout: 10_000 })
      await qa(page, 'chk_all').first().click()
      await expect(rowCheckbox).not.toBeChecked()

      const refreshed = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes('/api/') && r.status() === 200, { timeout: 30_000 })
      await qa(page, 'btn_lam_moi').first().click()
      await refreshed

      const search = page.getByTestId('i_tim_kiem')
      const noHit = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(NO_RESULT_KEYWORD)), { timeout: 30_000 }).catch(() => null)
      await search.fill(NO_RESULT_KEYWORD)
      await noHit
      await expect(qa(page, 'chk_row')).toHaveCount(0, { timeout: 20_000 })
      await search.fill('')
      await expect(qa(page, 'chk_row').first()).toBeVisible({ timeout: 30_000 })
    })

    test(`KC-${def.code}-04 xuất Excel tải được file .xlsx và F5 vẫn ở đúng trang`, async ({ page }) => {
      await openPage(page, def)
      // Bảng rỗng thì "Xuất Excel" không có gì để xuất (không sinh tệp) - như case 03 coi là môi trường trống, không phải lỗi
      test.skip((await qa(page, 'chk_row').count()) === 0, `${def.title}: không có dòng dữ liệu để xuất (môi trường trống)`)
      const download = page.waitForEvent('download', { timeout: 60_000 })
      await qa(page, 'btn_xuat_excel').first().click()
      const file = await download
      expect(file.suggestedFilename()).toMatch(/\.xlsx$/i)

      await page.reload()
      await expect(page.locator('h1,h2').filter({ hasText: def.title }).first()).toBeVisible({ timeout: 45_000 })
      expect(page.url()).toContain(def.route)
    })
  })
}
