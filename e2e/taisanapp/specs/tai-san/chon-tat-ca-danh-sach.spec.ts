import { test, expect } from '@playwright/test'
import { AUTH_STATE, gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * Hồi quy bug 6acdea074c63d2e13ac1533b: "Chọn tất cả" ở Danh sách tài sản.
 * Nguyên nhân: bulkActions/SelectAll import hook từ `@/shared/hooks` (cấp repo) — `selectRange`
 * và `useSelectAll` không tồn tại → bấm không chọn được gì. Sau khi sửa phải chọn được toàn bộ kết quả.
 */
test.describe('Danh sách tài sản — Chọn tất cả', () => {
  test.use({ storageState: AUTH_STATE })

  test('chọn 1 dòng rồi bấm Chọn tất cả → chọn toàn bộ kết quả, không bị bỏ chọn', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const rows = page.getByTestId('row_tai_san')
    await expect(rows.first()).toBeVisible({ timeout: 20_000 })
    const pageRowCount = await rows.count()

    await rows.first().getByTestId('chk_row').click()
    await expect(page.getByTestId('txt_da_chon')).toHaveText('Đã chọn 1')

    await page.getByTestId('btn_chon_tat_ca').click()

    const selectedText = page.getByTestId('txt_da_chon')
    await expect(selectedText).not.toHaveText('Đã chọn 1', { timeout: 30_000 })
    const selected = Number(((await selectedText.textContent()) ?? '').replace(/\D/g, ''))
    expect(selected, 'số đã chọn phải ≥ số dòng trang hiện tại').toBeGreaterThanOrEqual(pageRowCount)

    // Không dòng nào trên trang bị bỏ chọn
    // Số "Đã chọn" đổi trước khi các dòng vẽ lại dấu tick: chờ (poll) thay vì đo ngay một lần
    // (ô tick của bảng này là <input type="checkbox"> thuần, không có role="checkbox")
    await expect
      .poll(() => rows.evaluateAll(els => els.filter(el => el.querySelector('input[type="checkbox"]:checked, [role="checkbox"][aria-checked="true"]')).length), { timeout: 10_000 })
      .toBe(pageRowCount)
  })
})
