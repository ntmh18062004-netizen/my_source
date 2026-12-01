import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  AUTH_STATE, createAsset, gotoDanhSachTaiSan, rowAction, runCode, searchAsset, toast,
} from '../../helpers/taisan'
import {
  armPrintCapture, attachDiag, createLinhKien, deleteAssetsByName, deleteLinhKienByName, gotoLinhKien, isFrozen, openList, readPrints, watchAssetIds, type Diag, type DiagEntry,
} from '../../helpers/anh-tem'

/**
 * TaiSanApp > In tem (BỔ SUNG cho in-tem.spec.ts IT-01..11): nội dung tem, số bản in từng dòng, 4 mẫu, khổ cuộn, nút In, đóng bằng
 * Esc/X khi có thay đổi chưa lưu, "Chọn nhanh", tài sản theo số lượng vs theo mã, menu "..." khi đã tick nhiều dòng, trang chi
 * tiết (TaiSanQRDialog, 1 QR), In tem LINH KIỆN (menu Vật tư Linh kiện > Danh sách linh kiện), tầng 6 (F5, dropdown, console/4xx/5xx).
 * Docs: nc-in-tem-tai-san-full-man-2026-10-24, nc-in-tem-linh-kien-2026-10-26. Tiền tố case ITB.
 *
 * Route Tài sản /#/tai-san/tai-san/danh-sach-tai-san; Linh kiện /#/tai-san/vat-tu-linh-kien/linh-kien/danh-sach;
 * trang chi tiết /#/tai-san/tai-san/danh-sach-tai-san/:id (KHÔNG có lối vào từ danh sách → lấy id từ phản hồi danh sách mà UI vừa tải).
 * data-qa: dlg_in_tem, row_in_tem_asset, txt_in_tem_so_luong, inp_in_tem_so_luong, txt_in_tem_tong_cong, sel_in_tem_kho_giay,
 * sel_in_tem_mau_tem, pnl_in_tem_mau (tem in mẫu), dlg_in_tem_xem_truoc, in_tem_sheet, in_tem_label, txt_in_tem_tong_trang, btn_in_tem_in,
 * dlg_picker_in_tem (Tài sản) / dlg_picker_in_tem_linh_kien, btn_in_tem_hang_loat + opt_in_tem_{id} (Linh kiện).
 * Bẫy: (1) "Thông tin hiển thị" KHÔNG có ô bật/tắt từng trường (chỉ font/kiểu/cỡ) - mẫu tem quyết định trường nào được vẽ;
 * (2) Radix Select cần mở lại trong toPass; (3) tem trong xem trước chỉ dựng khi trang vào vùng nhìn (LazyPage);
 * (4) menu "..." của dòng chỉ in ĐÚNG dòng đó (targets=[item]) dù đã tick nhiều dòng; (5) lỗi ĐÃ XÁC NHẬN dùng `test.fail(true, ...)`
 * để serial không bỏ qua case sau (BUG-AT-01 body pointer-events:none sau khi đóng dialog mở từ menu "...", BUG-AT-03 Esc không đóng
 * dialog khi đang tick dòng, BUG-AT-04 console.error thiếu DialogTitle): spec xanh khi lỗi còn, tự đỏ khi lỗi được sửa → gỡ test.fail;
 * (6) bản in kiểm bằng `armPrintCapture` (quan sát iframe react-to-print: @page, số trang, số tem), không assert hộp thoại in.
 * Dữ liệu: E2E-<runId>-ITB-{SL,MA,BIG,LK1,LK2}, dọn qua UI ở afterAll. Thiết lập in tem KHÔNG lưu ở spec này (không đụng BE settings).
 */
const PREFIX = runCode('ITB')
const QTY = `${PREFIX}-SL`
const CODE = `${PREFIX}-MA`
const BIG = `${PREFIX}-BIG`
const LK1 = `${PREFIX}-LK1`
const LK2 = `${PREFIX}-LK2`
const SERIAL = `SN-${PREFIX}`

test.describe.configure({ mode: 'serial' })

const problems: DiagEntry[] = []
let diag: Diag

test.beforeEach(({ page }) => {
  diag = attachDiag(page, problems)
})

// Case đỏ CÓ CHỦ ĐÍCH (test.fail) không được Playwright tự chụp ảnh lỗi → chụp tay để làm bằng chứng trong báo cáo
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.expectedStatus !== 'failed') return
  await testInfo.attach('bang-chung', { body: await page.screenshot().catch(() => Buffer.alloc(0)), contentType: 'image/png' })
})

test.afterAll(async ({ browser }) => {
  test.setTimeout(480_000)
  const ctx = await browser.newContext({ storageState: AUTH_STATE })
  const page = await ctx.newPage()
  for (const n of [QTY, CODE, BIG]) await deleteAssetsByName(page, n)
  for (const n of [LK1, LK2]) await deleteLinhKienByName(page, n)
  await ctx.close()
})

const dlg = (page: Page): Locator => page.getByTestId('dlg_in_tem')
const rowsOf = (page: Page): Locator => dlg(page).getByTestId('row_in_tem_asset')
const total = (page: Page): Locator => dlg(page).getByTestId('txt_in_tem_tong_cong')
const preview = (page: Page): Locator => page.getByTestId('dlg_in_tem_xem_truoc')
const sample = (page: Page): Locator => dlg(page).getByTestId('pnl_in_tem_mau').getByTestId('in_tem_label')

/** Mở dialog In tem từ thanh hàng loạt cho các tài sản `names` (tick theo tên) */
async function openFromBulk(page: Page, names: string[] = [QTY, CODE]): Promise<void> {
  await openList(page)
  await page.getByTestId('i_tim_kiem').fill(PREFIX)
  for (const n of names) {
    const row = page.getByTestId('row_tai_san').filter({ hasText: n })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.getByTestId('chk_row').check()
  }
  await page.getByTestId('btn_in_tem').click()
  await expect(dlg(page)).toBeVisible({ timeout: 20_000 })
  await expect(rowsOf(page)).toHaveCount(names.length)
}

/** Mở từ menu "..." của MỘT dòng (không tick) */
async function openFromRowMenu(page: Page, name: string): Promise<void> {
  await openList(page)
  const row = await searchAsset(page, name)
  await rowAction(page, row, 'act_row_in_tem')
  await expect(dlg(page)).toBeVisible({ timeout: 20_000 })
  await expect(rowsOf(page)).toHaveCount(1)
}

interface DlgRow { code: string; name: string; copies: string; date: string; serial: string }

/** Đọc các dòng của bảng trong dialog theo đúng thứ tự hiển thị */
async function readRows(page: Page): Promise<DlgRow[]> {
  const n = await rowsOf(page).count()
  const out: DlgRow[] = []
  for (let i = 0; i < n; i++) {
    const r = rowsOf(page).nth(i)
    const cells = await r.locator('td').allInnerTexts()
    out.push({
      code: cells[0].trim(), name: cells[1].trim(), copies: (await r.getByTestId('txt_in_tem_so_luong').textContent())?.trim() ?? '',
      serial: cells[4].trim(), date: cells[5].trim(),
    })
  }
  return out
}

async function setCopies(page: Page, name: string, value: string): Promise<void> {
  const row = rowsOf(page).filter({ hasText: name })
  await expect(row).toHaveCount(1)
  await row.hover()
  const input = row.getByTestId('inp_in_tem_so_luong')
  await expect(input).toBeVisible()
  await input.fill(value)
  await input.blur()
}

async function pickPaper(page: Page, label: RegExp | string): Promise<void> {
  await expect(async () => {
    await page.getByTestId('sel_in_tem_kho_giay').click()
    await page.getByRole('option', { name: label }).click({ timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
}

async function pickTemplate(page: Page, label: string): Promise<void> {
  await expect(async () => {
    await page.getByTestId('sel_in_tem_mau_tem').click()
    await page.getByRole('option', { name: label, exact: true }).click({ timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
}

async function closeDialog(page: Page): Promise<void> {
  await page.getByTestId('btn_in_tem_huy').click()
  await expect(dlg(page)).toHaveCount(0)
}

/** Chữ hiển thị + số icon (QR/logo) của 1 tem: đủ để so sánh các mẫu */
async function labelSignature(label: Locator): Promise<{ text: string; svgs: number }> {
  return { text: ((await label.innerText()) ?? '').replace(/\s+/g, ' ').trim(), svgs: await label.locator('svg').count() }
}

/** Nội dung ma trận QR của 1 tem (bỏ icon lucide viewBox 24x24) để so 2 tem có cùng nội dung QR hay không */
async function qrOf(label: Locator): Promise<string> {
  return label.evaluate(el => Array.from(el.querySelectorAll('svg'))
    .filter(s => s.getAttribute('viewBox') !== '0 0 24 24').map(s => s.innerHTML).join('|'))
}

async function openPreview(page: Page): Promise<Locator> {
  await page.getByTestId('btn_in_tem_dong_y').click()
  await expect(preview(page)).toBeVisible({ timeout: 20_000 })
  return preview(page)
}

test.describe('In tem bổ sung (Tài sản + Linh kiện)', () => {
  test('ITB-01 chuẩn bị: tài sản theo số lượng (SL 3), theo mã (có serial) và tài sản SL 1000', async ({ page }) => {
    test.setTimeout(360_000)
    await createAsset(page, QTY, { method: 'quantity', quantity: 3 })
    await createAsset(page, CODE, { method: 'code', serial: SERIAL })
    await createAsset(page, BIG, { method: 'quantity', quantity: 1000 })
    await searchAsset(page, BIG)
  })

  test('ITB-02 xem trước đúng nội dung tem (Mẫu tem 2): mỗi tem có tên + mã tài sản (+ serial/ngày mua nếu có) + QR; QR khác nhau giữa 2 tài sản, giống nhau trong cùng tài sản', async ({ page }) => {
    await openFromBulk(page)
    const rows = await readRows(page)
    const expected = rows.flatMap(r => Array.from({ length: Number(r.copies) }, () => r))
    await expect(total(page)).toHaveText(String(expected.length))
    const pv = await openPreview(page)
    await expect(pv.getByTestId('txt_in_tem_tong_trang')).toContainText(`${expected.length} tem - 1 trang`)
    const labels = pv.getByTestId('in_tem_label')
    await expect(labels).toHaveCount(expected.length)
    const qrByCode = new Map<string, string>()
    for (let i = 0; i < expected.length; i++) {
      const e = expected[i]
      const label = labels.nth(i)
      await expect(label, `tem ${i + 1}: tên`).toContainText(e.name)
      await expect(label, `tem ${i + 1}: mã`).toContainText(e.code)
      if (e.serial !== '-') await expect(label, `tem ${i + 1}: serial`).toContainText(e.serial)
      else await expect(label, `tem ${i + 1}: không serial`).not.toContainText('SN-')
      if (e.date !== '-') await expect(label, `tem ${i + 1}: ngày mua`).toContainText(e.date)
      const qr = await qrOf(label)
      expect(qr, `tem ${i + 1} có QR`).not.toBe('')
      if (qrByCode.has(e.code)) expect(qr, 'cùng tài sản → cùng QR').toBe(qrByCode.get(e.code))
      else qrByCode.set(e.code, qr)
    }
    expect(new Set(qrByCode.values()).size, 'mỗi tài sản một QR riêng').toBe(qrByCode.size)
    expect(qrByCode.size).toBe(2)
  })

  test('ITB-03 số bản in từng dòng quyết định số tem và thứ tự: SL 2 + MA 3 → 5 tem (2 tem đầu của dòng trên, 3 tem sau của dòng dưới)', async ({ page }) => {
    await openFromBulk(page)
    await setCopies(page, QTY, '2')
    await setCopies(page, CODE, '3')
    await expect(total(page)).toHaveText('5')
    const rows = await readRows(page)
    const pv = await openPreview(page)
    await expect(pv.getByTestId('txt_in_tem_tong_trang')).toContainText('5 tem - 1 trang')
    const labels = pv.getByTestId('in_tem_label')
    await expect(labels).toHaveCount(5)
    let i = 0
    for (const r of rows) for (let k = 0; k < Number(r.copies); k++) await expect(labels.nth(i++)).toContainText(r.name)
    await pv.getByTestId('btn_dong_dialog').click()
    await expect(pv).toHaveCount(0)
    await closeDialog(page)
  })

  test('ITB-04 4 mẫu tem hiển thị KHÁC nhau ở khung "Tem in mẫu": M1 chỉ QR + mã; M2 có ô logo + tên/mã/serial/ngày; M3 không logo; M4 không serial', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    const [r] = await readRows(page)
    const sigs: Array<{ text: string; svgs: number }> = []
    for (const n of [1, 2, 3, 4]) {
      await pickTemplate(page, `Mẫu tem ${n}`)
      await expect(page.getByTestId('sel_in_tem_mau_tem')).toContainText(`Mẫu tem ${n}`)
      const s = await labelSignature(sample(page))
      sigs.push(s)
      if (n === 1) {
        expect(s.text, 'M1: chỉ mã tài sản').toBe(r.code)
        expect(s.svgs, 'M1: chỉ QR').toBe(1)
      } else {
        expect(s.text, `M${n}: tên`).toContain(r.name)
        expect(s.text, `M${n}: mã`).toContain(r.code)
        if (r.date !== '-') expect(s.text, `M${n}: ngày mua`).toContain(r.date)
      }
      if (n === 2 || n === 3) expect(s.text, `M${n}: serial`).toContain(r.serial)
      if (n === 4) expect(s.text, 'M4: không serial').not.toContain(r.serial)
      expect(s.svgs, `M${n}: ô logo chỉ ở Mẫu 2`).toBe(n === 2 ? 2 : 1)
    }
    expect(new Set(sigs.map(s => `${s.text}#${s.svgs}`)).size, '4 mẫu cho 4 hình khác nhau').toBe(4)
    await closeDialog(page)
  })

  test('ITB-05 khổ cuộn: xem trước + bản in tính theo HÀNG (không chia trang A4), @page = bề ngang cuộn x cao tem; hàng cuối thiếu tem để trống', async ({ page }) => {
    await armPrintCapture(page)
    await openFromRowMenu(page, CODE)
    await setCopies(page, CODE, '5')
    await pickPaper(page, /Khổ cuộn 2 tem/)
    let pv = await openPreview(page)
    await expect(pv.getByTestId('txt_in_tem_tong_trang')).toContainText('5 tem - 3 hàng')
    const sheets = pv.getByTestId('in_tem_sheet')
    await expect(sheets).toHaveCount(3)
    await expect(sheets.first()).toHaveAttribute('style', /width: 72mm.*height: 22mm|height: 22mm.*width: 72mm/)
    await expect(sheets.nth(0).getByTestId('in_tem_label')).toHaveCount(2)
    await expect(sheets.nth(2).getByTestId('in_tem_label')).toHaveCount(1)
    // bản in: @page đúng kích thước cuộn, 3 hàng, 5 tem (không phải A4)
    await pv.getByTestId('btn_in_tem_in').click()
    await expect.poll(async () => (await readPrints(page)).length, { timeout: 20_000 }).toBe(1)
    const roll = (await readPrints(page))[0]
    expect(roll.pageCss.join(' ')).toContain('size: 72mm 22mm')
    expect(roll.sheets).toBe(3)
    expect(roll.labels).toBe(5)
    await expect(pv.getByTestId('btn_in_tem_in')).toBeEnabled({ timeout: 30_000 })
    await pv.getByTestId('btn_dong_dialog').click()
    await expect(pv).toHaveCount(0)

    await pickPaper(page, /Cuộn Tze251 24mm/)
    await setCopies(page, CODE, '3')
    pv = await openPreview(page)
    await expect(pv.getByTestId('txt_in_tem_tong_trang')).toContainText('3 tem - 3 hàng')
    await expect(pv.getByTestId('in_tem_sheet')).toHaveCount(3)
    await expect(pv.getByTestId('in_tem_sheet').first()).toHaveAttribute('style', /width: 24mm.*height: 50mm|height: 50mm.*width: 24mm/)
    await expect(pv.getByTestId('in_tem_sheet').first().getByTestId('in_tem_label')).toHaveCount(1)
    await pv.getByTestId('btn_dong_dialog').click()
    await closeDialog(page)
  })

  test('ITB-06 nút In (react-to-print): bật khi có tem; bấm → bản in A4 đúng (@page 210x297, 1 trang, đủ số tem), không lỗi console/pageerror, nút và xem trước dùng được sau khi in', async ({ page }) => {
    await armPrintCapture(page)
    await openFromRowMenu(page, CODE)
    await setCopies(page, CODE, '2')
    const pv = await openPreview(page)
    const btn = pv.getByTestId('btn_in_tem_in')
    await expect(btn).toBeEnabled()
    const before = problems.length
    await btn.click()
    await expect.poll(async () => (await readPrints(page)).length, { timeout: 20_000 }).toBe(1)
    const p = (await readPrints(page))[0]
    expect(p.pageCss.join(' '), '@page khổ A4, lề 0').toContain('size: 210mm 297mm; margin: 0')
    expect(p.sheets).toBe(1)
    expect(p.labels, 'bản in có đủ 2 tem').toBe(2)
    // Sau khi in xong (hoặc hộp thoại in đóng) nút trở lại bình thường, xem trước còn nguyên
    await expect(btn).toBeEnabled({ timeout: 30_000 })
    await expect(pv.getByTestId('in_tem_label')).toHaveCount(2)
    expect(problems.slice(before), 'in không sinh lỗi console/pageerror').toEqual([])
    await pv.getByTestId('btn_dong_dialog').click()
    await closeDialog(page)
  })

  test('ITB-07 đóng bằng nút X khi có thay đổi chưa lưu (mở từ menu "..." của dòng): đóng không hỏi lại, KHÔNG giữ thay đổi (mở lại về số bản in + khổ giấy mặc định)', async ({ page }) => {
    await openFromRowMenu(page, QTY)
    const defaults = await readRows(page)
    const defPaper = await page.getByTestId('sel_in_tem_kho_giay').innerText()
    const dirty = async (): Promise<void> => {
      await setCopies(page, QTY, '7')
      await pickPaper(page, /Cuộn Tze251 24mm/)
    }
    await dirty()
    // xem trước mở thì X của xem trước chỉ đóng xem trước
    await page.getByTestId('btn_in_tem_dong_y').click()
    await expect(preview(page)).toBeVisible()
    await preview(page).getByTestId('btn_dong_dialog').click()
    await expect(preview(page)).toHaveCount(0)
    await expect(dlg(page)).toBeVisible()
    await dlg(page).getByTestId('btn_dong_dialog').click() // nút X của dialog chính
    await expect(dlg(page)).toHaveCount(0)

    await openFromRowMenu(page, QTY)
    expect(await readRows(page), 'mở lại: số bản in về mặc định').toEqual(defaults)
    expect(await page.getByTestId('sel_in_tem_kho_giay').innerText(), 'mở lại: khổ giấy về mặc định').toBe(defPaper)
    await dirty()
    await closeDialog(page) // nút Hủy
    await openFromRowMenu(page, QTY)
    expect(await readRows(page), 'sau Hủy cũng về mặc định').toEqual(defaults)
    await closeDialog(page)
  })

  test('ITB-08 "Chọn nhanh": tìm không có kết quả báo rỗng; lọc theo tên/mã/không phân biệt hoa thường; dòng đã có ở bảng bị khóa', async ({ page }) => {
    await openFromBulk(page)
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    const picker = page.getByTestId('dlg_picker_in_tem')
    await expect(picker).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(`khong-co-${PREFIX}-zzz`)
    await expect(picker.getByTestId('row_picker_item')).toHaveCount(0, { timeout: 20_000 })
    await expect(picker.getByText('Không có dữ liệu')).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(QTY.toLowerCase())
    const item = picker.getByTestId('row_picker_item').filter({ hasText: QTY })
    await expect(item).toHaveCount(1, { timeout: 20_000 })
    await expect(item).toHaveClass(/opacity-60/) // đã có ở bảng cha
    await expect(item.getByTestId('chk_picker_row')).toHaveCount(0)
    const [first] = await readRows(page)
    await picker.getByTestId('i_tim_kiem').fill(first.code)
    await expect(picker.getByTestId('row_picker_item').filter({ hasText: first.code })).toHaveCount(1, { timeout: 20_000 })
    await picker.getByTestId('btn_huy').click()
    await expect(picker).toHaveCount(0)
    await closeDialog(page)
  })

  test('ITB-09 tài sản theo SỐ LƯỢNG vs theo MÃ qua "Chọn nhanh": số bản in mặc định = tổng số lượng (3) vs 1; thêm lại không nhân đôi dòng', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    const picker = page.getByTestId('dlg_picker_in_tem')
    await picker.getByTestId('i_tim_kiem').fill(QTY)
    const item = picker.getByTestId('row_picker_item').filter({ hasText: QTY })
    await expect(item).toHaveCount(1, { timeout: 20_000 })
    await item.getByTestId('chk_picker_row').check()
    await picker.getByTestId('btn_xac_nhan_chon').click()
    await expect(rowsOf(page)).toHaveCount(2)
    const qty = rowsOf(page).filter({ hasText: QTY })
    const code = rowsOf(page).filter({ hasText: CODE })
    await expect(qty.getByTestId('txt_in_tem_so_luong')).toHaveText('3')
    await expect(code.getByTestId('txt_in_tem_so_luong')).toHaveText('1')
    await expect(total(page)).toHaveText('4')
    // sửa số bản in rồi thêm lại bằng picker: dòng đang có bị khóa nên không nhân đôi, giữ số vừa sửa
    await setCopies(page, QTY, '9')
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    await picker.getByTestId('i_tim_kiem').fill(QTY)
    await expect(picker.getByTestId('row_picker_item').filter({ hasText: QTY })).toHaveClass(/opacity-60/, { timeout: 20_000 })
    await picker.getByTestId('btn_huy').click()
    await expect(rowsOf(page)).toHaveCount(2)
    await expect(qty.getByTestId('txt_in_tem_so_luong')).toHaveText('9')
    await closeDialog(page)
  })

  test('ITB-10 menu "..." của dòng khi ĐÃ tick nhiều dòng: "In tem" mở đúng dòng đó (1 dòng); nút "In tem" thanh hàng loạt mở đủ các dòng đã tick', async ({ page }) => {
    await openList(page)
    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    const rows = page.getByTestId('row_tai_san').filter({ hasText: PREFIX })
    await expect(rows).toHaveCount(3, { timeout: 20_000 })
    await rows.nth(0).getByTestId('chk_row').check()
    await rows.nth(1).getByTestId('chk_row').check()
    await expect(page.getByTestId('txt_da_chon')).toContainText('2')
    const target = rows.nth(1)
    const targetName = (await target.innerText()).includes(QTY) ? QTY : (await target.innerText()).includes(CODE) ? CODE : BIG
    await rowAction(page, target, 'act_row_in_tem')
    await expect(dlg(page)).toBeVisible({ timeout: 20_000 })
    await expect(rowsOf(page)).toHaveCount(1)
    await expect(rowsOf(page).first()).toContainText(targetName)
    await closeDialog(page)
    // lựa chọn tick còn nguyên sau khi đóng
    await expect(page.getByTestId('txt_da_chon')).toContainText('2')
    // Trang bị đóng băng sau khi đóng dialog mở từ menu "..." (ITB-22): F5 như người dùng rồi tick lại 2 dòng trước khi thử nút hàng loạt
    if (await isFrozen(page)) {
      await page.reload()
      await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
      await page.getByTestId('i_tim_kiem').fill(PREFIX)
      await expect(rows).toHaveCount(3, { timeout: 20_000 })
      await rows.nth(0).getByTestId('chk_row').check()
      await rows.nth(1).getByTestId('chk_row').check()
    }
    await page.getByTestId('btn_in_tem').click()
    await expect(dlg(page)).toBeVisible({ timeout: 20_000 })
    await expect(rowsOf(page)).toHaveCount(2)
    await closeDialog(page)
  })

  test('ITB-11 tài sản có SL 1000: số bản in mặc định = 1000 (KHÔNG tự cắt), "Đồng ý" báo lỗi dòng và không mở xem trước; sửa về 999 mới qua', async ({ page }) => {
    await openFromRowMenu(page, BIG)
    await expect(rowsOf(page).first().getByTestId('txt_in_tem_so_luong')).toHaveText('1000')
    await page.getByTestId('btn_in_tem_dong_y').click()
    await expect(toast(page).filter({ hasText: /phải từ 1 đến 999|tối đa 999/i })).toBeVisible({ timeout: 10_000 })
    await expect(preview(page)).toHaveCount(0)
    await expect(rowsOf(page).first().getByTestId('err_in_tem_so_luong')).toBeVisible()
    await setCopies(page, BIG, '999')
    await expect(rowsOf(page).first().getByTestId('err_in_tem_so_luong')).toHaveCount(0)
    await closeDialog(page)
  })

  test('ITB-12 trang chi tiết tài sản: "In tem" mở TaiSanQRDialog (1 QR, nội dung ASSET:{id}), KHÔNG mở dialog In tem full màn', async ({ page }) => {
    const ids = watchAssetIds(page)
    await gotoDanhSachTaiSan(page)
    await searchAsset(page, CODE)
    await expect.poll(() => ids.get(CODE) ?? '', { timeout: 20_000 }).not.toBe('')
    const id = ids.get(CODE) as string
    await page.goto(`/#/tai-san/tai-san/danh-sach-tai-san/${id}`)
    await expect(page.getByTestId('page_tai_san_detail')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('heading', { name: CODE })).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_menu_khac').click()
    await page.getByTestId('act_in_tem').click()
    const qrDlg = page.getByRole('dialog').filter({ hasText: 'QR Code Tài Sản' })
    await expect(qrDlg).toBeVisible({ timeout: 20_000 })
    await expect(qrDlg).toContainText(CODE)
    await expect(qrDlg.locator('code')).toHaveText(`ASSET:${id}`, { timeout: 20_000 })
    await expect(qrDlg.getByTestId('btn_copy_qr')).toBeVisible()
    const qrSvgs = await qrDlg.locator('svg').evaluateAll(els => els.filter(s => s.getAttribute('viewBox') !== '0 0 24 24').length)
    expect(qrSvgs, 'đúng 1 mã QR').toBe(1)
    await expect(page.getByTestId('dlg_in_tem')).toHaveCount(0)
    await qrDlg.getByTestId('btn_dong_dialog').click()
    await expect(qrDlg).toHaveCount(0)
  })

  test('ITB-13 "Thông tin hiển thị" (Tài sản): chỉnh kiểu/cỡ chữ của tên phản ánh ngay trên "Tem in mẫu" và xem trước; "Lấy lại mặc định" trả về; KHÔNG có ô bật/tắt từng trường', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    await page.getByTestId('grp_in_tem_hien_thi').click()
    const row = page.getByTestId('row_in_tem_hien_thi_assetName')
    await expect(row).toBeVisible()
    // không có ô tick bật/tắt trường (mẫu tem quyết định trường nào được vẽ)
    await expect(page.getByTestId('pnl_in_tem_config').getByRole('checkbox')).toHaveCount(0)
    const name = sample(page).getByText(CODE, { exact: true }).first()
    await expect(name).toHaveCSS('font-weight', '400')
    await page.getByTestId('sel_in_tem_kieu_assetName').click()
    await page.getByRole('option', { name: 'Bold', exact: true }).click()
    await page.getByTestId('sel_in_tem_co_assetName').click()
    await page.getByRole('option', { name: '12', exact: true }).click()
    await expect(name).toHaveCSS('font-weight', '700')
    await expect(name).toHaveCSS('font-size', '16px') // 12pt
    const pv = await openPreview(page)
    const pvName = pv.getByTestId('in_tem_label').first().getByText(CODE, { exact: true }).first()
    await expect(pvName).toHaveCSS('font-weight', '700')
    await expect(pvName).toHaveCSS('font-size', '16px')
    await pv.getByTestId('btn_dong_dialog').click()
    await page.getByTestId('btn_in_tem_mac_dinh_hien_thi').click()
    await expect(name).toHaveCSS('font-weight', '400')
    await closeDialog(page)
  })

  test('ITB-14 dropdown không bị clip/che: danh sách 10 khổ giấy nằm trọn trong khung nhìn, chọn được mục cuối (cuộn); dropdown font ở hàng dưới cùng của "Thông tin hiển thị" cũng vậy', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    const inView = async (list: Locator): Promise<void> => {
      const ok = await list.evaluate(el => {
        const r = el.getBoundingClientRect()
        const mid = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { inside: r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight, onTop: !!mid && el.contains(mid) }
      })
      expect(ok.inside, 'dropdown nằm trong khung nhìn').toBe(true)
      expect(ok.onTop, 'dropdown không bị lớp khác che').toBe(true)
    }
    await page.getByTestId('sel_in_tem_kho_giay').click()
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    await expect(page.getByRole('option')).toHaveCount(10)
    await inView(list)
    const last = page.getByRole('option').last()
    await last.scrollIntoViewIfNeeded()
    await last.click()
    await expect(page.getByTestId('txt_in_tem_kich_thuoc_tem')).toContainText('48x34mm')

    await page.getByTestId('grp_in_tem_hien_thi').click()
    await page.getByTestId('sel_in_tem_font_purchaseDate').scrollIntoViewIfNeeded()
    await page.getByTestId('sel_in_tem_font_purchaseDate').click()
    const fontList = page.getByRole('listbox')
    await expect(fontList).toBeVisible()
    await inView(fontList)
    await page.getByRole('option', { name: 'Verdana', exact: true }).click()
    await expect(page.getByTestId('sel_in_tem_font_purchaseDate')).toContainText('Verdana')
    await closeDialog(page)
  })

  test('ITB-15 F5 khi dialog In tem đang mở có chỉnh sửa dở: dialog đóng, danh sách tải lại không lỗi; mở lại thấy mặc định', async ({ page }) => {
    await openFromBulk(page)
    const defaults = await readRows(page)
    await setCopies(page, QTY, '8')
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('dlg_in_tem')).toHaveCount(0)
    await expect(page.getByTestId('dlg_loi_may_chu')).toHaveCount(0)
    await openFromBulk(page)
    expect(await readRows(page)).toEqual(defaults)
    await closeDialog(page)
  })

  // ─── In tem LINH KIỆN ───
  test('ITB-16 chuẩn bị linh kiện: 2 linh kiện E2E (LK1 có serial) qua form Thêm', async ({ page }) => {
    test.setTimeout(300_000)
    await createLinhKien(page, LK1, `SN-LK-${PREFIX}`)
    await createLinhKien(page, LK2)
    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    await expect(page.getByTestId('row_linh_kien').filter({ hasText: PREFIX })).toHaveCount(2, { timeout: 30_000 })
  })

  async function openLinhKienFromBulk(page: Page): Promise<void> {
    await gotoLinhKien(page)
    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    const rows = page.getByTestId('row_linh_kien').filter({ hasText: PREFIX })
    await expect(rows).toHaveCount(2, { timeout: 30_000 })
    await rows.nth(0).getByTestId('chk_row').check()
    await rows.nth(1).getByTestId('chk_row').check()
    await page.getByTestId('btn_in_tem_hang_loat').click()
    await expect(dlg(page)).toBeVisible({ timeout: 30_000 })
    await expect(rowsOf(page)).toHaveCount(2)
  }

  test('ITB-17 Linh kiện: bulk "In tem" mở dialog 2 dòng, số bản in mặc định 1; panel chỉ có "Chọn khổ giấy" + "Tùy chỉnh giấy in" (không "Thông tin hiển thị"); đúng 2 khổ giấy; chỉ "Mẫu tem 1"; không gọi asset-label-settings', async ({ page }) => {
    await openLinhKienFromBulk(page)
    await expect(page.getByTestId('th_in_tem_assetCode')).toHaveText('Mã linh kiện')
    await expect(page.getByTestId('th_in_tem_assetTypeName')).toHaveText('Loại linh kiện')
    await expect(page.getByTestId('th_in_tem_serialNumber')).toBeVisible()
    await expect(page.getByTestId('th_in_tem_inUseDate')).toHaveCount(0)
    for (const r of await readRows(page)) expect(r.copies).toBe('1')
    await expect(total(page)).toHaveText('2')
    await expect(page.getByTestId('grp_in_tem_kho_giay')).toBeVisible()
    await expect(page.getByTestId('grp_in_tem_tuy_chinh')).toBeVisible()
    await expect(page.getByTestId('grp_in_tem_hien_thi')).toHaveCount(0)
    await expect(page.getByTestId('btn_in_tem_luu_thiet_lap')).toHaveCount(0)
    await expect(page.getByTestId('sel_in_tem_kho_giay')).toContainText('Khổ A4 - 65 tem (Tomy 145)')
    await expect(page.getByTestId('txt_in_tem_kich_thuoc_tem')).toContainText('38x21mm')
    await page.getByTestId('sel_in_tem_kho_giay').click()
    await expect(page.getByRole('option')).toHaveCount(2)
    await expect(page.getByRole('option', { name: /Khổ A4 - 65 tem/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Cuộn Tze251 24mm/ })).toBeVisible()
    // đóng dropdown bằng cách chọn lại mục hiện tại (Esc không đóng được Select trong màn này - BUG-AT-03)
    await page.getByRole('option', { name: /Khổ A4 - 65 tem/ }).click()
    await expect(page.getByRole('option')).toHaveCount(0)
    await page.getByTestId('btn_in_tem_danh_sach_mau').click()
    const list = page.getByTestId('dlg_in_tem_danh_sach_mau')
    await expect(list.locator('[data-qa^="opt_mau_tem_"]')).toHaveCount(1)
    await expect(list.getByRole('button', { name: 'Mẫu tem 1' })).toBeVisible()
    await list.getByTestId('btn_mau_tem_huy').click()
    expect(diag.labelSettingsRequests(), 'Linh kiện không đọc/ghi thiết lập in của Tài sản').toBe(0)
    await closeDialog(page)
  })

  test('ITB-18 Linh kiện: xem trước tem có mã + tên + loại + ngày mua + QR; số bản in sửa được; A4 65 tem → 1 trang, cuộn Tze251 → mỗi tem 1 hàng', async ({ page }) => {
    await openLinhKienFromBulk(page)
    const rows = await readRows(page)
    const first = rows[0] // tem đầu tiên thuộc dòng đầu tiên của bảng
    await setCopies(page, LK1, '3')
    await expect(total(page)).toHaveText('4')
    let pv = await openPreview(page)
    await expect(pv.getByTestId('txt_in_tem_tong_trang')).toContainText('4 tem - 1 trang')
    const labels = pv.getByTestId('in_tem_label')
    await expect(labels).toHaveCount(4)
    const t0 = await labelSignature(labels.first())
    for (const part of [first.code, first.name]) expect(t0.text, `tem LK có "${part}"`).toContain(part)
    if (first.date !== '-') expect(t0.text).toContain(first.date)
    expect((await qrOf(labels.first())).length, 'có QR').toBeGreaterThan(0)
    await pv.getByTestId('btn_dong_dialog').click()
    await pickPaper(page, /Cuộn Tze251 24mm/)
    pv = await openPreview(page)
    await expect(pv.getByTestId('txt_in_tem_tong_trang')).toContainText('4 tem - 4 hàng')
    // xem trước chỉ dựng các hàng gần vùng nhìn (lazy): cuộn xuống cuối thì đủ 4 hàng
    await pv.getByTestId('pnl_in_tem_cac_trang').evaluate(el => el.scrollTo(0, el.scrollHeight))
    await expect(pv.getByTestId('in_tem_sheet')).toHaveCount(4)
    await pv.getByTestId('btn_dong_dialog').click()
    await closeDialog(page)
  })

  test('ITB-19 Linh kiện: menu "..." của dòng → "In tem" mở đúng 1 dòng (kể cả khi đã tick 2 dòng)', async ({ page }) => {
    await gotoLinhKien(page)
    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    const rows = page.getByTestId('row_linh_kien').filter({ hasText: PREFIX })
    await expect(rows).toHaveCount(2, { timeout: 30_000 })
    const target = rows.filter({ hasText: LK2 })
    await expect(target).toHaveCount(1)
    await expect(async () => {
      await target.hover()
      await target.locator('[data-qa^="btn_khac_"]').click({ timeout: 4_000 })
      await page.locator('[data-qa^="opt_in_tem_"]').first().click({ timeout: 4_000 })
    }).toPass({ timeout: 30_000 })
    await expect(dlg(page)).toBeVisible({ timeout: 30_000 })
    await expect(rowsOf(page)).toHaveCount(1)
    await expect(rowsOf(page).first()).toContainText(LK2)
    await expect(total(page)).toHaveText('1')
    await closeDialog(page)
  })

  test('ITB-20 Linh kiện: giới hạn - 1000 bản/dòng báo lỗi dòng; 999 + 999 = 1998 tem vượt 1.000 tem của cuộn Tze251 (banner) nhưng nằm trong 2.400 của A4 65 tem', async ({ page }) => {
    await openLinhKienFromBulk(page)
    await setCopies(page, LK1, '1000')
    await page.getByTestId('btn_in_tem_dong_y').click()
    await expect(toast(page).filter({ hasText: /phải từ 1 đến 999/ })).toBeVisible({ timeout: 10_000 })
    await expect(preview(page)).toHaveCount(0)
    await setCopies(page, LK1, '999')
    await setCopies(page, LK2, '999')
    await expect(total(page)).toHaveText('1998')
    await expect(page.getByTestId('msg_in_tem_vuot_gioi_han')).toHaveCount(0)
    await pickPaper(page, /Cuộn Tze251 24mm/)
    await expect(page.getByTestId('msg_in_tem_vuot_gioi_han')).toContainText('vượt giới hạn 1.000 tem/lần in')
    await page.getByTestId('btn_in_tem_dong_y').click()
    await expect(toast(page).filter({ hasText: /vượt giới hạn 1.000 tem/ })).toBeVisible({ timeout: 10_000 })
    await expect(preview(page)).toHaveCount(0)
    await pickPaper(page, /Khổ A4 - 65 tem/)
    await expect(page.getByTestId('msg_in_tem_vuot_gioi_han')).toHaveCount(0)
    await closeDialog(page)
  })

  test('ITB-21 Linh kiện: "Chọn nhanh" mở picker "Linh kiện" (có cột Tình trạng, nút Thêm mới); tìm không có kết quả báo rỗng; dòng đã có bị khóa; Thêm mới mở form Thêm linh kiện', async ({ page }) => {
    await openLinhKienFromBulk(page)
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    const picker = page.getByTestId('dlg_picker_in_tem_linh_kien')
    await expect(picker).toBeVisible()
    await expect(picker.getByTestId('dialog_title')).toHaveText('Linh kiện')
    await expect(picker.getByRole('columnheader', { name: 'Tình trạng' })).toBeVisible()
    await expect(picker.getByTestId('btn_them_moi')).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(`khong-co-${PREFIX}-zzz`)
    await expect(picker.getByTestId('row_picker_item')).toHaveCount(0, { timeout: 20_000 })
    await expect(picker.getByText('Không có dữ liệu')).toBeVisible()
    await picker.getByTestId('i_tim_kiem').fill(LK1)
    const item = picker.getByTestId('row_picker_item').filter({ hasText: LK1 })
    await expect(item).toHaveCount(1, { timeout: 20_000 })
    await expect(item).toHaveClass(/opacity-60/)
    await picker.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('txt_tieu_de_them_linh_kien')).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('btn_huy_them_linh_kien').click()
    await expect(page.getByTestId('txt_tieu_de_them_linh_kien')).toBeHidden({ timeout: 20_000 })
    await expect(picker).toBeVisible()
    await picker.getByTestId('btn_huy').click()
    await closeDialog(page)
  })

  test('ITB-22 sau khi đóng dialog In tem mở từ nút "In tem" thanh hàng loạt và từ menu "..." của dòng (Tài sản), trang vẫn bấm được (body không bị pointer-events:none)', async ({ page }) => {
    await openFromBulk(page)
    await closeDialog(page)
    expect(await isFrozen(page), 'sau Hủy In tem mở từ nút hàng loạt').toBe(false)
    await openFromRowMenu(page, CODE)
    await closeDialog(page)
    expect(await isFrozen(page), 'sau Hủy In tem mở từ menu "..." của dòng').toBe(false)
  })

  test('ITB-23 sau khi đóng dialog In tem mở từ menu "..." của dòng linh kiện, trang vẫn bấm được (body không bị pointer-events:none)', async ({ page }) => {
    await gotoLinhKien(page)
    await page.getByTestId('i_tim_kiem').fill(PREFIX)
    const rows = page.getByTestId('row_linh_kien').filter({ hasText: PREFIX })
    await expect(rows).toHaveCount(2, { timeout: 30_000 })
    const target = rows.filter({ hasText: LK1 })
    await expect(async () => {
      await target.hover()
      await target.locator('[data-qa^="btn_khac_"]').click({ timeout: 4_000 })
      await page.locator('[data-qa^="opt_in_tem_"]').first().click({ timeout: 4_000 })
    }).toPass({ timeout: 30_000 })
    await expect(dlg(page)).toBeVisible({ timeout: 30_000 })
    await closeDialog(page)
    expect(await isFrozen(page), 'sau Hủy In tem linh kiện mở từ menu "..." của dòng').toBe(false)
  })

  test('ITB-24 mở dialog In tem full màn không sinh console.error của Radix về a11y (DialogContent thiếu DialogTitle)', async ({ page }) => {
    await openFromBulk(page)
    await expect(dlg(page)).toBeVisible()
    expect(diag.a11y, 'console.error a11y khi mở dialog In tem').toEqual([])
    await closeDialog(page)
  })

  test('ITB-25 phím Esc đóng dialog In tem (mở từ menu "..." của dòng, không có dòng nào đang tick)', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    await page.keyboard.press('Escape')
    await expect(dlg(page), 'Esc đóng dialog').toHaveCount(0, { timeout: 10_000 })
  })

  test('ITB-26 phím Esc khi picker "Chọn nhanh" đang mở: chỉ đóng picker, dialog In tem vẫn còn', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    await page.getByTestId('btn_in_tem_chon_nhanh').click()
    await expect(page.getByTestId('dlg_picker_in_tem')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('dlg_picker_in_tem')).toHaveCount(0, { timeout: 10_000 })
    await expect(dlg(page)).toBeVisible()
  })

  test('ITB-27 phím Esc khi xem trước đang mở: chỉ đóng xem trước, dialog In tem vẫn còn', async ({ page }) => {
    await openFromRowMenu(page, CODE)
    await openPreview(page)
    await page.keyboard.press('Escape')
    await expect(preview(page)).toHaveCount(0, { timeout: 10_000 })
    await expect(dlg(page)).toBeVisible()
  })

  test('ITB-28 tầng 6: toàn bộ luồng In tem (Tài sản + Linh kiện) không có lỗi console, pageerror hay request 4xx/5xx ngoài ý muốn', async ({}, testInfo) => {
    testInfo.annotations.push({ type: 'problems', description: JSON.stringify(problems) })
    expect(problems, 'bất thường ghi nhận trong toàn bộ spec').toEqual([])
  })
})
