# Locator: Thuộc tính sản phẩm (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/thuoc-tinh-san-pham
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/thuoc-tinh-san-pham/pages/ThuocTinhSanPhamPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo thuộc tính mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm thuộc tính |
| i_ma | Mã | Mã thuộc tính (required) |
| i_ten | Tên | Tên thuộc tính (required) |
| i_mo_ta | Mô tả | Mô tả thuộc tính |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa thuộc tính sản phẩm |
| btn_xoa_{id} | Mở dialog xác nhận xóa thuộc tính sản phẩm |

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/product-attributes?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/product-attributes | Tạo mới |
| PUT | /api/base/v1/product-attributes/{id} | Cập nhật |
| DELETE | /api/base/v1/product-attributes/{id} | Xóa |
