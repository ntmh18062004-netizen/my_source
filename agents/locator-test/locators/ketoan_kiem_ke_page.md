# Locators — Kiểm Kê Kho (KetoanHKD)

> URL: `/#/ketoan-hkd/kho-hang/kiem-ke`
> Cập nhật: 2026-03-28

## Toolbar

| Element | data-qa | Ghi chú |
|---------|---------|---------|
| Nút Làm mới | `[data-qa="btn-lam-moi-kiem-ke"]` | Reload danh sách |
| Nút Tạo phiếu kiểm kê | `[data-qa="btn-tao-moi-kiem-ke"]` | Mở dialog tạo mới |

## Bộ lọc

| Element | data-qa | Ghi chú |
|---------|---------|---------|
| Input Từ ngày | `[data-qa="filter-tu-ngay"]` | type=date |
| Input Đến ngày | `[data-qa="filter-den-ngay"]` | type=date |

## Bảng danh sách

| Element | data-qa | Ghi chú |
|---------|---------|---------|
| Table | `[data-qa="kiem-ke-table"]` | Bảng chính |
| Nút Xác nhận (row) | `[data-qa="btn-xac-nhan-kiem-ke"]` | Chỉ hiện khi trangThai=ChoXacNhan |

## Dialog Tạo Phiếu Kiểm Kê

| Element | data-qa | Ghi chú |
|---------|---------|---------|
| Đóng dialog (X) | `[data-qa="btn-close-kiem-ke-dialog"]` | |
| Input Ngày kiểm kê | `[data-qa="input-ngay-kiem-ke"]` | Required |
| Input Ghi chú | `[data-qa="input-ghi-chu"]` | Optional |
| Nút Hủy | `[data-qa="btn-huy-kiem-ke"]` | |
| Nút Lưu (Tạo kiểm kê) | `[data-qa="btn-luu-kiem-ke"]` | Submit form |

## Trạng thái phiếu

| Value | Nhãn |
|-------|------|
| `NhapLieu` | Nhập liệu |
| `ChoXacNhan` | Chờ xác nhận |
| `DaXacNhan` | Đã xác nhận |

## Ghi chú

- Hành động: Tạo mới + Xác nhận (không có Sửa/Xóa riêng)
- Chi tiết kiểm kê: array `hangHoaId` + `soLuongThucTe` + `ghiChu` (optional)
- API: `GET /api/inventory/kiemke` trả mảng trực tiếp (không phải `{ items, total }`)
