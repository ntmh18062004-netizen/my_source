import { test, expect, type Page } from '@playwright/test'
import { createAsset, deleteAssetByName, runCode } from '../../helpers/taisan'

/**
 * TaiSanApp > Việc cần làm > tab "Đề nghị thu hồi" - chạy với BE THẬT (không mock).
 * Route /#/tai-san/van-hanh/viec-can-lam (features/tai-san/van-hanh/viec-can-lam).
 * Tài liệu: docs/Nang-cap/nc-viec-can-lam-tab-de-nghi-thu-hoi-clone-danh-sach-tai-san-2026-10-16.md.
 *
 * Dữ liệu tự dựng và tự dọn (tiền tố E2E-<runId>): tạo tài sản (UI) -> cấp phát cho phòng ban (API) -> tạo + gửi đề nghị thu hồi (API)
 * -> thao tác trên UI -> kiểm kết quả bằng API. Tab đã gỡ dữ liệu mẫu (nc 17/10/2026); spec chỉ làm việc với dòng của mình.
 * Biến môi trường: E2E_TAISAN_API_URL = địa chỉ BE mà FE đang trỏ tới (mặc định http://localhost:5808).
 */
const ROUTE = '/#/tai-san/van-hanh/viec-can-lam'
const API = (process.env.E2E_TAISAN_API_URL ?? 'http://localhost:5808').replace(/\/$/, '')

// Giá trị enum BE (số)
const ALLOCATE = 0
const SCOPE_DEPARTMENT = 1
const REQUEST_RECOVERY = 3
const WORKFLOW_ASSET_REQUEST = 9 // WorkflowRequestType.ASSET_REQUEST (quy trình duyệt "Yêu cầu tự phục vụ")
const STATUS_IN_STOCK = 0
const STATUS_COMPLETED = 5
const ENTITY_ALLOCATION = 14

interface Envelope<T> {
  success: boolean
  message?: string
  data?: T
}

/** Gọi TaiSanApi bằng token đang đăng nhập trên trình duyệt (cùng header FE gửi: Authorization + X-Domain-Id) */
async function api<T>(page: Page, method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<Envelope<T>> {
  const auth = await page.evaluate(() => {
    const token = localStorage.getItem('vtn_access_token') ?? ''
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { DomainId?: string }
    return { token, domainId: payload.DomainId ?? '' }
  })
  const res = await page.request.fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'X-Domain-Id': auth.domainId,
      'Content-Type': 'application/json',
    },
    data: body === undefined ? undefined : JSON.stringify(body),
  })
  return (await res.json()) as Envelope<T>
}

async function openTab(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.reload()
  await page.getByTestId('tab_de_nghi_thu_hoi').click()
  await expect(page.getByTestId('row_de_nghi_thu_hoi').first()).toBeVisible({ timeout: 25_000 })
}

/** Gõ mã vào ô tìm kiếm của tab (debounce 800ms) rồi trả về dòng khớp */
async function findRow(page: Page, code: string) {
  await page.getByTestId('i_tim_kiem').fill(code)
  return page.getByTestId('row_de_nghi_thu_hoi').filter({ hasText: code })
}

test.describe('Việc cần làm - Đề nghị thu hồi (BE thật)', () => {
  test.describe.configure({ mode: 'serial' })

  const assetName = runCode('THUHOI')
  let assetId = ''
  let requestId = ''
  let requestCode = ''
  /** Cấu hình quy trình duyệt do spec tự tạo (domain chưa có thì gửi duyệt bị BE chặn) - xóa lại khi dọn dữ liệu */
  let workflowId = ''

  test('chuẩn bị: tài sản đang sử dụng + đề nghị thu hồi đã gửi', async ({ page }) => {
    await createAsset(page, assetName)

    const workflows = await api<{ items: Array<{ id: string; requestType: number; isDefault: boolean }> }>(page, 'GET', '/api/taisan/v1/workflow-configs?limit=100')
    const hasDefault = (workflows.data?.items ?? []).some(w => w.requestType === WORKFLOW_ASSET_REQUEST && w.isDefault)
    if (!hasDefault) {
      const wf = await api<{ id: string }>(page, 'POST', '/api/taisan/v1/workflow-configs', {
        requestType: WORKFLOW_ASSET_REQUEST, configName: runCode('QUY-TRINH'), isDefault: true, slaHours: 24,
        approvalSteps: [{ stepOrder: 1, stepName: 'E2E duyệt', approverRoles: [] }],
      })
      expect(wf.success, wf.message).toBe(true)
      workflowId = wf.data!.id
    }

    const found = await api<{ items: Array<{ id: string }> }>(page, 'GET', `/api/taisan/v1/assets?keyword=${encodeURIComponent(assetName)}&pageSize=5`)
    expect(found.success, found.message).toBe(true)
    assetId = found.data!.items[0].id

    const detail = await api<{ managingDepartmentId?: string }>(page, 'GET', `/api/taisan/v1/assets/${assetId}`)
    const departmentId = detail.data?.managingDepartmentId
    expect(departmentId, 'tài sản cần có đơn vị quản lý để cấp phát cho phòng ban').toBeTruthy()

    const allocated = await api(page, 'POST', '/api/taisan/v1/allocations', {
      allocationType: ALLOCATE, scope: SCOPE_DEPARTMENT, departmentId, items: [{ assetId }], autoComplete: true,
    })
    expect(allocated.success, allocated.message).toBe(true)

    const created = await api<{ id: string; requestCode: string }>(page, 'POST', '/api/taisan/v1/asset-requests', {
      requestType: REQUEST_RECOVERY, items: [{ assetId }], content: 'E2E đề nghị thu hồi', quantity: 1,
    })
    expect(created.success, created.message).toBe(true)
    requestId = created.data!.id
    requestCode = created.data!.requestCode
    const submitted = await api(page, 'POST', `/api/taisan/v1/asset-requests/${requestId}/submit`)
    expect(submitted.success, submitted.message).toBe(true)
  })

  test('TH-01: dòng hiện đúng cột, hover không có action, tick chỉ có Đã chọn/Bỏ chọn/Chọn tất cả', async ({ page }) => {
    await openTab(page)
    const row = await findRow(page, requestCode)
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    // "Thu hồi từ" là loại đối tượng (cấp phát cho phòng ban), không phải tên người giữ; không có cột Trạng thái
    await expect(row).toContainText('Phòng ban')
    // Tài sản cấp thẳng cho phòng ban: BE trả tên phòng ban sử dụng nên ô không để trống ("Phòng ban sử dụng" là cột thứ 11)
    await expect(row.locator('td').nth(11)).not.toHaveText('-')
    await expect(page.getByTestId('th_trangThai')).toHaveCount(0)
    await page.screenshot({ path: test.info().outputPath('bang-de-nghi-thu-hoi.png') })

    await row.hover()
    await expect(row.getByRole('button')).toHaveCount(0)

    await row.getByTestId('chk_row').check()
    const bar = page.getByTestId('bulk_toolbar')
    await expect(bar).toContainText('Đã chọn 1')
    await expect(bar.getByRole('button')).toHaveText(['Bỏ chọn', 'Chọn tất cả'])
    await bar.getByTestId('btn_bo_chon').click()
    await expect(bar).toHaveCount(0)
  })

  test('TH-02: click dòng mở Drawer; Thu hồi (tài sản theo mã) mở modal nhỏ; lưu xong BE đóng đề nghị', async ({ page }) => {
    await openTab(page)
    const row = await findRow(page, requestCode)
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.locator('td').nth(2).click()

    const drawer = page.getByTestId('drawer_de_nghi_thu_hoi')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByTestId('drawer_title')).toHaveText(requestCode)
    await expect(drawer.getByText('Thông tin tài sản đề nghị thu hồi')).toBeVisible()
    await expect(drawer.getByTestId('row_drawer_tai_san')).toContainText(assetName)
    await expect(drawer.getByTestId('btn_drawer_dong')).toBeVisible()
    await page.screenshot({ path: test.info().outputPath('drawer-chi-tiet.png') })

    await drawer.getByTestId('btn_drawer_thu_hoi').click()
    const dialog = page.getByTestId('dlg_thu_hoi_tai_san')
    await expect(dialog).toBeVisible({ timeout: 20_000 })
    await expect(dialog.getByTestId('inp_so_bien_ban')).toHaveValue(/^TH-\d+$/, { timeout: 20_000 })
    // Dialog nạp thông tin người giữ bất đồng bộ: bấm quá sớm chỉ ra toast "Phòng ban là bắt buộc" và không gọi API (hành vi sẵn có
    // của dialog Thu hồi) -> thử lại đến khi dialog đóng. Dừng thử khi dialog đã đóng để không bấm vào phần tử đã gỡ.
    await expect(async () => {
      if (await dialog.isHidden()) return
      await dialog.getByTestId('btn_luu').click({ timeout: 5_000 })
      await expect(dialog).toBeHidden({ timeout: 6_000 })
    }).toPass({ timeout: 45_000 })
    await expect(drawer).toBeHidden()

    // BE tự đóng đề nghị nguồn: COMPLETED + kết quả trỏ phiếu thu hồi; tài sản về kho
    const request = await api<{ status: number; resultEntityType?: number; resultEntityId?: string }>(page, 'GET', `/api/taisan/v1/asset-requests/${requestId}`)
    expect(request.data?.status).toBe(STATUS_COMPLETED)
    expect(request.data?.resultEntityType).toBe(ENTITY_ALLOCATION)
    expect(request.data?.resultEntityId).toBeTruthy()
    const asset = await api<{ status: number }>(page, 'GET', `/api/taisan/v1/assets/${assetId}`)
    expect(asset.data?.status).toBe(STATUS_IN_STOCK)

    // Đề nghị đã đóng nên biến khỏi tab
    await findRow(page, requestCode)
    await expect(page.getByTestId('row_de_nghi_thu_hoi').filter({ hasText: requestCode })).toHaveCount(0, { timeout: 20_000 })
  })

  test('dọn dữ liệu: xóa tài sản E2E và cấu hình quy trình duyệt tạm', async ({ page }) => {
    await deleteAssetByName(page, assetName)
    if (workflowId) await api(page, 'DELETE', `/api/taisan/v1/workflow-configs/${workflowId}`)
  })
})
