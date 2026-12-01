import { test, expect, type Page, type Locator } from '@playwright/test'

/**
 * Rà ổn định UI dialog trong phạm vi triển khai (nc-on-dinh-ui-dialog-cap-phat-dau-hong, Bước 1).
 * Mỗi dialog: mở (không ghi dữ liệu) -> đo (a) chênh chiều cao dòng khi tick/bỏ tick checkbox dòng đầu có ô checkbox,
 * (b) khoảng cách từ đáy phân trang tới đỉnh footer dialog -> đóng bằng Hủy. Kết quả in "RA-ON-DINH {json}".
 * Ngưỡng: chênh chiều cao <= 1px; khoảng cách <= 16px (phân trang + thanh cuộn ngang ghost sát footer).
 * Dialog không mở được vì thiếu dữ liệu/điều kiện: skip có lý do (không suy đoán).
 */
test.describe.configure({ timeout: 300_000 })
// Viewport như màn làm việc thật (project chromium mặc định 1280x720 làm thân dialog phải cuộn); đổi VIEWPORT_H để so sánh
test.use({ viewport: { width: 1440, height: Number(process.env.VIEWPORT_H ?? 900) } })
const MAX_ROW_DELTA = 1
const MAX_FOOTER_GAP = 16

interface Measure { rowH: number | null; rows: number; paginationBottom: number | null; footerTop: number | null; hasTable: boolean; bodyScrolls: boolean }

async function measure(page: Page): Promise<Measure> {
  return page.evaluate(() => {
    const dlgs = Array.from(document.querySelectorAll('[role="dialog"]'))
    const dlg = dlgs[dlgs.length - 1]
    if (!dlg) return { rowH: null, rows: 0, paginationBottom: null, footerTop: null, hasTable: false, bodyScrolls: false }
    const rows = Array.from(dlg.querySelectorAll('tbody tr'))
    const row = rows.find(r => r.querySelector('[role="checkbox"]')) ?? null
    const pag = Array.from(dlg.querySelectorAll('span')).find(s => s.textContent?.trim() === 'Số dòng/trang')
    const pagBox = pag?.parentElement?.parentElement?.getBoundingClientRect() ?? null
    const footer = Array.from(dlg.querySelectorAll('div')).filter(d => d.classList.contains('border-t') && d.querySelector('button')).pop()
    return {
      rowH: row ? Math.round(row.getBoundingClientRect().height * 10) / 10 : null,
      rows: rows.length,
      paginationBottom: pagBox ? Math.round(pagBox.bottom) : null,
      footerTop: footer ? Math.round(footer.getBoundingClientRect().top) : null,
      hasTable: !!dlg.querySelector('table'),
      // Body dialog có thanh cuộn dọc (phân trang nằm dưới vùng nhìn thấy nếu màn hình thấp)
      bodyScrolls: Array.from(dlg.querySelectorAll('div')).some(d => {
        const oy = getComputedStyle(d).overflowY
        return (oy === 'auto' || oy === 'scroll') && d.scrollHeight > d.clientHeight + 2 && !!d.querySelector('table')
      }),
    }
  })
}

const dialog = (page: Page): Locator => page.locator('[role="dialog"]').last()

async function closeDialog(page: Page): Promise<void> {
  const cancel = dialog(page).getByRole('button', { name: /^Hủy$/ }).last()
  if (await cancel.count()) await cancel.click().catch(() => undefined)
  else await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  // Dialog xác nhận "bỏ thay đổi" (nếu có)
  const confirm = page.getByRole('button', { name: /^(Đóng|Đồng ý|Xác nhận)$/ })
  if (await dialog(page).isVisible().catch(() => false) && (await confirm.count())) await confirm.first().click().catch(() => undefined)
}

/** Đo 1 dialog đang mở: chiều cao dòng ở trạng thái đầu / sau khi đổi tick / sau khi đổi lại, và khoảng cách tới footer */
async function auditOpenDialog(page: Page, name: string): Promise<void> {
  await expect(dialog(page)).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  const m0 = await measure(page)
  let h1: number | null = null
  let h2: number | null = null
  let blocked = false
  const chk = dialog(page).locator('tbody tr').filter({ has: page.locator('[role="checkbox"]') }).first().locator('[role="checkbox"]').first()
  if (m0.rowH !== null && (await chk.count())) {
    await chk.scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => undefined)
    // Ô tick bị che (vd khối thông báo ép bảng) -> click timeout ngắn rồi ghi nhận "bị che", không treo cả test
    const clicked = await chk.click({ timeout: 5_000 }).then(() => true, () => false)
    if (clicked) {
      await page.waitForTimeout(500)
      h1 = (await measure(page)).rowH
      await chk.click({ timeout: 5_000 }).catch(() => undefined)
      await page.waitForTimeout(500)
      h2 = (await measure(page)).rowH
    } else blocked = true
  }
  const gap = m0.paginationBottom !== null && m0.footerTop !== null ? m0.footerTop - m0.paginationBottom : null
  const hs = [m0.rowH, h1, h2].filter((x): x is number => x !== null)
  const rowDelta = hs.length > 1 ? Math.round((Math.max(...hs) - Math.min(...hs)) * 10) / 10 : null
  const result = { dialog: name, rowH: [m0.rowH, h1, h2], rowDelta, rows: m0.rows, hasTable: m0.hasTable, gapToFooter: gap, bodyScrolls: m0.bodyScrolls, tickBiChe: blocked }
  console.log('RA-ON-DINH', JSON.stringify(result))
  await page.screenshot({ path: `test-results/taisanapp/ra-on-dinh-${name.replace(/[^a-z0-9]+/gi, '-')}.png` })
  await closeDialog(page)
  if (rowDelta !== null) expect.soft(rowDelta, `${name}: chênh chiều cao dòng khi tick`).toBeLessThanOrEqual(MAX_ROW_DELTA)
  if (gap !== null) expect.soft(gap, `${name}: khoảng cách phân trang -> footer`).toBeLessThanOrEqual(MAX_FOOTER_GAP)
}

/** Thử lần lượt từng dòng (tick riêng dòng đó) cho tới khi bấm hành động mở được dialog; trả false nếu không dòng nào mở được */
async function tryOpenByRows(page: Page, rows: Locator, rowCheckbox: string, open: () => Promise<void>, max = 8): Promise<boolean> {
  const n = Math.min(await rows.count(), max)
  for (let i = 0; i < n; i++) {
    const chk = rows.nth(i).getByTestId(rowCheckbox)
    await chk.click({ timeout: 5_000 })
    await page.waitForTimeout(300)
    await open().catch(() => undefined)
    // Dialog nạp chi tiết từng tài sản nên có thể mở chậm: chờ tới 6s trước khi coi là "không mở được"
    const opened = await dialog(page).waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false)
    if (opened) return true
    await chk.click({ timeout: 5_000 }).catch(() => undefined)
    await page.waitForTimeout(300)
  }
  return false
}

// ---------- Sửa chữa (tab "Tài sản cần sửa chữa") ----------
test.describe('Sửa chữa', () => {
  const rowsOf = (page: Page) => page.getByTestId('row_tai_san_can_sua_chua')
  const go = async (page: Page) => {
    await page.goto('/#/tai-san/van-hanh/sua-chua')
    await expect(rowsOf(page).first()).toBeVisible({ timeout: 30_000 })
  }
  for (const [name, bulkBtn] of [
    ['Sửa chữa hàng loạt', 'btn_sua_chua_nhieu'],
    ['Đề nghị thanh lý hàng loạt', 'btn_de_nghi_thanh_ly_nhieu'],
    ['Hủy tài sản hàng loạt', 'btn_huy_tai_san_nhieu'],
  ] as const) {
    test(name, async ({ page }) => {
      await go(page)
      const ok = await tryOpenByRows(page, rowsOf(page), 'chk_row_1', () => page.getByTestId(bulkBtn).click({ timeout: 3_000 }))
      test.skip(!ok, `Không mở được ${name} với dữ liệu hiện có`)
      await auditOpenDialog(page, name)
    })
  }
  for (const [name, action] of [
    ['Sửa chữa 1 tài sản (theo số lượng)', 'row_sua_chua'],
    ['Đề nghị thanh lý 1 tài sản (theo số lượng)', 'row_de_nghi_thanh_ly'],
    ['Hủy 1 tài sản (theo số lượng)', 'row_huy_tai_san'],
  ] as const) {
    test(name, async ({ page }) => {
      await go(page)
      const rows = rowsOf(page)
      const n = Math.min(await rows.count(), 20)
      let ok = false
      for (let i = 0; i < n && !ok; i++) {
        await rows.nth(i).hover()
        const btn = rows.nth(i).getByTestId(action)
        if (!(await btn.count())) continue
        await btn.first().click()
        await page.waitForTimeout(1_500)
        // Chỉ nhận dialog bản theo SỐ LƯỢNG (có bảng chọn dòng); bản theo mã không có bảng
        ok = (await dialog(page).locator('[role="checkbox"]').count()) > 0
        if (!ok) await closeDialog(page)
      }
      test.skip(!ok, `Không có tài sản theo số lượng để mở ${name}`)
      await auditOpenDialog(page, name)
    })
  }
})

// ---------- Danh sách tài sản ----------
test.describe('Danh sách tài sản', () => {
  const rowsOf = (page: Page) => page.getByTestId('row_tai_san')
  const go = async (page: Page) => {
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    await expect(rowsOf(page).first()).toBeVisible({ timeout: 30_000 })
  }
  const menu = (page: Page, act: string) => async () => {
    await page.getByTestId('btn_menu_khac').click({ timeout: 3_000 })
    await page.getByTestId(act).click({ timeout: 3_000 })
  }
  const cases: Array<[string, (page: Page) => () => Promise<void>]> = [
    ['Đánh dấu hỏng hàng loạt', page => () => page.getByTestId('btn_danh_dau_hong').click({ timeout: 3_000 })],
    ['Đánh dấu mất', page => menu(page, 'act_danh_dau_mat')],
    ['Hủy tài sản (danh sách)', page => menu(page, 'act_huy_tai_san')],
    ['Cấp phát (danh sách)', page => menu(page, 'act_cap_phat')],
    ['Thu hồi (danh sách)', page => menu(page, 'act_thu_hoi')],
    // 'Điều chuyển' (features/tai-san/dieu-chuyen) NGOÀI phạm vi triển khai: đo ra 28px tới footer (16/10/2026), không sửa trong nc này
    ['Sửa chữa hàng loạt (danh sách)', page => menu(page, 'act_sua_chua')],
    ['Bảo dưỡng hàng loạt (danh sách)', page => menu(page, 'act_bao_duong')],
    ['Đề nghị thanh lý (danh sách)', page => menu(page, 'act_de_nghi_thanh_ly')],
  ]
  for (const [name, mk] of cases) {
    test(name, async ({ page }) => {
      await go(page)
      const ok = await tryOpenByRows(page, rowsOf(page), 'chk_row', mk(page), 20)
      test.skip(!ok, `Không mở được ${name} với dữ liệu hiện có`)
      await auditOpenDialog(page, name)
    })
  }
})

test('Đánh dấu hỏng hàng loạt (tài sản theo số lượng, tìm "SL")', async ({ page }) => {
  await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
  await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('i_tim_kiem').fill('SL')
  await page.waitForTimeout(2_500)
  const rows = page.getByTestId('row_tai_san')
  let ok = false
  const n = Math.min(await rows.count(), 8)
  for (let i = 0; i < n && !ok; i++) {
    const chk = rows.nth(i).getByTestId('chk_row')
    await chk.click({ timeout: 5_000 })
    await page.getByTestId('btn_danh_dau_hong').click({ timeout: 3_000 }).catch(() => undefined)
    await dialog(page).waitFor({ state: 'visible', timeout: 6_000 }).catch(() => undefined)
    await page.waitForTimeout(1_500)
    ok = (await dialog(page).isVisible().catch(() => false)) && (await dialog(page).locator('[data-qa^="inp_sl_hong_"]').count()) > 0
    if (!ok) { await closeDialog(page); await chk.click({ timeout: 5_000 }).catch(() => undefined) }
  }
  test.skip(!ok, 'Không mở được Đánh dấu hỏng với tài sản theo số lượng')
  await auditOpenDialog(page, 'Đánh dấu hỏng hàng loạt (theo số lượng)')
})

// ---------- Menu "..." của dòng (tài sản theo số lượng, tìm "SL") ----------
test.describe('Menu dòng - tài sản theo số lượng', () => {
  for (const [name, act] of [
    ['Đánh dấu hỏng 1 tài sản (theo số lượng, menu dòng)', 'act_row_danh_dau_hong'],
    ['Đánh dấu mất 1 tài sản (theo số lượng, menu dòng)', 'act_row_danh_dau_mat'],
  ] as const) {
    test(name, async ({ page }) => {
      await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
      await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 30_000 })
      await page.getByTestId('i_tim_kiem').fill('SL')
      await page.waitForTimeout(2_500)
      const rows = page.getByTestId('row_tai_san')
      const n = Math.min(await rows.count(), 8)
      let ok = false
      for (let i = 0; i < n && !ok; i++) {
        await rows.nth(i).hover()
        await rows.nth(i).getByTestId('btn_row_menu_khac').click({ timeout: 4_000 }).catch(() => undefined)
        await page.getByTestId(act).click({ timeout: 3_000 }).catch(() => undefined)
        await dialog(page).waitFor({ state: 'visible', timeout: 6_000 }).catch(() => undefined)
        await page.waitForTimeout(1_500)
        // Chỉ nhận dialog có ô tick dòng và ô nhập số lượng (bản theo số lượng)
        ok = (await dialog(page).isVisible().catch(() => false)) && (await dialog(page).locator('tbody [role="checkbox"]').count()) > 0
        if (!ok) { await closeDialog(page); await page.keyboard.press('Escape').catch(() => undefined) }
      }
      test.skip(!ok, `Không mở được ${name}`)
      await auditOpenDialog(page, name)
    })
  }
})

// ---------- Cấp phát - Thu hồi ----------
test.describe('Cấp phát - Thu hồi', () => {
  // Thanh chọn nhiều (tab Nhân viên) mở dialog "theo nhân viên"; thêm ~10+ tài sản qua "Chọn nhanh" để bảng có phân trang
  for (const [name, btn] of [['Cấp phát theo nhân viên', 'report_btn_cap_phat_nhieu'], ['Thu hồi theo nhân viên', 'report_btn_thu_hoi_nhieu']] as const) {
    test(name, async ({ page }) => {
      await page.goto('/#/tai-san/tai-san/cap-phat-thu-hoi')
      await page.waitForTimeout(4_000)
      const chks = page.getByTestId('report_chk_row')
      test.skip((await chks.count()) === 0, 'Trang không có dòng để tick')
      await chks.first().click()
      await page.getByTestId(btn).click({ timeout: 3_000 })
      await page.waitForTimeout(2_000)
      test.skip(!(await dialog(page).isVisible().catch(() => false)), `${name}: không mở được dialog với dữ liệu hiện có (nhân viên chưa giữ tài sản?)`)
      await page.waitForTimeout(1_000)
      const quick = dialog(page).getByTestId('btn_chon_nhanh')
      if (await quick.count()) {
        await quick.click()
        await page.waitForTimeout(1_000)
        const picker = dialog(page)
        if (await picker.getByTestId('chk_picker_all').count()) {
          await expect(picker.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 20_000 })
          await expect(picker.getByText('Đang tải')).toBeHidden({ timeout: 15_000 }).catch(() => undefined)
          await picker.getByTestId('chk_picker_all').click()
          await expect(picker.getByTestId('txt_picker_selected_count')).toHaveText(/Đã chọn [1-9]/, { timeout: 5_000 })
          await picker.getByTestId('btn_xac_nhan_chon').click()
          await expect(page.getByTestId('chk_picker_all')).toHaveCount(0, { timeout: 15_000 }) // picker đã đóng
          await page.waitForTimeout(2_000)
        }
      }
      await auditOpenDialog(page, name + ' (kèm tài sản Chọn nhanh)')
    })
  }
  test('Cấp phát hàng loạt (nhiều tài sản qua Chọn nhanh)', async ({ page }) => {
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    const rows = page.getByTestId('row_tai_san')
    await expect(rows.first()).toBeVisible({ timeout: 30_000 })
    const open = async () => { await page.getByTestId('btn_menu_khac').click({ timeout: 3_000 }); await page.getByTestId('act_cap_phat').click({ timeout: 3_000 }) }
    let ok = false
    const n = Math.min(await rows.count(), 8)
    for (let i = 0; i < n && !ok; i++) {
      const chk = rows.nth(i).getByTestId('chk_row')
      await chk.click()
      await open().catch(() => undefined)
      await page.waitForTimeout(1_800)
      ok = await dialog(page).isVisible().catch(() => false)
      if (!ok) await chk.click().catch(() => undefined)
    }
    test.skip(!ok, 'Không mở được Cấp phát hàng loạt')
    await dialog(page).getByTestId('btn_chon_nhanh').click()
    await page.waitForTimeout(1_000)
    const picker = dialog(page)
    await expect(picker.getByTestId('row_picker_item').first()).toBeVisible({ timeout: 20_000 })
    await picker.getByTestId('chk_picker_all').click()
    await expect(picker.getByTestId('txt_picker_selected_count')).toHaveText(/Đã chọn [1-9]/, { timeout: 5_000 })
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(page.getByTestId('chk_picker_all')).toHaveCount(0, { timeout: 15_000 })
    await page.waitForTimeout(2_000)
    await auditOpenDialog(page, 'Cấp phát hàng loạt (nhiều tài sản)')
  })
  test('Cấp phát tài sản theo số lượng (từ danh sách, tìm "SL")', async ({ page }) => {
    await page.goto('/#/tai-san/tai-san/danh-sach-tai-san')
    await expect(page.getByTestId('row_tai_san').first()).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('i_tim_kiem').fill('SL')
    await page.waitForTimeout(2_500)
    const rows = page.getByTestId('row_tai_san')
    const open = async () => { await page.getByTestId('btn_menu_khac').click({ timeout: 3_000 }); await page.getByTestId('act_cap_phat').click({ timeout: 3_000 }) }
    const n = Math.min(await rows.count(), 8)
    let ok = false
    for (let i = 0; i < n && !ok; i++) {
      const chk = rows.nth(i).getByTestId('chk_row')
      await chk.click()
      await open().catch(() => undefined)
      await page.waitForTimeout(1_800)
      ok = (await dialog(page).isVisible().catch(() => false)) && (await dialog(page).locator('th', { hasText: 'SL cấp phát' }).count()) > 0
      if (!ok) { await closeDialog(page); await chk.click().catch(() => undefined) }
    }
    test.skip(!ok, 'Không mở được dialog Cấp phát theo số lượng')
    await auditOpenDialog(page, 'Cấp phát tài sản theo số lượng')
  })
})

// ---------- Linh kiện ----------
test.describe('Linh kiện (bảo dưỡng / sửa chữa)', () => {
  test('Bảo dưỡng linh kiện hàng loạt', async ({ page }) => {
    await page.goto('/#/tai-san/van-hanh/bao-duong-linh-kien')
    await page.waitForTimeout(4_000)
    const rows = page.locator('[data-qa^="row_"]').filter({ has: page.getByTestId('chk_row') })
    test.skip((await rows.count()) === 0, 'Không có linh kiện cần bảo dưỡng')
    const ok = await tryOpenByRows(page, rows, 'chk_row', () => page.getByTestId('btn_bao_duong_nhieu_lk').click({ timeout: 3_000 }))
    test.skip(!ok, 'Không mở được dialog')
    await auditOpenDialog(page, 'Bảo dưỡng linh kiện hàng loạt')
  })
  test('Sửa chữa linh kiện hàng loạt', async ({ page }) => {
    await page.goto('/#/tai-san/van-hanh/sua-chua-linh-kien')
    await page.waitForTimeout(4_000)
    const rows = page.locator('[data-qa^="row_"]').filter({ has: page.getByTestId('chk_row') })
    test.skip((await rows.count()) === 0, 'Không có linh kiện cần sửa chữa')
    const ok = await tryOpenByRows(page, rows, 'chk_row', () => page.getByTestId('btn_sua_chua_linh_kien_nhieu').click({ timeout: 3_000 }))
    test.skip(!ok, 'Không mở được dialog')
    await auditOpenDialog(page, 'Sửa chữa linh kiện hàng loạt')
  })
})
