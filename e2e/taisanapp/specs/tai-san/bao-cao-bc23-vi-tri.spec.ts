import { test, expect } from '@playwright/test'

/**
 * bc-23 "Thống kê tài sản theo vị trí tài sản" — chuẩn MISA: không còn chiều Kho,
 * có cột "Vị trí" ở cuối bảng, mỗi tài sản 1 dòng trong mỗi vị trí.
 * Cần BE bản có gộp dòng (nc-chuyen-api-base-sang-api-taisan-2026-10-19 mục 10).
 */
test.describe('bc-23 — bỏ Kho, cột Vị trí, không dòng lặp', () => {
  test.use({ storageState: 'playwright/.auth/taisanapp.json' })

  test('bảng có cột Vị trí cuối, không có Kho, không dòng lặp (tài sản, vị trí)', async ({ page }) => {
    await page.goto('/#/tai-san/dashboard/bao-cao/bc-23')
    await page.getByTestId('btn-chon-tham-so').click()

    // Drawer tham số: KHÔNG còn ô "Kho"
    const drawer = page.getByRole('dialog')
    await expect(drawer.getByText('Vị trí tài sản').first()).toBeVisible()
    await expect(drawer.getByText(/^Kho$/)).toHaveCount(0)

    await page.getByTestId('btn_xem_bao_cao').click()
    await expect(page.getByTestId('btn_xem_bao_cao')).toBeHidden({ timeout: 15_000 })
    await expect(page.getByTestId('bang-bao-cao-chi-tiet')).toBeVisible({ timeout: 30_000 })
    // Chờ dữ liệu tải xong: có ít nhất 1 dòng nhóm vị trí
    await expect(page.locator('[data-qa^="row_nhom_"]').first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('tieu-de-bao-cao')).toHaveText(/thống kê tài sản theo vị trí tài sản/i)

    // Tiêu đề cột: có "Vị trí" là cột cuối, không có "Kho"
    const headers = await page.locator('[data-qa^="th_"]').allTextContents()
    const cols = headers.map(h => h.trim()).filter(Boolean)
    expect(cols).not.toContain('Kho')
    expect(cols[cols.length - 1]).toBe('Vị trí')
    expect(cols.slice(0, 2)).toEqual(['Mã', 'Tên'])

    // Mở hết các nhóm (nếu đang thu gọn) rồi đọc dòng
    const toggles = page.locator('[data-qa^="btn_toggle_nhom_"]')
    const nToggle = await toggles.count()
    for (let i = 0; i < nToggle; i++) {
      const t = toggles.nth(i)
      if ((await t.getAttribute('aria-expanded')) === 'false') await t.click()
    }

    const rows = page.locator('[data-qa="bang-bao-cao-chi-tiet"] tbody tr')
    const n = await rows.count()
    expect(n).toBeGreaterThan(0)
    const viTriIdx = cols.length - 1
    const seen = new Set<string>()
    let childRows = 0
    for (let i = 0; i < n; i++) {
      const row = rows.nth(i)
      if ((await row.getAttribute('data-qa'))?.startsWith('row_nhom_')) {
        // Dòng nhóm: cột "Vị trí" để trống
        const cells = await row.locator('td').allTextContents()
        expect((cells[viTriIdx] ?? '').trim()).toBe('')
        continue
      }
      const cells = (await row.locator('td').allTextContents()).map(c => c.trim())
      if (cells.length <= viTriIdx || !cells[0]) continue
      childRows++
      expect(cells[viTriIdx], `dòng ${cells[0]} phải có Vị trí`).not.toBe('')
      const key = `${cells[0]}|${cells[viTriIdx]}`
      expect(seen.has(key), `dòng lặp ${key}`).toBe(false)
      seen.add(key)
    }
    expect(childRows).toBeGreaterThan(0)
    // Cuộn ngang tới cột cuối (Vị trí) để chụp
    await page.evaluate(() => document.querySelectorAll<HTMLElement>('*').forEach(el => { if (!['TD', 'TH'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 20 && getComputedStyle(el).overflowX !== 'visible') el.scrollLeft = el.scrollWidth }))
    await page.screenshot({ path: 'test-results/taisanapp-luong1/bc23-vi-tri.png', fullPage: false })
  })
})
