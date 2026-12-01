import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, openAddDialog, pickAssetType, pickCombo, runCode, submitCreate } from '../../helpers/taisan'

/**
 * TaiSanApp > Việc cần làm > tab "Báo hỏng" > nút "Thêm mới" - chạy với BE THẬT (không mock).
 * Tài liệu: docs/Nang-cap/nc-viec-can-lam-tab-bao-hong-them-moi-2026-10-17.md.
 *
 * Dữ liệu tự dựng và tự dọn (tiền tố E2E-<runId>): tạo tài sản (UI) -> cấp phát cho nhân viên hiện tại (API) -> thao tác trên UI -> kiểm kết quả bằng API.
 * Biến môi trường: E2E_TAISAN_API_URL = địa chỉ BE mà FE đang trỏ tới (mặc định http://localhost:5809); E2E_STATE_FILE (tùy chọn, gỡ lỗi) = file lưu tiền đề giữa các lần chạy.
 * Bẫy đã gặp: (1) /employees/me báo "Không tìm thấy nhân viên" với tài khoản E2E -> lấy nhân viên đầu danh sách; (2) từ khóa danh sách yêu cầu khớp MÃ tài sản, không khớp tên; (3) quy trình duyệt ASSET_REQUEST dùng chung có thể bị spec khác xóa giữa chừng -> đảm bảo lại trước mỗi lần tạo yêu cầu.
 */
const ROUTE = '/#/tai-san/van-hanh/viec-can-lam'
const API = (process.env.E2E_TAISAN_API_URL ?? 'http://localhost:5809').replace(/\/$/, '')

// Giá trị enum BE (số)
const ALLOCATE = 0
const SCOPE_EMPLOYEE = 0
const REPORT_BROKEN = 0
const WORKFLOW_ASSET_REQUEST = 9
/** Tổng SL tài sản E2E (đủ cho nhiều yêu cầu báo hỏng nối tiếp) */
const TOTAL = 20
/** Gỡ lỗi: lưu dữ liệu tiền đề để chạy lại từng test mà không dựng lại tài sản */
const STATE_FILE = process.env.E2E_STATE_FILE
const STATUS_IN_USE = 1
const STATUS_PENDING_BROKEN = 9

interface Envelope<T> {
  success: boolean
  message?: string
  data?: T
}

interface StatusQty {
  status: number
  quantity: number
}

async function api<T>(page: Page, method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<Envelope<T>> {
  const auth = await page.evaluate(() => {
    const token = localStorage.getItem('vtn_access_token') ?? ''
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { DomainId?: string }
    return { token, domainId: payload.DomainId ?? '' }
  })
  const res = await page.request.fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${auth.token}`, 'X-Domain-Id': auth.domainId, 'Content-Type': 'application/json' },
    data: body === undefined ? undefined : JSON.stringify(body),
  })
  return (await res.json()) as Envelope<T>
}

/** Số lượng theo tình trạng của tài sản (qua API) */
async function statusQty(page: Page, assetId: string): Promise<Record<number, number>> {
  const d = await api<{ status: number; quantity: number; statusQuantities?: StatusQty[] }>(page, 'GET', `/api/taisan/v1/assets/${assetId}`)
  expect(d.success, d.message).toBe(true)
  const groups = d.data!.statusQuantities && d.data!.statusQuantities.length > 0 ? d.data!.statusQuantities : [{ status: d.data!.status, quantity: d.data!.quantity }]
  return Object.fromEntries(groups.map(g => [g.status, g.quantity]))
}

const STATUS_BROKEN = 8
const STATUS_REJECTED = 6

/** Tạo + gửi 1 yêu cầu báo hỏng (API, nhanh) cho tài sản E2E: dùng để dựng dữ liệu cho các thao tác trên dòng / hàng loạt */
const extraWorkflowIds: string[] = []

async function seedRequest(page: Page, assetId: string, employeeId: string, quantity: number, tag: string): Promise<{ id: string; code: string }> {
  const wf = await ensureWorkflow(page)
  if (wf) extraWorkflowIds.push(wf)
  const detail = await api<{ locationId?: string }>(page, 'GET', `/api/taisan/v1/assets/${assetId}`)
  const created = await api<{ id: string; requestCode: string }>(page, 'POST', '/api/taisan/v1/asset-requests', {
    requestType: REPORT_BROKEN, source: 0, requesterId: employeeId, content: `E2E báo hỏng ${tag}`,
    items: [{ assetId, quantity, lot: { status: STATUS_IN_USE, employeeId, departmentId: null, locationId: detail.data?.locationId ?? null } }],
  })
  expect(created.success, created.message).toBe(true)
  const submitted = await api(page, 'POST', `/api/taisan/v1/asset-requests/${created.data!.id}/submit`)
  expect(submitted.success, submitted.message).toBe(true)
  return { id: created.data!.id, code: created.data!.requestCode }
}

/** Dòng của yêu cầu `code` trên tab Báo hỏng (tìm theo mã) */
async function rowOf(page: Page, code: string) {
  await page.getByTestId('i_tim_kiem').fill(code)
  const row = page.getByTestId('row_viec_can_lam').filter({ hasText: code })
  await expect(row).toHaveCount(1, { timeout: 25_000 })
  return row
}

/** Yêu cầu đã xử lý xong: Đánh dấu hỏng đóng (COMPLETED); Sửa chữa / Thanh lý trừ SL còn lại về 0 */
async function isClosed(page: Page, id: string): Promise<boolean> {
  const r = await api<{ status: number; remainingQuantity: number }>(page, 'GET', `/api/taisan/v1/asset-requests/${id}`)
  return r.data?.status === 5 || r.data?.remainingQuantity === 0
}

/** Trạng thái yêu cầu (RequestStatus: 5 = COMPLETED, 6 = REJECTED) */
async function requestStatus(page: Page, id: string): Promise<number | undefined> {
  const r = await api<{ status: number }>(page, 'GET', `/api/taisan/v1/asset-requests/${id}`)
  return r.data?.status
}

/** Domain chưa có quy trình duyệt ASSET_REQUEST thì gửi duyệt bị BE chặn (TAISAN_WORKFLOW_CONFIG_NOT_FOUND): tự tạo, trả id để dọn (rỗng = đã có sẵn) */
async function ensureWorkflow(page: Page): Promise<string> {
  const workflows = await api<{ items: Array<{ requestType: number; isDefault: boolean }> }>(page, 'GET', '/api/taisan/v1/workflow-configs?limit=100')
  const hasDefault = (workflows.data?.items ?? []).some(w => w.requestType === WORKFLOW_ASSET_REQUEST && w.isDefault)
  if (hasDefault) return ''
  const wf = await api<{ id: string }>(page, 'POST', '/api/taisan/v1/workflow-configs', {
    requestType: WORKFLOW_ASSET_REQUEST, configName: runCode('QUY-TRINH'), isDefault: true, slaHours: 24,
    approvalSteps: [{ stepOrder: 1, stepName: 'E2E duyệt', approverRoles: [] }],
  })
  expect(wf.success, wf.message).toBe(true)
  return wf.data!.id
}

/** Dọn mọi yêu cầu báo hỏng của tài sản E2E `assetId`: nháp -> xóa; còn mở -> từ chối (trả tài sản về tình trạng cũ) */
async function cleanupRequests(page: Page, assetId: string): Promise<void> {
  // Danh sách yêu cầu khớp từ khóa theo MÃ tài sản (không khớp tên tài sản)
  const detail = await api<{ assetCode: string }>(page, 'GET', `/api/taisan/v1/assets/${assetId}`)
  const list = await api<{ items: Array<{ id: string; status: number }> }>(page, 'GET', `/api/taisan/v1/asset-requests?requestType=${REPORT_BROKEN}&keyword=${encodeURIComponent(detail.data?.assetCode ?? 'khong-co')}&pageSize=100`)
  for (const r of list.data?.items ?? []) {
    if (r.status === 0) await api(page, 'DELETE', `/api/taisan/v1/asset-requests/${r.id}`)
    else if ([1, 2, 3, 4].includes(r.status)) await api(page, 'POST', `/api/taisan/v1/asset-requests/${r.id}/reject`, { reason: 'E2E dọn dữ liệu' })
  }
}

/**
 * Tạo tài sản theo SỐ LƯỢNG qua UI. Chọn Người quản lý TRƯỚC Đơn vị quản lý: chọn người quản lý không có phòng ban sẽ xóa đơn vị quản lý
 * đã chọn (thứ tự mặc định của helper createAsset làm ô này trống khi nhân viên đầu danh sách không thuộc phòng ban nào).
 */
async function createQuantityAsset(page: Page, name: string, quantity: number): Promise<void> {
  // Chọn combobox FK có thể chập chờn khi máy chậm: thử lại tối đa 3 lần (form chưa lưu thì tải lại trang là sạch)
  for (let attempt = 1; ; attempt++) {
    try {
      await createQuantityAssetOnce(page, name, quantity)
      return
    } catch (e) {
      if (attempt >= 3) throw e
      await page.reload()
    }
  }
}

async function createQuantityAssetOnce(page: Page, name: string, quantity: number): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
  await pickAssetType(page, 'quantity')
  await page.getByTestId('inp_assetName').fill(name)
  await pickCombo(page, 'cmb_responsiblePersonId')
  await pickCombo(page, 'cmb_managingDepartmentId')
  await pickCombo(page, 'cmb_locationId')
  await page.getByTestId('inp_quantity').fill(String(quantity))
  await submitCreate(page)
}

async function openTab(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.reload()
  await page.getByTestId('tab_bao_hong').click()
  await expect(page.getByTestId('btn_them_moi')).toBeEnabled({ timeout: 25_000 })
}

test.describe('Việc cần làm - Báo hỏng > Thêm mới (BE thật)', () => {
  test.describe.configure({ mode: 'serial' })

  let assetName = runCode('BAOHONG')
  let assetId = ''
  let assetNameB = runCode('HANGLOAT')
  let assetIdB = ''
  let me = { id: '', code: '', fullName: '' }
  let requestCode = ''
  let requestId = ''
  let workflowId = ''
  /** Yêu cầu còn mở chuyển giữa các test */
  const requestIdsOpen: Array<{ id: string; code: string }> = []

  test('chuẩn bị: tài sản theo SỐ LƯỢNG, cấp phát cho 1 nhân viên', async ({ page }) => {
    if (STATE_FILE && existsSync(STATE_FILE)) {
      const st = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as { assetId: string; assetName: string; assetIdB: string; assetNameB: string; me: typeof me; workflowId: string }
      assetId = st.assetId; me = st.me; workflowId = st.workflowId
      assetName = st.assetName
      assetIdB = st.assetIdB
      assetNameB = st.assetNameB
      await page.goto(ROUTE)
      workflowId = (await ensureWorkflow(page)) || ''
      return
    }
    await createQuantityAsset(page, assetName, TOTAL)
    await createQuantityAsset(page, assetNameB, TOTAL)

    // Tài khoản E2E chưa gắn nhân viên (/employees/me báo "Không tìm thấy nhân viên") -> lấy nhân viên đầu danh sách làm người báo hỏng
    const emps = await api<{ items: Array<{ id: string; employeeCode?: string; code?: string; fullName: string }> }>(page, 'GET', '/api/base/v1/employees?Page=1&PageSize=1')
    expect(emps.success, emps.message).toBe(true)
    const first = emps.data!.items[0]
    me = { id: first.id, code: first.employeeCode ?? first.code ?? '', fullName: first.fullName }

    workflowId = await ensureWorkflow(page)

    const found = await api<{ items: Array<{ id: string }> }>(page, 'GET', `/api/taisan/v1/assets?keyword=${encodeURIComponent(assetName)}&pageSize=5`)
    expect(found.success, found.message).toBe(true)
    assetId = found.data!.items[0].id

    const foundB = await api<{ items: Array<{ id: string }> }>(page, 'GET', `/api/taisan/v1/assets?keyword=${encodeURIComponent(assetNameB)}&pageSize=5`)
    expect(foundB.success, foundB.message).toBe(true)
    assetIdB = foundB.data!.items[0].id
    for (const id of [assetId, assetIdB]) {
      const allocated = await api(page, 'POST', '/api/taisan/v1/allocations', {
        allocationType: ALLOCATE, scope: SCOPE_EMPLOYEE, employeeId: me.id, items: [{ assetId: id, quantity: TOTAL }], autoComplete: true,
      })
      expect(allocated.success, allocated.message).toBe(true)
    }
    expect(await statusQty(page, assetId)).toEqual({ [STATUS_IN_USE]: TOTAL })
    if (STATE_FILE) writeFileSync(STATE_FILE, JSON.stringify({ assetId, assetName, assetIdB, assetNameB, me, workflowId }))
  })

  test('BH-01: Thêm mới - chọn nhân viên + lô, SL hỏng 3 -> Gửi: dòng BHxxxxx hiện, tài sản chỉ chuyển 3 sang Báo hỏng', async ({ page }) => {
    await openTab(page)
    await page.getByTestId('btn_them_moi').click()
    const dlg = page.getByTestId('dlg_bao_hong_them_moi')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByText('Số biên bản')).toHaveCount(0) // báo hỏng KHÔNG có số biên bản

    // Chưa chọn nhân viên: ô Tài sản khóa
    await expect(dlg.getByTestId('btn_chon_tai_san')).toBeDisabled()
    await pickCombo(page, 'sel_nhan_vien_bao_hong', me.code || me.fullName)
    await expect(dlg.getByTestId('btn_chon_tai_san')).toBeEnabled()

    await dlg.getByTestId('btn_chon_tai_san').click()
    const picker = page.getByTestId('dlg_chon_tai_san_bao_hong')
    await expect(picker).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(assetName)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: assetName })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.click()
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(picker).toBeHidden()

    // Khối Thông tin tài sản điền theo lô; theo SỐ LƯỢNG nên ô SL hỏng sửa được
    // (giá trị chỉ-đọc nằm trong ô input, không phải text)
    await expect.poll(async () => dlg.getByTestId('sec_thong_tin_tai_san_bao_hong').locator('input').evaluateAll(els => els.map(e => (e as HTMLInputElement).value))).toContain(assetName)
    await expect(dlg.getByTestId('inp_so_luong_hong')).toBeEnabled()
    await dlg.getByTestId('inp_so_luong_hong').fill(String(TOTAL + 1))
    await dlg.getByTestId('inp_mo_ta_tinh_trang').fill('E2E gãy chân ghế')
    await dlg.getByTestId('btn_gui_bao_hong').click()
    await expect(dlg.getByText(/không được lớn hơn/).first()).toBeVisible()
    await dlg.getByTestId('inp_so_luong_hong').fill('3')
    await page.screenshot({ path: test.info().outputPath('modal-bao-hong.png') })
    await dlg.getByTestId('btn_gui_bao_hong').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    // Dòng mới hiện ở bảng
    await page.getByTestId('i_tim_kiem').fill(assetName)
    const tableRow = page.getByTestId('row_viec_can_lam').filter({ hasText: assetName })
    await expect(tableRow).toHaveCount(1, { timeout: 25_000 })
    requestCode = (await tableRow.locator('td').nth(2).innerText()).trim()
    expect(requestCode).toMatch(/^BH\d+$/)
    await page.screenshot({ path: test.info().outputPath('bang-sau-khi-gui.png') })

    // BE: yêu cầu có SL 3, tài sản chỉ chuyển đúng 3 sang Báo hỏng
    const list = await api<{ items: Array<{ id: string; requestCode: string; quantity: number; status: number; requesterName?: string }> }>(
      page, 'GET', `/api/taisan/v1/asset-requests?requestType=${REPORT_BROKEN}&keyword=${encodeURIComponent(requestCode)}`
    )
    const req = list.data!.items.find(i => i.requestCode === requestCode)!
    requestId = req.id
    expect(req.quantity).toBe(3)
    expect(await statusQty(page, assetId)).toEqual({ [STATUS_IN_USE]: TOTAL - 3, [STATUS_PENDING_BROKEN]: 3 })
  })

  test('BH-02: Từ chối (modal nhỏ) trả đúng 3 về Đang sử dụng', async ({ page }) => {
    await openTab(page)
    await page.getByTestId('i_tim_kiem').fill(requestCode)
    const row = page.getByTestId('row_viec_can_lam').filter({ hasText: requestCode })
    await expect(row).toHaveCount(1, { timeout: 25_000 })
    await row.hover()
    await row.getByTestId('btn_row_tu_choi').click()
    const dlg = page.getByTestId('dlg_tu_choi')
    await expect(dlg).toBeVisible()
    await dlg.getByTestId('ta_ly_do_tu_choi').fill('E2E từ chối')
    await page.screenshot({ path: test.info().outputPath('modal-tu-choi.png') })
    await dlg.getByTestId('btn_tu_choi').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    await expect(page.getByTestId('row_viec_can_lam').filter({ hasText: requestCode })).toHaveCount(0, { timeout: 25_000 })
    expect(await statusQty(page, assetId)).toEqual({ [STATUS_IN_USE]: TOTAL })
    expect(requestId).toBeTruthy()
  })

  test('BH-03: Đánh dấu hỏng 1 dòng (tài sản theo SL -> dialog full màn): yêu cầu đóng, tài sản sang Hỏng', async ({ page }) => {
    await page.goto(ROUTE)
    const r1 = await seedRequest(page, assetId, me.id, 2, 'R1')
    expect(await statusQty(page, assetId)).toEqual({ [STATUS_IN_USE]: TOTAL - 2, [STATUS_PENDING_BROKEN]: 2 })
    await openTab(page)
    const row = await rowOf(page, r1.code)
    await row.hover()
    await row.getByTestId('btn_row_danh_dau_hong').click()
    const dlg = page.getByTestId('dlg_danh_dau_hong_tai_san_full')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('inp_so_bien_ban')).not.toHaveValue('', { timeout: 15_000 })
    // Bảng Chi tiết liệt kê các lô: tick lô "Báo hỏng" (phần của yêu cầu) và nhập SL hỏng
    const lot = dlg.getByTestId('sec_chi_tiet_danh_dau_hong_lo').locator('tr').filter({ hasText: 'Báo hỏng' })
    await lot.locator('[data-qa^="chk_row_danh_dau_hong_lo_"]').click()
    await lot.locator('input[data-qa^="inp_sl_hong_lo_"]').fill('2')
    await page.screenshot({ path: test.info().outputPath('danh-dau-hong.png') })
    await dlg.getByTestId('btn_danh_dau_hong').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    await expect(page.getByTestId('row_viec_can_lam').filter({ hasText: r1.code })).toHaveCount(0, { timeout: 25_000 })
    expect(await isClosed(page, r1.id)).toBe(true)
    const q = await statusQty(page, assetId)
    expect(q[STATUS_BROKEN]).toBe(2)
    expect(q[STATUS_PENDING_BROKEN] ?? 0).toBe(0)
  })

  test('BH-04: Sửa chữa 1 dòng (dialog full màn theo SL): sinh phiếu sửa chữa, yêu cầu đóng', async ({ page }) => {
    await page.goto(ROUTE)
    const r = await seedRequest(page, assetId, me.id, 2, 'R2')
    await openTab(page)
    const row = await rowOf(page, r.code)
    await row.hover()
    await row.getByTestId('btn_row_sua_chua').click()
    const dlg = page.getByTestId('dlg_sua_chua_bao_hanh_full')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    // Tình trạng sửa chữa là select bắt buộc (mặc định "Chọn tình trạng")
    await dlg.locator('select').first().selectOption({ index: 1 })
    // Bảng "Số lượng sửa chữa": tick lô "Báo hỏng" (phần của yêu cầu)
    const scLot = dlg.getByTestId('sec_so_luong_sua_chua').locator('tr').filter({ has: page.getByText('Báo hỏng', { exact: true }) })
    await scLot.getByTestId('chk_row_scobh_qty').click()
    await expect(dlg.getByTestId('inp_scobh_totalRepairQuantity')).toHaveValue('2')
    await page.screenshot({ path: test.info().outputPath('sua-chua.png') })
    await dlg.getByTestId('btn_save').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    await expect(page.getByTestId('row_viec_can_lam').filter({ hasText: r.code })).toHaveCount(0, { timeout: 25_000 })
    expect(await isClosed(page, r.id)).toBe(true)
  })

  test('BH-05: Đề nghị thanh lý 1 dòng (dialog full màn theo SL): yêu cầu đóng', async ({ page }) => {
    await page.goto(ROUTE)
    const r = await seedRequest(page, assetId, me.id, 2, 'R3')
    await openTab(page)
    const row = await rowOf(page, r.code)
    await row.hover()
    await row.getByTestId('btn_row_de_nghi_thanh_ly').click()
    const dlg = page.getByTestId('dlg_de_nghi_thanh_ly_full')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('inp_so_bien_ban')).not.toHaveValue('', { timeout: 15_000 })
    // Dialog mở sẵn dòng tình trạng "Báo hỏng" đã tick: chỉ cần nhập SL đề nghị thanh lý
    await dlg.getByTestId(`inp_dntl_sl_tinh_trang_${STATUS_PENDING_BROKEN}`).fill('2')
    await page.screenshot({ path: test.info().outputPath('de-nghi-thanh-ly.png') })
    await dlg.getByTestId('btn_luu').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    await expect(page.getByTestId('row_viec_can_lam').filter({ hasText: r.code })).toHaveCount(0, { timeout: 25_000 })
    expect(await isClosed(page, r.id)).toBe(true)
  })

  test('BH-06: Từ chối HÀNG LOẠT (dialog full màn): bảng 2 dòng, Chọn nhanh, bỏ 1 dòng, chỉ dòng còn lại bị từ chối', async ({ page }) => {
    await page.goto(ROUTE)
    const r4 = await seedRequest(page, assetId, me.id, 1, 'R4')
    const r5 = await seedRequest(page, assetIdB, me.id, 1, 'R5')
    await openTab(page)
    await page.getByTestId('i_tim_kiem').fill('E2E-')
    const rows = page.getByTestId('row_viec_can_lam')
    await expect(rows.filter({ hasText: r4.code })).toHaveCount(1, { timeout: 25_000 })
    await rows.filter({ hasText: r4.code }).getByTestId('chk_row').check()
    await rows.filter({ hasText: r5.code }).getByTestId('chk_row').check()
    await page.getByTestId('btn_bulk_tu_choi').click()

    const dlg = page.getByTestId('dlg_tu_choi_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('row_tu_choi')).toHaveCount(2)
    await expect(dlg.getByTestId('sec_danh_sach_tu_choi')).toContainText('Danh sách tài sản (2)')
    await expect(dlg.getByTestId('inp_so_bien_ban')).not.toHaveValue('', { timeout: 15_000 })
    await page.screenshot({ path: test.info().outputPath('tu-choi-hang-loat.png') })

    // Chọn nhanh mở picker nhiều dòng (các dòng đã có bị khóa), rồi đóng
    await dlg.getByTestId('btn_chon_nhanh').click()
    const picker = page.getByTestId('dlg_chon_nhanh_tu_choi')
    await expect(picker).toBeVisible()
    await expect(picker.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 20_000 })
    await picker.getByTestId('btn_huy').click()
    await expect(picker).toBeHidden()

    // Bỏ R5 khỏi danh sách; thiếu lý do thì không gửi
    await dlg.getByTestId('row_tu_choi').filter({ hasText: r5.code }).getByTestId('btn_xoa_dong_tu_choi').click()
    await expect(dlg.getByTestId('row_tu_choi')).toHaveCount(1)
    await dlg.getByTestId('btn_tu_choi').click()
    await expect(dlg.getByText('Vui lòng nhập Lý do từ chối')).toBeVisible()
    await dlg.getByTestId('ta_ly_do_tu_choi').fill('E2E từ chối hàng loạt')
    await dlg.getByTestId('btn_tu_choi').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    expect(await requestStatus(page, r4.id)).toBe(STATUS_REJECTED)
    expect([1, 2, 3, 4]).toContain(await requestStatus(page, r5.id)) // vẫn còn mở
    // Tài sản của R5 (đã bỏ khỏi danh sách) không bị đụng: vẫn 1 Báo hỏng; (tài sản của R4 dùng chung với các yêu cầu trước nên không so số ở đây)
    expect(await statusQty(page, assetIdB)).toEqual({ [STATUS_IN_USE]: TOTAL - 1, [STATUS_PENDING_BROKEN]: 1 })
    requestIdsOpen.push(r5)
  })

  test('BH-07: Đánh dấu hỏng HÀNG LOẠT (2 yêu cầu): cả 2 đóng, tài sản sang Hỏng', async ({ page }) => {
    await page.goto(ROUTE)
    const r6 = await seedRequest(page, assetId, me.id, 1, 'R6')
    const r5 = requestIdsOpen[0]
    const brokenTotal = async (): Promise<number> => ((await statusQty(page, assetId))[STATUS_BROKEN] ?? 0) + ((await statusQty(page, assetIdB))[STATUS_BROKEN] ?? 0)
    const before = await brokenTotal()
    await openTab(page)
    await page.getByTestId('i_tim_kiem').fill('E2E-')
    const rows = page.getByTestId('row_viec_can_lam')
    await expect(rows.filter({ hasText: r6.code })).toHaveCount(1, { timeout: 25_000 })
    await rows.filter({ hasText: r5.code }).getByTestId('chk_row').check()
    await rows.filter({ hasText: r6.code }).getByTestId('chk_row').check()
    await page.getByTestId('btn_bulk_danh_dau_hong').click()
    const dlg = page.getByTestId('dlg_danh_dau_hong_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    await expect(dlg.getByTestId('inp_so_bien_ban')).not.toHaveValue('', { timeout: 15_000 })
    // Dialog liệt kê MỌI lô của từng tài sản và tick sẵn hết: bỏ tick các lô "Đang sử dụng" (chỉ đánh dấu hỏng phần Báo hỏng của yêu cầu)
    const useRows = dlg.getByTestId('row_ddh_hl').filter({ hasText: 'Đang sử dụng' })
    for (let i = (await useRows.count()) - 1; i >= 0; i--) await useRows.nth(i).locator('[data-qa^="chk_row_ddh_hl_"]').click()
    await page.screenshot({ path: test.info().outputPath('danh-dau-hong-hang-loat.png') })
    await dlg.getByTestId('btn_luu_ddh_hl').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    expect(await isClosed(page, r5.id)).toBe(true)
    expect(await isClosed(page, r6.id)).toBe(true)
    expect((await brokenTotal()) - before).toBe(2)
    requestIdsOpen.length = 0
  })

  test('BH-08: Đề nghị thanh lý HÀNG LOẠT (2 yêu cầu): cả 2 đóng', async ({ page }) => {
    await page.goto(ROUTE)
    const r7 = await seedRequest(page, assetId, me.id, 1, 'R7')
    const r8 = await seedRequest(page, assetIdB, me.id, 1, 'R8')
    await openTab(page)
    await page.getByTestId('i_tim_kiem').fill('E2E-')
    const rows = page.getByTestId('row_viec_can_lam')
    await expect(rows.filter({ hasText: r8.code })).toHaveCount(1, { timeout: 25_000 })
    await rows.filter({ hasText: r7.code }).getByTestId('chk_row').check()
    await rows.filter({ hasText: r8.code }).getByTestId('chk_row').check()
    await page.getByTestId('btn_bulk_de_nghi_thanh_ly').click()
    const dlg = page.getByTestId('dlg_de_nghi_thanh_ly_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })
    // Dialog mặc định đề nghị cả lô "Đã hỏng" (8) lẫn "Báo hỏng" (9) mỗi lô 1: đặt lô Đã hỏng = 0, chỉ thanh lý phần Báo hỏng của yêu cầu
    const brokenInputs = dlg.locator('input[data-qa^="inp_dntlhl_sl_tinh_trang_"][data-qa$="_8"]')
    for (let i = (await brokenInputs.count()) - 1; i >= 0; i--) await brokenInputs.nth(i).fill('0')
    // Số biên bản gợi ý (DNTL-00001) có thể đã bị chiếm trong DB dev dùng chung -> dùng số riêng của lần chạy
    await dlg.getByTestId('inp_so_bien_ban').fill(runCode('DNTL'))
    await page.screenshot({ path: test.info().outputPath('de-nghi-thanh-ly-hang-loat.png') })
    await dlg.getByTestId('btn_dong_y').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })
    expect(await isClosed(page, r7.id)).toBe(true)
    expect(await isClosed(page, r8.id)).toBe(true)
  })

  test.afterAll(async ({ browser }) => {
    // Dọn: yêu cầu báo hỏng E2E còn sót (nháp -> xóa; đang chờ -> từ chối để trả tài sản về) rồi quy trình do spec tự tạo.
    // Tài sản E2E đã cấp phát để lại (xóa cần thu hồi trước) - tiền tố E2E-<runId>.
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/tmp-baohong.json' })
    const page = await ctx.newPage()
    await page.goto(ROUTE)
    await cleanupRequests(page, assetId)
    if (assetIdB) await cleanupRequests(page, assetIdB)
    for (const id of [workflowId, ...extraWorkflowIds].filter(Boolean)) await api(page, 'DELETE', `/api/taisan/v1/workflow-configs/${id}`)
    await ctx.close()
  })
})
