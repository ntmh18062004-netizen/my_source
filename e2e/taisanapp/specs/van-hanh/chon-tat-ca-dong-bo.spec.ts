import { test, expect, type Page } from '@playwright/test'

/**
 * TaiSanApp > Vận hành > "Chọn tất cả" / "Bỏ chọn" / "Đã chọn N" phải ĐỒNG BỘ với dòng đang hiển thị.
 * Lỗi gốc (21/10): "Chọn tất cả" của tab "Tài sản cần sửa chữa" gọi BE thiếu `awaitingRepair` + bộ lọc cột
 * → chọn nhầm tập id khác: "Đã chọn 25" nhưng không dòng nào được tick, tick thêm 1 dòng → "Đã chọn 26".
 * Chỉ thao tác chọn (không tạo/sửa dữ liệu thật).
 */
interface TabCase {
  name: string
  route: string
  tabLabel?: string
}

const CASES: TabCase[] = [
  { name: 'Sửa chữa > Tài sản cần sửa chữa', route: '/#/tai-san/van-hanh/sua-chua' },
  {
    name: 'Sửa chữa > Đang sửa chữa',
    route: '/#/tai-san/van-hanh/sua-chua',
    tabLabel: 'Đang sửa chữa',
  },
  { name: 'Bảo trì > Tài sản cần bảo dưỡng', route: '/#/tai-san/van-hanh/bao-tri' },
  {
    name: 'Bảo trì > Đang bảo dưỡng',
    route: '/#/tai-san/van-hanh/bao-tri',
    tabLabel: 'Đang bảo dưỡng',
  },
]

const rowChecks = (page: Page) => page.locator('tbody input[data-qa^="chk_row"]')

/** Trả về số dòng đang hiển thị (0 = tab chưa có dữ liệu thật) */
async function gotoTab(page: Page, c: TabCase): Promise<number> {
  await page.goto(c.route)
  if (c.tabLabel) await page.getByText(c.tabLabel, { exact: false }).first().click()
  await expect(
    rowChecks(page).first().or(page.getByTestId(/^state_empty/))
  ).toBeVisible({ timeout: 30_000 })
  return rowChecks(page).count()
}

test.describe('Chọn tất cả đồng bộ với dòng hiển thị', () => {
  for (const c of CASES) {
    test(`CTC: ${c.name}`, async ({ page }) => {
      const rows = await gotoTab(page, c)
      test.skip(rows === 0, `Tab "${c.name}" chưa có dữ liệu để chọn`)

      // Tick 1 dòng → hiện thanh hành động "Đã chọn 1"
      await rowChecks(page).first().check()
      await expect(page.getByText(/^Đã chọn 1$/)).toBeVisible()

      const btnAll = page.getByTestId('btn_chon_tat_ca')
      // Từ 2 dòng trở lên: tick 1 dòng thì còn dòng chưa chọn → PHẢI có nút "Chọn tất cả {tổng}"
      if (rows >= 2) await expect(btnAll).toBeVisible()
      if (await btnAll.isVisible().catch(() => false)) {
        const total = Number((await btnAll.innerText()).match(/\d+/)?.[0])
        const t0 = Date.now()
        await btnAll.click()
        await expect(page.getByText(new RegExp(`^Đã chọn ${total}$`))).toBeVisible({
          timeout: 20_000,
        })
        // Không còn tải lâu: gọi song song/1 lượt
        expect(Date.now() - t0).toBeLessThan(15_000)
        // Mọi dòng đang hiển thị đều phải được tick (lỗi cũ: 0 dòng được tick)
        const n = await rowChecks(page).count()
        for (let i = 0; i < n; i++) await expect(rowChecks(page).nth(i)).toBeChecked()
        // BulkActionBar: nút "Chọn tất cả {tổng}" luôn hiện và bị KHÓA khi đã chọn đủ toàn bộ kết quả (không ẩn)
        await expect(btnAll).toBeDisabled()
      }

      // Bỏ chọn → thanh hành động đóng, mọi dòng bỏ tick
      await page.getByTestId('btn_bo_chon').click()
      await expect(page.getByTestId('btn_bo_chon')).toBeHidden()
      const n2 = await rowChecks(page).count()
      for (let i = 0; i < n2; i++) await expect(rowChecks(page).nth(i)).not.toBeChecked()
    })
  }
})
