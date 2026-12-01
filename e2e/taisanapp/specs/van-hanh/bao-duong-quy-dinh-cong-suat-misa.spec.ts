import { test, expect, type Page } from '@playwright/test'
import { gotoBaoTri } from '../../helpers/bao-duong'
import { deleteAssetByName, gotoDanhSachTaiSan, openAddDialog, pickAssetTypeByKeyword, pickCombo, rowAction, runCode, searchAsset, toast } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản: dialog "Quy định bảo dưỡng" (theo Loại tài sản) và "Thiết lập đo công suất" theo MISA
 * (nc 23/10/2026): chỉ loại quản lý theo Mã, Xác định gồm "Linh hoạt", Thời điểm 5 mốc, "Bảo dưỡng lặp lại theo" CHỈ khi Định kỳ,
 * chu kỳ Tùy chọn, ô công suất bị KHÓA khi bỏ tick, hộp "Có áp dụng với những tài sản đã được cập nhật công suất không?" khi Sửa.
 * Case: MISA-01..05. Dữ liệu (loại tài sản, đơn vị đo, quy định, thiết lập) tự tạo qua API với tiền tố E2E-… và tự dọn.
 * API base: E2E_TAISAN_API (mặc định http://localhost:5888 = BE dev của user; chạy BE bản mới thì đặt cổng khác).
 */
const API = process.env.E2E_TAISAN_API ?? 'http://localhost:5888'
const TRACK = `${API}/api/taisan/v1/maintenance-tracking`

async function token(page: Page): Promise<string> {
  const t = await page.evaluate(() => localStorage.getItem('vtn_access_token'))
  if (!t) throw new Error('Chưa đăng nhập: không có vtn_access_token')
  return t
}

async function call<T = unknown>(page: Page, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, data?: unknown): Promise<{ ok: boolean; body: { success: boolean; data: T; message?: string } }> {
  const res = await page.request.fetch(url, {
    method,
    data: data === undefined ? undefined : JSON.stringify(data),
    headers: { Authorization: `Bearer ${await token(page)}`, 'Content-Type': 'application/json' },
  })
  return { ok: res.ok(), body: await res.json() }
}

const seeded: { types: string[]; units: string[]; rules: string[]; settings: string[] } = { types: [], units: [], rules: [], settings: [] }

async function seedType(page: Page, tag: string, method: 'DETAIL' | 'QUANTITY'): Promise<{ id: string; name: string }> {
  const name = runCode(tag)
  const r = await call<{ id: string }>(page, 'POST', `${API}/api/taisan/v1/asset-types`, { typeName: name, managementMethod: method === 'DETAIL' ? 1 : 0 })
  expect(r.body.success, JSON.stringify(r.body)).toBeTruthy()
  seeded.types.push(r.body.data.id)
  return { id: r.body.data.id, name }
}

async function seedUnit(page: Page, tag: string): Promise<{ id: string; name: string }> {
  const name = runCode(tag)
  const r = await call<{ id: string }>(page, 'POST', `${TRACK}/capacity-units`, { name })
  expect(r.body.success, JSON.stringify(r.body)).toBeTruthy()
  seeded.units.push(r.body.data.id)
  return { id: r.body.data.id, name }
}

async function selectOption(page: Page, qa: string, option: string): Promise<void> {
  await page.getByTestId(qa).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function optionNames(page: Page, qa: string): Promise<string[]> {
  await page.getByTestId(qa).click()
  const names = await page.getByRole('option').allInnerTexts()
  await page.keyboard.press('Escape')
  return names.map(n => n.trim())
}

async function openQuyDinhForm(page: Page): Promise<void> {
  await gotoBaoTri(page, 'can-bao-duong')
  await page.getByTestId('btn_thiet_lap_qd').click()
  await expect(page.getByTestId('dlg_quy_dinh_bao_duong_list')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_them_quy_dinh_bao_duong').click()
  await expect(page.getByTestId('dlg_quy_dinh_bao_duong')).toBeVisible({ timeout: 20_000 })
}

async function openCongSuatForm(page: Page): Promise<void> {
  await gotoBaoTri(page, 'theo-doi-cong-suat')
  await page.getByTestId('btn_thiet_lap_cong_suat').click()
  await expect(page.getByTestId('dlg_thiet_lap_cong_suat')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_them_thiet_lap').click()
  await expect(page.getByTestId('dlg_thiet_lap_do_cong_suat')).toBeVisible({ timeout: 20_000 })
}

test.describe.configure({ mode: 'serial' })

test.describe('Quy định bảo dưỡng + Thiết lập công suất theo MISA', () => {
  let codeType: { id: string; name: string }
  let qtyType: { id: string; name: string }
  let unit: { id: string; name: string }

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto('/#/tai-san/van-hanh/bao-tri')
    await expect(page.getByText('Bảo dưỡng tài sản').first()).toBeVisible({ timeout: 30_000 })
    codeType = await seedType(page, 'MA-CODE', 'DETAIL')
    qtyType = await seedType(page, 'SL-QTY', 'QUANTITY')
    unit = await seedUnit(page, 'KM')
    await page.close()
  })

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto('/#/tai-san/van-hanh/bao-tri')
    await expect(page.getByText('Bảo dưỡng tài sản').first()).toBeVisible({ timeout: 30_000 })
    for (const id of seeded.settings) await call(page, 'DELETE', `${TRACK}/capacity-settings/${id}`)
    for (const id of seeded.rules) await call(page, 'DELETE', `${TRACK}/maintenance-rules/${id}`)
    for (const id of seeded.units) await call(page, 'DELETE', `${TRACK}/capacity-units/${id}`)
    for (const id of seeded.types) await call(page, 'DELETE', `${API}/api/taisan/v1/asset-types/${id}`)
    await page.close()
  })

  test('MISA-01: Quy định bảo dưỡng - Loại tài sản chỉ liệt kê loại quản lý theo Mã; Nội dung bắt buộc', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await openQuyDinhForm(page)
    const dlg = page.getByTestId('dlg_quy_dinh_bao_duong')

    await page.getByTestId('cbx_loai_tai_san').click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    const popover = page.locator('table').last()
    await expect(popover.locator('tbody tr').filter({ hasText: codeType.name }).first()).toBeVisible({ timeout: 15_000 })
    await expect(popover.locator('tbody tr').filter({ hasText: qtyType.name })).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Nội dung bắt buộc: lưu trống báo đúng câu của MISA
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toContainText('Nội dung bảo dưỡng không được để trống.')
    expect(errors).toEqual([])
  })

  test('MISA-02: Quy định - Xác định/Thời điểm/Lặp lại theo đúng lựa chọn MISA; Một lần KHÔNG có "Bảo dưỡng lặp lại theo"', async ({ page }) => {
    await openQuyDinhForm(page)
    const dlg = page.getByTestId('dlg_quy_dinh_bao_duong')

    expect(await optionNames(page, 'sel_qd_xac_dinh')).toEqual(['Theo thời gian', 'Theo công suất', 'Linh hoạt theo thời gian và công suất'])
    expect(await optionNames(page, 'sel_qd_thoi_diem')).toEqual(['Ngày tự chọn', 'Sau ngày mua', 'Sau ngày bắt đầu sử dụng', 'Sau ngày cho thuê', 'Sau ngày cho mượn'])

    // Mặc định Một lần + Theo thời gian: không có "Bảo dưỡng lặp lại theo"
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toHaveCount(0)
    await dlg.getByTestId('radio_qd_tan_suat_PERIODIC').click()
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toBeVisible()
    expect(await optionNames(page, 'sel_qd_lap_lai_theo')).toEqual(['Tháng', 'Quý', '6 Tháng', 'Năm', 'Tùy chọn'])
    await selectOption(page, 'sel_qd_lap_lai_theo', 'Tùy chọn')
    await expect(dlg.getByTestId('inp_qd_chu_ky_so')).toBeVisible()
    await dlg.getByTestId('sel_qd_chu_ky_don_vi').click()
    expect((await page.getByRole('option').allInnerTexts()).map(s => s.trim())).toEqual(['Ngày', 'Tuần', 'Tháng', 'Quý', 'Năm'])
    await page.keyboard.press('Escape')
    // Quay lại Một lần: ô lặp lại biến mất
    await dlg.getByTestId('radio_qd_tan_suat_ONCE').click()
    await expect(dlg.getByTestId('sel_qd_lap_lai_theo')).toHaveCount(0)

    // Mốc "Sau ngày ..." có ô số ngày + chữ Ngày; "Ngày tự chọn" có ô ngày
    await selectOption(page, 'sel_qd_thoi_diem', 'Sau ngày mua')
    await expect(dlg.getByTestId('inp_qd_so_ngay')).toBeVisible()
    await selectOption(page, 'sel_qd_thoi_diem', 'Sau ngày cho mượn')
    await expect(dlg.getByTestId('inp_qd_so_ngay')).toBeVisible()
    await selectOption(page, 'sel_qd_thoi_diem', 'Ngày tự chọn')
    await expect(dlg.getByTestId('dp_qd_thoi_diem')).toBeVisible()
    await expect(dlg.getByTestId('inp_qd_so_ngay')).toHaveCount(0)

    // Theo công suất: có đơn vị đo + công suất, KHÔNG có Thời điểm bảo dưỡng
    await selectOption(page, 'sel_qd_xac_dinh', 'Theo công suất')
    await expect(dlg.getByTestId('cmb_qd_don_vi_do_cong_suat')).toBeVisible()
    await expect(dlg.getByTestId('inp_qd_cong_suat_bat_dau')).toBeVisible()
    await expect(dlg.getByTestId('sel_qd_thoi_diem')).toHaveCount(0)
    // Linh hoạt: có cả hai nhóm
    await selectOption(page, 'sel_qd_xac_dinh', 'Linh hoạt theo thời gian và công suất')
    await expect(dlg.getByTestId('sel_qd_thoi_diem')).toBeVisible()
    await expect(dlg.getByTestId('cmb_qd_don_vi_do_cong_suat')).toBeVisible()
  })

  test('MISA-03: Quy định - lưu rồi hiện đúng cột (Thời điểm, Lặp lại theo, Công suất) ở danh sách; sửa lại giữ giá trị', async ({ page }) => {
    await openQuyDinhForm(page)
    const dlg = page.getByTestId('dlg_quy_dinh_bao_duong')
    await pickCombo(page, 'cbx_loai_tai_san', codeType.name)
    await dlg.getByTestId('ta_qd_noi_dung').fill(runCode('ND'))
    await dlg.getByTestId('radio_qd_tan_suat_PERIODIC').click()
    await selectOption(page, 'sel_qd_xac_dinh', 'Theo thời gian')
    await selectOption(page, 'sel_qd_thoi_diem', 'Sau ngày mua')
    await dlg.getByTestId('inp_qd_so_ngay').fill('5')
    await selectOption(page, 'sel_qd_lap_lai_theo', 'Quý')

    const resp = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('maintenance-rules'), { timeout: 20_000 })
    await dlg.getByTestId('btn_luu').click()
    const created = await resp
    expect(created.status()).toBeLessThan(400)
    seeded.rules.push((await created.json()).data.id)
    await expect(toast(page).filter({ hasText: 'Đã lưu quy định bảo dưỡng' })).toBeVisible({ timeout: 20_000 })

    const row = page.getByTestId('row_quy_dinh_bao_duong').filter({ hasText: codeType.name })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await expect(row).toContainText('Sau ngày mua 5 ngày')
    await expect(row).toContainText('Quý')
    await expect(row).toContainText('Định kỳ')

    // Sửa: mở lại thấy đúng giá trị
    await row.hover()
    await row.getByTestId('btn_sua_quy_dinh').click()
    const edit = page.getByTestId('dlg_quy_dinh_bao_duong')
    // Sửa quy định: Loại tài sản bị khóa (không đổi loại), không có nút "…"
    await expect(edit.getByText(codeType.name).first()).toBeVisible()
    await edit.getByTestId('cbx_loai_tai_san').click({ force: true })
    await page.waitForTimeout(500)
    await expect(page.locator('table').filter({ has: page.getByText('Mã loại tài sản') }), 'bấm vào ô Loại tài sản không mở danh sách chọn').toHaveCount(0)
    await expect(edit.getByTestId('inp_qd_so_ngay')).toHaveValue('5')
    await expect(edit.getByTestId('sel_qd_thoi_diem')).toContainText('Sau ngày mua')
    await expect(edit.getByTestId('sel_qd_lap_lai_theo')).toContainText('Quý')
    await edit.getByTestId('btn_huy').click()
  })

  test('MISA-04: Thiết lập đo công suất - chỉ loại theo Mã; bỏ tick thì "Bắt đầu cập nhật từ"/"Nhắc lại theo" bị khóa; lựa chọn đúng MISA', async ({ page }) => {
    await openCongSuatForm(page)
    const dlg = page.getByTestId('dlg_thiet_lap_do_cong_suat')

    await page.getByTestId('cbx_loai_tai_san').click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    const popover = page.locator('table').last()
    await expect(popover.locator('tbody tr').filter({ hasText: qtyType.name })).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Bỏ tick (mặc định): 2 ô khóa, không ẩn
    await expect(dlg.getByTestId('chk_nhac_lich_dinh_ky')).not.toBeChecked()
    await expect(dlg.getByTestId('sel_bat_dau_cap_nhat')).toBeDisabled()
    await expect(dlg.getByTestId('sel_nhac_lai_theo')).toBeDisabled()
    // Tick: mở khóa; đúng danh sách lựa chọn
    await dlg.getByTestId('chk_nhac_lich_dinh_ky').click()
    await expect(dlg.getByTestId('sel_bat_dau_cap_nhat')).toBeEnabled()
    await expect(dlg.getByTestId('sel_nhac_lai_theo')).toBeEnabled()
    expect(await optionNames(page, 'sel_bat_dau_cap_nhat')).toEqual(['Ngày tùy chọn', 'Ngày mua', 'Ngày đưa vào sử dụng'])
    expect(await optionNames(page, 'sel_nhac_lai_theo')).toEqual(['Tuần', 'Tháng', 'Quý', '6 Tháng', 'Năm', 'Tùy chọn'])
    // Ngày tùy chọn có ô ngày; Ngày mua thì không
    await expect(dlg.getByTestId('dp_ngay_bat_dau')).toBeVisible()
    await selectOption(page, 'sel_bat_dau_cap_nhat', 'Ngày mua')
    await expect(dlg.getByTestId('dp_ngay_bat_dau')).toHaveCount(0)
    // Tùy chọn: số + đơn vị
    await selectOption(page, 'sel_nhac_lai_theo', 'Tùy chọn')
    await expect(dlg.getByTestId('inp_chu_ky_so')).toBeVisible()
    await dlg.getByTestId('sel_chu_ky_don_vi').click()
    expect((await page.getByRole('option').allInnerTexts()).map(s => s.trim())).toEqual(['Ngày', 'Tuần', 'Tháng', 'Quý', 'Năm'])
    await page.keyboard.press('Escape')
    await dlg.getByTestId('chk_nhac_lich_dinh_ky').click()
    await expect(dlg.getByTestId('sel_nhac_lai_theo')).toBeDisabled()
  })

  test('MISA-05: Sửa thiết lập công suất hiện hộp "Có áp dụng với những tài sản đã được cập nhật công suất không?" (Không/Có); thêm mới thì không hỏi', async ({ page }) => {
    await openCongSuatForm(page)
    let dlg = page.getByTestId('dlg_thiet_lap_do_cong_suat')
    await pickCombo(page, 'cbx_loai_tai_san', codeType.name)
    await pickCombo(page, 'cbx_dv_cong_suat', unit.name)
    await dlg.getByTestId('chk_nhac_lich_dinh_ky').click()
    await selectOption(page, 'sel_nhac_lai_theo', 'Tháng')

    // Thêm mới: lưu thẳng, không hỏi
    const created = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('capacity-settings'), { timeout: 20_000 })
    await dlg.getByTestId('btn_luu').click()
    const createdRes = await created
    expect(createdRes.status()).toBeLessThan(400)
    seeded.settings.push((await createdRes.json()).data.id)
    await expect(page.getByText('Có áp dụng với những tài sản đã được cập nhật công suất không?')).toHaveCount(0)
    await expect(toast(page).filter({ hasText: 'Đã thêm thiết lập đo công suất' })).toBeVisible({ timeout: 20_000 })

    // Sửa: lưu → hộp xác nhận
    const row = page.getByTestId('row_thiet_lap_cong_suat').filter({ hasText: codeType.name })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await expect(row).toContainText('Tháng')
    await row.hover()
    await row.getByTestId('btn_sua_thiet_lap').click()
    dlg = page.getByTestId('dlg_thiet_lap_do_cong_suat')
    await expect(dlg).toBeVisible()
    await selectOption(page, 'sel_nhac_lai_theo', 'Quý')
    await dlg.getByTestId('btn_luu').click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible({ timeout: 10_000 })
    await expect(confirm).toContainText('AMIS Tài sản')
    await expect(confirm).toContainText('Có áp dụng với những tài sản đã được cập nhật công suất không?')
    const put = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('capacity-settings'), { timeout: 20_000 })
    await confirm.getByRole('button', { name: 'Không', exact: true }).click()
    const putRes = await put
    expect(putRes.status()).toBeLessThan(400)
    expect(JSON.parse(putRes.request().postData() ?? '{}').applyToUpdatedAssets).toBe(false)
    await expect(toast(page).filter({ hasText: 'Đã cập nhật thiết lập đo công suất' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_thiet_lap_cong_suat').filter({ hasText: codeType.name })).toContainText('Quý', { timeout: 20_000 })

    // Chọn "Có" → applyToUpdatedAssets = true
    await page.getByTestId('row_thiet_lap_cong_suat').filter({ hasText: codeType.name }).hover()
    await page.getByTestId('row_thiet_lap_cong_suat').filter({ hasText: codeType.name }).getByTestId('btn_sua_thiet_lap').click()
    await selectOption(page, 'sel_nhac_lai_theo', 'Năm')
    await page.getByTestId('dlg_thiet_lap_do_cong_suat').getByTestId('btn_luu').click()
    const put2 = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('capacity-settings'), { timeout: 20_000 })
    await page.getByRole('alertdialog').getByRole('button', { name: 'Có', exact: true }).click()
    expect(JSON.parse((await put2).request().postData() ?? '{}').applyToUpdatedAssets).toBe(true)
  })
})

test.describe('Thiết lập nhắc hạn bảo dưỡng của từng người dùng', () => {
  test('MISA-06: lưu 4 field của riêng người dùng (không còn thiết lập chung domain), mở lại giữ giá trị; email bắt buộc khi bật Email cá nhân', async ({ page }) => {
    await gotoBaoTri(page, 'can-bao-duong')
    // Khởi đầu xác định: đưa thiết lập của người dùng về mặc định (không phụ thuộc lần chạy trước có dọn được hay không)
    const reset = await call(page, 'PUT', `${TRACK}/reminder-settings`, { daysBeforeDue: 0, notifyInApp: false, notifyEmail: false, notificationEmail: null })
    expect(reset.ok, JSON.stringify(reset.body)).toBeTruthy()
    await page.reload()
    await page.getByTestId('tab_can-bao-duong').click()
    await page.getByTestId('btn_thiet_lap_nhac_han').click()
    const dlg = page.getByTestId('dlg_thiet_lap_nhac_han_bao_duong')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg).toContainText('Gửi thông báo qua quả chuông')
    await expect(dlg).toContainText('Email cá nhân')

    // Bật Email cá nhân mà chưa nhập email → báo lỗi, không gọi API
    await dlg.getByTestId('inp_so_ngay_nhac_truoc').fill('7')
    await dlg.getByTestId('chk_nhac_qua_email').click()
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toContainText('Vui lòng nhập email nhận thông báo')

    await dlg.getByTestId('inp_email_nhan_thong_bao').fill('e2e.nhac.han@example.com')
    const put = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('reminder-settings'), { timeout: 20_000 })
    await dlg.getByTestId('btn_luu').click()
    const res = await put
    expect(res.status()).toBeLessThan(400)
    const body = JSON.parse(res.request().postData() ?? '{}')
    expect(Object.keys(body).sort()).toEqual(['daysBeforeDue', 'notificationEmail', 'notifyEmail', 'notifyInApp'])
    expect(body).toMatchObject({ daysBeforeDue: 7, notifyEmail: true, notificationEmail: 'e2e.nhac.han@example.com' })
    await expect(toast(page).filter({ hasText: 'Đã lưu thiết lập nhắc hạn bảo dưỡng' })).toBeVisible({ timeout: 20_000 })

    // Mở lại: giữ đúng giá trị của riêng mình
    await page.reload()
    await page.getByTestId('tab_can-bao-duong').click()
    await page.getByTestId('btn_thiet_lap_nhac_han').click()
    const again = page.getByTestId('dlg_thiet_lap_nhac_han_bao_duong')
    await expect(again.getByTestId('inp_so_ngay_nhac_truoc')).toHaveValue('7')
    await expect(again.getByTestId('inp_email_nhan_thong_bao')).toHaveValue('e2e.nhac.han@example.com')

    // Dọn: về mặc định (tắt email, 0 ngày)
    await again.getByTestId('inp_so_ngay_nhac_truoc').fill('0')
    await again.getByTestId('chk_nhac_qua_email').click()
    await again.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã lưu thiết lập nhắc hạn bảo dưỡng' }).last()).toBeVisible({ timeout: 20_000 })
  })
})

test.describe('Thông luồng quy định theo loại ↔ form tài sản', () => {
  test('MISA-07: Thêm tài sản chọn Loại có quy định theo loại → bảng Quy định bảo dưỡng có dòng nguồn "Loại tài sản"; sửa dòng rồi Tạo → thành quy định riêng của tài sản', async ({ page }) => {
    // Chuẩn bị: loại tài sản theo Mã + 1 quy định theo loại (qua API)
    await page.goto('/#/tai-san/van-hanh/bao-tri')
    await expect(page.getByText('Bảo dưỡng tài sản').first()).toBeVisible({ timeout: 30_000 })
    const type = await seedType(page, 'TK-CODE', 'DETAIL')
    const content = runCode('THUA-KE')
    const rule = await call<{ id: string }>(page, 'POST', `${TRACK}/maintenance-rules`, {
      name: content, assetTypeId: type.id, maintenanceContent: content, frequency: 'PERIODIC', maintenanceBasis: 'TIME',
      timeBasis: 'PURCHASE_DATE', startAfterDays: 5, repeatCycle: 'QUARTERLY',
    })
    expect(rule.body.success, JSON.stringify(rule.body)).toBeTruthy()
    seeded.rules.push(rule.body.data.id)

    // Thêm tài sản: chọn loại → dòng mặc định thừa kế từ loại
    const assetName = runCode('TK-TS')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await pickAssetTypeByKeyword(page, type.name)
    const table = page.getByTestId('tbl_quy_dinh_bao_duong')
    await expect(table).toContainText(content, { timeout: 20_000 })
    await expect(table).toContainText('Sau ngày mua 5 ngày')
    await expect(table).toContainText('Quý')
    await expect(table).toContainText('Loại tài sản')

    // Điền tối thiểu rồi sửa dòng thừa kế (đổi số ngày) → lưu thành quy định riêng
    await page.getByTestId('inp_assetName').fill(assetName)
    await pickCombo(page, 'cmb_managingDepartmentId')
    await pickCombo(page, 'cmb_responsiblePersonId')
    await pickCombo(page, 'cmb_locationId')
    const row = table.locator('tbody tr').filter({ hasText: content })
    await row.hover()
    await row.getByTestId('btn_sua_qua_trinh_su_dung').click()
    const dlg = page.getByTestId('dlg_tai_san_quy_dinh_bao_duong')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByTestId('inp_qd_so_ngay')).toHaveValue('5')
    await dlg.getByTestId('inp_qd_so_ngay').fill('9')
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden()
    await expect(table).toContainText('Sau ngày mua 9 ngày')
    await expect(table).not.toContainText('Loại tài sản')

    const created = page.waitForResponse(r => r.request().method() === 'POST' && /\/api\/taisan\/v1\/assets$/.test(r.url()), { timeout: 30_000 })
    await page.getByTestId('btn_tao_tai_san').click()
    const res = await created
    expect(res.status(), await res.text()).toBeLessThan(400)
    const sent = JSON.parse(res.request().postData() ?? '{}')
    expect(sent.maintenanceRules).toHaveLength(1)
    expect(sent.maintenanceRules[0]).toMatchObject({ content, timeBasis: 'PURCHASE_DATE', startAfterDays: 9, repeatCycle: 'QUARTERLY' })
    expect(sent.maintenanceRules[0].id, 'dòng thừa kế không gửi id tạm (BE tự sinh)').toBeUndefined()
    await expect(page.getByTestId('inp_assetName')).toBeHidden({ timeout: 25_000 })

    // Mở lại ở chế độ Sửa: quy định riêng của tài sản (nguồn "Tài sản", 9 ngày)
    const created2 = await searchAsset(page, assetName)
    await rowAction(page, created2, 'act_row_sua')
    await expect(page.getByTestId('tbl_quy_dinh_bao_duong')).toContainText('Sau ngày mua 9 ngày', { timeout: 20_000 })
    await expect(page.getByTestId('tbl_quy_dinh_bao_duong')).toContainText('Tài sản')
    await page.getByTestId('btn_huy').click().catch(() => undefined)
    await deleteAssetByName(page, assetName)

    // Dọn dữ liệu của chính case này (describe riêng nên afterAll của nhóm trên không dọn giúp)
    await call(page, 'DELETE', `${TRACK}/maintenance-rules/${rule.body.data.id}`)
    await call(page, 'DELETE', `${API}/api/taisan/v1/asset-types/${type.id}`)
  })
})
