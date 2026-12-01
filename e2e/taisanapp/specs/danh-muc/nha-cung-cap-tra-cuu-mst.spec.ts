import { expect, test, type Page } from '@playwright/test'
import { NCC_ROUTE } from '../../helpers/taisan'

/**
 * E2E: dialog "Thêm mới nhà cung cấp" - nhập Mã số thuế -> tra cứu VietQR -> tự điền Tên + Địa chỉ
 * (nc-nha-cung-cap-tra-cuu-mst-tu-dien-2026-10-21). VietQR/Xinvoice được mock bằng page.route để kết quả ổn định;
 * test KHÔNG bấm Lưu nên không ghi dữ liệu vào môi trường.
 */
const MST_A = '0107765019'
const MST_B = '0110719559'

const vietqrOk = (mst: string, name: string, address: string) => ({
  code: '00',
  desc: 'Success',
  data: { id: mst, name, internationalName: null, shortName: null, address, status: 'NNT đang hoạt động' },
  metadata: { disclaimer: '', source: 'mock', updatedAt: '', contact: '' },
})

async function openCreateDialog(page: Page): Promise<void> {
  await page.goto(NCC_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('inp_mst_ncc')).toBeVisible()
}

test.describe('NCC - tra cứu MST tự điền Tên + Địa chỉ', () => {
  test('MST hợp lệ -> hiện kết quả và tự điền Tên + Địa chỉ', async ({ page }) => {
    const urls: string[] = []
    await page.route('https://api.vietqr.io/v2/business/*', route => {
      urls.push(route.request().url())
      return route.fulfill({ json: vietqrOk(MST_A, 'CÔNG TY TNHH E2E A', '1 Phố Test, Hà Nội') })
    })
    await openCreateDialog(page)
    await page.getByTestId('inp_mst_ncc').fill(MST_A)

    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue('CÔNG TY TNHH E2E A', { timeout: 10_000 })
    await expect(page.getByTestId('inp_dia_chi_ncc')).toHaveValue('1 Phố Test, Hà Nội')
    await expect(page.getByText('Tên công ty')).toBeVisible()
    expect(urls).toHaveLength(1)
    expect(urls[0]).toContain(`/v2/business/${MST_A}`)
    // Mã nhà cung cấp không bị tự sinh từ MST
    await expect(page.getByTestId('inp_ma_ncc')).toHaveValue('')
  })

  test('MST sai định dạng -> không gọi API, không điền', async ({ page }) => {
    let called = 0
    await page.route('https://api.vietqr.io/**', route => { called++; return route.abort() })
    await page.route('https://api.xinvoice.vn/**', route => { called++; return route.abort() })
    await openCreateDialog(page)
    await page.getByTestId('inp_mst_ncc').fill('123')
    await page.waitForTimeout(1500)
    expect(called).toBe(0)
    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue('')
    await expect(page.getByTestId('inp_dia_chi_ncc')).toHaveValue('')
  })

  test('MST không tồn tại (VietQR + Xinvoice đều không có) -> im lặng, form giữ nguyên', async ({ page }) => {
    await page.route('https://api.vietqr.io/v2/business/*', route =>
      route.fulfill({ status: 200, json: { code: '01', desc: 'Not found' } }))
    await page.route('https://api.xinvoice.vn/**', route => route.fulfill({ status: 200, json: null }))
    await openCreateDialog(page)
    await page.getByTestId('inp_ten_ncc').fill('Tên tự nhập')
    await page.getByTestId('inp_mst_ncc').fill(MST_A)
    await page.waitForTimeout(2000)
    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue('Tên tự nhập')
    await expect(page.getByTestId('inp_dia_chi_ncc')).toHaveValue('')
  })

  test('Đổi MST nhanh khi request cũ còn bay -> chỉ kết quả của MST cuối được điền', async ({ page }) => {
    await page.route('https://api.vietqr.io/v2/business/*', async route => {
      const url = route.request().url()
      if (url.endsWith(MST_A)) {
        await new Promise(r => setTimeout(r, 3000)) // MST cũ trả chậm
        return route.fulfill({ json: vietqrOk(MST_A, 'TÊN CỦA MST A (CŨ)', 'Địa chỉ A') })
      }
      return route.fulfill({ json: vietqrOk(MST_B, 'TÊN CỦA MST B (MỚI)', 'Địa chỉ B') })
    })
    await openCreateDialog(page)
    const mst = page.getByTestId('inp_mst_ncc')
    await mst.fill(MST_A)
    await page.waitForTimeout(1000) // quá debounce 700ms -> request A đã bay
    await mst.fill(MST_B)
    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue('TÊN CỦA MST B (MỚI)', { timeout: 10_000 })
    await page.waitForTimeout(3500) // chờ response A (cũ) về
    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue('TÊN CỦA MST B (MỚI)')
    await expect(page.getByTestId('inp_dia_chi_ncc')).toHaveValue('Địa chỉ B')
  })

  test('Xóa MST trong lúc đang tra cứu -> không điền và không treo spinner', async ({ page }) => {
    await page.route('https://api.vietqr.io/v2/business/*', async route => {
      await new Promise(r => setTimeout(r, 2000))
      return route.fulfill({ json: vietqrOk(MST_A, 'KHÔNG ĐƯỢC ĐIỀN', 'X') })
    })
    await openCreateDialog(page)
    const mst = page.getByTestId('inp_mst_ncc')
    await mst.fill(MST_A)
    await page.waitForTimeout(1000)
    await mst.fill('12')
    await page.waitForTimeout(3000)
    await expect(page.getByTestId('inp_ten_ncc')).toHaveValue('')
    await expect(page.locator('.animate-spin')).toHaveCount(0)
  })
})
