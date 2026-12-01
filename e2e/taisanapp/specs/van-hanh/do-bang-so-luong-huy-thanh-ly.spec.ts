import { test, expect, type Page } from '@playwright/test'

/**
 * Bảng số lượng của dialog "Hủy tài sản" và "Đề nghị thanh lý" (tài sản theo số lượng): tick/bỏ tick dòng
 * không được đổi chiều cao dòng và độ rộng bảng (nc-ui-co-dinh-bang-nhap-lieu, Bước 3/6).
 * Chỉ mở dialog, tick dòng, đo, rồi Hủy - KHÔNG lưu dữ liệu.
 */
const CASES = [
  { name: 'Hủy tài sản', action: 'row_huy_tai_san', dlg: 'dlg_huy_tai_san_full', sec: 'sec_so_luong_danh_dau_huy', chk: 'chk_row_huy_qty' },
  { name: 'Đề nghị thanh lý', action: 'row_de_nghi_thanh_ly', dlg: 'dlg_de_nghi_thanh_ly_full', sec: 'sec_so_luong_de_nghi_thanh_ly', chk: 'chk_row_dntl_qty' },
]

async function measure(page: Page, sec: string) {
  return page.evaluate(s => {
    const root = document.querySelector(`[data-qa="${s}"]`)!
    const tr = root.querySelector('tbody tr') as HTMLElement
    const table = root.querySelector('table') as HTMLElement
    const size = (e: Element) => {
      const b = e.getBoundingClientRect()
      return { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }
    }
    return { row: size(tr), table: size(table), cols: Array.from(root.querySelectorAll('thead th')).map(th => Math.round(th.getBoundingClientRect().width)) }
  }, sec)
}

for (const c of CASES) {
  test(`${c.name}: tick/bỏ tick không đổi chiều cao dòng và độ rộng`, async ({ page }) => {
    await page.goto('/#/tai-san/van-hanh/sua-chua')
    const rows = page.getByTestId('row_tai_san_can_sua_chua')
    await expect(rows.first()).toBeVisible({ timeout: 30_000 })
    const dlg = page.getByTestId(c.dlg)

    let opened = false
    const total = Math.min(await rows.count(), 30)
    for (let i = 0; i < total && !opened; i++) {
      await rows.nth(i).hover()
      const btn = rows.nth(i).getByTestId(c.action)
      if (!(await btn.count())) continue
      await btn.first().click()
      await page.waitForTimeout(1_500)
      opened = (await dlg.isVisible()) && (await page.getByTestId(c.sec).isVisible())
      if (!opened) {
        await page.getByTestId('btn_huy').last().click().catch(() => undefined)
        await page.waitForTimeout(500)
      }
    }
    test.skip(!opened, `Không có tài sản theo số lượng để mở dialog ${c.name}`)

    const chk = page.locator(`[data-qa^="${c.chk}"]`).first()
    await chk.scrollIntoViewIfNeeded()
    await expect(async () => {
      if ((await chk.getAttribute('data-state')) === 'checked') await chk.click()
      await expect(chk).toHaveAttribute('data-state', 'unchecked', { timeout: 1_500 })
    }).toPass({ timeout: 20_000 })
    await page.waitForTimeout(500)
    const before = await measure(page, c.sec)

    await chk.click()
    await expect(chk).toHaveAttribute('data-state', 'checked')
    await page.waitForTimeout(500)
    const after = await measure(page, c.sec)

    await chk.click()
    await expect(chk).toHaveAttribute('data-state', 'unchecked')
    await page.waitForTimeout(500)
    const back = await measure(page, c.sec)

    console.log(c.name, 'BEFORE', JSON.stringify(before.row), 'AFTER', JSON.stringify(after.row), 'BACK', JSON.stringify(back.row))
    expect(after.row.h).toBe(before.row.h)
    expect(back.row.h).toBe(before.row.h)
    expect(after.table).toEqual(before.table)
    expect(after.cols).toEqual(before.cols)
  })
}
