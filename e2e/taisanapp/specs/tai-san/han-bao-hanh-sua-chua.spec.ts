import { test, expect, type Page } from '@playwright/test'
import {
  AUTH_STATE, createAsset, deleteAllByName, gotoDanhSachTaiSan, rowAction, runCode, searchAsset, vnDate,
} from '../../helpers/taisan'

/**
 * TaiSanApp > hộp "Thông tin bảo hành" của dialog Sửa chữa/bảo hành tài sản theo số đo MISA (báo cáo khảo sát hạn bảo hành 03/11/2026):
 * A5 (BH-22) Hạn = Ngày hoàn thành + Thời gian, đơn vị khóa Tháng; B1/BH-23 thông báo nguyên văn; BH-25 lưu rồi đổi Ngày hoàn thành thì Hạn không tính lại.
 * Tạo 1 tài sản E2E-<runId>-HBHSC qua UI, mở Sửa chữa từ menu dòng, KHÔNG lưu phiếu (Hủy), rồi xóa tài sản ở afterAll.
 */
const NAME = runCode('HBHSC')

const pad = (n: number): string => String(n).padStart(2, '0')
/** dd-MM-yyyy của (hôm nay + `months` tháng), kẹp cuối tháng như EDATE */
function edateVn(months: number): string {
  const d = new Date()
  const day = d.getDate()
  const t = new Date(d.getFullYear(), d.getMonth() + months, 1)
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
  t.setDate(Math.min(day, last))
  return `${pad(t.getDate())}-${pad(t.getMonth() + 1)}-${t.getFullYear()}`
}

async function openRepairDialog(page: Page) {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, NAME)
  await rowAction(page, row, 'act_row_sua_chua')
  const dlg = page.getByRole('dialog').filter({ hasText: 'Sửa chữa/bảo hành tài sản' })
  await expect(dlg).toBeVisible({ timeout: 25_000 })
  return dlg
}

test.describe.configure({ mode: 'serial' })

test.describe('Hộp bảo hành của Sửa chữa (MISA)', () => {
  test('HBHSC-00: chuẩn bị tài sản E2E', async ({ page }) => {
    await createAsset(page, NAME)
  })

  test('HBHSC-01 [BH-22/23/25]: Hạn tự tính từ Ngày hoàn thành, đơn vị khóa Tháng, thông báo nguyên văn, đổi Ngày hoàn thành không tính lại', async ({ page }) => {
    const dlg = await openRepairDialog(page)
    await dlg.getByTestId('sel_severity').selectOption({ index: 1 })
    await dlg.getByTestId('chk_isCompleted').click()
    // Ngày hoàn thành = hôm nay (dùng lại ô "Ngày dự kiến hoàn thành")
    const completion = dlg.getByTestId('dt_estimatedReturnDate')
    await completion.fill(vnDate(0))
    await completion.blur()

    await dlg.getByTestId('btn_open_bao_hanh').click()
    const bh = page.getByRole('dialog').filter({ hasText: 'Thông tin bảo hành' })
    await expect(bh).toBeVisible()

    // đơn vị khóa Tháng
    const unit = bh.getByTestId('sel_warrantyDurationUnit')
    await expect(unit).toBeDisabled()
    await expect(unit).toHaveValue('THANG')

    // BH-23: Thời gian rỗng -> thông báo; Hạn rỗng -> thông báo
    await bh.getByTestId('btn_save').click()
    await expect(bh.getByText('Thời gian bảo hành phải lớn hơn 0')).toBeVisible()

    // BH-22: gõ 6 -> Hạn = Ngày hoàn thành + 6 tháng
    const duration = bh.getByTestId('inp_warrantyDuration')
    await duration.fill('6')
    await duration.blur()
    const expire = bh.getByTestId('dt_warrantyExpireDate')
    await expect(expire).toHaveValue(edateVn(6))

    // Hạn gõ tay bị ghi đè khi sửa Thời gian
    await expire.fill('01-01-2030')
    await expire.blur()
    await duration.fill('3')
    await duration.blur()
    await expect(expire).toHaveValue(edateVn(3))

    // xóa Hạn rồi Lưu -> thông báo nguyên văn MISA, hộp giữ mở
    await expire.fill('')
    await expire.blur()
    await expect(bh.getByText('Hạn bảo hành không được để trống.')).toBeVisible()
    await bh.getByTestId('btn_save').click()
    await expect(bh).toBeVisible()

    // nhập lại Thời gian -> Hạn tự điền, Lưu được
    await duration.fill('6')
    await duration.blur()
    await expect(expire).toHaveValue(edateVn(6))
    await bh.getByTestId('btn_save').click()
    await expect(bh).toBeHidden()

    // BH-25: lưu rồi đổi Ngày hoàn thành -> mở lại, Hạn đã lưu KHÔNG tính lại
    await expect(dlg.getByTestId('btn_open_bao_hanh')).toHaveText(/Xem chi tiết/)
    await completion.fill(vnDate(-1))
    await completion.blur()
    await dlg.getByTestId('btn_open_bao_hanh').click()
    const again = page.getByRole('dialog').filter({ hasText: 'Thông tin bảo hành' })
    await expect(again.getByTestId('inp_warrantyDuration')).toHaveValue('6')
    await expect(again.getByTestId('dt_warrantyExpireDate')).toHaveValue(edateVn(6))
    await again.getByTestId('btn_huy').click()

    // không lưu phiếu: Hủy dialog Sửa chữa (có thể hiện hộp xác nhận bỏ thay đổi)
    await dlg.getByTestId('btn_huy').click()
    const confirm = page.getByRole('button', { name: /Đồng ý|Xác nhận|Thoát|Bỏ/ }).last()
    if (await confirm.isVisible().catch(() => false)) await confirm.click()
    await expect(dlg).toBeHidden({ timeout: 15_000 })
  })

  test.afterAll(async ({ browser }) => {
    test.setTimeout(120_000)
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    await deleteAllByName(page, NAME).catch(() => undefined)
    await ctx.close()
  })
})
