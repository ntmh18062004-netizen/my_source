import { test, expect, type Page } from '@playwright/test'
import { AUTH_STATE } from '../../helpers/taisan'
import {
  dmaCode, NHOM_ROUTE, createAssetTypeInGroup, deleteNhomByCode, deleteRowViaUi, deleteTypeByCode, exportExcelRows, gotoList, makeImportXlsx, note,
  openImportWizard, pickComboByKeyword, rowByCode, rowOf, setPageSize, toastLoc, toggleColumnInSettings, watchGuards, clickRowAction,
} from '../../helpers/danh-muc'

/**
 * E2E: Danh mục > Nhóm tài sản (/#/tai-san/danh-muc/nhom-tai-san) - mã case NTS-xx. Bảng CÂY cha-con tải đủ một lần: tìm kiếm, lọc cột,
 * Bộ lọc, phân trang đều chạy phía CLIENT (không có request lọc), nên chờ bằng expect trên dòng chứ không bằng waitForResponse.
 * data-qa: btn_them_moi, inp_ten_nhom_ts, inp_ma_nhom_ts, cmb_thuoc_nhom, chk_ngung_theo_doi (chỉ khi Sửa), row_nhom_tai_san,
 * btn_toggle_<id> (mở/thu gọn nhánh), link_ma_<id>, btn_sua_/btn_xoa_<id>, sel_status, chk_thuoc_nhom_<tên nhóm> (Bộ lọc).
 * Bẫy: "Lưu" của dialog nhóm luôn là btn_luu (khi lồng picker có 2 nút btn_luu -> .last()); xóa nhóm còn con/còn loại bị BE chặn (HTTP 409).
 * Dữ liệu: tiền tố E2E-<runId>-NHOM-..., tự tạo và dọn qua UI cuối spec (loại -> nhóm con -> nhóm cha).
 */
const RUN = dmaCode('NHOM')
const code = (tag: string): string => `${RUN}-${tag}`
const nameOf = (c: string): string => `Nhom E2E ${c}`
const Q = code('Q1') // nhóm gốc, sửa tên, xóa
const P = code('P1') // nhóm cha
const C = code('C1') // nhóm con của P
const X1 = code('X1') // chọn nhiều + xóa hàng loạt
const X2 = code('X2')
const I1 = code('I1') // nhập Excel: nhóm gốc
const I2 = code('I2') // nhập Excel: con của I1
const R = code('R1') // nhóm có Loại tài sản tham chiếu
const LOAI_R = dmaCode('LOAI-NHOM-R')
const RUN_KEY = RUN.split('-')[1]

interface GroupInput { code: string; name?: string; parent?: string }

async function createGroup(page: Page, g: GroupInput): Promise<void> {
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_ten_nhom_ts')).toBeVisible()
  await page.getByTestId('inp_ten_nhom_ts').fill(g.name ?? nameOf(g.code))
  await page.getByTestId('inp_ma_nhom_ts').fill(g.code)
  if (g.parent) await pickComboByKeyword(page, 'cmb_thuoc_nhom', g.parent, nameOf(g.parent))
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 120_000 })
}

/** Lọc phía client theo từ khóa và trả về dòng của mã (đợi debounce 800 ms) */
async function findGroup(page: Page, c: string): Promise<ReturnType<typeof rowOf>> {
  const row = rowByCode(page, 'row_nhom_tai_san', c)
  let attempt = 0
  await expect(async () => {
    // Danh sách tải lại dùng chung request đang bay (không cache): sau khi vừa lưu có thể giữ dữ liệu cũ -> từ lần thử 2 bấm "Làm mới"
    if (attempt++ > 0) await page.getByTestId('btn_lam_moi').click()
    await page.getByTestId('i_tim_kiem').fill('')
    await page.getByTestId('i_tim_kiem').fill(c)
    await expect(row).toHaveCount(1, { timeout: 30_000 })
  }).toPass({ timeout: 200_000 })
  return row
}

async function openEdit(page: Page, c: string): Promise<void> {
  const row = await findGroup(page, c)
  await row.locator('[data-qa^="link_ma_"]').click()
  await expect(page.getByTestId('inp_ma_nhom_ts')).toHaveValue(c)
}

const closeDlg = async (page: Page): Promise<void> => { await page.getByTestId('btn_huy').click(); await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden() }

test.describe('Nhóm tài sản', () => {
  test.beforeEach(async ({ page }) => {
    // Cây tải ĐỦ hàng nghìn nhóm qua VPN sau mỗi lần lưu/xóa: mỗi test cần dư thời gian
    test.setTimeout(240_000)
    await gotoList(page, NHOM_ROUTE, 'row_nhom_tai_san', 180_000) // cây tải đủ hàng nghìn nhóm: có lúc > 1 phút
  })

  test('NTS-01 Tạo nhóm gốc hợp lệ, mở lại so từng field', async ({ page }, testInfo) => {
    await createGroup(page, { code: Q })
    await expect(toastLoc(page).filter({ hasText: 'Thêm nhóm tài sản thành công' })).toBeVisible()
    const row = await findGroup(page, Q)
    await expect(row).toContainText(nameOf(Q))
    await expect(row).toContainText('Đang theo dõi')
    await row.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('inp_ten_nhom_ts')).toHaveValue(nameOf(Q))
    await expect(page.getByTestId('inp_ma_nhom_ts')).toHaveValue(Q)
    await expect(page.getByTestId('cmb_thuoc_nhom')).toContainText('Chọn nhóm cha')
    await expect(page.getByRole('dialog').getByText('Sửa nhóm tài sản')).toBeVisible()
    note(testInfo, `Dòng ${Q} hiện Tên + "Đang theo dõi"; mở lại: Tên, Mã đúng, Thuộc nhóm trống (nhóm gốc)`)
    await closeDlg(page)
  })

  test('NTS-11 Thêm mới không có checkbox "Ngừng theo dõi"; có khi Sửa', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeVisible()
    await expect(page.getByTestId('chk_ngung_theo_doi')).toHaveCount(0)
    await closeDlg(page)
    await openEdit(page, Q)
    await expect(page.getByTestId('chk_ngung_theo_doi')).toBeVisible()
    note(testInfo, 'Thêm mới: không có checkbox; Sửa: có checkbox "Ngừng theo dõi"')
    await closeDlg(page)
  })

  test('NTS-02 Sửa tên nhóm, mã giữ nguyên', async ({ page }, testInfo) => {
    await openEdit(page, Q)
    await page.getByTestId('inp_ten_nhom_ts').fill(`${nameOf(Q)} sua`)
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 120_000 })
    await expect(toastLoc(page).filter({ hasText: 'Cập nhật nhóm tài sản thành công' })).toBeVisible()
    const row = await findGroup(page, Q)
    await expect(row).toContainText(`${nameOf(Q)} sua`)
    note(testInfo, 'Toast "Cập nhật nhóm tài sản thành công"; lưới hiện tên mới')
  })

  test('NTS-04 Bỏ trống Tên và Mã: toast liệt kê 2 lỗi, dialog giữ mở, không gọi API tạo', async ({ page }, testInfo) => {
    let posts = 0
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/asset-groups')) posts++ })
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Thông tin nhập liệu đang có lỗi' })
    await expect(t).toBeVisible()
    await expect(t).toContainText('Tên nhóm tài sản là bắt buộc')
    await expect(t).toContainText('Mã nhóm tài sản là bắt buộc')
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeVisible()
    expect(posts).toBe(0)
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await closeDlg(page)
  })

  test('NTS-05 Chỉ thiếu Mã: toast chỉ nêu "Mã nhóm tài sản", không nêu Tên', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_nhom_ts').fill(nameOf('THIEU-MA'))
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: 'Mã nhóm tài sản là bắt buộc' })
    await expect(t).toBeVisible()
    await expect(t).not.toContainText('Tên nhóm tài sản là bắt buộc')
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeVisible()
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await closeDlg(page)
  })

  test('NTS-06 Trùng mã nhóm: toast báo lỗi, dialog giữ mở, không có bản ghi thứ 2', async ({ page }, testInfo) => {
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_nhom_ts').fill(`Nhom trung ${Q}`)
    await page.getByTestId('inp_ma_nhom_ts').fill(Q)
    await page.getByTestId('btn_luu').click()
    const t = toastLoc(page).filter({ hasText: /đã tồn tại|trùng/i })
    await expect(t).toBeVisible({ timeout: 20_000 })
    note(testInfo, `Toast: ${(await t.first().innerText()).replace(/\s+/g, ' ')}`)
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeVisible()
    await closeDlg(page)
    await findGroup(page, Q) // vẫn đúng 1 dòng
  })

  test('NTS-07 Hủy giữa chừng không tạo rác', async ({ page }, testInfo) => {
    const c = code('HUY')
    await page.getByTestId('btn_them_moi').click()
    await page.getByTestId('inp_ten_nhom_ts').fill(nameOf(c))
    await page.getByTestId('inp_ma_nhom_ts').fill(c)
    await closeDlg(page)
    await page.getByTestId('i_tim_kiem').fill(c)
    await expect(page.getByTestId('state_empty')).toBeVisible({ timeout: 20_000 })
    await expect(rowByCode(page, 'row_nhom_tai_san', c)).toHaveCount(0)
    note(testInfo, 'Không có dòng nào theo mã; lưới hiện "Không có dữ liệu"')
  })

  test('NTS-08 Nhóm con gán nhóm cha (Thuộc nhóm): mở lại thấy cha; cây có nút mở/thu gọn', async ({ page }, testInfo) => {
    await createGroup(page, { code: P })
    await createGroup(page, { code: C, parent: P })
    await findGroup(page, C) // chờ (và làm mới nếu cần) cho tới khi danh sách có nhóm con mới
    await page.getByTestId('i_tim_kiem').fill(RUN_KEY)
    const rowP = rowByCode(page, 'row_nhom_tai_san', P)
    const rowC = rowByCode(page, 'row_nhom_tai_san', C)
    await expect(rowP).toHaveCount(1, { timeout: 20_000 })
    // Cây: nhóm cha có nút +/- (đang tìm kiếm thì cây ÉP mở hết nên nút chỉ hiển thị, không thu gọn được), nhóm con thụt lề sâu hơn cha
    await expect(rowP.locator('[data-qa^="btn_toggle_"]')).toHaveCount(1)
    await expect(rowC).toHaveCount(1, { timeout: 10_000 })
    await expect(rowC.locator('[data-qa^="btn_toggle_"]')).toHaveCount(0)
    const pad = async (r: ReturnType<typeof rowOf>): Promise<number> => r.locator('td').nth(1).locator('div').first().evaluate(el => parseFloat(getComputedStyle(el).paddingLeft))
    const padP = await pad(rowP)
    const padC = await pad(rowC)
    expect(padC).toBeGreaterThan(padP)
    await rowC.locator('[data-qa^="link_ma_"]').click()
    await expect(page.getByTestId('cmb_thuoc_nhom')).toContainText(nameOf(P))
    note(testInfo, `Nhóm con ${C} mở lại: Thuộc nhóm = "${nameOf(P)}"; nhóm cha có nút +/-, con thụt lề ${padC}px so với cha ${padP}px`)
    await closeDlg(page)
  })

  test('NTS-09 Xóa nhóm cha còn nhóm con: BE chặn bằng HTTP 409, toast nêu lý do, nhóm cha còn nguyên', async ({ page }, testInfo) => {
    const row = await findGroup(page, P)
    const del = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().includes('/asset-groups/'), { timeout: 20_000 })
    await deleteRowViaUi(page, row)
    const status = (await del).status()
    const t = toastLoc(page).first()
    await expect(t).toBeVisible({ timeout: 15_000 })
    note(testInfo, `DELETE trả HTTP ${status}; toast: ${(await t.innerText()).replace(/\s+/g, ' ')}`)
    await findGroup(page, P)
    expect(status).toBe(409)
  })

  test('NTS-12 Ngừng theo dõi nhóm cha còn nhóm con phải bị chặn hoặc cảnh báo (giả định)', async ({ page }, testInfo) => {
    await openEdit(page, P)
    await page.getByTestId('chk_ngung_theo_doi').click()
    await page.getByTestId('btn_luu').click()
    await expect(toastLoc(page).first()).toBeVisible({ timeout: 20_000 })
    const text = (await toastLoc(page).first().innerText()).replace(/\s+/g, ' ')
    const closed = await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 10_000 }).then(() => true).catch(() => false)
    note(testInfo, `Sau Lưu: ${closed ? 'dialog ĐÓNG (đã ngừng theo dõi nhóm cha còn con)' : 'dialog giữ mở'}; toast: ${text}`)
    if (closed) {
      await openEdit(page, P)
      await page.getByTestId('chk_ngung_theo_doi').click() // trả lại Đang theo dõi
      await page.getByTestId('btn_luu').click()
      await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 120_000 })
    } else await closeDlg(page)
    expect(closed, 'Giả định: không cho ngừng nhóm cha khi còn nhóm con đang theo dõi (hoặc phải cảnh báo)').toBe(false)
  })

  test('NTS-10 Ngừng theo dõi khi Sửa: badge đổi, lọc trạng thái đúng', async ({ page }, testInfo) => {
    await openEdit(page, C)
    await page.getByTestId('chk_ngung_theo_doi').click()
    await page.getByTestId('btn_luu').click()
    await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 120_000 })
    await page.getByTestId('i_tim_kiem').fill(RUN_KEY)
    await expect(rowByCode(page, 'row_nhom_tai_san', C)).toContainText('Ngừng theo dõi', { timeout: 20_000 })
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Đang theo dõi', exact: true }).click()
    await expect(rowByCode(page, 'row_nhom_tai_san', C)).toHaveCount(0, { timeout: 15_000 })
    await page.getByTestId('sel_status').click()
    await page.getByRole('option', { name: 'Ngừng theo dõi', exact: true }).click()
    await expect(rowByCode(page, 'row_nhom_tai_san', C)).toHaveCount(1, { timeout: 15_000 })
    note(testInfo, `Nhóm ${C}: badge "Ngừng theo dõi"; lọc "Đang theo dõi" ẩn dòng, lọc "Ngừng theo dõi" hiện dòng`)
  })

  test('NTS-13 Combobox "Thuộc nhóm" khi Sửa không liệt kê chính nó và hậu duệ (chặn vòng lặp)', async ({ page }, testInfo) => {
    await openEdit(page, P)
    await page.getByTestId('cmb_thuoc_nhom').click()
    const input = page.getByTestId('cmb_thuoc_nhom').locator('input')
    await expect(input).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Đang tải...').last()).toBeHidden({ timeout: 90_000 })
    await input.fill(RUN_KEY)
    const dropdown = page.locator('table').last().locator('tbody tr')
    await expect(dropdown.filter({ hasText: Q })).toHaveCount(1, { timeout: 60_000 }) // đối chứng: nhóm khác cùng lần chạy vẫn có
    await expect(dropdown.filter({ hasText: P })).toHaveCount(0)
    await expect(dropdown.filter({ hasText: C })).toHaveCount(0)
    note(testInfo, `Gõ "${RUN_KEY}": thấy ${Q} (đối chứng), KHÔNG thấy ${P} (chính nó) và ${C} (con)`)
    await page.keyboard.press('Escape')
    if (await page.getByTestId('inp_ten_nhom_ts').isVisible()) await closeDlg(page)
  })

  test('NTS-14 Tìm kiếm trên cây: theo mã, theo tên, từ khóa lạ', async ({ page }, testInfo) => {
    await findGroup(page, Q)
    await page.getByTestId('i_tim_kiem').fill(`Nhom E2E ${P}`)
    await expect(rowByCode(page, 'row_nhom_tai_san', P)).toHaveCount(1, { timeout: 20_000 })
    await page.getByTestId('i_tim_kiem').fill(`khong-co-nhom-nay-${RUN_KEY}`)
    await expect(page.getByTestId('state_empty')).toHaveText('Không có dữ liệu', { timeout: 20_000 })
    note(testInfo, 'Theo mã: 1 dòng; theo tên đầy đủ: ra nhóm; từ khóa lạ: "Không có dữ liệu"')
  })

  test('NTS-N03 Lọc theo cột Mã nhóm tài sản (icon lọc trên tiêu đề) và Bỏ lọc', async ({ page }, testInfo) => {
    await page.getByTestId('i_tim_kiem').fill(RUN_KEY)
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(1, { timeout: 20_000 })
    const head = page.getByTestId('th_code')
    await head.hover()
    await head.getByTestId('btn-column-filter-Mã nhóm tài sản').click()
    await page.getByPlaceholder('Nhập giá trị lọc').fill(Q)
    await page.getByRole('button', { name: 'Áp dụng', exact: true }).click()
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(1, { timeout: 10_000 })
    await expect(rowByCode(page, 'row_nhom_tai_san', P)).toHaveCount(0)
    await head.hover()
    await head.getByTestId('btn-column-filter-Mã nhóm tài sản').click()
    await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click()
    await expect(rowByCode(page, 'row_nhom_tai_san', P)).toHaveCount(1, { timeout: 10_000 })
    note(testInfo, `Lọc cột mã = ${Q}: chỉ còn nhóm Q, nhóm P ẩn; Bỏ lọc: P hiện lại`)
  })

  test('NTS-N04 Bộ lọc (drawer) "Thuộc nhóm" = nhóm cha: chỉ còn nhóm con (giữ nhánh cha); Mặc định khôi phục', async ({ page }, testInfo) => {
    await page.getByTestId('i_tim_kiem').fill(RUN_KEY)
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(1, { timeout: 20_000 })
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId(`chk_thuoc_nhom_${nameOf(P)}`).click()
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(0, { timeout: 15_000 })
    await expect(rowByCode(page, 'row_nhom_tai_san', C)).toHaveCount(1)
    note(testInfo, `Lọc Thuộc nhóm = "${nameOf(P)}": nhóm Q ẩn, nhóm con ${C} còn`)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('btn_bo_loc_mac_dinh').click()
    // "Bộ lọc mặc định" áp dụng NGAY (đặt lại cả ô tìm kiếm + trạng thái) nên nút Áp dụng bị khóa
    await expect(page.getByTestId('btn_ap_dung_bo_loc')).toBeDisabled()
    await page.getByTestId('btn_dong_bo_loc').click()
    await expect(page.getByTestId('i_tim_kiem')).toHaveValue('')
    await page.getByTestId('i_tim_kiem').fill(RUN_KEY)
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(1, { timeout: 15_000 })
  })

  test('NTS-N05 Phân trang phía client: đổi Số dòng/trang và sang trang kế', async ({ page }, testInfo) => {
    await setPageSize(page, 10)
    await expect(page.getByText(/^1–10 \/ \d+$/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_nhom_tai_san')).toHaveCount(10)
    await page.getByTitle('Trang sau').click()
    await expect(page.getByText(/^11–\d+ \/ \d+$/)).toBeVisible({ timeout: 15_000 })
    note(testInfo, `Nhãn: ${await page.getByText(/^11–\d+ \/ \d+$/).innerText()} ở trang 2 với 10 dòng/trang`)
  })

  test('NTS-15 Xuất Excel: cột Mã/Tên/Trạng thái, đúng dòng đang lọc', async ({ page }, testInfo) => {
    await page.getByTestId('i_tim_kiem').fill(Q)
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(1, { timeout: 20_000 })
    const { fileName, rows } = await exportExcelRows(page)
    expect(fileName).toMatch(/^nhom-tai-san_\d{8}\.xlsx$/)
    expect(rows[0]).toEqual(['Mã nhóm tài sản', 'Tên nhóm tài sản', 'Trạng thái'])
    expect(rows).toHaveLength(2)
    expect(rows[1]).toEqual([Q, `${nameOf(Q)} sua`, 'Đang theo dõi'])
    note(testInfo, `File ${fileName}: tiêu đề 3 cột, 1 dòng dữ liệu của ${Q}`)
  })

  test('NTS-N09 Ẩn/hiện cột (Thiết lập bảng): ẩn "Trạng thái" thì tiêu đề biến mất và Excel không có cột đó', async ({ page }, testInfo) => {
    await expect(page.getByTestId('th_status')).toBeVisible()
    await toggleColumnInSettings(page, 'Trạng thái')
    await expect(page.getByTestId('th_status')).toHaveCount(0)
    await page.getByTestId('i_tim_kiem').fill(Q)
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(1, { timeout: 20_000 })
    const { rows } = await exportExcelRows(page)
    expect(rows[0]).toEqual(['Mã nhóm tài sản', 'Tên nhóm tài sản'])
    note(testInfo, 'Ẩn cột Trạng thái: tiêu đề lưới mất, file Excel còn 2 cột')
  })

  test('NTS-16 Nhập khẩu từ Excel: nhóm cha-con trong cùng tệp (cha ở dòng trước), kiểm tra cha sau khi nhập', async ({ page }, testInfo) => {
    test.setTimeout(540_000)
    await openImportWizard(page)
    const file = makeImportXlsx(['Mã nhóm tài sản', 'Tên nhóm tài sản', 'Thuộc nhóm'], [[I2, nameOf(I2), I1], [I1, nameOf(I1), '']], 'nhom-tai-san.xlsx')
    await page.getByTestId('input_file_import_excel').setInputFiles(file)
    await page.getByTestId('btn_tiep_tuc').click()
    // Bước kiểm tra tải toàn bộ mã nhóm hiện có (hàng nghìn nhóm qua VPN) để báo trùng mã nên rất chậm
    await expect(page.getByTestId('tab_valid_rows')).toHaveText(/Hợp lệ \(2\)/, { timeout: 300_000 })
    await page.getByTestId('btn_nhap_khau').click()
    await expect(page.getByTestId('txt_success_count')).toHaveText('2', { timeout: 180_000 })
    await page.getByTestId('btn_dong').click()
    await page.getByTestId('i_tim_kiem').fill(RUN_KEY)
    await expect(rowByCode(page, 'row_nhom_tai_san', I1)).toHaveCount(1, { timeout: 20_000 })
    await openEdit(page, I2)
    await expect(page.getByTestId('cmb_thuoc_nhom')).toContainText(nameOf(I1))
    note(testInfo, `Nhập 2 dòng (con khai báo TRƯỚC cha trong tệp): 2 thành công; ${I2} mở lại có Thuộc nhóm = "${nameOf(I1)}"`)
    await closeDlg(page)
  })

  test('NTS-N06 Chọn nhiều: BulkActionBar, Chọn tất cả, Bỏ chọn; xóa hàng loạt 2 nhóm', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await createGroup(page, { code: X1 })
    await createGroup(page, { code: X2 })
    await page.getByTestId('chk_row').first().click()
    await expect(page.getByText(/Đã chọn 1$/)).toBeVisible()
    const allBtn = page.getByTestId('btn_chon_tat_ca')
    const label = await allBtn.innerText()
    const total = Number(label.replace(/\D/g, ''))
    await allBtn.click()
    await expect(page.getByText(`Đã chọn ${total}`, { exact: true })).toBeVisible({ timeout: 180_000 })
    await page.getByTestId('btn_bo_chon').click()
    await expect(page.getByTestId('btn_xoa_nhieu')).toHaveCount(0)
    await page.getByTestId('i_tim_kiem').fill('-X')
    const rows = page.getByTestId('row_nhom_tai_san').filter({ hasText: RUN_KEY })
    await expect(rows).toHaveCount(2, { timeout: 20_000 })
    await rows.nth(0).getByTestId('chk_row').click()
    await rows.nth(1).getByTestId('chk_row').click()
    await expect(page.getByText(/Đã chọn 2$/)).toBeVisible()
    await page.getByTestId('btn_xoa_nhieu').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: 'Xóa 2 nhóm tài sản thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('row_nhom_tai_san').filter({ hasText: RUN_KEY })).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, `"${label}" -> Đã chọn ${total}; xóa 2 nhóm: toast "Xóa 2 nhóm tài sản thành công", cả 2 biến mất`)
  })

  test('NTS-03 Xóa nhóm không có con: dòng biến mất', async ({ page }, testInfo) => {
    const row = await findGroup(page, Q)
    await clickRowAction(row, 'btn_xoa_')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
    await expect(toastLoc(page).filter({ hasText: 'Xóa nhóm tài sản thành công' })).toBeVisible({ timeout: 20_000 })
    await expect(rowByCode(page, 'row_nhom_tai_san', Q)).toHaveCount(0, { timeout: 20_000 })
    note(testInfo, 'Toast "Xóa nhóm tài sản thành công"; dòng biến mất')
  })

  test('NTS-N07 Xóa nhóm đang có Loại tài sản tham chiếu bị chặn, nhóm và loại còn nguyên', async ({ page }, testInfo) => {
    test.setTimeout(540_000)
    await createGroup(page, { code: R })
    await createAssetTypeInGroup(page, { code: LOAI_R, name: `Loai E2E ${LOAI_R}`, groupCode: R, groupName: nameOf(R) })
    await gotoList(page, NHOM_ROUTE, 'row_nhom_tai_san', 180_000) // cây tải đủ hàng nghìn nhóm: có lúc > 1 phút
    const row = await findGroup(page, R)
    const del = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().includes('/asset-groups/'), { timeout: 20_000 })
    await deleteRowViaUi(page, row)
    const status = (await del).status()
    const t = toastLoc(page).first()
    await expect(t).toBeVisible({ timeout: 15_000 })
    note(testInfo, `DELETE trả HTTP ${status}; toast: ${(await t.innerText()).replace(/\s+/g, ' ')}`)
    await findGroup(page, R)
    expect(status).toBeGreaterThanOrEqual(400)
    expect(status).toBeLessThan(500)
  })

  test('NTS-N08 Hệ thống: F5 giữ nguyên trang, danh sách tải lại, không lỗi console / request 4xx-5xx', async ({ page }, testInfo) => {
    // Request đang bay của trang cũ bị hủy khi tải lại có thể in "Failed to fetch": chỉ ghi nhận, không assert; assert trên phiên làm việc SAU khi tải xong
    const early = watchGuards(page)
    await page.reload()
    await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('row_nhom_tai_san').first()).toBeVisible({ timeout: 40_000 })
    expect(page.url()).toContain('/danh-muc/nhom-tai-san')
    const g = watchGuards(page)
    await page.getByTestId('btn_lam_moi').click()
    await expect(page.getByTestId('row_nhom_tai_san').first()).toBeVisible({ timeout: 40_000 })
    note(testInfo, `Khi tải lại: console lỗi ${early.errors.length}, 4xx/5xx ${early.badResponses.length}; sau đó bấm Làm mới: console lỗi ${g.errors.length}, 4xx/5xx ${g.badResponses.length} ${[...early.badResponses, ...g.badResponses].join(' | ')} ${early.errors.slice(0, 1).join(' ').slice(0, 120)}`)
    expect(g.errors).toEqual([])
    expect([...early.badResponses, ...g.badResponses]).toEqual([])
  })

  test.skip('NTS-17 Phân quyền xem/thêm/sửa/xóa/xuất (Blocked: pool E2E chỉ có tài khoản quản trị)', () => undefined)

  // Dọn dữ liệu là TEST CUỐI (không dùng afterAll: Playwright chạy afterAll mỗi khi worker bị dựng lại sau test đỏ, sẽ xóa dữ liệu khi các test sau còn cần)
  test('Dọn dữ liệu E2E của lần chạy (qua UI)', async ({ browser }) => {
    test.setTimeout(240_000)
    const ctx = await browser.newContext({ storageState: AUTH_STATE })
    const page = await ctx.newPage()
    const cleanup = async (fn: () => Promise<void>): Promise<void> => { try { await fn() } catch { /* dọn tốt nhất có thể */ } }
    await cleanup(() => deleteTypeByCode(page, LOAI_R))
    // Con trước cha
    for (const c of [R, C, P, I2, I1, X1, X2, Q]) await cleanup(() => deleteNhomByCode(page, c))
    await ctx.close()
  })
})
