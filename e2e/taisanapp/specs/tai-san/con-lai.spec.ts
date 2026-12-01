import { test, expect } from '@playwright/test'
import {
  QTSD_ROUTE, createAsset, createSupplier, deleteAllByName, deleteSupplier, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickAssetType, pickCombo,
  runCode, searchAsset, shownText, submitCreate, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp (luồng 1): các case còn lại sau đợt 2. Route /#/tai-san/tai-san/danh-sach-tai-san (+ /#/tai-san/danh-muc/nha-cung-cap).
 * Case: DS-02/03 (phân trang), DS-12 (thiết lập bảng), TSD-11 (NCC bổ sung), TSD-12 (thông tin tùy chỉnh), TSD-14 (gõ lọc combobox loại),
 * HL-07 (bulk chỉ loại theo mã), HL-08 [giả định] (SL lớn), QTSD-05 (bulk sinh Ghi tăng), HT-05 (tên dài, dropdown trong dialog).
 * Nút phân trang bám thuộc tính title ("Trang sau"...). Dữ liệu E2E-<runId>-*, dọn qua UI ở afterAll.
 */
const names: string[] = []
const suppliers: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}
const rangeLabel = (page: import('@playwright/test').Page) => page.getByText(/\d+–\d+ \/ \d+/).first()

test.describe('Các case còn lại của luồng 1', () => {
  test('DS-02: đổi số dòng/trang 20 → 50', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    await expect(rangeLabel(page)).toContainText(/1–20 \/ \d+/)
    await page.getByRole('combobox').last().click()
    await page.getByRole('option', { name: '50', exact: true }).click()
    await expect(page.getByTestId('row_tai_san')).toHaveCount(50, { timeout: 20_000 })
    await expect(rangeLabel(page)).toContainText(/1–50 \/ \d+/)
  })

  test('DS-03: sang trang sau, trước, cuối, đầu', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTitle('Trang đầu')).toBeDisabled()
    await expect(page.getByTitle('Trang trước')).toBeDisabled()
    const firstCode1 = ((await page.getByTestId('lnk_asset_code').first().textContent()) ?? '').trim()
    await page.getByTitle('Trang sau').click()
    await expect(rangeLabel(page)).toContainText(/21–40 \/ \d+/, { timeout: 15_000 })
    await expect.poll(async () => ((await page.getByTestId('lnk_asset_code').first().textContent()) ?? '').trim()).not.toBe(firstCode1)
    await page.getByTitle('Trang trước').click()
    await expect(rangeLabel(page)).toContainText(/1–20 \/ \d+/, { timeout: 15_000 })
    await page.getByTitle('Trang cuối').click()
    await expect(page.getByTitle('Trang sau')).toBeDisabled({ timeout: 15_000 })
    await page.getByTitle('Trang đầu').click()
    await expect(rangeLabel(page)).toContainText(/1–20 \/ \d+/, { timeout: 15_000 })
  })

  test('DS-12: ẩn cột "Giá trị" bằng Thiết lập bảng, giữ sau F5, khôi phục lại', async ({ page }) => {
    const header = page.getByRole('columnheader', { name: /Giá\s*trị/ })
    const toggle = async (): Promise<void> => {
      await page.getByTestId('btn_thiet_lap_bang').click()
      await expect(page.getByText('Thiết lập bảng')).toBeVisible()
      // checkbox của dòng "Giá trị" trong drawer (các checkbox của drawer nằm cuối DOM): tìm theo dòng chứa đúng chữ "Giá trị"
      const idx = await page.evaluate(() => {
        const boxes = Array.from(document.querySelectorAll('input[type=checkbox]'))
        // Chữ "Giá trị" đúng nghĩa (ô tên trường) → đi ngược lên tới phần tử bao đúng 1 checkbox và không chứa tên cột khác
        const labels = Array.from(document.querySelectorAll('*')).filter(e => e.children.length === 0 && (e.textContent || '').trim() === 'Giá trị')
        for (const label of labels.reverse()) {
          let p: Element | null = label
          while (p && p.querySelectorAll('input[type=checkbox]').length < 1) p = p.parentElement
          if (p && p.querySelectorAll('input[type=checkbox]').length === 1 && !/Tình trạng/.test(p.textContent || '')) {
            return boxes.indexOf(p.querySelector('input[type=checkbox]') as HTMLInputElement)
          }
        }
        return -1
      })
      expect(idx, 'không tìm thấy dòng "Giá trị" trong panel Thiết lập bảng').toBeGreaterThanOrEqual(0)
      const box = page.locator('input[type=checkbox]').nth(idx)
      if (await box.isChecked()) await box.uncheck()
      else await box.check()
      await page.getByRole('button', { name: 'Lưu', exact: true }).click()
    }
    await gotoDanhSachTaiSan(page)
    await expect(header).toBeVisible({ timeout: 20_000 })
    await toggle()
    await expect(header).toHaveCount(0, { timeout: 10_000 })
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
    await expect(header, 'Cột đã ẩn hiện lại sau F5').toHaveCount(0)
    await toggle() // khôi phục để không làm hỏng cài đặt của người dùng
    await expect(header).toBeVisible({ timeout: 10_000 })
  })

  test('TSD-11: NCC bổ sung: dòng chọn NCC được lưu, dòng chưa chọn NCC bị bỏ', async ({ page }) => {
    const ncc = runCode('NCC')
    const name = nm('TSD11')
    suppliers.push(ncc)
    await createSupplier(page, ncc)
    await gotoDanhSachTaiSan(page)
    await page.reload() // sau khi rời màn Nhà cung cấp, nạp lại để nút Thêm mới của danh sách tài sản hoạt động ổn định
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('nav_nha-cung-cap-bo-sung').click()
    const add = page.getByRole('button', { name: /Thêm dòng/ })
    await add.first().click()
    await add.first().click()
    // Hai dòng NCC cùng data-qa: chỉ chọn NCC cho dòng đầu, dòng 2 để trống
    await expect(async () => {
      await page.getByTestId('cmb_ncc_bo_sung_ma').first().click()
      await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 10_000 })
      await page.locator('table').last().locator('tbody tr').filter({ hasText: ncc }).first().click({ timeout: 5_000 })
    }).toPass({ timeout: 40_000 })
    await submitCreate(page)
    const row = await searchAsset(page, name)
    await row.getByTestId('lnk_asset_code').click()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('dialog_nav').getByTestId('nav_nha-cung-cap-bo-sung').click()
    await expect(page.getByTestId('tbl_ncc_bo_sung').locator('tbody tr')).toHaveCount(1, { timeout: 15_000 })
    await expect.poll(() => shownText(page)).toContain(ncc)
  })

  test('TSD-12: thông tin tùy chỉnh: lưu tên trường + giá trị rồi mở lại', async ({ page }) => {
    const name = nm('TSD12')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await page.getByTestId('nav_thong-tin-khac').click()
    await page.getByTestId('btn_them_thong_tin_tuy_chinh').first().click()
    await page.getByPlaceholder('Tên trường').fill('Màu sắc E2E')
    await page.getByPlaceholder('Giá trị').fill('Đỏ E2E')
    await submitCreate(page)
    const row = await searchAsset(page, name)
    await row.getByTestId('lnk_asset_code').click()
    await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 15_000 })
    await expect.poll(() => shownText(page)).toContain('Màu sắc E2E')
    await expect.poll(() => shownText(page)).toContain('Đỏ E2E')
  })

  test('TSD-14: gõ từ khóa vào combobox Loại tài sản chỉ còn loại khớp', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    const kw = 'MV7UKZX8'
    await expect(async () => {
      await page.getByTestId('cmb_baseAssetTypeId').click()
      await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 10_000 })
      await page.keyboard.press('Control+A')
      await page.keyboard.type(kw)
      const rows = page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }).last().locator('tbody tr')
      await expect.poll(async () => {
        const texts = await rows.allTextContents()
        return texts.length > 0 && texts.every(t => t.includes(kw))
      }, { timeout: 8_000 }).toBe(true)
    }).toPass({ timeout: 40_000 })
  })

  test('HL-07: dialog hàng loạt chỉ liệt kê loại quản lý THEO MÃ (không có loại theo số lượng)', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'quantity')
    // Đọc loại đã chọn: giá trị ô nhập (nếu có) hoặc chữ hiển thị của combobox
    const shown = await page.evaluate(() => {
      const el = document.querySelector('[data-qa="cmb_baseAssetTypeId"]')
      return (el?.querySelector('input') as HTMLInputElement | null)?.value || el?.textContent || ''
    })
    const code = /E2E-[A-Z0-9]+-[A-Z0-9]+-LOAI-\d+/.exec(shown)?.[0]
    expect(code, `Không đọc được mã loại theo số lượng từ "${shown}"`).toBeTruthy()
    await page.getByTestId('btn_dong_dialog').click()
    await page.getByTestId('btn_them_moi_split').click()
    await page.getByTestId('opt_them_hang_loat_tai_san').click()
    await expect(page.getByTestId('btn_bulk_by_code_luu')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('cmb_baseAssetTypeId').click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    const rows = page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }).last().locator('tbody tr')
    await expect(rows.first()).toBeVisible()
    const texts = await rows.allTextContents()
    expect(texts.length).toBeGreaterThan(0)
    expect(texts.some(t => t.includes(code!)), `Loại theo số lượng ${code} vẫn xuất hiện trong dialog hàng loạt`).toBe(false)
  })

  test('HL-08 [Giả định]: Số lượng lớn: số dòng nhập phải khớp Số lượng hoặc bị giới hạn rõ ràng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_them_moi_split').click()
    await page.getByTestId('opt_them_hang_loat_tai_san').click()
    await expect(page.getByTestId('btn_bulk_by_code_luu')).toBeVisible({ timeout: 15_000 })
    const rowsOf = (): Promise<number> => page.locator('[data-qa^="inp_dstt_serialNumber_"]').count()
    await page.getByTestId('inp_quantity').fill('500')
    await expect.poll(rowsOf, { timeout: 15_000 }).toBe(500)
    await page.getByTestId('inp_quantity').fill('5000')
    await page.waitForTimeout(2500) // chờ bảng dựng xong
    const shown = Number(await page.getByTestId('inp_quantity').inputValue())
    const rows = await rowsOf()
    // Chấp nhận: ô Số lượng bị cắt về giới hạn, hoặc số dòng = Số lượng. Không chấp nhận: SL 5000 nhưng chỉ có 1000 dòng, không cảnh báo
    expect(rows, `Số lượng ${shown} nhưng bảng chỉ có ${rows} dòng, không cảnh báo`).toBe(shown)
  })

  test('QTSD-05: thêm hàng loạt 3 tài sản → mỗi tài sản 1 dòng "Ghi tăng" ở trang sổ', async ({ page }) => {
    const name = nm('QTSD05')
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_them_moi_split').click()
    await page.getByTestId('opt_them_hang_loat_tai_san').click()
    await expect(page.getByTestId('btn_bulk_by_code_luu')).toBeVisible({ timeout: 15_000 })
    await pickCombo(page, 'cmb_baseAssetTypeId')
    await page.getByTestId('inp_assetName').fill(name)
    await pickCombo(page, 'cmb_managingDepartmentId')
    await pickCombo(page, 'cmb_responsiblePersonId')
    await pickCombo(page, 'cmb_locationId')
    await page.getByTestId('inp_quantity').fill('3')
    for (const i of [0, 1, 2]) await page.getByTestId(`inp_dstt_serialNumber_${i}`).fill(runCode(`SN-QTSD05-${i}`))
    await page.getByTestId('btn_bulk_by_code_luu').click()
    await expect(toast(page).filter({ hasText: /Đã thêm 3 tài sản/ })).toBeVisible({ timeout: 40_000 })
    await page.goto(QTSD_ROUTE)
    await page.getByPlaceholder(/Tìm kiếm theo tên tài sản/).fill(name)
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: name })
    await expect(rows).toHaveCount(3, { timeout: 25_000 })
    for (const r of await rows.all()) await expect(r).toContainText('Ghi tăng')
  })

  test('HT-05: tên 120 ký tự: ô tên trên lưới bị cắt gọn kèm gợi ý đầy đủ; dropdown trong dialog không bị cắt', async ({ page }) => {
    const name = `${runCode('HT05')}-${'X'.repeat(100)}`
    names.push(name)
    await createAsset(page, name)
    await page.getByTestId('i_tim_kiem').fill(name.slice(0, 40))
    const row = page.getByTestId('row_tai_san').filter({ hasText: name.slice(0, 40) })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    const info = await row.evaluate(r => {
      const cell = Array.from(r.querySelectorAll('td')).find(td => (td.textContent || '').includes('XXXXXXXXXX')) as HTMLElement | undefined
      if (!cell) return null
      const cs = getComputedStyle(cell)
      const inner = (cell.querySelector('[title]') as HTMLElement | null)?.getAttribute('title') ?? cell.getAttribute('title')
      return { clipped: cell.scrollWidth > cell.clientWidth || cs.textOverflow === 'ellipsis' || cs.overflow === 'hidden', title: inner }
    })
    expect(info, 'Không tìm thấy ô tên trên lưới').not.toBeNull()
    expect(info!.clipped, 'Ô tên dài không bị cắt gọn').toBe(true)
    expect(info!.title ?? '', 'Ô tên dài không có gợi ý (title) hiển thị tên đầy đủ').toContain('XXXXXXXXXX')
    // Dropdown trong dialog nằm gọn trong khung nhìn
    await openAddDialog(page)
    await page.getByTestId('cmb_baseAssetTypeId').click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    const pop = page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }).last()
    await expect(pop).toBeVisible()
    const box = await pop.boundingBox()
    const vp = page.viewportSize()!
    expect(box!.y + Math.min(box!.height, 200)).toBeLessThanOrEqual(vp.height)
    expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width)
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    for (const s of suppliers) await deleteSupplier(page, s).catch(() => undefined)
    await ctx.close()
  })
})
