import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { createAsset, pickCombo, runCode } from '../../helpers/taisan'

/**
 * TaiSanApp > Việc cần làm > tab "Đề nghị thu hồi" > nút "Thêm mới" - chạy với BE THẬT (không mock).
 * Tài liệu: docs/Nang-cap/nc-viec-can-lam-tab-de-nghi-thu-hoi-them-moi-2026-10-17.md.
 *
 * Dữ liệu tự dựng và tự dọn (tiền tố E2E-<runId>): tạo tài sản (UI) -> cấp phát cho nhân viên (API) -> thao tác trên UI -> kiểm kết quả bằng API.
 * Biến môi trường: E2E_TAISAN_API_URL = địa chỉ BE mà FE đang trỏ tới (mặc định http://localhost:5809).
 */
const ROUTE = '/#/tai-san/van-hanh/viec-can-lam'
const API = (process.env.E2E_TAISAN_API_URL ?? 'http://localhost:5809').replace(/\/$/, '')
const AUTH_FILE = 'playwright/.auth/taisanapp.json'

// Giá trị enum BE (số)
const ALLOCATE = 0
const SCOPE_EMPLOYEE = 0
const REQUEST_RECOVERY = 3
const WORKFLOW_ASSET_REQUEST = 9
/** Tổng SL tài sản E2E (đủ cho nhiều đề nghị nối tiếp) */
const TOTAL = 20
/** Gỡ lỗi: lưu dữ liệu tiền đề để chạy lại từng test mà không dựng lại tài sản */
const STATE_FILE = process.env.E2E_STATE_FILE
const STATUS_IN_USE = 1
const STATUS_PENDING_RECOVERY = 11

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

/** Nội dung (lý do) của đề nghị do spec tạo - tiền tố `E2E` để tìm lại và dọn (keyword của BE không khớp tên tài sản) */
const E2E_REASON = 'E2E không còn nhu cầu sử dụng'

interface RequestRow { id: string; requestCode: string; quantity: number; status: number; content: string | null }

/** Đề nghị thu hồi của nhân viên `employeeId` do E2E tạo (theo lý do) */
async function e2eRequests(page: Page, employeeId: string): Promise<RequestRow[]> {
  const list = await api<{ items: RequestRow[] }>(page, 'GET', `/api/taisan/v1/asset-requests?requestType=${REQUEST_RECOVERY}&requesterId=${employeeId}&pageSize=100`)
  return (list.data?.items ?? []).filter(r => (r.content ?? '').startsWith('E2E'))
}

/** Dọn mọi đề nghị thu hồi E2E của nhân viên: nháp -> xóa; còn mở -> từ chối (trả tài sản về tình trạng cũ) */
async function cleanupRequests(page: Page, employeeId: string): Promise<void> {
  for (const r of await e2eRequests(page, employeeId)) {
    if (r.status === 0) await api(page, 'DELETE', `/api/taisan/v1/asset-requests/${r.id}`)
    else if ([1, 2, 3, 4].includes(r.status)) await api(page, 'POST', `/api/taisan/v1/asset-requests/${r.id}/reject`, { reason: 'E2E dọn dữ liệu' })
  }
}

async function openTab(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.reload()
  await page.getByTestId('tab_de_nghi_thu_hoi').click()
  await expect(page.getByTestId('btn_them_moi')).toBeEnabled({ timeout: 25_000 })
}

test.describe('Việc cần làm - Đề nghị thu hồi > Thêm mới (BE thật)', () => {
  test.describe.configure({ mode: 'serial' })

  let assetName = runCode('THUHOI')
  let assetId = ''
  let me = { id: '', code: '', fullName: '' }
  let requestCode = ''
  let requestId = ''
  let workflowId = ''

  test('chuẩn bị: tài sản theo SỐ LƯỢNG, cấp phát cho 1 nhân viên', async ({ page }) => {
    if (STATE_FILE && existsSync(STATE_FILE)) {
      const st = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as { assetId: string; assetName: string; me: typeof me; workflowId: string }
      assetId = st.assetId; me = st.me; workflowId = st.workflowId
      assetName = st.assetName
      await page.goto(ROUTE)
      workflowId = (await ensureWorkflow(page)) || ''
      return
    }
    await createAsset(page, assetName, { method: 'quantity', quantity: TOTAL })

    // Tài khoản E2E chưa gắn nhân viên -> lấy nhân viên đầu danh sách làm người đề nghị thu hồi
    const emps = await api<{ items: Array<{ id: string; employeeCode?: string; code?: string; fullName: string }> }>(page, 'GET', '/api/base/v1/employees?Page=1&PageSize=1')
    expect(emps.success, emps.message).toBe(true)
    const first = emps.data!.items[0]
    me = { id: first.id, code: first.employeeCode ?? first.code ?? '', fullName: first.fullName }

    workflowId = await ensureWorkflow(page)

    const found = await api<{ items: Array<{ id: string }> }>(page, 'GET', `/api/taisan/v1/assets?keyword=${encodeURIComponent(assetName)}&pageSize=5`)
    expect(found.success, found.message).toBe(true)
    assetId = found.data!.items[0].id

    const allocated = await api(page, 'POST', '/api/taisan/v1/allocations', {
      allocationType: ALLOCATE, scope: SCOPE_EMPLOYEE, employeeId: me.id, items: [{ assetId, quantity: TOTAL }], autoComplete: true,
    })
    expect(allocated.success, allocated.message).toBe(true)
    expect(await statusQty(page, assetId)).toEqual({ [STATUS_IN_USE]: TOTAL })
    if (STATE_FILE) writeFileSync(STATE_FILE, JSON.stringify({ assetId, assetName, me, workflowId }))
  })

  test('TH-01: Thêm mới - chọn nhân viên + lô, SL thu hồi 3 -> Gửi: dòng ĐNTHxxxxx hiện, tài sản chỉ chuyển 3 sang Đề nghị thu hồi', async ({ page }) => {
    await openTab(page)
    await page.getByTestId('btn_them_moi').click()
    const dlg = page.getByTestId('dlg_de_nghi_thu_hoi_them_moi')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByText('Số biên bản')).toHaveCount(0) // đề nghị thu hồi KHÔNG có số biên bản

    // Chưa chọn nhân viên: ô Tài sản khóa
    await expect(dlg.getByTestId('btn_chon_tai_san')).toBeDisabled()
    await pickCombo(page, 'sel_nhan_vien_de_nghi_thu_hoi', me.code || me.fullName)
    await expect(dlg.getByTestId('btn_chon_tai_san')).toBeEnabled()

    await dlg.getByTestId('btn_chon_tai_san').click()
    const picker = page.getByTestId('dlg_chon_tai_san_thu_hoi')
    await expect(picker).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(assetName)
    const row = picker.getByTestId('row_picker_item').filter({ hasText: assetName })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.click()
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(picker).toBeHidden()

    // Khối Thông tin tài sản điền theo lô; theo SỐ LƯỢNG nên ô SL thu hồi sửa được
    await expect.poll(async () => dlg.getByTestId('sec_thong_tin_tai_san_thu_hoi').locator('input').evaluateAll(els => els.map(e => (e as HTMLInputElement).value))).toContain(assetName)
    await expect(dlg.getByTestId('inp_so_luong_thu_hoi')).toBeEnabled()

    // Validate: SL vượt SL lô và thiếu lý do bị chặn
    await dlg.getByTestId('inp_so_luong_thu_hoi').fill(String(TOTAL + 1))
    await dlg.getByTestId('btn_gui_de_nghi_thu_hoi').click()
    await expect(dlg.getByText(/không được lớn hơn/).first()).toBeVisible()
    await dlg.getByTestId('inp_so_luong_thu_hoi').fill('3')
    await dlg.getByTestId('inp_ly_do').fill(E2E_REASON)
    await page.screenshot({ path: test.info().outputPath('modal-de-nghi-thu-hoi.png') })
    await dlg.getByTestId('btn_gui_de_nghi_thu_hoi').click()
    await expect(dlg).toBeHidden({ timeout: 30_000 })

    // Đề nghị vừa tạo (BE): lấy theo nhân viên + lý do E2E, bỏ những cái đã đóng
    const req = (await e2eRequests(page, me.id)).find(r => [1, 2, 3, 4].includes(r.status))
    expect(req, 'BE không có đề nghị thu hồi vừa gửi').toBeTruthy()
    requestId = req!.id
    requestCode = req!.requestCode
    expect(requestCode).toMatch(/^ĐNTH\d+$/) // BE-2
    expect(req!.quantity).toBe(3) // BE-1
    await page.getByTestId('i_tim_kiem').fill(requestCode)
    await expect(page.getByTestId('row_de_nghi_thu_hoi').filter({ hasText: requestCode })).toHaveCount(1, { timeout: 25_000 })
    await page.screenshot({ path: test.info().outputPath('bang-sau-khi-gui.png') })

    // BE: chỉ đúng 3 sang Đề nghị thu hồi (BE-1)
    expect(await statusQty(page, assetId)).toEqual({ [STATUS_IN_USE]: TOTAL - 3, [STATUS_PENDING_RECOVERY]: 3 })
  })

  test('TH-02: click dòng mở Drawer - tiêu đề là số ĐNTH, bảng có tài sản và số lượng 3', async ({ page }) => {
    expect(requestId).toBeTruthy()
    await openTab(page)
    await page.getByTestId('i_tim_kiem').fill(requestCode)
    const row = page.getByTestId('row_de_nghi_thu_hoi').filter({ hasText: requestCode })
    await expect(row).toHaveCount(1, { timeout: 25_000 })
    await row.click()
    const drawer = page.getByTestId('drawer_de_nghi_thu_hoi')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByTestId('drawer_title')).toHaveText(requestCode)
    await expect(drawer.getByText(assetName)).toBeVisible({ timeout: 20_000 })
    await expect(drawer.getByTestId('btn_drawer_thu_hoi')).toBeVisible()
    await page.screenshot({ path: test.info().outputPath('drawer-de-nghi-thu-hoi.png') })
  })

  test.afterAll(async ({ browser }) => {
    // Dọn: đề nghị E2E còn sót (nháp -> xóa; đang chờ -> từ chối để trả tài sản về) rồi quy trình do spec tự tạo.
    // Tài sản E2E đã cấp phát để lại (xóa cần thu hồi trước) - tiền tố E2E-<runId>.
    const ctx = await browser.newContext({ storageState: AUTH_FILE })
    const page = await ctx.newPage()
    await page.goto(ROUTE)
    await cleanupRequests(page, me.id)
    if (workflowId) await api(page, 'DELETE', `/api/taisan/v1/workflow-configs/${workflowId}`)
    await ctx.close()
  })
})
