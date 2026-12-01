# Rule 04 - Kịch bản mẫu, File liên quan, Skill liên quan

## Kịch bản mẫu: Validate BADeposit NTTK009

### Input
```
validate-posting BADeposit NTTK009
```

### Luồng thực thi

```
1. [Bước 0] mcp_ledgercompare_list_sessions → MCP OK
2. [Bước 1a] Clone session GL01 → GL-NTTK009-13072026
   mcp_ledgercompare_clone_session(source="GL01", newName="Sổ Cái - NTTK009 - 13/07/2026", newCode="GL-NTTK009-13072026")
3. [Bước 1b] Cập nhật filter theo RefNo trên session mới
   mcp_ledgercompare_save_session(code="GL-NTTK009-13072026", misaSql="...where RefNo='NTTK009'", mongoQuery='{"refNo":"NTTK009"}', ...)
4. [Bước 1c] Verify kết nối session mới
   mcp_ledgercompare_test_connections(name="GL-NTTK009-13072026")
5. [Bước 1d] mcp_ledgercompare_run_comparison("GL-NTTK009-13072026") → kết quả đối chiếu
6. [Bước 1e] Save session với filter đã áp dụng (lưu chính thức)
   mcp_ledgercompare_save_session(code="GL-NTTK009-13072026", ...)
7. [Bước 1f] Hiển thị tóm tắt kết quả → DỪNG chờ user xác nhận
   > "XIN XÁC NHẬN — tiếp tục / dừng / đối chiếu sổ khác?"
8. [User xác nhận "tiếp tục"]
9. [Bước 2] Phân tích CashPostingService.PostDepositAsync
   - So sánh từng field sai khác với logic trong BuildBankGeneralLedgerEntry
   - Xác định root cause
10. [Bước 3] Hiển thị bảng phân tích → "XIN XÁC NHẬN GIẢI PHÁP"
11. [User duyệt]
12. [Bước 4]
    - Nếu cần sửa code → sửa, build, restart
    - Gọi API unpost chứng từ
    - Gọi API repost
13. [Bước 5] mcp_ledgercompare_run_comparison("GL-NTTK009-13072026") → verify
    - Nếu còn sai → quay lại Bước 2
    - Nếu khớp → ghi history_compare.md → HOÀN THÀNH
14. [Bước 6] Clone sessions cho AOL nếu cần
    mcp_ledgercompare_clone_session(source="AOL01", newName="Sổ Công Nợ - NTTK009 - 13/07/2026", newCode="AOL-NTTK009-13072026")
```

---

## Các file liên quan

| File | Vai trò |
|------|---------|
| `sasuco-accounting/KetoanApi/Services/Cash/CashPostingService.cs` | Hàm posting cho Cash & Bank |
| `sasuco-accounting/KetoanApi/Services/Abstractions/ICashServices.cs` | Interface posting |
| `sasuco-accounting/KetoanApi/Infrastructure/MongoDb/Documents/Ledger/GeneralLedgerDocument.cs` | Document GL |
| `sasuco-accounting/KetoanApi/Infrastructure/MongoDb/Documents/Ledger/AccountObjectLedgerDocument.cs` | Document AOL |
| `sasuco-accounting/KetoanApi/Infrastructure/MongoDb/Documents/Ledger/TaxLedgerDocument.cs` | Document TaxLedger |
| `sasuco-accounting/history_compare.md` | Lịch sử đối chiếu |
| `sasuco-accounting/repost-capayment.ps1` | Script repost mẫu |

## Skill liên quan

| Skill | Khi nào dùng |
|-------|-------------|
| `verify-posting-data` | Kiểm tra ghi sổ thủ công (Python script) — KHÔNG dùng MCP |
| `create-compare-history` | Ghi kết quả đối chiếu vào `history_compare.md` |
| `build-dotnet` | Build project sau khi sửa code |
| `edit-file-encoding-safe` | Sửa file .cs có tiếng Việt an toàn |
| `refactor-safe` | Refactor code posting an toàn với `#if false` |
