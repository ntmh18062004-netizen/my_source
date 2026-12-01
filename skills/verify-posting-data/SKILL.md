---
name: verify-posting-data
description: "Kiểm tra độ chính xác của hàm ghi sổ (posting) bằng cách so sánh dữ liệu giữa MISA SME (SQL Server - nguồn chân lý) và MongoDB (Sasuco-Accounting). So sánh 6 sổ: GeneralLedger, AccountObjectLedger, TaxLedger, SaleLedger, PurchaseLedger, InventoryLedger. Dùng khi: kiểm tra ghi sổ, verify posting, so sánh bút toán, kiểm tra đúng sai GL, đối chiếu MISA vs MongoDB."
---

# BE Agent — Xác minh ghi sổ (Posting Verification)

> So sánh dữ liệu ghi sổ giữa MISA SME 2022 (SQL Server — nguồn chân lý) và MongoDB (Sasuco-Accounting) để kiểm tra độ chính xác của hàm posting.
> **Bản rút gọn tham chiếu** — chi tiết nằm trong `.claude/skills/verify-posting-data/rules/*.rule.md`, nạp đúng file cần dùng, KHÔNG nạp trọn mapping field (~300 dòng) nếu chưa tới lúc cần.
> Toàn skill chạy **1 agent duy nhất trong phiên chính** — không gọi subagent riêng.

---

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-nguyen-tac-tham-so-ket-noi.rule.md`](rules/00-nguyen-tac-tham-so-ket-noi.rule.md) | Nguyên tắc bắt buộc + tham số đầu vào + cấu hình kết nối + mapping loại chứng từ | Luôn — đầu phiên |
| [`rules/01-pipeline-2-che-do.rule.md`](rules/01-pipeline-2-che-do.rule.md) | Pipeline Chế độ A (1 voucher) / Chế độ B (toàn bộ) | Luôn — đầu phiên |
| [`rules/02-mapping-field-6-so.rule.md`](rules/02-mapping-field-6-so.rule.md) | Mapping field chi tiết CAReceipt + 6 sổ (GL, AOL, Tax, Sale, Purchase, Inventory) | **Chỉ khi** sinh script (Step 2) hoặc phân tích sai khác field-by-field (Step 5) |
| [`rules/03-chuan-hoa-quy-tac-dac-biet.rule.md`](rules/03-chuan-hoa-quy-tac-dac-biet.rule.md) | Hàm chuẩn hóa giá trị + quy tắc đặc biệt (timezone, AOL, TaxLedger, Sale/Purchase/Inventory, Description) | Khi sinh script hoặc phân tích sai khác |
| [`rules/04-cac-buoc-thuc-hien.rule.md`](rules/04-cac-buoc-thuc-hien.rule.md) | Cấu trúc thư mục script + Step 1→6 + ví dụ kết quả | Luôn — đầu phiên |
| [`rules/05-posting-pattern-troubleshooting.rule.md`](rules/05-posting-pattern-troubleshooting.rule.md) | Posting Pattern delete-before-repost (RefId) + bảng Troubleshooting | Khi gặp lỗi / cần tra nguyên nhân |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp `00`, `01`, `04` (luôn cần — nguyên tắc, pipeline, các bước thực hiện).
2. Step 1: xác định `VoucherType` + `RefNo` (hỏi user nếu chưa rõ).
3. Step 2 (sinh script): nạp `02` + `03` khi cần đúng field mapping / cách chuẩn hóa.
4. Step 3-4: chạy script, đọc kết quả. Khớp 100% → gợi ý `/compact`, qua Step 6. Có sai khác → Step 5.
5. Step 5 (phân tích lỗi): nạp `05` nếu nghi ngờ liên quan Posting Pattern. Đề xuất sửa → chờ "OK" → gợi ý `/compact` trước khi implement.
6. Mỗi điểm cắt ngữ cảnh đánh dấu `⚠️` trong `04-cac-buoc-thuc-hien.rule.md` — chỉ gợi ý, không tự thực thi thay user.
