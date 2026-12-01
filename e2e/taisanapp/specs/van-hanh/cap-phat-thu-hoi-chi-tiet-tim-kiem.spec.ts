import { test, expect, type Page } from '@playwright/test'

/**
 * nc 2026-11-04 (phần còn lại của nc_tim-kiem-moi-cot): 3 trang chi tiết Cấp phát/Thu hồi (Nhân viên / Phòng ban / Vị trí) mỗi trang
 * có 3 bảng, mỗi bảng có ô tìm kiếm RIÊNG gửi `keyword` lên BE (bảng tài sản: GET /assets; bảng Quá trình sử dụng: GET .../history).
 * Spec kiểm phía FE trong trình duyệt thật: ô tìm xuất hiện đủ, gõ từ khóa thì đúng bảng gửi request có `keyword` (đúng endpoint,
 * sau debounce), xóa từ khóa thì request không còn `keyword`. Kết quả lọc phía BE được kiểm ở test tích hợp BE
 * (AllocationReportHistoryKeywordApiTests, AssetKeywordSearchApiTests). Chỉ đọc: không tạo/sửa/xóa dữ liệu.
 */
const LIST = '/#/tai-san/tai-san/cap-phat-thu-hoi'
const KEYWORD = 'ZZ-KHONG-TON-TAI-4817'
const PLACEHOLDER = 'Nhập từ khóa để tìm trên mọi cột'

interface DetailCase {
  name: string
  tabQa: string
  /** API danh sách báo cáo của tab (lấy id dòng đầu) + tên field id + đoạn đường dẫn trang chi tiết */
  listApi: RegExp
  idField: string
  segment: string
  pageQa: string
  /** data-qa ô tìm → đường dẫn của request mà bảng đó gọi */
  boxes: { qa: string; endpoint: RegExp; param?: string }[]
}

const CASES: DetailCase[] = [
  {
    name: 'Nhân viên',
    tabQa: 'report_tab_nhan_vien',
    listApi: /\/allocation-report\/employees\?/,
    idField: 'employeeId',
    segment: 'nhan-vien',
    pageQa: 'page_nhan_vien_detail',
    boxes: [
      { qa: 'i_tim_kiem_tai_san_nhan_vien', endpoint: /\/assets\?/, param: 'holderEmployeeId=' },
      { qa: 'i_tim_kiem_tai_san_phong_ban', endpoint: /\/assets\?/, param: 'holderDepartmentId=' },
      { qa: 'i_tim_kiem_qua_trinh_su_dung', endpoint: /\/allocation-report\/employees\/[^/]+\/history/ },
    ],
  },
  {
    name: 'Phòng ban',
    tabQa: 'report_tab_phong_ban',
    listApi: /\/allocation-report\/departments\?/,
    idField: 'departmentId',
    segment: 'phong-ban',
    pageQa: 'page_phong_ban_detail',
    boxes: [
      { qa: 'i_tim_kiem_tai_san_nhan_vien', endpoint: /\/assets\?/, param: 'responsiblePersonDepartmentId=' },
      { qa: 'i_tim_kiem_tai_san_phong_ban', endpoint: /\/assets\?/, param: 'holderDepartmentId=' },
      { qa: 'i_tim_kiem_qua_trinh_su_dung', endpoint: /\/allocation-report\/departments\/[^/]+\/history/ },
    ],
  },
  {
    name: 'Vị trí tài sản',
    tabQa: 'report_tab_vi_tri',
    listApi: /\/allocation-report\/locations\?/,
    idField: 'locationId',
    segment: 'vi-tri',
    pageQa: 'page_vi_tri_detail',
    boxes: [
      { qa: 'i_tim_kiem_tai_san_chua_cap_phat', endpoint: /\/assets\?/, param: 'isAllocated=false' },
      { qa: 'i_tim_kiem_tai_san_da_cap_phat', endpoint: /\/assets\?/, param: 'isAllocated=true' },
      { qa: 'i_tim_kiem_qua_trinh_su_dung', endpoint: /\/allocation-report\/locations\/[^/]+\/history/ },
    ],
  },
]

/**
 * Mở trang chi tiết: lấy id dòng đầu từ response danh sách của tab rồi mở THẲNG đường dẫn
 * (portal trong repo cha mount ở /tai-san/* nên đường dẫn thật có lặp "tai-san/tai-san"; click link trong bảng
 * điều hướng tới /tai-san/cap-phat-thu-hoi/... chỉ đúng ở website độc lập).
 */
async function moChiTiet(page: Page, c: DetailCase): Promise<void> {
  const resp = page.waitForResponse(r => c.listApi.test(r.url()) && r.status() === 200, { timeout: 60_000 })
  await page.goto(LIST)
  if (c.tabQa !== 'report_tab_nhan_vien') await page.getByTestId(c.tabQa).click()
  const body = (await (await resp).json()) as { data?: { items?: Record<string, string>[] } }
  const id = body.data?.items?.[0]?.[c.idField]
  expect(id, `danh sách tab ${c.name} cần có ít nhất 1 dòng`).toBeTruthy()
  await page.goto(`/#/tai-san/tai-san/cap-phat-thu-hoi/${c.segment}/${id}`)
  await expect(page.getByTestId(c.pageQa)).toBeVisible({ timeout: 30_000 })
}

for (const c of CASES) {
  test.describe(`Chi tiết ${c.name} — ô tìm kiếm từng bảng`, () => {
    test.beforeEach(async ({ page }) => {
      await moChiTiet(page, c)
    })

    test(`CT-${c.name}-01 đủ 3 ô tìm riêng, placeholder "tìm trên mọi cột"`, async ({ page }) => {
      for (const b of c.boxes) {
        const box = page.getByTestId(b.qa)
        await expect(box, b.qa).toBeVisible()
        await expect(box, b.qa).toHaveAttribute('placeholder', PLACEHOLDER)
      }
    })

    for (const [i, b] of c.boxes.entries()) {
      test(`CT-${c.name}-0${i + 2} gõ vào ô "${b.qa}" gửi keyword đúng endpoint; xóa thì bỏ keyword`, async ({ page }) => {
        const box = page.getByTestId(b.qa)
        const dungBang = (url: string): boolean => b.endpoint.test(url) && (!b.param || url.includes(b.param))
        const coKeyword = (url: string): boolean => dungBang(url) && url.includes(`keyword=${encodeURIComponent(KEYWORD)}`)

        const reqCoKeyword = page.waitForRequest(r => coKeyword(r.url()), { timeout: 15_000 })
        await box.fill(KEYWORD)
        const req = await reqCoKeyword
        expect(req.url(), 'từ khóa về trang 1').toMatch(/[?&](page=1|pageSize=)/)

        // Gõ vào ô này không được làm ô khác đổi từ khóa
        for (const other of c.boxes.filter(x => x.qa !== b.qa)) {
          if (other.qa === b.qa) continue
          await expect(page.getByTestId(other.qa)).toHaveValue('')
        }

        const reqKhongKeyword = page.waitForRequest(
          r => dungBang(r.url()) && !r.url().includes('keyword='),
          { timeout: 15_000 }
        )
        await box.fill('')
        await reqKhongKeyword
      })
    }
  })
}
