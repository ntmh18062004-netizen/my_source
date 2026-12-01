import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { readFileSync } from 'node:fs'
import { AUTH_STATE } from '../../helpers/taisan'
import {
  BC_LIST_ROUTE, REPORTS, actual, attachGuard, bugRef, caseMeta, chonMuc, dialog, dongChiTiet, dongPhu, doiSoDong, evidenceOnFail, gotoReport,
  moHetNhom, openDrawer, pagination, parseVi, readTable, resetThamSo, toastText, trangDau, trangSau, waitLoaded, xemBaoCao,
  type BcTable, type Guard, type ReportDef,
} from '../../helpers/bao-cao'

/**
 * Báo cáo tài sản - KHUÔN CHUNG cho 14 báo cáo (bc-04, 09, 10, 12, 16, 17, 19..26): mỗi báo cáo 1 describe, mỗi khuôn 1 case BCxx-Nnn.
 * Route: /#/tai-san/dashboard/bao-cao (danh sách) và /#/tai-san/dashboard/bao-cao/:id (trang chi tiết dùng chung).
 * data-qa đặc thù: btn-chon-tham-so, btn_xem_bao_cao, btn_xoa_dieu_kien, bang-bao-cao-chi-tiet, dong-tong-bao-cao, dong-phu-bao-cao,
 *   tieu-de-bao-cao, txt-tim-kiem-bao-cao-chi-tiet, btn-xuat-bao-cao, btn-in-bao-cao, btn-cai-dat-cot, phan-trang-bao-cao, btn_back.
 * Thiếu data-qa: nút phân trang (chỉ có title), ô Số dòng/trang, panel Thiết lập bảng (chọn theo role/text).
 * Bẫy: bộ lọc lần xem trước lưu SERVER theo tài khoản (luôn "Xóa điều kiện" trước); mỗi describe dùng 1 page chung (beforeAll) nên
 * test nào đổi trạng thái (tìm kiếm, ẩn cột, lọc cột) phải khôi phục; BE chậm 4-25 s -> chờ "Đang tải dữ liệu..." biến mất.
 * Đối chiếu số liệu/hàng tổng nằm ở bao-cao-doi-chieu.spec.ts.
 */
test.setTimeout(300_000)
test.use({ actionTimeout: 30_000 })

const TODAY = new Date()
const SEARCH_COL: Record<string, number> = { 'bc-04': 1, 'bc-25': 5, 'bc-09': 0, 'bc-10': 0, 'bc-14': 0 }
/** Thời gian chờ phản hồi BE của một lần tìm kiếm: ô tìm chờ 800 ms ngừng gõ rồi mới gọi, báo cáo chạy 4-25 s (qua VPN) nên chờ rộng */
const CHO_TIM_BE_MS = 120_000

for (const def of REPORTS) {
  test.describe(`${def.code} ${def.label}`, () => {
    let ctx: BrowserContext
    let page: Page
    let guard: Guard
    let ready = false
    let defaultState: string | null = null

    const id = (n: string): string => `${def.code}-${n}`
    const resetGuard = (): void => { guard.errors.length = 0; guard.http.length = 0 }
    const cellIdx = (label: string): number => def.cols.indexOf(label)

    test.beforeAll(async ({ browser }: { browser: Browser }) => {
      ctx = await browser.newContext({ storageState: AUTH_STATE, viewport: { width: 1440, height: 900 } })
      page = await ctx.newPage()
      // window.print thật mở hộp thoại in: thay bằng bộ đếm để kiểm tra nút In
      await page.addInitScript(() => {
        ;(window as unknown as { __printCalls: number }).__printCalls = 0
        window.print = () => { (window as unknown as { __printCalls: number }).__printCalls++ }
      })
      guard = attachGuard(page)
    })
    test.afterAll(async () => { await ctx?.close() })
    test.afterEach(async ({}, testInfo) => { await evidenceOnFail(page, testInfo) })

    /** Chạy báo cáo với tham số mặc định; báo cáo bị BE từ chối vì "Tất cả đơn vị" (vượt 500 cột) thì chọn 1 đơn vị cụ thể để các case sau có dữ liệu */
    async function chayHopLe(): Promise<{ defaultState: string | null; usedUnit: boolean }> {
      await gotoReport(page, def.id)
      await openDrawer(page)
      await resetThamSo(page, def)
      await xemBaoCao(page)
      let t = await readTable(page)
      const loi = t.state && t.state !== 'Không có dữ liệu' ? t.state : null
      let usedUnit = false
      if (loi && def.needUnit) {
        await gotoReport(page, def.id)
        await openDrawer(page)
        await chonMuc(page, 'cbo_donViQuanLy')
        await xemBaoCao(page)
        t = await readTable(page)
        usedUnit = true
      }
      ready = t.state === null
      return { defaultState: loi, usedUnit }
    }
    async function ensureData(): Promise<BcTable> {
      if (!ready) await chayHopLe()
      return readTable(page)
    }
    /** Dữ liệu cho các case phụ thuộc dòng: bc-16 với đơn vị duy nhất chọn được (không có tài sản) trả 0 dòng nên không thể thử -> Blocked kèm lý do thật */
    async function ensureRows(testInfo: Parameters<typeof actual>[0]): Promise<BcTable> {
      const t = await ensureData()
      if (def.id === 'bc-16' && dongChiTiet(t).length === 0) {
        const lyDo = 'Blocked: mặc định "Tất cả đơn vị" bị BE từ chối (vượt 500 cột) và đơn vị duy nhất chọn được trong ô "Đơn vị quản lý" không có tài sản nên báo cáo không có dòng nào để thử; xem đối chiếu có dữ liệu nền ở bao-cao-doi-chieu.spec.ts'
        actual(testInfo, lyDo)
        test.skip(true, lyDo)
      }
      return t
    }
    async function dongDrawer(): Promise<void> {
      if (await dialog(page).getByTestId('btn_huy_chon_tham_so').isVisible().catch(() => false)) {
        await dialog(page).getByTestId('btn_huy_chon_tham_so').click()
        await expect(dialog(page)).toBeHidden()
      }
    }

    // ───────────────────────────── N01 mở từ danh sách ─────────────────────────────
    test(`${id('N01')} Bấm dòng báo cáo ở trang danh sách: mở đúng trang chi tiết (URL /tai-san/dashboard/bao-cao/${def.id}), đúng tên`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Cao', basis: 'Có căn cứ',
        pre: 'Đăng nhập tài khoản đủ quyền; trang Báo cáo /#/tai-san/dashboard/bao-cao (portal gốc, cổng 3003).',
        steps: `1. Vào trang Báo cáo, chọn nhóm "Tất cả báo cáo"\n2. Đọc tên + nhóm ở dòng "${def.label}"\n3. Bấm dòng, quan sát URL và tiêu đề`,
        data: `Báo cáo ${def.id}`,
        expected: `Dòng có tên "${def.label}" ở nhóm "${def.group}"; bấm → URL /#/tai-san/dashboard/bao-cao/${def.id}; tiêu đề báo cáo đúng tên; không bị chuyển sang trang đăng nhập.`,
      })
      await page.goto(BC_LIST_ROUTE)
      await expect(page.getByTestId('page_bao_cao')).toBeVisible({ timeout: 20_000 })
      await page.getByTestId('btn-danh-muc-tat-ca').click()
      const row = page.getByTestId(`row-bao-cao-${def.id}`)
      await expect(row).toBeVisible()
      await expect(row.locator('td').nth(1)).toHaveText(def.label)
      await expect(row.locator('td').nth(2)).toHaveText(def.group)
      await row.click()
      await expect.poll(() => page.url(), { timeout: 8_000 }).toMatch(/#\/(tai-san\/)?(dashboard\/bao-cao\/[a-z0-9-]+|auth\/login)$|#\/auth\/login$/)
      const url = page.url().replace(/^https?:\/\/[^/]+/, '')
      const tieuDe = await page.getByTestId('tieu-de-bao-cao').count()
      actual(testInfo, `Dòng "${def.label}" / nhóm "${def.group}" → sau khi bấm URL = ${url}; ${tieuDe ? 'có' : 'KHÔNG có'} tiêu đề báo cáo${url.includes('auth/login') ? ' (bị chuyển sang trang Đăng nhập)' : ''}`)
      if (!url.includes(`#/tai-san/dashboard/bao-cao/${def.id}`)) bugRef(testInfo, 'BUG-BC-06')
      expect(url, 'URL sau khi bấm dòng').toContain(`#/tai-san/dashboard/bao-cao/${def.id}`)
      await expect(page.getByTestId('tieu-de-bao-cao')).toHaveText(def.label)
    })

    // ───────────────────────────── N17 mở bằng URL trực tiếp ─────────────────────────────
    test(`${id('N17')} Mở trang chi tiết bằng URL: đúng tên báo cáo, F5 vẫn đúng, không lỗi console/4xx/5xx`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T6', priority: 'Cao', basis: 'Có căn cứ',
        pre: 'Đăng nhập tài khoản đủ quyền.',
        steps: `1. Vào thẳng /#/tai-san/dashboard/bao-cao/${def.id}\n2. Đọc tiêu đề, console, request\n3. Nhấn F5`,
        data: `Báo cáo ${def.id}`,
        expected: `Tiêu đề "${def.label}"; nút "Chọn tham số" bấm được; F5 nạp lại vẫn đúng báo cáo; không lỗi console, không request 4xx/5xx.`,
      })
      resetGuard()
      await gotoReport(page, def.id)
      await expect(page.getByTestId('tieu-de-bao-cao')).toHaveText(def.label)
      await expect(page.getByTestId('btn-chon-tham-so')).toBeEnabled()
      const loiConsole = [...guard.errors]
      const loiHttp = [...guard.http]
      await page.reload()
      await expect(page.getByTestId('tieu-de-bao-cao')).toHaveText(def.label, { timeout: 30_000 })
      actual(testInfo, `Tiêu đề "${def.label}"; F5 vẫn đúng; console lỗi: ${loiConsole.length ? loiConsole.join(' || ') : 'không'}; HTTP lỗi: ${loiHttp.length ? loiHttp.join(' || ') : 'không'}`)
      expect(loiConsole, 'lỗi console').toEqual([])
      expect(loiHttp, 'request 4xx/5xx').toEqual([])
    })

    // ───────────────────────────── N02 drawer nhãn tham số ─────────────────────────────
    test(`${id('N02')} Drawer "Chọn tham số": đủ nhãn tham số theo mẫu, có Hủy / Xóa điều kiện / Xem báo cáo`, async ({}, testInfo) => {
      const dsNhan = def.params.map(p => `${p.label}${p.batBuoc ? ' (*)' : ''}`).join(', ')
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
        pre: `Đang ở trang báo cáo ${def.id}.`,
        steps: '1. Bấm "Chọn tham số"\n2. Đọc nhãn các tham số, dấu * bắt buộc và 3 nút cuối',
        data: 'Không có',
        expected: `Có đủ ${def.params.length} tham số theo mẫu: ${dsNhan} ("(*)" = bắt buộc); có nút Hủy / Xóa điều kiện / Xem báo cáo.`,
      })
      await gotoReport(page, def.id)
      const dlg = await openDrawer(page)
      for (const p of def.params) {
        const re = new RegExp(`^${p.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${p.batBuoc ? '\\*' : ''}$`)
        await expect(dlg.getByText(re).first(), `nhãn "${p.label}${p.batBuoc ? '*' : ''}"`).toBeVisible()
      }
      await expect(dlg.getByTestId('btn_huy_chon_tham_so')).toHaveText('Hủy')
      await expect(dlg.getByTestId('btn_xoa_dieu_kien')).toHaveText('Xóa điều kiện')
      await expect(dlg.getByTestId('btn_xem_bao_cao')).toHaveText('Xem báo cáo')
      actual(testInfo, `Drawer: ${(await dlg.innerText()).replace(/\n+/g, ' | ')}`)
      await dongDrawer()
    })

    // ───────────────────────────── N14 console khi mở drawer ─────────────────────────────
    test(`${id('N14')} Mở drawer "Chọn tham số" không phát sinh lỗi console (DialogTitle)`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T6', priority: 'Thấp', basis: 'Có căn cứ',
        pre: `Đang ở trang báo cáo ${def.id}; mở DevTools console.`,
        steps: '1. Nạp lại trang báo cáo\n2. Bấm "Chọn tham số"\n3. Đọc console',
        data: 'Không có',
        expected: 'Không có console.error nào (cả cảnh báo accessibility của Radix).',
      })
      const radix: string[] = []
      const onConsole = (m: { type(): string; text(): string }): void => { if (m.type() === 'error' && /DialogTitle/.test(m.text())) radix.push(m.text().slice(0, 120)) }
      page.on('console', onConsole)
      await gotoReport(page, def.id)
      // Radix chỉ cảnh báo ở LẦN MỞ ĐẦU TIÊN của mỗi lần nạp trang: nạp lại trang rồi mới mở drawer (case trước đã mở drawer trong trang này)
      await page.reload()
      await expect(page.getByTestId('btn-chon-tham-so')).toBeEnabled({ timeout: 30_000 })
      await openDrawer(page)
      await expect(dialog(page).getByTestId('btn_xem_bao_cao')).toBeVisible()
      // Radix ghi cảnh báo trong effect sau khi drawer dựng xong: chờ tối đa 3 s rồi mới ngừng nghe console
      await expect.poll(() => radix.length, { timeout: 3_000 }).toBeGreaterThan(0).catch(() => undefined)
      page.off('console', onConsole)
      await dongDrawer()
      actual(testInfo, radix.length ? `console.error: "${radix[0]}..." (${radix.length} lần) khi mở drawer` : 'Không có console.error khi mở drawer')
      if (radix.length) bugRef(testInfo, 'BUG-BC-01')
      expect(radix, 'console.error DialogTitle khi mở drawer').toEqual([])
    })

    // ───────────────────────────── N03 tham số bắt buộc ─────────────────────────────
    test(`${id('N03')} Tham số bắt buộc bỏ trống / sai khoảng thời gian: chặn đúng câu chữ, drawer giữ mở, không gọi BE`, async ({}, testInfo) => {
      const bb = def.params.filter(p => p.batBuoc).map(p => p.label).join(', ') || 'không có'
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T3', priority: 'Cao', basis: 'Có căn cứ',
        pre: `Đang ở trang báo cáo ${def.id}; tham số bắt buộc theo mẫu: ${bb}.`,
        steps: def.ky === 'kyNgay'
          ? '1. Chọn tham số, "Xóa điều kiện"\n2. Xóa ô Từ ngày, bấm Xem báo cáo\n3. Nhập Từ ngày 15-10-2026 và Đến ngày 01-10-2026'
          : def.ky === 'kyThongKe'
            ? '1. Chọn tham số, "Xóa điều kiện"\n2. Xóa ô Năm, bấm Xem báo cáo'
            : def.id === 'bc-12'
              ? '1. Chọn tham số, "Xóa điều kiện"\n2. Bấm Xem báo cáo (không chọn gì)'
              : '1. Chọn tham số, "Xóa điều kiện"\n2. Xóa ô ngày (và đơn vị nếu là tham số bắt buộc), bấm Xem báo cáo',
        data: def.ky === 'kyNgay' ? 'Từ ngày bỏ trống; Từ ngày 15-10-2026 > Đến ngày 01-10-2026' : 'Ô bỏ trống',
        expected: def.ky === 'kyNgay'
          ? 'Thông báo "Từ ngày không được bỏ trống." (inline + toast), drawer giữ mở, không gọi API báo cáo; Từ ngày > Đến ngày: "Từ ngày không được lớn hơn Đến ngày."'
          : def.ky === 'kyThongKe'
            ? 'Thông báo "Năm không được bỏ trống." (inline + toast), drawer giữ mở, không gọi API báo cáo.'
            : def.id === 'bc-12'
              ? 'Báo cáo không có tham số bắt buộc: Xem báo cáo chạy luôn, không có thông báo lỗi.'
              : def.params.some(p => p.batBuoc)
                ? 'Bỏ trống ngày bắt buộc: "<nhãn> không được bỏ trống."; bỏ trống đơn vị bắt buộc: "<nhãn> là bắt buộc"; drawer giữ mở.'
                : 'Ngày không bắt buộc: bỏ trống → tự lấy hôm nay, Xem báo cáo chạy luôn (dòng phụ ghi ngày hôm nay).',
      })
      await gotoReport(page, def.id)
      const dlg = await openDrawer(page)
      await resetThamSo(page, def)
      resetGuard()
      const before = guard.reportCalls
      const ghi: string[] = []

      if (def.ky === 'kyNgay') {
        await dlg.getByTestId('dt_ky_tu_ngay').fill('')
        await dlg.getByTestId('btn_xem_bao_cao').click()
        await expect(dlg.getByText('Từ ngày không được bỏ trống.').first()).toBeVisible()
        await expect(toastText(page).filter({ hasText: 'Từ ngày không được bỏ trống.' }).first()).toBeVisible()
        await expect(dlg.getByTestId('btn_xem_bao_cao')).toBeVisible()
        expect(guard.reportCalls, 'không được gọi API báo cáo khi bị chặn').toBe(before)
        ghi.push('Từ ngày trống → "Từ ngày không được bỏ trống." (inline + toast), drawer giữ mở, 0 request báo cáo')
        await dlg.getByTestId('dt_ky_tu_ngay').fill('15-10-2026')
        await dlg.getByTestId('dt_ky_den_ngay').fill('01-10-2026')
        await expect(dlg.getByText('Từ ngày không được lớn hơn Đến ngày.').first()).toBeVisible()
        await dlg.getByTestId('btn_xem_bao_cao').click()
        await expect(dlg.getByTestId('btn_xem_bao_cao')).toBeVisible()
        expect(guard.reportCalls).toBe(before)
        ghi.push('Từ ngày 15-10-2026 > Đến ngày 01-10-2026 → "Từ ngày không được lớn hơn Đến ngày.", drawer giữ mở')
        await dongDrawer()
      } else if (def.ky === 'kyThongKe') {
        await dlg.getByTestId('inp_nam').fill('')
        await dlg.getByTestId('btn_xem_bao_cao').click()
        await expect(dlg.getByText('Năm không được bỏ trống.').first()).toBeVisible()
        await expect(dlg.getByTestId('btn_xem_bao_cao')).toBeVisible()
        expect(guard.reportCalls).toBe(before)
        ghi.push('Năm trống → "Năm không được bỏ trống.", drawer giữ mở, 0 request báo cáo')
        await dongDrawer()
      } else if (def.id === 'bc-12') {
        const ok = await xemBaoCao(page)
        expect(ok, 'bc-12 không có tham số bắt buộc: Xem phải chạy luôn').toBe(true)
        ghi.push('Xem báo cáo không chọn gì → drawer đóng, báo cáo chạy; thông báo lỗi: ' + (await toastText(page).allInnerTexts()).join(' / ') + ' (không)')
        expect(await toastText(page).count()).toBe(0)
      } else {
        // Tham số theo "Ngày": bc-16/21/23 bắt buộc, bc-17/22 không bắt buộc (tự lấy hôm nay)
        const ngayParam = def.params.find(p => /ngày/i.test(p.label))!
        const ngayQa = def.id === 'bc-16' ? 'dt_denNgay' : def.id === 'bc-17' ? 'dt_denNgay' : def.id === 'bc-22' ? 'dt_ngayBaoCao' : 'dt_ngayBaoCao'
        await dlg.getByTestId(ngayQa).fill('')
        if (ngayParam.batBuoc) {
          await dlg.getByTestId('btn_xem_bao_cao').click()
          await expect(dlg.getByText(`${ngayParam.label} không được bỏ trống.`).first()).toBeVisible()
          await expect(dlg.getByTestId('btn_xem_bao_cao')).toBeVisible()
          expect(guard.reportCalls).toBe(before)
          ghi.push(`${ngayParam.label} trống → "${ngayParam.label} không được bỏ trống.", drawer giữ mở, 0 request báo cáo`)
          await dongDrawer()
        } else {
          const ok = await xemBaoCao(page)
          expect(ok, `${ngayParam.label} không bắt buộc: Xem phải chạy`).toBe(true)
          const homNay = `${String(TODAY.getDate()).padStart(2, '0')}/${String(TODAY.getMonth() + 1).padStart(2, '0')}/${TODAY.getFullYear()}`
          const dp = await dongPhu(page)
          ghi.push(`${ngayParam.label} trống → Xem báo cáo chạy; dòng phụ: ${dp}`)
          expect(dp, 'dòng phụ phải ghi ngày hôm nay').toContain(homNay)
        }
      }
      actual(testInfo, ghi.join('\n'))
    })

    // ───────────────────────────── N04 chạy mặc định ─────────────────────────────
    test(`${id('N04')} Xem báo cáo với tham số mặc định: drawer đóng, dòng phụ đúng, bảng đủ cột đúng nhãn theo mẫu`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Cao', basis: 'Có căn cứ',
        pre: `Đang ở trang báo cáo ${def.id}.`,
        steps: '1. Chọn tham số\n2. "Xóa điều kiện" (đưa về mặc định)\n3. Bấm Xem báo cáo, chờ tải xong\n4. Đọc dòng phụ, tiêu đề các cột, trạng thái bảng',
        data: 'Tham số mặc định của mẫu (đơn vị = Tất cả đơn vị nếu không có đơn vị gốc duy nhất)',
        expected: `Drawer đóng; dòng phụ ghi kỳ/ngày và tham số đã chọn; bảng có đủ ${def.cols.length || 'các'} cột đúng nhãn (${def.cols.join(', ') || 'cột động theo dữ liệu'}); có dữ liệu hoặc "Không có dữ liệu"; không báo lỗi BE.`,
      })
      resetGuard()
      const r = await chayHopLe()
      defaultState = r.defaultState
      const t = await readTable(page)
      const dp = await dongPhu(page)
      await expect(page.getByTestId('tieu-de-bao-cao')).toHaveText(def.label)
      const nhan = t.heads.map(h => h.label)
      const ghi = [`Dòng phụ: ${dp}`, `Cột (${nhan.length}): ${nhan.join(' | ')}`, `Dòng chi tiết: ${dongChiTiet(t).length}; chân phân trang: Tổng số ${t.tongSo} - ${t.from}–${t.to} / ${t.total}`]
      if (r.defaultState) ghi.unshift(`MẶC ĐỊNH BỊ LỖI: "${r.defaultState}" (HTTP: ${guard.http.join(' || ') || 'không'})${r.usedUnit ? '; chọn 1 đơn vị cụ thể thì chạy được' : ''}`)
      actual(testInfo, ghi.join('\n'))
      if (def.cols.length) expect([...nhan].sort(), 'nhãn cột').toEqual([...def.cols].sort())
      expect(dp.length, 'dòng phụ không được trống').toBeGreaterThan(0)
      expect(r.defaultState, 'chạy tham số mặc định không được báo lỗi').toBeNull()
      expect(guard.errors, 'lỗi console').toEqual([])
    })

    // ───────────────────────────── N06 báo cáo rỗng ─────────────────────────────
    if (def.ky !== 'none') test(`${id('N06')} Báo cáo rỗng (kỳ/ngày không có dữ liệu): trạng thái rỗng đúng, tổng bằng 0`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Giả định',
        pre: `Trang báo cáo ${def.id}; thời điểm 01-01-2000 chưa có tài sản/phiếu nào.`,
        steps: def.ky === 'kyNgay'
          ? '1. Chọn tham số, "Xóa điều kiện"\n2. Từ ngày 01-01-2000, Đến ngày 02-01-2000\n3. Xem báo cáo'
          : def.ky === 'kyThongKe'
            ? '1. Chọn tham số, "Xóa điều kiện"\n2. Năm 2000 (thống kê theo Tháng)\n3. Xem báo cáo'
            : '1. Chọn tham số, "Xóa điều kiện"\n2. Ngày 01-01-2000\n3. Xem báo cáo',
        data: 'Mốc thời gian năm 2000',
        expected: 'Bảng hiện "Không có dữ liệu" (không dòng chi tiết); chân phân trang "Tổng số: 0" và "0–0 / 0"; hàng tổng (nếu có) bằng 0/trống. Báo cáo thống kê theo thời gian (bc-26) hiện các mốc với giá trị 0.',
      })
      await gotoReport(page, def.id)
      await openDrawer(page)
      await resetThamSo(page, def)
      const dlg = dialog(page)
      if (def.ky === 'kyNgay') {
        await dlg.getByTestId('dt_ky_tu_ngay').fill('01-01-2000')
        await dlg.getByTestId('dt_ky_den_ngay').fill('02-01-2000')
      } else if (def.ky === 'kyThongKe') {
        await dlg.getByTestId('inp_nam').fill('2000')
      } else {
        const qa = def.id === 'bc-16' || def.id === 'bc-17' ? 'dt_denNgay' : 'dt_ngayBaoCao'
        await dlg.getByTestId(qa).fill('01-01-2000')
      }
      if (def.needUnit) await chonMuc(page, 'cbo_donViQuanLy')
      const ok = await xemBaoCao(page)
      expect(ok, 'drawer phải đóng').toBe(true)
      const t = await readTable(page)
      const nonZero = def.totalCols.length ? t.foot.filter(c => parseVi(c) !== 0).length : 0
      actual(testInfo, `Dòng phụ: ${await dongPhu(page)}; trạng thái bảng: ${t.state ?? '(có dòng)'}; dòng chi tiết: ${dongChiTiet(t).length}; chân phân trang: Tổng số ${t.tongSo} - ${t.from}–${t.to} / ${t.total}; hàng tổng: ${JSON.stringify(t.foot.map(c => c || '·'))}`)
      const toanKhong = dongChiTiet(t).every(r => r.every(c => !/^[\d.,-]+$/.test(c.trim()) || parseVi(c) === 0))
      if (def.ky === 'kyThongKe') {
        expect(toanKhong, 'mọi mốc thời gian phải bằng 0').toBe(true)
      } else if (def.ky === 'ngay' && t.state === null) {
        // Báo cáo thống kê tại 1 thời điểm: hiện các nhóm/tình trạng với số liệu 0 cũng là rỗng hợp lệ
        actual(testInfo, `Dòng phụ: ${await dongPhu(page)}; thời điểm 01-01-2000 hiện ${dongChiTiet(t).length} dòng, toàn bộ số liệu bằng 0: ${toanKhong}; dòng đầu: ${JSON.stringify(dongChiTiet(t)[0])}`)
        expect(toanKhong, 'thời điểm 01-01-2000 không có tài sản: mọi số liệu phải bằng 0').toBe(true)
      } else {
        expect(t.state, 'trạng thái rỗng').toBe('Không có dữ liệu')
        expect(t.tongSo, 'Tổng số').toBe(0)
        expect(t.total).toBe(0)
        expect(nonZero, 'hàng tổng phải 0/trống').toBe(0)
      }
      ready = false
    })

    // ───────────────────────────── N07 tìm kiếm ─────────────────────────────
    test(`${id('N07')} Tìm kiếm trong báo cáo: khớp từ khóa, từ khóa lạ → rỗng, xóa → dữ liệu trở lại`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: def.searchPlaceholder ? 'Có căn cứ' : 'Giả định',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu.`,
        steps: def.searchPlaceholder
          ? `1. Đọc placeholder ô tìm kiếm\n2. Gõ mã/tên của 1 dòng đang hiển thị\n3. Gõ từ khóa lạ "KHONG-TON-TAI-ZZZ"\n4. Xóa từ khóa`
          : '1. Tìm ô tìm kiếm trên toolbar báo cáo',
        data: 'Từ khóa lấy từ dòng đầu của báo cáo; "KHONG-TON-TAI-ZZZ"',
        expected: def.searchPlaceholder
          ? `Placeholder "${def.searchPlaceholder}"; từ khóa khớp → chỉ còn dòng chứa từ khóa; từ khóa lạ → "Không có dữ liệu"; xóa từ khóa → số dòng trở lại như ban đầu.`
          : 'Báo cáo thống kê theo thời gian không có ô tìm kiếm (mẫu ẩn ô tìm kiếm).',
      })
      await ensureRows(testInfo)
      const box = page.getByTestId('txt-tim-kiem-bao-cao-chi-tiet')
      if (!def.searchPlaceholder) {
        await expect(box).toHaveCount(0)
        actual(testInfo, 'Mẫu bc-26 ẩn ô tìm kiếm (không có txt-tim-kiem-bao-cao-chi-tiet)')
        return
      }
      await expect(box).toHaveAttribute('placeholder', def.searchPlaceholder)
      await moHetNhom(page)
      const t0 = await readTable(page)
      const dong0 = dongChiTiet(t0)
      const total0 = t0.total
      const col = SEARCH_COL[def.id] ?? 0
      // dòng đầu có thể trống ở cột này (dữ liệu dùng chung): lấy giá trị khác trống đầu tiên của cột
      const tu = dong0.map(r => (r[col] ?? '').trim()).find(v => v !== '' && v !== '-') ?? ''
      expect(tu, 'cần 1 từ khóa lấy từ dòng đầu').not.toBe('')
      const ghi: string[] = [`Placeholder đúng: "${def.searchPlaceholder}"; từ khóa lấy từ dòng đầu: "${tu}" (tổng ban đầu ${total0})`]
      const goTim = async (kw: string): Promise<void> => {
        const resp = def.serverSearch ? page.waitForResponse(r => /\/reports\//.test(r.url()) && r.request().method() === 'GET', { timeout: CHO_TIM_BE_MS }) : Promise.resolve(null)
        await box.fill(kw)
        await resp
        if (def.serverSearch) await waitLoaded(page)
      }
      await goTim(tu)
      await expect(async () => {
        const t = await readTable(page)
        const dong = dongChiTiet(t)
        expect(dong.length, 'còn ít nhất 1 dòng khớp').toBeGreaterThan(0)
        expect(dong.every(r => r.some(c => c.toLowerCase().includes(tu.toLowerCase()))), `mọi dòng còn lại phải chứa "${tu}"`).toBe(true)
      }).toPass({ timeout: 20_000 })
      const t1 = await readTable(page)
      ghi.push(`Gõ "${tu}" → ${dongChiTiet(t1).length} dòng chi tiết (Tổng số ${t1.tongSo}, ${t1.from}–${t1.to} / ${t1.total})`)
      await goTim('KHONG-TON-TAI-ZZZ')
      await expect(page.getByTestId('state_empty')).toHaveText('Không có dữ liệu', { timeout: 20_000 })
      ghi.push('Từ khóa lạ → "Không có dữ liệu"')
      await goTim('')
      await expect(async () => {
        const t = await readTable(page)
        expect(t.state).toBeNull()
        expect(t.total, 'xóa từ khóa phải trả về như ban đầu').toBe(total0)
      }).toPass({ timeout: 20_000 })
      ghi.push(`Xóa từ khóa → trở lại ${total0} dòng`)
      actual(testInfo, ghi.join('\n'))
    })

    // ───────────────────────────── N16 tìm theo cột ngày / số (nc 2026-11-03) ─────────────────────────────
    test(`${id('N16')} Tìm kiếm khớp cột số có dấu nghìn / cột ngày đang hiển thị (đúng chuỗi như trên bảng)`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Cao', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu; có ít nhất 1 ô số dạng 1.234 hoặc ô ngày dd-MM-yyyy.`,
        steps: '1. Lấy 1 giá trị số (có dấu chấm nghìn) hoặc ngày đang hiển thị trên bảng\n2. Gõ đúng giá trị đó vào ô tìm kiếm\n3. Với ngày: gõ lại dạng dd/MM/yyyy\n4. Xóa từ khóa',
        data: 'Giá trị lấy từ ô số/ngày của bảng',
        expected: 'Mọi dòng còn lại có ô chứa đúng giá trị đã gõ (ngày dd/MM/yyyy cũng khớp); xóa từ khóa → số dòng trở lại như ban đầu.',
      })
      test.skip(!def.searchPlaceholder || def.serverSearch, 'Báo cáo tìm kiếm phía BE (phân trang server) được kiểm ở test tích hợp BE')
      await ensureRows(testInfo)
      await moHetNhom(page)
      const box = page.getByTestId('txt-tim-kiem-bao-cao-chi-tiet')
      const t0 = await readTable(page)
      const dong0 = dongChiTiet(t0)
      const SO_HOAC_NGAY = /^(\d{1,3}(\.\d{3})+|\d{2}-\d{2}-\d{4})$/
      const tu = dong0.flat().map(c => c.trim()).find(c => SO_HOAC_NGAY.test(c)) ?? ''
      test.skip(tu === '', 'Báo cáo không có ô số có dấu nghìn hoặc ô ngày để thử')
      const chiConDongKhop = async (kw: string): Promise<number> => {
        let n = 0
        await expect(async () => {
          const dong = dongChiTiet(await readTable(page))
          expect(dong.length, `còn ít nhất 1 dòng khớp "${kw}"`).toBeGreaterThan(0)
          expect(dong.every(r => r.some(c => c.includes(kw))), `mọi dòng còn lại phải chứa "${kw}"`).toBe(true)
          n = dong.length
        }).toPass({ timeout: 20_000 })
        return n
      }
      await box.fill(tu)
      const soDongKhop = await chiConDongKhop(tu)
      const ghi: string[] = [`Từ khóa "${tu}" lấy từ ô số/ngày của bảng → ${soDongKhop} dòng`]
      if (/^\d{2}-\d{2}-\d{4}$/.test(tu)) {
        const dangGachCheo = tu.replace(/-/g, '/')
        await box.fill(dangGachCheo)
        // Bảng hiển thị dd-MM-yyyy nên tìm bằng dd/MM/yyyy phải ra cùng số dòng
        await expect(async () => {
          expect(dongChiTiet(await readTable(page)).length, `"${dangGachCheo}" khớp cùng số dòng với "${tu}"`).toBe(soDongKhop)
        }).toPass({ timeout: 20_000 })
        ghi.push(`Gõ dạng dd/MM/yyyy "${dangGachCheo}" → cùng ${soDongKhop} dòng`)
      }
      await box.fill('')
      await expect(async () => {
        expect((await readTable(page)).total, 'xóa từ khóa phải trả về như ban đầu').toBe(t0.total)
      }).toPass({ timeout: 20_000 })
      ghi.push(`Xóa từ khóa → trở lại ${t0.total} dòng`)
      actual(testInfo, ghi.join('\n'))
    })

    // ───────────────────────────── N15 tìm kiếm xuyên trang ─────────────────────────────
    // Điều kiện cũ `serverPaging && !serverSearch` không báo cáo nào thỏa (mọi báo cáo phân trang server đều đã tìm phía BE) nên case này chưa từng chạy;
    // nay áp dụng cho cả báo cáo tìm phía BE (bc-09, bc-10, bc-14): từ khóa lấy ở TRANG 2 phải tìm ra dòng khi đang đứng ở trang 1.
    if (def.serverPaging && def.searchPlaceholder) {
      test(`${id('N15')} Tìm kiếm tìm được dòng nằm ở trang khác (báo cáo nhiều trang)`, async ({}, testInfo) => {
        caseMeta(testInfo, {
          sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Giả định',
          pre: `Báo cáo ${def.id} có nhiều hơn 1 trang (BE phân trang).`,
          steps: '1. Xem báo cáo, đặt 10 dòng/trang, sang trang 2\n2. Ghi mã/tên của 1 dòng ở trang 2\n3. Về trang 1, gõ mã/tên đó vào ô tìm kiếm' + (def.serverSearch ? '\n4. Chờ BE trả kết quả tìm (từ khóa gửi lên BE sau khi ngừng gõ), xóa từ khóa, đặt lại 20 dòng/trang' : ''),
          data: 'Mã/tên dòng đầu của trang 2',
          expected: 'Tìm kiếm áp dụng cho toàn bộ báo cáo: tìm ra dòng đang ở trang 2 (không chỉ lọc 10 dòng của trang hiện tại).',
        })
        await ensureData()
        await moHetNhom(page)
        let t = await readTable(page)
        test.skip(t.total <= 10, 'Báo cáo ≤ 10 dòng, không có trang 2')
        await doiSoDong(page, 10, def.serverPaging)
        await trangSau(page, def.serverPaging)
        await moHetNhom(page)
        t = await readTable(page)
        const col = SEARCH_COL[def.id] ?? 0
        // Giá trị khác trống đầu tiên của cột tìm kiếm ở trang 2 (dòng đầu có thể trống/"-" ở cột này)
        const tu = dongChiTiet(t).map(r => (r[col] ?? '').trim()).find(v => v !== '' && v !== '-') ?? ''
        expect(tu, 'cần 1 từ khóa lấy từ trang 2').not.toBe('')
        await trangDau(page, def.serverPaging)
        const box = page.getByTestId('txt-tim-kiem-bao-cao-chi-tiet')
        // Báo cáo tìm phía BE: chờ đúng phản hồi của lần tìm (URL có keyword) - không bắt nhầm phản hồi muộn của lần chuyển trang trước
        const choKetQuaTim = def.serverSearch
          ? page.waitForResponse(r => /\/reports\//.test(r.url()) && r.request().method() === 'GET' && r.url().includes('keyword='), { timeout: CHO_TIM_BE_MS })
          : Promise.resolve(null)
        await box.fill(tu)
        const tgian = Date.now()
        await choKetQuaTim
        if (def.serverSearch) await waitLoaded(page)
        let dem = 0
        let loiTim: unknown = null
        await expect(async () => {
          const dong = dongChiTiet(await readTable(page))
          dem = dong.length
          expect(dem, `tìm "${tu}" (dòng ở trang 2) phải ra kết quả`).toBeGreaterThan(0)
          // Báo cáo tìm phía BE: bảng phải là kết quả tìm (mọi dòng chứa từ khóa), không phải 10 dòng cũ của trang 1 còn sót lại
          if (def.serverSearch) expect(dong.every(r => r.some(c => c.toLowerCase().includes(tu.toLowerCase()))), `mọi dòng còn lại phải chứa "${tu}"`).toBe(true)
        }).toPass({ timeout: def.serverSearch ? 30_000 : 8_000 }).catch(e => { loiTim = e })
        const ketQua = await readTable(page)
        actual(testInfo, `Từ khóa "${tu}" lấy từ dòng đầu trang 2 (trang 1 gồm 10 dòng khác) → sau ${Date.now() - tgian} ms bảng có ${dongChiTiet(ketQua).length} dòng, trạng thái: ${ketQua.state ?? '(có dòng)'}; chân phân trang ${ketQua.from}–${ketQua.to} / ${ketQua.total}`)
        // Dọn để case sau đọc bảng ổn định: báo cáo tìm phía BE phải chờ lần tải lại khi xóa từ khóa, rồi trả 20 dòng/trang
        if (def.serverSearch) {
          const choXoaTu = page.waitForResponse(r => /\/reports\//.test(r.url()) && r.request().method() === 'GET' && !r.url().includes('keyword='), { timeout: CHO_TIM_BE_MS })
          await box.fill('')
          await choXoaTu
          await waitLoaded(page)
          await doiSoDong(page, 20, def.serverPaging)
        } else {
          await box.fill('')
        }
        if (loiTim) throw loiTim
        expect(dem, `tìm "${tu}" phải ra dòng của trang 2`).toBeGreaterThan(0)
      })
    }

    // ───────────────────────────── N13 lọc theo cột ─────────────────────────────
    test(`${id('N13')} Lọc theo cột: lọc theo giá trị của 1 cột chữ, hiện thanh lọc, bỏ lọc → dữ liệu trở lại`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu.`,
        steps: '1. Rê chuột tiêu đề cột chữ đầu tiên, bấm biểu tượng lọc\n2. Nhập giá trị lấy từ dòng đầu, Áp dụng\n3. Bấm Bỏ lọc',
        data: 'Giá trị ô đầu của cột chữ đầu tiên',
        expected: 'Chỉ còn các dòng có giá trị chứa từ khóa lọc; có thanh tóm tắt bộ lọc; Bỏ lọc → số dòng trở lại như ban đầu.',
      })
      await ensureRows(testInfo)
      await moHetNhom(page)
      const t0 = await readTable(page)
      const dong0 = dongChiTiet(t0)
      // Cột chữ: chọn cột đầu tiên mà dòng đầu có giá trị khác trống và không phải số
      const heads = t0.heads
      const chu = heads.findIndex((h, i) => {
        const v = (dong0[0]?.[i] ?? '').trim()
        return v !== '' && v !== '-' && Number.isNaN(Number(v.replace(/\./g, '').replace(',', '.'))) && !/^\d{2}-\d{2}-\d{4}$/.test(v)
      })
      expect(chu, 'cần 1 cột chữ có giá trị').toBeGreaterThanOrEqual(0)
      const nhan = heads[chu].label
      const tu = (dong0[0][chu] ?? '').trim()
      const th = page.locator(`[data-qa="th_${heads[chu].key}"]`)
      await th.hover()
      await th.getByTestId(`btn-column-filter-${nhan}`).click({ force: true })
      await page.getByPlaceholder('Nhập giá trị lọc').fill(tu)
      await page.getByRole('button', { name: 'Áp dụng', exact: true }).click()
      await expect(page.getByTestId('btn-clear-all-filters')).toBeVisible()
      const t1 = await readTable(page)
      const dong1 = dongChiTiet(t1)
      actual(testInfo, `Lọc cột "${nhan}" chứa "${tu}" → ${dong1.length}/${dong0.length} dòng trên trang đang xem; thanh lọc hiện nút "Xóa tất cả"`)
      expect(dong1.length).toBeGreaterThan(0)
      expect(dong1.every(r => (r[chu] ?? '').toLowerCase().includes(tu.toLowerCase())), `mọi dòng phải có "${tu}" ở cột ${nhan}`).toBe(true)
      await page.getByTestId('btn-clear-all-filters').click()
      await expect(page.getByTestId('btn-clear-all-filters')).toBeHidden()
      await moHetNhom(page)
      const t2 = await readTable(page)
      expect(dongChiTiet(t2).length, 'bỏ lọc → số dòng như ban đầu').toBe(dong0.length)
    })

    // ───────────────────────────── N08 thiết lập bảng ─────────────────────────────
    test(`${id('N08')} Thiết lập bảng: ẩn 1 cột, đổi tên hiển thị, giữ sau khi nạp lại, Khôi phục mặc định`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu.`,
        steps: '1. Bấm biểu tượng bánh răng "Thiết lập bảng"\n2. Bỏ tick cột thứ 2, đổi Tên hiển thị cột thứ 1, bấm Lưu\n3. Nạp lại trang, xem lại báo cáo\n4. Mở lại, bấm Khôi phục mặc định',
        data: 'Cột thứ 1 và thứ 2 của báo cáo; tên mới "E2E-Cot-Moi"',
        expected: 'Cột bỏ tick biến mất, cột đổi tên hiện tên mới; sau khi nạp lại vẫn giữ (lưu theo từng báo cáo); Khôi phục mặc định → hiện đủ cột, tên cũ.',
      })
      await ensureData()
      const t0 = await readTable(page)
      expect(t0.heads.length).toBeGreaterThan(2)
      const nhan0 = t0.heads.map(h => h.label)
      const [ten1, ten2] = [nhan0[0], nhan0[1]]
      const panel = page.locator('aside').filter({ hasText: 'Khôi phục mặc định' })
      const moPanel = async (): Promise<void> => {
        await page.getByTestId('btn-cai-dat-cot').click()
        await expect(panel.getByRole('button', { name: 'Khôi phục mặc định' })).toBeVisible()
      }
      await moPanel()
      const rows = panel.locator('tbody tr')
      await rows.nth(1).locator('input[type="checkbox"]').uncheck()
      await rows.nth(0).locator('td').nth(3).click()
      await rows.nth(0).locator('td').nth(3).locator('input').fill('E2E-Cot-Moi')
      await page.keyboard.press('Enter')
      await panel.getByRole('button', { name: 'Lưu', exact: true }).click()
      await expect(panel).toBeHidden()
      let nhan = (await readTable(page)).heads.map(h => h.label)
      const ghi = [`Ẩn "${ten2}" + đổi tên "${ten1}" → "E2E-Cot-Moi": cột còn ${nhan.length}/${nhan0.length}: ${nhan.join(' | ')}`]
      expect(nhan).toContain('E2E-Cot-Moi')
      expect(nhan).not.toContain(ten2)
      // nạp lại: thiết lập lưu localStorage theo báo cáo
      await chayHopLe()
      nhan = (await readTable(page)).heads.map(h => h.label)
      ghi.push(`Sau nạp lại + xem lại: ${nhan.length} cột${nhan.includes('E2E-Cot-Moi') && !nhan.includes(ten2) ? ' (giữ thiết lập)' : ' (MẤT thiết lập)'}`)
      expect(nhan, 'giữ thiết lập sau nạp lại').toContain('E2E-Cot-Moi')
      await moPanel()
      await panel.getByRole('button', { name: 'Khôi phục mặc định' }).click()
      const luu = panel.getByRole('button', { name: 'Lưu', exact: true })
      if (await luu.isVisible().catch(() => false)) await luu.click()
      await expect(panel).toBeHidden({ timeout: 10_000 }).catch(async () => { await panel.getByRole('button', { name: 'Hủy', exact: true }).click() })
      nhan = (await readTable(page)).heads.map(h => h.label)
      ghi.push(`Khôi phục mặc định → ${nhan.length} cột: ${nhan.includes(ten1) && nhan.includes(ten2) ? 'đủ cột, tên cũ' : 'KHÔNG đủ'}`)
      actual(testInfo, ghi.join('\n'))
      expect(nhan).toContain(ten1)
      expect(nhan).toContain(ten2)
      expect(nhan).not.toContain('E2E-Cot-Moi')
    })

    // ───────────────────────────── N09 phân trang ─────────────────────────────
    test(`${id('N09')} Phân trang: chỉ số khớp số dòng, đổi Số dòng/trang, Trang sau/đầu`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu.`,
        steps: '1. Đọc chân phân trang "Tổng số / từ–đến / tổng"\n2. Đổi Số dòng/trang thành 10\n3. Bấm Trang sau (nếu có), rồi Trang đầu',
        data: 'Số dòng/trang 10',
        expected: 'Số dòng chi tiết đang hiển thị = đến − từ + 1; đổi 10 dòng/trang → tối đa 10 dòng và chỉ số "1–10 / tổng"; Trang sau hiển thị các dòng khác, "từ" = 11; Trang đầu về 1.',
      })
      await ensureRows(testInfo)
      await moHetNhom(page)
      let t = await readTable(page)
      const ghi: string[] = []
      const nChiTiet = (x: BcTable): number => dongChiTiet(x).length
      if (!def.grouped) expect(nChiTiet(t), 'dòng hiển thị = đến − từ + 1').toBe(t.to - t.from + 1)
      ghi.push(`Mặc định ${t.limit}/trang: Tổng số ${t.tongSo}, ${t.from}–${t.to} / ${t.total}, ${nChiTiet(t)} dòng chi tiết`)
      if (t.total === 0) { actual(testInfo, ghi.join('\n') + '\nKhông có dữ liệu để phân trang'); return }
      await doiSoDong(page, 10)
      await moHetNhom(page)
      t = await readTable(page)
      ghi.push(`Đổi 10/trang: ${t.from}–${t.to} / ${t.total}, ${nChiTiet(t)} dòng chi tiết`)
      expect(t.limit).toBe(10)
      expect(nChiTiet(t)).toBeLessThanOrEqual(10)
      expect(t.to).toBe(Math.min(10, t.total))
      if (t.total > 10) {
        const dau = JSON.stringify(dongChiTiet(t)[0])
        await trangSau(page, def.serverPaging)
        await moHetNhom(page)
        t = await readTable(page)
        ghi.push(`Trang sau: ${t.from}–${t.to} / ${t.total}`)
        expect(t.from).toBe(11)
        expect(JSON.stringify(dongChiTiet(t)[0]), 'trang 2 phải khác trang 1').not.toBe(dau)
        await trangDau(page, def.serverPaging)
        t = await readTable(page)
        expect(t.from).toBe(1)
        ghi.push(`Trang đầu: ${t.from}–${t.to} / ${t.total}`)
      } else {
        await expect(pagination(page).getByTitle('Trang sau')).toBeDisabled()
        ghi.push('Chỉ có 1 trang: nút Trang sau bị khóa')
      }
      actual(testInfo, ghi.join('\n'))
      await doiSoDong(page, 20, def.serverPaging)
    })

    // ───────────────────────────── N10 xuất Excel ─────────────────────────────
    test(`${id('N10')} Xuất Excel: tải về file .xlsx, đúng cột đang hiển thị, đúng giá trị các dòng đang xem`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Cao', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu.`,
        steps: '1. Bấm nút Xuất (mũi tên lên) trên toolbar báo cáo\n2. Mở file tải về, so tiêu đề cột và giá trị với bảng',
        data: 'Không có',
        expected: 'Tải về file .xlsx (tên theo tên báo cáo + ngày), dòng 1 là tiêu đề các cột đang hiển thị, các dòng sau khớp giá trị bảng; có toast "Xuất Excel thành công".',
      })
      await ensureRows(testInfo)
      await moHetNhom(page)
      const t = await readTable(page)
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByTestId('btn-xuat-bao-cao').click()])
      const file = testInfo.outputPath(dl.suggestedFilename())
      await dl.saveAs(file)
      await expect(toastText(page).filter({ hasText: 'Xuất Excel thành công' }).first()).toBeVisible()
      const wb = XLSX.read(readFileSync(file), { type: 'buffer' })
      const aoa = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })
      const xHead = (aoa[0] ?? []).map(c => String(c))
      const xRows = aoa.slice(1).map(r => r.map(c => String(c)))
      const tRows = dongChiTiet(t)
      actual(testInfo, `File ${dl.suggestedFilename()}; sheet "${wb.SheetNames[0]}"; tiêu đề (${xHead.length}): ${xHead.join(' | ')}; ${xRows.length} dòng dữ liệu (bảng đang xem ${tRows.length} dòng chi tiết, báo cáo có ${t.total} dòng)`)
      expect(dl.suggestedFilename()).toMatch(/\.xlsx$/)
      expect([...xHead].sort(), 'tiêu đề cột trong file').toEqual(t.heads.map(h => h.label).sort())
      const kyVong = def.serverPaging ? tRows.length : t.total
      expect(xRows.length, def.serverPaging ? 'số dòng trong file = số dòng của trang đang xem (BE phân trang)' : 'số dòng trong file = tổng số dòng báo cáo').toBe(kyVong)
      // So giá trị theo cột (cột số so theo giá trị, cột chữ so nguyên văn); tiêu đề trong file theo thứ tự cột của bảng
      // Thứ tự ô trong dòng bảng = thứ tự cột của mẫu (tiêu đề 2 tầng làm thứ tự th trong DOM khác thứ tự ô): bc-16 cột động dùng thứ tự th
      const cotBang = def.cols.length ? def.cols : t.heads.map(h => h.label)
      const order = cotBang.map(l => xHead.indexOf(l))
      const khac: string[] = []
      tRows.slice(0, 5).forEach((tr, ri) => {
        cotBang.forEach((nhanCot, ci) => {
          const a = (tr[ci] ?? '').trim()
          const b = (xRows[ri]?.[order[ci]] ?? '').trim()
          const soA = Number(a.replace(/\./g, '').replace(',', '.'))
          const laSo = a !== '' && !Number.isNaN(soA) && /^[\d.,-]+$/.test(a)
          if (laSo ? parseVi(a) !== parseVi(b) : a !== b && !(a === '' && b === '-')) khac.push(`dòng ${ri + 1} cột "${nhanCot}": bảng "${a}" ≠ file "${b}"`)
        })
      })
      if (khac.length) actual(testInfo, `File ${dl.suggestedFilename()}; ${xRows.length} dòng; LỆCH: ${khac.slice(0, 5).join('; ')}`)
      expect(khac, 'giá trị trong file khớp bảng').toEqual([])
    })

    // ───────────────────────────── N16 xuất Excel đủ dòng ─────────────────────────────
    if (def.serverPaging) {
      test(`${id('N16')} Xuất Excel xuất đủ MỌI dòng của báo cáo (không chỉ trang đang xem)`, async ({}, testInfo) => {
        caseMeta(testInfo, {
          sheet: def.sheet, tier: 'T4', priority: 'Trung bình', basis: 'Giả định',
          pre: `Báo cáo ${def.id} có nhiều hơn 20 dòng (BE phân trang).`,
          steps: '1. Xem báo cáo (20 dòng/trang)\n2. Bấm Xuất, đếm số dòng trong file\n3. So với "Tổng số" ở chân phân trang',
          data: 'Không có',
          expected: 'File Excel chứa toàn bộ dòng của báo cáo (bằng "Tổng số"), như MISA xuất toàn bộ kết quả báo cáo.',
        })
        await ensureData()
        const t = await readTable(page)
        test.skip(t.total <= 20, 'Báo cáo ≤ 20 dòng')
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByTestId('btn-xuat-bao-cao').click()])
        const file = testInfo.outputPath(dl.suggestedFilename())
        await dl.saveAs(file)
        const wb = XLSX.read(readFileSync(file), { type: 'buffer' })
        const n = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }).length - 1
        actual(testInfo, `Báo cáo có ${t.total} dòng (Tổng số ${t.tongSo}); file Excel chỉ có ${n} dòng dữ liệu`)
        if (n < t.total) bugRef(testInfo, 'BUG-BC-02')
        expect(n, 'số dòng trong file phải bằng tổng số dòng báo cáo').toBe(t.total)
      })
    }

    // ───────────────────────────── N11 in ─────────────────────────────
    test(`${id('N11')} In báo cáo: bấm In gọi lệnh in, chỉ in vùng báo cáo (ẩn nút/ô nhập)`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
        pre: `Báo cáo ${def.id} đã xem và có dữ liệu.`,
        steps: '1. Bấm nút In (máy in) trên toolbar\n2. Chuyển sang chế độ in (print media), kiểm tra vùng in',
        data: 'window.print được thay bằng bộ đếm (không mở hộp thoại in thật)',
        expected: 'Gọi window.print đúng 1 lần; vùng báo cáo (data-print-area) hiện, các nút/ô tìm kiếm trong vùng in bị ẩn khi in.',
      })
      await ensureData()
      await page.evaluate(() => { (window as unknown as { __printCalls: number }).__printCalls = 0 })
      await page.getByTestId('btn-in-bao-cao').click()
      const calls = await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)
      await expect(page.locator('style[data-print-style="bao-cao"]')).toHaveCount(1)
      await page.emulateMedia({ media: 'print' })
      const an = await page.evaluate(() => {
        const area = document.querySelector('[data-print-area]') as HTMLElement | null
        const btn = area?.querySelector('button') as HTMLElement | null
        const inp = area?.querySelector('input') as HTMLElement | null
        return { area: !!area, btn: btn ? getComputedStyle(btn).display : 'none-found', inp: inp ? getComputedStyle(inp).display : 'none-found', areaVis: area ? getComputedStyle(area).visibility : '' }
      })
      await page.emulateMedia({ media: 'screen' })
      actual(testInfo, `window.print gọi ${calls} lần; vùng in có: ${an.area}; khi in: nút display=${an.btn}, ô nhập display=${an.inp}, vùng visibility=${an.areaVis}`)
      expect(calls).toBe(1)
      expect(an.area).toBe(true)
      expect(an.btn === 'none' || an.btn === 'none-found').toBe(true)
      expect(an.inp === 'none' || an.inp === 'none-found').toBe(true)
    })

    // ───────────────────────────── N12 quay lại ─────────────────────────────
    test(`${id('N12')} Nút quay lại về danh sách báo cáo`, async ({}, testInfo) => {
      caseMeta(testInfo, {
        sheet: def.sheet, tier: 'T1', priority: 'Thấp', basis: 'Có căn cứ',
        pre: `Đang ở trang báo cáo ${def.id}.`,
        steps: '1. Bấm mũi tên quay lại ở đầu trang',
        data: 'Không có',
        expected: 'Về trang danh sách báo cáo (/#/tai-san/dashboard/bao-cao), vẫn hiển thị dòng của báo cáo này; không bị chuyển sang trang đăng nhập.',
      })
      await gotoReport(page, def.id)
      await page.getByTestId('btn_back').click()
      await expect.poll(() => page.url(), { timeout: 8_000 }).toMatch(/#\/(tai-san\/)?dashboard\/bao-cao$|#\/auth\/login$/)
      const url = page.url().replace(/^https?:\/\/[^/]+/, '')
      actual(testInfo, `Bấm Quay lại → URL ${url}${url.includes('auth/login') ? ' (bị chuyển sang trang Đăng nhập)' : ''}`)
      if (url !== '/#/tai-san/dashboard/bao-cao') bugRef(testInfo, 'BUG-BC-06')
      expect(url).toBe('/#/tai-san/dashboard/bao-cao')
      await expect(page.getByTestId('page_bao_cao')).toBeVisible()
      await expect(page.getByTestId(`row-bao-cao-${def.id}`)).toBeVisible()
    })
  })
}
