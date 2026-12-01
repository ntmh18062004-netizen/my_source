# Locator: Combo (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/combo
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/combo/pages/ComboPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo combo mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm combo |
| i_ma | Mã | Mã combo (required) |
| i_ten | Tên | Tên combo (required) |
| i_mo_ta | Mô tả | Mô tả combo |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa combo |
| btn_xoa_{id} | Mở dialog xác nhận xóa combo |

## Ghi chú
- Endpoint thực tế: `/api/base/v1/product-bundles` (không phải /api/base/v1/combos)
- errorCode DUPLICATE_CODE: message "Mã combo '{code}' đã tồn tại"
- Toast xóa: "Xóa combo thành công"

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/product-bundles?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/product-bundles | Tạo mới |
| PUT | /api/base/v1/product-bundles/{id} | Cập nhật |
| DELETE | /api/base/v1/product-bundles/{id} | Xóa |
