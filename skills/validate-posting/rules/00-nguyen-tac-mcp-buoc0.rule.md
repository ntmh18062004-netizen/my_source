# Rule 00 - Nguyên tắc bắt buộc, MCP ledgercompare, Bước 0 Kết nối

## Nguyên tắc bắt buộc

| # | Nguyên tắc |
|---|-----------|
| 0 | **DomainId**: `68e37f4c19478124076a337e` |
| 1 | **MISA là nguồn chân lý**: mọi sai khác với MISA là lỗi của hàm posting |
| 2 | **Phân tích trước khi sửa**: phân tích nguyên nhân + đề xuất giải pháp → **dừng chờ user duyệt** trước khi sửa code |
| 3 | **Không tự quyết thay đổi nghiệp vụ**: nếu cần thay đổi logic posting → báo user |
| 4 | **Unpost/Repost an toàn**: chỉ unpost/repost khi đã xác nhận giải pháp. Kiểm tra isPosted trước khi gọi |
| 5 | **Loop đến khi khớp**: sau mỗi lần fix + repost, chạy lại đối chiếu. Dừng khi tất cả các sổ khớp 100% hoặc user yêu cầu dừng |
| 6 | **Ghi nhận lịch sử**: sau mỗi vòng lặp, ghi kết quả vào `history_compare.md` (dùng skill `create-compare-history`) |
| 7 | **🔥 CHỈ DÙNG MCP LEDGERCOMPARE ĐỂ ĐỐI CHIẾU**: Tuyệt đối KHÔNG tự tạo Python script so sánh dữ liệu. Agent thường viết sai script (sai mapping, sai field, thiếu cột...). Mọi đối chiếu MISA ↔ MongoDB PHẢI qua MCP Server `ledgercompare`. Nếu MCP chưa chạy → **dừng lại, yêu cầu user bật MCP**, không tự fallback sang script thủ công. |

## Pipeline 5 bước (tóm tắt)

```
BƯỚC 0: KẾT NỐI MCP LEDGERCOMPARE
        │
        ▼
BƯỚC 1: CLONE SESSION & CHẠY ĐỐI CHIẾU ──► ⛔ GATE: user xác nhận "tiếp tục"/"dừng"/"đối chiếu sổ khác"
        │
        ▼
BƯỚC 2: PHÂN TÍCH NGUYÊN NHÂN SAI KHÁC
        │
        ▼
BƯỚC 3: ĐỀ XUẤT & CHỜ DUYỆT ──► "XIN XÁC NHẬN GIẢI PHÁP"
        │
        ▼
BƯỚC 4: UNPOST → SỬA CODE → BUILD → REPOST
        │
        ▼
BƯỚC 5: VERIFY & LOOP ──► còn sai khác quay lại BƯỚC 2, khớp 100% → ghi history → HOÀN THÀNH
```

> Chi tiết từng nhóm bước: `01-buoc1-doi-chieu.rule.md` (Bước 1), `02-buoc2-3-phan-tich-de-xuat.rule.md` (Bước 2-3), `03-buoc4-5-unpost-repost-loop.rule.md` (Bước 4-5-6).

## MCP Server & Tools (ledgercompare)

> **Quy ước đặt tên trong VS Code**: `mcp_<server>_<tool>` — VD: `mcp_ledgercompare_list_sessions`.
> Server `ledgercompare` được cấu hình trong `.vscode/mcp.json`, cung cấp 6 tools sau:

| Server | Tool | Mục đích | Gọi trong VS Code |
|--------|------|----------|-------------------|
| `ledgercompare` | `list_sessions` | Kiểm tra MCP sống + liệt kê session | `mcp_ledgercompare_list_sessions` |
| `ledgercompare` | `get_session` | Xem chi tiết session (column mappings, query) | `mcp_ledgercompare_get_session` |
| `ledgercompare` | `save_session` | Tạo mới hoặc cập nhật session | `mcp_ledgercompare_save_session` |
| `ledgercompare` | `clone_session` | Clone session từ template có sẵn | `mcp_ledgercompare_clone_session` |
| `ledgercompare` | `run_comparison` | Chạy đối chiếu MISA ↔ MongoDB | `mcp_ledgercompare_run_comparison` |
| `ledgercompare` | `test_connections` | Test kết nối MISA + MongoDB | `mcp_ledgercompare_test_connections` |

## Bước 0: Kết nối MCP ledgercompare

> ⛔ **TUYỆT ĐỐI KHÔNG** tự viết Python script để so sánh dữ liệu. Mọi đối chiếu PHẢI qua MCP ledgercompare.
> Agent thường viết sai script — mapping sai field, thiếu cột, sai timezone, sai GUID→ObjectId.
> Nếu MCP không hoạt động → **dừng skill này, yêu cầu user bật MCP**. Không fallback.

### Kiểm tra MCP đang chạy

```
mcp_ledgercompare_list_sessions
```

### Nếu MCP chưa chạy

1. Mở file `.vscode/mcp.json` — kiểm tra section `ledgercompare` đã được cấu hình
2. Chạy thử build:
   ```powershell
   dotnet build "C:\Users\sasuco-tuan\Labs\CompareDB\LedgerCompare\LedgerCompare.Mcp\LedgerCompare.Mcp.csproj"
   ```
3. Nếu build OK nhưng MCP vẫn không phản hồi → yêu cầu user:
   > **"MCP ledgercompare chưa hoạt động. Vui lòng bật MCP ledgercompare trong VS Code (Ctrl+Shift+P → MCP: Start Server) hoặc restart VS Code. Sau đó gõ 'tiếp tục' để tôi chạy tiếp."**
4. **Không được phép** tự chuyển sang viết Python script. Skill này chỉ hoạt động khi MCP ledgercompare sẵn sàng.

### Verify kết nối

```powershell
# Test kết nối MISA + MongoDB của session GL01
mcp_ledgercompare_test_connections --name "GL01"
```

Kết quả mong đợi: `misaOk: true, mongoOk: true`.
