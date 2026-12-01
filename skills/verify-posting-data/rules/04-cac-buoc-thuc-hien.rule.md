# Rule 04 - Cấu trúc thư mục script & Các bước thực hiện

## Cấu trúc thư mục script

Tất cả script Python nằm trong `C:\Users\sasuco-tuan\Labs\CompareDB\`:

| File | Mục đích |
|------|----------|
| `.env` | Credentials (KHÔNG commit) |
| `compare_cash.py` | So sánh toàn bộ CAReceipt + CAPayment |
| `compare_pt010_deep.py` | So sánh chi tiết 1 voucher (PT010) trên 6 sổ |
| `fix_and_post.py` | Sửa date + ghi sổ lại 1 voucher |
| `connect_misa.py` | Test kết nối MISA SQL Server |
| `connect_mongo.py` | Test kết nối MongoDB |

## Các bước thực hiện

### Step 1: Xác định tham số

Nếu user chỉ nói "kiểm tra ghi sổ" → hỏi:
1. Loại chứng từ? (CAReceipt / CAPayment)
2. Số chứng từ cụ thể? (có thể bỏ trống)

### Step 2: Tạo script Python

Dựa vào mapping ở `02-mapping-field-6-so.rule.md` (nạp file đó nếu chưa có), agent **tự sinh script Python** phù hợp:
- Nếu có RefNo → sinh script so sánh chi tiết (theo mẫu `compare_pt010_deep.py`)
- Nếu không có RefNo → sinh script so sánh toàn bộ (theo mẫu `compare_cash.py`)

Script được lưu vào `C:\Users\sasuco-tuan\Labs\CompareDB\`.

### Step 3: Chạy script

```powershell
cd C:\Users\sasuco-tuan\Labs\CompareDB
python <script_name>.py 2>&1
```

### Step 4: Đọc kết quả

Kết quả được ghi ra file `.txt` cùng thư mục. Agent đọc file và trình bày cho user.

> ⚠️ **Điểm cắt ngữ cảnh**: nếu voucher/batch KHỚP 100% ngay ở đây → gợi ý user `/compact` trước khi qua voucher/loại chứng từ tiếp theo (Step 6), không cần Step 5. Nội dung script + file `.txt` kết quả vẫn còn trên đĩa nên không mất thông tin khi compact.

### Step 5: Phân tích & đề xuất

Nếu phát hiện sai khác:
- Phân loại: MISSING_FIELD, VALUE_MISMATCH, TIMEZONE, EXTRA_ENTRY, MISSING_ENTRY
- Đề xuất file cần sửa + thay đổi dự kiến (xem `05-posting-pattern-troubleshooting.rule.md` nếu liên quan bug delete-before-repost)
- **Dừng chờ user duyệt** trước khi sửa code

> ⚠️ **Điểm cắt ngữ cảnh**: sau khi user duyệt phương án sửa và trước khi implement, gợi ý `/compact` — chi tiết field-by-field đã chốt vào bảng đề xuất, Rule 02 (mapping) không cần giữ trong context nữa lúc code.

### Step 6: Nếu có RefNo → hỏi mở rộng

Sau khi voucher đã khớp 100%, hỏi:
> "PT010 đã khớp hoàn toàn. Bạn có muốn so sánh **toàn bộ** CAReceipt không?"

Nếu YES → quay lại Step 2 với chế độ toàn bộ.

## Ví dụ kết quả mong đợi

```
====================================================================================================
  TONG KET — PT010
====================================================================================================
  Dinh khoan: No 1111 / Co 711 = 9,302 VND

  GeneralLedger             ✅ KHOP       2 entries (No 1111:9,302 / Co 711:9,302)
  AccountObjectLedger       ✅ DUNG       Khong co AOL vi TK 1111/711 khong theo doi doi tuong
  TaxLedger                 ✅ DUNG       Khong co TaxLedger vi phieu thu khong VAT
  SaleLedger                ✅ DUNG       Khong co SaleLedger (sinh boi Invoice)
  PurchaseLedger            ✅ DUNG       Khong co PurchaseLedger (sinh boi Purchase)
  InventoryLedger           ✅ DUNG       Khong co InventoryLedger (sinh boi Inventory)
====================================================================================================
```
