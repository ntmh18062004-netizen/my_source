# Locator: Loại giao dịch

- **URL:** /#/base-index/van-hanh/loai-giao-dich
- **File nguồn:** src/modules/BaseIndexApp/features/van-hanh/loai-giao-dich/
- **Cập nhật:** 2026-03-20

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog thêm loại giao dịch |
| btn_lam_moi | Làm mới | Reload danh sách |
| btn_luu | Lưu | Lưu form (dialog) |
| btn_huy | Hủy | Đóng dialog |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm theo tên/mã |
| i_ma | Mã * | Nhập mã loại giao dịch |
| i_ten | Tên * | Nhập tên loại giao dịch |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc danh sách theo trạng thái |
| sel_trang_thai_form | Chọn trạng thái trong form |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa |
| btn_xoa_{id} | Mở dialog xác nhận xóa |

## Ghi chú
- API: `GET/POST/PUT/DELETE /api/base/v1/transaction-types`
- Full CRUD: tất cả HTTP 200
- Columns: Mã, Tên, Mô tả, Trạng thái, Thao tác
