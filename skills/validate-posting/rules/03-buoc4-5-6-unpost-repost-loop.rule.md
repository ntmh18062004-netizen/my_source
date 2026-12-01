# Rule 03 - Bước 4: Unpost→Sửa→Build→Repost, Bước 5: Verify & Loop, Bước 6: Lưu session

## Bước 4: Unpost → Sửa code → Build → Repost

### 4.1 Cấu hình API

```powershell
$baseUrl = "http://localhost:5301"
$domainId = "68e37f4c19478124076a337e"

# Lấy JWT token
$tokenBody = @{ domainId = $domainId } | ConvertTo-Json
$token = (Invoke-RestMethod -Uri "$baseUrl/api/dev/token?domainId=$domainId" -Method GET).token
$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type"  = "application/json; charset=utf-8"
}
```

### 4.2 Bảng endpoint Unpost/Repost

> **Lưu ý**: Route Cash dùng `accouting` (thiếu 'n'), Bank dùng `accounting` (đúng chính tả).

| Loại chứng từ | Unpost Endpoint | Repost Endpoint |
|--------------|----------------|-----------------|
| `CAReceipt` | `POST /api/accouting/v1/cash/receipts/{id}/unpost` | `POST /api/accouting/v1/cash/receipts/{id}/post` |
| `CAPayment` | `POST /api/accouting/v1/cash/payments/{id}/unpost` | `POST /api/accouting/v1/cash/payments/{id}/post` |
| `CashInventory` | `POST /api/accouting/v1/cash/inventories/{id}/unpost` | `POST /api/accouting/v1/cash/inventories/{id}/post` |
| `BADeposit` | `POST /api/accounting/v1/bank/receipts/{id}/unpost` | `POST /api/accounting/v1/bank/receipts/{id}/post` |
| `BAWithdraw` | `POST /api/accounting/v1/bank/payments/{id}/unpost` | `POST /api/accounting/v1/bank/payments/{id}/post` |
| `BAInternalTransfer` | `POST /api/accounting/v1/bank/transfers/{id}/unpost` | `POST /api/accounting/v1/bank/transfers/{id}/post` |
| `PurchaseVoucher` | `POST /api/accounting/v1/purchase/vouchers/{id}/unpost` | `POST /api/accounting/v1/purchase/vouchers/{id}/post` |
| `PurchaseInvoice` | `POST /api/accounting/v1/purchase/invoices/{id}/unpost` | `POST /api/accounting/v1/purchase/invoices/{id}/post` |
| `SaleVoucher` | `POST /api/accounting/v1/sales/vouchers/{id}/unpost` | `POST /api/accounting/v1/sales/vouchers/{id}/post` |
| `InventoryReceipt` | `POST /api/accounting/v1/inventory/receipts/{id}/unpost` | `POST /api/accounting/v1/inventory/receipts/{id}/post` |
| `InventoryIssue` | `POST /api/accounting/v1/inventory/issues/{id}/unpost` | `POST /api/accounting/v1/inventory/issues/{id}/post` |
| `InventoryTransfer` | `POST /api/accounting/v1/inventory/transfers/{id}/unpost` | `POST /api/accounting/v1/inventory/transfers/{id}/post` |
| `GeneralVoucher` | `POST /api/accounting/v1/general/vouchers/{id}/unpost` | `POST /api/accounting/v1/general/vouchers/{id}/post` |
| `OpeningBalance` | `POST /api/accounting/v1/opening-balance/unpost` | `POST /api/accounting/v1/opening-balance/post` |

### 4.3 Quy trình Unpost/Repost

```powershell
# ─── Bước 1: Lấy danh sách chứng từ ───
$vouchers = Invoke-RestMethod -Uri "$baseUrl/api/accouting/v1/cash/payments?page=1&pageSize=100" -Headers $headers
$posted = $vouchers.data | Where-Object { $_.isPosted -eq $true }

# ─── Bước 2: Unpost ───
foreach ($v in $posted) {
    $unpostUrl = "$baseUrl/api/accouting/v1/cash/payments/$($v.id)/unpost"
    Write-Host "Unposting $($v.refNo)..."
    Invoke-RestMethod -Uri $unpostUrl -Method POST -Headers $headers
    Start-Sleep -Milliseconds 300
}

# ─── Bước 3: Repost ───
foreach ($v in $posted) {
    $postUrl = "$baseUrl/api/accouting/v1/cash/payments/$($v.id)/post"
    Write-Host "Reposting $($v.refNo)..."
    Invoke-RestMethod -Uri $postUrl -Method POST -Headers $headers
    Start-Sleep -Milliseconds 300
}
```

### 4.4 Build & Restart (nếu sửa code)

```powershell
Push-Location C:\Users\sasuco-tuan\Source\Sasuco\sasuco-accounting
dotnet build KetoanApi/KetoanApi.csproj 2>&1 | Select-String -Pattern "error CS|Build succeeded|Build FAILED"

# Nếu build thành công → restart KetoanApi
taskkill /F /IM KetoanApi.exe 2>&1 | Out-Null
Start-Sleep -Seconds 2
Start-Process dotnet -ArgumentList "run --project KetoanApi/KetoanApi.csproj --urls http://localhost:5301" -NoNewWindow
Start-Sleep -Seconds 10  # Đợi server khởi động
```

---

## Bước 5: Verify & Loop

### 5.1 Chạy lại đối chiếu

```
mcp_ledgercompare_run_comparison(name="GL01")
```

### 5.2 So sánh kết quả cũ vs mới

| Trạng thái | Hành động |
|-----------|-----------|
| Tất cả MATCH | ✅ **HOÀN THÀNH** — ghi history_compare.md |
| Còn MISMATCH | Quay lại Bước 2 (`02-buoc2-3-phan-tich-de-xuat.rule.md`) — phân tích sai khác mới |
| Có thêm sai khác mới | Fix gây regression → phân tích lại |

### 5.3 Điều kiện dừng

- ✅ Tất cả các sổ (GL, AOL, TaxLedger) khớp 100% với MISA
- ⚠️ User yêu cầu dừng giữa chừng
- ⚠️ Đã lặp 5 vòng mà vẫn còn sai khác → báo cáo tóm tắt, chờ user quyết định

### 5.4 Ghi nhận lịch sử

Sau mỗi lần hoàn thành, gọi skill `create-compare-history` để ghi kết quả vào:
```
sasuco-accounting/history_compare.md
```

> ⚠️ **Điểm cắt ngữ cảnh**: sau khi ghi `history_compare.md` xong (HOÀN THÀNH) hoặc khi dừng giữa chừng theo yêu cầu user, gợi ý `/compact` trước khi validate chứng từ/sổ tiếp theo — mỗi vòng loop unpost/fix/repost đã có kết quả chốt trong history_compare.md + session MCP, không cần giữ log chi tiết trong context.

---

## Bước 6: Lưu session mới sau khi đối chiếu xong

Sau khi đối chiếu thành công (hoặc chấp nhận sai khác còn lại), tạo bản sao session với **filter theo số chứng từ cụ thể** để lưu lại lịch sử đối chiếu.

### Cú pháp đặt tên

```
<Mã sổ>-<Số chứng từ>-<Ngày so sánh DDMMYYYY>
```

| Mã sổ | Tên |
|-------|-----|
| `GL` | Sổ Cái (GeneralLedger) |
| `AOL` | Sổ Chi Tiết Công Nợ (AccountObjectLedger) |
| `TL` | Sổ Thuế (TaxLedger) |
| `SL` | Sổ Bán Hàng (SaleLedger) |
| `PL` | Sổ Mua Hàng (PurchaseLedger) |
| `IL` | Sổ Kho (InventoryLedger) |

### Ví dụ

- `GL-NTTK009-13072026` — Sổ Cái phiếu NTTK009, đối chiếu ngày 13/07/2026
- `AOL-NTTK009-13072026` — Sổ Chi Tiết Công Nợ phiếu NTTK009, đối chiếu ngày 13/07/2026

### Quy trình

```powershell
# ─── Lấy config session gốc ───
mcp_ledgercompare_get_session(name="GL01")

# ─── Tạo session mới với filter theo số chứng từ ───
mcp_ledgercompare_save_session(
  code="GL-NTTK009-13072026",
  name="Sổ Cái - NTTK009 - 13/07/2026",
  misaSql="select AccountNumber,... from GeneralLedger where RefNo='NTTK009' order by RefOrder",
  mongoQuery='{ "domainId": ObjectId("68e37f4c19478124076a337e"), "refNo": "NTTK009" }',
  mongoCollection="accounting_general_ledger",
  keyMisaColumn="RefNo",
  keyMongoField="refNo",
  columnMappings=[<giữ nguyên từ session gốc>]
)
```

### Mục đích

- **Truy vết lịch sử**: mỗi lần đối chiếu có 1 session riêng với filter chính xác
- **So sánh qua thời gian**: dễ dàng chạy lại session cũ để kiểm tra regression
- **Không ảnh hưởng session tổng**: `GL01`/`AOL01` giữ nguyên dùng cho đối chiếu tổng thể
