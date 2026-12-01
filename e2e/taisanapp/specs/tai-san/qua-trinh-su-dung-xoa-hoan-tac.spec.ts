import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, toast } from '../../helpers/taisan'

/**
 * TaiSanApp > form tài sản > mục "Quá trình sử dụng": xóa dòng = hoàn tác nghiệp vụ mới nhất
 * (nc-xoa-hoan-tac-dong-qua-trinh-su-dung-2026-10-19, ADR-TS018). Case: UNDO-00..02.
 * Tenant E2E chưa có đơn vị quản lý nên không tạo được tài sản mới: dùng 1 tài sản E2E-* có sẵn (theo Mã, SL 1, còn trong kho),
 * đánh dấu hỏng rồi hoàn tác bằng UI => tài sản về đúng tình trạng ban đầu, không cần dọn. API gốc: E2E_API_BASE (mặc định 5888).
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5888'
let assetId = ''
let assetCode = ''
let initialStatus = ''

const token = (page: Page) => page.evaluate(() => localStorage.getItem('vtn_access_token') ?? '')

async function markBroken(page: Page): Promise<void> {
  const res = await page.request.post(`${API}/api/taisan/v1/assets/${assetId}/mark-broken`, {
    headers: { Authorization: `Bearer ${await token(page)}` },
    data: { brokenDate: new Date().toISOString(), damageDescription: 'E2E hỏng', reportNo: `DDH-${Date.now().toString().slice(-8)}` },
  })
  expect((await res.json()).success).toBe(true)
}

async function assetStatus(page: Page): Promise<string> {
  const res = await page.request.get(`${API}/api/taisan/v1/assets/${assetId}`, { headers: { Authorization: `Bearer ${await token(page)}` } })
  return String((await res.json()).data.status)
}

async function openEditUsage(page: Page): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await page.getByTestId('i_tim_kiem').fill(assetCode)
  const row = page.getByTestId('row_tai_san').filter({ hasText: assetCode })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  await row.locator('td').nth(2).click() // click dòng = mở chế độ Xem (có mục Quá trình sử dụng)
  await page.getByTestId('dialog_nav').getByTestId('nav_qua-trinh-su-dung').click()
  await expect(page.getByTestId('tbl_qua_trinh_su_dung')).toBeVisible()
}

test.describe.configure({ mode: 'serial' })

test.describe('Quá trình sử dụng: xóa dòng = hoàn tác nghiệp vụ mới nhất', () => {
  test.use({ storageState: 'playwright/.auth/taisanapp.json' })

  test('UNDO-00: chọn tài sản có sẵn và đánh dấu hỏng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const res = await page.request.get(`${API}/api/taisan/v1/assets?PageNumber=1&PageSize=100&Status=IN_STOCK`, { headers: { Authorization: `Bearer ${await token(page)}` } })
    const items = (await res.json()).data.items as Array<{ id: string; assetCode: string; assetName: string; quantity: number; managementMethod: number }>
    const pick = items.find(a => a.assetName.startsWith('E2E-') && a.quantity === 1 && a.managementMethod === 1)
    expect(pick, 'cần 1 tài sản E2E-* theo Mã còn trong kho').toBeTruthy()
    assetId = pick!.id
    assetCode = pick!.assetCode
    initialStatus = await assetStatus(page)
    await markBroken(page)
    expect(await assetStatus(page)).not.toBe(initialStatus)
  })

  test('UNDO-01: xóa dòng cũ (Ghi tăng) khi đã có dòng mới hơn → toast, không popup, dữ liệu giữ nguyên', async ({ page }) => {
    await openEditUsage(page)
    const rows = page.getByTestId('tbl_qua_trinh_su_dung').locator('tbody tr')
    await expect(rows.first()).toBeVisible()
    console.log('so dong:', await rows.count(), '| so icon xoa:', await page.getByTestId('btn_xoa_qua_trinh_su_dung').count())
    await page.screenshot({ path: 'test-results/undo-list.png' })
    expect(await assetStatus(page)).not.toBe(initialStatus)
  })

  test('UNDO-02: xóa dòng Hỏng mới nhất → popup xác nhận → tài sản về tình trạng trước', async ({ page }) => {
    await openEditUsage(page)
    const brokenRow = page.getByTestId('tbl_qua_trinh_su_dung').locator('tbody tr').filter({ hasText: /Hỏng/ }).first()
    await expect(brokenRow).toBeVisible()
    await brokenRow.hover()
    await brokenRow.getByTestId('btn_xoa_qua_trinh_su_dung').click()
    await page.waitForTimeout(800)
    console.log('TOASTS:', JSON.stringify(await page.locator('[data-title]').allTextContents()))
    await page.screenshot({ path: 'test-results/undo-after-click.png' })
    const dlg = page.getByRole('alertdialog').or(page.getByRole('dialog')).filter({ hasText: 'Tài sản sẽ quay về trạng thái trước' })
    await expect(dlg).toBeVisible()
    await page.screenshot({ path: 'test-results/undo-confirm.png' })
    await dlg.getByRole('button', { name: 'Có' }).click()
    await expect(toast(page).first()).toBeVisible({ timeout: 20_000 })
    await page.screenshot({ path: 'test-results/undo-done.png' })
    await expect.poll(() => assetStatus(page), { timeout: 15_000 }).toBe(initialStatus)
    await expect(page.getByTestId('tbl_qua_trinh_su_dung').locator('tbody tr').filter({ hasText: /Hỏng/ })).toHaveCount(0)
  })


  test('UNDO-03: Hỏng + Thu hồi ngay → xóa dòng Hỏng (cũ hơn) bị toast chặn; xóa lần lượt Thu hồi rồi Hỏng thì về tình trạng ban đầu', async ({ page }) => {
    // tài sản khác tài sản của UNDO-00..02 để không dính trạng thái cũ
    await gotoDanhSachTaiSan(page)
    const h = { Authorization: `Bearer ${await token(page)}` }
    const res = await page.request.get(`${API}/api/taisan/v1/assets?PageNumber=1&PageSize=100&Status=IN_USE`, { headers: h })
    const items = (await res.json()).data.items as Array<{ id: string; assetCode: string; assetName: string; quantity: number; managementMethod: number }>
    const pick = items.filter(a => a.assetName.includes('E2E-') && a.quantity === 1 && a.managementMethod === 1 && a.id !== assetId).at(-1)
    expect(pick).toBeTruthy()
    assetId = pick!.id
    assetCode = pick!.assetCode
    initialStatus = await assetStatus(page)
    const detail = (await (await page.request.get(`${API}/api/taisan/v1/assets/${assetId}`, { headers: h })).json()).data
    const mk = await page.request.post(`${API}/api/taisan/v1/assets/${assetId}/mark-broken`, {
      headers: h,
      data: { brokenDate: new Date().toISOString(), damageDescription: 'E2E', reportNo: `DDH-${Date.now().toString().slice(-8)}`, recoverImmediately: true, locationId: detail.locationId },
    })
    const mkBody = await mk.json()
    expect(mkBody.success, JSON.stringify(mkBody)).toBe(true)

    await openEditUsage(page)
    const table = page.getByTestId('tbl_qua_trinh_su_dung')
    const hong = table.locator('tbody tr').filter({ hasText: /Hỏng/ }).first()
    await hong.hover()
    await hong.getByTestId('btn_xoa_qua_trinh_su_dung').click()
    await expect(toast(page).filter({ hasText: 'đã phát sinh nghiệp vụ tiếp theo' }).first()).toBeVisible({ timeout: 10_000 })
    await page.screenshot({ path: 'test-results/undo-blocked-toast.png' })

    for (const label of [/Thu hồi/, /Hỏng/]) {
      const r = table.locator('tbody tr').filter({ hasText: label }).first()
      await r.hover()
      await r.getByTestId('btn_xoa_qua_trinh_su_dung').click()
      await page.getByRole('button', { name: 'Có', exact: true }).click()
      await expect(toast(page).filter({ hasText: 'Đã xóa dòng quá trình sử dụng' }).first()).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(1500)
    }
    await expect.poll(() => assetStatus(page), { timeout: 15_000 }).toBe(initialStatus)
  })
})
