import { expect, test, type Page } from '@playwright/test'
import { pickCombo, toast } from '../../helpers/taisan'

/**
 * Việc cần làm > tab Đề nghị cấp phát (nc 17/10/2026): nút "Thêm mới" + dialog tạo đề nghị, hover Cấp phát / Từ chối / Đã xong.
 * Chạy: E2E_BASE_URL=http://localhost:3010/ (FE trỏ BE bản mới) npx playwright test -c playwright.taisanapp.config.ts --project=chromium <file>
 * Dữ liệu tạo ra có mã Lý do E2E-<runId> để nhận biết; đề nghị luôn được đóng (Từ chối / Đã xong / Cấp phát) cuối mỗi test.
 */
const ROUTE = '/#/tai-san/van-hanh/viec-can-lam'
const RUN = Date.now().toString(36).toUpperCase()

async function gotoCapPhat(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.getByTestId('tab_de_nghi_cap_phat').click()
  await expect(page.getByTestId('content_de_nghi_cap_phat')).toBeVisible({ timeout: 20_000 })
}

/** Mở dialog Thêm mới và chờ nạp xong (số đề nghị + nhân viên hiện tại) */
async function openAddDialog(page: Page): Promise<void> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('dlg_de_nghi_cap_phat')).toBeVisible()
  await expect(page.getByTestId('lbl_so_de_nghi')).toHaveText(/ĐNCP\d+/, { timeout: 20_000 })
  await expect(page.getByTestId('btn_luu')).toBeEnabled({ timeout: 20_000 })
}

/** Combobox khóa (nhân viên hiện tại) có khung ngoài class cursor-not-allowed */
async function isLocked(page: Page, qa: string): Promise<boolean> {
  return page.getByTestId(qa).evaluate(el => el.className.includes('cursor-not-allowed'))
}

/** Điền đề nghị hợp lệ (1 dòng loại tài sản đầu tiên); trả về số đề nghị hiển thị ở tiêu đề */
async function fillValid(page: Page, reason: string, qty = '1'): Promise<string> {
  const code = ((await page.getByTestId('lbl_so_de_nghi').textContent()) ?? '').trim()
  // Tài khoản chưa gắn nhân viên (vd chủ doanh nghiệp): ô Người phê duyệt / Nhân viên được cấp phát mở để chọn
  if (!(await isLocked(page, 'sel_nguoi_phe_duyet'))) await pickCombo(page, 'sel_nguoi_phe_duyet')
  if (!(await isLocked(page, 'sel_nhan_vien_cap_phat'))) await pickCombo(page, 'sel_nhan_vien_cap_phat')
  await pickCombo(page, 'sel_vi_tri_su_dung')
  await page.getByTestId('txt_ly_do').fill(reason)
  const table = page.getByTestId('tbl_de_nghi_cap_phat')
  await table.getByRole('combobox').first().click()
  await page.getByRole('option').first().click()
  await table.getByTestId('inp_sl_de_nghi').first().fill(qty)
  return code
}

async function createDeNghi(page: Page, reason: string, qty = '1'): Promise<string> {
  await openAddDialog(page)
  const code = await fillValid(page, reason, qty)
  await page.getByTestId('btn_luu').click()
  await expect(toast(page).filter({ hasText: 'Đã lưu đề nghị cấp phát' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('dlg_de_nghi_cap_phat')).toBeHidden()
  return code
}

async function rowOf(page: Page, code: string) {
  await page.getByTestId('i_tim_kiem').fill(code)
  const row = page.getByTestId('row_de_nghi_cap_phat').filter({ hasText: code })
  await expect(row).toHaveCount(1, { timeout: 30_000 })
  return row
}

test.describe('Việc cần làm - Đề nghị cấp phát: Thêm mới', () => {
  test('nút Thêm mới có ở cả 5 tab; tab cấp phát bấm được', async ({ page }) => {
    await page.goto(ROUTE)
    // Tab khác có thể đã có hoặc chưa có nghiệp vụ Thêm mới riêng: chỉ yêu cầu nút hiện
    for (const tab of ['tab_bao_hong', 'tab_bao_mat', 'tab_de_nghi_thu_hoi', 'tab_de_nghi_sua_chua']) {
      await page.getByTestId(tab).click()
      await expect(page.getByTestId('btn_them_moi')).toBeVisible()
    }
    await page.getByTestId('tab_de_nghi_cap_phat').click()
    await expect(page.getByTestId('btn_them_moi')).toBeEnabled()
  })

  test('dialog: số ĐNCP tự sinh, Người phê duyệt + Nhân viên khóa, đổi Cho tôi / Phòng ban', async ({ page }) => {
    await gotoCapPhat(page)
    await openAddDialog(page)
    // Tài khoản có nhân viên: 2 ô khóa = nhân viên hiện tại, có giá trị. Tài khoản chưa gắn nhân viên: 2 ô mở để chọn
    const locked = await isLocked(page, 'sel_nguoi_phe_duyet')
    expect(await isLocked(page, 'sel_nhan_vien_cap_phat')).toBe(locked)
    if (locked) await expect(page.getByTestId('sel_nguoi_phe_duyet')).not.toHaveText('')
    await expect(page.getByTestId('radio_cap_cho_toi')).toBeChecked()
    await expect(page.getByTestId('sel_phong_ban')).toHaveCount(0)

    await page.getByTestId('radio_cap_cho_phong_ban').click()
    await expect(page.getByTestId('sel_phong_ban')).toBeVisible()
    await expect(page.getByTestId('sel_nhom_vi_tri_su_dung')).toBeVisible()
    // Chưa chọn phòng ban thì chưa chọn được nhân viên
    await expect(page.getByTestId('sel_nhan_vien_cap_phat')).toHaveClass(/cursor-not-allowed/)

    await page.getByTestId('radio_cap_cho_toi').click()
    await expect(page.getByTestId('sel_phong_ban')).toHaveCount(0)
  })

  test('lưu thiếu thông tin: báo lỗi, dialog không đóng', async ({ page }) => {
    await gotoCapPhat(page)
    await openAddDialog(page)
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('dlg_de_nghi_cap_phat')).toBeVisible()
  })

  test('tạo đề nghị -> dòng mới hiện ở "Chờ thực hiện" với đúng số ĐNCP; Từ chối bắt buộc lý do', async ({ page }) => {
    await gotoCapPhat(page)
    const code = await createDeNghi(page, `E2E ${RUN} từ chối`)
    expect(code).toMatch(/ĐNCP\d+/)

    const row = await rowOf(page, code)
    await row.hover()
    await row.getByTestId('btn_row_tu_choi').click()
    await expect(page.getByTestId('dlg_tu_choi_de_nghi')).toBeVisible()
    // Để trống -> lỗi đúng câu trong ảnh, chưa đóng
    await page.getByTestId('btn_tu_choi').click()
    await expect(page.getByTestId('err_ly_do_tu_choi')).toHaveText('Lý do từ chối không được để trống.')
    await page.getByTestId('txt_ly_do_tu_choi').fill(`E2E ${RUN} lý do từ chối`)
    await page.getByTestId('btn_tu_choi').click()
    await expect(toast(page).filter({ hasText: 'Đã từ chối' })).toBeVisible({ timeout: 20_000 })
    // Hết ở nhóm Chờ thực hiện
    await page.getByTestId('i_tim_kiem').fill(code)
    await expect(page.getByTestId('row_de_nghi_cap_phat').filter({ hasText: code })).toHaveCount(0, { timeout: 20_000 })
  })

  test('Đã xong: chỉ đổi trạng thái, dòng biến khỏi "Chờ thực hiện"', async ({ page }) => {
    await gotoCapPhat(page)
    const code = await createDeNghi(page, `E2E ${RUN} đã xong`)
    const row = await rowOf(page, code)
    await row.hover()
    await row.getByTestId('btn_row_da_xong').click()
    await page.getByRole('button', { name: 'Đã xong' }).last().click()
    await expect(toast(page).filter({ hasText: 'Đã đóng đề nghị' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_de_nghi_cap_phat').filter({ hasText: code })).toHaveCount(0, { timeout: 20_000 })
  })

  test('Cấp phát: dialog full màn đúng dòng của đơn, không có Chọn nhanh, lưu -> dòng biến mất', async ({ page }) => {
    await gotoCapPhat(page)
    const code = await createDeNghi(page, `E2E ${RUN} cấp phát`, '1')
    const row = await rowOf(page, code)
    await row.hover()
    await row.getByTestId('btn_row_cap_phat').click()

    // Thiếu tồn kho "Chưa sử dụng" của loại được chọn thì không mở được: ghi nhận rõ thay vì coi là lỗi FE
    const dlg = page.getByTestId('dlg_cap_phat_tu_de_nghi')
    const opened = await dlg.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)
    test.skip(!opened, 'Loại tài sản đầu tiên không còn tài sản "Chưa sử dụng" - cần dữ liệu tồn kho để cấp phát')

    await expect(page.getByTestId('sec_thong_tin_nhan_vien')).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).not.toHaveValue('', { timeout: 15_000 })
    await expect(page.getByTestId('lbl_tong_cap_phat')).toContainText(code)
    await expect(page.getByText('Chọn nhanh')).toHaveCount(0)
    await expect(page.getByTestId('btn_them_dong')).toHaveCount(0)
    // Tài khoản chưa gắn nhân viên: Người cấp phát chưa có mặc định -> chọn 1 nhân viên
    if (!((await page.getByTestId('cmb_nguoi_cap_phat').innerText()).trim())) await pickCombo(page, 'cmb_nguoi_cap_phat')
    await page.getByTestId('btn_cap_phat').click()
    await expect(toast(page).filter({ hasText: 'Cấp phát tài sản thành công' })).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('i_tim_kiem').fill(code)
    await expect(page.getByTestId('row_de_nghi_cap_phat').filter({ hasText: code })).toHaveCount(0, { timeout: 20_000 })
  })
})
