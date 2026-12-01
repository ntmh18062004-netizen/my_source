import * as XLSX from 'xlsx'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Sinh file .xlsx test cho "Nhập từ Excel" (mẫu mau-nhap-khau-tai-san.xlsx: sheet "NK tài sản", dòng 1 = nhóm cột, dòng 2 = tiêu đề, dữ liệu từ dòng 3).
 * File ghi vào thư mục tạm của hệ điều hành (không vào repo).
 */
export const XLS_SHEET = 'NK tài sản'
export const XLS_HEADERS = [
  'Mã đơn vị quản lý (*)', 'Mã người quản lý (*)', 'Mã loại tài sản (*)', 'Mã tài sản (*)', 'Tên tài sản (*)', 'Ngày mua (*)', 'Số lượng (*)',
  'Đơn vị tính', 'Đơn giá', 'Mã loại tiền tệ', 'Tỷ giá', 'Thành tiền', 'Mã vị trí tài sản (*)',
] as const

/** Mã danh mục E2E có sẵn (BaseIndex/TaiSan) dùng làm tham chiếu hợp lệ cho dòng dữ liệu */
export const REF = {
  department: 'E2E-MV7IYODX-154MXGO-PB-01',
  person: 'TS-NV0001',
  assetType: 'E2E-MV7UKZX8-01H6JTG-LOAI-01',
  location: 'E2E-MV7UKZX8-01H6JTG-VT-01',
}

/** Cột cấp phát của mẫu (nằm sau nhóm "Thông tin cấp phát") */
const ALLOC_HEADERS = ['Mã nhân viên', 'Mã phòng ban', 'Mã người đại diện', 'Số lượng cấp phát', 'Ngày cấp phát', 'Mã vị trí tài sản cấp phát', 'Lý do cấp phát', 'Số biên bản'] as const

export interface XlsRow {
  /** Cấp phát kèm (cột Mã nhân viên, Ngày cấp phát, Số biên bản) */
  allocEmployee?: string
  allocDate?: string
  allocRecordNumber?: string
  department?: string
  person?: string
  assetType?: string
  code?: string
  name?: string
  purchaseDate?: string
  quantity?: number | string
  location?: string
}

export function makeXlsx(fileName: string, rows: XlsRow[], opts: { extraRows?: number } = {}): string {
  const aoa: unknown[][] = [
    ['Thông tin quản lý', null, 'Thông tin chung'],
    [...XLS_HEADERS, ...Array(14 + 0).fill(null).slice(0, 0), ...ALLOC_HEADERS],
  ]
  for (const r of rows) {
    aoa.push([
      r.department ?? REF.department, r.person ?? REF.person, r.assetType ?? REF.assetType, r.code ?? '', r.name ?? '',
      r.purchaseDate ?? '15/10/2026', r.quantity ?? 1, '', '', '', '', '', r.location ?? REF.location,
      r.allocEmployee ?? '', '', '', '', r.allocDate ?? '', '', '', r.allocRecordNumber ?? '',
    ])
  }
  for (let i = 0; i < (opts.extraRows ?? 0); i++) aoa.push([REF.department, REF.person, REF.assetType, `E2E-FILL-${i}`, `E2E-FILL-${i}`, '15/10/2026', 1, '', '', '', '', '', REF.location])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), XLS_SHEET)
  const path = join(mkdtempSync(join(tmpdir(), 'e2e-xls-')), fileName)
  XLSX.writeFile(wb, path)
  return path
}
