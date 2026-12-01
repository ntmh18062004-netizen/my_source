# Locator: Đơn vị tính (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/don-vi-tinh
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/don-vi-tinh/pages/DonViTinhPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo đơn vị tính mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm đơn vị tính |
| i_ma | Mã | Mã đơn vị tính (required) |
| i_ten | Tên | Tên đơn vị tính (required) |
| i_mo_ta | Mô tả | Mô tả đơn vị tính |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa đơn vị tính |
| btn_xoa_{id} | Mở dialog xác nhận xóa đơn vị tính |

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/units?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/units | Tạo mới |
| PUT | /api/base/v1/units/{id} | Cập nhật |
| DELETE | /api/base/v1/units/{id} | Xóa |
