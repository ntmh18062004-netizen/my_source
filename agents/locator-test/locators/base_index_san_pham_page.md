# Locator: Sản phẩm (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/san-pham
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/san-pham/pages/SanPhamPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo sản phẩm mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm sản phẩm |
| i_ma | Mã | Mã sản phẩm (required) |
| i_ten | Tên | Tên sản phẩm (required) |
| i_mo_ta | Mô tả | Mô tả sản phẩm |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa sản phẩm |
| btn_xoa_{id} | Mở dialog xác nhận xóa sản phẩm |

## Dialog Confirm Xóa
| data-qa | Chức năng |
|---------|----------|
| btn_huy | Hủy bỏ xóa |
| btn_xoa | Xác nhận xóa |

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/products?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/products | Tạo mới |
| PUT | /api/base/v1/products/{id} | Cập nhật |
| DELETE | /api/base/v1/products/{id} | Xóa |
