import { test, expect, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE, gotoDanhSachTaiSan, searchAsset } from '../../helpers/taisan'
import { createAssetOfType, deleteAssetsByName, dmaCode, note, toastLoc } from '../../helpers/danh-muc'

/**
 * E2E: Lý do cấp phát / Lý do thu hồi / Lý do thanh lý - KHÔNG có trang riêng, chỉ có dialog Thêm (+ Sửa/Xóa riêng Lý do thanh lý) mở từ picker "…" của ô Lý do
 * trong các dialog nghiệp vụ. Mã case: LDCP-xx, LDTH-xx, LDTL-xx (cùng bảng số: 01 thêm nhanh, 02 để trống, 03 hủy, 04 tìm kiếm + chọn, 05 độ dài, 06 trùng,
 * 07 Lưu & Thêm, 08 picker không có Sửa/Xóa (cấp phát, thu hồi) hoặc Sửa trong picker (thanh lý), 09 Xóa trong picker (thanh lý)/phân quyền, 10 xóa lý do đang dùng).
 * Cách mở trên UI (đã đọc code + chạy thật):
 *  - Lý do cấp phát: Danh sách tài sản > tick 1 tài sản Chưa sử dụng > menu "Thao tác khác" (btn_menu_khac) > act_cap_phat > ô cmb_ly_do_cap_phat > nút "…"
 *  - Lý do thu hồi : Danh sách tài sản > tick 1 tài sản Đang sử dụng > act_thu_hoi > ô cmb_ly_do_thu_hoi > nút "…"
 *  - Lý do thanh lý: Danh sách tài sản > tick 1 tài sản > act_de_nghi_thanh_ly > hộp cảnh báo "Có" (btn_co_canh_bao_dntl) > ô cb_ly_do_thanh_ly > nút "…"
 * Picker: dlg_picker_ly_do_cap_phat | dlg_picker_ly_do_thu_hoi | dlg_picker_ly_do_thanh_ly (btn_them_moi, i_tim_kiem, row_picker_item, btn_xac_nhan_chon, btn_huy);
 * dialog thêm: inp_ly_do_cap_phat/ta_mo_ta_ly_do, inp_ly_do_thu_hoi/ta_mo_ta_ly_do_thu_hoi, inp_ly_do_thanh_ly/ta_mo_ta_ly_do_thanh_ly, footer btn_luu/btn_luu_them/btn_huy.
 * Bẫy: lý do cấp phát/thu hồi KHÔNG có Sửa/Xóa trong picker -> bản ghi E2E không dọn được qua UI (ghi ở questions); chỉ lý do thanh lý có Sửa/Xóa từng dòng;
 * thêm xong picker KHÔNG tự đóng (chỉ chọn lý do vừa tạo vào ô); dialog nghiệp vụ luôn HỦY, không tạo phiếu (trừ LDTL-10 cố ý tạo 1 đề nghị thanh lý).
 * Dữ liệu: tài sản E2E tự tạo qua UI (Chưa sử dụng, Đang sử dụng), tên E2E-<runId>-TS-LD-n, dọn ở test cuối.
 */
const ASSET_FREE = dmaCode('TS-LD-1') // Chưa sử dụng
const ASSET_USED = dmaCode('TS-LD-2') // Đang sử dụng (đã cấp phát)
const ASSET_TL = dmaCode('TS-LD-3') // dùng cho đề nghị thanh lý thật (LDTL-10)
const RUN_KEY = ASSET_FREE.split('-')[1]
const R = (tag: string): string => `Ly do E2E ${dmaCode(tag)}`

type Kind = 'cp' | 'th' | 'tl'
interface KindDef {
  kind: Kind
  /** menu thao tác trên danh sách tài sản */
  act: string
  asset: string
  combo: string
  picker: string
  input: string
  desc: string
  label: string
  required: string
  success: string
}
const KINDS: Record<Kind, KindDef> = {
  cp: { kind: 'cp', act: 'act_cap_phat', asset: ASSET_FREE, combo: 'cmb_ly_do_cap_phat', picker: 'dlg_picker_ly_do_cap_phat', input: 'inp_ly_do_cap_phat', desc: 'ta_mo_ta_ly_do', label: 'Lý do cấp phát', required: 'Lý do cấp phát là bắt buộc', success: 'Thêm lý do cấp phát thành công' },
  th: { kind: 'th', act: 'act_thu_hoi', asset: ASSET_USED, combo: 'cmb_ly_do_thu_hoi', picker: 'dlg_picker_ly_do_thu_hoi', input: 'inp_ly_do_thu_hoi', desc: 'ta_mo_ta_ly_do_thu_hoi', label: 'Lý do thu hồi', required: 'Lý do thu hồi là bắt buộc', success: 'Thêm lý do thu hồi thành công' },
  tl: { kind: 'tl', act: 'act_de_nghi_thanh_ly', asset: ASSET_FREE, combo: 'cb_ly_do_thanh_ly', picker: 'dlg_picker_ly_do_thanh_ly', input: 'inp_ly_do_thanh_ly', desc: 'ta_mo_ta_ly_do_thanh_ly', label: 'Lý do thanh lý', required: 'Lý do thanh lý là bắt buộc', success: 'Thêm lý do thanh lý thành công' },
}

/** Mở dialog nghiệp vụ chứa ô Lý do cho tài sản `asset` (tick dòng -> menu -> act) */
async function openBusinessDialog(page: Page, k: KindDef, asset: string = k.asset): Promise<void> {
  await gotoDanhSachTaiSan(page)
  const row = await searchAsset(page, asset)
  await row.getByTestId('chk_row').click()
  await page.getByTestId('btn_menu_khac').click()
  await page.getByTestId(k.act).click()
  // Tài sản ngoài tình trạng khuyến nghị thì hiện hộp cảnh báo (bấm "Có"); nếu không có hộp thì dialog mở thẳng
  if (k.kind === 'tl') await page.getByTestId('btn_co_canh_bao_dntl').click({ timeout: 8_000 }).catch(() => undefined)
  await expect(page.getByTestId(k.combo)).toBeVisible({ timeout: 30_000 })
}

/** Mở picker "…" của ô Lý do */
async function openPicker(page: Page, k: KindDef, asset: string = k.asset): Promise<Locator> {
  await openBusinessDialog(page, k, asset)
  await page.getByTestId(k.combo).getByTitle('Xem đầy đủ / Tạo mới').click()
  const picker = page.getByTestId(k.picker)
  await expect(picker).toBeVisible()
  return picker
}

/** Trong picker: + Thêm mới -> mở dialog thêm lý do (dialog thêm luôn là btn_luu CUỐI trong DOM) */
async function openAddDialog(page: Page, picker: Locator, k: KindDef): Promise<void> {
  await picker.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId(k.input)).toBeVisible()
}

const saveAdd = async (page: Page): Promise<void> => { await page.getByTestId('btn_luu').last().click() }

/** Thêm 1 lý do qua dialog thêm (picker đã mở) và chờ dialog thêm đóng */
async function addReason(page: Page, picker: Locator, k: KindDef, text: string, desc?: string): Promise<void> {
  await openAddDialog(page, picker, k)
  await page.getByTestId(k.input).fill(text)
  if (desc) await page.getByTestId(k.desc).fill(desc)
  await saveAdd(page)
  await expect(toastLoc(page).filter({ hasText: k.success })).toBeVisible({ timeout: 25_000 })
  await expect(page.getByTestId(k.input)).toBeHidden({ timeout: 15_000 })
}

/** Tìm trong picker và trả về dòng khớp (chờ tải qua VPN) */
async function findInPicker(picker: Locator, text: string): Promise<Locator> {
  await picker.getByTestId('i_tim_kiem').fill(text)
  const row = picker.getByTestId('row_picker_item').filter({ hasText: text })
  await expect(row).toHaveCount(1, { timeout: 60_000 })
  return row
}

// Test đầu tiên của file: tạo 2 tài sản E2E qua UI để mở được các dialog nghiệp vụ chứa ô Lý do
test('Chuẩn bị dữ liệu: tạo 2 tài sản E2E (Chưa sử dụng, Đang sử dụng)', async ({ page }) => {
  test.setTimeout(420_000)
  await createAssetOfType(page, ASSET_FREE, undefined)
  await createAssetOfType(page, ASSET_USED, undefined, { allocate: true })
})

for (const key of ['cp', 'th', 'tl'] as Kind[]) {
  const k = KINDS[key]
  const P = key.toUpperCase()
  const id = (n: string): string => `LD${P}-${n}`

  test.describe(`Lý do ${k.label.replace('Lý do ', '')}`, () => {
    test(`${id('01')} Thêm nhanh ${k.label.toLowerCase()} qua picker: tự chọn vào ô, tìm lại thấy trong picker (kèm mô tả)`, async ({ page }, testInfo) => {
      test.setTimeout(180_000)
      const text = R(`${P}-01`)
      const picker = await openPicker(page, k)
      await addReason(page, picker, k, text, 'Mo ta ly do E2E')
      // Lý do vừa tạo được chọn vào ô; picker không tự đóng
      const stillOpen = await picker.isVisible().catch(() => false)
      if (stillOpen) {
        const row = await findInPicker(picker, text)
        await expect(row).toContainText('Mo ta ly do E2E')
        await picker.getByTestId('btn_huy').click()
      }
      await expect(page.getByTestId(k.combo)).toContainText(text)
      note(testInfo, `Toast "${k.success}"; ${stillOpen ? 'picker còn mở, tìm thấy dòng kèm mô tả' : 'picker tự đóng'}; ô ${k.label} hiện "${text}"`)
    })

    test(`${id('02')} Để trống ${k.label}: toast "${k.required}", dialog giữ mở, không tạo bản ghi`, async ({ page }, testInfo) => {
      let posts = 0
      page.on('request', r => { if (r.method() === 'POST' && /-reasons/i.test(r.url())) posts++ })
      const picker = await openPicker(page, k)
      await openAddDialog(page, picker, k)
      await saveAdd(page)
      const t = toastLoc(page).filter({ hasText: k.required })
      await expect(t).toBeVisible()
      await expect(page.getByTestId(k.input)).toBeVisible()
      expect(posts).toBe(0)
      note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    })

    test(`${id('03')} Hủy dialog thêm ${k.label.toLowerCase()}: không tạo rác, ô lý do không đổi`, async ({ page }, testInfo) => {
      test.setTimeout(150_000)
      const text = R(`${P}-HUY`)
      const picker = await openPicker(page, k)
      await openAddDialog(page, picker, k)
      await page.getByTestId(k.input).fill(text)
      await page.getByTestId('btn_huy').last().click()
      await expect(page.getByTestId(k.input)).toBeHidden()
      await picker.getByTestId('i_tim_kiem').fill(text)
      await expect(picker.getByTestId('row_picker_item')).toHaveCount(0, { timeout: 60_000 })
      await picker.getByTestId('btn_huy').click()
      await expect(page.getByTestId(k.combo)).not.toContainText(text)
      note(testInfo, 'Không có dòng nào theo nội dung đã nhập; ô lý do không thay đổi')
    })

    test(`${id('04')} Picker: tìm kiếm (theo lý do, từ khóa lạ) và chọn dòng bằng nút "Chọn"`, async ({ page }, testInfo) => {
      test.setTimeout(180_000)
      const text = R(`${P}-01`)
      const picker = await openPicker(page, k)
      const row = await findInPicker(picker, text)
      await picker.getByTestId('i_tim_kiem').fill(`khong-co-ly-do-${RUN_KEY}`)
      await expect(picker.getByTestId('row_picker_item')).toHaveCount(0, { timeout: 60_000 })
      await findInPicker(picker, text)
      await expect(picker.getByTestId('btn_xac_nhan_chon')).toBeDisabled()
      await row.click()
      await picker.getByTestId('btn_xac_nhan_chon').click()
      await expect(picker).toBeHidden()
      await expect(page.getByTestId(k.combo)).toContainText(text)
      note(testInfo, `Tìm theo lý do: 1 dòng; từ khóa lạ: 0 dòng; nút "Chọn" chỉ bật khi chọn dòng; chọn xong ô hiện "${text}"`)
    })

    test(`${id('05')} Độ dài tối đa của ô ${k.label} là 200 ký tự`, async ({ page }, testInfo) => {
      const picker = await openPicker(page, k)
      await openAddDialog(page, picker, k)
      await page.getByTestId(k.input).fill('T'.repeat(600))
      const len = (await page.getByTestId(k.input).inputValue()).length
      note(testInfo, `Nhập 600 ký tự -> còn ${len}`)
      expect(len).toBe(200)
    })

    test(`${id('06')} Thêm lý do trùng nội dung với lý do đã có: bị chặn (BE ReasonService: DuplicateName), dialog giữ mở`, async ({ page }, testInfo) => {
      test.setTimeout(180_000)
      const text = R(`${P}-01`) // đã tạo ở case 01
      const picker = await openPicker(page, k)
      await openAddDialog(page, picker, k)
      await page.getByTestId(k.input).fill(text)
      await saveAdd(page)
      const err = toastLoc(page).first().or(page.getByRole('dialog').filter({ hasText: 'Lỗi từ máy chủ' }).first())
      await expect(err).toBeVisible({ timeout: 25_000 })
      const msg = (await err.first().innerText()).replace(/\s+/g, ' ')
      note(testInfo, `Thông báo: ${msg.slice(0, 200)}; dialog thêm ${(await page.getByTestId(k.input).isVisible()) ? 'giữ mở' : 'ĐÃ ĐÓNG'}`)
      expect(msg).not.toContain(k.success)
      await expect(page.getByTestId(k.input)).toBeVisible()
      // Không có bản ghi thứ 2
      if (await page.getByRole('button', { name: 'Đóng' }).count()) await page.getByRole('button', { name: 'Đóng' }).first().click()
      await page.getByTestId('btn_huy').last().click()
      await picker.getByTestId('i_tim_kiem').fill(text)
      await expect(picker.getByTestId('row_picker_item').filter({ hasText: text })).toHaveCount(1, { timeout: 60_000 })
    })

    test(`${id('07')} "Lưu & Thêm": lưu lý do rồi giữ dialog mở với form trống để thêm tiếp`, async ({ page }, testInfo) => {
      test.setTimeout(180_000)
      const text = R(`${P}-07`)
      const picker = await openPicker(page, k)
      await openAddDialog(page, picker, k)
      await page.getByTestId(k.input).fill(text)
      await page.getByTestId('btn_luu_them').last().click()
      await expect(toastLoc(page).filter({ hasText: k.success })).toBeVisible({ timeout: 25_000 })
      await expect(page.getByTestId(k.input)).toBeVisible()
      await expect(page.getByTestId(k.input)).toHaveValue('')
      note(testInfo, 'Sau "Lưu & Thêm": toast thành công, dialog còn mở và ô lý do được xóa trống')
      await page.getByTestId('btn_huy').last().click()
      await findInPicker(picker, text)
    })

    if (key === 'cp' || key === 'th') {
      test(`${id('08')} Picker ${k.label.toLowerCase()} không có nút Sửa/Xóa từng dòng (theo ảnh MISA)`, async ({ page }, testInfo) => {
        test.setTimeout(180_000)
        const text = R(`${P}-01`)
        const picker = await openPicker(page, k)
        const row = await findInPicker(picker, text)
        await row.hover()
        await expect(row.locator('button')).toHaveCount(0)
        await expect(picker.locator('[data-qa^="btn_sua_"], [data-qa^="btn_xoa_"]')).toHaveCount(0)
        note(testInfo, 'Hover dòng: không có nút Sửa/Xóa nào trong picker (đúng thiết kế)')
      })
    }
  })
}

test.describe('Lý do thanh lý - Sửa/Xóa trong picker', () => {
  test('LDTL-08 Sửa lý do thanh lý trong picker: tên đổi, mô tả giữ nguyên', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    const k = KINDS.tl
    const text = R('TL-08')
    const picker = await openPicker(page, k)
    await addReason(page, picker, k, text, 'Mo ta sua')
    const row = await findInPicker(picker, text)
    await row.hover()
    await row.locator('[data-qa^="btn_sua_ly_do_thanh_ly_"]').click()
    await expect(page.getByRole('dialog').getByText('Sửa lý do thanh lý')).toBeVisible()
    await expect(page.getByTestId(k.input)).toHaveValue(text)
    await expect(page.getByTestId(k.desc)).toHaveValue('Mo ta sua')
    await page.getByTestId(k.input).fill(`${text} SUA`)
    await saveAdd(page)
    await expect(toastLoc(page).filter({ hasText: 'Cập nhật lý do thanh lý thành công' })).toBeVisible({ timeout: 25_000 })
    const row2 = await findInPicker(picker, `${text} SUA`)
    await expect(row2).toContainText('Mo ta sua')
    note(testInfo, `Sửa "${text}" -> "${text} SUA": toast "Cập nhật lý do thanh lý thành công", picker hiện tên mới, mô tả giữ nguyên`)
  })

  test('LDTL-09 Xóa lý do thanh lý trong picker: xác nhận, toast thành công, dòng biến mất', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    const k = KINDS.tl
    const text = R('TL-08 SUA')
    const picker = await openPicker(page, k)
    const row = await findInPicker(picker, text)
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_ly_do_thanh_ly_"]').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: 'Xóa lý do thanh lý thành công' })).toBeVisible({ timeout: 25_000 })
    await expect(picker.getByTestId('row_picker_item').filter({ hasText: text })).toHaveCount(0, { timeout: 60_000 })
    note(testInfo, 'Toast "Xóa lý do thanh lý thành công", dòng biến mất khỏi picker')
  })

  test('LDTL-10 Xóa lý do thanh lý đang được một đề nghị thanh lý sử dụng bị chặn (BE ReasonService.DeleteAsync)', async ({ page }, testInfo) => {
    test.setTimeout(420_000)
    const k = KINDS.tl
    const text = R('TL-10')
    await createAssetOfType(page, ASSET_TL, undefined)
    // 1) Tạo lý do + Lưu một đề nghị thanh lý thật dùng lý do đó
    const picker = await openPicker(page, k, ASSET_TL)
    await addReason(page, picker, k, text)
    if (await picker.isVisible().catch(() => false)) await picker.getByTestId('btn_huy').click()
    await expect(page.getByTestId(k.combo)).toContainText(text)
    const save = page.getByTestId('btn_luu_de_nghi_thanh_ly').or(page.getByTestId('btn_dong_y_de_nghi_thanh_ly')).first()
    await save.click()
    await expect(toastLoc(page).filter({ hasText: 'Đề nghị thanh lý tài sản thành công' })).toBeVisible({ timeout: 40_000 })
    // 2) Mở lại picker từ tài sản khác và thử xóa lý do đó
    const picker2 = await openPicker(page, k, ASSET_FREE)
    const row = await findInPicker(picker2, text)
    await row.hover()
    await row.locator('[data-qa^="btn_xoa_ly_do_thanh_ly_"]').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    const t = toastLoc(page).first()
    await expect(t).toBeVisible({ timeout: 25_000 })
    const msg = (await t.innerText()).replace(/\s+/g, ' ')
    const still = await picker2.getByTestId('row_picker_item').filter({ hasText: text }).count()
    note(testInfo, `Toast: ${msg}; sau đó lý do ${still ? 'CÒN' : 'ĐÃ MẤT'} trong picker`)
    expect(msg).not.toMatch(/thành công/)
    expect(still).toBe(1)
  })
})

test.describe('Phân quyền', () => {
  test.skip('LDCP-09 / LDTH-09 / LDTL-11 Phân quyền thêm/sửa/xóa lý do (Blocked: pool E2E chỉ có tài khoản quản trị)', () => undefined)
})

test('Dọn dữ liệu E2E của lần chạy (qua UI)', async ({ browser }) => {
  test.setTimeout(300_000)
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  // Lý do thanh lý có Xóa từng dòng trong picker: xóa các lý do của lần chạy (cấp phát/thu hồi không có Xóa -> ghi ở questions)
  try {
    const k = KINDS.tl
    const picker = await openPicker(page, k)
    for (let i = 0; i < 10; i++) {
      await picker.getByTestId('i_tim_kiem').fill(`Ly do E2E ${dmaCode('TL')}`)
      const rows = picker.getByTestId('row_picker_item').filter({ hasText: dmaCode('TL') })
      const found = await expect(rows.first()).toBeVisible({ timeout: 40_000 }).then(() => true).catch(() => false)
      if (!found) break
      await rows.first().hover()
      await rows.first().locator('[data-qa^="btn_xoa_ly_do_thanh_ly_"]').click()
      await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
      const ok = await expect(toastLoc(page).filter({ hasText: 'Xóa lý do thanh lý thành công' })).toBeVisible({ timeout: 25_000 }).then(() => true).catch(() => false)
      if (!ok) break // lý do đang được đề nghị thanh lý dùng: không xóa được (ghi ở questions)
    }
  } catch { /* dọn tốt nhất có thể */ }
  try { await deleteAssetsByName(page, dmaCode('TS-LD')) } catch { /* dọn tốt nhất có thể */ }
  await ctx.close()
})
