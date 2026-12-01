import { test, expect, type Page } from '@playwright/test'
import {
  createAsset, deleteAllByName, gotoDanhSachTaiSan, pickCombo, rowAction, runCode, searchAsset, shownText, toast, vnDate,
} from '../../helpers/taisan'
import { cleanupMaintenance, saveInProgress } from '../../helpers/bao-duong'

/**
 * TaiSanApp > Tài sản cho mượn: icon hover tab "Danh sách tài sản đang cho mượn" (Thu hồi / Sửa chữa / Bảo dưỡng), Bên mượn chọn sẵn,
 * chặn Sửa chữa + Bảo dưỡng tài sản Cho mượn nội bộ, Mã tài sản tab nội bộ dạng link. nc-tai-san-cho-muon-hover-sua-chua-bao-duong-dong-nhat-form-2026-10-21.
 * Case: LH-00..05. Dữ liệu E2E-<runId>-LH*; dọn: hoàn thành bảo dưỡng + xóa tài sản + xóa khách hàng E2E.
 */
const ROUTE = '/#/tai-san/tai-san/tai-san-cho-muon'
const CODE_A = runCode('LH-NGOAI')
const CODE_B = runCode('LH-NOIBO')
const BASEINDEX = process.env.E2E_BASEINDEX_API ?? 'https://baseindex.vtax.id.vn'
const CUSTOMER = runCode('LH-KH')
let customerId = ''
const token = (page: Page) => page.evaluate(() => localStorage.getItem('vtn_access_token') ?? '')

const MSG_NOI_BO =
  'Tài sản đang cho mượn nội bộ. Vui lòng thu hồi tài sản cho mượn về trước khi thực hiện thao tác này.'

async function gotoPage(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await expect(page.getByTestId('page_tai_san_cho_muon')).toBeVisible({ timeout: 20_000 })
}

/** Gõ tìm kiếm và chờ phản hồi của đúng từ khóa (debounce 800ms) */
async function searchOnPage(page: Page, text: string): Promise<void> {
  const resp = page
    .waitForResponse(r => r.url().includes('/asset-loans') && r.url().includes(`keyword=${encodeURIComponent(text)}`), { timeout: 15_000 })
    .catch(() => undefined)
  await page.getByTestId('i_tim_kiem').fill(text)
  await resp
  await page.waitForTimeout(300)
}

async function openAssetsTabRow(page: Page, name: string) {
  await gotoPage(page)
  await page.getByTestId('tab_tai_san').click()
  await searchOnPage(page, name)
  const row = page.getByTestId('row_tai_san_dang_cho_muon').filter({ hasText: name })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  await row.hover()
  return row
}

test.describe.configure({ mode: 'serial' })

test.describe('Tài sản cho mượn: hover Sửa chữa/Bảo dưỡng + chặn nội bộ', () => {
  test('LH-00: chuẩn bị 1 tài sản cho mượn bên ngoài + 1 tài sản cho mượn nội bộ', async ({ page }) => {
    await createAsset(page, CODE_A)
    await createAsset(page, CODE_B)
    const res = await page.request.post(`${BASEINDEX}/api/base/v1/customers`, {
      headers: { Authorization: `Bearer ${await token(page)}` }, data: { code: CUSTOMER, name: CUSTOMER, status: 1 },
    })
    const body = await res.json()
    expect(body.success, JSON.stringify(body)).toBe(true)
    customerId = body.data.id

    // Cho mượn bên ngoài
    await gotoDanhSachTaiSan(page)
    await rowAction(page, await searchAsset(page, CODE_A), 'act_row_cho_muon')
    await expect(page.getByTestId('dlg_cho_muon_tai_san')).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBCM\d{5}$/, { timeout: 15_000 })
    await pickCombo(page, 'cmb_ben_muon', CUSTOMER)
    await page.getByTestId('inp_thoi_han').fill('3')
    await page.getByTestId('inp_vi_tri_ben_muon').fill('Phòng khách E2E')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cho mượn 1 tài sản' })).toBeVisible({ timeout: 25_000 })

    // Cho mượn nội bộ
    await gotoDanhSachTaiSan(page)
    await rowAction(page, await searchAsset(page, CODE_B), 'act_row_cho_muon_noi_bo')
    await expect(page.getByTestId('dlg_cho_muon_noi_bo')).toBeVisible()
    await expect(page.getByTestId('inp_so_bien_ban')).toHaveValue(/^BBCN\d{5}$/, { timeout: 15_000 })
    await pickCombo(page, 'cmb_phong_ban_muon')
    await page.getByTestId('btn_luu').click()
    await expect(toast(page).filter({ hasText: 'Đã cho mượn 1 tài sản' })).toBeVisible({ timeout: 25_000 })
  })

  test('LH-01: tab Danh sách tài sản đang cho mượn: hover dòng hiện đủ Thu hồi / Sửa chữa / Bảo dưỡng', async ({ page }) => {
    const row = await openAssetsTabRow(page, CODE_A)
    await expect(row.getByTestId('btn_row_thu_hoi_tai_san')).toBeVisible()
    await expect(row.getByTestId('btn_row_sua_chua')).toBeVisible()
    await expect(row.getByTestId('btn_row_bao_duong')).toBeVisible()
    await expect(row.locator('[data-qa^="btn_row_"]')).toHaveCount(3)
  })

  test('LH-02: tab Cho mượn nội bộ: Mã tài sản hiện màu link (khác màu chữ thường) và bấm mở chi tiết tài sản', async ({ page }) => {
    await gotoPage(page)
    await page.getByTestId('tab_noi_bo').click()
    await searchOnPage(page, CODE_B)
    const irow = page.getByTestId('row_tai_san_cho_muon_noi_bo').filter({ hasText: CODE_B })
    await expect(irow).toHaveCount(1, { timeout: 20_000 })
    const link = irow.getByTestId('lnk_asset_code')
    await expect(link).toBeVisible()
    const colors = await link.evaluate(el => {
      const td = el.closest('td') as HTMLElement
      return { link: getComputedStyle(el).color, cell: getComputedStyle(td).color }
    })
    expect(colors.link, `màu link ${colors.link} phải khác màu chữ thường ${colors.cell}`).not.toBe(colors.cell)
    await link.click()
    await expect(page.getByRole('dialog').first()).toBeVisible({ timeout: 20_000 })
    await expect.poll(async () => shownText(page), { timeout: 20_000 }).toContain(CODE_B)
    await page.keyboard.press('Escape')
  })

  test('LH-03: Sửa chữa từ tab 2: mở dialog, "Bên thuê/Bên mượn" chọn sẵn + hiện nhãn Bên mượn, lưu (đã hoàn thành) → tài sản vẫn Đang cho mượn', async ({ page }) => {
    const row = await openAssetsTabRow(page, CODE_A)
    await row.getByTestId('btn_row_sua_chua').click()
    const dlg = page.getByRole('dialog').filter({ hasText: 'Sửa chữa/bảo hành tài sản' })
    await expect(dlg).toBeVisible({ timeout: 25_000 })
    await expect(dlg.getByTestId('radio_repairLocation_AT_LESSEE')).toHaveAttribute('data-state', 'checked', { timeout: 15_000 })
    // Tên bên mượn tải bất đồng bộ (và nằm ở phần cuộn của dialog): chờ giá trị ô rồi mới kiểm nhãn
    await expect(dlg.getByTestId('inp_lesseeName')).toHaveValue(CUSTOMER, { timeout: 25_000 })
    await expect(dlg.getByText('Bên mượn', { exact: true })).toBeVisible()
    await dlg.getByTestId('sel_severity').selectOption({ index: 1 })
    await dlg.getByTestId('chk_isCompleted').click()
    await dlg.getByTestId('dt_estimatedReturnDate').fill(vnDate())
    await dlg.getByTestId('btn_save').click()
    await expect(dlg).toBeHidden({ timeout: 40_000 })
    // Sửa xong về lại "Đang cho mượn": dòng vẫn còn ở tab 2
    const again = await openAssetsTabRow(page, CODE_A)
    await expect(again).toHaveCount(1)
  })

  test('LH-04: Bảo dưỡng từ tab 2: mở dialog, "Bên thuê/Bên mượn" chọn sẵn + nhãn Bên mượn, lưu "đang bảo dưỡng"', async ({ page }) => {
    const row = await openAssetsTabRow(page, CODE_A)
    await row.getByTestId('btn_row_bao_duong').click()
    await expect(page.getByTestId('inp_recordCode')).toHaveValue(/^BD-/, { timeout: 40_000 })
    await expect(page.getByTestId('rd_lessee_borrower')).toHaveAttribute('data-state', 'checked', { timeout: 15_000 })
    await expect(page.getByText('Bên mượn', { exact: true })).toBeVisible({ timeout: 25_000 })
    await saveInProgress(page, 'E2E bảo dưỡng tài sản đang cho mượn')
  })

  test('LH-05: Cho mượn nội bộ: Sửa chữa và Bảo dưỡng (từ Danh sách tài sản) bị chặn bằng đúng thông báo, dialog không mở', async ({ page }) => {
    for (const action of ['act_row_sua_chua', 'act_row_bao_duong']) {
      await gotoDanhSachTaiSan(page)
      const row = await searchAsset(page, CODE_B)
      await rowAction(page, row, action)
      await expect(toast(page).filter({ hasText: MSG_NOI_BO }).last()).toBeVisible({ timeout: 15_000 })
      await expect(page.getByTestId('inp_recordCode')).toHaveCount(0)
      await expect(page.getByTestId('inp_reportNo')).toHaveCount(0)
    }
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: process.env.E2E_AUTH_FILE ?? 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await cleanupMaintenance(page, CODE_A).catch(() => undefined)
    await deleteAllByName(page, CODE_B).catch(() => undefined)
    if (customerId) {
      await page.request.delete(`${BASEINDEX}/api/base/v1/customers/${customerId}`, {
        headers: { Authorization: `Bearer ${await token(page)}` },
      }).catch(() => undefined)
    }
    await ctx.close()
  })
})
