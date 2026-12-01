import { expect, type Locator, type Page } from '@playwright/test'
import { deflateSync } from 'node:zlib'
import { gotoDanhSachTaiSan, rowAction, searchAsset } from './taisan'

/**
 * Helper riêng cho spec "Thêm ảnh / Thêm ảnh hàng loạt" (them-anh-luu.spec.ts) và "In tem bổ sung" (in-tem-bo-sung.spec.ts).
 * - `pngFile`: sinh file PNG hợp lệ ngay trong spec (không cần file tĩnh), mỗi file một màu để CDN/BE coi là ảnh khác nhau.
 * - `attachDiag`: gắn listener CHẨN ĐOÁN (console error, pageerror, response 4xx/5xx, request lỗi, số lần gọi upload). Chỉ để ghi
 *   nhận/đếm; mọi assert nghiệp vụ vẫn đi qua giao diện.
 */

// ─── Sinh PNG ───
const CRC_TABLE = (() => {
  const t: number[] = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

/** PNG RGB 8 bit, kích thước w x h, một màu phẳng */
export function makePng(w: number, h: number, rgb: [number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())])
  const raw = Buffer.concat(Array.from({ length: h }, () => row))
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

export interface UploadFile { name: string; mimeType: string; buffer: Buffer }

/** File PNG thứ `n` (màu khác nhau theo n) để dùng với `setInputFiles` */
export function pngFile(tag: string, n: number): UploadFile {
  const rgb: [number, number, number] = [(40 + n * 37) % 256, (200 - n * 29 + 256) % 256, (90 + n * 53) % 256]
  return { name: `e2e-${tag}-${n}.png`, mimeType: 'image/png', buffer: makePng(16 + n, 16, rgb) }
}

export const pngFiles = (tag: string, count: number, from = 0): UploadFile[] =>
  Array.from({ length: count }, (_, i) => pngFile(tag, from + i))

// ─── Chẩn đoán tầng 6 ───
export interface DiagEntry { kind: 'console' | 'pageerror' | 'http' | 'requestfailed'; text: string }

export interface Diag {
  /** Mọi bất thường đã ghi (console error, pageerror, response >= 400, request lỗi) */
  problems: DiagEntry[]
  /** Các lần gọi upload ảnh (media/upload): status + body rút gọn (chỉ để chẩn đoán) */
  uploads: Array<{ status: number; url: string; body: string }>
  /** Số request media/upload ĐÃ GỬI (kể cả chưa có response) */
  uploadRequests: () => number
  /** Số request tới asset-label-settings (thiết lập in tem của Tài sản) */
  labelSettingsRequests: () => number
  /** console.error của Radix về a11y (DialogContent thiếu DialogTitle) - tách riêng khỏi `problems` vì là lỗi đã biết (BUG-AT-04) */
  a11y: DiagEntry[]
  /** Số bản ghi 'Failed to fetch' của ApiLogger do request bị hủy lúc F5/điều hướng khi đang tải - KHÔNG tính là bất thường (xem attachDiag) */
  abortedFetch: number
}

/** Gắn listener chẩn đoán vào `page`; `sink` (nếu có) gom thêm mọi bất thường để rà tổng hợp cuối spec */
export function attachDiag(page: Page, sink?: DiagEntry[]): Diag {
  const diag: Diag = {
    problems: [],
    uploads: [],
    a11y: [],
    abortedFetch: 0,
    uploadRequests: () => uploadCount,
    labelSettingsRequests: () => labelCount,
  }
  let uploadCount = 0
  let labelCount = 0
  let lastHeader: DiagEntry | null = null
  const push = (e: DiagEntry): void => {
    diag.problems.push(e)
    sink?.push(e)
  }
  const drop = (e: DiagEntry): void => {
    for (const arr of [diag.problems, sink ?? []]) {
      const i = arr.indexOf(e)
      if (i >= 0) arr.splice(i, 1)
    }
  }
  page.on('console', m => {
    if (m.type() !== 'error') return
    const text = `${m.text()} @ ${m.location().url}`.slice(0, 300)
    if (m.text().includes('requires a `DialogTitle`')) { diag.a11y.push({ kind: 'console', text }); return }
    // ApiLogger ghi 3 dòng console.error cho mỗi fetch bị HỦY khi F5/điều hướng lúc đang tải ('Failed to fetch'): gỡ cả nhóm, không tính bất thường
    if (/^\s*🔴 Details: Failed to fetch/.test(m.text())) {
      if (lastHeader) { drop(lastHeader); diag.abortedFetch++ }
      lastHeader = null
      return
    }
    if (/^\s*📚 Stack: TypeError: Failed to fetch/.test(m.text())) return
    const entry: DiagEntry = { kind: 'console', text }
    lastHeader = m.text().startsWith('❌ [ERROR]') ? entry : null
    push(entry)
  })
  page.on('pageerror', e => push({ kind: 'pageerror', text: String(e.message).slice(0, 300) }))
  page.on('requestfailed', r => {
    // request bị hủy do điều hướng/F5 không phải lỗi sản phẩm
    const err = r.failure()?.errorText ?? ''
    if (/ERR_ABORTED|NS_BINDING_ABORTED/.test(err)) return
    push({ kind: 'requestfailed', text: `${r.method()} ${r.url()} ${err}`.slice(0, 300) })
  })
  page.on('request', r => {
    const u = r.url()
    if (r.method() === 'POST' && u.includes('/media/upload')) uploadCount++
    if (u.includes('asset-label-settings')) labelCount++
  })
  page.on('response', async r => {
    const u = r.url()
    if (u.includes('/src/') || u.includes('/@vite') || u.includes('/node_modules/')) return
    if (r.request().method() === 'POST' && u.includes('/media/upload')) {
      let body = ''
      try { body = (await r.text()).slice(0, 300) } catch { /* trang đã đóng */ }
      diag.uploads.push({ status: r.status(), url: u, body })
    }
    if (r.status() >= 400) push({ kind: 'http', text: `${r.status()} ${r.request().method()} ${u}`.slice(0, 300) })
  })
  return diag
}

// ─── Trang "đóng băng" sau khi đóng dialog mở từ menu "..." ───
/**
 * Dialog mở từ menu "..." (Radix DropdownMenu modal) có thể để lại `body { pointer-events: none }` sau khi đóng → mọi click vào
 * trang không ăn cho tới khi tải lại (BUG-AT-01 của đợt 29/10). `isFrozen` chỉ ĐỌC trạng thái; `openList` mô phỏng đúng cách
 * người dùng thoát (F5) để các case sau không bị chặn bởi lỗi đã ghi nhận ở case riêng.
 */
export async function isFrozen(page: Page): Promise<boolean> {
  return page.evaluate(() => getComputedStyle(document.body).pointerEvents === 'none')
}

/** Mở Danh sách tài sản; nếu trang đang bị đóng băng pointer-events thì F5 trước (như người dùng) */
export async function openList(page: Page): Promise<void> {
  if (page.url().includes('danh-sach-tai-san') && (await isFrozen(page))) await page.reload()
  await gotoDanhSachTaiSan(page)
}

// ─── Thao tác danh sách tài sản ───
/**
 * Xóa MỌI tài sản có tên chứa `name` (dữ liệu E2E của chính lần chạy). Khác `deleteAllByName` ở chỗ: tải lại trang trước mỗi lần xóa nếu trang
 * đang đóng băng pointer-events (xem `isFrozen`), chờ hộp xác nhận đóng hẳn rồi mới sang dòng kế (xóa ~4-20 s/tài sản tùy tải BE).
 */
export async function deleteAssetsByName(page: Page, name: string): Promise<void> {
  for (let guard = 0; guard < 10; guard++) {
    await openList(page)
    // chờ phản hồi của lần tìm theo tên (lưới cũ chưa lọc có dòng khác, lưới đang tải thì rỗng → không dựa vào số dòng ngay sau khi gõ)
    const searched = page.waitForResponse(r => r.request().method() === 'GET' && /\/api\/taisan\/v1\/assets\?/.test(r.url()) && decodeURIComponent(r.url()).includes(name), { timeout: 30_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(name)
    await searched
    const rows = page.getByTestId('row_tai_san').filter({ hasText: name })
    await expect(rows.first().or(page.getByText('Chưa có tài sản nào'))).toBeVisible({ timeout: 20_000 })
    const n = await rows.count()
    if (n === 0) return
    await rowAction(page, rows.first(), 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click({ timeout: 60_000 })
    await expect(page.getByTestId('btn_xoa_tai_san_xac_nhan')).toHaveCount(0, { timeout: 120_000 })
    await expect(rows).toHaveCount(n - 1, { timeout: 60_000 })
  }
}

/** Tick dòng khớp `name` (tìm theo tên trước) và trả về dòng */
export async function tickAsset(page: Page, name: string): Promise<Locator> {
  const row = await searchAsset(page, name)
  await row.getByTestId('chk_row').check()
  return row
}

/** Tìm theo tiền tố, tick đúng các dòng có tên trong `names` (đợi lưới lọc xong) */
export async function tickAssets(page: Page, prefix: string, names: string[]): Promise<void> {
  await page.getByTestId('i_tim_kiem').fill(prefix)
  for (const n of names) {
    const row = page.getByTestId('row_tai_san').filter({ hasText: n })
    await expect(row).toHaveCount(1, { timeout: 20_000 })
    await row.getByTestId('chk_row').check()
  }
}

/** Menu "..." của thanh hàng loạt → chọn mục (data-qa action) */
export async function bulkMenu(page: Page, action: string): Promise<void> {
  await page.getByTestId('btn_menu_khac').click()
  await page.getByTestId(action).click()
}

/** Mã tài sản (cột "Mã tài sản") của dòng khớp `name` trên lưới đang lọc */
export async function assetCodeOf(page: Page, name: string): Promise<string> {
  const row = page.getByTestId('row_tai_san').filter({ hasText: name })
  await expect(row).toHaveCount(1, { timeout: 20_000 })
  return (await row.getByTestId('lnk_asset_code').innerText()).trim()
}

export interface ViewImages {
  /** Số chấm của carousel (0 nếu không có carousel = giao diện cũ) */
  dots: number
  /** `src` ảnh đang hiển thị lớn (carousel hoặc khung ảnh đại diện); '' nếu chưa có ảnh */
  cover: string
  /** Có carousel không */
  carousel: boolean
}

/** Mở Xem chi tiết (click mã tài sản) rồi đọc phần ảnh ở cột trái */
export async function openViewAndReadImages(page: Page, name: string, expectCarousel?: boolean): Promise<ViewImages> {
  await openList(page)
  const row = await searchAsset(page, name)
  await row.getByTestId('lnk_asset_code').click()
  await expect(page.getByTestId('btn_chinh_sua')).toBeVisible({ timeout: 20_000 })
  const carousel = page.getByTestId('carousel_anh')
  const single = page.locator('img[alt="Ảnh tài sản"]')
  if (expectCarousel === true) await expect(carousel).toBeVisible({ timeout: 20_000 })
  else if (expectCarousel === false) await expect(single.or(page.getByText('Chưa có ảnh'))).toBeVisible({ timeout: 20_000 })
  else await expect(carousel.or(single).or(page.getByText('Chưa có ảnh'))).toBeVisible({ timeout: 20_000 })
  if (await carousel.isVisible()) {
    return {
      carousel: true,
      dots: await page.getByTestId('carousel_anh_dots').locator('button').count(),
      cover: (await page.getByTestId('carousel_anh_img').getAttribute('src')) ?? '',
    }
  }
  const has = await single.count()
  return { carousel: false, dots: 0, cover: has ? ((await single.first().getAttribute('src')) ?? '') : '' }
}

/** Đóng dialog Xem chi tiết */
export async function closeView(page: Page): Promise<void> {
  await page.getByTestId('btn_dong').click()
  await expect(page.getByTestId('btn_chinh_sua')).toBeHidden({ timeout: 15_000 })
}

/** `src` của các ảnh trong lưới của dialog Thêm ảnh (theo thứ tự ô) */
export async function gridSrcs(dlg: Locator): Promise<string[]> {
  return dlg.locator('img').evaluateAll(els => els.map(e => (e as HTMLImageElement).src))
}

// ─── Bắt nội dung gửi tới máy in (react-to-print) ───
export interface PrintCapture { pageCss: string[]; sheets: number; labels: number }

/**
 * Gắn trước khi điều hướng (addInitScript): mỗi khi react-to-print tạo iframe in, ghi lại khối `@page`, số trang (in_tem_sheet) và số tem
 * trong iframe ngay lúc nó nạp xong (iframe bị gỡ sau ~0,5 s, headless không mở hộp thoại in). Chỉ QUAN SÁT, không thay đổi hành vi.
 */
export async function armPrintCapture(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __prints: unknown[] }
    w.__prints = []
    new MutationObserver(muts => {
      for (const m of muts) {
        m.addedNodes.forEach(n => {
          if ((n as Element).tagName !== 'IFRAME') return
          n.addEventListener('load', () => {
            try {
              const html = (n as HTMLIFrameElement).contentDocument?.documentElement.outerHTML ?? ''
              w.__prints.push({
                pageCss: html.match(/@page[^}]*}/g) ?? [],
                sheets: (html.match(/data-qa="in_tem_sheet"/g) ?? []).length,
                labels: (html.match(/data-qa="in_tem_label"/g) ?? []).length,
              })
            } catch { /* iframe đã bị gỡ */ }
          })
        })
      }
    }).observe(document, { childList: true, subtree: true })
  })
}

/** Các lần in đã bắt được từ lúc `armPrintCapture` */
export async function readPrints(page: Page): Promise<PrintCapture[]> {
  return page.evaluate(() => (window as unknown as { __prints?: PrintCapture[] }).__prints ?? [])
}

// ─── Linh kiện (menu Vật tư Linh kiện > Danh sách linh kiện) ───
export const LK_ROUTE = '/#/tai-san/vat-tu-linh-kien/linh-kien/danh-sach'

/** Mở Danh sách linh kiện và chờ lưới tải xong (có dòng hoặc trạng thái rỗng) */
export async function gotoLinhKien(page: Page): Promise<void> {
  if (page.url().includes('linh-kien/danh-sach') && (await isFrozen(page))) await page.reload()
  await page.goto(LK_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('state_loading')).toHaveCount(0, { timeout: 30_000 })
  await expect(page.getByTestId('row_linh_kien').or(page.getByTestId('state_empty')).first()).toBeVisible({ timeout: 30_000 })
}

/** Tạo linh kiện E2E qua form Thêm (bắt buộc: đơn vị quản lý, loại linh kiện, tên; ngày mua mặc định hôm nay) */
export async function createLinhKien(page: Page, name: string, serial?: string): Promise<void> {
  await gotoLinhKien(page)
  await page.getByTestId('btn_them_moi').click()
  await expect(page.getByTestId('txt_tieu_de_them_linh_kien')).toBeVisible({ timeout: 20_000 })
  await pickComboFirst(page, 'cmb_don_vi_quan_ly')
  await pickComboFirst(page, 'cmb_loai_linh_kien')
  await page.getByTestId('inp_ten_linh_kien').fill(name)
  if (serial) await page.getByTestId('inp_so_serial').fill(serial)
  await page.getByTestId('btn_luu_them_linh_kien').click()
  await expect(page.getByTestId('txt_tieu_de_them_linh_kien')).toBeHidden({ timeout: 40_000 })
}

/** Chọn dòng đầu của combobox FK (bảng popover là table CUỐI trong body; thử lại cả chuỗi vì tải bất đồng bộ) */
async function pickComboFirst(page: Page, qa: string): Promise<void> {
  await expect(async () => {
    await page.getByTestId(qa).click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 15_000 })
    await page.locator('table').last().locator('tbody tr').first().click({ timeout: 5_000 })
    await expect(page.getByText('Đang tải...')).toBeHidden()
  }).toPass({ timeout: 40_000 })
}

/** Xóa MỌI linh kiện có tên chứa `name` (chỉ dữ liệu E2E của chính lần chạy) */
export async function deleteLinhKienByName(page: Page, name: string): Promise<void> {
  for (let guard = 0; guard < 4; guard++) {
    await gotoLinhKien(page)
    const searched = page.waitForResponse(r => r.request().method() === 'GET' && /\/api\/taisan\/v1\/components\?/.test(r.url()) && decodeURIComponent(r.url()).includes(name), { timeout: 30_000 }).catch(() => null)
    await page.getByTestId('i_tim_kiem').fill(name)
    await searched
    const rows = page.getByTestId('row_linh_kien').filter({ hasText: name })
    await expect(rows.first().or(page.getByTestId('state_empty'))).toBeVisible({ timeout: 20_000 })
    const n = await rows.count()
    if (n === 0) return
    const row = rows.first()
    await expect(async () => {
      await row.hover()
      await row.locator('[data-qa^="btn_khac_"]').click({ timeout: 4_000 })
      await page.locator('[data-qa^="btn_xoa_"]').first().click({ timeout: 4_000 })
    }).toPass({ timeout: 30_000 })
    // hộp xác nhận của Linh kiện: nút "Có" (ConfirmDialog confirmLabel='Có')
    await page.locator('[role="alertdialog"],[role="dialog"]').getByRole('button', { name: 'Có', exact: true }).click({ timeout: 30_000 })
    await expect(rows).toHaveCount(n - 1, { timeout: 60_000 })
  }
}

/**
 * Thu id tài sản từ phản hồi danh sách mà CHÍNH giao diện vừa tải (không tự gọi API): dùng để mở trang chi tiết
 * `/#/tai-san/tai-san/danh-sach-tai-san/:id`, trang không có lối vào nào từ danh sách (chỉ nhảy sang sau "Nhân bản" tại chính trang này).
 */
export function watchAssetIds(page: Page): Map<string, string> {
  const map = new Map<string, string>()
  page.on('response', async r => {
    if (r.request().method() !== 'GET' || !/\/api\/taisan\/v1\/assets\?/.test(r.url())) return
    try {
      const json = await r.json() as { data?: { items?: Array<{ id?: string; assetName?: string }> } }
      for (const it of json.data?.items ?? []) if (it.id && it.assetName) map.set(it.assetName, it.id)
    } catch { /* không phải JSON / trang đã đóng */ }
  })
  return map
}

/** Bỏ khỏi danh sách bất thường những mục KHÔNG còn là bất thường vì case cố ý gây ra (vd file giả bị BE từ chối bằng 4xx) */
export function dropExpected(sink: DiagEntry[], pattern: RegExp): void {
  for (let i = sink.length - 1; i >= 0; i--) if (pattern.test(sink[i].text)) sink.splice(i, 1)
}
