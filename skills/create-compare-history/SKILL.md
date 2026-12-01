---
name: create-compare-history
description: "Ghi nhận kết quả đối chiếu posting (MISA ↔ MongoDB) vào file history_compare.md. Dùng khi: lưu kết quả đối chiếu, ghi lịch sử compare, cập nhật history_compare, record posting verification result."
---

# BE Agent — Ghi nhận lịch sử đối chiếu Posting

> Sau mỗi lần đối chiếu posting (MISA ↔ MongoDB), ghi kết quả vào `history_compare.md` tại thư mục gốc của project accounting. **Luôn ghi nối tiếp (append)**, không ghi đè nội dung cũ.

---

## ⛔ Nguyên tắc bắt buộc

| # | Nguyên tắc |
|---|-----------|
| 1 | **Luôn append**: Nếu file `history_compare.md` đã tồn tại, đọc toàn bộ nội dung cũ → thêm section mới vào cuối file. KHÔNG ghi đè. |
| 2 | **Đầy đủ mapping**: Ghi rõ MISA table ↔ MongoDB collection, MISA field ↔ MongoDB field |
| 3 | **Kèm script**: Ghi rõ tên file script Python đã dùng để đối chiếu |
| 4 | **Ghi chú quan trọng**: Các phát hiện đặc biệt (bug, fix, mapping trick như GUID→ObjectId) phải được ghi rõ |
| 5 | **File đặt tại**: `sasuco-accounting/history_compare.md` |

---

## Cấu trúc mỗi lần ghi

Mỗi lần đối chiếu được ghi thành 1 section, dùng format Markdown sau:

```markdown
---

## Lần {N}: {YYYY-MM-DD} — {Tên loại} (RefType {mã})

### Kết quả đối chiếu

| Sổ | MISA Table | MongoDB Collection | ✅ Khớp | ❌ Sai | Tổng |
|----|-----------|-------------------|---------|--------|------|
| Header (chứng từ gốc) | `{misa_header_table}` | `{mongo_voucher_collection}` | {n} | {n} | {n} |
| GeneralLedger (Sổ cái) | `GeneralLedger` | `accounting_general_ledger` | {n} | {n} | {n} |
| AccountObjectLedger (Sổ chi tiết) | `AccountObjectLedger` | `accounting_account_object_ledger` | {n} | {n} | {n} |
| ...các sổ khác nếu có... | | | | | |

**Tổng: {matched}/{total} khớp — {error_count} lỗi**

### Thông tin dữ liệu

#### MISA (SQL Server)
- **Server**: `100.64.0.16\MISASME2022`
- **Database**: `MISASME2023SampleTT133`
- **Tables**: {liệt kê các table đã query}
- **Filter**: `RefType = {mã}`

#### MongoDB
- **Server**: `100.64.0.13:27018`
- **Database**: `Sasuco-Accounting`
- **DomainId**: `68e37f4c19478124076a337e`
- **Collections**: {liệt kê các collection + filter}

### Fields đối chiếu

#### Header
| MISA Field | MongoDB Field |
|-----------|---------------|
| ... | ... |

#### GeneralLedger
| MISA Field | MongoDB Field |
|-----------|---------------|
| `AccountNumber` | `accountNumber` |
| `AccountObjectID` (GUID → ObjectId) | `accountObjectID` |
| `DebitAmount` | `debitAmount` |
| `CreditAmount` | `creditAmount` |
| `DebitAmountOC` | `debitAmountOC` |
| `CreditAmountOC` | `creditAmountOC` |

#### AccountObjectLedger
| MISA Field | MongoDB Field |
|-----------|---------------|
| `AccountNumber` | `accountNumber` |
| `AccountObjectID` (GUID → ObjectId) | `accountObjectID` |
| `DebitAmount` | `debitAmount` |
| `CreditAmount` | `creditAmount` |

### Key đối chiếu

- **Header**: {key dùng để map}
- **GL & AOL**: {key dùng để map}

### Script đối chiếu

- **File**: `sasuco-accounting/{script_name}.py`
- **Ngôn ngữ**: Python 3
- **Thư viện**: `pyodbc`, `pymongo`
- **Creds**: `.env` tại `C:\Users\sasuco-tuan\Labs\CompareDB\.env`

### Ghi chú quan trọng

- {Ghi chú 1}
- {Ghi chú 2}

### Fix áp dụng sau đối chiếu (nếu có)

- {Mô tả fix}

```

---

## Quy trình ghi

```
1. Đọc file `history_compare.md` (nếu chưa tồn tại → tạo mới với tiêu đề + lần 1)
2. Xác định số thứ tự lần ghi tiếp theo (N = số section hiện có + 1)
3. Thu thập thông tin:
   - Số lượng bản ghi khớp/sai cho từng sổ
   - Mapping table/collection/field
   - Script đã dùng
   - Các ghi chú quan trọng
4. Ghi append section mới vào cuối file, bắt đầu bằng `---` phân cách
5. Nếu có fix code liên quan → ghi rõ file đã sửa + nội dung fix
```

---

## Cấu hình mặc định (dùng lại nếu không thay đổi)

```python
# MISA
MISA_SERVER   = "100.64.0.16\\MISASME2022"
MISA_DATABASE = "MISASME2023SampleTT133"

# MongoDB
MONGO_SERVER  = "100.64.0.13:27018"
MONGO_DB      = "Sasuco-Accounting"
DOMAIN_ID     = "68e37f4c19478124076a337e"
```

---

## RefType mapping

| RefType | Tên loại | MISA Header Table | MongoDB Voucher Collection |
|---------|---------|-------------------|---------------------------|
| 610 | Other (Tổng hợp) | `OpeningAccountEntry` | `accounting_opening_account_entry_other` |
| 611 | Inventory (Hàng tồn kho) | `OpeningAccountEntry` | `accounting_opening_account_entry_inventory` |
| 612 | Customer (Phải thu KH) | `OpeningAccountEntry` | `accounting_opening_account_entry_customer` |
| 613 | Vendor (Phải trả NCC) | `OpeningAccountEntry` | `accounting_opening_account_entry_vendor` |
| 614 | Employee (Phải trả NV) | `OpeningAccountEntry` | `accounting_opening_account_entry_employee` |
| 620 | Bank (Tiền gửi NH) | `OpeningAccountEntry` | `accounting_opening_account_entry_bank` |
| 630 | JCOPN (Số dư đầu kỳ) | `OpeningAccountEntry` | `accounting_opening_account_entry_jcopen` |
