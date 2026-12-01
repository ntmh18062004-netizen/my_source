import { test, expect } from '@playwright/test'
import { BAOTRI_ROUTE, gotoBaoTri } from '../../helpers/bao-duong'

/**
 * TaiSanApp > Vận hành > Bảo dưỡng tài sản: MÀN HÌNH + HỆ THỐNG (luồng 2). Route /#/tai-san/van-hanh/bao-tri.
 * Case: BDM-01..05, BDH-01..03. (Quy định bảo dưỡng, Nhắc hạn, Công suất: spec riêng.)
 */
test.describe('Màn Bảo dưỡng tài sản', () => {
  test('BDM-01: tiêu đề và 4 tab, chuyển tab không lỗi', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(BAOTRI_ROUTE)
    await expect(page.getByText('Bảo dưỡng tài sản').first()).toBeVisible({ timeout: 20_000 })
    for (const [qa, label] of [['can-bao-duong', 'Tài sản cần bảo dưỡng'], ['dang-bao-duong', 'Đang bảo dưỡng'], ['theo-doi-cong-suat', 'Theo dõi công suất'], ['bien-ban', 'Biên bản']] as const) {
      const tab = page.getByTestId(`tab_${qa}`)
      await expect(tab).toContainText(label)
      await tab.click()
    }
    expect(errors).toEqual([])
  })

  test('BDM-02: tab Tài sản cần bảo dưỡng có nút Thiết lập QĐ bảo dưỡng và Thiết lập nhắc hạn', async ({ page }) => {
    await gotoBaoTri(page, 'can-bao-duong')
    await expect(page.getByTestId('btn_thiet_lap_qd')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('btn_thiet_lap_nhac_han')).toBeVisible()
    for (const qa of ['btn_lam_moi_1', 'btn_xuat_excel_1', 'btn_thiet_lap_bang_1']) await expect(page.getByTestId(qa), qa).toBeVisible()
  })

  test('BDM-03: lọc không có kết quả hiện trạng thái rỗng, không lỗi', async ({ page }) => {
    await gotoBaoTri(page, 'dang-bao-duong')
    await page.getByTestId('i_tim_kiem').fill('ZZZ-KHONG-CO-9999')
    await expect(page.getByTestId('row_dang_bao_duong')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.getByText(/Tổng số:\s*0/)).toBeVisible()
  })

  test('BDM-04: Làm mới từng tab gọi lại API 200', async ({ page }) => {
    for (const [tab, qa] of [['can-bao-duong', 'btn_lam_moi_1'], ['dang-bao-duong', 'btn_lam_moi_2'], ['theo-doi-cong-suat', 'btn_lam_moi_3'], ['bien-ban', 'btn_lam_moi_bien_ban']] as const) {
      await gotoBaoTri(page, tab)
      const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes('/api/taisan/'), { timeout: 20_000 })
      await page.getByTestId(qa).click()
      expect((await resp).status(), `Làm mới ${tab}`).toBeLessThan(400)
    }
  })

  test('BDM-05: Thiết lập bảng: ẩn cột "Tên tài sản" tab Đang bảo dưỡng, giữ sau F5, khôi phục', async ({ page }) => {
    const header = page.getByRole('columnheader', { name: /Tên\s*tài\s*sản/ })
    const toggle = async (): Promise<void> => {
      await page.getByTestId('btn_thiet_lap_bang_2').click()
      await expect(page.getByText('Thiết lập bảng')).toBeVisible()
      const idx = await page.evaluate(() => {
        const boxes = Array.from(document.querySelectorAll('input[type=checkbox]'))
        const labels = Array.from(document.querySelectorAll('*')).filter(e => e.children.length === 0 && (e.textContent || '').trim() === 'Tên tài sản')
        for (const label of labels.reverse()) {
          let p: Element | null = label
          while (p && p.querySelectorAll('input[type=checkbox]').length < 1) p = p.parentElement
          if (p && p.querySelectorAll('input[type=checkbox]').length === 1 && !/Mã tài sản/.test(p.textContent || '')) return boxes.indexOf(p.querySelector('input[type=checkbox]') as HTMLInputElement)
        }
        return -1
      })
      expect(idx, 'không tìm thấy dòng "Tên tài sản" trong panel').toBeGreaterThanOrEqual(0)
      const box = page.locator('input[type=checkbox]').nth(idx)
      if (await box.isChecked()) await box.uncheck()
      else await box.check()
      await page.getByRole('button', { name: 'Lưu', exact: true }).click()
    }
    await gotoBaoTri(page, 'dang-bao-duong')
    await expect(header.first()).toBeVisible({ timeout: 20_000 })
    await toggle()
    await expect(header).toHaveCount(0, { timeout: 10_000 })
    await page.reload()
    await page.getByTestId('tab_dang-bao-duong').click()
    await expect(page.getByTestId('btn_lam_moi_2')).toBeVisible({ timeout: 20_000 })
    await expect(header, 'Cột đã ẩn hiện lại sau F5').toHaveCount(0)
    await toggle()
    await expect(header.first()).toBeVisible({ timeout: 10_000 })
  })

  test('BDH-01: mở từng tab không lỗi JS và không request 4xx/5xx', async ({ page }) => {
    const jsErrors: string[] = []
    const bad: string[] = []
    page.on('pageerror', e => jsErrors.push(e.message))
    page.on('response', r => {
      if (r.status() >= 400 && r.url().includes('/api/')) bad.push(`${r.status()} ${r.request().method()} ${r.url().split('/api/')[1]?.slice(0, 80)}`)
    })
    await page.goto(BAOTRI_ROUTE)
    for (const tab of ['can-bao-duong', 'dang-bao-duong', 'theo-doi-cong-suat', 'bien-ban'] as const) {
      await page.getByTestId(`tab_${tab}`).click()
      await page.waitForTimeout(1500) // chờ tab nạp dữ liệu
    }
    expect(jsErrors, `Lỗi JS: ${jsErrors.join(' | ')}`).toEqual([])
    expect(bad, `Request lỗi: ${bad.join(' | ')}`).toEqual([])
  })

  test('BDH-02: F5 giữ đúng màn Bảo dưỡng và phiên đăng nhập', async ({ page }) => {
    await gotoBaoTri(page, 'dang-bao-duong')
    await page.reload()
    await expect(page.getByTestId('tab_dang-bao-duong')).toBeVisible({ timeout: 20_000 })
    expect(page.url()).toContain('van-hanh/bao-tri')
  })

  test('BDH-03: chưa đăng nhập vào thẳng URL → chuyển về trang đăng nhập', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } })
    const page = await ctx.newPage()
    await page.goto(BAOTRI_ROUTE)
    await expect(page).toHaveURL(/auth\/login/, { timeout: 20_000 })
    await ctx.close()
  })
})
