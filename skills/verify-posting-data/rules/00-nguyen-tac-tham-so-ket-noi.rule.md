# Rule 00 - Nguyên tắc, Tham số đầu vào, Cấu hình kết nối, Bảng mapping loại chứng từ

## Nguyên tắc bắt buộc

| # | Nguyên tắc |
|---|-----------|
| 0 | **DomainId**: `68e37f4c19478124076a337e` |
| 1 | **MISA là nguồn chân lý**: mọi sai khác với MISA là lỗi của hàm posting |
| 2 | **Phân tích trước khi code**: luôn phân tích nguyên nhân + đề xuất giải pháp → **dừng chờ user duyệt** |
| 3 | **Không tự quyết thay đổi nghiệp vụ**: nếu cần thay đổi logic posting → báo user |
| 4 | **So sánh từng field**: không bỏ sót bất kỳ field nào giữa MISA và MongoDB |
| 5 | **Timezone**: MISA lưu GMT+7, MongoDB lưu UTC. `2022-03-31 00:00+07` = `2022-03-30T17:00:00Z`. Đây là cùng 1 thời điểm |
| 6 | **GUID → ObjectId**: MISA GUID 36 ký tự → cắt **24 ký tự CUỐI** (bỏ `-`), lowercase |
| 7 | **Tự động tạo script Python**: không cần script có sẵn, agent tự sinh code dựa trên mapping |

## Tham số đầu vào

| Tham số | Bắt buộc | Mô tả | VD |
|---------|----------|-------|----|
| `VoucherType` | ✅ | Loại chứng từ cần kiểm tra | `CAReceipt`, `CAPayment` |
| `RefNo` | ❌ | Số chứng từ cụ thể | `PT010`, `PC005` |

### Luồng xử lý theo tham số

```
Có RefNo?
  ├── YES → [1] So sánh CHI TIẾT voucher đó (6 sổ, field-by-field)
  │         → [2] Hỏi: "PT010 đã khớp. Bạn có muốn so sánh TOÀN BỘ CAReceipt không?"
  │              ├── YES → chạy so sánh toàn bộ
  │              └── NO  → kết thúc
  │
  └── NO  → So sánh TOÀN BỘ tất cả voucher cùng loại
            → Báo cáo tổng hợp: số phiếu khớp, số phiếu lệch, chi tiết lệch
```

## Cấu hình kết nối

```python
# ===== MISA SQL Server =====
MISA_SERVER   = "100.64.0.16\\MISASME2022"   # Đọc từ .env nếu có
MISA_DATABASE = "MISASME2023SampleTT133"
MISA_USER     = "sa"
MISA_PASSWORD = "<đọc từ .env>"

# ===== MongoDB =====
MONGO_URI = "mongodb://adminAccouting:Sasuco*9kdkdkAdks#4@100.64.0.13:27018/Sasuco-Accounting?authSource=Sasuco-Accounting"
MONGO_DB  = "Sasuco-Accounting"
DOMAIN_ID = ObjectId("68e37f4c19478124076a337e")
```

> **Quan trọng**: Luôn đọc credentials từ file `.env` tại thư mục script. KHÔNG hardcode password.

## Bảng mapping Loại chứng từ → Bảng MISA → Collection MongoDB

| Loại chứng từ | MISA Header | MISA Detail | MongoDB Voucher | MongoDB GL |
|--------------|-------------|-------------|-----------------|------------|
| `CAReceipt` | `CAReceipt` | `CAReceiptDetail` | `accounting_receipt_voucher` | `accounting_general_ledger` |
| `CAPayment` | `CAPayment` | `CAPaymentDetail` | `accounting_payment_voucher` | `accounting_general_ledger` |

### Các sổ phụ (dùng chung cho mọi loại)

| Sổ | MISA Table | MongoDB Collection | Ghi chú |
|----|-----------|-------------------|---------|
| Sổ cái | `GeneralLedger` | `accounting_general_ledger` | Luôn có |
| Sổ công nợ | `AccountObjectLedger` | `accounting_account_object_ledger` | Chỉ TK theo dõi đối tượng: 131, 331, 141, 334, 138, 338 |
| Sổ thuế | `CAPaymentDetailTax` | `accounting_tax_ledger` | Chỉ phiếu chi có VAT |
| Sổ bán hàng | `SaleLedger` | `accounting_sale_ledger` | Sinh bởi Invoice module |
| Sổ mua hàng | `PurchaseLedger` | `accounting_purchase_ledger` | Sinh bởi Purchase module |
| Sổ kho | `InventoryLedger` | `accounting_inventory_ledger` | Sinh bởi Inventory module |
