import { test, expect, type Page, type Request } from '@playwright/test'
import { gotoDanhSachTaiSan } from '../../helpers/taisan'

/**
 * TaiSanApp > Danh sách tài sản: bộ lọc cột NGÀY đủ 14 toán tử như MISA (báo cáo khảo sát hạn bảo hành 03/11/2026, B8; ca BH-30).
 * Kiểm: thứ tự/nhãn 14 toán tử ở nút lọc cột, ô nhập theo toán tử (không nhập / 1 ngày / khoảng), chip lọc, và QUERY gửi BE
 * (`Filters[i]`): toán tử theo khoảng quy về `>=` + `<=`, Trống gửi `IsNull`. Không ghi dữ liệu. "Trống / Không trống" chỉ kiểm query
 * (hành vi lọc thật của BE do `AssetDateColumnFilterApiTests` kiểm - BE dev chung có thể chưa là bản mới).
 */
const OPERATORS = [
  'Bằng', 'Không bằng', 'Trước', 'Sau', 'Trong khoảng', 'Hôm nay', 'Hôm qua', 'Tuần này', 'Tuần trước',
  'Tháng này', 'Tháng trước', 'Năm nay', 'Trống', 'Không trống',
]

const pad = (n: number): string => String(n).padStart(2, '0')
const iso = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const vn = (isoDate: string): string => `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}/${isoDate.slice(0, 4)}`

/** Cặp Field/Operator/Value của các `Filters[i]` trong query của 1 request danh sách tài sản */
function filtersOf(req: Request): Array<{ field: string; operator: string; value: string }> {
  const sp = new URL(req.url()).searchParams
  const out: Array<{ field: string; operator: string; value: string }> = []
  for (let i = 0; sp.has(`Filters[${i}].Field`); i++) {
    out.push({ field: sp.get(`Filters[${i}].Field`)!, operator: sp.get(`Filters[${i}].Operator`)!, value: sp.get(`Filters[${i}].Value`) ?? '' })
  }
  return out
}

/** Chờ request GET danh sách tài sản có `Filters[]` thỏa điều kiện (sau khi thao tác lọc) */
const waitFiltered = (page: Page, field: string, minCount: number) =>
  page.waitForRequest(r =>
    r.method() === 'GET' && /\/api\/taisan\/v1\/assets\?/.test(r.url()) && filtersOf(r).filter(f => f.field.toLowerCase() === field.toLowerCase()).length >= minCount,
    { timeout: 30_000 })

async function openColumnFilter(page: Page, label: string) {
  await page.getByTestId(`btn-server-column-filter-${label}`).click()
  const pop = page.getByRole('dialog').filter({ hasText: `Lọc ${label}` })
  await expect(pop).toBeVisible()
  return pop
}

async function chooseOperator(page: Page, pop: ReturnType<Page['getByRole']>, name: string) {
  await pop.getByRole('combobox').first().click()
  await page.getByRole('option', { name, exact: true }).click()
}

test.describe('Lọc cột ngày kiểu MISA - lưới Tài sản', () => {
  test('LCN-01 [BH-30]: nút lọc cột "Ngày nhận" có đủ 14 toán tử đúng thứ tự', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const pop = await openColumnFilter(page, 'Ngày nhận')
    await pop.getByRole('combobox').first().click()
    const labels = (await page.getByRole('option').allTextContents()).map(t => t.trim())
    expect(labels).toEqual(OPERATORS)
    await page.keyboard.press('Escape')
  })

  test('LCN-02 [BH-30]: "Hôm nay" không cần nhập, Áp dụng được, chip hiện khoảng, query là >= và <= cùng ngày', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const pop = await openColumnFilter(page, 'Ngày nhận')
    await chooseOperator(page, pop, 'Hôm nay')
    const today = iso(new Date())
    await expect(pop.getByText(`Ngày ${vn(today)}`)).toBeVisible()
    const apply = pop.getByRole('button', { name: 'Áp dụng' })
    await expect(apply).toBeEnabled()
    const reqP = waitFiltered(page, 'ReceivedDate', 2)
    await apply.click()
    const fs = filtersOf(await reqP).filter(f => f.field === 'ReceivedDate')
    expect(fs).toEqual([
      { field: 'ReceivedDate', operator: 'GreaterThanOrEqual', value: today },
      { field: 'ReceivedDate', operator: 'LessThanOrEqual', value: today },
    ])
    await expect(page.getByText(`Hôm nay (${vn(today)})`)).toBeVisible()
    await page.getByTestId('btn-clear-all-server-filters').click()
    await expect(page.getByText(`Hôm nay (${vn(today)})`)).toBeHidden()
  })

  test('LCN-03 [BH-30]: "Tuần này" quy về thứ Hai..Chủ nhật của tuần hiện tại', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const pop = await openColumnFilter(page, 'Ngày nhận')
    await chooseOperator(page, pop, 'Tuần này')
    const now = new Date()
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6)
    const reqP = waitFiltered(page, 'ReceivedDate', 2)
    await pop.getByRole('button', { name: 'Áp dụng' }).click()
    const fs = filtersOf(await reqP).filter(f => f.field === 'ReceivedDate')
    expect(fs.map(f => `${f.operator} ${f.value}`)).toEqual([`GreaterThanOrEqual ${iso(mon)}`, `LessThanOrEqual ${iso(sun)}`])
    await page.getByTestId('btn-clear-all-server-filters').click()
  })

  test('LCN-04 [BH-30]: "Trong khoảng" bắt buộc đủ 2 ngày, rồi lọc >= từ và <= đến, chip hiện khoảng', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    const pop = await openColumnFilter(page, 'Ngày nhận')
    await chooseOperator(page, pop, 'Trong khoảng')
    const apply = pop.getByRole('button', { name: 'Áp dụng' })
    await expect(apply).toBeDisabled()
    const from = pop.getByTestId('dt_loc_cot_ngay_tu')
    const to = pop.getByTestId('dt_loc_cot_ngay_den')
    await from.fill('01-01-2026')
    await from.blur()
    await expect(apply).toBeDisabled() // mới có 1 đầu
    await to.fill('31-12-2026')
    await to.blur()
    await expect(apply).toBeEnabled()
    const reqP = waitFiltered(page, 'ReceivedDate', 2)
    await apply.click()
    const fs = filtersOf(await reqP).filter(f => f.field === 'ReceivedDate')
    expect(fs.map(f => `${f.operator} ${f.value}`)).toEqual(['GreaterThanOrEqual 2026-01-01', 'LessThanOrEqual 2026-12-31'])
    await expect(page.getByText('Trong khoảng 01/01/2026 - 31/12/2026')).toBeVisible()
    await page.getByTestId('btn-clear-all-server-filters').click()
  })

  test('LCN-05 [BH-30]: "Trống" và "Không trống" gửi IsNull / IsNotNull không kèm giá trị; chip chỉ hiện tên toán tử', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    let pop = await openColumnFilter(page, 'Ngày nhận')
    await chooseOperator(page, pop, 'Trống')
    let reqP = waitFiltered(page, 'ReceivedDate', 1)
    await pop.getByRole('button', { name: 'Áp dụng' }).click()
    expect(filtersOf(await reqP).filter(f => f.field === 'ReceivedDate')).toEqual([{ field: 'ReceivedDate', operator: 'IsNull', value: '' }])
    await expect(page.getByText('Ngày nhận:')).toBeVisible()

    pop = await openColumnFilter(page, 'Ngày nhận')
    await chooseOperator(page, pop, 'Không trống')
    reqP = waitFiltered(page, 'ReceivedDate', 1)
    await pop.getByRole('button', { name: 'Áp dụng' }).click()
    expect(filtersOf(await reqP).filter(f => f.field === 'ReceivedDate')).toEqual([{ field: 'ReceivedDate', operator: 'IsNotNull', value: '' }])
    await page.getByTestId('btn-clear-all-server-filters').click()
  })

  test('LCN-06 [BH-30]: "Trước" / "Sau" và "Bằng" cần chọn 1 ngày; query dùng LessThan / GreaterThan / Equal', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    for (const [label, op] of [['Trước', 'LessThan'], ['Sau', 'GreaterThan'], ['Bằng', 'Equal']] as const) {
      const pop = await openColumnFilter(page, 'Ngày nhận')
      await chooseOperator(page, pop, label)
      const apply = pop.getByRole('button', { name: 'Áp dụng' })
      await expect(apply).toBeDisabled()
      const d = pop.getByTestId('dt_loc_cot_ngay')
      await d.fill('15-10-2026')
      await d.blur()
      await expect(apply).toBeEnabled()
      const reqP = waitFiltered(page, 'ReceivedDate', 1)
      await apply.click()
      expect(filtersOf(await reqP).filter(f => f.field === 'ReceivedDate')).toEqual([{ field: 'ReceivedDate', operator: op, value: '2026-10-15' }])
      await page.getByTestId('btn-clear-all-server-filters').click()
    }
  })

  test('LCN-07 [BH-30]: panel "Bộ lọc" cho cột "Hạn bảo hành": chọn "Tháng này" áp dụng được không cần giá trị', async ({ page }) => {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('btn_bo_loc').click()
    await page.getByTestId('chk_loc_warrantyExpireDate').check()
    await page.getByTestId('sel_toan_tu_warrantyExpireDate').click()
    expect((await page.getByRole('option').allTextContents()).map(t => t.trim())).toEqual(OPERATORS)
    await page.getByRole('option', { name: 'Tháng này', exact: true }).click()
    const now = new Date()
    const first = new Date(now.getFullYear(), now.getMonth(), 1)
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    const reqP = waitFiltered(page, 'WarrantyExpireDate', 2)
    await page.getByTestId('btn_ap_dung_bo_loc').click()
    const fs = filtersOf(await reqP).filter(f => f.field.toLowerCase() === 'warrantyexpiredate')
    expect(fs.map(f => `${f.operator} ${f.value}`)).toEqual([`GreaterThanOrEqual ${iso(first)}`, `LessThanOrEqual ${iso(last)}`])
    // Không bấm "Bỏ lọc" trên thanh chip: bộ lọc đặt từ panel dùng khóa cột camelCase (`warrantyExpireDate`) nên thanh chip (khóa
    // `WarrantyExpireDate`) không hiện chip - có sẵn từ trước; mỗi test dùng ngữ cảnh trình duyệt mới nên không còn dư bộ lọc
  })
})
