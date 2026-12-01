import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  AUTH_STATE, createAsset, rowAction, runCode, searchAsset,
} from '../../helpers/taisan'
import {
  assetCodeOf, attachDiag, bulkMenu, closeView, deleteAssetsByName, gridSrcs, isFrozen, makePng, openList, openViewAndReadImages, pngFile, pngFiles, tickAssets,
  type Diag, type DiagEntry,
} from '../../helpers/anh-tem'

/**
 * TaiSanApp > Danh sách tài sản: "Thêm ảnh" / "Thêm ảnh hàng loạt" LƯU ẢNH THẬT (nc-them-anh-tai-san-hang-loat-2026-10-24, mục 9
 * "Quyết định đã chốt"). Bổ sung cho them-anh.spec.ts (IMG-01..05, chỉ mở dialog + hủy, vì lần 28/10 upload báo 500).
 * Route /#/tai-san/tai-san/danh-sach-tai-san. Tiền tố case ANH.
 *
 * data-qa đặc thù (prefix `them_anh` = dialog đơn, `them_anh_hl` = hàng loạt): `{p}_grid`, `{p}_slot_{i}`, `{p}_btn_them_anh`,
 * `{p}_inp_file` (input multiple), `{p}_btn_chon_anh_{i}`, `{p}_btn_xoa_anh_{i}`, `{p}_inp_doi_anh_{i}`, `them_anh_tabs`,
 * `them_anh_tab_{i}`, `btn_luu_them_anh`/`btn_huy_them_anh`/`btn_dong_them_anh` (+ `_hang_loat`), `carousel_anh`, `carousel_anh_dots`,
 * `dot_anh_{i}`, `img_taisan` (input file ảnh bìa của form Sửa).
 * Bẫy: (1) dải tab "them_anh_tab_prev/next" cùng tiền tố với tab → luôn lọc theo hasText mã; (2) ô "+ Thêm ảnh" ẩn khi đủ 6 ảnh
 * (input file biến mất theo); (3) mọi test sau phụ thuộc số ảnh test trước để lại nên chạy serial: case lỗi sẽ làm các case sau bị
 * bỏ qua, vì vậy các lỗi ĐÃ XÁC NHẬN (BUG-AT-01 body pointer-events:none sau khi đóng dialog mở từ menu "...", BUG-AT-02 nút Lưu
 * không khóa khi chưa đổi gì, BUG-AT-03 Esc không đóng dialog, BUG-AT-05 Lưu form Sửa khi ảnh bìa đang tải, BUG-AT-06 đổi ảnh bìa
 * làm tăng số ảnh, BUG-AT-07 file giả ảnh vẫn được nhận) dùng `test.fail(true, ...)` ở cuối file: spec xanh khi lỗi còn đó và
 * tự đỏ ("expected to fail but passed") khi lỗi được sửa → gỡ test.fail; (4) upload thật lên CDN: mỗi file PNG sinh trong spec,
 * khác màu; (5) trang "đóng băng" sau khi đóng dialog (BUG-AT-01) nên `openList` F5 như người dùng trước mỗi lần mở lại.
 *
 * Trạng thái ảnh mỗi tài sản theo thứ tự chạy: A 0→1→3→2(→3 sau ANH-17, do BUG-AT-06) | B 0→1→3 | C 0→2→4→6 | D 0→6.
 * Chạy lại bộ này: đăng nhập lại ngay trước (phiên E2E hết hạn sau ~1 giờ); mỗi lần ~8 phút (beforeAll tạo 4 tài sản ~100 s).
 * Dữ liệu: E2E-<runId>-ANH-{A,B,C,D} tạo qua UI ở beforeAll, dọn qua UI ở afterAll.
 */
const PREFIX = runCode('ANH')
const NAME = { A: `${PREFIX}-A`, B: `${PREFIX}-B`, C: `${PREFIX}-C`, D: `${PREFIX}-D` }

test.describe.configure({ mode: 'serial' })

const problems: DiagEntry[] = []
let diag: Diag

test.beforeEach(({ page }) => {
  diag = attachDiag(page, problems)
})

// Case đỏ CÓ CHỦ ĐÍCH (test.fail) không được Playwright tự chụp ảnh lỗi → chụp tay để làm bằng chứng trong báo cáo
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.expectedStatus !== 'failed') return
  await testInfo.attach('bang-chung', { body: await page.screenshot().catch(() => Buffer.alloc(0)), contentType: 'image/png' })
})

/** Ảnh đã biết của từng tài sản, ghi lại ở các test đầu để so thứ tự "thêm vào CUỐI" */
const known: Record<string, string[]> = {}
const codes: Record<string, string> = {}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(420_000)
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  for (const n of [NAME.A, NAME.B, NAME.C, NAME.D]) await createAsset(page, n)
  await ctx.close()
})

test.afterAll(async ({ browser }) => {
  test.setTimeout(420_000)
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  for (const n of [NAME.A, NAME.B, NAME.C, NAME.D]) await deleteAssetsByName(page, n)
  await ctx.close()
})

const IMG_TIMEOUT = 45_000

/** Toast Sonner (gồm cả phần mô tả/JSX của toast tổng hợp, không chỉ [data-title]) */
const toast = (page: Page): Locator => page.locator('[data-sonner-toast]')

/** Tick các tài sản → "..." → Thêm ảnh; chờ dialog nạp xong ảnh hiện có */
async function openThemAnh(page: Page, names: string[]): Promise<Locator> {
  await openList(page)
  await tickAssets(page, PREFIX, names)
  await bulkMenu(page, 'act_them_anh')
  const dlg = page.getByTestId('dlg_them_anh')
  await expect(dlg).toBeVisible({ timeout: 20_000 })
  await expect(dlg.getByTestId('them_anh_grid')).toBeVisible({ timeout: 40_000 })
  return dlg
}

async function openHangLoat(page: Page, names: string[]): Promise<Locator> {
  await openList(page)
  await tickAssets(page, PREFIX, names)
  await bulkMenu(page, 'act_them_anh_hang_loat')
  const dlg = page.getByTestId('dlg_them_anh_hang_loat')
  await expect(dlg).toBeVisible({ timeout: 20_000 })
  return dlg
}

const imgs = (dlg: Locator): Locator => dlg.getByTestId(/them_anh(_hl)?_grid/).locator('img')

/** Chờ lưới có đúng n ảnh (upload xong) */
async function expectImgCount(dlg: Locator, n: number): Promise<void> {
  await expect(imgs(dlg)).toHaveCount(n, { timeout: IMG_TIMEOUT })
}

const choose = async (dlg: Locator, qa: 'them_anh' | 'them_anh_hl', files: ReturnType<typeof pngFiles>): Promise<void> => {
  await dlg.getByTestId(`${qa}_inp_file`).setInputFiles(files)
}

/** Lưu ở dialog đơn: chờ toast + dialog đóng + bỏ chọn dòng */
async function saveSingle(page: Page, dlg: Locator, msg: string): Promise<void> {
  await dlg.getByTestId('btn_luu_them_anh').click()
  await expect(toast(page).filter({ hasText: msg })).toBeVisible({ timeout: 40_000 })
  await expect(dlg).toBeHidden({ timeout: 20_000 })
  await expect(page.getByTestId('bulk_toolbar')).toBeHidden({ timeout: 20_000 })
}

test.describe('Thêm ảnh / Thêm ảnh hàng loạt - lưu ảnh thật', () => {
  test('ANH-01 upload PNG thật qua ô "+ Thêm ảnh" (kiểm BUG-01 28/10 media/upload 500 còn tái hiện không): ảnh hiện trong ô, Lưu bật; Hủy không ghi gì', async ({ page }, testInfo) => {
    const dlg = await openThemAnh(page, [NAME.A])
    // 1 tài sản: không có dải tab; tài sản chưa có ảnh: lưới 0 ảnh, ô "+ Thêm ảnh" ở vị trí đầu
    await expect(dlg.getByTestId('them_anh_tabs')).toHaveCount(0)
    await expectImgCount(dlg, 0)
    await choose(dlg, 'them_anh', pngFiles('anh01', 1))
    await expectImgCount(dlg, 1)
    await expect(dlg.getByTestId('them_anh_slot_0').locator('img')).toBeVisible()
    await expect(dlg.getByTestId('btn_luu_them_anh')).toBeEnabled()
    // Chẩn đoán (không assert nghiệp vụ): ghi host/status/body của media/upload vào báo cáo
    testInfo.annotations.push({ type: 'upload-diag', description: JSON.stringify(diag.uploads.map(u => ({ status: u.status, url: u.url, body: u.body.slice(0, 120) }))) })
    expect(diag.uploads.length, 'có gọi media/upload').toBeGreaterThan(0)
    await dlg.getByTestId('btn_huy_them_anh').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
  })

  test('ANH-02 Thêm ảnh 1 mã → Lưu: toast, dialog đóng, bỏ chọn; Xem chi tiết có 1 ảnh, giữ giao diện cũ (không dải chấm)', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await choose(dlg, 'them_anh', pngFiles('anh02', 1))
    await expectImgCount(dlg, 1)
    const [src] = await gridSrcs(dlg)
    await saveSingle(page, dlg, 'Đã lưu ảnh cho 1 tài sản.')
    known.A = [src]

    const v = await openViewAndReadImages(page, NAME.A, false)
    expect(v.carousel, '0-1 ảnh giữ giao diện cũ, không carousel').toBe(false)
    expect(v.dots).toBe(0)
    expect(v.cover, 'ảnh hiển thị = ảnh vừa lưu').toBe(src)
    await closeView(page)
  })

  test('ANH-03 Thêm ảnh: mở lại nạp sẵn 1 ảnh, chọn 2 file một lần → 3 ảnh THÊM VÀO CUỐI; Xem chi tiết có 3 chấm, bấm chấm / phím ← đổi ảnh', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 1)
    expect(await gridSrcs(dlg)).toEqual(known.A)
    await choose(dlg, 'them_anh', pngFiles('anh03', 2))
    await expectImgCount(dlg, 3)
    const srcs = await gridSrcs(dlg)
    expect(srcs[0], 'ảnh cũ vẫn ở đầu').toBe(known.A[0])
    await saveSingle(page, dlg, 'Đã lưu ảnh cho 1 tài sản.')
    known.A = srcs

    const v = await openViewAndReadImages(page, NAME.A, true)
    expect(v.dots, 'số chấm = tổng số ảnh').toBe(3)
    expect(v.cover, 'ảnh bìa = ảnh đầu').toBe(srcs[0])
    await expect(page.getByTestId('dot_anh_3')).toHaveCount(0)
    await expect(page.getByTestId('dot_anh_0')).toHaveAttribute('aria-current', 'true')
    await page.getByTestId('dot_anh_2').click()
    await expect(page.getByTestId('dot_anh_2')).toHaveAttribute('aria-current', 'true')
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', srcs[2])
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('alt', 'Ảnh tài sản 3/3')
    await page.getByTestId('carousel_anh').focus()
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByTestId('dot_anh_1')).toHaveAttribute('aria-current', 'true')
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', srcs[1])
    await closeView(page)
  })

  test('ANH-04 sửa tập ảnh: xóa ảnh giữa + thay ảnh đầu → Lưu ghi đè đúng (2 ảnh: ảnh mới + ảnh cuối cũ)', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 3)
    const before = await gridSrcs(dlg)
    await dlg.getByTestId('them_anh_slot_1').hover()
    await dlg.getByTestId('them_anh_btn_xoa_anh_1').click()
    await expectImgCount(dlg, 2)
    expect(await gridSrcs(dlg)).toEqual([before[0], before[2]])
    // ô "+ Thêm ảnh" xuất hiện lại sau khi xóa (chưa đủ 6)
    await expect(dlg.getByTestId('them_anh_btn_them_anh')).toHaveCount(1)

    await dlg.getByTestId('them_anh_slot_0').hover()
    await dlg.getByTestId('them_anh_inp_doi_anh_0').setInputFiles(pngFile('anh04', 7))
    await expect.poll(async () => (await gridSrcs(dlg))[0], { timeout: IMG_TIMEOUT }).not.toBe(before[0])
    const after = await gridSrcs(dlg)
    expect(after).toHaveLength(2)
    expect(after[1]).toBe(before[2])
    await saveSingle(page, dlg, 'Đã lưu ảnh cho 1 tài sản.')
    known.A = after

    const v = await openViewAndReadImages(page, NAME.A, true)
    expect(v.dots).toBe(2)
    expect(v.cover, 'ảnh bìa = ảnh đầu mới').toBe(after[0])
    await page.getByTestId('dot_anh_1').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', after[1])
    await closeView(page)
  })

  test('ANH-05 nhiều mã: 2 tab, ảnh theo từng mã, chấm "Chưa lưu" đúng tab; Lưu 2 mã → Xem chi tiết đúng số ảnh', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.B, NAME.C])
    const tabs = dlg.getByTestId('them_anh_tabs')
    await expect(tabs).toBeVisible()
    const tabB = tabs.locator('[data-qa^="them_anh_tab_"]').filter({ hasText: NAME.B })
    const tabC = tabs.locator('[data-qa^="them_anh_tab_"]').filter({ hasText: NAME.C })
    await expect(tabB).toHaveCount(1)
    await expect(tabC).toHaveCount(1)
    // tab hiện "mã - tên"
    await expect(tabB).toContainText(' - ')
    const dirty = (t: Locator): Locator => t.locator('[aria-label="Chưa lưu"]')
    await expect(dirty(tabB)).toHaveCount(0)

    await tabB.click()
    await expectImgCount(dlg, 0)
    await choose(dlg, 'them_anh', pngFiles('anh05b', 1))
    await expectImgCount(dlg, 1)
    const srcB = await gridSrcs(dlg)
    await expect(dirty(tabB)).toHaveCount(1)
    await expect(dirty(tabC)).toHaveCount(0)

    await tabC.click()
    await expectImgCount(dlg, 0) // ảnh theo từng mã: mã C chưa có ảnh nào
    await choose(dlg, 'them_anh', pngFiles('anh05c', 2, 3))
    await expectImgCount(dlg, 2)
    const srcC = await gridSrcs(dlg)
    await expect(dirty(tabC)).toHaveCount(1)

    await tabB.click()
    expect(await gridSrcs(dlg), 'quay lại tab B vẫn giữ ảnh nháp').toEqual(srcB)
    await saveSingle(page, dlg, 'Đã lưu ảnh cho 2 tài sản.')
    known.B = srcB
    known.C = srcC

    const vb = await openViewAndReadImages(page, NAME.B, false)
    expect(vb.carousel).toBe(false)
    expect(vb.cover).toBe(srcB[0])
    await closeView(page)
    const vc = await openViewAndReadImages(page, NAME.C, true)
    expect(vc.dots).toBe(2)
    expect(vc.cover).toBe(srcC[0])
    await closeView(page)
  })

  test('ANH-06 Hủy / nút X khi đã chọn dở: đóng không lưu; mở lại nạp ảnh đã lưu (không giữ ảnh nháp). Esc + trang đóng băng xem ANH-21/22', async ({ page }) => {
    for (const how of ['huy', 'x'] as const) {
      // mỗi vòng mở lại từ đầu: nếu trang bị đóng băng sau khi đóng dialog (ANH-20..22) thì openList F5 như người dùng
      const dlg = await openThemAnh(page, [NAME.A])
      await expectImgCount(dlg, 2)
      expect(await gridSrcs(dlg), `mở lại trước ${how}: đúng ảnh đã lưu`).toEqual(known.A)
      await choose(dlg, 'them_anh', pngFiles(`anh06${how}`, 1, 10))
      await expectImgCount(dlg, 3)
      if (how === 'huy') await dlg.getByTestId('btn_huy_them_anh').click()
      else await dlg.getByTestId('btn_dong_them_anh').click()
      await expect(dlg).toBeHidden({ timeout: 20_000 })
      // đóng không lưu → không có toast thành công
      await expect(toast(page).filter({ hasText: 'Đã lưu ảnh' })).toHaveCount(0)
    }
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 2)
    expect(await gridSrcs(dlg), 'sau Hủy và X vẫn đúng ảnh đã lưu').toEqual(known.A)
    await dlg.getByTestId('btn_huy_them_anh').click()
  })

  test('ANH-07 chọn file không phải ảnh: bị chặn + toast, KHÔNG gửi upload; file ảnh đi kèm vẫn được nhận', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 2)
    await choose(dlg, 'them_anh', [
      { name: 'ghi-chu.txt', mimeType: 'text/plain', buffer: Buffer.from('khong phai anh') },
      { name: 'tai-lieu.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
    ])
    await expect(toast(page).filter({ hasText: 'Chỉ nhận tệp ảnh' })).toBeVisible({ timeout: 10_000 })
    await expect(toast(page).filter({ hasText: 'ghi-chu.txt' })).toBeVisible()
    await expect(toast(page).filter({ hasText: 'tai-lieu.pdf' })).toBeVisible()
    await expectImgCount(dlg, 2)
    expect(diag.uploadRequests(), 'file không phải ảnh không được gửi lên CDN').toBe(0)

    // lẫn 1 ảnh hợp lệ: ảnh vẫn được nhận, file lạ vẫn bị báo
    await choose(dlg, 'them_anh', [pngFile('anh07', 2), { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }])
    await expectImgCount(dlg, 3)
    expect(diag.uploadRequests()).toBe(1)
    await dlg.getByTestId('btn_huy_them_anh').click()
  })

  test('ANH-08 chọn nhiều file hơn số ô trống (mục 9.3): nhận N file đầu, KHÔNG upload phần vượt, toast "Chỉ thêm được N/M ảnh"; đủ 6 ảnh thì ẩn ô "+ Thêm ảnh"', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 2) // còn 4 ô trống
    await choose(dlg, 'them_anh', pngFiles('anh08', 7, 20))
    await expect(toast(page).filter({ hasText: 'Chỉ thêm được 4/7 ảnh, đã bỏ 3 ảnh vượt giới hạn 6 ảnh/tài sản' })).toBeVisible({ timeout: 10_000 })
    await expectImgCount(dlg, 6)
    expect(diag.uploadRequests(), 'chỉ upload 4 file đầu').toBe(4)
    await expect(dlg.getByTestId('them_anh_btn_them_anh'), 'đủ 6 ảnh: ô thêm ảnh ẩn').toHaveCount(0)
    await expect(dlg.getByTestId('them_anh_inp_file')).toHaveCount(0)
    for (let i = 0; i < 6; i++) await expect(dlg.getByTestId(`them_anh_slot_${i}`)).toBeVisible()
    await dlg.getByTestId('btn_huy_them_anh').click()
  })

  test('ANH-09 nút Lưu bị khóa khi ảnh đang upload (giữ request upload lại để quan sát), mở lại khi xong', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 2)
    let release!: () => void
    const gate = new Promise<void>(res => { release = res })
    await page.route('**/media/upload**', async route => { await gate; await route.continue().catch(() => undefined) })
    await choose(dlg, 'them_anh', pngFiles('anh09', 1, 30))
    // ô đầu tiên sau ảnh cuối là ô đang tải (spinner)
    await expect(dlg.getByTestId('them_anh_slot_2').locator('svg.animate-spin')).toBeVisible({ timeout: 10_000 })
    await expect(dlg.getByTestId('btn_luu_them_anh')).toBeDisabled()
    await expect(dlg.getByTestId('btn_huy_them_anh')).toBeEnabled()
    release()
    await expectImgCount(dlg, 3)
    await expect(dlg.getByTestId('btn_luu_them_anh')).toBeEnabled()
    await page.unroute('**/media/upload**')
    await dlg.getByTestId('btn_huy_them_anh').click()
  })

  test('ANH-10 Thêm ảnh hàng loạt: áp bộ ảnh cho 2 mã, THÊM VÀO CUỐI (ảnh cũ giữ nguyên thứ tự), cùng bộ ảnh ở cả 2 mã', async ({ page }) => {
    const dlg = await openHangLoat(page, [NAME.B, NAME.C])
    await expect(page.getByTestId('txt_them_anh_hang_loat_so_ts')).toContainText('2 tài sản')
    await expect(dlg.getByTestId('them_anh_hl_btn_them_anh')).toBeVisible()
    await choose(dlg, 'them_anh_hl', pngFiles('anh10', 2, 40))
    await expectImgCount(dlg, 2)
    const bo = await gridSrcs(dlg)
    await dlg.getByTestId('btn_luu_them_anh_hang_loat').click()
    await expect(toast(page).filter({ hasText: 'Đã thêm ảnh cho 2 tài sản.' })).toBeVisible({ timeout: 40_000 })
    await expect(dlg).toBeHidden({ timeout: 20_000 })
    await expect(page.getByTestId('bulk_toolbar')).toBeHidden({ timeout: 20_000 })
    // không có cảnh báo "không nhận đủ" vì cả 2 mã còn chỗ
    await expect(toast(page).filter({ hasText: 'không nhận đủ ảnh' })).toHaveCount(0)

    const vb = await openViewAndReadImages(page, NAME.B, true)
    expect(vb.dots, 'B: 1 cũ + 2 mới').toBe(3)
    expect(vb.cover, 'ảnh bìa vẫn là ảnh cũ (thêm vào cuối)').toBe(known.B[0])
    await page.getByTestId('dot_anh_1').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', bo[0])
    await page.getByTestId('dot_anh_2').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', bo[1])
    await closeView(page)

    const vc = await openViewAndReadImages(page, NAME.C, true)
    expect(vc.dots, 'C: 2 cũ + 2 mới').toBe(4)
    expect(vc.cover).toBe(known.C[0])
    await page.getByTestId('dot_anh_2').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', bo[0])
    await page.getByTestId('dot_anh_3').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', bo[1])
    await closeView(page)
  })

  test('ANH-11 hàng loạt "lưu một phần" (mục 9.1): mã còn 2 chỗ nhận 2/3 ảnh đầu, mã đã đủ 6 ảnh không nhận; báo rõ từng mã', async ({ page }) => {
    // chuẩn bị D đủ 6 ảnh bằng Thêm ảnh (chọn 6 file một lần)
    const d1 = await openThemAnh(page, [NAME.D])
    await expectImgCount(d1, 0)
    await choose(d1, 'them_anh', pngFiles('anh11d', 6, 50))
    await expectImgCount(d1, 6)
    const srcD = await gridSrcs(d1)
    await saveSingle(page, d1, 'Đã lưu ảnh cho 1 tài sản.')
    known.D = srcD

    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    codes.C = await assetCodeOf(page, NAME.C)
    codes.D = await assetCodeOf(page, NAME.D)

    const dlg = await openHangLoat(page, [NAME.C, NAME.D])
    await choose(dlg, 'them_anh_hl', pngFiles('anh11', 3, 60))
    await expectImgCount(dlg, 3)
    await dlg.getByTestId('btn_luu_them_anh_hang_loat').click()
    await expect(toast(page).filter({ hasText: 'Đã thêm ảnh cho 1 tài sản.' })).toBeVisible({ timeout: 40_000 })
    const warn = toast(page).filter({ hasText: 'Một số tài sản không nhận đủ ảnh' })
    await expect(warn).toBeVisible({ timeout: 10_000 })
    await expect(warn).toContainText(`${codes.D}: không thêm được ảnh nào (đã đủ 6 ảnh)`)
    await expect(warn).toContainText(`${codes.C}: chỉ thêm được 2/3 ảnh (đủ 6 ảnh)`)
    await expect(dlg).toBeHidden({ timeout: 20_000 })

    const vc = await openViewAndReadImages(page, NAME.C, true)
    expect(vc.dots, 'C đủ 6 ảnh').toBe(6)
    await closeView(page)
    const vd = await openViewAndReadImages(page, NAME.D, true)
    expect(vd.dots, 'D vẫn 6 ảnh').toBe(6)
    expect(vd.cover, 'D không đổi ảnh').toBe(srcD[0])
    await closeView(page)
  })

  test('ANH-12 hàng loạt chỉ chọn mã đã đủ 6 ảnh: chỉ có cảnh báo, KHÔNG có toast "Đã thêm ảnh cho 0 tài sản"', async ({ page }) => {
    const dlg = await openHangLoat(page, [NAME.D])
    await expect(page.getByTestId('txt_them_anh_hang_loat_so_ts')).toContainText('1 tài sản')
    await choose(dlg, 'them_anh_hl', pngFiles('anh12', 1, 70))
    await expectImgCount(dlg, 1)
    await dlg.getByTestId('btn_luu_them_anh_hang_loat').click()
    const warn = toast(page).filter({ hasText: 'Một số tài sản không nhận đủ ảnh' })
    await expect(warn).toBeVisible({ timeout: 40_000 })
    await expect(warn).toContainText(`${codes.D}: không thêm được ảnh nào (đã đủ 6 ảnh)`)
    await expect(toast(page).filter({ hasText: /Đã thêm ảnh cho/ })).toHaveCount(0)
  })

  test('ANH-13 hàng loạt: Lưu khi chưa có ảnh → toast "Cần chọn ít nhất 1 ảnh", dialog giữ mở; 8 file → nhận 6, file lạ bị chặn, hiện số tài sản đã chọn', async ({ page }) => {
    const dlg = await openHangLoat(page, [NAME.A, NAME.B, NAME.C])
    await expect(page.getByTestId('txt_them_anh_hang_loat_so_ts')).toContainText('3 tài sản')
    await dlg.getByTestId('btn_luu_them_anh_hang_loat').click()
    await expect(toast(page).filter({ hasText: 'Cần chọn ít nhất 1 ảnh' })).toBeVisible({ timeout: 10_000 })
    await expect(dlg).toBeVisible()

    await choose(dlg, 'them_anh_hl', [...pngFiles('anh13', 8, 80), { name: 'x.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('x') }])
    await expect(toast(page).filter({ hasText: 'Chỉ nhận tệp ảnh' })).toBeVisible({ timeout: 10_000 })
    await expect(toast(page).filter({ hasText: 'Chỉ thêm được 6/8 ảnh, đã bỏ 2 ảnh vượt giới hạn 6 ảnh/tài sản' })).toBeVisible()
    await expectImgCount(dlg, 6)
    expect(diag.uploadRequests(), 'chỉ upload 6 file đầu, file lạ + phần vượt không gửi').toBe(6)
    await expect(dlg.getByTestId('them_anh_hl_btn_them_anh')).toHaveCount(0)
    await dlg.getByTestId('btn_huy_them_anh_hang_loat').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
  })

  test('ANH-14 "Thêm ảnh"/"Thêm ảnh hàng loạt" chỉ có ở menu "..." thanh hàng loạt khi đã tick; KHÔNG có trong menu "..." của dòng', async ({ page }) => {
    await openList(page)
    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    const row = page.getByTestId('row_tai_san').filter({ hasText: NAME.A })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    // chưa tick: không có thanh hàng loạt nên không có menu "..." hàng loạt
    await expect(page.getByTestId('btn_menu_khac')).toHaveCount(0)
    await row.hover()
    await row.getByTestId('btn_row_menu_khac').click()
    await expect(page.getByTestId('act_row_sua')).toBeVisible()
    await expect(page.getByTestId('act_them_anh')).toHaveCount(0)
    await expect(page.getByTestId('act_them_anh_hang_loat')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await row.getByTestId('chk_row').check()
    await page.getByTestId('btn_menu_khac').click()
    await expect(page.getByTestId('act_them_anh')).toBeVisible()
    await expect(page.getByTestId('act_them_anh_hang_loat')).toBeVisible()
  })

  test('ANH-15 form Sửa tài sản không hồi quy: ảnh bìa = ảnh đầu; Lưu không đổi gì thì giữ nguyên toàn bộ ảnh phụ', async ({ page }) => {
    await openList(page)
    const row = await searchAsset(page, NAME.A)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('inp_assetName')).toHaveValue(NAME.A, { timeout: 20_000 })
    const cover = page.locator('img[alt="Ảnh tài sản"]')
    await expect(cover).toBeVisible({ timeout: 20_000 })
    await expect(cover).toHaveAttribute('src', known.A[0])
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('btn_luu')).toBeHidden({ timeout: 30_000 })

    const v = await openViewAndReadImages(page, NAME.A, true)
    expect(v.dots, 'Lưu form Sửa không làm mất/đổi ảnh phụ').toBe(2)
    expect(v.cover).toBe(known.A[0])
    await page.getByTestId('dot_anh_1').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', known.A[1])
    await closeView(page)
  })

  test('ANH-16 F5 khi dialog Thêm ảnh đang mở có ảnh nháp: dialog đóng, không lưu ảnh nháp, không lỗi; mở lại đúng ảnh đã lưu', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expectImgCount(dlg, 2)
    await choose(dlg, 'them_anh', pngFiles('anh16', 1, 90))
    await expectImgCount(dlg, 3)
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('dlg_them_anh')).toHaveCount(0)
    await expect(page.getByTestId('dlg_loi_may_chu')).toHaveCount(0)
    const d2 = await openThemAnh(page, [NAME.A])
    await expectImgCount(d2, 2)
    expect(await gridSrcs(d2)).toEqual(known.A)
    await d2.getByTestId('btn_huy_them_anh').click()
  })

  // ─── Các case dễ lệch tài liệu đặt CUỐI: lỗi ở đây không làm serial bỏ qua case phía trên ───
  test('ANH-17 form Sửa: đổi ảnh bìa → ảnh bìa mới thay ảnh đầu, số ảnh KHÔNG tăng, ảnh thứ 2 giữ nguyên (nc mục 2 "Tương thích")', async ({ page }) => {
    await openList(page)
    const row = await searchAsset(page, NAME.A)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('inp_assetName')).toHaveValue(NAME.A, { timeout: 20_000 })
    const cover = page.locator('img[alt="Ảnh tài sản"]')
    await expect(cover).toHaveAttribute('src', known.A[0], { timeout: 20_000 })
    // chờ upload xong hẳn (preview hiện ngay bằng data URL, ảnh CDN về sau) rồi mới Lưu - bấm Lưu quá sớm là ANH-24
    const uploaded = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/media/upload'), { timeout: IMG_TIMEOUT })
    await page.getByTestId('img_taisan').setInputFiles(pngFile('anh17', 5))
    await uploaded
    await expect(cover).toHaveAttribute('src', /^data:image\/png/)
    await expect(page.locator('svg.animate-spin')).toHaveCount(0, { timeout: 20_000 })
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('btn_luu')).toBeHidden({ timeout: 30_000 })

    const v = await openViewAndReadImages(page, NAME.A, true)
    expect(v.cover, 'ảnh bìa = ảnh vừa chọn (tên file e2e-anh17-5.png trên CDN)').toContain('e2e-anh17-5.png')
    expect(v.dots, 'thay ảnh đầu: vẫn 2 ảnh').toBe(2)
    await page.getByTestId('dot_anh_1').click()
    await expect(page.getByTestId('carousel_anh_img')).toHaveAttribute('src', known.A[1])
    await closeView(page)
  })

  test('ANH-18 file có đuôi .png nhưng nội dung KHÔNG phải ảnh bị từ chối: toast lỗi, FE không gửi lên CDN, không có ô ảnh hỏng', async ({ page }) => {
    // Sau khi sửa BUG-AT-07: FE giải mã thử ảnh trước khi upload nên tệp giả ảnh KHÔNG còn bị gửi lên media/upload (trước đây CDN nhận 200 rồi hiện ô ảnh hỏng)
    const dlg = await openThemAnh(page, [NAME.B])
    const before = (await gridSrcs(dlg)).length
    let uploadSent = false
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/media/upload')) uploadSent = true })
    await choose(dlg, 'them_anh', [{ name: 'gia-anh.png', mimeType: 'image/png', buffer: Buffer.from('day khong phai la anh png that') }])
    await expect(toast(page).filter({ hasText: /tải lên thất bại/ })).toBeVisible({ timeout: 8_000 })
    await expectImgCount(dlg, before)
    expect(uploadSent, 'tệp giả ảnh không được gửi lên media/upload').toBe(false)
    await dlg.getByTestId('btn_huy_them_anh').click()
  })

  test('ANH-19 nút Lưu bị khóa khi chưa có thay đổi (mục 7 tài liệu: "disabled khi đang upload hoặc không có thay đổi")', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.A])
    await expect(dlg.getByTestId('btn_luu_them_anh')).toBeDisabled()
  })
  // ─── Lỗi đã xác nhận (xem docblock): test.fail để KHÔNG làm serial bỏ qua các case sau; tự đỏ khi lỗi được sửa → bỏ test.fail ───
  test('ANH-20 sau khi bấm Hủy dialog "Thêm ảnh" (mở từ menu "..."), trang vẫn bấm được (body không bị pointer-events:none)', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.B])
    await dlg.getByTestId('btn_huy_them_anh').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
    expect(await isFrozen(page), 'sau Hủy "Thêm ảnh": trang không bị đóng băng').toBe(false)
  })

  test('ANH-21 sau khi bấm Hủy dialog "Thêm ảnh hàng loạt", trang vẫn bấm được (body không bị pointer-events:none)', async ({ page }) => {
    const dlg = await openHangLoat(page, [NAME.B])
    await dlg.getByTestId('btn_huy_them_anh_hang_loat').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
    expect(await isFrozen(page), 'sau Hủy "Thêm ảnh hàng loạt": trang không bị đóng băng').toBe(false)
  })

  test('ANH-22 sau khi Lưu ảnh ở dialog "Thêm ảnh" (toast thành công, dialog đóng), trang vẫn bấm được (body không bị pointer-events:none)', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.B])
    const before = (await gridSrcs(dlg)).length
    await choose(dlg, 'them_anh', pngFiles('anh23', 1, 100))
    await expectImgCount(dlg, before + 1)
    await saveSingle(page, dlg, 'Đã lưu ảnh cho 1 tài sản.')
    expect(await isFrozen(page), 'sau Lưu "Thêm ảnh": trang không bị đóng băng').toBe(false)
  })

  test('ANH-23 phím Esc đóng dialog "Thêm ảnh" (như các dialog khác của TaiSanApp)', async ({ page }) => {
    const dlg = await openThemAnh(page, [NAME.B])
    await page.keyboard.press('Escape')
    await expect(dlg, 'Esc đóng dialog').toBeHidden({ timeout: 10_000 })
  })

  test('ANH-24 form Sửa: bấm Lưu khi ảnh bìa mới còn đang tải lên → Lưu phải bị khóa/chờ (không lưu thiếu ảnh âm thầm)', async ({ page }) => {
    let release!: () => void
    const gate = new Promise<void>(res => { release = res })
    await page.route('**/media/upload**', async route => { await gate; await route.continue().catch(() => undefined) })
    await openList(page)
    const row = await searchAsset(page, NAME.A)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('inp_assetName')).toHaveValue(NAME.A, { timeout: 20_000 })
    await page.getByTestId('img_taisan').setInputFiles(pngFile('anh26', 9))
    await expect(page.locator('img[alt="Ảnh tài sản"]')).toHaveAttribute('src', /^data:image\/png/) // xem trước tức thì, upload còn bị giữ
    await expect(page.getByTestId('btn_luu'), 'đang tải ảnh bìa: Lưu bị khóa').toBeDisabled()
    release()
    await expect(page.getByTestId('btn_luu'), 'tải xong ảnh bìa: Lưu mở lại').toBeEnabled({ timeout: 30_000 })
    await page.unroute('**/media/upload**')
  })

  test('ANH-25 tầng 6: cả luồng Thêm ảnh/hàng loạt không có lỗi console, pageerror hay request 4xx/5xx ngoài ý muốn', async ({}, testInfo) => {
    testInfo.annotations.push({ type: 'problems', description: JSON.stringify(problems) })
    expect(problems, 'bất thường ghi nhận trong toàn bộ spec').toEqual([])
  })

  test('ANH-26 file ảnh > 10 MB (giới hạn của media/upload) bị từ chối: toast lỗi, không thêm ô ảnh', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    const dlg = await openThemAnh(page, [NAME.B])
    const before = (await gridSrcs(dlg)).length
    const head = makePng(16, 16, [10, 20, 30])
    const big = Buffer.concat([head, Buffer.alloc(11 * 1024 * 1024)])
    // request 11 MB có thể bị server cắt giữa chừng (không có response, chỉ requestfailed) → chờ cái nào tới trước
    const isUpload = (u: string): boolean => u.includes('/media/upload')
    const outcome = Promise.race([
      page.waitForResponse(r => r.request().method() === 'POST' && isUpload(r.url()), { timeout: 200_000 }).then(r => `response ${r.status()}`),
      page.waitForEvent('requestfailed', { predicate: r => isUpload(r.url()), timeout: 200_000 }).then(r => `requestfailed ${r.failure()?.errorText ?? ''}`),
    ])
    await choose(dlg, 'them_anh', [{ name: 'qua-lon.png', mimeType: 'image/png', buffer: big }])
    testInfo.annotations.push({ type: 'upload-qua-lon', description: await outcome })
    await expect(toast(page).filter({ hasText: /tải lên thất bại/ })).toBeVisible({ timeout: 8_000 })
    await expectImgCount(dlg, before)
    dropExpected(problems, REJECT_4XX)
    await dlg.getByTestId('btn_huy_them_anh').click()
  })
})
