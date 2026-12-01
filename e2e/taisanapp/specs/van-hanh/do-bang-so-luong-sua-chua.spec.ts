import { test, expect, type Page } from '@playwright/test'

/**
 * Đo kích thước bảng "Số lượng sửa chữa" (dialog Sửa chữa/bảo hành, tài sản theo số lượng) khi
 * tick / bỏ tick dòng (nc-ui-co-dinh-bang-nhap-lieu, Bước 1 và 6). Chiều cao dòng và độ rộng bảng
 * phải KHÔNG đổi giữa các trạng thái.
 */
async function measure(page: Page) {
  return page.evaluate(() => {
    const sec = document.querySelector('[data-qa="sec_so_luong_sua_chua"]')!
    const tr = sec.querySelector('tbody tr') as HTMLElement
    const table = sec.querySelector('table') as HTMLElement
    const size = (e: Element) => {
      const b = e.getBoundingClientRect()
      return { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }
    }
    return {
      row: size(tr),
      table: size(table),
      cols: Array.from(sec.querySelectorAll('thead th')).map(th => Math.round(th.getBoundingClientRect().width)),
    }
  })
}

test('bảng số lượng sửa chữa: tick/bỏ tick không đổi chiều cao dòng và độ rộng', async ({ page }) => {
  await page.goto('/#/tai-san/van-hanh/sua-chua')
  const rows = page.getByTestId('row_tai_san_can_sua_chua')
  await expect(rows.first()).toBeVisible({ timeout: 30_000 })
  const dlg = page.getByTestId('dlg_sua_chua_bao_hanh_full')

  // Tìm tài sản quản lý theo số lượng: chỉ loại này mở dialog full có bảng "Số lượng sửa chữa"
  let opened = false
  const total = Math.min(await rows.count(), 30)
  for (let i = 0; i < total && !opened; i++) {
    await rows.nth(i).hover()
    const btn = rows.nth(i).getByTestId('row_sua_chua')
    if (!(await btn.count())) continue
    await btn.first().click()
    await page.waitForTimeout(1_500)
    opened = await dlg.isVisible()
    // Dialog bản theo mã (không phải bản số lượng) → đóng bằng Hủy rồi thử dòng kế
    if (!opened) {
      await page.getByTestId('btn_huy').last().click().catch(() => undefined)
      await page.waitForTimeout(500)
    }
  }
  test.skip(!opened, 'Không có tài sản theo số lượng để mở dialog full')

  await expect(page.getByTestId('sec_so_luong_sua_chua')).toBeVisible()
  const chk = page.getByTestId('chk_row_scobh_qty').first()
  await chk.scrollIntoViewIfNeeded()
  // Dialog còn nạp bất đồng bộ (dựng lại dòng) → đưa về trạng thái chưa tick ổn định rồi mới đo
  await expect(async () => {
    if ((await chk.getAttribute('data-state')) === 'checked') await chk.click()
    await expect(chk).toHaveAttribute('data-state', 'unchecked', { timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  await page.waitForTimeout(500)
  const before = await measure(page)

  await chk.click()
  await expect(chk).toHaveAttribute('data-state', 'checked')
  await page.waitForTimeout(500)
  const after = await measure(page)

  await chk.click()
  await expect(chk).toHaveAttribute('data-state', 'unchecked')
  await page.waitForTimeout(500)
  const back = await measure(page)

  console.log('BEFORE', JSON.stringify(before))
  console.log('AFTER ', JSON.stringify(after))
  console.log('BACK  ', JSON.stringify(back))
  expect(after.row.h).toBe(before.row.h)
  expect(back.row.h).toBe(before.row.h)
  expect(after.table).toEqual(before.table)
  expect(after.cols).toEqual(before.cols)
})
