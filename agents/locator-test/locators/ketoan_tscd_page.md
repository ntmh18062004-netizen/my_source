# Locator — Tài Sản Cố Định (KetoanHKD)

**URL:** `/#/ketoan-hkd/danh-muc/tscd`  
**Cập nhật:** 2026-03-26

## Page selectors

| Element | Selector | Ghi chú |
|---------|----------|---------|
| Page title | `h1` | "Tài sản cố định" |
| Search input | `input[placeholder*="Tìm mã, tên tài sản"]` | Debounce search |
| Nút Thêm tài sản | `button` text includes "Thêm tài sản" | |
| Table | `table` | |
| Empty state | `table` + text "Chưa có tài sản cố định nào" | |

## Dialog TSCDDialog

| Element | data-qa / selector | Ghi chú |
|---------|-------------------|---------|
| Dialog container | `[role=dialog]` | |
| Dialog title | `[data-slot="dialog-title"]` | "Thêm tài sản cố định" / "Cập nhật tài sản cố định" |
| Mã tài sản | `[data-qa="i_ma_tai_san"]` | Optional |
| Nhóm tài sản | `[data-qa="i_nhom_tai_san"]` | Required |
| Tên tài sản | `[data-qa="i_ten_tai_san"]` | Required |
| Ngày mua | `[data-qa="dt_ngay_mua"]` | Required, type=date |
| Nguyên giá | `[data-qa="i_nguyen_gia"]` | Required, formatted number |
| Thời gian khấu hao | `[data-qa="i_thoi_gian_khau_hao"]` | Required, 1-600 tháng (client), 12-120 (server) |
| TK tài sản | `[data-qa="i_tai_khoan_ts"]` | Required |
| TK khấu hao | `[data-qa="i_tai_khoan_khau_hao"]` | Required |
| Submit button | `button` text includes "Thêm mới" (create) / "Cập nhật" (edit) | |
| Cancel button | `button` text === "Hủy" | |
| Inline error | `p[class*="destructive"]` | |

## Ghi chú bug

- `POST /api/fixed-assets` → HTTP 500 thay vì 400, lỗi UTF-8 garbled trong errorCode
- Client validator cho thoiGianKhauHao: 1-600; Server validator: 12-120 (mismatch)
