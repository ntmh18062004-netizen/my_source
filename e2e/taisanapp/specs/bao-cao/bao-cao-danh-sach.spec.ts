import { test, expect, type Page } from '@playwright/test'
import { BC_LIST_ROUTE, REPORTS, actual, attachGuard, bcRoute, bugRef, caseMeta, evidenceOnFail, toastText } from '../../helpers/bao-cao'

/**
 * Báo cáo tài sản - TRANG DANH SÁCH BÁO CÁO (pageId bao-cao): nhóm, tìm kiếm, yêu thích, sắp xếp, thiết lập tiêu đề/vùng ký, thêm/xóa nhóm,
 * lưu thành báo cáo mới. Mã case BCL-Nnn (sheet "0 Danh sách báo cáo").
 * Route: /#/tai-san/dashboard/bao-cao. Toàn bộ cấu hình (yêu thích, thứ tự, nhóm tự tạo, báo cáo tự lưu) nằm ở localStorage của trình duyệt,
 * mỗi test dùng context riêng nên không nhiễm nhau và không để lại dữ liệu trên BE.
 * data-qa: page_bao_cao, btn-danh-muc-<key>, row-bao-cao-<id>, btn-yeu-thich-<id>, txt-tim-kiem-bao-cao, btn-sap-xep-bao-cao,
 *   row-sap-xep-bao-cao-<id>, btn-luu-sap-xep/btn-huy-sap-xep/btn-lay-lai-mac-dinh, btn-them-nhom-bao-cao, inp_ten_nhom_bao_cao...
 * Bẫy: lọc theo từ khóa chờ debounce 1 s (BAO_CAO_SEARCH_DEBOUNCE_MS) nên luôn chờ bằng expect(...).toHaveCount; kéo thả dnd-kit cần
 * mouse.down + nhiều bước move (PointerSensor distance 5).
 */
const SHEET = '0 Danh sách báo cáo'
test.setTimeout(120_000)
test.use({ actionTimeout: 20_000 })

/** 30 báo cáo mặc định theo nhóm (đối chiếu MOCK_BAO_CAO) */
const NHOM: Record<string, { label: string; ids: string[] }> = {
  'tat-ca': { label: 'Tất cả báo cáo', ids: [] },
  'yeu-thich': { label: 'Yêu thích', ids: ['bc-15', 'bc-28'] },
  'tinh-trang': { label: 'Tình trạng tài sản', ids: ['bc-06', 'bc-11', 'bc-12', 'bc-29', 'bc-16', 'bc-17', 'bc-20', 'bc-21', 'bc-22', 'bc-23', 'bc-28'] },
  'bien-dong': { label: 'Biến động tài sản', ids: ['bc-01', 'bc-02', 'bc-14', 'bc-19', 'bc-24'] },
  'sua-chua': { label: 'Sửa chữa - Bảo dưỡng tài sản', ids: ['bc-04', 'bc-25', 'bc-26'] },
  'kiem-ke': { label: 'Kiểm kê', ids: ['bc-05', 'bc-07', 'bc-18', 'bc-30'] },
  'cho-thue-muon': { label: 'Báo cáo cho thuê/mượn tài sản', ids: ['bc-09', 'bc-10'] },
  'vat-tu': { label: 'Vật tư - Linh kiện', ids: ['bc-03', 'bc-08', 'bc-13', 'bc-15'] },
  'di-thue': { label: 'Tài sản đi thuê', ids: ['bc-27'] },
}

async function mo(page: Page): Promise<void> {
  await page.goto(BC_LIST_ROUTE)
  await expect(page.getByTestId('page_bao_cao')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('btn-danh-muc-tat-ca')).toBeVisible()
}
/** F5 thật (page.goto cùng URL chỉ đổi hash nên không nạp lại) */
async function napLai(page: Page): Promise<void> {
  await page.reload()
  await expect(page.getByTestId('page_bao_cao')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('btn-danh-muc-tat-ca')).toBeVisible()
}
/** Bấm Hủy/Lưu của chế độ Sắp xếp và chờ thoát chế độ (nút Sắp xếp hiện lại); ghi lại số lần phải bấm vì sau thao tác kéo thả nút có lúc không ăn click */
async function thoatSapXep(page: Page, qa: string): Promise<number> {
  let lan = 0
  await expect(async () => {
    const nut = page.getByTestId(qa)
    if (await nut.isVisible()) { lan++; await nut.click() }
    await expect(page.getByTestId('btn-sap-xep-bao-cao')).toBeVisible({ timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
  if (lan > 1) test.info().annotations.push({ type: 'actual', description: `Nút ${qa} phải bấm ${lan} lần mới thoát chế độ Sắp xếp` })
  return lan
}
const dong = (page: Page) => page.locator('[data-qa^="row-bao-cao-"]')
const ids = async (page: Page): Promise<string[]> => (await dong(page).evaluateAll(els => els.map(e => (e.getAttribute('data-qa') ?? '').replace('row-bao-cao-', ''))))
const thuTuSapXep = async (page: Page): Promise<string[]> => (await page.locator('[data-qa^="row-sap-xep-bao-cao-"]').evaluateAll(els => els.map(e => (e.getAttribute('data-qa') ?? '').replace('row-sap-xep-bao-cao-', ''))))

test.afterEach(async ({ page }, testInfo) => { await evidenceOnFail(page, testInfo) })

test.describe('Trang danh sách báo cáo', () => {
  test('BCL-N01 Mở trang Báo cáo: tiêu đề, 9 nhóm danh mục, 30 báo cáo mặc định (có đủ 14 báo cáo trong phạm vi), không lỗi console/4xx/5xx', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Cao', basis: 'Có căn cứ',
      pre: 'Đăng nhập tài khoản đủ quyền (E2E N=4).',
      steps: '1. Vào /#/tai-san/dashboard/bao-cao\n2. Đọc tiêu đề, cột danh mục, bảng báo cáo',
      data: 'Không có',
      expected: 'Tiêu đề "Báo cáo", 2 nút "Thiết lập tiêu đề báo cáo" / "Thiết lập vùng ký"; 9 nhóm theo thứ tự: Tất cả báo cáo, Yêu thích, Tình trạng tài sản, Biến động tài sản, Sửa chữa - Bảo dưỡng tài sản, Kiểm kê, Báo cáo cho thuê/mượn tài sản, Vật tư - Linh kiện, Tài sản đi thuê; bảng 30 báo cáo có đủ 14 báo cáo trong phạm vi đúng tên; không lỗi console, không request 4xx/5xx.',
    })
    const guard = attachGuard(page)
    await mo(page)
    await expect(page.getByTestId('btn-thiet-lap-tieu-de-bao-cao')).toHaveText('Thiết lập tiêu đề báo cáo')
    await expect(page.getByTestId('btn-thiet-lap-vung-ky')).toHaveText('Thiết lập vùng ký')
    const nhan = await page.locator('[data-qa^="btn-danh-muc-"]').allInnerTexts()
    expect(nhan.map(s => s.trim())).toEqual(Object.values(NHOM).map(n => n.label))
    await expect(dong(page)).toHaveCount(30)
    for (const d of REPORTS) await expect(page.getByTestId(`row-bao-cao-${d.id}`), `${d.id}`).toContainText(d.label)
    actual(testInfo, `Danh mục: ${nhan.map(s => s.trim()).join(' | ')}; ${await dong(page).count()} báo cáo; 14 báo cáo trong phạm vi đều có đúng tên; console lỗi: ${guard.errors.length ? guard.errors.join(' || ') : 'không'}; HTTP lỗi: ${guard.http.length ? guard.http.join(' || ') : 'không'}`)
    expect(guard.errors).toEqual([])
    expect(guard.http).toEqual([])
  })

  test('BCL-N02 Lọc theo từng nhóm danh mục: mỗi nhóm chỉ còn đúng báo cáo của nhóm (và đúng cột "Loại báo cáo")', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở.',
      steps: '1. Lần lượt bấm từng nhóm danh mục (trừ Tất cả)\n2. Đọc các dòng trong bảng',
      data: '8 nhóm',
      expected: 'Tình trạng tài sản: 11 báo cáo; Biến động: 5; Sửa chữa - Bảo dưỡng: 3 (bc-04, bc-25, bc-26); Kiểm kê: 4; Cho thuê/mượn: 2 (bc-09, bc-10); Vật tư: 4; Đi thuê: 1; Yêu thích: 2 (bc-15, bc-28 mặc định). Cột "Loại báo cáo" khớp tên nhóm.',
    })
    await mo(page)
    const ghi: string[] = []
    for (const [key, nhom] of Object.entries(NHOM)) {
      if (key === 'tat-ca') continue
      await page.getByTestId(`btn-danh-muc-${key}`).click()
      await expect(dong(page)).toHaveCount(nhom.ids.length)
      expect((await ids(page)).sort(), nhom.label).toEqual([...nhom.ids].sort())
      if (key !== 'yeu-thich' && key !== 'vat-tu') {
        const loai = await dong(page).first().locator('td').nth(2).innerText()
        expect(loai.trim()).toBe(nhom.label)
      }
      ghi.push(`${nhom.label}: ${(await ids(page)).join(', ')}`)
    }
    actual(testInfo, ghi.join('\n'))
  })

  test('BCL-N03 Tìm báo cáo theo tên: không phân biệt hoa/thường, kết hợp với nhóm, từ khóa lạ → "Không có báo cáo nào"', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Trung bình', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở (nhóm Tất cả).',
      steps: '1. Gõ "chi phí"\n2. Gõ "TỔNG HỢP" (viết hoa)\n3. Chọn nhóm "Sửa chữa - Bảo dưỡng tài sản" rồi gõ "tổng hợp"\n4. Gõ "KHONG-TON-TAI-ZZZ"\n5. Xóa từ khóa',
      data: 'chi phí; TỔNG HỢP; KHONG-TON-TAI-ZZZ',
      expected: '"chi phí": các báo cáo có chữ "chi phí" (bc-01, 02, 03, 04, 25, 26), không có bc-12; "TỔNG HỢP" khớp cả bc-16, bc-17...; kết hợp nhóm chỉ còn bc-25, bc-26; từ khóa lạ: "Không có báo cáo nào"; xóa từ khóa: 30 báo cáo.',
    })
    await mo(page)
    const o = page.getByTestId('txt-tim-kiem-bao-cao')
    await o.fill('chi phí')
    await expect(page.getByTestId('row-bao-cao-bc-12')).toHaveCount(0, { timeout: 10_000 })
    const a = (await ids(page)).sort()
    expect(a).toEqual(['bc-01', 'bc-02', 'bc-03', 'bc-04', 'bc-25', 'bc-26'])
    await o.fill('TỔNG HỢP')
    await expect(page.getByTestId('row-bao-cao-bc-16')).toBeVisible({ timeout: 10_000 })
    const b = (await ids(page)).sort()
    expect(b).toContain('bc-17')
    await page.getByTestId('btn-danh-muc-sua-chua').click()
    await o.fill('tổng hợp')
    await expect(dong(page)).toHaveCount(2, { timeout: 10_000 })
    const c = (await ids(page)).sort()
    expect(c).toEqual(['bc-25', 'bc-26'])
    await o.fill('KHONG-TON-TAI-ZZZ')
    await expect(page.getByText('Không có báo cáo nào')).toBeVisible({ timeout: 10_000 })
    await o.fill('')
    await page.getByTestId('btn-danh-muc-tat-ca').click()
    await expect(dong(page)).toHaveCount(30, { timeout: 10_000 })
    actual(testInfo, `"chi phí" → ${a.join(', ')}; "TỔNG HỢP" → ${b.join(', ')}; nhóm Sửa chữa + "tổng hợp" → ${c.join(', ')}; từ khóa lạ → "Không có báo cáo nào"; xóa từ khóa → 30 báo cáo`)
  })

  test('BCL-N04 Tìm báo cáo theo tên không gõ dấu ("tong hop") vẫn ra báo cáo "Tổng hợp ..."', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Thấp', basis: 'Giả định',
      pre: 'Trang Báo cáo đã mở.',
      steps: '1. Gõ "tong hop" (không dấu) vào ô tìm kiếm',
      data: 'tong hop',
      expected: 'Giả định (đồng bộ với các ô tìm kiếm khác trong TaiSanApp đều bỏ dấu khi tìm - normalizeVN): ra các báo cáo "Tổng hợp ...".',
    })
    await mo(page)
    await page.getByTestId('txt-tim-kiem-bao-cao').fill('tong hop')
    await expect(dong(page)).not.toHaveCount(30, { timeout: 6_000 })
    const khop = (await dong(page).count()) > 0
    const n = await dong(page).count()
    actual(testInfo, khop ? `"tong hop" → ${n} báo cáo` : `"tong hop" (không dấu) → ${n} báo cáo; bảng hiện: ${(await page.locator('tbody').innerText()).replace(/\s+/g, ' ').slice(0, 60)}`)
    if (!khop) bugRef(testInfo, 'BUG-BC-03')
    expect(khop, 'tìm không dấu phải ra báo cáo').toBe(true)
  })

  test('BCL-N05 Yêu thích: bấm sao → vào nhóm Yêu thích, giữ sau khi nạp lại; bấm lại → bỏ', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Thấp', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở; mặc định yêu thích: bc-15, bc-28.',
      steps: '1. Bấm sao bc-22\n2. Mở nhóm Yêu thích\n3. Nạp lại trang, mở nhóm Yêu thích\n4. Bấm sao bc-22 lần nữa, bỏ sao bc-15',
      data: 'bc-22, bc-15',
      expected: 'bc-22 xuất hiện ở nhóm Yêu thích (cùng bc-15, bc-28), vẫn còn sau khi nạp lại; bấm lại → biến mất; bỏ sao bc-15 → không còn ở Yêu thích.',
    })
    await mo(page)
    await page.getByTestId('btn-yeu-thich-bc-22').click()
    await expect(page.getByTestId('btn-yeu-thich-bc-22')).toHaveAttribute('aria-label', 'Bỏ yêu thích')
    await page.getByTestId('btn-danh-muc-yeu-thich').click()
    expect((await ids(page)).sort()).toEqual(['bc-15', 'bc-22', 'bc-28'])
    await napLai(page)
    await page.getByTestId('btn-danh-muc-yeu-thich').click()
    await expect(dong(page)).toHaveCount(3)
    expect((await ids(page)).sort(), 'sau khi nạp lại').toEqual(['bc-15', 'bc-22', 'bc-28'])
    await page.getByTestId('btn-yeu-thich-bc-22').click()
    await page.getByTestId('btn-yeu-thich-bc-15').click()
    await expect(dong(page)).toHaveCount(1)
    expect(await ids(page)).toEqual(['bc-28'])
    actual(testInfo, 'Thêm sao bc-22 → Yêu thích: bc-15, bc-22, bc-28 (giữ sau nạp lại); bỏ sao bc-22 và bc-15 → chỉ còn bc-28')
  })

  test('BCL-N06 Sắp xếp: kéo thả đổi thứ tự, Hủy bỏ thay đổi, Lưu giữ sau nạp lại, Lấy lại mặc định', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Thấp', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở, nhóm Tất cả; thứ tự mặc định bc-01, bc-02, bc-03 ở đầu.',
      steps: '1. Bấm Sắp xếp (hiện Lấy lại mặc định / Hủy / Lưu)\n2. Kéo dòng bc-01 xuống dưới bc-03, bấm Hủy\n3. Sắp xếp lại, kéo bc-01 xuống dưới bc-03, bấm Lưu\n4. Nạp lại trang\n5. Sắp xếp → Lấy lại mặc định → Lưu',
      data: 'bc-01, bc-02, bc-03',
      expected: 'Hủy: thứ tự không đổi; Lưu: thứ tự mới (bc-02, bc-03, bc-01) giữ sau khi nạp lại; Lấy lại mặc định + Lưu: về bc-01, bc-02, bc-03; không lỗi console.',
    })
    const guard = attachGuard(page)
    await mo(page)
    const mac = await ids(page)
    expect(mac.slice(0, 3)).toEqual(['bc-01', 'bc-02', 'bc-03'])
    const keo = async (tu: string, den: string): Promise<void> => {
      const a = await page.getByTestId(`row-sap-xep-bao-cao-${tu}`).boundingBox()
      const b = await page.getByTestId(`row-sap-xep-bao-cao-${den}`).boundingBox()
      if (!a || !b) throw new Error('Không thấy dòng để kéo')
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
      await page.mouse.down()
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 10, { steps: 4 })
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 8, { steps: 12 })
      await page.mouse.up()
    }
    await page.getByTestId('btn-sap-xep-bao-cao').click()
    for (const qa of ['btn-lay-lai-mac-dinh', 'btn-huy-sap-xep', 'btn-luu-sap-xep']) await expect(page.getByTestId(qa)).toBeVisible()
    await keo('bc-01', 'bc-03')
    await expect.poll(() => thuTuSapXep(page).then(t => t.slice(0, 3).join())).toBe('bc-02,bc-03,bc-01')
    await thoatSapXep(page, 'btn-huy-sap-xep')
    await expect(dong(page)).toHaveCount(30)
    expect((await ids(page)).slice(0, 3), 'Hủy phải giữ thứ tự cũ').toEqual(['bc-01', 'bc-02', 'bc-03'])
    await page.getByTestId('btn-sap-xep-bao-cao').click()
    await keo('bc-01', 'bc-03')
    await expect.poll(() => thuTuSapXep(page).then(t => t.slice(0, 3).join())).toBe('bc-02,bc-03,bc-01')
    await thoatSapXep(page, 'btn-luu-sap-xep')
    await expect(dong(page)).toHaveCount(30)
    expect((await ids(page)).slice(0, 3)).toEqual(['bc-02', 'bc-03', 'bc-01'])
    await napLai(page)
    await page.getByTestId('btn-danh-muc-tat-ca').click()
    await expect(dong(page)).toHaveCount(30)
    expect((await ids(page)).slice(0, 3), 'giữ sau nạp lại').toEqual(['bc-02', 'bc-03', 'bc-01'])
    await page.getByTestId('btn-sap-xep-bao-cao').click()
    await page.getByTestId('btn-lay-lai-mac-dinh').click()
    await thoatSapXep(page, 'btn-luu-sap-xep')
    await expect(dong(page)).toHaveCount(30)
    expect((await ids(page)).slice(0, 3)).toEqual(['bc-01', 'bc-02', 'bc-03'])
    actual(testInfo, 'Hủy giữ bc-01,bc-02,bc-03; Lưu → bc-02,bc-03,bc-01 (giữ sau nạp lại); Lấy lại mặc định + Lưu → bc-01,bc-02,bc-03; console lỗi: ' + (guard.errors.length ? guard.errors.join(' || ') : 'không'))
    expect(guard.errors).toEqual([])
  })

  test('BCL-N07 Thiết lập tiêu đề báo cáo: mở ở chế độ xem, Sửa → bỏ trống Tên đơn vị báo lỗi, Hủy không lưu', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T3', priority: 'Trung bình', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở.',
      steps: '1. Bấm "Thiết lập tiêu đề báo cáo"\n2. Bấm Sửa, xóa Tên đơn vị, bấm Lưu\n3. Gõ "E2E-khong-luu", bấm Hủy\n4. Đóng, mở lại',
      data: 'Tên đơn vị trống; "E2E-khong-luu"',
      expected: 'Mở ở chế độ xem (ô khóa); Tên đơn vị trống + Lưu → "Tên đơn vị không được để trống" (inline + toast), dialog giữ mở; Hủy → trả về giá trị cũ, không lưu.',
    })
    await mo(page)
    await page.getByTestId('btn-thiet-lap-tieu-de-bao-cao').click()
    const dlg = page.getByTestId('dlg_thiet_lap_tieu_de')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByTestId('inp_ten_don_vi')).toBeDisabled()
    const goc = await dlg.getByTestId('inp_ten_don_vi').inputValue()
    await dlg.getByTestId('btn_sua_thiet_lap_tieu_de').click()
    await dlg.getByTestId('inp_ten_don_vi').fill('')
    await dlg.getByTestId('btn_luu_thiet_lap_tieu_de').click()
    await expect(dlg.getByText('Tên đơn vị không được để trống').first()).toBeVisible()
    await expect(toastText(page).filter({ hasText: 'Tên đơn vị không được để trống' }).first()).toBeVisible()
    await dlg.getByTestId('inp_ten_don_vi').fill('E2E-khong-luu')
    await dlg.getByTestId('btn_huy_thiet_lap_tieu_de').click()
    await expect(dlg.getByTestId('inp_ten_don_vi')).toHaveValue(goc)
    await dlg.getByTestId('btn_dong_thiet_lap_tieu_de').click()
    await expect(dlg).toBeHidden()
    actual(testInfo, `Chế độ xem (ô khóa), giá trị gốc "${goc}"; trống + Lưu → "Tên đơn vị không được để trống" (inline + toast); Hủy → trả về "${goc}"`)
  })

  test('BCL-N08 Thiết lập tiêu đề báo cáo: nhập hợp lệ rồi Lưu → lưu được và lần mở sau còn giá trị mới', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T2', priority: 'Trung bình', basis: 'Giả định',
      pre: 'Trang Báo cáo đã mở.',
      steps: '1. Bấm "Thiết lập tiêu đề báo cáo" → Sửa\n2. Tên đơn vị "E2E-Don-vi-moi", bấm Lưu\n3. Đóng, mở lại dialog',
      data: 'Tên đơn vị: E2E-Don-vi-moi',
      expected: 'Giả định (theo MISA): Lưu thành công, toast thành công; mở lại thấy "E2E-Don-vi-moi" và tiêu đề báo cáo in dùng tên này. (Code hiện ghi chú "Lưu tạm thời chỉ báo đang phát triển".)',
    })
    await mo(page)
    await page.getByTestId('btn-thiet-lap-tieu-de-bao-cao').click()
    const dlg = page.getByTestId('dlg_thiet_lap_tieu_de')
    await dlg.getByTestId('btn_sua_thiet_lap_tieu_de').click()
    await dlg.getByTestId('inp_ten_don_vi').fill('E2E-Don-vi-moi')
    await dlg.getByTestId('btn_luu_thiet_lap_tieu_de').click()
    const toast = (await toastText(page).first().innerText().catch(() => '')).replace(/\s+/g, ' ')
    await dlg.getByTestId('btn_huy_thiet_lap_tieu_de').click()
    await dlg.getByTestId('btn_dong_thiet_lap_tieu_de').click()
    await expect(dlg).toBeHidden()
    await page.getByTestId('btn-thiet-lap-tieu-de-bao-cao').click()
    const sau = await page.getByTestId('dlg_thiet_lap_tieu_de').getByTestId('inp_ten_don_vi').inputValue()
    actual(testInfo, `Bấm Lưu → toast "${toast}"; mở lại: Tên đơn vị = "${sau}"`)
    if (sau !== 'E2E-Don-vi-moi') bugRef(testInfo, 'BUG-BC-04')
    expect(sau, 'giá trị đã lưu phải còn khi mở lại').toBe('E2E-Don-vi-moi')
  })

  test('BCL-N09 Thiết lập vùng ký: mở chế độ xem, Sửa → Lưu khi trống báo đúng câu chữ, Hủy về chế độ xem', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T3', priority: 'Thấp', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở.',
      steps: '1. Bấm "Thiết lập vùng ký" (chế độ xem)\n2. Bấm Sửa, bấm "Thêm mới" 1 dòng, bấm Lưu khi chưa chọn báo cáo/chưa nhập chức danh\n3. Bấm Hủy, bấm Đóng',
      data: 'Dòng vùng ký mới để trống',
      expected: 'Mở chế độ xem; dòng mới trống + Lưu → "Báo cáo không được để trống." và "Chức danh người ký không được để trống.", dialog giữ mở; Hủy → về chế độ xem; Đóng đóng dialog.',
    })
    await mo(page)
    await page.getByTestId('btn-thiet-lap-vung-ky').click()
    const dlg = page.getByTestId('dlg_thiet_lap_vung_ky')
    await expect(dlg).toBeVisible()
    await dlg.getByTestId('btn_sua_thiet_lap_vung_ky').click()
    await dlg.getByTestId('btn_them_dong_vung_ky').click()
    await dlg.getByTestId('btn_luu_thiet_lap_vung_ky').click()
    await expect(dlg.getByText('Báo cáo không được để trống.').first()).toBeVisible()
    await expect(dlg.getByText('Chức danh người ký không được để trống.').first()).toBeVisible()
    const tt = (await toastText(page).allInnerTexts()).join(' / ').replace(/\s+/g, ' ')
    await dlg.getByTestId('btn_huy_thiet_lap_vung_ky').click()
    await expect(dlg.getByTestId('btn_sua_thiet_lap_vung_ky')).toBeVisible()
    await dlg.getByTestId('btn_dong_thiet_lap_vung_ky').click()
    await expect(dlg).toBeHidden()
    actual(testInfo, `Dòng mới trống + Lưu → inline "Báo cáo không được để trống." và "Chức danh người ký không được để trống."; toast: ${tt}; Hủy → về chế độ xem`)
  })

  test('BCL-N10 Thêm nhóm báo cáo: bỏ trống, trùng tên, quá 100 ký tự, hợp lệ → thêm; chọn nhóm mới rỗng; xóa nhóm', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T3', priority: 'Trung bình', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở.',
      steps: '1. Thêm nhóm báo cáo, Lưu khi trống\n2. Nhập "yêu thích" (trùng, khác hoa/thường), Lưu\n3. Nhập chuỗi 120 ký tự\n4. Nhập "Nhom E2E", Lưu\n5. Chọn nhóm mới\n6. Xóa nhóm, xác nhận',
      data: 'Nhom E2E; yêu thích; 120 ký tự "A"',
      expected: 'Trống: "Tên nhóm báo cáo không được để trống"; trùng: "Tên nhóm báo cáo đã tồn tại"; chuỗi dài bị cắt ở 100 ký tự; hợp lệ: toast "Thêm nhóm báo cáo thành công", nhóm mới ở cuối danh mục, chọn → "Không có báo cáo nào"; xóa → toast "Xóa nhóm báo cáo thành công", về "Tất cả báo cáo".',
    })
    await mo(page)
    await page.getByTestId('btn-them-nhom-bao-cao').click()
    const o = page.getByTestId('inp_ten_nhom_bao_cao')
    await page.getByTestId('btn_luu_nhom_bao_cao').click()
    await expect(page.getByText('Tên nhóm báo cáo không được để trống').first()).toBeVisible()
    await expect(o).toBeVisible()
    await o.fill('yêu thích')
    await page.getByTestId('btn_luu_nhom_bao_cao').click()
    await expect(page.getByText('Tên nhóm báo cáo đã tồn tại').first()).toBeVisible()
    await o.fill('A'.repeat(120))
    const dai = (await o.inputValue()).length
    expect(dai).toBe(100)
    await o.fill('Nhom E2E')
    await page.getByTestId('btn_luu_nhom_bao_cao').click()
    await expect(toastText(page).filter({ hasText: 'Thêm nhóm báo cáo thành công' }).first()).toBeVisible()
    const cuoi = page.locator('[data-qa^="btn-danh-muc-nhom-"]')
    await expect(cuoi).toHaveCount(1)
    await expect(cuoi).toHaveText('Nhom E2E')
    await cuoi.click()
    await expect(page.getByText('Không có báo cáo nào')).toBeVisible()
    await cuoi.hover()
    await page.locator('[data-qa^="btn-xoa-nhom-"]').click()
    await page.getByTestId('btn_co_xoa_nhom_bao_cao').click()
    await expect(toastText(page).filter({ hasText: 'Xóa nhóm báo cáo thành công' }).first()).toBeVisible()
    await expect(cuoi).toHaveCount(0)
    await expect(dong(page)).toHaveCount(30)
    actual(testInfo, `Trống: "Tên nhóm báo cáo không được để trống"; trùng "yêu thích": "Tên nhóm báo cáo đã tồn tại"; nhập 120 ký tự → còn ${dai}; thêm "Nhom E2E" OK, nhóm mới rỗng "Không có báo cáo nào"; xóa nhóm → về Tất cả báo cáo (30 báo cáo)`)
  })

  test('BCL-N11 Mở báo cáo rồi Quay lại: vào đúng trang chi tiết, quay lại vẫn ở đúng nhóm danh mục đã chọn', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T1', priority: 'Cao', basis: 'Có căn cứ',
      pre: 'Trang Báo cáo đã mở (portal gốc cổng 3003, route /#/tai-san/dashboard/bao-cao).',
      steps: '1. Chọn nhóm "Sửa chữa - Bảo dưỡng tài sản"\n2. Bấm dòng bc-26\n3. Bấm mũi tên Quay lại',
      data: 'bc-26',
      expected: 'Bấm dòng → /#/tai-san/dashboard/bao-cao/bc-26 (không bị đẩy ra trang đăng nhập); Quay lại → /#/tai-san/dashboard/bao-cao, nhóm "Sửa chữa - Bảo dưỡng tài sản" vẫn đang chọn, còn 3 báo cáo.',
    })
    await mo(page)
    await page.getByTestId('btn-danh-muc-sua-chua').click()
    await page.getByTestId('row-bao-cao-bc-26').click()
    await expect.poll(() => page.url(), { timeout: 8_000 }).toMatch(/#\/(tai-san\/dashboard\/bao-cao\/bc-26|dashboard\/bao-cao\/bc-26|auth\/login)$/)
    const url1 = page.url().replace(/^https?:\/\/[^/]+/, '')
    actual(testInfo, `Bấm dòng bc-26 → URL ${url1}${url1.includes('auth/login') ? ' (bị chuyển sang trang Đăng nhập)' : ''}`)
    if (!url1.includes('#/tai-san/dashboard/bao-cao/bc-26')) bugRef(testInfo, 'BUG-BC-06')
    expect(url1).toContain('#/tai-san/dashboard/bao-cao/bc-26')
    await page.getByTestId('btn_back').click()
    await expect(page.getByTestId('page_bao_cao')).toBeVisible()
    await expect(dong(page)).toHaveCount(3)
    expect((await ids(page)).sort()).toEqual(['bc-04', 'bc-25', 'bc-26'])
    actual(testInfo, 'Bấm dòng bc-26 → /#/tai-san/dashboard/bao-cao/bc-26; Quay lại → nhóm Sửa chữa - Bảo dưỡng tài sản còn chọn: bc-04, bc-25, bc-26')
  })

  test('BCL-N12 Lưu thành báo cáo mới từ trang chi tiết: bỏ trống tên báo lỗi; lưu → toast thành công và mở báo cáo mới', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T2', priority: 'Trung bình', basis: 'Có căn cứ',
      pre: 'Mở trang chi tiết bc-22 bằng URL (không cần xem báo cáo).',
      steps: '1. Bấm "Lưu thành báo cáo mới"\n2. Bấm Lưu khi trống tên\n3. Nhập "BC E2E mới", Lưu',
      data: 'Tên: BC E2E mới',
      expected: 'Trống: "Tên báo cáo không được để trống"; lưu: toast "Lưu báo cáo thành công" và mở báo cáo mới /#/tai-san/dashboard/bao-cao/bc-tu-tao-<số>, tiêu đề "BC E2E mới".',
    })
    await page.goto(bcRoute('bc-22'))
    await expect(page.getByTestId('btn-luu-bao-cao-moi')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('btn-luu-bao-cao-moi').click()
    await page.getByTestId('btn_luu_bao_cao').click()
    await expect(page.getByText('Tên báo cáo không được để trống').first()).toBeVisible()
    await page.getByTestId('inp_ten_bao_cao').fill('BC E2E mới')
    await page.getByTestId('btn_luu_bao_cao').click()
    await expect(toastText(page).filter({ hasText: 'Lưu báo cáo thành công' }).first()).toBeVisible()
    await expect.poll(() => page.url(), { timeout: 8_000 }).toMatch(/#\/(tai-san\/dashboard\/bao-cao\/bc-tu-tao-\d+|dashboard\/bao-cao\/bc-tu-tao-\d+|auth\/login)$/)
    const url = page.url().replace(/^https?:\/\/[^/]+/, '')
    actual(testInfo, `Trống: "Tên báo cáo không được để trống"; lưu → toast "Lưu báo cáo thành công"; sau đó URL = ${url}${url.includes('auth/login') ? ' (bị chuyển sang trang Đăng nhập thay vì mở báo cáo mới)' : ''}`)
    if (!url.includes('#/tai-san/dashboard/bao-cao/bc-tu-tao-')) bugRef(testInfo, 'BUG-BC-06')
    expect(url).toContain('#/tai-san/dashboard/bao-cao/bc-tu-tao-')
    await expect(page.getByTestId('tieu-de-bao-cao')).toHaveText('BC E2E mới')
  })

  test('BCL-N14 Báo cáo đã lưu: có ở danh sách kèm nút Xóa, xóa được; 30 báo cáo gốc không có nút Xóa', async ({ page }, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T4', priority: 'Trung bình', basis: 'Có căn cứ',
      pre: 'Lưu 1 báo cáo mới từ bc-22 (mở bằng URL); quay về danh sách bằng URL.',
      steps: '1. Trang Báo cáo mới: kiểm tra 30 dòng gốc không có nút Xóa\n2. Lưu thành báo cáo mới "BC E2E mới"\n3. Về danh sách, tìm "BC E2E mới"\n4. Rê chuột dòng, bấm thùng rác, xác nhận',
      data: 'Tên: BC E2E mới',
      expected: 'Báo cáo gốc không có nút Xóa; báo cáo mới có dòng với nút Xóa; xóa → toast "Xóa báo cáo thành công", dòng biến mất.',
    })
    await mo(page)
    await expect(page.locator('[data-qa^="btn-xoa-bao-cao-"]')).toHaveCount(0)
    await page.goto(bcRoute('bc-22'))
    await page.getByTestId('btn-luu-bao-cao-moi').click()
    await page.getByTestId('inp_ten_bao_cao').fill('BC E2E mới')
    await page.getByTestId('btn_luu_bao_cao').click()
    await expect(toastText(page).filter({ hasText: 'Lưu báo cáo thành công' }).first()).toBeVisible()
    await mo(page)
    await page.getByTestId('txt-tim-kiem-bao-cao').fill('BC E2E mới')
    const moi = page.locator('[data-qa^="row-bao-cao-bc-tu-tao-"]')
    await expect(moi).toHaveCount(1, { timeout: 10_000 })
    await moi.hover()
    await moi.locator('[data-qa^="btn-xoa-bao-cao-"]').click()
    await page.getByTestId('btn_co_xoa_bao_cao').click()
    await expect(toastText(page).filter({ hasText: 'Xóa báo cáo thành công' }).first()).toBeVisible()
    await expect(moi).toHaveCount(0)
    actual(testInfo, '30 báo cáo gốc không có nút Xóa; báo cáo lưu "BC E2E mới" có ở danh sách (có nút Xóa); xóa → "Xóa báo cáo thành công", dòng biến mất')
  })

  test('BCL-N13 Phân quyền: tài khoản không có quyền xem 1 báo cáo thì báo cáo bị ẩn / chặn khi vào thẳng URL', async ({}, testInfo) => {
    caseMeta(testInfo, {
      sheet: SHEET, tier: 'T6', priority: 'Cao', basis: 'Có căn cứ',
      pre: 'Cần tài khoản chỉ có quyền xem một số báo cáo (pool E2E chỉ có tài khoản đủ quyền).',
      steps: '1. Đăng nhập tài khoản hạn chế quyền\n2. Mở trang Báo cáo; vào thẳng URL báo cáo không có quyền',
      data: 'Tài khoản hạn chế quyền',
      expected: 'Chỉ thấy báo cáo được cấp quyền; vào thẳng URL báo cáo khác bị chặn.',
    })
    actual(testInfo, 'Blocked: pool E2E (5 tài khoản) đều đủ quyền, không có tài khoản hạn chế quyền; không đăng nhập thử tài khoản khác để khỏi làm mất phiên của tác tử khác.')
    test.skip(true, 'Blocked: cần tài khoản hạn chế quyền')
  })
})
