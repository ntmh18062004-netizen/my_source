# Locator: Bảng giá (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/bang-gia
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/bang-gia/pages/BangGiaPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo bảng giá mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm bảng giá |
| i_ma | Mã | Mã bảng giá (required) |
| i_ten | Tên | Tên bảng giá (required) |
| i_mo_ta | Mô tả | Mô tả bảng giá |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa bảng giá |
| btn_xoa_{id} | Mở dialog xác nhận xóa bảng giá |

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/price-lists?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/price-lists | Tạo mới |
| PUT | /api/base/v1/price-lists/{id} | Cập nhật |
| DELETE | /api/base/v1/price-lists/{id} | Xóa |
