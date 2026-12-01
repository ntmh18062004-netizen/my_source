import { test, expect, type Page } from '@playwright/test'
import {
  AUTH_STATE, createAssetType, deleteAllByName, deleteAssetType, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickAssetType, pickAssetTypeByKeyword,
  pickCombo, rowAction, runCode, searchAsset, submitCreate, toast,
} from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản > form Thêm/Sửa (nc-tai-san-navbar-theo-ma-thue-so-luong-2026-10-19, ADR-TS017).
 * Route /#/tai-san/tai-san/danh-sach-tai-san. Case: NAVF-01..07.
 * Dữ liệu E2E-<runId>-NAVF*, dọn qua UI ở afterAll. Phần Lắp linh kiện lúc Thêm mới (cần linh kiện tồn kho cùng đơn vị) do test tích hợp BE phủ.
 */
const MA = runCode('NAVF-MA')
const DAPS = runCode('NAVF-DAPS')
/** Loại theo Số lượng riêng của lần chạy (danh sách loại dùng chung có hàng trăm dòng, không chắc có loại theo Số lượng ở 40 dòng đầu) */
const TYPE_SL = runCode('NAVF-TSL')

const navKeys = ['thong-tin-chung', 'thong-tin-di-thue', 'linh-kien', 'bao-hanh', 'quy-dinh-bao-duong', 'thong-tin-phan-bo', 'da-cap-phat', 'nha-cung-cap-bo-sung', 'tep-dinh-kem', 'thong-tin-khac']

async function visibleNav(page: Page): Promise<string[]> {
  const out: string[] = []
  for (const k of navKeys) if ((await page.getByTestId(`nav_${k}`).count()) > 0) out.push(k)
  return out
}

async function chooseSelect(page: Page, trigger: string, option: string): Promise<void> {
  await page.getByTestId(trigger).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

test.describe.configure({ mode: 'serial' })

test.describe('Form tài sản: navbar theo loại + Quy định bảo dưỡng + khóa khi Sửa', () => {
  test('NAVF-00: chuẩn bị loại tài sản theo Số lượng', async ({ page }) => {
    await createAssetType(page, TYPE_SL, 'quantity')
  })

  test('NAVF-01: navbar theo Mã / thuê hoạt động / thuê tài chính / theo Số lượng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'code')

    // ảnh #1: theo Mã, không thuê
    expect(await visibleNav(page)).toEqual(['thong-tin-chung', 'linh-kien', 'bao-hanh', 'quy-dinh-bao-duong', 'thong-tin-phan-bo', 'da-cap-phat', 'nha-cung-cap-bo-sung', 'tep-dinh-kem', 'thong-tin-khac'])

    // ảnh #2: tick đi thuê (mặc định thuê hoạt động) → có Thông tin đi thuê, mất phân bổ
    await page.getByTestId('chk_isLeased').check()
    await expect(page.getByTestId('nav_thong-tin-di-thue')).toBeVisible()
    expect(await visibleNav(page)).toEqual(['thong-tin-chung', 'thong-tin-di-thue', 'linh-kien', 'bao-hanh', 'quy-dinh-bao-duong', 'da-cap-phat', 'nha-cung-cap-bo-sung', 'tep-dinh-kem', 'thong-tin-khac'])

    // ảnh #3: thuê tài chính → thêm Thông tin khấu hao
    await page.getByTestId('r_leaseType_financial').check()
    await expect(page.getByTestId('nav_thong-tin-phan-bo')).toHaveText('Thông tin khấu hao')
    expect(await visibleNav(page)).toEqual(['thong-tin-chung', 'thong-tin-di-thue', 'linh-kien', 'bao-hanh', 'quy-dinh-bao-duong', 'thong-tin-phan-bo', 'da-cap-phat', 'nha-cung-cap-bo-sung', 'tep-dinh-kem', 'thong-tin-khac'])

    // ảnh #4: theo Số lượng → 5 mục
    await pickAssetTypeByKeyword(page, TYPE_SL)
    expect(await visibleNav(page)).toEqual(['thong-tin-chung', 'bao-hanh', 'da-cap-phat', 'tep-dinh-kem', 'thong-tin-khac'])
    await page.getByTestId('btn_huy').click()
  })

  test('NAVF-02: Quy định bảo dưỡng - validate nội dung, field theo Xác định x Tần suất, lưu rồi mở lại còn nguyên', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, MA)
    // Thanh "Thêm dòng" / "Xóa hết dòng" như mục Linh kiện: Thêm dòng mở dialog, Xóa hết dòng xóa toàn bộ
    const section = page.locator('#sec-quy-dinh-bao-duong')
    await expect(section.getByTestId('btn_xoa_het_dong')).toHaveCount(0)
    await section.getByTestId('btn_them_dong').click()
    const dlg = page.getByTestId('dlg_tai_san_quy_dinh_bao_duong')
    await expect(dlg).toBeVisible()

    // bỏ trống nội dung → lỗi đúng câu, dialog giữ mở
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg.getByText('Nội dung bảo dưỡng không được để trống.')).toBeVisible()

    // Theo thời gian + Một lần: chỉ Thời điểm
    await expect(dlg.getByTestId('sel_qd_thoi_diem')).toBeVisible()
    await expect(dlg.getByTestId('cmb_qd_don_vi_do_cong_suat')).toHaveCount(0)
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toHaveCount(0)
    // Định kỳ → thêm Lặp lại theo
    await dlg.getByTestId('radio_qd_tan_suat_PERIODIC').click()
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toBeVisible()
    // Theo công suất + Định kỳ: Đơn vị, Công suất bắt đầu, Bảo dưỡng lại sau; không Thời điểm
    await chooseSelect(page, 'sel_qd_xac_dinh', 'Theo công suất')
    await expect(dlg.getByTestId('cmb_qd_don_vi_do_cong_suat')).toBeVisible()
    await expect(dlg.getByTestId('inp_qd_cong_suat_bat_dau')).toBeVisible()
    await expect(dlg.getByTestId('inp_qd_bao_duong_lai_sau')).toBeVisible()
    await expect(dlg.getByTestId('sel_qd_thoi_diem')).toHaveCount(0)
    // Một lần + công suất: không còn "Bảo dưỡng lại sau"
    await dlg.getByTestId('radio_qd_tan_suat_ONCE').click()
    await expect(dlg.getByTestId('inp_qd_bao_duong_lai_sau')).toHaveCount(0)
    // Linh hoạt + Định kỳ: đủ cả hai nhóm
    await dlg.getByTestId('radio_qd_tan_suat_PERIODIC').click()
    await chooseSelect(page, 'sel_qd_xac_dinh', 'Linh hoạt theo thời gian và công suất')
    await expect(dlg.getByTestId('sel_qd_thoi_diem')).toBeVisible()
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toBeVisible()
    await expect(dlg.getByTestId('inp_qd_bao_duong_lai_sau')).toBeVisible()

    await dlg.getByTestId('ta_qd_noi_dung').fill('Vệ sinh định kỳ E2E')
    await dlg.getByTestId('inp_qd_so_ngay').fill('10')
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden()
    const table = page.getByTestId('tbl_quy_dinh_bao_duong')
    await expect(table).toContainText('Vệ sinh định kỳ E2E')
    await expect(table).toContainText('Sau ngày bắt đầu sử dụng 10 ngày')
    await expect(table).toContainText('Tháng')
    // Xóa hết dòng → bảng trống; rồi thêm lại để phần mở-lại-sau-khi-lưu bên dưới vẫn kiểm được
    await section.getByTestId('btn_xoa_het_dong').click()
    await expect(table).not.toContainText('Vệ sinh định kỳ E2E')
    await section.getByTestId('btn_them_dong').click()
    await expect(dlg).toBeVisible()
    await dlg.getByTestId('ta_qd_noi_dung').fill('Vệ sinh định kỳ E2E')
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden()
    await expect(table).toContainText('Vệ sinh định kỳ E2E')

    await submitCreate(page)
    // Mở lại ở chế độ Sửa: quy định đã lưu thật ở BE
    const row = await searchAsset(page, MA)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('btn_luu')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('tbl_quy_dinh_bao_duong')).toContainText('Vệ sinh định kỳ E2E', { timeout: 15_000 })
  })

  test('NAVF-03: Sửa tài sản CHƯA phát sinh nghiệp vụ: mở gần hết, khóa Số lượng; sửa Tên + Giá trị lưu được', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const row = await searchAsset(page, MA)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('btn_luu')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('inp_quantity')).toBeDisabled()
    await expect(page.getByTestId('chk_isLeased')).toBeEnabled()
    await expect(page.getByTestId('cmb_managingDepartmentId')).toBeVisible()
    await expect(page.getByTestId('cmb_baseAssetTypeId')).toBeVisible()
    await page.getByTestId('inp_originalPrice').fill('2500000')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: /Cập nhật tài sản thành công/ })).toBeVisible({ timeout: 25_000 })
  })

  test('NAVF-04: Sửa tài sản ĐÃ phát sinh nghiệp vụ: khóa Là tài sản đi thuê + các ô gốc, vẫn sửa Tên/Giá trị/Nhà cung cấp', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, DAPS)
    await page.getByTestId('chk_daCapPhatNgay').check()
    // Số biên bản do BE gợi ý, điền bất đồng bộ: chờ có giá trị rồi mới lưu (bắt buộc khi tick Đã cấp phát)
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/^CP-\d+$/, { timeout: 15_000 })
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
    await page.getByTestId('btn_tao_tai_san').click()
    await expect(toast(page).filter({ hasText: /Đã tạo phiếu cấp phát/ })).toBeVisible({ timeout: 25_000 })

    const row = await searchAsset(page, DAPS)
    await rowAction(page, row, 'act_row_sua')
    await expect(page.getByTestId('btn_luu')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('chk_isLeased')).toBeDisabled()
    await expect(page.getByTestId('cmb_managingDepartmentId')).toHaveCount(0) // ô khóa hiển thị dạng chỉ-đọc
    await expect(page.getByTestId('cmb_baseAssetTypeId')).toHaveCount(0)
    await expect(page.getByTestId('inp_assetName')).toBeEnabled()
    await expect(page.getByTestId('inp_originalPrice')).toBeEnabled()
    await expect(page.getByTestId('cmb_supplierId')).toBeVisible()
    await page.getByTestId('inp_assetName').fill(`${DAPS}-SUA`)
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: /Cập nhật tài sản thành công/ })).toBeVisible({ timeout: 25_000 })
  })

  test('NAVF-05: validate Thời gian còn lại <= thời gian khấu hao', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'code')
    await page.getByTestId('r_taiSanCoDinh').check()
    await page.getByTestId('inp_usefulLifeMonths').fill('12')
    const remaining = page.getByTestId('inp_remainingAllocationPeriod')
    await remaining.fill('13')
    await remaining.blur()
    await expect(page.getByTestId('err_remainingAllocationPeriod')).toHaveText('Thời gian còn lại không được vượt quá thời gian khấu hao. Vui lòng xem lại')
    await remaining.fill('12')
    await remaining.blur()
    await expect(page.getByTestId('err_remainingAllocationPeriod')).toHaveCount(0)
    // đổi thời gian khấu hao nhỏ hơn → lỗi hiện lại ngay
    await page.getByTestId('inp_usefulLifeMonths').fill('6')
    await expect(page.getByTestId('err_remainingAllocationPeriod')).toBeVisible()
    await page.getByTestId('btn_huy').click()
  })

  test('NAVF-06: Đã cấp phát tự điền Đơn vị công tác theo nhân viên và Đơn vị theo phòng ban', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetType(page, 'code')
    await page.getByTestId('chk_daCapPhatNgay').check()
    await page.getByTestId('r_usageScope_nhanVien').check()

    // nhân viên: bảng chọn có cột Phòng ban (cột 3) → ô Đơn vị công tác phải bằng đúng giá trị đó
    let departmentOfEmployee = ''
    await expect(async () => {
      await page.getByTestId('cmb_usingEmployeeId').click()
      await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
      const first = page.locator('table').last().locator('tbody tr').first()
      departmentOfEmployee = ((await first.locator('td').nth(2).textContent()) ?? '').trim()
      await first.click({ timeout: 5_000 })
    }).toPass({ timeout: 40_000 })
    const expectedUnit = departmentOfEmployee === '-' ? '' : departmentOfEmployee
    await expect(page.getByTestId('inp_workUnit')).toHaveValue(expectedUnit)
    // Các ô tự điền luôn khóa (chỉ đổi theo ô Nhân viên / Phòng ban)
    await expect(page.getByTestId('inp_workUnit')).toBeDisabled()
    await expect(page.getByTestId('inp_jobPosition')).toBeDisabled()

    // phòng ban: Đơn vị = tên phòng ban vừa chọn
    await page.getByTestId('r_usageScope_phongBan').check()
    await expect(page.getByTestId('inp_workUnit')).toHaveValue('') // đổi đối tượng → xóa giá trị tự điền của nhánh cũ
    let departmentName = ''
    await expect(async () => {
      await page.getByTestId('cmb_usingDepartmentId').click()
      await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
      const first = page.locator('table').last().locator('tbody tr').first()
      departmentName = ((await first.locator('td').nth(1).textContent()) ?? '').trim()
      await first.click({ timeout: 5_000 })
    }).toPass({ timeout: 40_000 })
    await expect(page.getByTestId('inp_workUnit')).toHaveValue(departmentName)
    await page.getByTestId('btn_huy').click()
  })

  test('NAVF-07: loại theo Số lượng - Đơn giá quy đổi không có ký tự "đ"; mục Linh kiện Thêm mới là bảng nhập', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetTypeByKeyword(page, TYPE_SL)
    await page.getByTestId('inp_quantity').fill('3')
    await page.getByTestId('inp_originalPrice').fill('1500')
    const converted = page.getByTestId('txt_convertedUnitPrice')
    await expect(converted).toHaveValue(/\d/)
    expect(await converted.inputValue()).not.toMatch(/đ|₫/)
    // Mở lại dialog mới: ô Loại tài sản còn giữ từ khóa lọc của lần chọn trước nên không dùng lại được pickAssetType
    await page.getByTestId('btn_huy').click()
    await openAddDialog(page)
    await pickAssetType(page, 'code')
    await expect(page.getByTestId('tbl_linh_kien_nhap')).toBeVisible()
    await page.getByTestId('btn_huy').click()
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    await deleteAllByName(page, MA).catch(() => undefined)
    await deleteAllByName(page, DAPS).catch(() => undefined)
    await deleteAssetType(page, TYPE_SL).catch(() => undefined)
    await ctx.close()
  })
})

