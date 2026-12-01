import { test, expect, type Page } from '@playwright/test'
import {
  createAsset, deleteAllByName, gotoDanhSachTaiSan, pickCombo, rowAction, runCode, searchAsset, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Tài sản cho mượn (nc-tai-san-cho-muon-2026-10-20). Route /#/tai-san/tai-san/tai-san-cho-muon. Case: LM-00..09.
 * Dữ liệu E2E-<runId>-LM*, tạo qua form Thêm mới; mỗi biên bản được thu hồi / hoàn tác trước khi xóa tài sản để dọn sạch.
 * Cần ít nhất 1 khách hàng hoạt động (Bên mượn) và 1 phòng ban (Phòng ban mượn) trong môi trường.
 */
const ROUTE = '/#/tai-san/tai-san/tai-san-cho-muon'
const CODE_A = runCode('LM-NGOAI')
const CODE_B = runCode('LM-NOIBO')
const QTY_C = runCode('LM-SL')

const BASEINDEX = process.env.E2E_BASEINDEX_API ?? 'https://baseindex.vtax.id.vn'
const CUSTOMER = runCode('LM-KH')
let customerId = ''
const token = (page: Page) => page.evaluate(() => localStorage.getItem('vtn_access_token') ?? '')

const MSG_QTY = 'Không thể cho mượn nội bộ tài sản quản lý theo số lượng.'

async function gotoPage(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_tai_san_cho_muon')).toBeVisible({ timeout: 20_000 })
}

async function openLoanDialog(page: Page, name: string, action: 'act_row_cho_muon' | 'act_row_cho_muon_noi_bo'): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, name)
  await rowAction(page, row, action)
}

/** Gõ tìm kiếm và chờ phản hồi của đúng từ khóa (debounce 800ms) để không thao tác lên dòng cũ của lần tìm trước */
async function searchOnPage(page: Page, text: string): Promise<void> {
  const resp = page
    .waitForResponse(r => r.url().includes('/asset-loans') && r.url().includes(`keyword=${encodeURIComponent(text)}`), { timeout: 15_000 })
    .catch(() => undefined)
  await page.getByTestId('i_tim_kiem').fill(text)
  await resp
  await page.waitForTimeout(300)
}

test.describe.configure({ mode: 'serial' })

test.describe('Tài sản cho mượn', () => {
  test('LM-00: chuẩn bị 2 tài sản theo mã + 1 tài sản theo số lượng (5 cái)', async ({ page }) => {
    await createAsset(page, CODE_A)
    await createAsset(page, CODE_B)
    await createAsset(page, QTY_C, { method: 'quantity', quantity: 5 })
    // Môi trường có thể chưa có khách hàng nào: tạo 1 khách hàng E2E làm Bên mượn (xóa ở afterAll)
    const res = await page.request.post(`${BASEINDEX}/api/base/v1/customers`, {
      headers: { Authorization: `Bearer ${await token(page)}` }, data: { code: CUSTOMER, name: CUSTOMER, status: 1 },
    })
    const body = await res.json()
    expect(body.success, JSON.stringify(body)).toBe(true)
    customerId = body.data.id
  })

  test('LM-01: Cho mượn nội bộ tài sản theo số lượng bị chặn bằng đúng thông báo, dialog không mở', async ({ page }) => {
    await openLoanDialog(page, QTY_C, 'act_row_cho_muon_noi_bo')
    await expect(toast(page).filter({ hasText: MSG_QTY })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('dlg_cho_muon_noi_bo')).toBeHidden()
  })

  test('LM-02: Cho mượn (bên ngoài) tài sản theo mã: số biên bản BBCM tự điền, lưu thành công', async ({ page }) => {
    await openLoanDialog(page, CODE_A, 'act_row_cho_muon')
    const dlg = page.getByTestId('dlg_cho_muon_tai_san')
    await expect(dlg).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBCM\d{5}$/, { timeout: 15_000 })
    // Tài sản theo mã: Số lượng là chữ 1, không có ô nhập
    await expect(page.getByTestId('inp_so_luong_muon')).toHaveCount(0)
    await pickCombo(page, 'cmb_ben_muon', CUSTOMER)
    await page.getByTestId('inp_thoi_han').fill('3')
    await page.getByTestId('inp_vi_tri_ben_muon').fill('Phòng khách E2E')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cho mượn 1 tài sản' })).toBeVisible({ timeout: 25_000 })
    await expect(dlg).toBeHidden()
  })

  test('LM-03: Cho mượn tài sản theo số lượng: Số lượng vượt số có bị chặn, nhập hợp lệ thì lưu', async ({ page }) => {
    await openLoanDialog(page, QTY_C, 'act_row_cho_muon')
    await expect(page.getByTestId('dlg_cho_muon_tai_san')).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBCM\d{5}$/, { timeout: 15_000 })
    await pickCombo(page, 'cmb_ben_muon', CUSTOMER)
    await page.getByTestId('inp_thoi_han').fill('2')
    const qty = page.getByTestId('inp_so_luong_muon')
    await qty.fill('99')
    await expect(page.getByTestId('err_so_luong_muon')).toContainText('không được vượt quá số lượng hiện có (5)')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: /kiểm tra lại/i })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('dlg_cho_muon_tai_san')).toBeVisible()
    await qty.fill('2')
    await expect(page.getByTestId('err_so_luong_muon')).toHaveCount(0)
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cho mượn 1 tài sản' })).toBeVisible({ timeout: 25_000 })
  })

  test('LM-04: Cho mượn nội bộ tài sản theo mã: số biên bản BBCN, vị trí cho mượn điền sẵn, lưu thành công', async ({ page }) => {
    await openLoanDialog(page, CODE_B, 'act_row_cho_muon_noi_bo')
    await expect(page.getByTestId('dlg_cho_muon_noi_bo')).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBCN\d{5}$/, { timeout: 15_000 })
    // Nội bộ không có Đính kèm, không có Số lượng
    await expect(page.getByTestId('inp_so_luong_muon')).toHaveCount(0)
    await pickCombo(page, 'cmb_phong_ban_muon')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cho mượn 1 tài sản' })).toBeVisible({ timeout: 25_000 })
  })

  test('LM-05: màn Tài sản cho mượn: 3 tab có dữ liệu đúng, tab Biên bản chỉ biên bản bên ngoài', async ({ page }) => {
    await gotoPage(page)
    await page.getByTestId('tab_bien_ban').click()
    await searchOnPage(page, CODE_A)
    await expect(page.getByTestId('row_bien_ban_cho_muon')).toHaveCount(1, { timeout: 20_000 })
    await expect(page.getByTestId('row_bien_ban_cho_muon').first()).toContainText(/BBCM\d{5}/)
    await expect(page.getByTestId('row_bien_ban_cho_muon').first()).toContainText('Đang cho mượn')

    await page.getByTestId('tab_tai_san').click()
    await searchOnPage(page, QTY_C)
    const qtyRow = page.getByTestId('row_tai_san_dang_cho_muon').filter({ hasText: QTY_C })
    await expect(qtyRow).toHaveCount(1, { timeout: 20_000 })
    await expect(qtyRow).toContainText('2') // số lượng mượn

    await page.getByTestId('tab_noi_bo').click()
    await searchOnPage(page, CODE_B)
    const internalRow = page.getByTestId('row_tai_san_cho_muon_noi_bo').filter({ hasText: CODE_B })
    await expect(internalRow).toHaveCount(1, { timeout: 20_000 })
    await expect(internalRow).toContainText(/BBCN\d{5}/)
    // Tài sản nội bộ không xuất hiện ở tab Biên bản mượn
    await page.getByTestId('tab_bien_ban').click()
    await searchOnPage(page, CODE_B)
    await expect(page.getByTestId('row_bien_ban_cho_muon')).toHaveCount(0, { timeout: 15_000 })
  })

  test('LM-06: hover dòng: tab Biên bản có Thu hồi/Sửa/Xóa, tab Nội bộ chỉ Thu hồi tài sản, tab Tài sản có Thu hồi/Sửa chữa/Bảo dưỡng (21/10/2026)', async ({ page }) => {
    await gotoPage(page)
    await page.getByTestId('tab_bien_ban').click()
    await searchOnPage(page, CODE_A)
    const row = page.getByTestId('row_bien_ban_cho_muon').first()
    await expect(row).toBeVisible({ timeout: 20_000 })
    await row.hover()
    await expect(row.getByTestId('btn_row_thu_hoi')).toBeVisible()
    await expect(row.getByTestId('btn_row_sua')).toBeVisible()
    await expect(row.getByTestId('btn_row_xoa')).toBeVisible()

    await page.getByTestId('tab_noi_bo').click()
    await searchOnPage(page, CODE_B)
    const irow = page.getByTestId('row_tai_san_cho_muon_noi_bo').first()
    await expect(irow).toBeVisible({ timeout: 20_000 })
    await irow.hover()
    await expect(irow.getByTestId('btn_row_thu_hoi_tai_san')).toBeVisible()
    await expect(irow.locator('[data-qa^="btn_row_"]')).toHaveCount(1)

    await page.getByTestId('tab_tai_san').click()
    await searchOnPage(page, QTY_C)
    const arow = page.getByTestId('row_tai_san_dang_cho_muon').first()
    await expect(arow).toBeVisible({ timeout: 20_000 })
    await arow.hover()
    // nc 2026-10-21: tab Tài sản đang cho mượn có 3 icon (trước đây chưa có)
    await expect(arow.getByTestId('btn_row_thu_hoi_tai_san')).toBeVisible()
    await expect(arow.getByTestId('btn_row_sua_chua')).toBeVisible()
    await expect(arow.getByTestId('btn_row_bao_duong')).toBeVisible()
    await expect(arow.locator('[data-qa^="btn_row_"]')).toHaveCount(3)
  })

  test('LM-07: icon Sửa chỉ cho sửa Lý do + Ghi chú (bên mượn, thời hạn, ngày chỉ đọc)', async ({ page }) => {
    await gotoPage(page)
    await page.getByTestId('tab_bien_ban').click()
    await searchOnPage(page, CODE_A)
    const row = page.getByTestId('row_bien_ban_cho_muon').first()
    await expect(row).toBeVisible({ timeout: 20_000 })
    await row.hover()
    await row.getByTestId('btn_row_sua').click()
    const dlg = page.getByTestId('dlg_cho_muon_tai_san')
    await expect(dlg).toBeVisible()
    await expect(page.getByTestId('txt_ghi_chu')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('cmb_ben_muon')).toHaveCount(0)
    await expect(page.getByTestId('inp_thoi_han')).toHaveCount(0)
    await expect(page.getByTestId('dt_ngay_cho_muon')).toHaveCount(0)
    await page.getByTestId('txt_ghi_chu').fill('Ghi chú sửa E2E')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cập nhật biên bản cho mượn' })).toBeVisible({ timeout: 20_000 })
  })

  test('LM-08: Quá trình sử dụng: mở dòng Cho mượn từ form tài sản ra dialog nghiệp vụ, sửa được khối Thông tin bên mượn', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, CODE_A)
    await row.locator('td').nth(2).click() // click dòng = mở chế độ Xem
    await page.getByTestId('dialog_nav').getByTestId('nav_qua-trinh-su-dung').click()
    const table = page.getByTestId('tbl_qua_trinh_su_dung')
    await expect(table).toBeVisible()
    const loanRow = table.locator('tbody tr').filter({ hasText: /Cho mượn/ }).first()
    await expect(loanRow).toBeVisible({ timeout: 20_000 })
    await loanRow.hover()
    await loanRow.getByTestId('btn_sua_qua_trinh_su_dung').click()
    const dlg = page.getByTestId('dlg_cho_muon_tai_san')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    // Sửa từ Quá trình sử dụng: khối Thông tin bên mượn nhập được (khác icon Sửa ở màn Tài sản cho mượn)
    await expect(page.getByTestId('inp_thoi_han')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('cmb_ben_muon')).toBeVisible()
    await page.getByTestId('inp_thoi_han').fill('4')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cập nhật biên bản cho mượn' })).toBeVisible({ timeout: 20_000 })
  })

  test('LM-09: Thu hồi: bên ngoài (từ tab Biên bản, 2 biên bản) và nội bộ (từ tab Cho mượn nội bộ) về Chưa sử dụng', async ({ page }) => {
    await gotoPage(page)
    // Bên ngoài: thu hồi cả 2 biên bản (CODE_A, QTY_C)
    for (const name of [CODE_A, QTY_C]) {
      await page.getByTestId('tab_bien_ban').click()
      await searchOnPage(page, name)
      const row = page.getByTestId('row_bien_ban_cho_muon').first()
      await expect(row).toBeVisible({ timeout: 20_000 })
      await row.hover()
      await row.getByTestId('btn_row_thu_hoi').click()
      const dlg = page.getByTestId('dlg_thu_hoi_tai_san_cho_muon')
      await expect(dlg).toBeVisible()
      await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBTH\d{5}$/, { timeout: 15_000 })
      await page.getByTestId('btn_thu_hoi').click()
      await expect(toast(page).filter({ hasText: /Đã thu hồi 1 tài sản/ })).toBeVisible({ timeout: 25_000 })
      await expect(dlg).toBeHidden()
    }
    // Biên bản đã thu hồi hết: không còn Thu hồi / Xóa, chỉ còn Sửa
    await page.getByTestId('tab_bien_ban').click()
    await searchOnPage(page, CODE_A)
    const done = page.getByTestId('row_bien_ban_cho_muon').first()
    await expect(done).toContainText('Đã thu hồi', { timeout: 20_000 })
    await done.hover()
    await expect(done.getByTestId('btn_row_thu_hoi')).toHaveCount(0)
    await expect(done.getByTestId('btn_row_sua')).toBeVisible()

    // Nội bộ
    await page.getByTestId('tab_noi_bo').click()
    await searchOnPage(page, CODE_B)
    const irow = page.getByTestId('row_tai_san_cho_muon_noi_bo').first()
    await expect(irow).toBeVisible({ timeout: 20_000 })
    await irow.hover()
    await irow.getByTestId('btn_row_thu_hoi_tai_san').click()
    const idlg = page.getByTestId('dlg_thu_hoi_tai_san_cho_muon')
    await expect(idlg).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBTN\d{5}$/, { timeout: 15_000 })
    // Nội bộ không có Đính kèm và "Thu hồi và in"
    await expect(page.getByTestId('btn_thu_hoi_va_in')).toHaveCount(0)
    await page.getByTestId('btn_thu_hoi').click()
    await expect(toast(page).filter({ hasText: /Đã thu hồi 1 tài sản/ })).toBeVisible({ timeout: 25_000 })
    await expect(page.getByTestId('row_tai_san_cho_muon_noi_bo').filter({ hasText: CODE_B })).toHaveCount(0, { timeout: 20_000 })
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: process.env.E2E_AUTH_FILE ?? 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    for (const name of [CODE_A, CODE_B, QTY_C]) await deleteAllByName(page, name).catch(() => undefined)
    if (customerId) {
      await page.request.delete(`${BASEINDEX}/api/base/v1/customers/${customerId}`, {
        headers: { Authorization: `Bearer ${await token(page)}` },
      }).catch(() => undefined)
    }
    await ctx.close()
  })
})
