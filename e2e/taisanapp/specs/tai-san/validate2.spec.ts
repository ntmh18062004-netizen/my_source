import { test, expect } from '@playwright/test'
import {
  AUTH_STATE,
  createAsset, deleteAllByName, fillRequired, gotoDanhSachTaiSan, openAddDialog, runCode, submitAndGetOutcome, toast, vnDate,
} from '../../helpers/taisan'

/**
 * TaiSanApp > dialog Thêm: VALIDATE bổ sung (tầng 3). Route /#/tai-san/tai-san/danh-sach-tai-san.
 * Case: VLD-06 (ngày mua trống), VLD-07 (ngày mua tương lai, giả định), VLD-08/09 (hạn bảo hành trước / bằng ngày mua), VLD-11 (serial khác loại),
 * VLD-13 (số lượng âm/thập phân/chữ, giả định). Ô ngày là DatePicker: data-qa nằm trên chính input, nhập dạng dd-MM-yyyy rồi blur.
 * Dữ liệu E2E-<runId>-*, dọn qua UI ở afterAll.
 */
const names: string[] = []
const nm = (tag: string): string => {
  const n = runCode(tag)
  names.push(n)
  return n
}

async function setDate(page: import('@playwright/test').Page, qa: string, value: string): Promise<void> {
  const input = page.getByTestId(qa)
  await input.fill(value)
  await input.blur()
}

test.describe('Validate form Thêm tài sản (bổ sung)', () => {
  test('VLD-06: bỏ trống Ngày mua → báo "Vui lòng chọn ngày mua", dialog giữ mở', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, runCode('VLD06'))
    await setDate(page, 'dt_ngayMua', '')
    await page.getByTestId('btn_tao_tai_san').click()
    await expect(toast(page).filter({ hasText: 'Vui lòng kiểm tra lại thông tin' })).toBeVisible()
    await expect(page.getByText('Vui lòng chọn ngày mua', { exact: true }).first()).toBeVisible()
    await expect(page.getByTestId('inp_assetName')).toBeVisible()
  })

  test('VLD-07 [Giả định]: Ngày mua ở tương lai phải bị chặn', async ({ page }) => {
    const name = nm('VLD07')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await setDate(page, 'dt_ngayMua', vnDate(30))
    const created = await submitAndGetOutcome(page)
    expect(created, 'Ngày mua trong tương lai vẫn được tạo thành công').toBe(false)
  })

  // Đổi yêu cầu 03/11/2026 (báo cáo khảo sát hạn bảo hành, A4/BH-10): MISA không chặn Hạn < Ngày mua nên FE bỏ luật,
  // case cũ khẳng định "báo lỗi" nay đổi thành "không báo lỗi, lưu được"
  test('VLD-08: Hạn bảo hành trước Ngày mua → KHÔNG chặn, không báo lỗi, lưu được (MISA, BH-10)', async ({ page }) => {
    const name = nm('VLD08')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await setDate(page, 'dt_ngayMua', vnDate(0))
    await setDate(page, 'dt_baoHanh', vnDate(-1))
    await expect(page.getByText('Ngày hết hạn bảo hành phải sau ngày mua')).toHaveCount(0)
    expect(await submitAndGetOutcome(page), 'Hạn bảo hành < Ngày mua bị chặn dù MISA cho lưu').toBe(true)
  })

  test('VLD-09: Hạn bảo hành bằng Ngày mua → cho phép lưu', async ({ page }) => {
    const name = nm('VLD09')
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, name)
    await setDate(page, 'dt_ngayMua', vnDate(0))
    await setDate(page, 'dt_baoHanh', vnDate(0))
    expect(await submitAndGetOutcome(page)).toBe(true)
  })

  test('VLD-11: cùng Số serial nhưng KHÁC loại tài sản theo mã → không bị chặn', async ({ page }) => {
    const nameA = nm('VLD11-A')
    const nameB = nm('VLD11-B')
    const serial = runCode('SN-VLD11')
    await createAsset(page, nameA, { serial })
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, nameB, { typeNth: 1 }) // loại theo mã thứ 2 (khác loại của A)
    await page.getByTestId('inp_serialNumber').fill(serial)
    expect(await submitAndGetOutcome(page), 'Cùng serial khác loại bị chặn nhầm').toBe(true)
  })

  test('VLD-13 [Giả định]: ô Số lượng chỉ nhận số nguyên dương (âm/thập phân/chữ bị loại)', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await openAddDialog(page)
    await fillRequired(page, runCode('VLD13'), { method: 'quantity' })
    const qty = page.getByTestId('inp_quantity')
    // Ô là input type=number: gõ từng phím như người dùng (fill không nhập được chữ vào ô số)
    for (const bad of ['-3', '2.5', 'abc']) {
      await qty.fill('')
      await qty.pressSequentially(bad)
      const v = await qty.inputValue()
      expect(v, `Gõ "${bad}" ô Số lượng giữ nguyên "${v}"`).toMatch(/^\d*$/)
    }
  })

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    for (const n of names) await deleteAllByName(page, n).catch(() => undefined)
    await ctx.close()
  })
})
