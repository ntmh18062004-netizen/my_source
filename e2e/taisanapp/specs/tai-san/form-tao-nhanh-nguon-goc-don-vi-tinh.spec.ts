import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, openAddDialog, pickAssetType, pickCombo, runCode } from '../../helpers/taisan'

/**
 * Form "Thêm tài sản": nút "..." > "Thêm mới" của Nguồn gốc và Đơn vị tính dùng dialog
 * `TsQuickCatalogDialog` ghi vào TaiSanApi (không còn dialog của BaseIndexApp).
 * Dọn dữ liệu thử qua API bằng token của phiên đăng nhập. API gốc: E2E_API_BASE (mặc định 5888).
 */
const API = process.env.E2E_API_BASE ?? 'http://localhost:5888'

async function token(page: Page): Promise<string> {
  return page.evaluate(() => localStorage.getItem('vtn_access_token') ?? '')
}

async function quickCreate(page: Page, opts: { combo: string; picker: string; key: string; path: string; name: string }) {
  const expand = page.getByTestId(opts.combo).locator('xpath=ancestor::div[.//button[@title="Xem đầy đủ / Tạo mới"]][1]').getByTitle('Xem đầy đủ / Tạo mới').first()
  await expand.click()
  await expect(page.getByTestId(opts.picker)).toBeVisible()
  await page.getByTestId(opts.picker).getByTestId('btn_them_moi').click()
  await page.getByTestId(`inp_${opts.key}_ten`).fill(opts.name)
  const created = page.waitForResponse(r => r.url().includes(opts.path) && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  const res = await created
  expect(res.url(), 'phải gọi TaiSanApi, không gọi Base').toContain(new URL(API).host)
  const body = await res.json()
  expect(body.success, JSON.stringify(body)).toBe(true)
  return body.data.id as string
}

test.describe('Thêm tài sản — tạo nhanh Nguồn gốc / Đơn vị tính (TaiSanApi)', () => {
  test.use({ storageState: 'playwright/.auth/taisanapp.json' })

  test('tạo nhanh Đơn vị tính và Nguồn gốc → tự chọn vào form, ghi vào TaiSanApi', async ({ page }) => {
    const unitName = runCode('DVT')
    const originName = runCode('NG')
    const ids: { unit?: string; origin?: string } = {}
    try {
      await gotoDanhSachTaiSan(page)
      await openAddDialog(page)

      ids.unit = await quickCreate(page, { combo: 'cmb_unitName', picker: 'dlg_picker_don_vi_tinh', key: 'don_vi_tinh', path: '/api/base/v1/units', name: unitName })
      await expect(page.getByTestId('cmb_unitName')).toContainText(unitName)

      ids.origin = await quickCreate(page, { combo: 'cmb_origin', picker: 'dlg_picker_nguon_goc', key: 'nguon_goc', path: '/api/base/v1/asset-sources', name: originName })
      await expect(page.getByTestId('cmb_origin')).toContainText(originName)
    } finally {
      const t = await token(page)
      const h = { Authorization: `Bearer ${t}` }
      if (ids.unit) await page.request.delete(`${API}/api/base/v1/units/${ids.unit}`, { headers: h })
      if (ids.origin) await page.request.delete(`${API}/api/base/v1/asset-sources/${ids.origin}`, { headers: h })
    }
  })

  test('chọn Nguồn gốc khi đã có Loại + Tên → tự tạo hồ sơ gốc qua TaiSanApi (fixed-assets / tools-equipment)', async ({ page }) => {
    const originName = runCode('NGHS')
    let originId = ''
    let profile: { path: string; id: string } | undefined
    try {
      await gotoDanhSachTaiSan(page)
      const h = { Authorization: `Bearer ${await token(page)}` }
      const mk = await page.request.post(`${API}/api/base/v1/asset-sources`, { headers: h, data: { name: originName } })
      originId = (await mk.json()).data.id
      await openAddDialog(page)
      await pickAssetType(page, 'code', 0)
      await page.getByTestId('inp_assetName').fill(runCode('HS'))
      // Hồ sơ gốc chỉ tự tạo khi đã chọn phân loại (radio "Là tài sản cố định")
      await page.getByTestId('r_taiSanCoDinh').check()
      const created = page.waitForResponse(r => /base.v1.(fixed-assets|tools-equipment)$/.test(r.url()) && r.request().method() === 'POST')
      await pickCombo(page, 'cmb_origin', originName)
      const res = await created
      expect(res.url()).toContain(new URL(API).host)
      const body = await res.json()
      expect(body.success, JSON.stringify(body)).toBe(true)
      profile = { path: new URL(res.url()).pathname, id: body.data.id }
    } finally {
      const h = { Authorization: `Bearer ${await token(page)}` }
      if (profile) await page.request.delete(`${API}${profile.path}/${profile.id}`, { headers: h })
      if (originId) await page.request.delete(`${API}/api/base/v1/asset-sources/${originId}`, { headers: h })
    }
  })
})
