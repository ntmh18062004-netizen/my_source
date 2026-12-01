# Rule 01 - Bước 1: Nhận input & Chạy đối chiếu

## Input format

Người dùng cung cấp:

| Tham số | Bắt buộc | Mô tả | VD |
|---------|----------|-------|----|
| `VoucherType` | ✅ | Loại chứng từ | `CAReceipt`, `CAPayment`, `BADeposit`, `BAWithdraw`, `BAInternalTransfer` |
| `RefNo` | ❌ | Số chứng từ cụ thể | `PT010`, `PC005` |
| `SessionCode` | ✅ | Mã session trong MCP ledgercompare | `GL01`, `AOL01`, `TL01` |

## Bảng session MCP hiện có

| Mã Session | Tên sổ | MongoDB Collection |
|-----------|--------|-------------------|
| `GL01` | Sổ Cái (GeneralLedger) | `accounting_general_ledger` |
| `AOL01` | Sổ Chi Tiết Công Nợ (AccountObjectLedger) | `accounting_account_object_ledger` |
| `TL01` | Sổ Thuế (TaxLedger) | `accounting_tax_ledger` |
| `SL01` | Sổ Bán Hàng (SaleLedger) | `accounting_sale_ledger` |
| `PL01L` | Sổ Mua Hàng (PurchaseLedger) | `accounting_purchase_ledger` |
| `IL01` | Sổ Kho (InventoryLedger) | `accounting_inventory_ledger` |

## Clone session cho chứng từ cụ thể

> **Bắt buộc**: Trước khi chạy đối chiếu, clone session từ template có sẵn sang session mới với filter theo số chứng từ. Điều này giúp:
> - Cô lập dữ liệu đối chiếu theo từng chứng từ
> - Truy vết lịch sử đối chiếu qua ngày
> - Không ảnh hưởng session tổng (`GL01`, `AOL01`...)

**Cú pháp đặt tên**: `<Mã sổ>-<Số chứng từ>-<Ngày so sánh DDMMYYYY>`

| Mã sổ | Template gốc | MongoDB Collection |
|-------|-------------|-------------------|
| `GL` | `GL01` | `accounting_general_ledger` |
| `AOL` | `AOL01` | `accounting_account_object_ledger` |
| `TL` | `TL01` | `accounting_tax_ledger` |
| `SL` | `SL01` | `accounting_sale_ledger` |
| `PL` | `PL01L` | `accounting_purchase_ledger` |
| `IL` | `IL01` | `accounting_inventory_ledger` |

**Quy trình clone + filter**:

```
# ─── Bước 1a: Clone session từ template ───
mcp_ledgercompare_clone_session(
  source="GL01",
  newName="Sổ Cái - NTTK009 - 13/07/2026",
  newCode="GL-NTTK009-13072026"
)

# ─── Bước 1b: Cập nhật filter theo số chứng từ ───
mcp_ledgercompare_save_session(
  code="GL-NTTK009-13072026",
  name="Sổ Cái - NTTK009 - 13/07/2026",
  misaSql="select ... from GeneralLedger where RefNo='NTTK009' order by RefOrder",
  mongoQuery='{ "domainId": ObjectId("68e37f4c19478124076a337e"), "refNo": "NTTK009" }',
  ...
)

# ─── Bước 1c: Verify kết nối session mới ───
mcp_ledgercompare_test_connections(name="GL-NTTK009-13072026")
```

## Chạy đối chiếu

> ⛔ **Chỉ dùng MCP tool bên dưới. Không tự viết script Python.**

```
mcp_ledgercompare_run_comparison(name="GL01")
```

Kết quả trả về từ MCP: danh sách các field sai khác kèm giá trị MISA vs MongoDB.

Nếu MCP tool `run_comparison` bị disable → cần `activate_ledger_comparison_tools` trước.
Nếu vẫn không gọi được → quay lại **Bước 0** (`00-nguyen-tac-mcp-buoc0.rule.md`), yêu cầu user bật MCP.

## Diễn giải kết quả đối chiếu

| Loại kết quả | Ý nghĩa | Hành động |
|-------------|---------|-----------|
| `MATCH` | Khớp hoàn toàn | Không cần làm gì |
| `MISMATCH` | Giá trị khác nhau | Phân tích nguyên nhân → fix |
| `MISSING_MONGO` | Có trong MISA, thiếu trong MongoDB | Bút toán chưa được sinh → fix hàm posting |
| `EXTRA_MONGO` | Có trong MongoDB, không có trong MISA | Bút toán thừa → kiểm tra logic xóa khi repost |

## Lưu session đối chiếu & Chờ xác nhận

> **Bắt buộc**: Sau khi có kết quả đối chiếu, lưu lại session với các tham số đã chọn để truy vết lịch sử. Sau đó **dừng lại, chờ user xác nhận** trước khi tiếp tục sang Bước 2.

### Bước 1d: Save session với filter đã áp dụng

```
mcp_ledgercompare_save_session(
  code="GL-NTTK009-13072026",
  name="Sổ Cái - NTTK009 - 13/07/2026",
  misaSql="select ... from GeneralLedger where RefNo='NTTK009' order by RefOrder",
  mongoQuery='{ "domainId": ObjectId("68e37f4c19478124076a337e"), "refNo": "NTTK009" }',
  mongoCollection="accounting_general_ledger",
  keyMisaColumn="RefNo;RefOrder",
  keyMongoField="refNo;refOrder",
  columnMappings=[...]
)
```

### Bước 1e: Hiển thị tóm tắt & Chờ xác nhận

```markdown
## Kết quả đối chiếu bước đầu: {SessionCode}

| Loại kết quả | Số lượng |
|-------------|----------|
| MATCH | N |
| MISMATCH | N |
| MISSING_MONGO | N |
| EXTRA_MONGO | N |

Session đã lưu: `{SessionCode}`

> **XIN XÁC NHẬN** — Bạn muốn:
> - **"tiếp tục"** → Phân tích nguyên nhân sai khác (Bước 2)
> - **"dừng"** → Dừng tại đây, session đã được lưu để xem lại sau
> - **"đối chiếu sổ khác"** → Chạy thêm session AOL/TL/SL/PL/IL trước khi phân tích
```

Sau khi hiển thị → **DỪNG, chờ user xác nhận.** KHÔNG tự động chuyển sang Bước 2.

> ⚠️ **Điểm cắt ngữ cảnh**: nếu MATCH 100% ngay từ đây và user chọn "dừng" → gợi ý `/compact` hoặc `/clear` (session đã lưu trên MCP, không cần giữ chi tiết trong context). Nếu user chọn "tiếp tục" → nạp `02-buoc2-3-phan-tich-de-xuat.rule.md`.
