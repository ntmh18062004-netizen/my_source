# Locator: Danh mục sản phẩm (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/danh-muc-san-pham
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/danh-muc-san-pham/pages/DanhMucSanPhamPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo danh mục mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm danh mục sản phẩm |
| i_ma | Mã | Mã danh mục (required) |
| i_ten | Tên | Tên danh mục (required) |
| i_mo_ta | Mô tả | Mô tả danh mục |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa danh mục |
| btn_xoa_{id} | Mở dialog xác nhận xóa danh mục |

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/product-categories?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/product-categories | Tạo mới |
| PUT | /api/base/v1/product-categories/{id} | Cập nhật |
| DELETE | /api/base/v1/product-categories/{id} | Xóa |
