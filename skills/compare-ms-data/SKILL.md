---
name: compare-ms-data
description: "Quy trình 3 bước tổng hợp: Import (verify-import-data) -> Verify Posting (verify-posting-data) -> Ghi lịch sử (create-compare-history) cho 1 loại dữ liệu từ full-sample-data.xml. Áp dụng cho số dư đầu kỳ (Opening) và chứng từ (CAReceipt, CAPayment...). Dùng khi: đối chiếu dữ liệu MISA, so sánh dữ liệu MISA vs MongoDB toàn trình, import + verify + ghi lịch sử 1 loại dữ liệu."
---

# Compare MS Data — Import -> Verify Posting -> Ghi lịch sử

> Quy trình tổng hợp: Import → Verify Posting → Ghi lịch sử cho 1 loại dữ liệu từ `full-sample-data.xml`.
> Áp dụng cho các loại dữ liệu số dư đầu kỳ (Opening) và chứng từ (CAReceipt, CAPayment...).

---

## Đầu vào

Người dùng cung cấp **1 loại dữ liệu** (XML tag trong `full-sample-data.xml`):

| Tag XML | Mô tả | Loại |
|---------|-------|------|
| `OpeningOther` | Số dư tổng hợp (RefType 610) | Opening |
| `OpeningCustomer` | Phải thu khách hàng (RefType 612) | Opening |
| `OpeningVendor` | Phải trả nhà cung cấp (RefType 613) | Opening |
| `OpeningEmployee` | Phải trả nhân viên (RefType 614) | Opening |
| `OpeningInventory` | Hàng tồn kho (RefType 611) | Opening |
| `OpeningBank` | Tiền gửi ngân hàng (RefType 620) | Opening |
| `OpeningJCOPN` | Số dư đầu kỳ JCOPN (RefType 630) | Opening |
| `CAReceipt` | Phiếu thu | Voucher |
| `CAPayment` | Phiếu chi | Voucher |

---

## Quy trình 3 bước (tuần tự, bắt buộc)

```
┌─────────────────────────────────────────────────────────┐
│ BƯỚC 1: IMPORT & VERIFY DATA                           │
│ Skill: verify-import-data                              │
│                                                         │
│ - Nhận tag XML từ đầu vào                                │
│ - HỎI USER: "Có muốn xóa hết dữ liệu cũ trước           │
│   khi import không?" → chờ xác nhận                     │
│ - Parse XML → xác định endpoint → batch Create          │
│ - Get từng record → so sánh với XML gốc                 │
│ - Nếu có lỗi → phân tích → "XIN XÁC NHẬN GIẢI PHÁP"    │
│ → sửa → build → retry                                   │
│ - CHỈ QUA BƯỚC 2 KHI: TẤT CẢ record PASS               │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│ BƯỚC 2: VERIFY POSTING                                 │
│ Skill: verify-posting-data                             │
│                                                         │
│ - Nhận VoucherType từ loại dữ liệu đã import             │
│ - Kết nối MISA (SQL Server) + MongoDB                    │
│ - So sánh TOÀN BỘ voucher cùng loại:                    │
│   • Header (chứng từ gốc)                               │
│   • GeneralLedger (Sổ cái)                              │
│   • AccountObjectLedger (Sổ chi tiết đối tượng)          │
│   • TaxLedger / SaleLedger / PurchaseLedger /            │
│     InventoryLedger (nếu có)                            │
│ - Báo cáo: số khớp / số lệch / chi tiết lệch            │
│ - Nếu có sai khác → phân tích nguyên nhân →              │
│   "XIN XÁC NHẬN GIẢI PHÁP" → sửa → retry               │
│ - CHỈ QUA BƯỚC 3 KHI: TẤT CẢ sổ KHỚP (hoặc user        │
│   đồng ý bỏ qua lỗi)                                    │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│ BƯỚC 3: GHI LỊCH SỬ ĐỐI CHIẾU                         │
│ Skill: create-compare-history                          │
│                                                         │
│ - Đọc file history_compare.md hiện tại                   │
│ - Nếu đã có lịch sử của cùng loại dữ liệu này →          │
│   GHI ĐÈ section cũ (cập nhật kết quả mới)              │
│ - Nếu chưa có → append section mới vào cuối file         │
│ - Ghi đầy đủ:                                           │
│   • Kết quả: Header / GL / AOL / ... (N khớp / M sai)  │
│   • Table MISA ↔ Collection MongoDB mapping             │
│   • Field mapping chi tiết                              │
│   • Script đã dùng (tên file .py)                       │
│   • Ghi chú quan trọng (bug, fix, GUID→ObjectId...)    │
│   • Fix đã áp dụng (nếu có)                             │
│ - File: sasuco-accounting/history_compare.md             │
└─────────────────────────────────────────────────────────┘
```

---

## Nguyên tắc bắt buộc

| # | Nguyên tắc |
|---|-----------|
| 1 | **Tuần tự tuyệt đối**: Bước 1 → Bước 2 → Bước 3, không nhảy cóc |
| 2 | **Bước 2 chỉ chạy khi Bước 1 pass 100%**: Tất cả record import phải khớp trước khi verify posting |
| 3 | **Hỏi trước khi xóa**: Trước Bước 1, luôn hỏi user có muốn xóa dữ liệu cũ không |
| 4 | **Phân tích trước khi sửa**: Mọi lỗi phát sinh → phân tích nguyên nhân → đề xuất → "XIN XÁC NHẬN GIẢI PHÁP" |
| 5 | **Ghi lịch sử sau cùng**: Chỉ ghi vào history_compare.md khi đã hoàn tất đối chiếu |
| 6 | **Ghi đè nếu cùng loại**: Nếu `history_compare.md` đã có section của loại dữ liệu này → ghi đè section đó. Nếu chưa có → append section mới. |
| 7 | **DomainId**: `68e37f4c19478124076a337e` (dùng chung cho cả 3 bước) |
| 8 | **Nguồn XML**: `sasuco-accounting/KetoanApi/Docs/Tai-lieu-goc/full-sample-data.xml` |
| 9 | **XÓA BẰNG API, KHÔNG DÙNG DbTool**: Khi cần xóa dữ liệu cũ trước import, LUÔN gọi API Delete của chính endpoint đó. KHÔNG dùng DbTool hay insert trực tiếp MongoDB. Mỗi loại dữ liệu đều có `DELETE /api/accounting/v1/...` tương ứng (xem bảng bên dưới). |

### Endpoint Delete cho từng loại dữ liệu

| Tag XML | Endpoint Delete |
|---------|----------------|
| `OpeningOther` | `DELETE /api/accounting/v1/opening-balance/others/{id}` |
| `OpeningCustomer` / `OpeningAccountEntryCustomer` | `DELETE /api/accounting/v1/opening-balance/customers/{id}` |
| `OpeningVendor` / `OpeningAccountEntryVendor` | `DELETE /api/accounting/v1/opening-balance/vendors/{id}` |
| `OpeningEmployee` | `DELETE /api/accounting/v1/opening-balance/employees/{id}` |
| `OpeningInventory` / `OpeningInventoryEntry` | `DELETE /api/accounting/v1/opening-balance/inventories/{id}` |
| `OpeningBank` / `OpeningAccountEntryBank` | `DELETE /api/accounting/v1/opening-balance/banks/{id}` |
| `CAReceipt` | `DELETE /api/accounting/v1/cash/receipts/{id}` |
| `CAPayment` | `DELETE /api/accounting/v1/cash/payments/{id}` |

> **Quy trình xóa**: GET list → lặp từng record → gọi DELETE /{id}. Dùng chung token JWT và auth header như khi import.
