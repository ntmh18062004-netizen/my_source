import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: TÌM KIẾM THEO CỘT HIỂN THỊ (bug 6acdea924c63d2e13ac1534d).
 * CHỈ ĐỌC: không tạo/sửa/xóa dữ liệu. Lấy dòng đầu của lưới làm mẫu rồi tìm theo giá trị của
 * từng cột (mã, tên, đơn vị quản lý, người quản lý, vị trí). Mẫu lấy từ dữ liệu có sẵn nên spec
 * không phụ thuộc dữ liệu cố định; ô trống thì bỏ qua ca đó (ghi rõ lý do).
 * Bắt được: ô tìm kiếm chỉ khớp mã/tên thay vì mọi cột đang hiển thị (bug gốc).
 */

type Sample = { code: string; name: string; unit: string; person: string; location: string }

async function sampleFirstRow(page: Page): Promise<Sample> {
  const headers = (await page.getByRole('columnheader').allInnerTexts()).map(s => s.trim().replace(/\s+/g, ' '))
  const row = page.getByTestId('row_tai_san').first()
  await expect(row).toBeVisible({ timeout: 20_000 })
  const cells = (await row.locator('td').allInnerTexts()).map(s => s.trim())
  const byHeader = (label: string) => {
    const idx = headers.findIndex(h => h.startsWith(label))
    return idx >= 0 ? (cells[idx] ?? '') : ''
  }
  const code = ((await row.getByTestId('lnk_asset_code').textContent()) ?? '').trim()
  return {
    code,
    name: byHeader('Tên tài sản'),
    unit: byHeader('Đơn vị quản lý'),
    person: byHeader('Người quản lý'),
    location: byHeader('Vị trí tài sản'),
  }
}

/** Mọi dòng đang hiển thị phải chứa từ khóa ở một cột nào đó (kết quả đúng là khớp theo cột) */
async function expectVisibleRowsContain(page: Page, term: string): Promise<void> {
  await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 20_000 })
  await expect(async () => {
    const texts = await page.getByTestId('row_tai_san').allInnerTexts()
    expect(texts.length).toBeGreaterThan(0)
    for (const t of texts) expect(t.toLowerCase(), `dòng không chứa "${term}"`).toContain(term.toLowerCase())
  }).toPass({ timeout: 20_000 })
}

test.describe('Danh sách tài sản: tìm kiếm theo cột hiển thị (chỉ đọc)', () => {
  let sample: Sample

  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'playwright/.auth/taisanapp.json' })
    const page = await ctx.newPage()
    await gotoDanhSachTaiSan(page)
    sample = await sampleFirstRow(page)
    await ctx.close()
  })

  test('TK-01: tìm theo MÃ tài sản → dòng mẫu xuất hiện', async ({ page }) => {
    test.skip(!sample.code, 'Dòng mẫu không có mã')
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(sample.code)
    await expect(page.getByTestId('row_tai_san').filter({ hasText: sample.code })).toHaveCount(1, { timeout: 20_000 })
  })

  test('TK-02: tìm theo TÊN tài sản → mọi dòng khớp tên', async ({ page }) => {
    test.skip(!sample.name, 'Dòng mẫu không có tên')
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(sample.name)
    await expectVisibleRowsContain(page, sample.name)
  })

  test('TK-03: tìm theo ĐƠN VỊ QUẢN LÝ (cột không thuộc mã/tên) → mọi dòng khớp đơn vị', async ({ page }) => {
    test.skip(!sample.unit, 'Dòng mẫu không có đơn vị quản lý')
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(sample.unit)
    await expectVisibleRowsContain(page, sample.unit)
  })

  test('TK-04: tìm theo NGƯỜI QUẢN LÝ → mọi dòng khớp người quản lý', async ({ page }) => {
    test.skip(!sample.person, 'Dòng mẫu không có người quản lý')
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(sample.person)
    await expectVisibleRowsContain(page, sample.person)
  })

  test('TK-05: tìm theo VỊ TRÍ tài sản → mọi dòng khớp vị trí', async ({ page }) => {
    test.skip(!sample.location, 'Dòng mẫu không có vị trí')
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(sample.location)
    await expectVisibleRowsContain(page, sample.location)
  })
})

test.describe('Tài sản đi thuê: tìm theo BÊN CHO THUÊ (chỉ đọc)', () => {
  test('TK-06: tìm theo tên BÊN CHO THUÊ → mọi dòng khớp bên cho thuê', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByRole('link', { name: 'Tài sản đi thuê' }).first().click()
    const headers = (await page.getByRole('columnheader').allInnerTexts()).map(s => s.trim().replace(/\s+/g, ' '))
    const idx = headers.findIndex(h => h.startsWith('Bên cho thuê'))
    test.skip(idx < 0, 'Màn Tài sản đi thuê không có cột Bên cho thuê')
    const row = page.getByTestId('row_tai_san').first()
    await expect(row).toBeVisible({ timeout: 20_000 })
    const supplier = ((await row.locator('td').allInnerTexts())[idx] ?? '').trim()
    test.skip(!supplier || supplier === '-', 'Dữ liệu mẫu chưa có bên cho thuê')
    await page.getByTestId('i_tim_kiem').fill(supplier)
    await expectVisibleRowsContain(page, supplier)
  })
})
