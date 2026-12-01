import { test, expect, type Page } from '@playwright/test'
import { basename } from 'node:path'
import { QTSD_ROUTE, gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * TaiSanApp > Quá trình sử dụng > "In biên bản" (dialog chế độ print của TsCreateDocumentDialog).
 * Case: INBB-01..05. Chỉ đọc dữ liệu có sẵn, không tạo/xóa gì (không bấm Tải về thật; In được stub vì headless không có hộp thoại in).
 * Màn khác (tab Biên bản của Bảo dưỡng) phải GIỮ NGUYÊN "Tạo văn bản" — INBB-04.
 */
test.use({ storageState: 'playwright/.auth/taisanapp.json' })

/** Stub print của iframe in: ghi nhận đã gọi in + số trang/độ dài nội dung đã dựng, không mở hộp thoại thật */
async function stubIframePrint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __printCalls: number; __printedChars: number }
    w.__printCalls = 0
    w.__printedChars = 0
    new MutationObserver(muts => {
      for (const m of muts)
        m.addedNodes.forEach(n => {
          if (n instanceof HTMLIFrameElement && n.contentWindow) {
            n.contentWindow.print = () => {
              w.__printCalls++
              w.__printedChars += n.contentDocument?.body.innerText.length ?? 0
            }
          }
        })
    }).observe(document, { childList: true, subtree: true })
  })
}

async function openPrintDialogOfFirstRow(page: Page): Promise<void> {
  await page.goto(QTSD_ROUTE)
  const row = page.getByTestId('row_bien_ban').first()
  await expect(row).toBeVisible({ timeout: 30_000 })
  await row.hover()
  await row.getByTestId('btn_in_van_ban_dong_bien_ban').click({ force: true })
}

const FIXTURE = process.env.E2E_PRINT_TEMPLATE ?? 'e2e/taisanapp/fixtures/mau-in-bien-ban-e2e.docx'
let seededTemplate = false

test.describe.configure({ mode: 'serial' })

test.describe('Quá trình sử dụng: In biên bản', () => {
  test('INBB-00: chuẩn bị — nếu chưa có mẫu biên bản đã lưu thì tải mẫu E2E lên qua UI (sẽ xóa ở afterAll)', async ({ page }) => {
    await openPrintDialogOfFirstRow(page)
    const list = page.getByTestId('lst_mau_da_luu')
    const dropzone = page.getByTestId('dropzone_import_file_tao_van_ban')
    await expect(list.or(dropzone)).toBeVisible({ timeout: 20_000 })
    if (await list.isVisible()) return
    await page.getByTestId('inp_import_file_tao_van_ban').setInputFiles(FIXTURE)
    await expect(list.locator('li')).toHaveCount(1, { timeout: 30_000 })
    seededTemplate = true
  })

  test.afterAll(async ({ browser }) => {
    if (!seededTemplate) return
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await openPrintDialogOfFirstRow(page)
    const item = page.getByTestId('lst_mau_da_luu').locator('li').filter({ hasText: basename(FIXTURE) })
    await item.hover()
    await item.locator('[data-qa^="btn_xoa_mau_"]').click()
    await page.getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(item).toHaveCount(0, { timeout: 15_000 })
    await ctx.close()
  })

  test('INBB-01: icon dòng + nút chọn nhiều ghi "In biên bản"; dialog tiêu đề "In biên bản", có Tải về + In, không có "Tạo văn bản"', async ({ page }) => {
    await openPrintDialogOfFirstRow(page)
    const dlg = page.getByRole('dialog')
    await expect(dlg.getByRole('heading', { name: 'In biên bản' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('btn_in_van_ban')).toBeVisible()
    await expect(page.getByTestId('btn_tai_ve_van_ban')).toBeVisible()
    await expect(page.getByTestId('btn_tao_van_ban')).toHaveCount(0)
    await page.getByTestId('btn_huy_tao_van_ban').click()
    // thanh chọn nhiều
    await page.getByTestId('chk_row_bien_ban').first().click()
    await expect(page.getByTestId('btn_in_van_ban_bien_ban')).toHaveText(/In biên bản/)
  })

  test('INBB-02: có mẫu đã lưu → tự chọn mẫu, hiện bản in ngay; phần đổi mẫu ẩn, bấm liên kết mới hiện khung tải mẫu', async ({ page }) => {
    await openPrintDialogOfFirstRow(page)
    const list = page.getByTestId('lst_mau_da_luu')
    await expect(list, 'môi trường cần có ít nhất 1 mẫu biên bản đã lưu').toBeVisible({ timeout: 20_000 })
    // mẫu đầu danh sách được chọn (icon dấu tích) và bản xem trước dựng xong
    await expect(list.locator('li').first().locator('svg.lucide-check')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('preview_van_ban_sau_tron').locator('section, article, .ts-docx').first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('dropzone_import_file_tao_van_ban')).toHaveCount(0)
    await page.getByTestId('btn_doi_mau_in_bien_ban').click()
    await expect(page.getByTestId('dropzone_import_file_tao_van_ban')).toBeVisible()
    await page.getByTestId('btn_doi_mau_in_bien_ban').click()
    await expect(page.getByTestId('dropzone_import_file_tao_van_ban')).toHaveCount(0)
  })

  test('INBB-03: bấm In → dựng iframe in có nội dung biên bản và gọi print đúng 1 lần, dialog vẫn mở', async ({ page }) => {
    await stubIframePrint(page)
    await openPrintDialogOfFirstRow(page)
    const inBtn = page.getByTestId('btn_in_van_ban')
    await expect(inBtn).toBeEnabled({ timeout: 30_000 })
    await expect(page.getByTestId('preview_van_ban_sau_tron').locator('section, article, .ts-docx').first()).toBeVisible({ timeout: 30_000 })
    await inBtn.click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls), { timeout: 20_000 }).toBe(1)
    const chars = await page.evaluate(() => (window as unknown as { __printedChars: number }).__printedChars)
    expect(chars, 'iframe in phải có nội dung văn bản').toBeGreaterThan(50)
    await expect(page.getByTestId('btn_in_van_ban')).toBeEnabled()
  })

  const TAB_ROUTES: Array<[string, string]> = [
    ['Bảo dưỡng', '/#/tai-san/van-hanh/bao-tri'],
    ['Sửa chữa', '/#/tai-san/van-hanh/sua-chua'],
    ['Cấp phát - Thu hồi', '/#/tai-san/tai-san/cap-phat-thu-hoi'],
  ]
  for (const [name, route] of TAB_ROUTES) {
    test(`INBB-04 (${name}): tab Biên bản đồng bộ — nút "In biên bản", dialog In biên bản`, async ({ page }) => {
      await page.goto(route)
      await page
        .getByTestId(/^(tab_bien-ban|report_tab_bien_ban)$/)
        .or(page.getByRole('tab', { name: /^Biên bản/ }))
        .first()
        .click()
      const row = page.getByTestId('row_bien_ban').first()
      await expect(row).toBeVisible({ timeout: 30_000 })
      await row.getByTestId('chk_row_bien_ban').click()
      await expect(page.getByTestId('btn_in_van_ban_bien_ban')).toHaveText(/In biên bản/)
      await page.getByTestId('btn_in_van_ban_bien_ban').click()
      await expect(page.getByRole('dialog').getByRole('heading', { name: 'In biên bản' })).toBeVisible({ timeout: 20_000 })
      await expect(page.getByTestId('btn_in_van_ban')).toBeVisible()
      await expect(page.getByTestId('btn_tao_van_ban')).toHaveCount(0)
    })
  }

  test('INBB-04b: màn không thuộc tab Biên bản (Danh sách tài sản > In văn bản) vẫn "Tạo văn bản" như cũ', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('row_tai_san').first().getByTestId('chk_row').click()
    const act = page.getByTestId('act_in_van_ban')
    if (!(await act.isVisible().catch(() => false))) await page.getByRole('button', { name: /Thực hiện|Thao tác/ }).first().click()
    await act.click()
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Tạo văn bản' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('btn_tao_van_ban')).toBeVisible()
    await expect(page.getByTestId('btn_in_van_ban')).toHaveCount(0)
    await expect(page.getByTestId('dropzone_import_file_tao_van_ban')).toBeVisible()
  })

  test('INBB-06: bản in thật — xuất PDF từ đúng HTML đã gửi vào hộp thoại in, A4 và có nội dung', async ({ page, context }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __printHtml: string }
      new MutationObserver(muts => {
        for (const m of muts)
          m.addedNodes.forEach(n => {
            if (n instanceof HTMLIFrameElement && n.contentWindow) {
              n.contentWindow.print = () => {
                w.__printHtml = '<!doctype html>' + n.contentDocument!.documentElement.outerHTML
              }
            }
          })
      }).observe(document, { childList: true, subtree: true })
    })
    await openPrintDialogOfFirstRow(page)
    await expect(page.getByTestId('btn_in_van_ban')).toBeEnabled({ timeout: 30_000 })
    await expect(page.getByTestId('preview_van_ban_sau_tron').locator('section, article, .ts-docx').first()).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('btn_in_van_ban').click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { __printHtml?: string }).__printHtml?.length ?? 0), { timeout: 20_000 }).toBeGreaterThan(500)
    const html = await page.evaluate(() => (window as unknown as { __printHtml: string }).__printHtml)
    const printPage = await context.newPage()
    await printPage.setContent(html)
    await (await import('node:fs/promises')).writeFile('test-results/in-bien-ban.html', html)
    // Giả lập đúng hộp thoại in: giấy A4; CSS in của app (@page margin 0) phải còn trong HTML in (lỗi cũ: docx-preview xóa mất)
    expect(html, 'CSS in phải có trong HTML in').toContain('@page')
    const pdf = await printPage.pdf({ path: 'test-results/in-bien-ban.pdf', format: 'A4', printBackground: true })
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
    expect(pages, 'PDF phải có ít nhất 1 trang').toBeGreaterThanOrEqual(1)
    // Mẫu E2E chỉ có 1 trang nội dung → phải ra ĐÚNG 1 trang (không sinh trang trắng do ngắt trang/chiều cao trang)
    if (!process.env.E2E_PRINT_TEMPLATE) expect(pages, 'mẫu 1 trang không được ra 2 trang').toBe(1)
    // Nội dung biên bản nằm trong HTML in; không còn khung xám/bóng của khung xem trước
    expect(html).toContain('BIÊN BẢN')
    expect(html).not.toMatch(/docx-wrapper/)
    await printPage.screenshot({ path: 'test-results/in-bien-ban.png', fullPage: true })
    await printPage.close()
  })

  test('INBB-07: gọi In THẬT (không stub print) — không lỗi JS/toast lỗi, iframe in được dựng rồi tự dọn', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(() => {
      const w = window as unknown as { __iframes: number }
      w.__iframes = 0
      new MutationObserver(m => m.forEach(x => x.addedNodes.forEach(n => { if (n instanceof HTMLIFrameElement) w.__iframes++ }))).observe(document, { childList: true, subtree: true })
    })
    await openPrintDialogOfFirstRow(page)
    await expect(page.getByTestId('btn_in_van_ban')).toBeEnabled({ timeout: 30_000 })
    await expect(page.getByTestId('preview_van_ban_sau_tron').locator('section, article, .ts-docx').first()).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('btn_in_van_ban').click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { __iframes: number }).__iframes), { timeout: 20_000 }).toBe(1)
    await expect(page.getByTestId('btn_in_van_ban')).toHaveText('In', { timeout: 20_000 })
    await expect(page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(0)
    expect(errors, 'không có lỗi JS khi gọi in thật').toEqual([])
  })

  test('INBB-05: ai cũng đổi/xóa được mẫu — tài khoản chỉ có quyền Xem vẫn thấy "Đổi mẫu" và nút xóa mẫu', async ({ page }) => {
    // Giả lập quyền chỉ-xem cho trang Quá trình sử dụng (isOwner=false, chỉ action Xem=1)
    await page.addInitScript(() => {
      localStorage.setItem(
        'vtn_user_permissions',
        JSON.stringify({
          isOwner: false,
          menus: [
            { topMenuCode: 'tai-san', navMenuCode: 'tai-san', pageCode: 'qua-trinh-su-dung-page', allowedActions: [1, 5] },
          ],
        })
      )
    })
    await openPrintDialogOfFirstRow(page)
    await expect(page.getByTestId('btn_in_van_ban')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('btn_doi_mau_in_bien_ban')).toBeVisible()
    await page.getByTestId('btn_doi_mau_in_bien_ban').click()
    await expect(page.getByTestId('dropzone_import_file_tao_van_ban')).toBeVisible()
    await expect(page.locator('[data-qa^="btn_xoa_mau_"]').first()).toBeAttached()
  })
})
