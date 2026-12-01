import { test, expect, type Page, type Route } from '@playwright/test'

/**
 * TaiSanApp > Vận hành > Sửa chữa > tab "Biên bản": dialog Xem/Sửa dòng "Hủy tài sản" (12) và "Đề nghị thanh lý" (19)
 * (xem docs/Nang-cap/nc-bien-ban-huy-thanh-ly-xem-sua-2026-10-14.md).
 *
 * Cần: FE :3000 + đã đăng nhập (storageState playwright/.auth/user.json). Chưa có phiên đăng nhập → test tự skip.
 * BE-1..BE-6 (inbox 6acf45d64c63d2e13ac160c9) chưa xong nên spec MOCK 3 nhóm endpoint liên quan bằng `page.route`
 * (sổ `reports/asset-ledger`, `asset-cancellations/.../items`, `asset-disposal-proposals/.../items`); mọi API khác vẫn gọi
 * BE thật. Khi BE xong, bỏ `mockApis` để chạy với BE thật (kèm dữ liệu có dòng Hủy / Đề nghị thanh lý).
 * Mọi selector bám `data-qa`.
 */
const ROUTE = '/#/tai-san/tai-san/van-hanh/sua-chua'

const ok = (data: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) })

const ledgerRow = (over: Record<string, unknown>) => ({
  id: 'led',
  occurredAt: '2026-10-14T00:00:00',
  quantity: 1,
  statusBefore: 0,
  statusAfter: 13,
  assetId: 'ts1',
  assetCode: 'M-DH.00004',
  assetName: 'MA - Điều hòa 4',
  assetTypeName: 'MA - Điều hòa',
  ...over,
})

type Captured = { cancelPut?: Record<string, unknown>; proposalPut?: Record<string, unknown>; ledgerCalls: number }

async function mockApis(page: Page): Promise<Captured> {
  const cap: Captured = { ledgerCalls: 0 }

  await page.route('**/api/taisan/v1/reports/asset-ledger**', (route: Route) => {
    cap.ledgerCalls++
    return route.fulfill(
      ok({
        total: 2,
        items: [
          ledgerRow({ id: 'l1', occurrenceType: 12, refType: 18, refId: 'phieu1', refItemId: 'dong1', refCode: 'SBB0071', reason: 'hỏng nặng' }),
          ledgerRow({ id: 'l2', occurrenceType: 19, refType: 19, refId: 'phieu9', refItemId: 'dong9', refCode: 'SBB0072', statusAfter: 5 }),
        ],
      })
    )
  })

  await page.route('**/api/taisan/v1/asset-cancellations/phieu1/items/dong1', async (route: Route) => {
    if (route.request().method() === 'PUT') cap.cancelPut = route.request().postDataJSON()
    return route.fulfill(
      ok({ cancelId: 'phieu1', cancelNo: 'SBB0071', cancelDate: '2026-10-14T00:00:00', item: { reason: 'hỏng nặng' }, attachmentFileIds: [] })
    )
  })

  await page.route('**/api/taisan/v1/asset-disposal-proposals/phieu9/items/dong9', async (route: Route) => {
    if (route.request().method() === 'PUT') cap.proposalPut = route.request().postDataJSON()
    return route.fulfill(
      ok({
        proposalId: 'phieu9',
        proposalNo: 'SBB0072',
        proposalDate: '2026-10-14T00:00:00',
        item: { reasonId: 'r1', reasonName: 'hỏng nặng', disposalPlan: 'bán phế liệu', note: 'ghi chú cũ' },
        attachmentFileIds: [],
      })
    )
  })

  return cap
}

async function openBienBanTab(page: Page) {
  await page.goto(ROUTE)
  await page.waitForLoadState('networkidle')
  test.skip(page.url().includes('/auth/login'), 'Chưa đăng nhập: tạo playwright/.auth/user.json rồi chạy lại')
  await page.locator('[data-qa="tab_bien-ban"]').click()
  await expect(page.locator('[data-qa="row_bien_ban"]')).toHaveCount(2)
}

const row = (page: Page, i: number) => page.locator('[data-qa="row_bien_ban"]').nth(i)

test.describe('Biên bản Hủy tài sản - dialog Xem/Sửa', () => {
  test('Xem: đủ trường, mọi ô khóa, chỉ có nút Đóng', async ({ page }) => {
    await mockApis(page)
    await openBienBanTab(page)
    await row(page, 0).locator('[data-qa="lnk_so_bien_ban"]').click()
    const dlg = page.locator('[data-qa="dlg_bien_ban_huy"]')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByText('Đánh dấu hủy tài sản')).toBeVisible()
    await expect(dlg.getByText('Thông tin ghi nhận tài sản đã hủy')).toBeVisible()
    await expect(dlg.locator('[data-qa="inp_bienBan_huy_soBienBan"]')).toHaveValue('SBB0071')
    await expect(dlg.locator('[data-qa="ta_bien_ban_huy_ly_do"]')).toBeDisabled()
    await expect(dlg.locator('[data-qa="btn_luu_bien_ban_huy"]')).toHaveCount(0)
    await dlg.locator('[data-qa="btn_dong"]').click()
    await expect(dlg).toBeHidden()
  })

  test('Sửa: đổi lý do + Lưu → PUT đúng payload, đóng dialog, tải lại bảng', async ({ page }) => {
    const cap = await mockApis(page)
    await openBienBanTab(page)
    const before = cap.ledgerCalls
    await row(page, 0).hover()
    await row(page, 0).locator('[data-qa="btn_sua_bien_ban"]').click()
    const dlg = page.locator('[data-qa="dlg_bien_ban_huy"]')
    await expect(dlg).toBeVisible()
    const reason = dlg.locator('[data-qa="ta_bien_ban_huy_ly_do"]')
    await expect(reason).toBeEnabled()
    await reason.fill('Lý do đã sửa')
    await dlg.locator('[data-qa="btn_luu_bien_ban_huy"]').click()
    await expect(dlg).toBeHidden()
    expect(cap.cancelPut).toMatchObject({ reason: 'Lý do đã sửa', cancelDate: '2026-10-14' })
    await expect.poll(() => cap.ledgerCalls).toBeGreaterThan(before)
  })
})

test.describe('Biên bản Đề nghị thanh lý - dialog Xem/Sửa', () => {
  test('Xem: đủ trường, mọi ô khóa', async ({ page }) => {
    await mockApis(page)
    await openBienBanTab(page)
    await row(page, 1).locator('[data-qa="lnk_so_bien_ban"]').click()
    const dlg = page.locator('[data-qa="dlg_bien_ban_de_nghi_thanh_ly"]')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByText('Thông tin đề nghị thanh lý')).toBeVisible()
    await expect(dlg.locator('[data-qa="inp_bienBan_dntl_soBienBan"]')).toHaveValue('SBB0072')
    await expect(dlg.locator('[data-qa="inp_bien_ban_dntl_phuong_an_xu_ly"]')).toBeDisabled()
    await expect(dlg.locator('[data-qa="inp_bien_ban_dntl_ghi_chu"]')).toBeDisabled()
    await dlg.locator('[data-qa="btn_dong"]').click()
    await expect(dlg).toBeHidden()
  })

  test('Sửa: đổi phương án + ghi chú + Lưu → PUT gửi đủ reasonId/disposalPlan/note/proposalDate', async ({ page }) => {
    const cap = await mockApis(page)
    await openBienBanTab(page)
    await row(page, 1).hover()
    await row(page, 1).locator('[data-qa="btn_sua_bien_ban"]').click()
    const dlg = page.locator('[data-qa="dlg_bien_ban_de_nghi_thanh_ly"]')
    await expect(dlg).toBeVisible()
    await dlg.locator('[data-qa="inp_bien_ban_dntl_phuong_an_xu_ly"]').fill('thanh lý nội bộ')
    await dlg.locator('[data-qa="inp_bien_ban_dntl_ghi_chu"]').fill('ghi chú mới')
    await dlg.locator('[data-qa="btn_luu_bien_ban_dntl"]').click()
    await expect(dlg).toBeHidden()
    expect(cap.proposalPut).toMatchObject({
      reasonId: 'r1',
      disposalPlan: 'thanh lý nội bộ',
      note: 'ghi chú mới',
      proposalDate: '2026-10-14',
    })
  })
})
