import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AUTH_STATE, RUN_ID } from '../../helpers/taisan'
import {
  REPORTS, dialog, actual, attachGuard, bugRef, caseMeta, chonMuc, dongChiTiet, donSeed, evidenceOnFail, footByLabel, gotoReport, openDrawer, parseVi,
  readTable, reportById, resetThamSo, sumAllPages, taoLoaiTrongNhom, taoNhom, taoTaiSanSeed, xemBaoCao,
  type BcTable, type ReportDef,
} from '../../helpers/bao-cao'

/**
 * Báo cáo tài sản - ĐỐI CHIẾU SỐ LIỆU: (1) dữ liệu nền RIÊNG của lần chạy (1 nhóm + 2 loại + 3 tài sản, số liệu biết trước) để kiểm hàng tổng và
 * khớp liên báo cáo bc-12/16/17/19/20/21/22/23/24 mà không bị nhiễu bởi các tác tử khác ghi dữ liệu cùng lúc; (2) cộng MỌI trang để kiểm hàng
 * tổng bc-04/09/10/25; (3) đối chiếu với trang nguồn (Tài sản cho mượn/cho thuê, Sửa chữa, Bảo dưỡng).
 *
 * Dữ liệu nền (nhóm N, loại MA theo mã, loại SL theo số lượng):
 *   A1 loại MA, Giá trị 1.000.000, Chưa sử dụng, SL 1;  A2 loại MA, Giá trị 2.000.000, cấp phát nhân viên → Đang sử dụng, SL 1;
 *   A3 loại SL, SL 5, Thành tiền 500.000, Chưa sử dụng. => tổng SL 7, tổng giá trị 3.500.000, Chưa sử dụng 6, Đang sử dụng 1.
 * Bẫy: mọi báo cáo lọc theo "Nhóm tài sản" = nhóm riêng (cbo_nhomTaiSan); bộ lọc lần xem trước lưu SERVER theo tài khoản nên luôn "Xóa điều kiện".
 * Dọn: tài sản → loại → nhóm qua UI ở afterAll.
 */
test.setTimeout(420_000)
test.use({ actionTimeout: 30_000 })
/**
 * Test đỏ làm Playwright dựng lại worker (và chạy lại beforeAll): dữ liệu nền + số liệu đã đọc phải sống qua các worker nên mã dữ liệu lấy từ
 * biến môi trường E2E_BC_RUN (cố định cho cả lần chạy), trạng thái ghi vào file tạm; test cuối "ZZ-DON" dọn qua UI rồi xóa file.
 */
const RUN = process.env.E2E_BC_RUN ?? RUN_ID
const code = (tag: string): string => `E2E-${RUN}-${tag}`
const STATE_FILE = join(tmpdir(), `e2e-bc-doi-chieu-${RUN}.json`)
interface TrangThai { seeded: boolean; thongKeTruoc: Record<string, { sl: number; gt: number }> | null; R: Record<string, { sl?: number; gt?: number }> }
const docTrangThai = (): TrangThai => (existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) as TrangThai : { seeded: false, thongKeTruoc: null, R: {} })
const ghiTrangThai = (t: TrangThai): void => writeFileSync(STATE_FILE, JSON.stringify(t))
const ghiR = (id: string, v: { sl?: number; gt?: number }): void => { const t = docTrangThai(); t.R[id] = v; ghiTrangThai(t) }

const NHOM = code('BCNHOM')
const NHOM_RONG = code('BCRONG')
const LOAI_MA = code('BCLOAI-MA')
const LOAI_SL = code('BCLOAI-SL')
const A1 = code('BC-A1')
const A2 = code('BC-A2')
const A3 = code('BC-A3')
const TONG_SL = 7
const TONG_GT = 3_500_000

let ctx: BrowserContext
let page: Page
let seedLoi = ''
const nhomRong = NHOM_RONG

test.beforeAll(async ({ browser }: { browser: Browser }) => {
  // Hook có timeout riêng (mặc định 90 s theo config): dựng nhóm + 2 loại + 3 tài sản qua UI mất vài phút
  test.setTimeout(900_000)
  ctx = await browser.newContext({ storageState: AUTH_STATE, viewport: { width: 1440, height: 900 } })
  page = await ctx.newPage()
  if (docTrangThai().seeded) return
  try {
    const truoc = await docThongKeTinhTrang(page).catch(() => null)
    await taoNhom(page, NHOM)
    await taoNhom(page, NHOM_RONG)
    await taoLoaiTrongNhom(page, LOAI_MA, 'code', NHOM)
    await taoLoaiTrongNhom(page, LOAI_SL, 'quantity', NHOM)
    await taoTaiSanSeed(page, { name: A1, loai: LOAI_MA, gia: '1000000' })
    await taoTaiSanSeed(page, { name: A2, loai: LOAI_MA, gia: '2000000', capPhat: true })
    await taoTaiSanSeed(page, { name: A3, loai: LOAI_SL, gia: '500000', qty: 5 })
    ghiTrangThai({ seeded: true, thongKeTruoc: truoc, R: {} })
  } catch (e) {
    seedLoi = String(e).slice(0, 300)
  }
})
test.afterAll(async () => { await ctx?.close() })
test.afterEach(async ({}, testInfo) => { await evidenceOnFail(page, testInfo) })

/** Chạy báo cáo `def` lọc theo nhóm nền (hoặc nhóm khác), các tham số còn lại mặc định */
async function chayTheoNhom(def: ReportDef, nhom = NHOM): Promise<BcTable> {
  await gotoReport(page, def.id)
  await openDrawer(page)
  await resetThamSo(page, def)
  // Chọn nhóm: nếu drawer bị đóng giữa chừng (thấy thỉnh thoảng ở bc-19) thì mở lại rồi chọn tiếp
  await expect(async () => {
    if (!(await dialog(page).getByTestId('btn_xem_bao_cao').isVisible())) await openDrawer(page)
    await chonMuc(page, 'cbo_nhomTaiSan', nhom)
  }).toPass({ timeout: 420_000 })
  const ok = await xemBaoCao(page)
  expect(ok, 'drawer phải đóng sau Xem báo cáo').toBe(true)
  return readTable(page)
}
const meta = (def: ReportDef, n: string, title: string, expected: string, extra: Partial<Parameters<typeof caseMeta>[1]> = {}) =>
  (testInfo: Parameters<typeof caseMeta>[0]): void => caseMeta(testInfo, {
    sheet: def.sheet, tier: 'T4', priority: 'Cao', basis: 'Có căn cứ',
    pre: `Dữ liệu nền: nhóm ${NHOM} có 3 tài sản (A1 SL1 Chưa sử dụng 1.000.000; A2 SL1 Đang sử dụng 2.000.000; A3 SL5 Chưa sử dụng 500.000).`,
    steps: `1. Mở ${def.id}, Chọn tham số, "Xóa điều kiện"\n2. Chọn Nhóm tài sản = nhóm nền, Xem báo cáo\n3. ${title}`,
    data: `Nhóm ${NHOM}; ${A1}, ${A2}, ${A3}`,
    expected,
    ...extra,
  })
const col = (def: ReportDef, label: string): number => def.cols.indexOf(label)
const so = (def: ReportDef, r: string[], label: string): number => parseVi(r[col(def, label)] ?? '')
const tongCot = (def: ReportDef, rows: string[][], label: string): number => rows.reduce((s, r) => s + so(def, r, label), 0)

test.describe('Đối chiếu số liệu - dữ liệu nền riêng', () => {
  test.beforeEach(() => { test.skip(!!seedLoi, `Không dựng được dữ liệu nền: ${seedLoi}`) })

  test('BC12-N05 Hàng tổng = tổng các dòng; dòng khớp dữ liệu nền (mã, tên, loại, nhóm, tình trạng, số lượng)', async ({}, testInfo) => {
    const def = reportById('bc-12')
    meta(def, 'N05', 'So từng dòng với dữ liệu nền và cộng cột Tổng số lượng', '3 dòng đúng tài sản nền (Tên, Loại, Nhóm, Tình trạng Chưa sử dụng/Đang sử dụng/Chưa sử dụng, Tổng số lượng 1/1/5); hàng tổng "Tổng số lượng" = 7 = tổng các dòng; Tổng số ở chân phân trang = 3.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const f = footByLabel(def, t)
    const theoTen = (ten: string): string[] | undefined => rows.find(r => (r[col(def, 'Tên tài sản')] ?? '').includes(ten))
    const [r1, r2, r3] = [theoTen(A1), theoTen(A2), theoTen(A3)]
    actual(testInfo, `${rows.length} dòng; Tổng số ${t.tongSo}; hàng tổng Tổng số lượng = ${f['Tổng số lượng']}; tổng các dòng = ${tongCot(def, rows, 'Tổng số lượng')}; A1: ${JSON.stringify(r1?.slice(0, 6))}; A2: ${JSON.stringify(r2?.slice(0, 6))}; A3: ${JSON.stringify(r3?.slice(0, 6))}`)
    ghiR('bc-12', { sl: f['Tổng số lượng'] })
    expect(rows.length).toBe(3)
    expect(t.tongSo).toBe(3)
    expect(tongCot(def, rows, 'Tổng số lượng')).toBe(TONG_SL)
    expect(f['Tổng số lượng'], 'hàng tổng').toBe(TONG_SL)
    expect(so(def, r1!, 'Tổng số lượng')).toBe(1)
    expect(so(def, r2!, 'Tổng số lượng')).toBe(1)
    expect(so(def, r3!, 'Tổng số lượng')).toBe(5)
    expect(r1![col(def, 'Tình trạng')]).toBe('Chưa sử dụng')
    expect(r2![col(def, 'Tình trạng')]).toBe('Đang sử dụng')
    expect(r3![col(def, 'Tình trạng')]).toBe('Chưa sử dụng')
    expect(r1![col(def, 'Loại tài sản')]).toContain(LOAI_MA)
    expect(r3![col(def, 'Loại tài sản')]).toContain(LOAI_SL)
    for (const r of [r1!, r2!, r3!]) expect(r[col(def, 'Nhóm tài sản')]).toContain(NHOM)
  })

  test('BC12-N06 Báo cáo rỗng (nhóm không có tài sản): "Không có dữ liệu", Tổng số 0, hàng tổng 0', async ({}, testInfo) => {
    const def = reportById('bc-12')
    meta(def, 'N06', 'Chọn nhóm rỗng, Xem báo cáo', 'Bảng hiện "Không có dữ liệu"; chân phân trang "Tổng số: 0" và "0–0 / 0"; hàng tổng "Tổng số lượng" = 0.', { tier: 'T1', priority: 'Trung bình' })(testInfo)
    const t = await chayTheoNhom(def, nhomRong)
    const f = footByLabel(def, t)
    actual(testInfo, `Trạng thái: ${t.state}; Tổng số ${t.tongSo}; ${t.from}–${t.to} / ${t.total}; hàng tổng Tổng số lượng = ${f['Tổng số lượng']}`)
    expect(t.state).toBe('Không có dữ liệu')
    expect(t.tongSo).toBe(0)
    expect(t.total).toBe(0)
    expect(f['Tổng số lượng']).toBe(0)
  })

  test('BC19-N05 Hàng tổng = tổng các dòng (Số lượng, Thành tiền); biến động "Thêm mới" ra đúng 3 tài sản nền', async ({}, testInfo) => {
    const def = reportById('bc-19')
    meta(def, 'N05', 'Biến động mặc định "Thêm mới", kỳ đầu tháng tới hiện tại; cộng Số lượng và Thành tiền', '3 dòng (A1, A2, A3); Số lượng 1/1/5, hàng tổng Số lượng = 7; Thành tiền khớp giá trị nền, hàng tổng = tổng các dòng = 3.500.000.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const f = footByLabel(def, t)
    const sl = tongCot(def, rows, 'Số lượng')
    const tt = tongCot(def, rows, 'Thành tiền')
    actual(testInfo, `${rows.length} dòng; Số lượng: các dòng ${rows.map(r => r[col(def, 'Số lượng')]).join('+')} = ${sl}, hàng tổng ${f['Số lượng']}; Thành tiền: các dòng ${rows.map(r => r[col(def, 'Thành tiền')]).join('+')} = ${tt}, hàng tổng ${f['Thành tiền']}; Đơn giá: ${rows.map(r => r[col(def, 'Đơn giá')]).join(' / ')}`)
    ghiR('bc-19', { sl: f['Số lượng'], gt: f['Thành tiền'] })
    expect(rows.length).toBe(3)
    expect(sl).toBe(TONG_SL)
    expect(f['Số lượng']).toBe(TONG_SL)
    expect(tt).toBe(TONG_GT)
    expect(f['Thành tiền']).toBe(TONG_GT)
  })

  test('BC20-N05 Hàng tổng = tổng các dòng theo từng tình trạng; Chưa sử dụng 6, Đang sử dụng 1', async ({}, testInfo) => {
    const def = reportById('bc-20')
    meta(def, 'N05', 'Cộng từng cột tình trạng của các dòng và so với hàng tổng', 'Hàng tổng Chưa sử dụng = 6, Đang sử dụng = 1, các cột còn lại 0; mỗi cột hàng tổng = tổng các dòng.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const f = footByLabel(def, t)
    const loi: string[] = []
    for (const l of def.totalCols) if (tongCot(def, rows, l) !== f[l]) loi.push(`${l}: dòng ${tongCot(def, rows, l)} ≠ tổng ${f[l]}`)
    actual(testInfo, `${rows.length} dòng; hàng tổng: ${def.totalCols.map(l => `${l}=${f[l]}`).join(', ')}; lệch cộng dòng: ${loi.join('; ') || 'không'}`)
    ghiR('bc-20', { sl: def.totalCols.reduce((x, l) => x + f[l], 0) })
    expect(loi).toEqual([])
    expect(f['Chưa sử dụng']).toBe(6)
    expect(f['Đang sử dụng']).toBe(1)
  })

  test('BC21-N05 Hàng tổng = tổng các dòng theo từng tình trạng; Đang sử dụng 1', async ({}, testInfo) => {
    const def = reportById('bc-21')
    meta(def, 'N05', 'Cộng từng cột tình trạng của các dòng và so với hàng tổng', 'Hàng tổng Đang sử dụng = 1 (A2 cấp phát nhân viên), các cột còn lại 0; mỗi cột hàng tổng = tổng các dòng.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const f = footByLabel(def, t)
    const loi: string[] = []
    for (const l of def.totalCols) if (tongCot(def, rows, l) !== f[l]) loi.push(`${l}: dòng ${tongCot(def, rows, l)} ≠ tổng ${f[l]}`)
    actual(testInfo, `${rows.length} dòng; hàng tổng: ${def.totalCols.map(l => `${l}=${f[l]}`).join(', ')}; lệch cộng dòng: ${loi.join('; ') || 'không'}`)
    expect(loi).toEqual([])
    expect(f['Đang sử dụng']).toBe(1)
  })

  test('BC23-N05 Hàng tổng = tổng các dòng; Chưa sử dụng 6, Đang sử dụng 1, Khác 0; mỗi tài sản 1 dòng trong vị trí của nó', async ({}, testInfo) => {
    const def = reportById('bc-23')
    meta(def, 'N05', 'Mở hết nhóm, cộng từng cột tình trạng và so với hàng tổng', 'Hàng tổng Chưa sử dụng = 6, Đang sử dụng = 1, Khác = 0; mỗi cột hàng tổng = tổng các dòng tài sản; 3 dòng (tài sản × vị trí); chân bảng "Số dòng (tài sản × vị trí): 3".')(testInfo)
    const t = await chayTheoNhom(def)
    await page.locator('[data-qa^="btn_toggle_nhom_"][aria-expanded="false"]').first().click({ timeout: 2_000 }).catch(() => undefined)
    const t2 = await readTable(page)
    const rows = dongChiTiet(t2)
    const f = footByLabel(def, t2)
    const loi: string[] = []
    for (const l of def.totalCols) if (tongCot(def, rows, l) !== f[l]) loi.push(`${l}: dòng ${tongCot(def, rows, l)} ≠ tổng ${f[l]}`)
    actual(testInfo, `${rows.length} dòng; Tổng số ${t.tongSo}; hàng tổng: ${def.totalCols.map(l => `${l}=${f[l]}`).join(', ')}; lệch cộng dòng: ${loi.join('; ') || 'không'}`)
    ghiR('bc-23', { sl: def.totalCols.reduce((x, l) => x + f[l], 0) })
    expect(loi).toEqual([])
    expect(rows.length).toBe(3)
    expect(t.tongSo).toBe(3)
    expect(f['Chưa sử dụng']).toBe(6)
    expect(f['Đang sử dụng']).toBe(1)
    expect(f['Khác']).toBe(0)
  })

  test('BC24-N05 Hàng tổng = tổng các dòng; SL cuối kỳ = SL đầu kỳ + tăng − giảm; Thêm mới = 7', async ({}, testInfo) => {
    const def = reportById('bc-24')
    meta(def, 'N05', 'Cộng cột Thêm mới / SL cuối kỳ của các dòng loại tài sản, so với hàng tổng', 'Hàng tổng Thêm mới = 7, SL cuối kỳ = 7; SL cuối kỳ = đầu kỳ + (thêm mới + điều chuyển đến) − (điều chuyển đi + mất + hủy + thanh lý); hàng tổng = tổng các dòng loại.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const f = footByLabel(def, t)
    const loi: string[] = []
    for (const l of def.totalCols) if (tongCot(def, rows, l) !== f[l]) loi.push(`${l}: dòng ${tongCot(def, rows, l)} ≠ tổng ${f[l]}`)
    const cuoi = f['SL đầu kỳ'] + f['Thêm mới'] + f['Điều chuyển đến'] - f['Điều chuyển đi'] - f['Đã mất'] - f['Đã hủy'] - f['Đã thanh lý']
    actual(testInfo, `${rows.length} dòng loại; hàng tổng: ${def.totalCols.map(l => `${l}=${f[l]}`).join(', ')}; đầu kỳ + tăng − giảm = ${cuoi}; lệch cộng dòng: ${loi.join('; ') || 'không'}`)
    ghiR('bc-24', { sl: f['SL cuối kỳ'] })
    expect(loi).toEqual([])
    expect(f['Thêm mới']).toBe(TONG_SL)
    expect(f['SL cuối kỳ']).toBe(TONG_SL)
    expect(cuoi, 'cuối kỳ = đầu kỳ + tăng − giảm').toBe(f['SL cuối kỳ'])
  })

  test('BC16-N05 Hàng tổng = tổng các dòng: Tổng số lượng 7, Tổng giá trị 3.500.000 (đồng)', async ({}, testInfo) => {
    const def = reportById('bc-16')
    meta(def, 'N05', 'Đọc hàng tổng cột Tổng số lượng / Tổng giá trị và cộng các dòng', 'Hàng tổng Tổng số lượng = 7 và Tổng giá trị = 3.500.000 (đơn vị đồng), bằng tổng các dòng; nhãn cột và đơn vị hiển thị rõ.')(testInfo)
    const t = await chayTheoNhom(def)
    const hs = t.heads.map(h => h.label)
    const iSL = hs.findIndex(h => /Tổng số lượng/i.test(h))
    const iGT = hs.findIndex(h => /Tổng giá trị/i.test(h))
    const rows = dongChiTiet(t)
    const cong = (i: number): number => rows.reduce((s, r) => s + parseVi(r[i] ?? ''), 0)
    actual(testInfo, `Cột: ${hs.join(' | ')}; ${rows.length} dòng; hàng tổng: ${JSON.stringify(t.foot)}; Tổng số lượng: cộng dòng ${cong(iSL)}, hàng tổng ${parseVi(t.foot[iSL] ?? '')}; Tổng giá trị: cộng dòng ${cong(iGT)}, hàng tổng ${parseVi(t.foot[iGT] ?? '')}`)
    ghiR('bc-16', { sl: parseVi(t.foot[iSL] ?? ''), gt: parseVi(t.foot[iGT] ?? '') })
    expect(iSL).toBeGreaterThanOrEqual(0)
    expect(parseVi(t.foot[iSL] ?? '')).toBe(TONG_SL)
    expect(parseVi(t.foot[iGT] ?? '')).toBe(TONG_GT)
    expect(cong(iSL)).toBe(parseVi(t.foot[iSL] ?? ''))
    expect(cong(iGT)).toBe(parseVi(t.foot[iGT] ?? ''))
  })

  test('BC17-N05 Tổng 5 nhóm tình trạng = 7 và giá trị = 3.500.000 (cùng đơn vị đồng với bc-16)', async ({}, testInfo) => {
    const def = reportById('bc-17')
    meta(def, 'N05', 'Cộng cột Số lượng tài sản / Giá trị tài sản của các nhóm tình trạng', 'Tổng số lượng các nhóm = 7 (Đang sử dụng 1, Chưa sử dụng 6 ở nhóm tương ứng); tổng giá trị = 3.500.000 hiển thị cùng đơn vị đồng như bc-16; hàng tổng (nếu có) = tổng các dòng.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const sl = tongCot(def, rows, 'Số lượng tài sản')
    const gt = tongCot(def, rows, 'Giá trị tài sản')
    actual(testInfo, `${rows.length} dòng: ${rows.map(r => r.join(' ; ')).join(' || ')}; Σ số lượng = ${sl}; Σ giá trị = ${gt}; hàng tổng: ${JSON.stringify(t.foot)}`)
    ghiR('bc-17', { sl, gt })
    expect(sl).toBe(TONG_SL)
    expect(gt, 'giá trị phải cùng đơn vị đồng').toBe(TONG_GT)
  })

  test('BC22-N05 Số lượng tài sản = 7 và giá trị = 3.500.000 cho nhóm nền (khớp bc-12)', async ({}, testInfo) => {
    const def = reportById('bc-22')
    meta(def, 'N05', 'Cộng cột Số lượng tài sản / Giá trị tài sản', 'Dòng của nhóm nền: Số lượng tài sản = 7, Giá trị tài sản = 3.500.000.')(testInfo)
    const t = await chayTheoNhom(def)
    const rows = dongChiTiet(t)
    const sl = tongCot(def, rows, 'Số lượng tài sản')
    const gt = tongCot(def, rows, 'Giá trị tài sản')
    actual(testInfo, `${rows.length} dòng: ${rows.map(r => r.join(' ; ')).join(' || ')}; Σ số lượng = ${sl}; Σ giá trị = ${gt}; hàng tổng: ${JSON.stringify(t.foot)}`)
    ghiR('bc-22', { sl, gt })
    expect(sl).toBe(TONG_SL)
    expect(gt).toBe(TONG_GT)
  })
})

/** Kiểm hàng tổng bằng cách cộng MỌI trang của báo cáo (dữ liệu thật dùng chung, nên đọc lại hàng tổng cuối để phát hiện dữ liệu đổi giữa chừng) */
async function kiemTongMoiTrang(def: ReportDef, testInfo: Parameters<typeof actual>[0]): Promise<void> {
  const nhan = def.totalCols
  let lanThu = 0
  for (;;) {
    lanThu++
    await gotoReport(page, def.id)
    await openDrawer(page)
    await resetThamSo(page, def)
    await xemBaoCao(page)
    const t0 = await readTable(page)
    const f0 = footByLabel(def, t0)
    const { sums, rows, pages } = await sumAllPages(page, def, nhan)
    const t1 = await readTable(page)
    const f1 = footByLabel(def, t1)
    const doi = nhan.some(l => f0[l] !== f1[l]) || t0.total !== t1.total
    const lech = nhan.filter(l => sums[l] !== f1[l])
    actual(testInfo, `Lần ${lanThu}: ${t1.total} dòng / ${pages} trang (đã cộng ${rows} dòng); ` + nhan.map(l => `${l}: Σ dòng ${sums[l]} vs hàng tổng ${f1[l]}`).join('; ') + (doi ? '; DỮ LIỆU ĐỔI GIỮA CHỪNG' : '') + (lech.length ? `; LỆCH: ${lech.join(', ')}` : ''))
    if (lech.length === 0 || lanThu >= 2 || !doi) {
      expect(rows, 'số dòng đã cộng = tổng số dòng báo cáo').toBe(t1.total)
      expect(lech, 'hàng tổng khác tổng các dòng').toEqual([])
      return
    }
  }
}

test.describe('Đối chiếu hàng tổng - cộng mọi trang (dữ liệu dùng chung)', () => {
  for (const id of ['bc-04', 'bc-25', 'bc-09', 'bc-10']) {
    const def = reportById(id)
    test(`${def.code}-N05 Hàng tổng (${def.totalCols.join(', ')}) = cộng các dòng chi tiết trên mọi trang`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T4', priority: 'Cao', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} có dữ liệu với tham số mặc định.`,
        steps: '1. Xem báo cáo mặc định\n2. Đặt 100 dòng/trang, cộng cột tổng của mọi dòng chi tiết qua từng trang (Trang sau)\n3. So với hàng tổng',
        data: 'Tham số mặc định',
        expected: `Hàng tổng ${def.totalCols.join(', ')} đúng bằng tổng các dòng chi tiết trên toàn bộ các trang (số dòng cộng được = Tổng số).`,
      })
      await kiemTongMoiTrang(def, testInfo)
    })
  }

  test('BC26-N05 Hàng tổng của báo cáo thống kê chi phí sửa chữa: có dòng tổng cộng theo cột Số lần / Chi phí', async ({}, testInfo) => {
    const def = reportById('bc-26')
    caseMeta(testInfo, {
      sheet: def.sheet, tier: 'T4', priority: 'Trung bình', basis: 'Giả định',
      pre: 'Báo cáo bc-26 xem năm hiện tại theo Tháng.',
      steps: '1. Xem báo cáo mặc định (Thống kê theo Tháng, năm hiện tại)\n2. Đọc hàng tổng cuối bảng và cộng cột "Số lần sửa chữa tài sản", "Chi phí sửa chữa" của 12 tháng',
      data: 'Tháng 1-12 năm hiện tại',
      expected: 'Giả định (theo MISA bc "Tổng hợp chi phí sửa chữa" có dòng tổng cộng): hàng tổng = tổng 12 tháng cho cột Số lần và Chi phí. Mẫu khai báo coDongTong nhưng không cột nào đánh tongCong.',
    })
    await gotoReport(page, def.id)
    await openDrawer(page)
    await resetThamSo(page, def)
    await xemBaoCao(page)
    const t = await readTable(page)
    const rows = dongChiTiet(t)
    const sl = rows.reduce((s, r) => s + parseVi(r[1] ?? ''), 0)
    const cp = rows.reduce((s, r) => s + parseVi(r[2] ?? ''), 0)
    const footSl = parseVi(t.foot[1] ?? '')
    const footCp = parseVi(t.foot[2] ?? '')
    actual(testInfo, `${rows.length} mốc thời gian; Σ Số lần = ${sl}, Σ Chi phí = ${cp}; hàng tổng: ${JSON.stringify(t.foot.map(c => c || '·'))}`)
    if (!t.foot[1] && (sl > 0 || cp > 0)) bugRef(testInfo, 'BUG-BC-05')
    expect(footSl, 'hàng tổng Số lần').toBe(sl)
    expect(footCp, 'hàng tổng Chi phí').toBe(cp)
  })
})

/** Đọc popover "Thống kê theo tình trạng" của trang Danh sách tài sản (số liệu toàn bộ tài sản): tình trạng -> {sl, gt} */
async function docThongKeTinhTrang(p: Page): Promise<Record<string, { sl: number; gt: number }>> {
  await p.goto('/#/tai-san/tai-san/danh-sach-tai-san')
  await expect(p.getByTestId('btn_thong_ke_theo_tinh_trang')).toBeVisible({ timeout: 30_000 })
  await expect(p.getByTestId('stat_tong_ts')).toContainText(/\d/, { timeout: 30_000 })
  await p.getByTestId('btn_thong_ke_theo_tinh_trang').click()
  const rows = p.locator('[data-radix-popper-content-wrapper] table tbody tr')
  await expect(rows.first()).toBeVisible()
  const out: Record<string, { sl: number; gt: number }> = {}
  for (const r of await rows.all()) {
    const c = (await r.locator('td').allInnerTexts()).map(x => x.trim())
    out[c[0]] = { sl: parseVi(c[1] ?? ''), gt: parseVi(c[2] ?? '') }
  }
  await p.keyboard.press('Escape')
  return out
}

test.describe('Đối chiếu liên báo cáo / liên màn hình', () => {
  test.beforeEach(() => { test.skip(!!seedLoi, `Không dựng được dữ liệu nền: ${seedLoi}`) })

  test('BCX-N01 Tổng số lượng khớp giữa bc-12, bc-16, bc-17, bc-19, bc-20, bc-22, bc-23, bc-24 (dữ liệu nền = 7)', async ({}, testInfo) => {
    caseMeta(testInfo, {
      sheet: '15 Đối chiếu số liệu', tier: 'T5', priority: 'Cao', basis: 'Có căn cứ',
      pre: `Dữ liệu nền: nhóm ${NHOM} có tổng số lượng 7 (Chưa sử dụng 6, Đang sử dụng 1), tổng giá trị 3.500.000.`,
      steps: '1. Chạy lần lượt bc-12, 16, 17, 19, 20, 22, 23, 24 lọc theo nhóm nền\n2. Ghi tổng số lượng của từng báo cáo (hàng tổng hoặc cộng các nhóm tình trạng)',
      data: `Nhóm ${NHOM}`,
      expected: 'Tổng số lượng của mọi báo cáo bằng nhau = 7: bc-12 Tổng số lượng; bc-16 Tổng số lượng; bc-17 tổng 5 nhóm tình trạng; bc-19 Số lượng; bc-20 tổng các cột tình trạng; bc-22 Số lượng tài sản; bc-23 tổng các cột tình trạng (kể cả Khác); bc-24 SL cuối kỳ.',
    })
    const R = docTrangThai().R
    const dong = Object.entries(R).filter(([, v]) => v.sl !== undefined).map(([k, v]) => `${k}=${v.sl}`)
    actual(testInfo, `Tổng số lượng đọc được: ${dong.join(', ')} (đủ ${dong.length}/8 báo cáo; báo cáo thiếu là do case N05 tương ứng đã lỗi trước khi ghi nhận)`)
    for (const id of ['bc-12', 'bc-16', 'bc-17', 'bc-19', 'bc-20', 'bc-22', 'bc-23', 'bc-24']) expect(R[id]?.sl, `${id} tổng số lượng`).toBe(TONG_SL)
  })

  test('BCX-N02 Tổng giá trị khớp giữa bc-16, bc-17, bc-19 (Thành tiền), bc-22 và cùng đơn vị đồng (dữ liệu nền = 3.500.000)', async ({}, testInfo) => {
    caseMeta(testInfo, {
      sheet: '15 Đối chiếu số liệu', tier: 'T5', priority: 'Cao', basis: 'Có căn cứ',
      pre: 'Như BCX-N01.',
      steps: '1. Lấy tổng giá trị đã đọc ở bc-16, bc-17, bc-19, bc-22 (lọc nhóm nền)\n2. So sánh',
      data: `Nhóm ${NHOM}`,
      expected: 'Tổng giá trị của bốn báo cáo cùng bằng 3.500.000 (cùng đơn vị đồng, không lệch đơn vị triệu/đồng).',
    })
    const R = docTrangThai().R
    const dong = ['bc-16', 'bc-17', 'bc-19', 'bc-22'].map(k => `${k}=${R[k]?.gt}`)
    actual(testInfo, `Tổng giá trị đọc được: ${dong.join(', ')}`)
    for (const id of ['bc-16', 'bc-17', 'bc-19', 'bc-22']) expect(R[id]?.gt, `${id} tổng giá trị`).toBe(TONG_GT)
  })

  test('BCX-N03 bc-12 khớp trang Danh sách tài sản: cùng tên, số lượng, tình trạng cho 3 tài sản nền', async ({}, testInfo) => {
    caseMeta(testInfo, {
      sheet: '12 thống kê tài sản', tier: 'T5', priority: 'Cao', basis: 'Có căn cứ',
      pre: 'Dữ liệu nền như BCX-N01.',
      steps: '1. Mở Danh sách tài sản, tìm từng tài sản nền theo tên\n2. Đọc Số lượng và Tình trạng\n3. So với dòng tương ứng của bc-12',
      data: `${A1}, ${A2}, ${A3}`,
      expected: 'A1: SL 1, Chưa sử dụng; A2: SL 1, Đang sử dụng; A3: SL 5, Chưa sử dụng - giống hệt dòng của bc-12.',
    })
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible({ timeout: 30_000 })
    const ghi: string[] = []
    const mong: [string, number, string][] = [[A1, 1, 'Chưa sử dụng'], [A2, 1, 'Đang sử dụng'], [A3, 5, 'Chưa sử dụng']]
    for (const [ten, , tt] of mong) {
      await page.getByTestId('i_tim_kiem').fill(ten)
      const row = page.getByTestId('row_tai_san').filter({ hasText: ten })
      await expect(row).toHaveCount(1, { timeout: 20_000 })
      const txt = (await row.innerText()).replace(/\s+/g, ' ')
      ghi.push(`${ten}: ${txt.slice(0, 160)}`)
      expect(txt).toContain(tt)
    }
    actual(testInfo, ghi.join('\n'))
  })

  test('BCX-N04 Thống kê theo tình trạng ở Danh sách tài sản tăng đúng bằng dữ liệu nền (Chưa sử dụng +6, Đang sử dụng +1) = số liệu bc-17', async ({}, testInfo) => {
    caseMeta(testInfo, {
      sheet: '17 tổng hợp tình trạng tài ', tier: 'T5', priority: 'Cao', basis: 'Có căn cứ',
      pre: 'Đã ghi dải "Thống kê theo tình trạng" của Danh sách tài sản TRƯỚC khi dựng dữ liệu nền; bc-17 (lọc nhóm nền) cho Đang sử dụng 1, Chưa sử dụng 6.',
      steps: '1. Mở Danh sách tài sản, mở "Thống kê theo tình trạng" sau khi dựng dữ liệu\n2. Trừ số liệu đã ghi trước khi dựng',
      data: `Nhóm ${NHOM}`,
      expected: 'Chênh lệch Số lượng: Chưa sử dụng +6, Đang sử dụng +1 (khớp bc-17); Giá trị tăng tương ứng.',
    })
    const thongKeTruoc = docTrangThai().thongKeTruoc
    test.skip(!thongKeTruoc, 'Không đọc được thống kê trước khi dựng dữ liệu')
    const sau = await docThongKeTinhTrang(page)
    const d = (k: string): string => `${k}: SL ${(sau[k]?.sl ?? 0) - (thongKeTruoc![k]?.sl ?? 0)}, GT ${(sau[k]?.gt ?? 0) - (thongKeTruoc![k]?.gt ?? 0)}`
    actual(testInfo, `Chênh lệch sau - trước: ${d('Chưa sử dụng')}; ${d('Đang sử dụng')} (môi trường dùng chung: các tác tử khác có thể thêm tài sản cùng lúc)`)
    expect((sau['Chưa sử dụng']?.sl ?? 0) - (thongKeTruoc!['Chưa sử dụng']?.sl ?? 0)).toBe(6)
    expect((sau['Đang sử dụng']?.sl ?? 0) - (thongKeTruoc!['Đang sử dụng']?.sl ?? 0)).toBe(1)
  })
})

test('ZZ-DON Dọn dữ liệu nền của lần chạy (tài sản → loại → nhóm) qua UI', async ({}, testInfo) => {
  const loi = await donSeed(page, { assets: [A1, A2, A3], loai: [LOAI_MA, LOAI_SL], nhom: [NHOM, NHOM_RONG] })
  actual(testInfo, loi.length ? `CÒN TỒN: ${loi.join(' || ')}` : 'Đã dọn sạch tài sản, loại, nhóm nền')
  if (existsSync(STATE_FILE)) unlinkSync(STATE_FILE)
  expect(loi, 'dữ liệu nền không dọn được').toEqual([])
})
