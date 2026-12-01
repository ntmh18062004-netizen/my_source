import { test, expect, type Page } from '@playwright/test'
import {
  AUTH_STATE, deleteAllByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickCombo, rowAction, runCode, shownText, submitCreate, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Tài sản đi thuê (nc-tai-san-di-thue-2026-10-20). Route /#/tai-san/tai-san/tai-san-di-thue. Case: TSDT-01..08.
 * Dữ liệu E2E-<runId>-TSDT*, tạo qua form Thêm mới (tick "Là tài sản đi thuê"), dọn qua UI ở afterAll (tài sản đã trả/mất
 * có thể không xóa được → để lại, mã có tiền tố E2E-).
 */
const ROUTE = '/#/tai-san/tai-san/tai-san-di-thue'
const LEASED = runCode('TSDT-THUE')
const LEASED_LOST = runCode('TSDT-MAT')
const LEASED_RETURN = runCode('TSDT-TRA')
const LEASED_USE = runCode('TSDT-DUNG')
const NORMAL = runCode('TSDT-THUONG')

async function createLeasedAsset(page: Page, name: string, leaseType: 'operating' | 'financial' = 'operating'): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
  await fillRequired(page, name)
  await page.getByTestId('chk_isLeased').check()
  if (leaseType === 'financial') await page.getByTestId('r_leaseType_financial').check()
  // Từ 03/11/2026 (MISA, A6) "Thời hạn đi thuê" bắt buộc khi tick đi thuê
  await page.getByTestId('inp_leaseTerm').fill('12')
  await page.getByTestId('ta_lyDoDiThue').fill('Thiếu thiết bị E2E')
  await submitCreate(page)
}

async function gotoThue(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_tai_san_di_thue')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('btn_thiet_lap_nhac_han')).toBeVisible()
}

async function searchRow(page: Page, name: string) {
  await page.getByTestId('i_tim_kiem').fill(name)
  const row = page.getByTestId('row_tai_san').filter({ hasText: name })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  return row
}

test.describe.configure({ mode: 'serial' })

test.describe('Tài sản đi thuê', () => {
  test('TSDT-00: chuẩn bị 3 tài sản đi thuê + 1 tài sản thường', async ({ page }) => {
    await createLeasedAsset(page, LEASED, 'operating')
    await createLeasedAsset(page, LEASED_LOST, 'financial')
    await createLeasedAsset(page, LEASED_RETURN, 'operating')
    await createLeasedAsset(page, LEASED_USE, 'operating')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, NORMAL)
    await submitCreate(page)
  })

  test('TSDT-01: menu "Tài sản đi thuê" nằm ngay dưới "Danh sách tài sản" và mở được trang', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const items = page.locator('[data-qa^="nav_"]')
    const ids = await items.evaluateAll(els => els.map(e => e.getAttribute('data-qa')))
    const i = ids.indexOf('nav_danh-sach-tai-san')
    expect(i).toBeGreaterThanOrEqual(0)
    expect(ids[i + 1]).toBe('nav_tai-san-di-thue')
    await page.getByTestId('nav_tai-san-di-thue').click()
    await expect(page).toHaveURL(/tai-san-di-thue/)
    await expect(page.getByTestId('page_tai_san_di_thue')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Tài sản đi thuê' })).toBeVisible()
  })

  test('TSDT-02: bảng 13 cột đúng thứ tự, chỉ hiện tài sản đi thuê, ô thuê hiển thị đúng', async ({ page }) => {
    await gotoThue(page)
    const heads = await page.locator('[data-qa^="th_"]').evaluateAll(els => els.map(e => e.getAttribute('data-qa')))
    expect(heads).toEqual([
      'th_assetCode', 'th_assetName', 'th_leaseType', 'th_supplierName', 'th_status', 'th_purchaseDate', 'th_leaseTermMonths',
      'th_leaseTermUnit', 'th_leaseExpireDate', 'th_contractNumber', 'th_originalPrice', 'th_leaseReason', 'th_notes',
    ])

    await page.getByTestId('i_tim_kiem').fill('E2E-')
    await expect(page.getByTestId('row_tai_san').filter({ hasText: LEASED })).toHaveCount(1, { timeout: 20_000 })
    // tài sản thường KHÔNG hiện
    await expect(page.getByTestId('row_tai_san').filter({ hasText: NORMAL })).toHaveCount(0)

    const row = await searchRow(page, LEASED)
    await expect(row).toContainText('Thuê hoạt động')
    await expect(row).toContainText('Tháng')
    await expect(row).toContainText('Thiếu thiết bị E2E')
    const fin = await searchRow(page, LEASED_LOST)
    await expect(fin).toContainText('Thuê tài chính')
  })

  test('TSDT-03: hover dòng có 2 icon + menu "..." đủ 6 mục theo ảnh', async ({ page }) => {
    await gotoThue(page)
    const row = await searchRow(page, LEASED)
    await row.hover()
    await expect(row.getByTestId('btn_row_cap_phat')).toBeVisible()
    await expect(row.getByTestId('btn_row_thu_hoi')).toBeVisible()
    await row.getByTestId('btn_row_menu_khac').click()
    for (const qa of ['act_row_danh_dau_hong', 'act_row_sua_chua', 'act_row_bao_duong', 'act_row_dieu_chuyen', 'act_row_danh_dau_mat', 'act_row_tra_lai_thue']) {
      await expect(page.getByTestId(qa)).toBeVisible()
    }
    await page.keyboard.press('Escape')
  })

  test('TSDT-04: checkbox chỉ chọn / chọn tất cả, KHÔNG có thanh thao tác hàng loạt', async ({ page }) => {
    await gotoThue(page)
    await page.getByTestId('i_tim_kiem').fill('E2E-')
    await expect(page.getByTestId('row_tai_san').filter({ hasText: LEASED })).toHaveCount(1, { timeout: 20_000 })
    await page.getByTestId('chk_all').check()
    const rows = page.getByTestId('chk_row')
    const n = await rows.count()
    expect(n).toBeGreaterThan(0)
    for (let i = 0; i < n; i++) await expect(rows.nth(i)).toBeChecked()
    await expect(page.getByTestId('bulk_toolbar')).toHaveCount(0)
    await expect(page.getByTestId('i_tim_kiem')).toBeVisible()
    await page.getByTestId('chk_all').uncheck()
    for (let i = 0; i < n; i++) await expect(rows.nth(i)).not.toBeChecked()
    // bỏ chọn từng dòng
    await rows.first().check()
    await expect(rows.first()).toBeChecked()
    await rows.first().uncheck()
    await expect(rows.first()).not.toBeChecked()
  })

  test('TSDT-05: Thiết lập nhắc hạn đi thuê - validate, lưu, mở lại còn nguyên (không có email)', async ({ page }) => {
    await gotoThue(page)
    await page.getByTestId('btn_thiet_lap_nhac_han').click()
    const dlg = page.getByTestId('dlg_nhac_han_di_thue')
    await expect(dlg).toBeVisible()
    await expect(dlg).toContainText('ngày so với ngày hết hạn thuê')
    await expect(dlg).toContainText('Gửi thông báo qua quả chuông')
    await expect(dlg.getByTestId('chk_nhac_qua_email_di_thue')).toHaveCount(0)

    const days = dlg.getByTestId('inp_so_ngay_nhac_truoc_di_thue')
    await expect(days).toBeVisible()
    await days.fill('15')
    await dlg.getByTestId('chk_nhac_qua_chuong_di_thue').click()
    await dlg.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã lưu thiết lập nhắc hạn đi thuê' })).toBeVisible({ timeout: 15_000 })
    await expect(dlg).toBeHidden()

    await page.getByTestId('btn_thiet_lap_nhac_han').click()
    await expect(dlg.getByTestId('inp_so_ngay_nhac_truoc_di_thue')).toHaveValue('15', { timeout: 10_000 })
    await expect(dlg.getByTestId('chk_nhac_qua_chuong_di_thue')).toBeChecked()

    // trả về mặc định (không để lại thiết lập bật quả chuông cho tác vụ nền)
    await dlg.getByTestId('inp_so_ngay_nhac_truoc_di_thue').fill('0')
    await dlg.getByTestId('chk_nhac_qua_chuong_di_thue').click()
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 15_000 })
  })

  test('TSDT-06: Đánh dấu mất xong → dòng "Đã mất" không còn Sửa chữa / Bảo dưỡng', async ({ page }) => {
    await gotoThue(page)
    let row = await searchRow(page, LEASED_LOST)
    await rowAction(page, row, 'act_row_danh_dau_mat')
    const dlg = page.getByTestId('dlg_danh_dau_mat_tai_san')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await dlg.getByTestId('btn_dong_y_danh_dau_mat').click()
    await expect(dlg).toBeHidden({ timeout: 25_000 })

    await gotoThue(page)
    row = await searchRow(page, LEASED_LOST)
    await expect(row).toContainText('Đã mất', { timeout: 20_000 })
    await row.hover()
    await row.getByTestId('btn_row_menu_khac').click()
    await expect(page.getByTestId('act_row_danh_dau_hong')).toBeVisible()
    await expect(page.getByTestId('act_row_sua_chua')).toHaveCount(0)
    await expect(page.getByTestId('act_row_bao_duong')).toHaveCount(0)
    await expect(page.getByTestId('act_row_tra_lai_thue')).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('TSDT-07: Trả lại tài sản đi thuê - dialog nhỏ, số biên bản tự sinh, validate, lưu, dòng thành "Đã trả"', async ({ page }) => {
    await gotoThue(page)
    const row = await searchRow(page, LEASED_RETURN)
    await rowAction(page, row, 'act_row_tra_lai_thue')
    const dlg = page.getByTestId('dlg_tra_lai_tai_san_di_thue')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByText('Thông tin chung')).toBeVisible()
    await expect(dlg.getByText('Thông tin trả lại tài sản')).toBeVisible()
    // Khối "Thông tin chung" hiển thị giá trị trong ô input chỉ-đọc (chuẩn TsReadonlyField, 21/10/2026) nên đọc giá trị ô thay vì text
    await expect.poll(async () => shownText(page), { timeout: 15_000 }).toContain(LEASED_RETURN)
    // Số biên bản tự sinh dạng TLT-xxxxx
    await expect(dlg.getByTestId('inp_so_bien_ban')).toHaveValue(/^TLT-\d{5}$/, { timeout: 15_000 })
    // Ngày trả mặc định hôm nay
    await expect(dlg.getByTestId('dt_ngay_tra_tai_san')).not.toHaveValue('')
    await dlg.getByTestId('inp_gia_tri_den_bu').fill('250000')
    await dlg.getByTestId('ta_ghi_chu_tra_lai').fill('Trả E2E')
    await dlg.getByTestId('btn_luu_tra_lai_di_thue').click()
    // Người thực hiện bắt buộc: tài khoản E2E chưa gắn nhân viên → ô trống → Lưu bị chặn bằng lỗi inline, chọn rồi Lưu lại
    const performerError = dlg.getByText('Người thực hiện là bắt buộc')
    if (await performerError.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await expect(dlg).toBeVisible()
      await pickCombo(page, 'cmb_nguoi_thuc_hien')
      await expect(performerError).toBeHidden()
      await dlg.getByTestId('btn_luu_tra_lai_di_thue').click()
    }
    await expect(toast(page).filter({ hasText: 'Đã trả lại tài sản đi thuê' })).toBeVisible({ timeout: 25_000 })
    await expect(dlg).toBeHidden()

    const after = await searchRow(page, LEASED_RETURN)
    await expect(after).toContainText('Đã trả tài sản đi thuê', { timeout: 20_000 })
    // đã trả: không còn icon/menu thao tác
    await after.hover()
    await expect(after.getByTestId('btn_row_cap_phat')).toHaveCount(0)
    await expect(after.getByTestId('btn_row_menu_khac')).toHaveCount(0)
  })

  test('TSDT-08: dòng bấm Mã mở chi tiết; Làm mới / Bộ lọc / Thiết lập bảng hoạt động', async ({ page }) => {
    await gotoThue(page)
    const row = await searchRow(page, LEASED)
    await row.getByTestId('lnk_asset_code').click()
    // Chi tiết mở ở chế độ XEM (không có ô nhập): thấy mục "Thông tin đi thuê" của tài sản đi thuê + tên tài sản ở tiêu đề
    await expect(page.getByTestId('nav_thong-tin-di-thue')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(LEASED).first()).toBeVisible()
    await page.getByTestId('btn_dong').click()
    await expect(page.getByTestId('nav_thong-tin-di-thue')).toBeHidden()
    await gotoThue(page)
    await page.getByTestId('btn_lam_moi').click()
    await page.getByTestId('btn_thiet_lap_bang').click()
    await expect(page.getByText('Thiết lập bảng').last()).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('TSDT-09: mỗi icon / mục menu mở đúng dialog dùng lại của nghiệp vụ tương ứng', async ({ page }) => {
    const dialog = page.getByRole('dialog')
    // Dialog nghiệp vụ không đều (Esc không đóng mọi loại) → tải lại trang giữa các lần kiểm
    const fresh = async () => {
      await page.reload()
      await expect(page.getByTestId('page_tai_san_di_thue')).toBeVisible({ timeout: 20_000 })
      return searchRow(page, LEASED)
    }
    await gotoThue(page)
    let row = await searchRow(page, LEASED)
    // Icon Cấp phát mở dialog Cấp phát (Thu hồi cần có người dùng nên không kiểm ở đây)
    await row.hover()
    await row.getByTestId('btn_row_cap_phat').click()
    await expect(dialog.first()).toBeVisible({ timeout: 20_000 })
    await expect(dialog.first()).toContainText(/cấp phát/i)

    for (const [qa, text] of [
      ['act_row_danh_dau_hong', /đánh dấu hỏng/i],
      ['act_row_sua_chua', /sửa chữa/i],
      ['act_row_bao_duong', /bảo dưỡng/i],
      ['act_row_dieu_chuyen', /điều chuyển/i],
      ['act_row_danh_dau_mat', /mất/i],
    ] as const) {
      row = await fresh()
      await rowAction(page, row, qa)
      await expect(dialog.first()).toBeVisible({ timeout: 20_000 })
      await expect(dialog.first()).toContainText(text)
    }
  })

  test('TSDT-11: mỗi dialog hiện đúng bộ trường thông tin của nghiệp vụ; Người cấp phát tự điền theo tài khoản', async ({ page }) => {
    // Giả lập tài khoản có gắn nhân viên (tài khoản E2E thật chưa gắn) để kiểm "Người cấp phát" mặc định
    await page.route('**/api/base/v1/employees/me', route =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { id: '000000000000000000000abc', code: 'NV000001', fullName: 'Nguyen Van Linh E2E', departmentName: 'IT' } }),
      })
    )
    const dialog = page.getByRole('dialog').first()
    const fresh = async () => {
      await page.reload()
      await expect(page.getByTestId('page_tai_san_di_thue')).toBeVisible({ timeout: 20_000 })
      return searchRow(page, LEASED)
    }
    const mustHave = async (labels: string[]) => {
      for (const l of labels) await expect(dialog.getByText(l).first(), l).toBeVisible()
    }

    await gotoThue(page)
    let row = await searchRow(page, LEASED)
    await row.hover()
    await row.getByTestId('btn_row_cap_phat').click()
    await expect(dialog).toBeVisible({ timeout: 20_000 })
    await mustHave(['Mã tài sản', 'Hạn bảo hành', 'Giá trị tài sản', 'Giá trị còn lại', 'Vị trí hiện tại', 'Tình trạng', 'Người cấp phát', 'Ngày cấp phát', 'Cấp phát cho'])
    // Người cấp phát đã tự điền nhân viên của tài khoản
    await expect(dialog.getByTestId('cmb_nguoi_cap_phat')).toContainText('Nguyen Van Linh E2E', { timeout: 10_000 })

    const cases: Array<[string, string[]]> = [
      ['act_row_danh_dau_hong', ['Mã tài sản', 'Tên tài sản', 'Loại tài sản', 'Quy cách tài sản', 'Ngày mua', 'Hạn bảo hành', 'Giá trị tài sản', 'Giá trị còn lại', 'Vị trí hiện tại', 'Tình trạng', 'Ngày đưa vào SD', 'Người sử dụng']],
      ['act_row_sua_chua', ['Giá trị tài sản', 'Giá trị còn lại', 'Vị trí hiện tại', 'Tình trạng', 'Ngày cấp phát', 'Người sử dụng', 'Ngày đánh dấu hỏng', 'Mô tả tình trạng hỏng']],
      ['act_row_bao_duong', ['Mã tài sản', 'Vị trí tài sản', 'Tình trạng', 'Người sử dụng', 'Công suất lũy kế']],
      ['act_row_danh_dau_mat', ['Số lượng', 'Giá trị tài sản', 'Giá trị còn lại', 'Vị trí hiện tại', 'Tình trạng', 'Ngày đưa vào SD', 'Người sử dụng']],
    ]
    for (const [qa, labels] of cases) {
      row = await fresh()
      await rowAction(page, row, qa)
      await expect(dialog).toBeVisible({ timeout: 20_000 })
      await mustHave(labels)
    }
  })

  test('TSDT-10: Bộ lọc theo cột (Mã/Tên tài sản) thu hẹp danh sách', async ({ page }) => {
    await gotoThue(page)
    await page.getByTestId('i_tim_kiem').fill('E2E-')
    await expect(page.getByTestId('row_tai_san').filter({ hasText: LEASED })).toHaveCount(1, { timeout: 20_000 })
    const before = await page.getByTestId('row_tai_san').count()
    expect(before).toBeGreaterThan(1)

    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_loc_assetName').check()
    await page.getByTestId('inp_gia_tri_assetName').fill(LEASED)
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(page.getByTestId('row_tai_san')).toHaveCount(1, { timeout: 20_000 })
    await expect(page.getByTestId('row_tai_san').first()).toContainText(LEASED)

    // bỏ lọc → trở lại đủ dòng
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    await expect(page.getByTestId('row_tai_san')).toHaveCount(before, { timeout: 20_000 })
  })

  test('TSDT-12: Cấp phát cho nhân viên rồi mở Thu hồi - Thu hồi có thêm Ngày cấp phát + Người sử dụng, Cấp phát thì không', async ({ page }) => {
    await gotoThue(page)
    let row = await searchRow(page, LEASED_USE)
    await row.hover()
    await row.getByTestId('btn_row_cap_phat').click()
    const alloc = page.getByTestId('dlg_cap_phat_tai_san')
    await expect(alloc).toBeVisible({ timeout: 20_000 })
    await expect(alloc.getByText(/^Ngày cấp phát/)).toHaveCount(1) // chỉ nhãn ô nhập (có dấu *), KHÔNG có dòng thông tin
    await expect(alloc.getByText('Người sử dụng')).toHaveCount(0)
    await pickCombo(page, 'cmb_nguoi_cap_phat')
    await pickCombo(page, 'cmb_nhan_vien')
    await alloc.getByTestId('btn_luu').click()
    await expect(alloc).toBeHidden({ timeout: 25_000 })

    await gotoThue(page)
    row = await searchRow(page, LEASED_USE)
    await expect(row).toContainText('Đang sử dụng', { timeout: 20_000 })
    await row.hover()
    await row.getByTestId('btn_row_thu_hoi').click()
    const recover = page.getByTestId('dlg_thu_hoi_tai_san')
    await expect(recover).toBeVisible({ timeout: 20_000 })
    await expect(recover.getByText('Ngày cấp phát')).toBeVisible()
    await expect(recover.getByText('Người sử dụng')).toBeVisible()
    // Người sử dụng có giá trị (không phải ô trống): ô chỉ-đọc kế nhãn
    const holder = recover.locator('xpath=//span[normalize-space()="Người sử dụng"]/following::input[1]')
    await expect(holder).not.toHaveValue('')
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(300_000) // dọn 5 tài sản qua UI lâu hơn mặc định 90s
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    for (const name of [NORMAL, LEASED, LEASED_LOST, LEASED_RETURN, LEASED_USE]) {
      await deleteAllByName(page, name).catch(() => undefined)
    }
    await ctx.close()
  })
})
