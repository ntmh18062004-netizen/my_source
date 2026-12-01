import { test, expect, type Page } from '@playwright/test'
import { actual, caseMeta, dongChiTiet, evidenceOnFail, footByLabel, gotoReport, openDrawer, parseVi, readTable, reportById, resetThamSo, waitLoaded, xemBaoCao, type ReportDef } from '../../helpers/bao-cao'

/**
 * Báo cáo tài sản - ĐỐI CHIẾU VỚI MÀN NGUỒN (không cần dữ liệu nền riêng, dùng bản ghi có sẵn):
 *  - bc-09 ↔ Tài sản cho mượn (/#/tai-san/tai-san/tai-san-cho-muon, tab "Biên bản mượn tài sản"): cùng số biên bản → cùng Bên mượn, Ngày cho mượn,
 *    "Số lượng TS" của biên bản = số dòng của biên bản trong bc-09.
 *  - bc-10 ↔ Tài sản cho thuê (/#/tai-san/tai-san/tai-san-cho-thue, tab "Hợp đồng thuê tài sản"): cùng hợp đồng → cùng Bên thuê, Ngày cho thuê,
 *    "Số lượng tài sản" = số dòng của hợp đồng trong bc-10, "Doanh thu cho thuê" = tổng Doanh thu của các dòng.
 * Bẫy: cả bc-09/10 và 2 trang nguồn tìm theo từ khóa ở BE (debounce 800 ms) → chờ đúng phản hồi có keyword; chọn bản ghi nhiều tháng tuổi (kỳ mặc định
 * đầu tháng tới hiện tại) để các tác tử khác không đổi giữa chừng.
 */
test.setTimeout(300_000)
test.use({ actionTimeout: 30_000 })

test.afterEach(async ({ page }, testInfo) => { await evidenceOnFail(page, testInfo) })

/** Gõ từ khóa vào ô có data-qa và chờ phản hồi BE có đúng từ khóa */
async function timKiem(page: Page, qa: string, tuKhoa: string, urlPart: RegExp): Promise<void> {
  const resp = page.waitForResponse(r => urlPart.test(r.url()) && r.url().includes(`keyword=${encodeURIComponent(tuKhoa)}`), { timeout: 30_000 })
  await page.getByTestId(qa).fill(tuKhoa)
  await resp
}

/** Giá trị ô của dòng theo id cột (th data-qa = th_<id>) */
async function oTheoCot(page: Page, row: ReturnType<Page['locator']>, id: string): Promise<string> {
  const heads = await page.locator('thead th').evaluateAll(ths => ths.map(t => t.getAttribute('data-qa') ?? ''))
  const i = heads.indexOf(`th_${id}`)
  if (i < 0) throw new Error(`Không thấy cột ${id}; có: ${heads.join(',')}`)
  return ((await row.locator('td').nth(i).innerText()) ?? '').trim()
}

/** Xem báo cáo mặc định rồi chọn bản ghi (số biên bản / hợp đồng) có NHIỀU dòng nhất ở trang đầu để phép đếm số dòng không tầm thường */
async function docDongDau(def: ReportDef, page: Page, nhanKhoa: string): Promise<{ r: string[]; idx: (l: string) => number }> {
  await gotoReport(page, def.id)
  await openDrawer(page)
  await resetThamSo(page, def)
  await xemBaoCao(page)
  const t = await readTable(page)
  const dong = dongChiTiet(t)
  expect(dong.length, `${def.id} cần có dữ liệu để đối chiếu`).toBeGreaterThan(0)
  const k = def.cols.indexOf(nhanKhoa)
  const dem = new Map<string, number>()
  for (const r of dong) dem.set(r[k], (dem.get(r[k]) ?? 0) + 1)
  const khoa = [...dem.entries()].sort((a, b) => b[1] - a[1])[0][0]
  return { r: dong.find(r => r[k] === khoa)!, idx: l => def.cols.indexOf(l) }
}

test('BCX-N05 bc-09 khớp trang Tài sản cho mượn: Bên mượn, Ngày cho mượn, số dòng = "Số lượng TS" của biên bản', async ({ page }, testInfo) => {
  const def = reportById('bc-09')
  caseMeta(testInfo, {
    sheet: def.sheet, tier: 'T5', priority: 'Cao', basis: 'Có căn cứ',
    pre: 'Có biên bản cho mượn trong kỳ mặc định của bc-09 (đầu tháng tới hiện tại).',
    steps: '1. Xem bc-09 mặc định, chọn số biên bản có nhiều dòng nhất ở trang đầu\n2. Gõ số biên bản vào ô tìm kiếm bc-09: đọc số dòng, Bên mượn, Ngày cho mượn\n3. Mở Tài sản cho mượn > tab Biên bản mượn tài sản, tìm số biên bản đó',
    data: 'Số biên bản lấy từ báo cáo',
    expected: 'Trang nguồn có đúng 1 biên bản; Bên mượn và Ngày cho mượn giống bc-09; cột "Số lượng TS" = số dòng của biên bản trong bc-09.',
  })
  const { r, idx } = await docDongDau(def, page, 'Số biên bản')
  const soBB = r[idx('Số biên bản')]
  const ben = r[idx('Bên mượn')]
  const ngay = r[idx('Ngày cho mượn')]
  await timKiem(page, 'txt-tim-kiem-bao-cao-chi-tiet', soBB, /reports\/asset-loan-report/)
  await waitLoaded(page)
  const tb = await readTable(page)
  const soDong = tb.total
  await page.goto('/#/tai-san/tai-san/tai-san-cho-muon')
  await expect(page.getByTestId('page_tai_san_cho_muon')).toBeVisible({ timeout: 30_000 })
  // Biên bản mượn ngoài (BBCM...) nằm ở tab "Biên bản mượn tài sản"; mượn nội bộ (BBCN...) chỉ có dòng ở tab "Cho mượn nội bộ": tìm lần lượt ở 2 tab
  const tabs: [string, string][] = [['tab_bien_ban', 'row_bien_ban_cho_muon'], ['tab_noi_bo', 'row_tai_san_cho_muon_noi_bo']]
  let tabThay = ''
  let txt = ''
  let sl = 0
  for (const [tab, rowQa] of tabs) {
    await page.getByTestId(tab).click()
    await timKiem(page, 'i_tim_kiem', soBB, /asset-loans/)
    const rows = page.getByTestId(rowQa).filter({ hasText: soBB })
    const co = await rows.first().waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false)
    if (!co) continue
    tabThay = tab
    txt = (await rows.first().innerText()).replace(/\s+/g, ' ')
    sl = tab === 'tab_bien_ban' ? Number(await oTheoCot(page, rows.first(), 'assetCount')) : await rows.count()
    break
  }
  actual(testInfo, `bc-09: biên bản ${soBB}, Bên mượn "${ben}", Ngày cho mượn ${ngay}, ${soDong} dòng; trang nguồn (${tabThay || 'KHÔNG thấy ở tab Biên bản mượn tài sản lẫn Cho mượn nội bộ'}): "${txt.slice(0, 200)}"; số dòng/Số lượng TS = ${sl}`)
  expect(tabThay, 'biên bản của bc-09 phải có ở 1 trong 2 tab của trang Tài sản cho mượn').not.toBe('')
  expect(txt).toContain(ngay)
  expect(sl, 'Số lượng TS / số dòng của biên bản = số dòng trong bc-09').toBe(soDong)
})

test('BCX-N06 bc-10 khớp trang Tài sản cho thuê: Bên thuê, Ngày cho thuê, số dòng và Doanh thu của hợp đồng', async ({ page }, testInfo) => {
  const def = reportById('bc-10')
  caseMeta(testInfo, {
    sheet: def.sheet, tier: 'T5', priority: 'Cao', basis: 'Có căn cứ',
    pre: 'Có hợp đồng cho thuê trong kỳ mặc định của bc-10 (đầu tháng tới hiện tại).',
    steps: '1. Xem bc-10 mặc định, chọn Hợp đồng thuê có nhiều dòng nhất ở trang đầu\n2. Gõ số hợp đồng vào ô tìm kiếm bc-10: đọc số dòng, tổng Doanh thu, Bên thuê, Ngày cho thuê\n3. Mở Tài sản cho thuê > tab Hợp đồng thuê tài sản, tìm hợp đồng đó',
    data: 'Số hợp đồng lấy từ báo cáo',
    expected: 'Trang nguồn có đúng 1 hợp đồng; Bên thuê, Ngày cho thuê giống bc-10; "Số lượng tài sản" = số dòng của hợp đồng trong bc-10; "Doanh thu cho thuê" = hàng tổng Doanh thu của bc-10 khi lọc hợp đồng đó.',
  })
  const { r, idx } = await docDongDau(def, page, 'Hợp đồng thuê')
  const hd = r[idx('Hợp đồng thuê')]
  const ben = r[idx('Bên thuê')]
  const ngay = r[idx('Ngày cho thuê')]
  await timKiem(page, 'txt-tim-kiem-bao-cao-chi-tiet', hd, /reports\/asset-lease-out-report|reports\/.*lease/)
  await waitLoaded(page)
  const tb = await readTable(page)
  const soDong = tb.total
  const doanhThu = footByLabel(def, tb)['Doanh thu']
  await page.goto('/#/tai-san/tai-san/tai-san-cho-thue')
  await expect(page.getByTestId('page_tai_san_cho_thue')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('tab_hop_dong').click()
  await timKiem(page, 'i_tim_kiem', hd, /asset-lease-outs/)
  const row = page.getByTestId('row_hop_dong').filter({ hasText: hd })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  const txt = (await row.innerText()).replace(/\s+/g, ' ')
  const sl = Number((await oTheoCot(page, row, 'assetCount')).replace(/\D/g, ''))
  const dt = (await oTheoCot(page, row, 'totalRevenue')).replace(/[^\d,.-]/g, '')
  actual(testInfo, `bc-10: hợp đồng ${hd}, Bên thuê "${ben}", Ngày cho thuê ${ngay}, ${soDong} dòng, Doanh thu ${doanhThu}; trang nguồn: "${txt.slice(0, 200)}"; Số lượng tài sản = ${sl}; Doanh thu cho thuê = ${dt}`)
  expect(txt).toContain(ben)
  expect(txt).toContain(ngay)
  expect(sl, 'Số lượng tài sản của hợp đồng = số dòng trong bc-10').toBe(soDong)
  expect(dt === '' ? 0 : Number(dt.replace(/\./g, '').replace(',', '.')), 'Doanh thu cho thuê = hàng tổng Doanh thu bc-10').toBe(doanhThu)
})

test('BCX-N09 bc-26 khớp bc-04: cùng tháng 10/2026, "Số lần sửa chữa" = số dòng bc-04 và "Chi phí sửa chữa" = tổng Chi phí thực tế bc-04', async ({ page }, testInfo) => {
  const d04 = reportById('bc-04')
  const d26 = reportById('bc-26')
  caseMeta(testInfo, {
    sheet: d26.sheet, tier: 'T5', priority: 'Cao', basis: 'Giả định',
    pre: 'Có phiếu sửa chữa hoàn thành trong tháng 10/2026 (BE dùng chung; các tác tử khác có thể hoàn thành thêm trong lúc chạy).',
    steps: '1. bc-04: Từ ngày 01-10-2026 đến 31-10-2026, Tình trạng sửa chữa "Tất cả": ghi Tổng số dòng và hàng tổng Chi phí thực tế\n2. bc-26: Thống kê theo Tháng, Từ tháng 10 Đến tháng 10 năm 2026: đọc dòng "Tháng 10"',
    data: 'Tháng 10/2026',
    expected: 'Giả định (cùng nguồn dữ liệu sửa chữa hoàn thành): Số lần sửa chữa tài sản của Tháng 10 = số dòng bc-04; Chi phí sửa chữa của Tháng 10 = hàng tổng Chi phí thực tế bc-04.',
  })
  await gotoReport(page, d04.id)
  const dlg = await openDrawer(page)
  await resetThamSo(page, d04)
  await dlg.getByTestId('dt_ky_tu_ngay').fill('01-10-2026')
  await dlg.getByTestId('dt_ky_den_ngay').fill('31-10-2026')
  await xemBaoCao(page)
  const t04 = await readTable(page)
  const soDong04 = t04.total
  const cp04 = footByLabel(d04, t04)['Chi phí thực tế']
  await gotoReport(page, d26.id)
  const dlg26 = await openDrawer(page)
  await resetThamSo(page, d26)
  await dlg26.getByTestId('sel_tu_thang').click()
  await page.getByRole('option', { name: '10', exact: true }).click()
  await dlg26.getByTestId('sel_den_thang').click()
  await page.getByRole('option', { name: '10', exact: true }).click()
  await xemBaoCao(page)
  const t26 = await readTable(page)
  const dong10 = dongChiTiet(t26).find(r => r[0] === 'Tháng 10')
  const sl26 = parseVi(dong10?.[1] ?? '')
  const cp26 = parseVi(dong10?.[2] ?? '')
  actual(testInfo, `bc-04 (01-31/10/2026): ${soDong04} dòng, Chi phí thực tế ${cp04}; bc-26 dòng "Tháng 10": Số lần ${sl26}, Chi phí ${cp26}`)
  expect(dong10, 'bc-26 phải có dòng Tháng 10').toBeTruthy()
  expect(sl26, 'Số lần sửa chữa = số dòng bc-04').toBe(soDong04)
  expect(cp26, 'Chi phí sửa chữa = tổng Chi phí thực tế bc-04').toBe(cp04)
})
