import { test, expect, type Page } from '@playwright/test'
import { gotoDanhSachTaiSan, rowAction } from '../../helpers/taisan'

/**
 * Dialog Tài sản: header ghim Mã tài sản + nút X đóng được (kể cả khi đã sửa → popup "chưa lưu").
 * CHỈ ĐỌC: dùng tài sản có sẵn, không lưu, không tạo/xóa dữ liệu.
 */
/** Subtitle Mã - Tên: dialog Full (header dùng chung) hoặc dialog Small (tài sản theo Mã) */
const sub = (page: Page) => page.getByTestId('dlg_full_subtitle').or(page.getByTestId('dlg_subtitle_tai_san'))

test.describe.configure({ mode: 'serial' })

test.describe('Dialog Tài sản: header ghim mã + nút X', () => {
  test.use({ storageState: 'playwright/.auth/taisanapp-hdr.json' })

  test('HDR-01: Sửa — header hiện Mã - Tên, cuộn xuống vẫn còn; X (chưa sửa) đóng thẳng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const row = page.getByTestId('row_tai_san').first()
    await rowAction(page, row, 'act_row_sua')

    const title = page.getByTestId('dlg_full_title')
    await expect(title).toContainText('Cập Nhật Tài Sản')
    const code = page.getByTestId('dialog_asset_code')
    await expect(code).toBeVisible({ timeout: 15_000 })
    await expect(code).toContainText(/\S+ - \S+/)

    // Cuộn thân form xuống cuối: header vẫn thấy và không đổi vị trí
    const before = await code.boundingBox()
    await page.locator('#sec-thong-tin-khac').scrollIntoViewIfNeeded()
    await expect(code).toBeVisible()
    const after = await code.boundingBox()
    expect(after?.y).toBe(before?.y)

    // Chưa sửa gì → X đóng luôn
    await page.getByTestId('btn_dong_dialog').click()
    await expect(page.getByTestId('dlg_full_title')).toBeHidden()
  })

  test('HDR-02: Sửa rồi bấm X → hiện popup; Hủy ở lại; Không thì đóng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await rowAction(page, page.getByTestId('row_tai_san').first(), 'act_row_sua')
    await expect(page.getByTestId('dialog_asset_code')).toBeVisible({ timeout: 15_000 })
    // đợi snapshot "sạch" (hook chụp sau 50ms) rồi mới sửa
    await page.waitForTimeout(500)

    const note = page.getByTestId('inp_note').or(page.locator('textarea').first())
    await note.first().fill(`e2e-x-${Date.now()}`)

    await page.getByTestId('btn_dong_dialog').click()
    const popup = page.getByRole('alertdialog')
    await expect(popup).toBeVisible()
    await expect(popup).toContainText('Dữ liệu đã bị thay đổi')

    await popup.getByRole('button', { name: 'Hủy' }).click()
    await expect(popup).toBeHidden()
    await expect(page.getByTestId('dlg_full_title')).toBeVisible() // vẫn ở form

    await page.getByTestId('btn_dong_dialog').click()
    await popup.getByRole('button', { name: 'Không' }).click()
    await expect(page.getByTestId('dlg_full_title')).toBeHidden()
  })

  // Dialog "Full" 1 tài sản: header ghim Mã - Tên (subtitle), X đóng được. Thử lần lượt các dòng đầu vì tài sản sai tình trạng sẽ không mở dialog.
  for (const [qa, ten] of [
    ['act_row_danh_dau_hong', 'Đánh dấu hỏng'],
    ['act_row_danh_dau_mat', 'Đánh dấu mất'],
    ['act_row_huy_tai_san', 'Hủy tài sản'],
    ['act_row_de_nghi_thanh_ly', 'Đề nghị thanh lý'],
  ] as const) {
    test(`HDR-03: ${ten} — header hiện Mã - Tên, X đóng được`, async ({ page }) => {
      await gotoDanhSachTaiSan(page)
      const rows = page.getByTestId('row_tai_san')
      const n = Math.min(await rows.count(), 8)
      let opened = false
      for (let i = 0; i < n && !opened; i++) {
        await rowAction(page, rows.nth(i), qa)
        opened = await sub(page).waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false)
        if (!opened) await page.keyboard.press('Escape')
      }
      test.skip(!opened, 'Không có tài sản đủ điều kiện trong 8 dòng đầu')
      await expect(sub(page)).toContainText(/\S+ - \S+/)
      await page.locator('[data-qa^="btn_dong"]:visible').first().click()
      await expect(sub(page)).toBeHidden()
    })
  }
})
