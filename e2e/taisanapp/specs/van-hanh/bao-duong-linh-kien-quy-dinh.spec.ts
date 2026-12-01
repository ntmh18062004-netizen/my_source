import { test, expect, type Page } from '@playwright/test'
import { runCode } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng linh kiện (route /#/tai-san/van-hanh/bao-duong-linh-kien):
 * dialog "Thiết lập quy định bảo dưỡng" theo ảnh MISA (nc 23/10/2026) và dialog "Thiết lập nhắc hạn bảo dưỡng" THEO NGƯỜI DÙNG (dùng chung với Bảo dưỡng tài sản).
 * Case: LK-01..02. Chỉ kiểm giao diện/hành vi form, không tạo dữ liệu.
 */
const ROUTE = '/#/tai-san/van-hanh/bao-duong-linh-kien'
const API = process.env.E2E_TAISAN_API ?? 'http://localhost:5888'

async function optionNames(page: Page, qa: string): Promise<string[]> {
  await page.getByTestId(qa).click()
  const names = await page.getByRole('option').allInnerTexts()
  await page.keyboard.press('Escape')
  return names.map(n => n.trim())
}

async function selectOption(page: Page, qa: string, option: string): Promise<void> {
  await page.getByTestId(qa).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function openQuyDinhForm(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.getByTestId('btn_thiet_lap_qd_lk').click({ timeout: 30_000 })
  await expect(page.getByTestId('dlg_quy_dinh_bao_duong_lk_list')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_them_quy_dinh_bao_duong_lk').click()
  await expect(page.getByTestId('dialog_quy_dinh_bao_duong_lk')).toBeVisible({ timeout: 20_000 })
}

test.describe('Bảo dưỡng linh kiện: quy định + nhắc hạn theo MISA', () => {
  test('LK-01: Thiết lập quy định bảo dưỡng - bố cục, lựa chọn và "Bảo dưỡng lặp lại theo" chỉ khi Định kỳ', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await openQuyDinhForm(page)
    const dlg = page.getByTestId('dialog_quy_dinh_bao_duong_lk')

    await expect(dlg.getByTestId('dlg_title')).toHaveText('Thiết lập quy định bảo dưỡng')
    for (const label of ['Loại linh kiện', 'Nội dung bảo dưỡng', 'Tần suất bảo dưỡng', 'Xác định bảo dưỡng', 'Thời điểm bắt đầu bảo dưỡng']) {
      await expect(dlg.getByText(label, { exact: false }).first(), label).toBeVisible()
    }
    await expect(dlg).toContainText('Tất cả linh kiện có cùng loại sẽ mặc định có chung nội dung bảo dưỡng và quy tắc bảo dưỡng')

    // Mặc định: Một lần / Theo thời gian / Sau ngày mua 0 Ngày; Một lần KHÔNG có "Bảo dưỡng lặp lại theo"
    await expect(dlg.getByTestId('sel_qd_xac_dinh')).toContainText('Theo thời gian')
    await expect(dlg.getByTestId('sel_qd_thoi_diem')).toContainText('Sau ngày mua')
    await expect(dlg.getByTestId('inp_qd_so_ngay')).toHaveValue('0')
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toHaveCount(0)

    expect(await optionNames(page, 'sel_qd_xac_dinh')).toEqual(['Theo thời gian'])
    expect(await optionNames(page, 'sel_qd_thoi_diem')).toEqual(['Ngày tự chọn', 'Sau ngày mua'])

    // Ngày tự chọn -> ô ngày thay cho ô số ngày
    await selectOption(page, 'sel_qd_thoi_diem', 'Ngày tự chọn')
    await expect(dlg.getByTestId('inp_qd_so_ngay')).toHaveCount(0)
    await expect(dlg.getByTestId('dp_qd_thoi_diem')).toBeVisible()
    await selectOption(page, 'sel_qd_thoi_diem', 'Sau ngày mua')

    // Định kỳ -> hiện "Bảo dưỡng lặp lại theo" với 5 lựa chọn của MISA
    await dlg.getByTestId('radio_qd_tan_suat_PERIODIC').click()
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toBeVisible()
    expect(await optionNames(page, 'sel_qd_lap_lai_theo')).toEqual(['Tháng', 'Quý', '6 Tháng', 'Năm', 'Tùy chọn'])

    // Tùy chọn -> số + đơn vị (Ngày / Tuần / Tháng / Quý / Năm)
    await selectOption(page, 'sel_qd_lap_lai_theo', 'Tùy chọn')
    await expect(dlg.getByTestId('inp_qd_chu_ky_so')).toBeVisible()
    expect(await optionNames(page, 'sel_qd_chu_ky_don_vi')).toEqual(['Ngày', 'Tuần', 'Tháng', 'Quý', 'Năm'])

    // Quay lại Một lần -> ẩn "Bảo dưỡng lặp lại theo"
    await dlg.getByTestId('radio_qd_tan_suat_ONCE').click()
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toHaveCount(0)

    // Lưu trống: báo thiếu Loại linh kiện + Nội dung bảo dưỡng, không đóng dialog
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toContainText('Nội dung bảo dưỡng không được để trống.')
    await expect(dlg).toContainText('Loại linh kiện không được để trống.')
    await expect(dlg).toBeVisible()
    expect(errors).toEqual([])
  })

  test('LK-03: chọn Loại linh kiện, nhập quy định Định kỳ + Tùy chọn rồi Lưu - BE nhận payload mới (loại chưa có linh kiện)', async ({ page }) => {
    await page.goto(ROUTE)
    await expect(page.getByTestId('btn_thiet_lap_qd_lk')).toBeVisible({ timeout: 30_000 })
    const token = await page.evaluate(() => localStorage.getItem('vtn_access_token'))
    const typeName = runCode('LK-TYPE')
    const created = await page.request.fetch(`${API}/api/taisan/v1/component-types`, {
      method: 'POST',
      data: JSON.stringify({ name: typeName }),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    })
    const typeId = ((await created.json()) as { data: { id: string } }).data.id
    try {
      await openQuyDinhForm(page)
      const dlg = page.getByTestId('dialog_quy_dinh_bao_duong_lk')
      await dlg.getByTestId('cbx_loai_linh_kien_qd').click()
      await page.getByRole('row').filter({ hasText: typeName }).first().click({ timeout: 15_000 })
      await expect(dlg.getByTestId('cbx_loai_linh_kien_qd')).toContainText(typeName)

      await dlg.getByTestId('ta_qd_noi_dung').fill('Thay dầu định kỳ')
      await dlg.getByTestId('radio_qd_tan_suat_PERIODIC').click()
      await dlg.getByTestId('inp_qd_so_ngay').fill('7')
      await selectOption(page, 'sel_qd_lap_lai_theo', 'Tùy chọn')
      await dlg.getByTestId('inp_qd_chu_ky_so').fill('3')
      await selectOption(page, 'sel_qd_chu_ky_don_vi', 'Tháng')

      const resp = page.waitForResponse(r => r.url().includes('/component-maintenance/rules/apply-by-type') && r.request().method() === 'POST', { timeout: 20_000 })
      await dlg.getByTestId('btn_luu').click()
      const r = await resp
      const body = r.request().postDataJSON() as { rule: Record<string, unknown> }
      expect(body.rule).toMatchObject({ isRecurring: true, startBasis: 'PURCHASE_DATE', afterPurchaseDays: 7, repeatChoice: 'CUSTOM', customRepeatValue: 3, customRepeatUnit: 'MONTH' })
      expect(r.status(), await r.text()).toBeLessThan(400)
      await expect(page.getByTestId('quy_dinh_lk_server_error')).toContainText('chưa có linh kiện nào')
    } finally {
      await page.request.fetch(`${API}/api/taisan/v1/component-types/${typeId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    }
  })

  test('LK-02: Thiết lập nhắc hạn bảo dưỡng của linh kiện là thiết lập CỦA NGƯỜI DÙNG, KHÔNG có form Email cá nhân (chỉ Bảo dưỡng tài sản mới có)', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(ROUTE)
    await page.getByTestId('btn_thiet_lap_nhac_han_lk').click({ timeout: 30_000 })
    const dlg = page.getByTestId('dlg_thiet_lap_nhac_han_bao_duong')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('dlg_title')).toHaveText('Thiết lập nhắc hạn bảo dưỡng')
    await expect(dlg).toContainText('Nhắc nhở trước')
    await expect(dlg).toContainText('Gửi thông báo qua quả chuông')
    // Không có kênh Email cá nhân, ô email và nút gửi thử
    await expect(dlg).not.toContainText('Email cá nhân')
    await expect(dlg.getByTestId('chk_nhac_qua_email')).toHaveCount(0)
    await expect(dlg.getByTestId('inp_email_nhan_thong_bao')).toHaveCount(0)
    await expect(dlg.getByTestId('btn_luu_gui_email_thu')).toHaveCount(0)

    // Vẫn lưu được số ngày nhắc trước + quả chuông
    await dlg.getByTestId('inp_so_ngay_nhac_truoc').fill('7')
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
    expect(errors).toEqual([])
  })
})
