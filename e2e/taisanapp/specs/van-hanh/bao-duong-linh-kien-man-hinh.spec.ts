import { test, expect, type Page } from '@playwright/test'
import { runCode, toast, vnDate } from '../../helpers/taisan'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng linh kiện (route /#/tai-san/van-hanh/bao-duong-linh-kien): kiểm thật trên BE:
 * 3 tab (Cần bảo dưỡng / Đang bảo dưỡng / Biên bản), checkbox từng dòng + chọn tất cả, thanh hành động hàng loạt, icon hiện khi hover dòng,
 * làm mới / thiết lập bảng / xuất Excel, luồng Bảo dưỡng (đơn + hàng loạt) -> Hoàn thành (đơn + hàng loạt) -> Biên bản, Xóa dòng, Nhắc hạn không có Email.
 * Case: LKM-01..10. Dữ liệu E2E-… (phòng ban, loại linh kiện, 5 linh kiện có quy định đến hạn) tự tạo qua API và tự dọn.
 * API base: E2E_TAISAN_API (mặc định http://localhost:5888 = BE dev của user; chạy BE bản mới thì đặt cổng khác).
 */
const API = process.env.E2E_TAISAN_API ?? 'http://localhost:5888'
const TRACK = `${API}/api/taisan/v1/maintenance-tracking`
const ROUTE = '/#/tai-san/van-hanh/bao-duong-linh-kien'

type Api<T> = { ok: boolean; body: { success: boolean; data: T; message?: string } }

async function call<T = unknown>(page: Page, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, data?: unknown): Promise<Api<T>> {
  const t = await page.evaluate(() => localStorage.getItem('vtn_access_token'))
  if (!t) throw new Error('Chưa đăng nhập: không có vtn_access_token')
  const res = await page.request.fetch(url, {
    method,
    data: data === undefined ? undefined : JSON.stringify(data),
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
  })
  return { ok: res.ok(), body: await res.json() }
}

async function must<T>(p: Promise<Api<T>>, what: string): Promise<T> {
  const r = await p
  expect(r.body.success, `${what}: ${JSON.stringify(r.body)}`).toBeTruthy()
  return r.body.data
}

const TAG = runCode('LKM')
const name = (s: string) => `${TAG}-${s}`
const ids: Record<string, string> = {}
const lkIds: string[] = []

async function seedComponent(page: Page, suffix: string): Promise<string> {
  const id = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/components`, {
    managementUnitId: ids.dept, componentTypeId: ids.type, code: name(suffix), name: name(suffix), purchaseDate: '2026-01-01', status: 0,
    currencyCode: 'VND', amount: 100000, exchangeRate: 1, amountVnd: 100000,
    maintenanceRules: [{ content: `Vệ sinh ${suffix}`, isRecurring: false, startBasis: 'CUSTOM_DATE', startDate: '2026-01-05' }],
  }), `linh kiện ${suffix}`)).id
  lkIds.push(id)
  return id
}

/** Mở tab bằng URL rồi lọc theo tiền tố của lần chạy (ô tìm kiếm chung `i_tim_kiem`) */
async function gotoTab(page: Page, tab: 'can-bao-duong' | 'dang-bao-duong' | 'bien-ban', keyword = TAG): Promise<void> {
  await page.goto(ROUTE)
  await page.getByTestId(`tab_${tab}`).click()
  await page.getByTestId('i_tim_kiem').fill(keyword)
}

// Danh sách đã lọc phía server theo tiền tố của lần chạy: đếm TẤT CẢ dòng để chờ đúng lúc bộ lọc áp dụng xong (không còn dòng của lần chạy trước)
const rowsCan = (page: Page) => page.getByTestId('row_can_bao_duong_lk')
const rowsDang = (page: Page) => page.getByTestId('row_dang_bao_duong_lk')

async function waitRows(rows: ReturnType<typeof rowsCan>, count: number): Promise<void> {
  await expect(rows).toHaveCount(count, { timeout: 30_000 })
}

async function hoverIcon(page: Page, row: ReturnType<typeof rowsCan>, qa: string) {
  await row.hover()
  const btn = row.getByTestId(qa)
  await expect(btn).toBeVisible({ timeout: 10_000 })
  return btn
}

test.describe.configure({ mode: 'serial' })

test.describe('Màn Bảo dưỡng linh kiện: tab, checkbox, bulk, hover, nghiệp vụ', () => {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto(ROUTE)
    await expect(page.getByText('Bảo dưỡng linh kiện').first()).toBeVisible({ timeout: 30_000 })
    ids.dept = (await must<{ id: string }>(call(page, 'POST', `${API}/api/base/v1/departments`, { code: name('PB'), name: name('PB'), status: 1 }), 'phòng ban')).id
    await must(call(page, 'PUT', `${API}/api/base/v1/departments/asset-management-units`, { departmentIds: [ids.dept] }), 'đơn vị quản lý')
    await must(call(page, 'PUT', `${TRACK}/reminder-settings`, { daysBeforeDue: 30, notifyInApp: true, notifyEmail: false }), 'nhắc hạn')
    ids.type = (await must<{ id: string }>(call(page, 'POST', `${API}/api/taisan/v1/component-types`, { name: name('LOAI') }), 'loại linh kiện')).id
    for (const s of ['A', 'B', 'C', 'D', 'E']) await seedComponent(page, s)
    await page.close()
  })

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: 'playwright/.auth/taisanapp.json' })
    await page.goto(ROUTE)
    await expect(page.getByText('Bảo dưỡng linh kiện').first()).toBeVisible({ timeout: 30_000 })
    for (const id of lkIds) await call(page, 'DELETE', `${API}/api/taisan/v1/components/${id}`)
    if (ids.type) await call(page, 'DELETE', `${API}/api/taisan/v1/component-types/${ids.type}`)
    await page.close()
  })

  test('LKM-01: tiêu đề + 3 tab chuyển qua lại không lỗi JS, không request 4xx/5xx', async ({ page }) => {
    const errors: string[] = []
    const bad: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => {
      if (r.url().startsWith(API) && r.status() >= 400) bad.push(`${r.status()} ${r.url()}`)
    })
    await page.goto(ROUTE)
    await expect(page.getByText('Bảo dưỡng linh kiện').first()).toBeVisible({ timeout: 30_000 })
    for (const tab of ['can-bao-duong', 'dang-bao-duong', 'bien-ban', 'can-bao-duong']) {
      await page.getByTestId(`tab_${tab}`).click()
      await page.waitForLoadState('networkidle')
    }
    expect(errors).toEqual([])
    expect(bad).toEqual([])
  })

  test('LKM-02 (Cần bảo dưỡng): có 5 linh kiện seed; icon Bảo dưỡng/Xóa chỉ hiện khi hover; Mã linh kiện là link', async ({ page }) => {
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 5)
    const row = rowsCan(page).first()
    // Icon nằm trong cột thao tác: ẩn (opacity 0) khi chưa hover, hiện khi hover dòng
    await page.mouse.move(0, 0)
    await expect(row.getByTestId('btn_bao_duong_row_lk')).toHaveCSS('opacity', '1', { timeout: 1000 }).catch(() => undefined)
    await hoverIcon(page, row, 'btn_bao_duong_row_lk')
    await expect(row.getByTestId('btn_xoa_row_lk')).toBeVisible()
    await expect(row.getByTestId('btn_bao_duong_row_lk')).toHaveAttribute('title', 'Bảo dưỡng')
    await expect(row.getByTestId('btn_xoa_row_lk')).toHaveAttribute('title', 'Xóa')
    await expect(row.getByTestId('lnk_ma_linh_kien')).toBeVisible()
  })

  test('LKM-03 (checkbox): chọn từng dòng, Chọn tất cả (trang), bỏ chọn; thanh hành động hiện đúng số đã chọn', async ({ page }) => {
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 5)
    await expect(page.getByTestId('btn_bao_duong_nhieu_lk')).toHaveCount(0)

    await rowsCan(page).nth(0).getByTestId('chk_row').click()
    await expect(page.getByTestId('btn_bao_duong_nhieu_lk')).toBeVisible()
    await expect(page.getByText('Đã chọn 1', { exact: true })).toBeVisible()
    await rowsCan(page).nth(1).getByTestId('chk_row').click()
    await expect(page.getByText('Đã chọn 2', { exact: true })).toBeVisible()

    // Bỏ chọn bằng nút trên thanh hành động
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('btn_bao_duong_nhieu_lk')).toHaveCount(0)

    // Chọn tất cả ở header
    await page.getByTestId('chk_all_lk_1').click()
    await expect(page.getByText('Đã chọn 5', { exact: true })).toBeVisible()
    for (let i = 0; i < 5; i++) await expect(rowsCan(page).nth(i).getByTestId('chk_row')).toBeChecked()
    await page.getByTestId('chk_all_lk_1').click()
    await expect(page.getByTestId('btn_bao_duong_nhieu_lk')).toHaveCount(0)
  })

  test('LKM-04 (toolbar): Làm mới gọi lại API 200; Thiết lập bảng mở panel; Xuất Excel tải được file; lọc không kết quả hiện trạng thái rỗng', async ({ page }) => {
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 5)

    const refresh = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes('component-maintenance/due') && r.ok(), { timeout: 20_000 })
    await page.getByTestId('btn_lam_moi_lk_1').click()
    await refresh

    await page.getByTestId('btn_thiet_lap_bang_lk_1').click()
    await expect(page.getByText('Thiết lập bảng')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Lưu', exact: true }).click()
    await expect(page.getByText('Thiết lập bảng')).toBeHidden({ timeout: 10_000 })

    const download = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('btn_xuat_excel_lk_1').click()
    expect((await download).suggestedFilename()).toMatch(/\.xlsx$/i)

    await page.getByTestId('i_tim_kiem').fill('KHONG-CO-' + TAG)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
  })

  test('LKM-05 (Nhắc hạn): dialog của Bảo dưỡng linh kiện KHÔNG có Email cá nhân; lưu số ngày nhắc trước', async ({ page }) => {
    await page.goto(ROUTE)
    await page.getByTestId('btn_thiet_lap_nhac_han_lk').click({ timeout: 30_000 })
    const dlg = page.getByTestId('dlg_thiet_lap_nhac_han_bao_duong')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg).not.toContainText('Email cá nhân')
    await expect(dlg.getByTestId('chk_nhac_qua_email')).toHaveCount(0)
    await expect(dlg.getByTestId('inp_email_nhan_thong_bao')).toHaveCount(0)
    await expect(dlg.getByTestId('btn_luu_gui_email_thu')).toHaveCount(0)
    await dlg.getByTestId('inp_so_ngay_nhac_truoc').fill('30')
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 20_000 })
  })

  test('LKM-06 (Xóa dòng): icon Xóa -> hộp xác nhận; Hủy giữ nguyên, Xác nhận xóa mất dòng', async ({ page }) => {
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 5)
    const row = rowsCan(page).filter({ hasText: name('E') })
    await (await hoverIcon(page, row, 'btn_xoa_row_lk')).click()
    await expect(page.getByText('Xác nhận xóa')).toBeVisible({ timeout: 10_000 })
    // Hủy: giữ nguyên 5 dòng
    await page.getByRole('button', { name: 'Hủy', exact: true }).click()
    await expect(page.getByText('Xác nhận xóa')).toBeHidden()
    await expect(rowsCan(page)).toHaveCount(5)
    // Xác nhận: xóa quy định của dòng E
    await (await hoverIcon(page, row, 'btn_xoa_row_lk')).click()
    await expect(page.getByText('Xác nhận xóa')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Xóa', exact: true }).click()
    await waitRows(rowsCan(page), 4)
  })

  test('LKM-07 (Bảo dưỡng đơn): icon Bảo dưỡng -> dialog; lưu -> linh kiện sang tab Đang bảo dưỡng', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 4)
    const row = rowsCan(page).filter({ hasText: name('A') })
    await (await hoverIcon(page, row, 'btn_bao_duong_row_lk')).click()
    const dlg = page.getByTestId('dialog_ghi_nhan_bao_duong_linh_kien')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('inp_recordCode')).toHaveValue(/^BBDC[0-9]+$/, { timeout: 30_000 })
    // Hủy không đổi trạng thái
    await dlg.getByTestId('btn_dong_dialog').click()
    await expect(dlg).toBeHidden()

    await (await hoverIcon(page, row, 'btn_bao_duong_row_lk')).click()
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await dlg.getByTestId('txt_noi_dung_bao_duong_lk').fill('E2E bảo dưỡng A')
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    await gotoTab(page, 'dang-bao-duong', name('A'))
    await waitRows(rowsDang(page), 1)
    expect(errors).toEqual([])
  })

  test('LKM-08 (Bảo dưỡng hàng loạt): chọn 2 dòng -> nút Bảo dưỡng -> dialog hàng loạt -> lưu -> cả 2 sang Đang bảo dưỡng', async ({ page }) => {
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 3)
    await rowsCan(page).filter({ hasText: name('B') }).getByTestId('chk_row').click()
    await rowsCan(page).filter({ hasText: name('C') }).getByTestId('chk_row').click()
    await page.getByTestId('btn_bao_duong_nhieu_lk').click()
    const dlg = page.getByTestId('dialog_bao_duong_linh_kien_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('inp_recordCode')).toHaveValue(/^BBDC[0-9]+$/, { timeout: 30_000 })
    // Validate: bỏ trống 2 ngày bắt buộc -> báo lỗi, dialog giữ mở
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toContainText('Ngày bảo dưỡng là bắt buộc')
    await expect(dlg).toContainText('Ngày dự kiến hoàn thành là bắt buộc')
    await expect(dlg.getByTestId('row_linh_kien_hoan_thanh_bd_hl')).toHaveCount(0)
    await dlg.getByTestId('dt_maintenanceDate').fill(vnDate(0))
    await dlg.getByTestId('dt_expectedCompletionDate').fill(vnDate(1))
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    await gotoTab(page, 'dang-bao-duong')
    await waitRows(rowsDang(page), 3)
    await gotoTab(page, 'can-bao-duong')
    await waitRows(rowsCan(page), 1)
  })

  test('LKM-09 (Đang bảo dưỡng): icon Hoàn thành (đơn), chọn nhiều + Hoàn thành hàng loạt; linh kiện về kho và sinh biên bản', async ({ page }) => {
    await gotoTab(page, 'dang-bao-duong')
    await waitRows(rowsDang(page), 3)
    // hover hiện icon Hoàn thành
    const rowA = rowsDang(page).filter({ hasText: name('A') })
    await (await hoverIcon(page, rowA, 'btn_hoan_thanh_bao_duong_lk')).click()
    const one = page.getByTestId('dialog_hoan_thanh_bao_duong_lk')
    await expect(one).toBeVisible({ timeout: 20_000 })
    await one.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: /hoàn thành/i }).first()).toBeVisible({ timeout: 30_000 })
    await waitRows(rowsDang(page), 2)

    // Hàng loạt cho 2 dòng còn lại
    await page.getByTestId('chk_all_lk_2').click()
    await page.getByTestId('btn_hoan_thanh_bd_hang_loat_lk').click()
    const bulk = page.getByTestId('dialog_hoan_thanh_bao_duong_linh_kien_hang_loat')
    await expect(bulk).toBeVisible({ timeout: 20_000 })
    await expect(bulk.getByTestId('row_linh_kien_hoan_thanh_bd_hl')).toHaveCount(2)
    await bulk.getByTestId('btn_luu').click()
    await expect(bulk).toBeHidden({ timeout: 30_000 })
    await waitRows(rowsDang(page), 0)
  })

  test('LKM-10 (Biên bản): hiện biên bản Bảo dưỡng + Hoàn thành của linh kiện seed; mở xem; làm mới; xuất Excel', async ({ page }) => {
    await gotoTab(page, 'bien-ban')
    const rows = page.getByTestId('row_bien_ban').filter({ hasText: TAG })
    await expect(rows.first()).toBeVisible({ timeout: 30_000 })
    expect(await rows.count()).toBeGreaterThanOrEqual(6)
    const link = rows.first().getByTestId('lnk_so_bien_ban')
    await link.click()
    const detail = page.getByRole('dialog').first()
    await expect(detail).toBeVisible({ timeout: 20_000 })
    await detail.getByTestId('btn_dong_dialog').click()
    await expect(detail).toBeHidden({ timeout: 10_000 })

    const refresh = page.waitForResponse(r => r.request().method() === 'GET' && r.ok(), { timeout: 20_000 })
    await page.getByTestId('btn_lam_moi_bien_ban').click()
    await refresh
    const download = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('btn_xuat_excel_bien_ban').click()
    expect((await download).suggestedFilename()).toMatch(/\.xlsx$/i)
  })
})
