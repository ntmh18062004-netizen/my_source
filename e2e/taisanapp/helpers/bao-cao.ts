import { expect, type Locator, type Page, type TestInfo } from '@playwright/test'

/**
 * Helper E2E nhóm Báo cáo tài sản (14 báo cáo trong phạm vi + bc-14 để kiểm tìm kiếm phía BE + trang danh sách báo cáo).
 * Route THẬT (đã mở trên UI, khác tài liệu skill pham-vi-trien-khai): danh sách /#/tai-san/dashboard/bao-cao,
 * chi tiết /#/tai-san/dashboard/bao-cao/:id (route có đoạn "tai-san/tai-san" bị đẩy về trang đăng nhập).
 * Mọi báo cáo dùng chung 1 trang chi tiết; mỗi báo cáo khác nhau ở mẫu MAU_* (BaoCaoChiTiet.constants.ts).
 *
 * Bẫy đã gặp:
 * - Bộ lọc lần xem gần nhất lưu phía SERVER theo tài khoản (report-filters/:id): mở drawer lần sau điền sẵn tham số cũ -> luôn bấm
 *   "Xóa điều kiện" (resetThamSo) trước khi đặt tham số; "Xóa điều kiện" chọn lại đơn vị gốc chỉ khi hệ thống có ĐÚNG 1 đơn vị gốc.
 * - Báo cáo chạy chậm (BE qua VPN, 4-25 s): luôn chờ chữ "Đang tải dữ liệu..." biến mất (timeout 120 s), không waitForTimeout.
 * - Hàng tổng (tfoot) lấy từ BE (báo cáo phân trang server) hoặc tự cộng toàn bộ dòng (báo cáo tải hết): đối chiếu phải cộng MỌI trang.
 * - Thiết lập bảng (TableSettingsPanel) gần như không có data-qa: chọn theo role/text.
 */
export const BC_LIST_ROUTE = '/#/tai-san/dashboard/bao-cao'
export const bcRoute = (id: string): string => `${BC_LIST_ROUTE}/${id}`

export type KieuKy = 'kyNgay' | 'ngay' | 'kyThongKe' | 'none'

export interface ThamSoHienThi {
  label: string
  batBuoc?: boolean
}

export interface ReportDef {
  id: string
  /** Tiền tố mã case (BC04...) */
  code: string
  /** Tên sheet xlsx (<=31 ký tự) */
  sheet: string
  label: string
  /** Nhãn cột "Loại báo cáo" ở trang danh sách */
  group: string
  /** Nhãn tham số hiển thị trong drawer (theo thứ tự) */
  params: ThamSoHienThi[]
  /** Cột lá theo thứ tự trong MAU (nhãn trên tiêu đề) - báo cáo cột động (bc-16) để trống */
  cols: string[]
  /** Nhãn các cột có hàng tổng (tongCong) */
  totalCols: string[]
  /** Kiểu tham số thời gian để test bỏ trống/rỗng */
  ky: KieuKy
  /** BE phân trang thật (hàng tổng từ BE) */
  serverPaging: boolean
  /** Ô tìm kiếm gửi từ khóa lên BE (timKiemPhiaServer) */
  serverSearch: boolean
  /** Báo cáo gom nhóm (có dòng nhóm row_nhom_*) */
  grouped: boolean
  /** Có hàng tổng neo đáy (coDongTong hoặc cột tongCong) */
  hasFooter: boolean
  /** Placeholder ô tìm kiếm; null = ẩn ô tìm kiếm */
  searchPlaceholder: string | null
  /** Chọn đơn vị cụ thể khi mặc định "Tất cả đơn vị" bị BE từ chối (vượt 500 cột) */
  needUnit?: boolean
}

const KY_NGAY: ThamSoHienThi[] = [{ label: 'Kỳ báo cáo', batBuoc: true }, { label: 'Từ ngày', batBuoc: true }, { label: 'Đến ngày', batBuoc: true }]

export const REPORTS: ReportDef[] = [
  {
    id: 'bc-04', code: 'BC04', sheet: '04 chi tiết chi phí sửa chữa', label: 'Báo cáo chi tiết chi phí sửa chữa', group: 'Sửa chữa - Bảo dưỡng tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý tài sản' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }, { label: 'Tình trạng sửa chữa', batBuoc: true }],
    cols: ['Ngày hoàn thành', 'Mã tài sản', 'Tên tài sản', 'Đơn vị tính', 'Loại tài sản', 'Vị trí tài sản', 'Số lượng', 'Chi phí thực tế', 'Thời gian phản hồi sửa chữa', 'Thời gian sửa chữa', 'Đơn vị sửa chữa', 'Địa điểm sửa chữa', 'Địa chỉ sửa chữa', 'Người thực hiện', 'Bên thuê/Bên mượn', 'Nội dung sửa chữa', 'Lý do sửa chữa', 'Tình trạng sửa chữa'],
    totalCols: ['Số lượng', 'Chi phí thực tế'], ky: 'kyNgay', serverPaging: false, serverSearch: false, grouped: true, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-25', code: 'BC25', sheet: '25 Tổng hợp chi phí bảo dưỡng', label: 'Tổng hợp chi phí bảo dưỡng', group: 'Sửa chữa - Bảo dưỡng tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý tài sản' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }, { label: 'Địa điểm bảo dưỡng' }],
    cols: ['Số biên bản', 'Ngày bảo dưỡng', 'Ngày dự kiến hoàn thành', 'Ngày hoàn thành bảo dưỡng', 'Ngày đưa vào kho', 'Mã tài sản', 'Tên tài sản', 'Nhóm tài sản', 'Loại tài sản', 'Đơn vị tính', 'Chi phí dự kiến', 'Chi phí thực tế', 'Đơn vị bảo dưỡng', 'Địa điểm bảo dưỡng', 'Địa chỉ', 'Nội dung bảo dưỡng', 'Lý do bảo dưỡng', 'Công suất tại thời điểm bảo dưỡng', 'Công suất lũy kế', 'Người thực hiện', 'Đơn vị quản lý'],
    totalCols: ['Chi phí dự kiến', 'Chi phí thực tế'], ky: 'kyNgay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-26', code: 'BC26', sheet: '26 Tổng hợp chi phí sửa chữa', label: 'Tổng hợp chi phí sửa chữa', group: 'Sửa chữa - Bảo dưỡng tài sản',
    params: [{ label: 'Thống kê theo' }, { label: 'Từ tháng' }, { label: 'Đến tháng' }, { label: 'Năm' }, { label: 'Đơn vị quản lý' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }],
    cols: ['Thời gian', 'Số lần sửa chữa tài sản', 'Chi phí sửa chữa'],
    totalCols: [], ky: 'kyThongKe', serverPaging: false, serverSearch: false, grouped: true, hasFooter: true, searchPlaceholder: 'Nhập từ khóa để tìm trên mọi cột',
  },
  {
    id: 'bc-09', code: 'BC09', sheet: '09 tài sản cho mượn', label: 'Báo cáo tài sản cho mượn', group: 'Báo cáo cho thuê/mượn tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý' }, { label: 'Loại tài sản' }],
    cols: ['Số biên bản', 'Mã tài sản', 'Tên tài sản', 'Loại tài sản', 'Ngày cho mượn', 'Thời hạn mượn', 'Ngày kết thúc', 'Bên mượn', 'Số lượng', 'Đã thu hồi', 'Ghi chú'],
    totalCols: ['Số lượng', 'Đã thu hồi'], ky: 'kyNgay', serverPaging: true, serverSearch: true, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa để tìm trên mọi cột',
  },
  {
    id: 'bc-10', code: 'BC10', sheet: '10 tài sản cho thuê', label: 'Báo cáo tài sản cho thuê', group: 'Báo cáo cho thuê/mượn tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý' }, { label: 'Loại tài sản' }],
    cols: ['Hợp đồng thuê', 'Số biên bản', 'Mã tài sản', 'Tên tài sản', 'Ngày cho thuê', 'Thời hạn thuê', 'Ngày kết thúc', 'Doanh thu', 'Bên thuê', 'Vị trí thuê', 'Ghi chú'],
    totalCols: ['Doanh thu'], ky: 'kyNgay', serverPaging: true, serverSearch: true, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa để tìm trên mọi cột',
  },
  {
    // Gom nhóm theo loại tài sản (FE gom trên các dòng của trang); BE phân trang thật và tìm kiếm theo `keyword`; hàng tổng là tổng của TRANG đang xem
    // (không phải cả báo cáo) nên bc-14 không đưa vào các case đối chiếu hàng tổng mọi trang (bao-cao-doi-chieu.spec.ts)
    id: 'bc-14', code: 'BC14', sheet: '14 tình hình tăng giảm tài sản', label: 'Báo cáo tình hình tăng, giảm tài sản', group: 'Biến động tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý tài sản' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }],
    cols: ['Mã', 'Tên', 'Loại tài sản', 'Tồn đầu kỳ', 'Mua/ thêm mới', 'Điều chuyển đến', 'Điều chuyển đi', 'Đã mất', 'Đã hủy', 'Đã thanh lý', 'Tồn cuối kỳ', 'Người quản lý'],
    totalCols: ['Tồn đầu kỳ', 'Mua/ thêm mới', 'Điều chuyển đến', 'Điều chuyển đi', 'Đã mất', 'Đã hủy', 'Đã thanh lý', 'Tồn cuối kỳ'],
    ky: 'kyNgay', serverPaging: true, serverSearch: true, grouped: true, hasFooter: true, searchPlaceholder: 'Nhập từ khóa để tìm trên mọi cột',
  },
  {
    id: 'bc-19', code: 'BC19', sheet: '19 TK tài sản biến động tro', label: 'Thống kê tài sản biến động trong kỳ', group: 'Biến động tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý' }, { label: 'Phòng ban sử dụng' }, { label: 'Biến động', batBuoc: true }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }],
    cols: ['Mã tài sản', 'Tên tài sản', 'Loại tài sản', 'Số Serial', 'Số lượng', 'Đơn vị tính', 'Đơn giá', 'Thành tiền', 'Phòng ban sử dụng'],
    totalCols: ['Số lượng', 'Thành tiền'], ky: 'kyNgay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-24', code: 'BC24', sheet: '24 Tổng hợp biến động tài sản', label: 'Tổng hợp biến động tài sản', group: 'Biến động tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý' }, { label: 'Nhóm tài sản' }],
    cols: ['Mã loại', 'Tên loại', 'SL đầu kỳ', 'Thêm mới', 'Điều chuyển đến', 'Điều chuyển đi', 'Đã mất', 'Đã hủy', 'Đã thanh lý', 'SL cuối kỳ', 'Đưa vào sử dụng', 'Thay đổi NSD', 'Sửa chữa', 'Bảo dưỡng'],
    totalCols: ['SL đầu kỳ', 'Thêm mới', 'Điều chuyển đến', 'Điều chuyển đi', 'Đã mất', 'Đã hủy', 'Đã thanh lý', 'SL cuối kỳ', 'Đưa vào sử dụng', 'Thay đổi NSD', 'Sửa chữa', 'Bảo dưỡng'],
    ky: 'kyNgay', serverPaging: false, serverSearch: false, grouped: true, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-16', code: 'BC16', sheet: '16 tổng hợp tài sản', label: 'Báo cáo tổng hợp tài sản', group: 'Tình trạng tài sản',
    params: [{ label: 'Đơn vị quản lý', batBuoc: true }, { label: 'Phòng ban sử dụng' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }, { label: 'Vị trí' }, { label: 'Tình trạng' }, { label: 'Đến ngày', batBuoc: true }, { label: 'Thống kê theo', batBuoc: true }, { label: 'Xem chi tiết theo', batBuoc: true }],
    cols: [], totalCols: ['Tổng số lượng', 'Tổng giá trị'], ky: 'ngay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa để tìm trên mọi cột', needUnit: true,
  },
  {
    id: 'bc-17', code: 'BC17', sheet: '17 tổng hợp tình trạng tài ', label: 'Báo cáo tổng hợp tình trạng tài sản', group: 'Tình trạng tài sản',
    params: [{ label: 'Đến ngày' }, { label: 'Đơn vị quản lý tài sản' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }],
    cols: ['Tình trạng tài sản', 'Số lượng tài sản', 'Giá trị tài sản'], totalCols: [], ky: 'ngay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa để tìm trên mọi cột', needUnit: true,
  },
  {
    id: 'bc-20', code: 'BC20', sheet: '20 TK tài sản theo đơn vị q', label: 'Thống kê tài sản theo đơn vị quản lý', group: 'Tình trạng tài sản',
    params: [...KY_NGAY, { label: 'Đơn vị quản lý tài sản' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }],
    cols: ['Mã', 'Tên', 'Chưa sử dụng', 'Đang sử dụng', 'Báo hỏng', 'Đã hỏng', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Đang điều chuyển', 'Báo mất', 'Đã mất', 'Đã hủy', 'Đề nghị thanh lý', 'Đã thanh lý', 'Đề nghị thu hồi'],
    totalCols: ['Chưa sử dụng', 'Đang sử dụng', 'Báo hỏng', 'Đã hỏng', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Đang điều chuyển', 'Báo mất', 'Đã mất', 'Đã hủy', 'Đề nghị thanh lý', 'Đã thanh lý', 'Đề nghị thu hồi'],
    ky: 'kyNgay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-21', code: 'BC21', sheet: '21 TK tài sản theo đơn vị s', label: 'Thống kê tài sản theo đơn vị sử dụng', group: 'Tình trạng tài sản',
    params: [{ label: 'Ngày báo cáo', batBuoc: true }, { label: 'Đơn vị sử dụng' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }],
    cols: ['Mã', 'Tên', 'Đang sử dụng', 'Báo hỏng', 'Đã hỏng', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Báo mất', 'Đề nghị thanh lý', 'Đề nghị thu hồi'],
    totalCols: ['Đang sử dụng', 'Báo hỏng', 'Đã hỏng', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Báo mất', 'Đề nghị thanh lý', 'Đề nghị thu hồi'],
    ky: 'ngay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-22', code: 'BC22', sheet: '22 TK tài sản theo phân nhó', label: 'Thống kê tài sản theo phân nhóm', group: 'Tình trạng tài sản',
    params: [{ label: 'Ngày báo cáo' }, { label: 'Đơn vị quản lý' }, { label: 'Nhóm tài sản' }],
    cols: ['Mã', 'Tên', 'Số lượng tài sản', 'Giá trị tài sản'], totalCols: [], ky: 'ngay', serverPaging: false, serverSearch: false, grouped: false, hasFooter: false, searchPlaceholder: 'Nhập từ khóa tìm kiếm', needUnit: true,
  },
  {
    id: 'bc-23', code: 'BC23', sheet: '23 TK tài sản theo vị trí t', label: 'Thống kê tài sản theo vị trí tài sản', group: 'Tình trạng tài sản',
    params: [{ label: 'Ngày báo cáo', batBuoc: true }, { label: 'Đơn vị quản lý' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }, { label: 'Vị trí tài sản' }],
    cols: ['Mã', 'Tên', 'Chưa sử dụng', 'Đang sử dụng', 'Báo hỏng', 'Đã hỏng', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Báo mất', 'Đề nghị thanh lý', 'Đang điều chuyển', 'Đề nghị thu hồi', 'Khác', 'Vị trí'],
    totalCols: ['Chưa sử dụng', 'Đang sử dụng', 'Báo hỏng', 'Đã hỏng', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Báo mất', 'Đề nghị thanh lý', 'Đang điều chuyển', 'Đề nghị thu hồi', 'Khác'],
    ky: 'ngay', serverPaging: false, serverSearch: false, grouped: true, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
  {
    id: 'bc-12', code: 'BC12', sheet: '12 thống kê tài sản', label: 'Báo cáo thống kê tài sản', group: 'Tình trạng tài sản',
    params: [{ label: 'Đơn vị quản lý' }, { label: 'Phòng ban sử dụng' }, { label: 'Nhóm tài sản' }, { label: 'Loại tài sản' }, { label: 'Vị trí tài sản' }, { label: 'Tình trạng' }],
    cols: ['Mã tài sản', 'Tên tài sản', 'Loại tài sản', 'Nhóm tài sản', 'Tình trạng', 'Tổng số lượng', 'Người quản lý', 'Đơn vị quản lý', 'Vị trí tài sản', 'Đối tượng sử dụng', 'Nhân viên SD', 'Phòng ban sử dụng', 'Người đại diện', 'Số hợp đồng', 'Ngày mua', 'Linh kiện đính kèm'],
    totalCols: ['Tổng số lượng'], ky: 'none', serverPaging: false, serverSearch: false, grouped: false, hasFooter: true, searchPlaceholder: 'Nhập từ khóa tìm kiếm',
  },
]

export const reportById = (id: string): ReportDef => {
  const r = REPORTS.find(x => x.id === id)
  if (!r) throw new Error(`Không có báo cáo ${id}`)
  return r
}

/** Số kiểu vi-VN ("1.234.567,5") -> number; ô trống/"-" -> 0 */
export function parseVi(s: string): number {
  const t = (s ?? '').trim()
  if (!t || t === '-') return 0
  const n = Number(t.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/** Mã case + metadata + kết quả thực tế đi vào annotation của Playwright -> script tổng hợp đọc từ báo cáo JSON */
export interface CaseMeta {
  sheet: string
  pre: string
  steps: string
  data?: string
  expected: string
  priority: 'Cao' | 'Trung bình' | 'Thấp'
  tier: 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6'
  basis: 'Có căn cứ' | 'Giả định'
}
export function caseMeta(testInfo: TestInfo, meta: CaseMeta): void {
  testInfo.annotations.push({ type: 'meta', description: JSON.stringify(meta) })
}
/** Ghi nhận kết quả thực tế (nguyên văn số liệu/thông báo quan sát được) */
export function actual(testInfo: TestInfo, text: string): void {
  testInfo.annotations.push({ type: 'actual', description: text })
}
/** Case đánh dấu có lỗi sản phẩm (mã BUG-BC-nn) */
export function bugRef(testInfo: TestInfo, bug: string): void {
  testInfo.annotations.push({ type: 'bug', description: bug })
}

/** Chụp ảnh bằng chứng khi test đỏ (tên <ID>.png trong thư mục output của test) */
export async function evidenceOnFail(page: Page, testInfo: TestInfo): Promise<void> {
  if (testInfo.status === testInfo.expectedStatus) return
  const id = testInfo.title.split(' ')[0]
  await page.screenshot({ path: testInfo.outputPath(`${id}.png`) }).catch(() => undefined)
}

export interface Guard {
  errors: string[]
  http: string[]
  /** Số request tới endpoint báo cáo (reports/*) từ lúc tạo guard - dùng chứng minh "không gọi BE khi bị chặn" */
  reportCalls: number
}

/** Ghi lại lỗi console + response 4xx/5xx (bỏ qua cảnh báo Radix DialogTitle: đã có case riêng) */
export function attachGuard(page: Page): Guard {
  const g: Guard = { errors: [], http: [], reportCalls: 0 }
  page.on('console', m => {
    if (m.type() !== 'error') return
    const t = m.text()
    if (/requires a `DialogTitle`|Failed to load resource|Failed to fetch/.test(t)) return
    g.errors.push(t.slice(0, 300))
  })
  page.on('pageerror', e => g.errors.push(`pageerror: ${e.message}`.slice(0, 300)))
  page.on('response', r => {
    if (r.status() >= 400) g.http.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 140)}`)
  })
  page.on('request', r => {
    if (/\/api\/taisan\/v1\/reports\//.test(r.url())) g.reportCalls++
  })
  return g
}

export const dialog = (page: Page): Locator => page.getByRole('dialog')

/** Chờ báo cáo tải xong (hết "Đang tải dữ liệu..."); BE chậm nên timeout rộng */
export async function waitLoaded(page: Page, timeout = 120_000): Promise<void> {
  await expect(page.getByTestId('bang-bao-cao-chi-tiet')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Đang tải dữ liệu...')).toBeHidden({ timeout })
}

/** Mở trang chi tiết bằng URL và chờ nút "Chọn tham số" dùng được (đã đọc xong bộ lọc đã lưu) */
export async function gotoReport(page: Page, id: string): Promise<void> {
  await page.goto(bcRoute(id))
  await expect(page.getByTestId('tieu-de-bao-cao')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('btn-chon-tham-so')).toBeEnabled({ timeout: 30_000 })
}

export async function openDrawer(page: Page): Promise<Locator> {
  await expect(page.getByTestId('btn-chon-tham-so')).toBeEnabled({ timeout: 30_000 })
  await page.getByTestId('btn-chon-tham-so').click()
  const dlg = dialog(page)
  await expect(dlg.getByTestId('btn_xem_bao_cao')).toBeVisible({ timeout: 15_000 })
  return dlg
}

/** "Xóa điều kiện" trong drawer đang mở: đưa mọi tham số về mặc định của mẫu (bỏ bộ lọc đã lưu của lần xem trước) */
export async function resetThamSo(page: Page, def: ReportDef): Promise<void> {
  const dlg = dialog(page)
  // macDinhDonViGoc: BE tra danh sách phòng ban rồi mới điền (chỉ khi có đúng 1 đơn vị gốc)
  const lookup = def.params.some(p => /^Đơn vị/.test(p.label))
    ? page.waitForResponse(r => /departments\/all/.test(r.url()), { timeout: 6_000 }).catch(() => null)
    : Promise.resolve(null)
  await dlg.getByTestId('btn_xoa_dieu_kien').click()
  await lookup
}

/** Bấm "Xem báo cáo" và chờ drawer đóng + dữ liệu tải xong. Trả về false nếu drawer giữ mở (bị chặn validate) */
export async function xemBaoCao(page: Page): Promise<boolean> {
  // Chữ "Đang tải dữ liệu..." CHỈ hiện khi bảng đang trống: có dữ liệu cũ thì không có dấu hiệu tải -> phải chờ phản hồi BE của lần xem này
  const resp = page.waitForResponse(r => REPORT_API.test(r.url()) && r.request().method() === 'GET', { timeout: 120_000 }).catch(() => null)
  await dialog(page).getByTestId('btn_xem_bao_cao').click()
  const closed = await dialog(page).getByTestId('btn_xem_bao_cao').waitFor({ state: 'hidden', timeout: 15_000 }).then(() => true).catch(() => false)
  if (!closed) return false
  await resp
  await waitLoaded(page)
  await settle(page)
  return true
}

/** Chờ bảng ổn định (phản hồi BE về rồi React mới dựng lại bảng): nội dung chân phân trang + hàng tổng + dòng đầu không đổi giữa 2 lần đọc */
export async function settle(page: Page): Promise<void> {
  let prev: string | null = null
  await expect(async () => {
    const cur = [
      await page.getByTestId('phan-trang-bao-cao').innerText({ timeout: 2_000 }).catch(() => ''),
      await page.getByTestId('dong-tong-bao-cao').innerText({ timeout: 500 }).catch(() => ''),
      await page.locator('[data-qa="bang-bao-cao-chi-tiet"] tbody tr').first().innerText({ timeout: 2_000 }).catch(() => ''),
    ].join('|')
    const same = cur === prev
    prev = cur
    expect(same, 'bảng chưa ổn định').toBe(true)
  }).toPass({ intervals: [300], timeout: 30_000 })
}

const REPORT_API = /\/api\/taisan\/v1\/reports\//

/** Thao tác phân trang: báo cáo BE phân trang thật (server) thì chờ phản hồi BE, còn lại (phân trang phía client) chỉ chờ hết trạng thái tải */
async function chuyenTrang(page: Page, server: boolean, khop: string, action: () => Promise<void>): Promise<void> {
  // khớp đúng tham số của lần chuyển trang (tránh bắt nhầm phản hồi muộn của lần tải trước)
  const resp = server ? page.waitForResponse(r => REPORT_API.test(r.url()) && r.request().method() === 'GET' && r.url().includes(khop), { timeout: 120_000 }) : null
  await action()
  if (resp) await resp
  await waitLoaded(page)
  await settle(page)
  // Bảng vẫn hiện dòng của trang cũ trong 1-2 s sau khi BE trả về: chờ số dòng khớp chỉ số "từ–đến" ở chân phân trang
  await expect(async () => {
    const t = await readTable(page)
    expect(t.rows.filter(r => !r.group).length, 'số dòng hiển thị khớp chân phân trang').toBe(t.total === 0 ? 0 : t.to - t.from + 1)
  }).toPass({ timeout: 20_000 }).catch(() => undefined)
}

/** Chọn dòng đầu của combobox bảng (ô chọn mục trong drawer) hoặc dòng khớp `search` */
export async function chonMuc(page: Page, qa: string, search?: string): Promise<void> {
  await expect(async () => {
    await dialog(page).getByTestId(qa).click()
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: search ? 180_000 : 15_000 })
    // Danh sách có hàng nghìn dòng: gõ từ khóa vào ô để lọc rồi mới chọn (bảng popover là table CUỐI trong body)
    if (search) {
      await page.keyboard.press('Control+A')
      await page.keyboard.type(search)
      await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 60_000 })
    }
    const rows = page.locator('table').last().locator('tbody tr')
    const row = search ? rows.filter({ hasText: search }).first() : rows.first()
    await row.click({ timeout: 6_000 })
  }).toPass({ timeout: search ? 360_000 : 45_000 })
}

export interface BcRow { group: boolean; cells: string[] }
export interface BcTable {
  heads: { key: string; label: string }[]
  rows: BcRow[]
  foot: string[]
  /** Nội dung dòng trạng thái (Không có dữ liệu / lỗi / Đang tải) hoặc null */
  state: string | null
  /** Chân phân trang */
  tongSo: number | null
  from: number
  to: number
  total: number
  limit: number
}

/** Đọc bảng báo cáo đang hiển thị: tiêu đề lá, dòng (đã bung colspan), hàng tổng, chỉ số phân trang */
export async function readTable(page: Page): Promise<BcTable> {
  const t = await page.evaluate(() => {
    const root = document.querySelector('[data-qa="bang-bao-cao-chi-tiet"]')
    if (!root) throw new Error('Không thấy bảng báo cáo')
    const heads = Array.from(root.querySelectorAll('thead [data-qa^="th_"]'))
      .filter(e => !(e.getAttribute('data-qa') ?? '').startsWith('th_nhom_'))
      .map(e => ({ key: (e.getAttribute('data-qa') ?? '').slice(3), label: (e.textContent ?? '').trim() }))
    const expand = (tr: Element): string[] => {
      const out: string[] = []
      tr.querySelectorAll(':scope > td').forEach(td => {
        out.push((td as HTMLElement).innerText.trim())
        const span = Number((td as HTMLTableCellElement).colSpan || 1)
        for (let i = 1; i < span; i++) out.push('')
      })
      return out
    }
    const rows: { group: boolean; cells: string[] }[] = []
    let state: string | null = null
    root.querySelectorAll('tbody > tr').forEach(tr => {
      if (tr.getAttribute('aria-hidden') === 'true') return
      const st = tr.querySelector('[data-qa="state_empty"],[data-qa="state_loi_bao_cao"]')
      if (st) { state = (st as HTMLElement).innerText.trim(); return }
      rows.push({ group: (tr.getAttribute('data-qa') ?? '').startsWith('row_nhom_'), cells: expand(tr) })
    })
    const footTr = root.querySelector('tfoot tr')
    const foot = footTr ? expand(footTr) : []
    const pag = (document.querySelector('[data-qa="phan-trang-bao-cao"]') as HTMLElement | null)?.innerText ?? ''
    return { heads, rows, foot, state, pag }
  })
  const range = /(\d+)[–-](\d+)\s*\/\s*(\d+)/.exec(t.pag)
  const tong = /:\s*(\d+)/.exec(t.pag)
  const limit = await page.getByTestId('phan-trang-bao-cao').getByRole('combobox').innerText({ timeout: 3_000 }).catch(() => '0')
  return {
    heads: t.heads, rows: t.rows, foot: t.foot, state: t.state,
    tongSo: tong ? Number(tong[1]) : null,
    from: range ? Number(range[1]) : 0, to: range ? Number(range[2]) : 0, total: range ? Number(range[3]) : 0,
    limit: Number(limit.trim()) || 0,
  }
}

/** Các dòng chi tiết (không phải dòng nhóm) */
export const dongChiTiet = (t: BcTable): string[][] => t.rows.filter(r => !r.group).map(r => r.cells)

export const pagination = (page: Page): Locator => page.getByTestId('phan-trang-bao-cao')

/** Đổi Số dòng/trang (10/20/50/100) và chờ tải xong */
export async function doiSoDong(page: Page, limit: number, server = false): Promise<void> {
  await chuyenTrang(page, server, `limit=${limit}`, async () => {
    await pagination(page).getByRole('combobox').click()
    await page.getByRole('option', { name: String(limit), exact: true }).click()
  })
}

export async function trangSau(page: Page, server = false): Promise<void> {
  const t = server ? await readTable(page) : null
  const trang = t ? Math.floor(t.from / Math.max(t.limit, 1)) + 2 : 0
  await chuyenTrang(page, server, `page=${trang}&`, async () => { await pagination(page).getByTitle('Trang sau').click() })
}

export async function trangDau(page: Page, server = false): Promise<void> {
  await chuyenTrang(page, server, 'page=1&', async () => { await pagination(page).getByTitle('Trang đầu').click() })
}

/** Ẩn bớt dòng nhóm: mở hết các nhóm đang thu gọn */
export async function moHetNhom(page: Page): Promise<void> {
  const toggles = page.locator('[data-qa^="btn_toggle_nhom_"]')
  const n = await toggles.count()
  for (let i = 0; i < n; i++) if ((await toggles.nth(i).getAttribute('aria-expanded')) === 'false') await toggles.nth(i).click()
}

/** Cộng từng cột (theo nhãn) trên MỌI trang của báo cáo; nhiều trang thì đặt 100 dòng/trang rồi bấm Trang sau */
export async function sumAllPages(page: Page, def: ReportDef, labels: string[]): Promise<{ sums: Record<string, number>; rows: number; pages: number }> {
  let t = await readTable(page)
  if (t.total > 20 && t.limit !== 100) { await doiSoDong(page, 100, def.serverPaging); t = await readTable(page) }
  const sums: Record<string, number> = Object.fromEntries(labels.map(l => [l, 0]))
  let rows = 0
  let pages = 0
  for (let guard = 0; guard < 80; guard++) {
    pages++
    await moHetNhom(page)
    t = await readTable(page)
    const heads = t.heads.map(h => h.label)
    const idx = (l: string): number => def.cols.indexOf(l)
    for (const r of dongChiTiet(t)) {
      rows++
      for (const l of labels) sums[l] += parseVi(r[idx(l)] ?? '')
    }
    void heads
    if (t.to >= t.total) break
    await trangSau(page, def.serverPaging)
  }
  return { sums, rows, pages }
}

/** Hàng tổng theo nhãn cột (theo thứ tự cột của MAU, mọi cột đang hiển thị) */
export function footByLabel(def: ReportDef, t: BcTable): Record<string, number> {
  const out: Record<string, number> = {}
  def.cols.forEach((l, i) => { out[l] = parseVi(t.foot[i] ?? '') })
  return out
}

/** Dòng phụ dưới tiêu đề (kỳ, đơn vị...) */
export async function dongPhu(page: Page): Promise<string> {
  return (await page.getByTestId('dong-phu-bao-cao').innerText({ timeout: 3_000 }).catch(() => '')).replace(/\s*\n\s*/g, ' | ')
}

export const toastText = (page: Page): Locator => page.locator('[data-title]')

/** ISO yyyy-MM-dd -> dd-MM-yyyy */
export const ddmmyyyy = (d: Date): string => `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`

// ───────────────────────────── Dữ liệu nền riêng cho đối chiếu số liệu (tạo + dọn qua UI) ─────────────────────────────
import {
  LOAI_ROUTE, deleteAssetType, fillRequired, gotoDanhSachTaiSan, openAddDialog, pickAssetTypeByKeyword, pickCombo, rowAction, submitCreate,
} from './taisan'

export const NHOM_ROUTE = '/#/tai-san/danh-muc/nhom-tai-san'

/** Mở dialog Thêm của trang danh mục: bấm khi danh sách chưa tải xong có thể không mở dialog -> chờ có dòng rồi thử lại cho tới khi ô nhập hiện */
async function moDialogThem(page: Page, rowQa: string, inputQa: string): Promise<void> {
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId(rowQa).first()).toBeVisible({ timeout: 30_000 })
  await expect(async () => {
    await page.getByTestId('btn_them_moi').click()
    await expect(page.getByTestId(inputQa)).toBeVisible({ timeout: 4_000 })
  }).toPass({ timeout: 30_000 })
}

/** Chọn dòng của combobox bảng sau khi GÕ từ khóa vào ô (danh sách có hàng trăm dòng nên chỉ chọn trong kết quả đã lọc) */
export async function pickComboGoTu(page: Page, qa: string, tuKhoa: string): Promise<void> {
  await expect(async () => {
    await page.getByTestId(qa).click()
    // Combobox Nhóm tài sản tải TOÀN BỘ nhóm (từng trang 100 dòng, môi trường có hàng nghìn nhóm E2E) trước khi hiện kết quả: chờ lâu
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 180_000 })
    await page.keyboard.press('Control+A')
    await page.keyboard.type(tuKhoa)
    await expect(page.getByText('Đang tải...')).toBeHidden({ timeout: 60_000 })
    await page.locator('table').last().locator('tbody tr').filter({ hasText: tuKhoa }).first().click({ timeout: 8_000 })
  }).toPass({ timeout: 360_000 })
}

export async function taoNhom(page: Page, name: string): Promise<void> {
  await page.goto(NHOM_ROUTE)
  await moDialogThem(page, 'row_nhom_tai_san', 'inp_ten_nhom_ts')
  await page.getByTestId('inp_ten_nhom_ts').fill(name)
  await page.getByTestId('inp_ma_nhom_ts').fill(name)
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_nhom_ts')).toBeHidden({ timeout: 20_000 })
}

export async function xoaNhom(page: Page, name: string): Promise<void> {
  await page.goto(NHOM_ROUTE)
  await expect(page.getByTestId('btn_them_moi')).toBeVisible({ timeout: 20_000 })
  const resp = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes(encodeURIComponent(name)), { timeout: 15_000 }).catch(() => null)
  await page.getByTestId('i_tim_kiem').fill(name)
  await resp
  const row = page.getByTestId('row_nhom_tai_san').filter({ hasText: name })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  await row.hover()
  await row.locator('[data-qa^="btn_xoa_"]').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(page.getByTestId('row_nhom_tai_san').filter({ hasText: name })).toHaveCount(0, { timeout: 20_000 })
}

/** Loại tài sản E2E thuộc đúng nhóm `nhom` (cách quản lý theo mã hoặc theo số lượng) */
export async function taoLoaiTrongNhom(page: Page, name: string, method: 'code' | 'quantity', nhom: string): Promise<void> {
  await page.goto(LOAI_ROUTE)
  await moDialogThem(page, 'row_loai_tai_san', 'inp_ten_loai_ts')
  await page.getByTestId('inp_ten_loai_ts').fill(name)
  await page.getByTestId('inp_ma_loai_ts').fill(name)
  await pickComboGoTu(page, 'cmb_nhom_tai_san', nhom)
  await page.getByTestId(method === 'code' ? 'radio_quan_ly_theo_ma' : 'radio_quan_ly_theo_so_luong').click()
  await page.getByTestId('btn_luu').click()
  await expect(page.getByTestId('inp_ten_loai_ts')).toBeHidden({ timeout: 20_000 })
}

export interface SeedAsset { name: string; loai: string; gia: string; qty?: number; capPhat?: boolean }

/** Tạo 1 tài sản E2E: giá trị (theo mã) hoặc thành tiền (theo số lượng); capPhat = cấp phát cho nhân viên → Đang sử dụng */
export async function taoTaiSanSeed(page: Page, a: SeedAsset): Promise<void> {
  await gotoDanhSachTaiSan(page)
  await openAddDialog(page)
  await pickAssetTypeByKeyword(page, a.loai)
  await fillRequired(page, a.name, { skip: ['type'] })
  if (a.qty) {
    await page.getByTestId('inp_quantity').fill(String(a.qty))
    await page.getByTestId('inp_quantityTotalValue').fill(a.gia)
  } else {
    await page.getByTestId('inp_originalPrice').fill(a.gia)
  }
  if (a.capPhat) {
    await page.getByTestId('chk_daCapPhatNgay').check()
    await expect(page.getByTestId('inp_allocationRecordNumber')).toHaveValue(/\S/, { timeout: 15_000 })
    await page.getByTestId('r_usageScope_nhanVien').check()
    await pickCombo(page, 'cmb_usingEmployeeId')
  }
  await submitCreate(page)
}

/** Xóa tài sản nền (qua UI): tài sản đã cấp phát có thêm hộp thoại "Xác nhận xóa lần cuối" sau nút xác nhận đầu tiên */
export async function xoaTaiSanSeed(page: Page, name: string): Promise<void> {
  for (let guard = 0; guard < 4; guard++) {
    await gotoDanhSachTaiSan(page)
    await page.getByTestId('i_tim_kiem').fill(name)
    const rows = page.getByTestId('row_tai_san').filter({ hasText: name })
    await expect.poll(async () => rows.count(), { timeout: 12_000 }).toBeGreaterThan(0).catch(() => undefined)
    if ((await rows.count()) === 0) return
    await rowAction(page, rows.first(), 'act_row_xoa')
    await page.getByTestId('btn_xoa_tai_san_xac_nhan').click()
    // Tài sản đã cấp phát: hộp thoại thứ 2 "Xác nhận xóa lần cuối" (nút "Xác nhận xóa")
    const lanCuoi = page.getByRole('button', { name: 'Xác nhận xóa', exact: true })
    if (await lanCuoi.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false)) await lanCuoi.click()
    await expect(rows).toHaveCount(0, { timeout: 60_000 })
  }
}

/** Dọn dữ liệu nền theo thứ tự ngược phụ thuộc: tài sản → loại → nhóm (lỗi từng bước không chặn bước sau) */
export async function donSeed(page: Page, s: { assets: string[]; loai: string[]; nhom: string[] }): Promise<string[]> {
  const loi: string[] = []
  for (const n of s.assets) await xoaTaiSanSeed(page, n).catch(e => loi.push(`tài sản ${n}: ${String(e).slice(0, 80)}`))
  for (const l of s.loai) await deleteAssetType(page, l).catch(e => loi.push(`loại ${l}: ${String(e).slice(0, 80)}`))
  for (const n of s.nhom) await xoaNhom(page, n).catch(e => loi.push(`nhóm ${n}: ${String(e).slice(0, 80)}`))
  return loi
}
