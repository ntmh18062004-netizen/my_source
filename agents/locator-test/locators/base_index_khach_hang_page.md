# Locator: Khách Hàng (Danh mục cơ sở)

- **URL:** /#/base-index/doi-tac/khach-hang
- **File nguồn:** src/modules/BaseIndexApp/features/doi-tac/khach-hang/pages/KhachHangPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo khách hàng mới |
| btn_lam_moi | Làm mới | Refresh danh sách |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | (placeholder: Tên, mã, SĐT...) | Tìm kiếm khách hàng |
| i_ma | Mã * | Field mã khách hàng (trong dialog tạo/sửa) |
| i_ten | Tên * | Field tên khách hàng (trong dialog tạo/sửa) |
| i_dien_thoai | Điện thoại | Field số điện thoại (trong dialog tạo/sửa) |
| i_email | Email | Field email (trong dialog tạo/sửa) |
| i_ma_so_thue | Mã số thuế | Field MST (trong dialog tạo/sửa) |
| i_dia_chi | Địa chỉ | Field địa chỉ (trong dialog tạo/sửa) |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Filter trạng thái (Tất cả / Hoạt động / Ngưng) — ở cả filter bar và trong dialog |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa khách hàng |
| btn_xoa_{id} | Mở confirm dialog xóa khách hàng |

## Dialog Buttons (CreateKhachHangDialog & EditKhachHangDialog)
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_huy | Hủy | Đóng dialog, huỷ thay đổi |
| btn_luu | Lưu | Submit form (tạo mới hoặc cập nhật) |

## Ghi chú
- Validation bắt buộc: `i_ma` (Mã) và `i_ten` (Tên)
- Lỗi client-side: Toast tổng hợp + inline error message bên dưới field
- Lỗi server-side: ValidationErrorDialog (không dùng Toast)
- Xóa thành công: Toast `Xóa khách hàng thành công`
