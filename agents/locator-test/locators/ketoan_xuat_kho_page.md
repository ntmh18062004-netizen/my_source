# Locators — Phiếu Xuất Kho (KetoanHKD)

> **URL**: `/#/ketoan-hkd/kho-hang/xuat-kho`  
> **Cập nhật**: 2026-03-27

## Page actions

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Nút Làm mới | `[data-qa="btn_lam_moi"]` | Refresh danh sách |
| Nút Tạo phiếu xuất | `[data-qa="btn_tao_phieu_xuat"]` | Mở XKDialog tạo mới |

## Filters

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Tìm kiếm | `[data-qa="filter_keyword"]` | text input |
| Từ ngày | `[data-qa="filter_tu_ngay"]` | date input |
| Đến ngày | `[data-qa="filter_den_ngay"]` | date input |

## Table

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Wrapper bảng | `[data-qa="xuat_kho_table"]` | outer div |
| Nút Xóa từng row | `[data-qa="btn_xoa_{id}"]` | id = item.id |

## XKDialog — Tạo phiếu xuất kho

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Nút đóng (X) | `[data-qa="btn_close"]` | button trên header |
| Ngày xuất | `[data-qa="dt_ngay_xuat"]` | type="date" |
| Loại xuất | `[data-qa="sel_loai_xuat"]` | native `<select>` — dùng `browser_select_option` |
| Diễn giải | `[data-qa="i_dien_giai"]` | text input |
| ID hàng hóa dòng N | `[data-qa="i_hang_hoa_id_{N}"]` | N=0,1,2... |
| Thêm dòng | `[data-qa="btn_them_dong"]` | thêm row mới |
| Hủy | `[data-qa="btn_huy"]` | đóng dialog không lưu |
| Lưu / Tạo phiếu xuất | `[data-qa="btn_luu"]` | submit form |

## Ghi chú kỹ thuật

- Backend endpoint: `POST /api/sales/warehouse-issues`
- List: `GET /api/sales/warehouse-issues?pageIndex=1&pageSize=10`
- Delete: `DELETE /api/sales/warehouse-issues/{id}`
- Validate: ngày xuất (required) + chi tiết hàng (required: hangHoaId, soLuong>0, donGia>0)
- `loaiXuatKho`: native select, giá trị `BanHang | NoiBo | KhuyenMai`
- `thueSuat` per row: native select — 0/5/8/10 (%)
