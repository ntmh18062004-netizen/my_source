# Locators — Phiếu Nhập Kho (KetoanHKD)

> **URL**: `/#/ketoan-hkd/kho-hang/nhap-kho`  
> **Cập nhật**: 2026-03-27

## Page actions

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Nút Làm mới | `[data-qa="btn_lam_moi"]` | Refresh danh sách |
| Nút Tạo phiếu nhập | `[data-qa="btn_tao_phieu_nhap"]` | Mở NKDialog tạo mới |

## Filters

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Tìm kiếm | `[data-qa="filter_keyword"]` | text input |
| Từ ngày | `[data-qa="filter_tu_ngay"]` | date input |
| Đến ngày | `[data-qa="filter_den_ngay"]` | date input |

## Table

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Wrapper bảng | `[data-qa="nhap_kho_table"]` | outer div |
| Nút Xóa từng row | `[data-qa="btn_xoa_{id}"]` | id = item.id |

## NKDialog — Tạo phiếu nhập kho

| Phần tử | Selector | Ghi chú |
|---------|----------|---------|
| Nút đóng (X) | `[data-qa="btn_close"]` | button trên header |
| Ngày nhập | `[data-qa="dt_ngay_nhap"]` | **type=text** dd-MM-yyyy (DatePicker custom, đã migrate 2026-03-28) |
| Ghi chú | `[data-qa="i_ghi_chu"]` | text input |
| ID hàng hóa dòng N | `[data-qa="i_hang_hoa_id_{N}"]` | N=0,1,2... |
| Thêm dòng | `[data-qa="btn_them_dong"]` | thêm row mới |
| Hủy | `[data-qa="btn_huy"]` | đóng dialog không lưu |
| Lưu / Tạo phiếu nhập | `[data-qa="btn_luu"]` | submit form |

## Ghi chú kỹ thuật

- Backend endpoint: `POST /api/purchases/warehouse-receipts`
- List: `GET /api/purchases/warehouse-receipts?pageIndex=1&pageSize=10`
- Delete: `DELETE /api/purchases/warehouse-receipts/{id}`
- Validate: ngày nhập (required) + chi tiết hàng (required: hangHoaId, soLuong>0, donGia>0)
- Loại xuất kho: chỉ "Bán hàng", "Nội bộ", "Khuyến mãi" — không có trong NhapKho
