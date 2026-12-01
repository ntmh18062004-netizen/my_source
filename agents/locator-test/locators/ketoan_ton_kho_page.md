# Locator: Tồn Kho (KetoanHKD)

**URL:** `/#/ketoan-hkd/kho-hang/ton-kho`  
**Cập nhật:** 2026-03-27

## Page Selectors

| data-qa | Mô tả |
|---------|-------|
| `btn_lam_moi` | Nút "Làm mới" |
| `filter_keyword` | Input tìm kiếm (mã, tên hàng) |
| `chk_chi_con_ton` | Checkbox "Chỉ hiển thị hàng còn tồn" |
| `ton_kho_table` | Bảng danh sách tồn kho |

## Notes
- Trang read-only, không có tạo/sửa/xóa
- Filter: keyword (debounce 800ms) + checkbox chiConTon
- Không có nút Reset (reset bằng cách xóa keyword + bỏ tick checkbox)
- Phân trang thông qua PagingUtils
