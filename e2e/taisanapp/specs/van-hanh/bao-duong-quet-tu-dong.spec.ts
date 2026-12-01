import { test, expect, type Page } from '@playwright/test'
import { BAOTRI_ROUTE, gotoBaoTri } from '../../helpers/bao-duong'
import { toast } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản: dialog "Thiết lập quét tự động" (cấp domain, nc 23/10/2026): hệ thống quét 1 lần/ngày vào giờ
 * cấu hình + nhắc bảo hành trước N ngày. Tách khỏi dialog "Thiết lập nhắc hạn bảo dưỡng" (thiết lập của từng người dùng). Case: QTD-01..03.
 * Thiết lập là 1 bản ghi của domain nên mỗi case tự khôi phục về mặc định (6 giờ, nhắc bảo hành 30 ngày).
 */
const DLG = 'dlg_thiet_lap_quet_tu_dong'

async function openQuetTuDong(page: Page): Promise<void> {
  // Route hash không đổi thì goto không tải lại trang: reload để đóng dialog còn mở từ case trước
  await page.goto(BAOTRI_ROUTE)
  await page.reload()
  await page.getByTestId('tab_can-bao-duong').click()
  await page.getByTestId('btn_thiet_lap_quet_tu_dong').click()
  await expect(page.getByTestId(DLG)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('inp_gio_chay')).toBeVisible({ timeout: 20_000 })
}

async function saveAndClose(page: Page): Promise<void> {
  const resp = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('scan-settings'), { timeout: 20_000 })
  await page.getByTestId('btn_luu').click()
  expect((await resp).status()).toBeLessThan(400)
  await expect(toast(page).filter({ hasText: 'Đã lưu thiết lập quét tự động' })).toBeVisible({ timeout: 20_000 })
}

/** Đưa thiết lập quét về mặc định (6 giờ, bảo hành 30 ngày) */
async function restoreDefaults(page: Page): Promise<void> {
  await openQuetTuDong(page)
  await page.getByTestId('inp_gio_chay').fill('6')
  await page.getByTestId('inp_so_ngay_nhac_bao_hanh').fill('30')
  await saveAndClose(page)
}

test.describe('Thiết lập quét tự động (cấp domain)', () => {
  test.afterEach(async ({ page }) => {
    await restoreDefaults(page)
  })

  test('QTD-01: dialog chỉ có giờ quét (1 lần/ngày) + nhắc bảo hành, không còn chọn tần suất; hiển thị lần quét kế tiếp', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await openQuetTuDong(page)
    const dlg = page.getByTestId(DLG)
    await expect(dlg).toContainText('Cập nhật bảo dưỡng tự động')
    await expect(dlg).toContainText('Nhắc bảo hành tài sản')
    await expect(dlg).toContainText('mỗi ngày')
    // Quét đúng 1 lần/ngày: không còn ô tần suất (Mỗi giờ / Mỗi tháng / Mỗi quý) và ô ngày trong tháng
    await expect(page.getByTestId('sel_tan_suat_quet')).toHaveCount(0)
    await expect(page.getByTestId('inp_ngay_trong_thang')).toHaveCount(0)
    await expect(page.getByTestId('txt_lan_quet_ke_tiep')).toContainText(/Lần quét kế tiếp:|Chưa có lịch quét/)
    await expect(page.getByTestId('inp_gio_chay')).toHaveValue('6')
    await expect(page.getByTestId('inp_so_ngay_nhac_bao_hanh')).toHaveValue('30')
    expect(errors).toEqual([])
  })

  test('QTD-02: validate giờ chạy/số ngày bảo hành; lưu hợp lệ giữ sau khi mở lại, lịch quét kế tiếp đúng giờ', async ({ page }) => {
    await openQuetTuDong(page)
    await page.getByTestId('inp_gio_chay').fill('25')
    await page.getByTestId('inp_so_ngay_nhac_bao_hanh').fill('400')
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('err_gio_chay')).toBeVisible()
    await expect(page.getByTestId('err_so_ngay_nhac_bao_hanh')).toBeVisible()
    await expect(page.getByTestId(DLG)).toBeVisible()

    await page.getByTestId('inp_gio_chay').fill('9')
    await page.getByTestId('inp_so_ngay_nhac_bao_hanh').fill('45')
    await saveAndClose(page)

    await openQuetTuDong(page)
    await expect(page.getByTestId('inp_gio_chay')).toHaveValue('9')
    await expect(page.getByTestId('inp_so_ngay_nhac_bao_hanh')).toHaveValue('45')
    // BE tính lại lịch ngay khi lưu: hôm nay hoặc ngày mai lúc 09:00
    await expect(page.getByTestId('txt_lan_quet_ke_tiep')).toContainText(/Lần quét kế tiếp: \d{2}[-/]\d{2}[-/]\d{4} 09:00/)
  })

  test('QTD-03: dialog "Thiết lập nhắc hạn bảo dưỡng" chỉ còn Thời gian nhắc nhở + Phương thức nhận thông báo (không còn quét tự động/bảo hành)', async ({ page }) => {
    await gotoBaoTri(page, 'can-bao-duong')
    await page.getByTestId('btn_thiet_lap_nhac_han').click()
    const dlg = page.getByTestId('dlg_thiet_lap_nhac_han_bao_duong')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg).toContainText('Thời gian nhắc nhở')
    await expect(dlg).toContainText('Phương thức nhận thông báo')
    await expect(dlg).not.toContainText('Cập nhật bảo dưỡng tự động')
    await expect(dlg).not.toContainText('Nhắc bảo hành')
    await expect(dlg.getByTestId('chk_nhac_qua_email')).toBeVisible()
    await dlg.getByTestId('btn_dong_dialog').click()
  })
})
