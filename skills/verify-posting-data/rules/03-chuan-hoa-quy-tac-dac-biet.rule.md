# Rule 03 - Chuẩn hóa giá trị & Quy tắc đặc biệt

## Cách chuẩn hóa giá trị để so sánh

```python
def _norm(v):
    """Chuẩn hóa giá trị để so sánh công bằng giữa MISA và MongoDB"""
    if v is None: return None
    if isinstance(v, datetime): return v.strftime("%Y-%m-%d")  # Bỏ qua giờ
    if isinstance(v, bool): return v
    if isinstance(v, (int, float)):
        if abs(v) < 0.0001: return 0.0
        return round(float(v), 2)
    s = str(v).strip()
    if s == "" or s == "None": return None
    try:
        if "." in s: return round(float(s), 2)
        return int(s)
    except ValueError: pass
    return s
```

## Quy tắc đặc biệt

### 1. Timezone (RefDate, PostedDate)

MISA lưu `2022-03-31 00:00:00` (ngầm định GMT+7).
MongoDB lưu `2022-03-30T17:00:00Z` (UTC).
→ **Cùng 1 thời điểm**. Khi so sánh, dùng `.strftime("%Y-%m-%d")` hoặc chuyển về cùng múi giờ.

### 2. AccountObjectLedger — Khi nào có?

Chỉ sinh khi tài khoản thuộc nhóm **theo dõi đối tượng**:
- `131` — Phải thu khách hàng
- `331` — Phải trả người bán
- `141` — Tạm ứng
- `334` — Phải trả người lao động
- `138` — Phải thu khác
- `338` — Phải trả khác

Các TK khác (1111, 1121, 711, 811, 642...) → **KHÔNG** có AccountObjectLedger.

### 3. TaxLedger — Khi nào có?

Chỉ có với **CAPayment** có `IsVAT=True`.
CAReceipt KHÔNG có VAT → TaxLedger = 0.

### 4. SaleLedger / PurchaseLedger / InventoryLedger

CashPostingService **KHÔNG** sinh các sổ này.
Các sổ này được sinh bởi module nghiệp vụ riêng:
- SaleLedger → Invoice/Sale module
- PurchaseLedger → Purchase module
- InventoryLedger → Inventory module
→ Với phiếu thu/chi: các sổ này = 0 là **ĐÚNG**.

### 5. Description Format

MongoDB Description **phải khớp** với MISA Description.
KHÔNG được có tiền tố `"Đối ứng: XXX | "` — nếu có là lỗi.
