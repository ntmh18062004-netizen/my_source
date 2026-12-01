import { test, expect, type Locator, type Page, type TestInfo } from '@playwright/test'
import { dongChiTiet, gotoReport, openDrawer, readTable, waitLoaded, xemBaoCao } from '../../helpers/bao-cao'

/**
 * nc 2026-11-04 — kiểm "ô tìm kiếm khớp MỌI cột" bằng GIAO DIỆN THẬT + BE THẬT (BE bản mới, dữ liệu thật).
 * Khác spec `cap-phat-thu-hoi-chi-tiet-tim-kiem.spec.ts` (chỉ kiểm tham số gửi đi): spec này kiểm KẾT QUẢ.
 *
 * Cách kiểm (không phụ thuộc dữ liệu cụ thể): lấy dòng đầu của bảng đang hiển thị, với TỪNG ô của dòng đó
 * gõ đúng chữ đang hiển thị vào ô tìm kiếm -> BE phải trả về ít nhất 1 dòng, và nếu kết quả nằm gọn 1 trang
 * thì dòng gốc phải còn trong kết quả. Từ khóa lạ -> rỗng; xóa từ khóa -> có lại dữ liệu.
 * Chỉ đọc: không tạo/sửa/xóa dữ liệu. Chạy với BE bản mới (xem docs/Nang-cap/nc-tim-kiem-moi-cot-phan-con-lai-2026-11-04.md).
 */
const LIST = '/#/tai-san/tai-san/cap-phat-thu-hoi'
const KHONG_TON_TAI = 'ZZ-KHONG-TON-TAI-4817'
/** Cột đã biết lệch (ghi nhận ở nc-tim-kiem-moi-cot-phan-con-lai): hiển thị số lượng của lô/đối tượng, BE khớp số lượng tổng của tài sản */
const COT_LECH_DA_BIET = /^Số lượng$/i
/** Cột thao tác (nút), không phải dữ liệu */
const COT_THAO_TAC = /^(Xác nhận|Thao tác)$/i

interface Snap {
  headers: string[]
  rows: string[][]
}

/**
 * Đọc bảng đang hiển thị trong `root` (một <table> hoặc vùng chứa nhiều <table>): tiêu đề lấy ở bảng đầu có <thead th>,
 * dòng lấy ở bảng NHIỀU dòng nhất (một số màn tách bảng tiêu đề / bảng thân / bảng tổng ra riêng).
 */
async function snap(root: Locator): Promise<Snap> {
  return root.evaluate(el => {
    const norm = (s: string | null): string => (s ?? '').replace(/\s+/g, ' ').trim()
    const all = (el.tagName === 'TABLE' ? [el] : Array.from(el.querySelectorAll('table'))) as HTMLElement[]
    const tables = all.filter(t => t.offsetParent !== null)
    const headTable = tables.find(t => t.querySelectorAll('thead th').length > 0)
    const headers = headTable ? Array.from(headTable.querySelectorAll('thead th')).map(th => norm(th.textContent)) : []
    const bodyTable = [...tables].sort((a, b) => b.querySelectorAll('tbody tr').length - a.querySelectorAll('tbody tr').length)[0]
    const rows = bodyTable
      ? Array.from(bodyTable.querySelectorAll('tbody tr')).map(tr => Array.from(tr.querySelectorAll('td')).map(td => norm(td.textContent)))
      : []
    return { headers, rows: rows.filter(r => r.length > 2) }
  })
}

const chuKy = (r: string[]): string => r.slice(1).join('|')

interface TableCase {
  /** nhãn hiển thị */
  ten: string
  /** data-qa ô tìm của bảng */
  qa: string
  /** đường dẫn request của bảng + điều kiện phân biệt bảng cùng endpoint */
  endpoint: RegExp
  param?: string
  /** chữ hằng của một cột mà MỌI dòng đều có: FE không gửi keyword khi gõ chữ này */
  nhanHangMoiDong?: RegExp
  /** không biết trước màn lọc ở BE hay ở client: chờ ngắn một request mang từ khóa, không có thì đọc bảng sau khi lọc */
  tuDong?: boolean
}

interface DetailCase {
  name: string
  tabQa: string
  listApi: RegExp
  idField: string
  segment: string
  pageQa: string
  /** điểm của một dòng danh sách: chọn dòng nhiều dữ liệu nhất */
  score: (it: Record<string, number>) => number
  tables: TableCase[]
}

const CASES: DetailCase[] = [
  {
    name: 'Nhân viên',
    tabQa: 'report_tab_nhan_vien',
    listApi: /\/allocation-report\/employees\?/,
    idField: 'employeeId',
    segment: 'nhan-vien',
    pageQa: 'page_nhan_vien_detail',
    score: it => it.assetsInUse ?? 0,
    tables: [
      { ten: 'Tài sản nhân viên giữ', qa: 'i_tim_kiem_tai_san_nhan_vien', endpoint: /\/assets\?/, param: 'holderEmployeeId=' },
      { ten: 'Tài sản phòng ban của nhân viên', qa: 'i_tim_kiem_tai_san_phong_ban', endpoint: /\/assets\?/, param: 'holderDepartmentId=' },
      { ten: 'Quá trình sử dụng', qa: 'i_tim_kiem_qua_trinh_su_dung', endpoint: /\/allocation-report\/employees\/[^/]+\/history/ },
    ],
  },
  {
    name: 'Phòng ban',
    tabQa: 'report_tab_phong_ban',
    listApi: /\/allocation-report\/departments\?/,
    idField: 'departmentId',
    segment: 'phong-ban',
    pageQa: 'page_phong_ban_detail',
    score: it => it.assetsInUse ?? 0,
    tables: [
      { ten: 'Tài sản nhân viên phòng ban quản lý', qa: 'i_tim_kiem_tai_san_nhan_vien', endpoint: /\/assets\?/, param: 'responsiblePersonDepartmentId=' },
      { ten: 'Tài sản phòng ban đang giữ', qa: 'i_tim_kiem_tai_san_phong_ban', endpoint: /\/assets\?/, param: 'holderDepartmentId=' },
      { ten: 'Quá trình sử dụng', qa: 'i_tim_kiem_qua_trinh_su_dung', endpoint: /\/allocation-report\/departments\/[^/]+\/history/ },
    ],
  },
  {
    name: 'Vị trí tài sản',
    tabQa: 'report_tab_vi_tri',
    listApi: /\/allocation-report\/locations\?/,
    idField: 'locationId',
    segment: 'vi-tri',
    pageQa: 'page_vi_tri_detail',
    score: it => (it.assetsAllocated ?? 0) + (it.assetsUnallocated ?? 0),
    tables: [
      { ten: 'Tài sản chưa cấp phát', qa: 'i_tim_kiem_tai_san_chua_cap_phat', endpoint: /\/assets\?/, param: 'isAllocated=false' },
      { ten: 'Tài sản đã cấp phát', qa: 'i_tim_kiem_tai_san_da_cap_phat', endpoint: /\/assets\?/, param: 'isAllocated=true' },
      { ten: 'Quá trình sử dụng', qa: 'i_tim_kiem_qua_trinh_su_dung', endpoint: /\/allocation-report\/locations\/[^/]+\/history/ },
    ],
  },
]

/**
 * Mở trang chi tiết của dòng thứ `thuTu` (0 = nhiều dữ liệu nhất) trong trang đầu danh sách, xếp giảm dần theo điểm.
 * Trả về số dòng ứng viên để test thử dòng kế tiếp khi bảng đang kiểm rỗng.
 */
async function moChiTiet(page: Page, c: DetailCase, thuTu = 0): Promise<number> {
  const resp = page.waitForResponse(r => c.listApi.test(r.url()) && r.status() === 200, { timeout: 60_000 })
  await page.goto(LIST)
  if (c.tabQa !== 'report_tab_nhan_vien') await page.getByTestId(c.tabQa).click()
  const body = (await (await resp).json()) as { data?: { items?: unknown[] } }
  const items = (body.data?.items ?? []) as Record<string, number | string>[]
  expect(items.length, `danh sách tab ${c.name} cần có dữ liệu`).toBeGreaterThan(0)
  const xep = [...items].sort((a, b) => c.score(b as Record<string, number>) - c.score(a as Record<string, number>))
  const tot = xep[Math.min(thuTu, xep.length - 1)]
  await page.goto(`/#/tai-san/tai-san/cap-phat-thu-hoi/${c.segment}/${String(tot[c.idField])}`)
  await expect(page.getByTestId(c.pageQa)).toBeVisible({ timeout: 30_000 })
  return Math.min(xep.length, 8)
}

interface KetQuaBE {
  total: number
  items: unknown[]
}

/** Gõ từ khóa vào ô, chờ response ĐÚNG bảng có keyword đó, trả về phần data của BE */
async function timVaDoiBE(
  page: Page,
  box: Locator,
  t: Pick<TableCase, 'endpoint' | 'param'>,
  nhap: string,
  /** từ khóa mong đợi trong URL (mặc định = chữ gõ vào; '' khi FE cố ý bỏ từ khóa) */
  kw: string = nhap
): Promise<KetQuaBE> {
  const khop = (url: string): boolean => {
    if (!t.endpoint.test(url)) return false
    if (t.param && !url.includes(t.param)) return false
    const k = tuKhoaTrongUrl(url)
    return kw === '' ? k === null || k === '' : k === kw
  }
  const resp = page.waitForResponse(r => khop(r.url()) && r.status() === 200, { timeout: 30_000 })
  await box.fill(nhap)
  const body = (await (await resp).json()) as { data?: { total?: number; totalCount?: number; items?: unknown[] } }
  return { total: body.data?.total ?? body.data?.totalCount ?? 0, items: body.data?.items ?? [] }
}

/** Tên tham số từ khóa của các API: keyword / Keyword / Term / search */
const THAM_SO_TU_KHOA = /^(keyword|term|search|q)$/i

function tuKhoaTrongUrl(url: string): string | null {
  for (const [k, v] of new URL(url).searchParams) if (THAM_SO_TU_KHOA.test(k)) return v
  return null
}

/**
 * Dùng cho màn không biết trước cách tìm: gõ từ khóa rồi chờ tối đa 4 giây một request GET /api/ mang đúng từ khóa
 * (BE lọc) — có thì trả kết quả của BE; không có (màn lọc ngay trên client) thì trả các dòng đang hiện sau khi lọc.
 */
async function timTuDong(page: Page, box: Locator, bang: Locator, nhap: string): Promise<KetQuaBE & { phiaBE: boolean }> {
  const batGap = page
    .waitForResponse(r => /\/api\//.test(r.url()) && r.request().method() === 'GET' && tuKhoaTrongUrl(r.url()) === nhap, { timeout: 4_000 })
    .catch(() => null)
  await box.fill(nhap)
  const resp = nhap === '' ? null : await batGap
  if (resp && resp.status() === 200) {
    const body = (await resp.json().catch(() => ({}))) as { data?: { total?: number; totalCount?: number; items?: unknown[] } }
    if (Array.isArray(body.data?.items)) return { total: body.data?.total ?? body.data?.totalCount ?? 0, items: body.data?.items ?? [], phiaBE: true }
  }
  await page.waitForTimeout(1200)
  const rows = (await snap(bang)).rows
  return { total: rows.length, items: rows, phiaBE: false }
}

function ghiChu(testInfo: TestInfo, dong: string): void {
  testInfo.annotations.push({ type: 'ket-qua', description: dong })
  console.log(`[${testInfo.title.slice(0, 48)}] ${dong}`)
}

/**
 * Với từng ô của dòng đầu: gõ đúng chữ đang hiển thị -> BE phải trả >= 1 dòng (và còn dòng gốc nếu kết quả gọn 1 trang);
 * từ khóa lạ -> rỗng; xóa từ khóa -> có lại dữ liệu.
 */
async function quetCacCot(
  page: Page,
  testInfo: TestInfo,
  t: Pick<TableCase, 'ten' | 'endpoint' | 'param' | 'nhanHangMoiDong' | 'tuDong'>,
  box: Locator,
  bang: Locator,
  s0: Snap
): Promise<void> {
  const goc = s0.rows[0]
  ghiChu(testInfo, `Bảng "${t.ten}": ${s0.rows.length} dòng ở trang 1, tiêu đề: ${s0.headers.join(' | ')}`)
  const dem = async (): Promise<number> => (await snap(bang)).rows.length
  const tim = (nhap: string, kw?: string): Promise<KetQuaBE> =>
    t.tuDong ? timTuDong(page, box, bang, nhap) : timVaDoiBE(page, box, t, nhap, kw)

  const thuLai: { cot: string; chu: string; tong: number; thay: boolean | null }[] = []
  const daThu = new Set<string>()
  for (let i = 0; i < goc.length && daThu.size < 14; i++) {
    const chu = goc[i]
    const cot = s0.headers[i] ?? `cột ${i + 1}`
    if (!chu || /^[-–—]$/.test(chu) || daThu.has(chu) || COT_THAO_TAC.test(cot)) continue
    daThu.add(chu)
    // Chữ hằng của cả cột (vd "Đã hỏng" ở tab Cần sửa chữa): FE bỏ từ khóa vì mọi dòng đều khớp cột đó
    const kq = await tim(chu, t.nhanHangMoiDong?.test(chu) ? '' : chu)
    let thay: boolean | null = null
    if (kq.total >= 1 && kq.total <= kq.items.length) {
      // kết quả nằm gọn 1 trang: dòng gốc phải còn trong bảng
      await expect
        .poll(async () => (await snap(bang)).rows.some(r => chuKy(r) === chuKy(goc)), { timeout: 15_000 })
        .toBe(true)
        .catch(() => undefined)
      thay = (await snap(bang)).rows.some(r => chuKy(r) === chuKy(goc))
    }
    thuLai.push({ cot, chu, tong: kq.total, thay })
  }
  ghiChu(
    testInfo,
    thuLai
      .map(x => `[${x.cot}] "${x.chu.slice(0, 40)}" -> ${x.tong} dòng${x.thay === null ? '' : x.thay ? ', thấy dòng gốc' : ', MẤT dòng gốc'}`)
      .join('\n')
  )

  const loi = thuLai.filter(x => !COT_LECH_DA_BIET.test(x.cot) && (x.tong < 1 || x.thay === false))
  expect(loi, `Cột tìm không ra dòng gốc:\n${loi.map(x => `[${x.cot}] "${x.chu}" -> ${x.tong}`).join('\n')}`).toEqual([])
  expect(thuLai.length, 'phải thử được ít nhất 2 cột').toBeGreaterThanOrEqual(2)

  // từ khóa lạ -> rỗng
  const la = await tim(KHONG_TON_TAI)
  expect(la.total, 'từ khóa lạ').toBe(0)
  await expect.poll(dem, { timeout: 15_000 }).toBe(0)

  // xóa từ khóa -> có lại dữ liệu
  const sau = await tim('')
  expect(sau.total, 'xóa từ khóa phải có lại dữ liệu').toBeGreaterThan(0)
  await expect.poll(dem, { timeout: 15_000 }).toBeGreaterThan(0)
}

// ───────────────────────── 3 trang chi tiết Cấp phát/Thu hồi (9 bảng) ─────────────────────────

for (const c of CASES) {
  test.describe(`Chi tiết ${c.name} — kết quả tìm kiếm thật (UI + BE)`, () => {
    for (const t of c.tables) {
      test(`${c.name} · ${t.ten}: mỗi cột của dòng đầu đều tìm lại được dòng đó`, async ({ page }, testInfo) => {
        const box = page.getByTestId(t.qa)
        const section = box.locator('xpath=ancestor::*[starts-with(@data-qa,"section_")][1]')

        // Thử lần lượt các dòng ứng viên cho tới khi bảng đang kiểm có dữ liệu
        let s0: Snap = { headers: [], rows: [] }
        let soUngVien = 1
        for (let thuTu = 0; thuTu < soUngVien && thuTu < 8; thuTu++) {
          soUngVien = await moChiTiet(page, c, thuTu)
          await expect(box).toBeVisible()
          await page.waitForTimeout(1500)
          s0 = await snap(section)
          if (s0.rows.length > 0) break
        }
        test.skip(s0.rows.length === 0, `Bảng "${t.ten}" không có dữ liệu ở 8 dòng đầu danh sách`)
        await quetCacCot(page, testInfo, t, box, section, s0)
      })
    }
  })
}

// ───────────────────────── Báo cáo Cấp phát/Thu hồi: cột BE mới có dữ liệu thật ─────────────────────────

const bangBaoCao = (page: Page): Locator => page.getByTestId('report_table_container')

async function choCoDong(page: Page, bang: Locator): Promise<Snap> {
  let s: Snap = { headers: [], rows: [] }
  await expect
    .poll(async () => {
      s = await snap(bang)
      return s.rows.length
    }, { timeout: 30_000 })
    .toBeGreaterThan(0)
  return s
}

const CAC_TAB_BAO_CAO = [
  { ten: 'Phòng ban', tab: 'report_tab_phong_ban', cot: ['Tên viết tắt', 'Cấp tổ chức', 'Địa chỉ'], batBuoc: 'Cấp tổ chức' },
  { ten: 'Vị trí tài sản', tab: 'report_tab_vi_tri', cot: ['Đơn vị quản lý'], batBuoc: 'Đơn vị quản lý' },
]

for (const k of CAC_TAB_BAO_CAO) {
  test(`Báo cáo Cấp phát/Thu hồi · tab ${k.ten}: cột do BE mới trả có dữ liệu thật và tìm ra được`, async ({ page }, testInfo) => {
    await page.goto(LIST)
    await page.getByTestId(k.tab).click()
    const s = await choCoDong(page, bangBaoCao(page))
    const tong: string[] = []
    for (const ten of k.cot) {
      const i = s.headers.findIndex(h => h.startsWith(ten))
      expect(i, `phải có cột "${ten}"`).toBeGreaterThanOrEqual(0)
      const giaTri = s.rows.map(r => r[i] ?? '').filter(v => v !== '' && v !== '-')
      tong.push(`[${ten}] ${giaTri.length}/${s.rows.length} dòng có dữ liệu${giaTri[0] ? ', ví dụ: ' + giaTri[0] : ''}`)
      if (ten === k.batBuoc) {
        expect(giaTri.length, `cột "${ten}" trước đây luôn "-", nay BE phải trả dữ liệu`).toBeGreaterThan(0)
        // tìm theo đúng giá trị đó -> còn ít nhất 1 dòng chứa nó
        const box = page.getByTestId('i_tim_kiem')
        await box.fill(giaTri[0])
        await expect
          .poll(async () => (await snap(bangBaoCao(page))).rows.some(r => r.some(c => c.toLowerCase().includes(giaTri[0].toLowerCase()))), {
            timeout: 15_000,
          })
          .toBe(true)
        await box.fill('')
      }
    }
    ghiChu(testInfo, tong.join('\n'))
  })
}

// ───────────────────────── Sửa chữa linh kiện / Bảo dưỡng linh kiện: cột nghiệp vụ mới + tìm kiếm ─────────────────────────

const bangDangHien = (page: Page): Locator => page.locator('table:visible').first()

const MAN_LINH_KIEN = [
  {
    ten: 'Sửa chữa linh kiện · Cần sửa chữa',
    route: '/#/tai-san/van-hanh/sua-chua-linh-kien',
    tab: 'tab_can_sua_chua_linh_kien',
    endpoint: /\/components\?/,
    param: 'status=2',
    nhanHangMoiDong: /^Đã hỏng$/i,
  },
  {
    ten: 'Sửa chữa linh kiện · Đang sửa chữa',
    route: '/#/tai-san/van-hanh/sua-chua-linh-kien',
    tab: 'tab_dang_sua_chua_linh_kien',
    endpoint: /\/components\?/,
    param: 'status=3',
  },
  {
    ten: 'Bảo dưỡng linh kiện · Đang bảo dưỡng',
    route: '/#/tai-san/van-hanh/bao-duong-linh-kien',
    tab: 'tab_dang-bao-duong',
    endpoint: /\/component-maintenance\/in-progress\?/,
    param: undefined,
  },
]

for (const m of MAN_LINH_KIEN) {
  test(`${m.ten}: mỗi cột của dòng đầu đều tìm lại được dòng đó`, async ({ page }, testInfo) => {
    await page.goto(m.route)
    const tab = page.getByTestId(m.tab)
    await expect(tab).toBeVisible({ timeout: 30_000 })
    await tab.click()
    await page.waitForTimeout(2500)
    const bang = bangDangHien(page)
    const s0 = await snap(bang)
    test.skip(s0.rows.length === 0, `${m.ten} không có dữ liệu trong bản sao DB`)
    await quetCacCot(
      page,
      testInfo,
      { ten: m.ten, endpoint: m.endpoint, param: m.param, nhanHangMoiDong: m.nhanHangMoiDong },
      page.getByTestId('i_tim_kiem'),
      bang,
      s0
    )
  })
}

// ───────────────────────── bc-18 Biên bản kiểm kê: tìm phía BE trên toàn báo cáo ─────────────────────────

test('bc-18 Biên bản kiểm kê (chi tiết): ô tìm gửi keyword lên BE, kết quả là toàn báo cáo chứ không chỉ trang hiện tại', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1900, height: 1000 })
  await gotoReport(page, 'bc-18')
  const dlg = await openDrawer(page)
  // bc-18 cần chọn 1 kỳ kiểm kê: lần lượt thử các tháng (mới → cũ) tới khi lưới "Danh sách biên bản kiểm kê" có dòng
  const luoi = dlg.getByTestId('tbl_danhSachBienBanKiemKe')
  let coKy = false
  for (let thang = 11; thang >= 1 && !coKy; thang--) {
    await dlg.getByTestId('sel_ky_kiem_ke_quy').click()
    await page.getByRole('option', { name: `Tháng ${thang}`, exact: true }).click()
    await page.waitForTimeout(1200)
    coKy = (await snap(luoi)).rows.length > 0 || (await luoi.locator('tbody tr input[type="checkbox"], tbody tr [role="checkbox"]').count()) > 0
  }
  test.skip(!coKy, 'bc-18: không có kỳ kiểm kê hoàn thành nào trong các tháng của năm nay')
  const hang = luoi.locator('tbody tr').first()
  const checkbox = hang.locator('input[type="checkbox"], [role="checkbox"]').first()
  if (await checkbox.count()) await checkbox.click()
  else await hang.click()
  await xemBaoCao(page).catch(() => false)
  await waitLoaded(page).catch(() => undefined)
  let t0 = await readTable(page)
  test.skip(dongChiTiet(t0).length === 0, 'bc-18: kỳ kiểm kê được chọn không có dòng chi tiết')
  const dong0 = dongChiTiet(t0)
  const tu = dong0.map(r => r.find(c => c.length >= 3 && c !== '-' && /[A-Za-zÀ-ỹ]/.test(c)) ?? '').find(v => v !== '') ?? ''
  expect(tu, 'cần 1 từ khóa chữ lấy từ dòng đầu').not.toBe('')
  const box = page.getByTestId('txt-tim-kiem-bao-cao-chi-tiet')
  const resp = page.waitForResponse(r => /inventory/i.test(r.url()) && new URL(r.url()).searchParams.get('keyword') === tu, {
    timeout: 30_000,
  })
  await box.fill(tu)
  const r = await resp
  expect(r.status()).toBe(200)
  await waitLoaded(page)
  t0 = await readTable(page)
  const dong = dongChiTiet(t0)
  expect(dong.length).toBeGreaterThan(0)
  ghiChu(testInfo, `bc-18: gõ "${tu}" -> ${dong.length} dòng, tổng ${t0.total}`)
  const la = page.waitForResponse(
    x => /inventory/i.test(x.url()) && new URL(x.url()).searchParams.get('keyword') === KHONG_TON_TAI,
    { timeout: 30_000 }
  )
  await box.fill(KHONG_TON_TAI)
  await la
  await expect(page.getByTestId('state_empty')).toHaveText('Không có dữ liệu', { timeout: 20_000 })
})

// ───────────────────────── Các màn danh sách chính (Danh sách tài sản, Quá trình sử dụng, 9 Danh mục, Sửa chữa/Bảo dưỡng, Cho thuê/mượn/đi thuê) ─────────────────────────

/** Mọi request danh sách của TaiSanApi; từ khóa gõ vào là chuỗi duy nhất nên chỉ request của bảng đang kiểm mới mang nó */
const MOI_API = /\/api\/taisan\/v1\//

interface ManChinh {
  ten: string
  route: string
  /** data-qa nút chuyển tab (nếu màn có tab) */
  tab?: string
}

const MAN_CHINH: ManChinh[] = [
  { ten: 'Danh sách tài sản', route: '/#/tai-san/tai-san/danh-sach-tai-san' },
  { ten: 'Quá trình sử dụng', route: '/#/tai-san/tai-san/qua-trinh-su-dung' },
  { ten: 'Loại tài sản', route: '/#/tai-san/danh-muc/loai-tai-san' },
  { ten: 'Nhóm tài sản', route: '/#/tai-san/danh-muc/nhom-tai-san' },
  { ten: 'Cơ cấu tổ chức', route: '/#/tai-san/danh-muc/co-cau-to-chuc' },
  { ten: 'Vị trí công việc', route: '/#/tai-san/danh-muc/vi-tri-cong-viec' },
  { ten: 'Vị trí tài sản', route: '/#/tai-san/danh-muc/vi-tri-tai-san' },
  { ten: 'Nhà cung cấp', route: '/#/tai-san/danh-muc/nha-cung-cap' },
  { ten: 'Định mức cấp phát', route: '/#/tai-san/danh-muc/dinh-muc-cap-phat' },
  { ten: 'Mẫu văn bản', route: '/#/tai-san/danh-muc/template' },
  { ten: 'Thành viên', route: '/#/tai-san/danh-muc/thanh-vien' },
  { ten: 'Sửa chữa tài sản', route: '/#/tai-san/van-hanh/sua-chua' },
  { ten: 'Bảo dưỡng tài sản', route: '/#/tai-san/van-hanh/bao-tri' },
  { ten: 'Tài sản đi thuê', route: '/#/tai-san/tai-san/tai-san-di-thue' },
  { ten: 'Tài sản cho thuê', route: '/#/tai-san/tai-san/tai-san-cho-thue' },
  { ten: 'Tài sản cho mượn', route: '/#/tai-san/tai-san/tai-san-cho-muon' },
]

for (const m of MAN_CHINH) {
  test(`${m.ten}: mỗi cột của dòng đầu đều tìm lại được dòng đó (nhãn tiếng Việt, ngày, số)`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1900, height: 1000 })
    await page.goto(m.route)
    const box = page.getByTestId('i_tim_kiem').first()
    await expect(box).toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(2500)
    const bang = page.locator('body')
    const s0 = await snap(bang)
    test.skip(s0.rows.length === 0, `${m.ten} không có dữ liệu trong bản sao DB`)
    await quetCacCot(page, testInfo, { ten: m.ten, endpoint: MOI_API, tuDong: true }, box, bang, s0)
  })
}

// ───────────────────────── Báo cáo theo kỳ ngày (bc-04, bc-09, bc-10, bc-25): khoảng ngày rộng để có dữ liệu ─────────────────────────

for (const bc of [
  { id: 'bc-04', ten: 'Chi tiết chi phí sửa chữa', serverSearch: false },
  { id: 'bc-09', ten: 'Tài sản cho mượn', serverSearch: true },
  { id: 'bc-10', ten: 'Tài sản cho thuê', serverSearch: true },
  { id: 'bc-25', ten: 'Tổng hợp chi phí bảo dưỡng', serverSearch: false },
]) {
  test(`Báo cáo ${bc.id} ${bc.ten}: mỗi cột của dòng đầu đều tìm lại được dòng đó (khoảng ngày 2020 → 2030)`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1900, height: 1000 })
    await gotoReport(page, bc.id)
    const dlg = await openDrawer(page)
    await dlg.getByTestId('btn_xoa_dieu_kien').click()
    await page.waitForTimeout(1500)
    await dlg.getByTestId('dt_ky_tu_ngay').fill('01-01-2020')
    await dlg.getByTestId('dt_ky_den_ngay').fill('31-12-2030')
    await xemBaoCao(page).catch(() => false)
    await waitLoaded(page).catch(() => undefined)
    const t0 = await readTable(page)
    const dong0 = dongChiTiet(t0)
    test.skip(dong0.length === 0, `${bc.id}: khoảng 2020–2030 không có dòng nào trong bản sao DB`)
    const box = page.getByTestId('txt-tim-kiem-bao-cao-chi-tiet')
    const goc = dong0[0]
    const heads = t0.heads.map(h => h.label)
    const ket: string[] = [`${bc.id}: ${dong0.length} dòng ở trang 1, tổng ${t0.total}; cột: ${heads.join(' | ')}`]
    const loi: string[] = []
    const daThu = new Set<string>()
    for (let i = 0; i < goc.length && daThu.size < 14; i++) {
      const chu = goc[i]
      if (!chu || /^[-–—]$/.test(chu) || daThu.has(chu)) continue
      daThu.add(chu)
      const cho = bc.serverSearch
        ? page.waitForResponse(r => /\/reports\//.test(r.url()) && r.request().method() === 'GET' && tuKhoaTrongUrl(r.url()) === chu, { timeout: 30_000 }).catch(() => null)
        : Promise.resolve(null)
      await box.fill(chu)
      await cho
      if (bc.serverSearch) await waitLoaded(page).catch(() => undefined)
      let thay = false
      let soDong = 0
      await expect
        .poll(async () => {
          const t = await readTable(page)
          const d = dongChiTiet(t)
          soDong = d.length
          // dòng gốc còn trong kết quả (cùng các ô, bỏ cột STT đầu tiên)
          thay = d.some(r => r.slice(1).join('|') === goc.slice(1).join('|'))
          return soDong > 0
        }, { timeout: 20_000 })
        .toBe(true)
        .catch(() => undefined)
      const cot = heads[i] ?? `cột ${i + 1}`
      ket.push(`[${cot}] "${chu.slice(0, 40)}" -> ${soDong} dòng${thay ? ', thấy dòng gốc' : ', MẤT dòng gốc'}`)
      // chỉ bắt buộc thấy dòng gốc khi kết quả gọn 1 trang (không phải trường hợp từ khóa quá chung)
      if (soDong === 0 || (soDong < 20 && !thay)) loi.push(`[${cot}] "${chu}" -> ${soDong}`)
    }
    ghiChu(testInfo, ket.join('\n'))
    expect(loi, `Cột tìm không ra dòng gốc:\n${loi.join('\n')}`).toEqual([])
    expect(daThu.size, 'phải thử được ít nhất 2 cột').toBeGreaterThanOrEqual(2)
  })
}
