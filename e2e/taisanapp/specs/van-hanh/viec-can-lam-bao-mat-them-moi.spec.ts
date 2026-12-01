import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, openAddDialog, pickAssetType, pickCombo, runCode, submitCreate } from '../../helpers/taisan'

/**
 * TaiSanApp > Việc cần làm > tab "Báo mất" - nút "Thêm mới", Đánh dấu mất ràng buộc theo đơn (H6), thanh bulk (H5), Từ chối - chạy với BE THẬT.
 * Tài liệu: docs/Nang-cap/nc-viec-can-lam-tab-bao-mat-them-moi-2026-10-17.md.
 *
 * Dữ liệu tự dựng và tự dọn (tiền tố E2E-<runId>): tạo tài sản SỐ LƯỢNG (UI) -> cấp phát cho 2 nhân viên A, B (API, mỗi người 10) -> thao tác trên UI -> kiểm bằng API.
 * Hai nhân viên để kiểm đúng ràng buộc H6: đơn của A chỉ được đánh dấu mất lô của A, lô của B không bị kéo vào.
 * Biến môi trường: E2E_TAISAN_API_URL = địa chỉ BE mà FE đang trỏ tới (mặc định http://localhost:5809); E2E_STATE_FILE (tùy chọn, gỡ lỗi).
 */
const ROUTE = '/#/tai-san/van-hanh/viec-can-lam'
const API = (process.env.E2E_TAISAN_API_URL ?? 'http://localhost:5809').replace(/\/$/, '')
const AUTH_FILE = process.env.E2E_AUTH_FILE ?? 'playwright/.auth/taisanapp.json'

// Giá trị enum BE (số)
const ALLOCATE = 0
const SCOPE_EMPLOYEE = 0
const REPORT_LOST = 1
const WORKFLOW_ASSET_REQUEST = 9
const TRANSFER_USER = 2
const USER_EMPLOYEE = 1
const STATUS_IN_USE = 1
const STATUS_LOST = 7
const REQ_COMPLETED = 5
const REQ_REJECTED = 6
/** Mỗi nhân viên được cấp phát 10; tổng SL tài sản E2E = 20 */
const PER_EMP = 10
const TOTAL = PER_EMP * 2
const STATE_FILE = process.env.E2E_STATE_FILE

interface Envelope<T> {
  success: boolean
  message?: string
  errorCode?: string
  data?: T
}

interface StatusQty {
  status: number
  quantity: number
}

interface Emp {
  id: string
  code: string
  fullName: string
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

interface Lot {
  assetId: string
  assetCode: string | null
  status: number
  quantity: number
  usingEmployeeId: string | null
  usingDepartmentId: string | null
  locationId: string | null
  pendingId: string | null
}

/** Lô Đang sử dụng của tài sản do nhân viên `employeeId` giữ (qua `available-lots/search`, đúng nguồn FE dùng) */
async function lotOf(page: Page, assetCode: string, assetId: string, employeeId: string): Promise<Lot | undefined> {
  const res = await api<{ items: Lot[] }>(page, 'POST', '/api/taisan/v1/asset-transfers/available-lots/search', {
    transferKind: TRANSFER_USER, fromUserKind: USER_EMPLOYEE, fromEmployeeId: employeeId, keyword: assetCode, page: 1, pageSize: 100,
  })
  return (res.data?.items ?? []).find(l => l.assetId === assetId && l.status === STATUS_IN_USE)
}

/** Domain chưa có quy trình duyệt ASSET_REQUEST thì gửi duyệt bị BE chặn: tự tạo, trả id để dọn (rỗng = đã có sẵn) */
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

const extraWorkflowIds: string[] = []

/** Tạo + gửi 1 đơn báo mất (API, nhanh) kèm đúng lô của nhân viên: dựng dữ liệu cho các thao tác trên dòng / hàng loạt */
async function seedRequest(page: Page, asset: { id: string; code: string }, emp: Emp, quantity: number, tag: string): Promise<{ id: string; code: string }> {
  const wf = await ensureWorkflow(page)
  if (wf) extraWorkflowIds.push(wf)
  const lot = await lotOf(page, asset.code, asset.id, emp.id)
  expect(lot, `nhân viên ${emp.code} không còn lô Đang sử dụng của tài sản`).toBeTruthy()
  const created = await api<{ id: string; requestCode: string }>(page, 'POST', '/api/taisan/v1/asset-requests', {
    requestType: REPORT_LOST, source: 0, requesterId: emp.id, content: `E2E báo mất ${tag}`,
    items: [{ assetId: asset.id, quantity, lot: { status: lot!.status, employeeId: lot!.usingEmployeeId, departmentId: null, locationId: lot!.locationId } }],
  })
  expect(created.success, created.message).toBe(true)
  const submitted = await api(page, 'POST', `/api/taisan/v1/asset-requests/${created.data!.id}/submit`)
  expect(submitted.success, submitted.message).toBe(true)
  return { id: created.data!.id, code: created.data!.requestCode }
}

interface RequestRow {
  id: string
  requestCode: string
  quantity: number
  status: number
  content: string | null
}

/** Đơn báo mất do E2E tạo của nhân viên `employeeId` (theo nội dung có tiền tố E2E) */
async function e2eRequests(page: Page, employeeId: string): Promise<RequestRow[]> {
  const list = await api<{ items: RequestRow[] }>(page, 'GET', `/api/taisan/v1/asset-requests?requestType=${REPORT_LOST}&requesterId=${employeeId}&pageSize=100`)
  return (list.data?.items ?? []).filter(r => (r.content ?? '').startsWith('E2E'))
}

async function requestStatus(page: Page, id: string): Promise<number | undefined> {
  const r = await api<{ status: number }>(page, 'GET', `/api/taisan/v1/asset-requests/${id}`)
  return r.data?.status
}

/** Dọn mọi đơn báo mất E2E của nhân viên: nháp -> xóa; còn mở -> từ chối (báo mất không đổi tình trạng nên chỉ đóng đơn) */
async function cleanupRequests(page: Page, employeeId: string): Promise<void> {
  for (const r of await e2eRequests(page, employeeId)) {
    if (r.status === 0) await api(page, 'DELETE', `/api/taisan/v1/asset-requests/${r.id}`)
    else if ([1, 2, 3, 4].includes(r.status)) await api(page, 'POST', `/api/taisan/v1/asset-requests/${r.id}/reject`, { reason: 'E2E dọn dữ liệu' })
  }
}

/** Dòng của đơn `code` trên tab Báo mất (tìm theo mã) */
async function rowOf(page: Page, code: string) {
  await page.getByTestId('i_tim_kiem').fill(code)
  const row = page.getByTestId('row_viec_can_lam').filter({ hasText: code })
  await expect(row).toHaveCount(1, { timeout: 25_000 })
  return row
}

/** Tạo tài sản theo SỐ LƯỢNG qua UI (thứ tự chọn người quản lý trước đơn vị quản lý như spec Báo hỏng) */
async function createQuantityAsset(page: Page, name: string, quantity: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await gotoDanhSachTaiSan(page)
      await openAddDialog(page)
      await pickAssetType(page, 'quantity')
      await page.getByTestId('inp_assetName').fill(name)
      await pickCombo(page, 'cmb_responsiblePersonId')
      await pickCombo(page, 'cmb_managingDepartmentId')
      await pickCombo(page, 'cmb_locationId')
      await page.getByTestId('inp_quantity').fill(String(quantity))
      await submitCreate(page)
      return
    } catch (e) {
      if (attempt >= 3) throw e
      await page.reload()
    }
  }
}

async function openTab(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.reload()
  await page.getByTestId('tab_bao_mat').click()
  await expect(page.getByTestId('btn_them_moi')).toBeEnabled({ timeout: 25_000 })
}

test.describe('Việc cần làm - Báo mất > Thêm mới, Đánh dấu mất theo đơn, Từ chối (BE thật)', () => {
  test.describe.configure({ mode: 'serial' })

  const assetName = runCode('BAOMAT')
  let asset = { id: '', code: '' }
  let empA: Emp = { id: '', code: '', fullName: '' }
  let empB: Emp = { id: '', code: '', fullName: '' }
  let requestId = ''
  let requestCode = ''
  let workflowId = ''

  test('chuẩn bị: tài sản theo SỐ LƯỢNG 20, cấp phát 10 cho nhân viên A và 10 cho nhân viên B', async ({ page }) => {
    if (STATE_FILE && existsSync(STATE_FILE)) {
      const st = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as { asset: typeof asset; empA: Emp; empB: Emp; workflowId: string }
      asset = st.asset; empA = st.empA; empB = st.empB; workflowId = st.workflowId
      await page.goto(ROUTE)
      workflowId = (await ensureWorkflow(page)) || workflowId
      return
    }
    await createQuantityAsset(page, assetName, TOTAL)

    // Tài khoản E2E chưa gắn nhân viên -> lấy 2 nhân viên đầu danh sách
    const emps = await api<{ items: Array<{ id: string; employeeCode?: string; code?: string; fullName: string }> }>(page, 'GET', '/api/base/v1/employees?Page=1&PageSize=2')
    expect(emps.success, emps.message).toBe(true)
    expect(emps.data!.items.length, 'cần ít nhất 2 nhân viên để kiểm ràng buộc theo đơn').toBeGreaterThanOrEqual(2)
    const toEmp = (e: (typeof emps.data.items)[number]): Emp => ({ id: e.id, code: e.employeeCode ?? e.code ?? '', fullName: e.fullName })
    empA = toEmp(emps.data!.items[0])
    empB = toEmp(emps.data!.items[1])
    workflowId = await ensureWorkflow(page)

    const found = await api<{ items: Array<{ id: string; assetCode: string }> }>(page, 'GET', `/api/taisan/v1/assets?keyword=${encodeURIComponent(assetName)}&pageSize=5`)
    expect(found.success, found.message).toBe(true)
    asset = { id: found.data!.items[0].id, code: found.data!.items[0].assetCode }

    for (const emp of [empA, empB]) {
      const allocated = await api(page, 'POST', '/api/taisan/v1/allocations', {
        allocationType: ALLOCATE, scope: SCOPE_EMPLOYEE, employeeId: emp.id, items: [{ assetId: asset.id, quantity: PER_EMP }], autoComplete: true,
      })
      expect(allocated.success, allocated.message).toBe(true)
    }
    expect(await statusQty(page, asset.id)).toEqual({ [STATUS_IN_USE]: TOTAL })
    if (STATE_FILE) writeFileSync(STATE_FILE, JSON.stringify({ asset, empA, empB, workflowId }))
  })

  test('BM-01: Thêm mới - chọn nhân viên A + lô, SL mất 3 -> Gửi: dòng BMxxxxx hiện, tài sản KHÔNG đổi tình trạng', async ({ page }) => {
    await openTab(page)
    await page.getByTestId('btn_them_moi').click()
    const dlg = page.getByTestId('dlg_bao_mat_them_moi')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByText('Số biên bản')).toHaveCount(0) // báo mất KHÔNG có số biên bản

    // Chưa chọn nhân viên: ô Tài sản khóa
    await expect(dlg.getByTestId('btn_chon_tai_san')).toBeDisabled()
    await pickCombo(page, 'sel_nhan_vien_bao_mat', empA.code || empA.fullName)
    await expect(dlg.getByTestId('btn_chon_tai_san')).toBeEnabled()

    await dlg.getByTestId('btn_chon_tai_san').click()
    const picker = page.getByTestId('dlg_chon_tai_san_bao_mat')
    await expect(picker).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(assetName)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: assetName })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.click()
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(picker).toBeHidden()

    // Khối Thông tin tài sản điền theo lô; theo SỐ LƯỢNG nên ô SL mất sửa được
    await expect.poll(async () => dlg.getByTestId('sec_thong_tin_tai_san_bao_mat').locator('input').evaluateAll(els => els.map(e => (e as HTMLInputElement).value))).toContain(assetName)
    await expect(dlg.getByTestId('inp_so_luong_mat')).toBeEnabled()

    // Validate: SL vượt SL lô bị chặn
    await dlg.getByTestId('inp_so_luong_mat').fill(String(PER_EMP + 1))
    await dlg.getByTestId('inp_ly_do').fill('E2E mất trong kho BM-01')
    await dlg.getByTestId('btn_gui_bao_mat').click()
    await expect(dlg.getByText(/không được lớn hơn/).first()).toBeVisible()
    await dlg.getByTestId('inp_so_luong_mat').fill('3')
    await page.screenshot({ path: test.info().outputPath('modal-bao-mat.png') })
    await dlg.getByTestId('btn_gui_bao_mat').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    const req = (await e2eRequests(page, empA.id)).find(r => [1, 2, 3, 4].includes(r.status))
    expect(req, 'BE không có đơn báo mất vừa gửi').toBeTruthy()
    requestId = req!.id
    requestCode = req!.requestCode
    expect(requestCode).toMatch(/^BM\d+$/) // BE-2
    expect(req!.quantity).toBe(3) // BE-1
    const detail = await api<{ items: Array<{ quantity: number; lot?: { status: number; employeeId: string | null; departmentId: string | null } }> }>(page, 'GET', `/api/taisan/v1/asset-requests/${requestId}`)
    expect(detail.data!.items[0].quantity).toBe(3)
    expect(detail.data!.items[0].lot).toMatchObject({ status: STATUS_IN_USE, employeeId: empA.id, departmentId: null }) // BE-1: lô trả lại trong response

    await page.getByTestId('i_tim_kiem').fill(requestCode)
    await expect(page.getByTestId('row_viec_can_lam').filter({ hasText: requestCode })).toHaveCount(1, { timeout: 25_000 })
    await page.screenshot({ path: test.info().outputPath('bang-sau-khi-gui.png') })

    // Báo mất không đổi tình trạng lúc Gửi (H1)
    expect(await statusQty(page, asset.id)).toEqual({ [STATUS_IN_USE]: TOTAL })
  })

  test('BM-02 (H6): Đánh dấu mất từ icon dòng chỉ hiện ĐÚNG lô của A với SL 3, trần 3; xong: A mất 3, lô B nguyên, đơn đóng', async ({ page }) => {
    expect(requestId).toBeTruthy()
    await openTab(page)
    const row = await rowOf(page, requestCode)
    await row.hover()
    await row.getByTestId('btn_row_danh_dau_mat').click()
    const dlg = page.getByTestId('dlg_danh_dau_mat_tai_san_full')
    await expect(dlg).toBeVisible({ timeout: 20_000 })

    // Tài sản có 2 lô (A và B) nhưng dialog chỉ giữ lô của A, tick sẵn, SL mất = 3
    const lots = dlg.getByTestId('row_danh_dau_mat')
    await expect(lots).toHaveCount(1)
    await expect(lots.first()).toContainText(empA.fullName)
    await expect(lots.first().locator('input[data-qa^="inp_sl_mat_"]')).toHaveValue('3')
    await expect(lots.first().locator('[data-qa^="chk_row_danh_dau_mat_"]')).toBeChecked()
    await page.screenshot({ path: test.info().outputPath('danh-dau-mat-rang-buoc.png') })

    // Trần = SL của đơn (3): nhập 4 bị chặn
    await lots.first().locator('input[data-qa^="inp_sl_mat_"]').fill('4')
    await dlg.getByTestId('btn_luu_danh_dau_mat').click()
    await expect(dlg.getByTestId('err_danh_dau_mat')).toContainText('đến 3')
    await lots.first().locator('input[data-qa^="inp_sl_mat_"]').fill('3')
    await dlg.getByTestId('btn_luu_danh_dau_mat').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    await expect(page.getByTestId('row_viec_can_lam').filter({ hasText: requestCode })).toHaveCount(0, { timeout: 25_000 })
    expect(await requestStatus(page, requestId)).toBe(REQ_COMPLETED) // BE tự đóng đơn nguồn
    expect(await statusQty(page, asset.id)).toEqual({ [STATUS_IN_USE]: TOTAL - 3, [STATUS_LOST]: 3 })
    expect((await lotOf(page, asset.code, asset.id, empA.id))?.quantity).toBe(PER_EMP - 3)
    expect((await lotOf(page, asset.code, asset.id, empB.id))?.quantity, 'lô của B không được đụng').toBe(PER_EMP)
  })

  test('BM-03 (H5 + H6): thanh bulk chỉ chọn 1 đơn của B vẫn mở dialog HÀNG LOẠT, chỉ chứa lô của B với SL 2', async ({ page }) => {
    await page.goto(ROUTE)
    const r = await seedRequest(page, asset, empB, 2, 'BM-03')
    await openTab(page)
    const row = await rowOf(page, r.code)
    await row.getByTestId('chk_row').click()
    await page.getByTestId('btn_bulk_danh_dau_mat').click()
    const dlg = page.getByTestId('dlg_danh_dau_mat_hang_loat')
    await expect(dlg).toBeVisible({ timeout: 20_000 })

    const lots = dlg.getByTestId('row_danh_dau_mat_hl')
    await expect(lots).toHaveCount(1)
    await expect(lots.first()).toContainText(empB.fullName)
    await expect(lots.first().locator('input[data-qa^="inp_sl_mat_"]')).toHaveValue('2')
    await page.screenshot({ path: test.info().outputPath('danh-dau-mat-hang-loat.png') })
    await dlg.getByTestId('btn_luu_ddm_hl').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    expect(await requestStatus(page, r.id)).toBe(REQ_COMPLETED)
    expect(await statusQty(page, asset.id)).toEqual({ [STATUS_IN_USE]: TOTAL - 5, [STATUS_LOST]: 5 })
    expect((await lotOf(page, asset.code, asset.id, empA.id))?.quantity, 'lô của A không được đụng').toBe(PER_EMP - 3)
    expect((await lotOf(page, asset.code, asset.id, empB.id))?.quantity).toBe(PER_EMP - 2)
  })

  test('BM-04: Từ chối - thanh bulk mở dialog FULL MÀN (2 đơn), icon dòng mở modal nhỏ; chỉ đổi trạng thái đơn, tài sản không đổi', async ({ page }) => {
    await page.goto(ROUTE)
    const r1 = await seedRequest(page, asset, empA, 1, 'BM-04a')
    const r2 = await seedRequest(page, asset, empA, 1, 'BM-04b')
    const r3 = await seedRequest(page, asset, empA, 1, 'BM-04c')
    const before = await statusQty(page, asset.id)

    // Hàng loạt (full màn): tick 2 đơn
    await openTab(page)
    // Tick đơn đầu thì thanh công cụ đổi sang thanh bulk (mất ô tìm kiếm): tìm theo MÃ TÀI SẢN một lần để cả các đơn cùng hiện
    await page.getByTestId('i_tim_kiem').fill(asset.code)
    for (const r of [r1, r2]) {
      const row = page.getByTestId('row_viec_can_lam').filter({ hasText: r.code })
      await expect(row).toHaveCount(1, { timeout: 25_000 })
      await row.getByTestId('chk_row').click()
    }
    await page.getByTestId('btn_bulk_tu_choi').click()
    const full = page.getByTestId('dlg_tu_choi_hang_loat')
    await expect(full).toBeVisible()
    await expect(full.getByTestId('dlg_full_title')).toHaveText('Từ chối báo mất tài sản')
    await expect(full.getByText('Thông tin từ chối báo mất tài sản')).toBeVisible() // H9: "báo mất", không phải "hỏng"
    await expect(full.getByText('Danh sách tài sản (2)')).toBeVisible()
    await page.screenshot({ path: test.info().outputPath('tu-choi-hang-loat.png') })
    await full.getByTestId('ta_ly_do_tu_choi').fill('E2E từ chối hàng loạt')
    await full.getByTestId('btn_tu_choi').click()
    await expect(full).toBeHidden({ timeout: 30_000 })
    expect(await requestStatus(page, r1.id)).toBe(REQ_REJECTED)
    expect(await requestStatus(page, r2.id)).toBe(REQ_REJECTED)

    // Một dòng (modal nhỏ)
    await page.goto(ROUTE)
    await page.getByTestId('tab_bao_mat').click()
    const row = await rowOf(page, r3.code)
    await row.hover()
    await row.getByTestId('btn_row_tu_choi').click()
    const small = page.getByTestId('dlg_tu_choi')
    await expect(small).toBeVisible()
    await small.getByTestId('ta_ly_do_tu_choi').fill('E2E từ chối 1 dòng')
    await small.getByTestId('btn_tu_choi').click()
    await expect(small).toBeHidden({ timeout: 30_000 })
    expect(await requestStatus(page, r3.id)).toBe(REQ_REJECTED)

    expect(await statusQty(page, asset.id)).toEqual(before) // Từ chối chỉ đổi trạng thái đơn
  })

  test('BM-05 (H6): lô của đơn không còn -> báo lỗi, KHÔNG mở dialog; BE-3 chặn phiếu vượt SL đơn', async ({ page }) => {
    await page.goto(ROUTE)
    const gone = await seedRequest(page, asset, empA, 1, 'BM-05a')

    // A mất hết lô còn lại (không qua đơn) -> lô ghi trên đơn gone không còn
    const preview = await api<{ assets: Array<{ lots: Array<Record<string, unknown> & { usingEmployeeId: string | null; status: number; quantity: number }> }> }>(
      page, 'POST', '/api/taisan/v1/asset-losses/preview', { assetIds: [asset.id] })
    const lotA = preview.data!.assets[0].lots.find(l => l.usingEmployeeId === empA.id && l.status === STATUS_IN_USE)!
    const lost = await api(page, 'POST', '/api/taisan/v1/asset-losses', {
      lossDate: new Date().toISOString(), reason: 'E2E mất hết lô A',
      items: [{
        assetId: asset.id, pendingId: lotA.pendingId ?? null, fromLocationId: lotA.locationId, fromStatus: lotA.status, fromEmployeeId: lotA.usingEmployeeId,
        fromDepartmentId: lotA.usingDepartmentId, fromRepresentativeId: lotA.representativeId, fromManagingDepartmentId: lotA.managingDepartmentId,
        fromResponsiblePersonId: lotA.responsiblePersonId, quantity: lotA.quantity,
      }],
    })
    expect(lost.success, lost.message).toBe(true)

    await openTab(page)
    const row = await rowOf(page, gone.code)
    await row.hover()
    await row.getByTestId('btn_row_danh_dau_mat').click()
    await expect(page.getByText(/không còn ở nhân viên này/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('dlg_danh_dau_mat_tai_san_full')).toHaveCount(0)
    await page.screenshot({ path: test.info().outputPath('lo-khong-con.png') })
    expect(await requestStatus(page, gone.id)).not.toBe(REQ_COMPLETED)

    // BE-3 (gọi thẳng API): đơn của B ghi SL 1, phiếu mất 2 -> bị chặn, không đổi tài sản
    const rb = await seedRequest(page, asset, empB, 1, 'BM-05b')
    const prev2 = await api<{ assets: Array<{ lots: Array<Record<string, unknown> & { usingEmployeeId: string | null; status: number; quantity: number }> }> }>(
      page, 'POST', '/api/taisan/v1/asset-losses/preview', { assetIds: [asset.id] })
    const lotB = prev2.data!.assets[0].lots.find(l => l.usingEmployeeId === empB.id && l.status === STATUS_IN_USE)!
    const before = await statusQty(page, asset.id)
    const over = await api(page, 'POST', '/api/taisan/v1/asset-losses', {
      lossDate: new Date().toISOString(), reason: 'E2E vượt SL đơn',
      items: [{
        assetId: asset.id, pendingId: null, fromLocationId: lotB.locationId, fromStatus: lotB.status, fromEmployeeId: lotB.usingEmployeeId,
        fromDepartmentId: lotB.usingDepartmentId, fromRepresentativeId: lotB.representativeId, fromManagingDepartmentId: lotB.managingDepartmentId,
        fromResponsiblePersonId: lotB.responsiblePersonId, quantity: 2, sourceRequestId: rb.id,
      }],
    })
    expect(over.success).toBe(false)
    expect(over.message).toContain('vượt số lượng 1')
    expect(await statusQty(page, asset.id)).toEqual(before)
  })

  test.afterAll(async ({ browser }) => {
    // Dọn: đơn E2E còn sót (nháp -> xóa; còn mở -> từ chối) rồi quy trình do spec tự tạo.
    // Tài sản E2E đã cấp phát để lại (xóa cần thu hồi trước) - tiền tố E2E-<runId>.
    if (!empA.id) return
    const ctx = await browser.newContext({ storageState: AUTH_FILE })
    const page = await ctx.newPage()
    await page.goto(ROUTE)
    await cleanupRequests(page, empA.id)
    await cleanupRequests(page, empB.id)
    for (const id of [workflowId, ...extraWorkflowIds]) if (id) await api(page, 'DELETE', `/api/taisan/v1/workflow-configs/${id}`)
    await ctx.close()
  })
})
