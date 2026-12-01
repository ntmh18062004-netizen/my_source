import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, openAddDialog, toast } from '../../helpers/taisan'

/**
 * TaiSanApp > Hạn bảo hành đồng nhất MISA (báo cáo khảo sát hạn bảo hành 03/11/2026, ca BH-xx).
 * Form Thêm tài sản: Hạn tự tính từ Ngày mua + Thời gian (A3, BH-01..09), đổi đơn vị giữ số (B3, BH-07/08), bỏ chặn Hạn < Ngày mua
 * (A4, BH-10 nằm ở validate2.spec VLD-08), Hạn đi thuê tự tính + bắt buộc (A6, BH-13..15), NCC bổ sung (A7, BH-19),
 * menu ⋯ "Thiết lập nhắc hạn bảo hành" (A8, BH-33).
 * Hầu hết ca CHỈ thao tác trên form rồi Hủy (không lưu, không tạo dữ liệu). Ca A8 đổi thiết lập cấp domain rồi KHÔI PHỤC giá trị cũ.
 * Ngày mua cố định (<= hôm nay 03/11/2026) để kết quả tính xác định. Ô ngày là DatePicker: nhập dd-MM-yyyy rồi blur.
 */
async function setDate(page: Page, qa: string, value: string): Promise<void> {
  const input = page.getByTestId(qa)
  await input.fill(value)
  await input.blur()
}

/** Gõ số vào ô "Thời gian bảo hành"/"Thời hạn đi thuê" rồi rời ô (Hạn tự tính ngay khi gõ) */
async function typeAmount(page: Page, qa: string, value: string): Promise<void> {
  const input = page.getByTestId(qa)
  await input.fill(value)
  await input.blur()
}

async function openForm(page: Page): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
}

async function closeForm(page: Page): Promise<void> {
  await page.getByTestId('btn_huy').click()
  await expect(page.getByTestId('inp_assetName')).toBeHidden()
}

test.describe('Hạn bảo hành - form Thêm tài sản (MISA)', () => {
  test('HBH-01 [BH-01/02/04/06]: gõ Thời gian tự tính Hạn; đổi Ngày mua tính lại; Hạn gõ tay bị ghi đè khi sửa Thời gian', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '15-10-2026')

    await typeAmount(page, 'inp_warrantyPeriod', '24')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-10-2028')

    await typeAmount(page, 'inp_warrantyPeriod', '12')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-10-2027')

    // đổi Ngày mua -> Hạn tính lại (Thời gian vẫn 12)
    await setDate(page, 'dt_ngayMua', '01-11-2026')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('01-11-2027')

    // gõ tay Hạn: không tính ngược Thời gian
    await setDate(page, 'dt_baoHanh', '01-01-2030')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('01-01-2030')
    await expect(page.getByTestId('inp_warrantyPeriod')).toHaveValue('12')

    // sửa Thời gian ghi đè Hạn gõ tay
    await typeAmount(page, 'inp_warrantyPeriod', '5')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('01-04-2027')
    await closeForm(page)
  })

  test('HBH-02 [BH-03]: xóa trắng Thời gian thì Hạn GIỮ NGUYÊN', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '15-10-2026')
    await typeAmount(page, 'inp_warrantyPeriod', '12')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-10-2027')
    await typeAmount(page, 'inp_warrantyPeriod', '')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-10-2027')
    await closeForm(page)
  })

  test('HBH-03 [BH-09]: kẹp cuối tháng, không trừ 1 ngày (31/01/2026 + 1 tháng = 28/02/2026)', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '31-01-2026')
    await typeAmount(page, 'inp_warrantyPeriod', '1')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('28-02-2026')
    await closeForm(page)
  })

  test('HBH-04 [BH-07/08]: đổi Tháng -> Năm GIỮ số đã gõ, Hạn tính lại và ghi đè cả Hạn gõ tay', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '15-10-2026')
    await typeAmount(page, 'inp_warrantyPeriod', '2')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-12-2026')

    await setDate(page, 'dt_baoHanh', '20-12-2030')
    await page.getByTestId('inp_warrantyPeriod_unit').selectOption('year')
    await expect(page.getByTestId('inp_warrantyPeriod')).toHaveValue('2')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-10-2028')

    // đổi ngược Năm -> Tháng: số vẫn 2
    await page.getByTestId('inp_warrantyPeriod_unit').selectOption('month')
    await expect(page.getByTestId('inp_warrantyPeriod')).toHaveValue('2')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-12-2026')
    await closeForm(page)
  })
})

test.describe('Hạn đi thuê - form Thêm tài sản (MISA)', () => {
  test('HBH-05 [BH-13/14]: Hạn đi thuê = Ngày mua + Thời hạn; đổi Năm giữ số; đổi Ngày mua ghi đè cả Hạn đi thuê lẫn Hạn bảo hành', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '15-10-2026')
    await page.getByTestId('chk_isLeased').check()

    await typeAmount(page, 'inp_leaseTerm', '12')
    await expect(page.getByTestId('dt_hanDiThue')).toHaveValue('15-10-2027')

    await page.getByTestId('inp_leaseTerm_unit').selectOption('year')
    await expect(page.getByTestId('inp_leaseTerm')).toHaveValue('12')
    await expect(page.getByTestId('dt_hanDiThue')).toHaveValue('15-10-2038')

    await page.getByTestId('inp_leaseTerm_unit').selectOption('month')
    await typeAmount(page, 'inp_warrantyPeriod', '24')
    await setDate(page, 'dt_ngayMua', '01-12-2025')
    await expect(page.getByTestId('dt_hanDiThue')).toHaveValue('01-12-2026')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('01-12-2027')
    await closeForm(page)
  })

  test('HBH-06 [BH-15]: tick đi thuê, xóa trắng Thời hạn -> lỗi nguyên văn MISA, Hạn đi thuê giữ, Lưu bị chặn', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '15-10-2026')
    await page.getByTestId('chk_isLeased').check()
    await typeAmount(page, 'inp_leaseTerm', '6')
    await expect(page.getByTestId('dt_hanDiThue')).toHaveValue('15-04-2027')

    await typeAmount(page, 'inp_leaseTerm', '')
    await expect(page.getByTestId('err_leaseTerm')).toHaveText('Thời hạn đi thuê không được để trống.')
    await expect(page.getByTestId('dt_hanDiThue')).toHaveValue('15-04-2027')

    await page.getByTestId('btn_tao_tai_san').click()
    await expect(toast(page).filter({ hasText: 'Vui lòng kiểm tra lại thông tin' })).toBeVisible()
    await expect(page.getByTestId('inp_assetName')).toBeVisible()
    await closeForm(page)
  })

  test('HBH-07 [BH-16]: thuê 3 tháng < bảo hành 24 tháng không cảnh báo', async ({ page }) => {
    await openForm(page)
    await setDate(page, 'dt_ngayMua', '15-10-2026')
    await page.getByTestId('chk_isLeased').check()
    await typeAmount(page, 'inp_leaseTerm', '3')
    await typeAmount(page, 'inp_warrantyPeriod', '24')
    await expect(page.getByTestId('err_leaseTerm')).toHaveCount(0)
    await expect(page.getByTestId('dt_hanDiThue')).toHaveValue('15-01-2027')
    await expect(page.getByTestId('dt_baoHanh')).toHaveValue('15-10-2028')
    await closeForm(page)
  })
})

test.describe('Nhà cung cấp bổ sung - Hạn bảo hành từng dòng (MISA)', () => {
  test('HBH-08 [BH-19]: Hạn dòng = Ngày mua dòng + Bảo hành (tháng); đổi Ngày mua dòng tính lại; Hạn gõ tay bị ghi đè; xóa Bảo hành giữ Hạn', async ({ page }) => {
    await openForm(page)
    await page.locator('#sec-nha-cung-cap-bo-sung').getByTestId('btn_them_dong').click()
    const months = page.getByTestId('inp_ncc_bo_sung_warrantyMonths').first()
    const expire = page.getByTestId('dt_ncc_bo_sung_warrantyExpireDate').first()
    const purchase = page.getByTestId('dt_ncc_bo_sung_purchaseDate').first()

    // Ngày mua dòng mặc định = hôm nay (KHÔNG theo Ngày mua của tài sản)
    const today = new Date()
    const p = (n: number): string => String(n).padStart(2, '0')
    await expect(purchase).toHaveValue(`${p(today.getDate())}-${p(today.getMonth() + 1)}-${today.getFullYear()}`)

    await purchase.fill('15-10-2026')
    await purchase.blur()
    await months.fill('12')
    await months.blur()
    await expect(expire).toHaveValue('15-10-2027')

    await expire.fill('01-01-2030')
    await expire.blur()
    await months.fill('6')
    await months.blur()
    await expect(expire).toHaveValue('15-04-2027')

    await purchase.fill('01-12-2026')
    await purchase.blur()
    await expect(expire).toHaveValue('01-06-2027')

    await months.fill('')
    await months.blur()
    await expect(expire).toHaveValue('01-06-2027')
    await closeForm(page)
  })
})

test.describe('Thiết lập nhắc hạn bảo hành - menu ⋯ trang Tài sản (A8, BH-33)', () => {
  test('HBH-09: menu ⋯ có mục, mở hộp "Nhắc nhở trước N ngày", validate 0..365, lưu rồi mở lại còn nguyên, khôi phục giá trị cũ', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const openDlg = async () => {
      await page.getByTestId('btn_menu_khac').click()
      await page.getByTestId('mnu_thiet_lap_nhac_han_bao_hanh').click()
      await expect(page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh')).toBeVisible()
      await expect(page.getByTestId('dlg_loading')).toBeHidden({ timeout: 15_000 })
    }
    await openDlg()
    const dlg = page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh')
    await expect(dlg.getByText('Nhắc nhở trước')).toBeVisible()
    await expect(dlg.getByText('ngày so với ngày bảo hành dự kiến')).toBeVisible()
    const input = dlg.getByTestId('inp_so_ngay_nhac_bao_hanh')
    const original = await input.inputValue()

    // vượt trần 365 -> lỗi inline, không lưu
    await input.fill('400')
    await input.blur()
    await expect(dlg.getByTestId('err_so_ngay_nhac_bao_hanh')).toContainText('từ 0 đến 365')

    // lưu số mới
    const target = original === '47' ? '48' : '47'
    await input.fill(target)
    await input.blur()
    await dlg.getByTestId('btn_luu').click()
    await expect(page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh')).toBeHidden({ timeout: 20_000 })

    await openDlg()
    await expect(page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh').getByTestId('inp_so_ngay_nhac_bao_hanh')).toHaveValue(target)

    // khôi phục giá trị ban đầu để không để lại thay đổi cấp domain
    const again = page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh').getByTestId('inp_so_ngay_nhac_bao_hanh')
    await again.fill(original)
    await again.blur()
    await page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh').getByTestId('btn_luu').click()
    await expect(page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh')).toBeHidden({ timeout: 20_000 })

    await openDlg()
    await expect(page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh').getByTestId('inp_so_ngay_nhac_bao_hanh')).toHaveValue(original)
    await page.getByTestId('dlg_thiet_lap_nhac_han_bao_hanh').getByTestId('btn_huy').click()
  })
})
