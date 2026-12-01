---
name: validate-posting
description: "Đối sánh việc ghi sổ của hệ thống bằng MCP ledgercompare: chạy đối chiếu MISA ↔ MongoDB, phân tích nguyên nhân sai khác với hàm posting, đề xuất fix, unpost/repost API, lặp đến khi khớp. Dùng khi: kiểm tra ghi sổ, validate posting, đối chiếu sổ sách, so sánh MISA vs MongoDB, fix sai lệch posting, unpost repost loop."
---

# BE Agent — Validate Posting (Đối sánh & Sửa sai lệch ghi sổ)

> Đối sánh dữ liệu ghi sổ giữa MISA SME 2022 (SQL Server — nguồn chân lý) và MongoDB (Sasuco-Accounting) thông qua MCP ledgercompare, phân tích nguyên nhân sai khác dựa trên hàm posting trong service, và tự động unpost/repost đến khi khớp hoàn toàn.
> **Bản rút gọn tham chiếu** — chi tiết nằm trong `.claude/skills/validate-posting/rules/*.rule.md`, chỉ nạp file đúng bước đang thực hiện.
> Toàn skill chạy **1 agent duy nhất trong phiên chính** — không gọi subagent riêng.

---

## 📂 Nạp file rule theo bước đang làm

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-nguyen-tac-mcp-buoc0.rule.md`](rules/00-nguyen-tac-mcp-buoc0.rule.md) | Nguyên tắc bắt buộc + MCP Server & Tools + Bước 0 kết nối MCP | Luôn — đầu phiên |
| [`rules/01-buoc1-doi-chieu.rule.md`](rules/01-buoc1-doi-chieu.rule.md) | Bước 1: Input, bảng session, clone session, chạy đối chiếu, GATE chờ xác nhận | Khi bắt đầu 1 vòng đối chiếu |
| [`rules/02-buoc2-3-phan-tich-de-xuat.rule.md`](rules/02-buoc2-3-phan-tich-de-xuat.rule.md) | Bước 2: Phân tích nguyên nhân → Bước 3: Đề xuất + GATE chờ duyệt | Sau khi user xác nhận "tiếp tục" ở Bước 1 |
| [`rules/03-buoc4-5-6-unpost-repost-loop.rule.md`](rules/03-buoc4-5-6-unpost-repost-loop.rule.md) | Bước 4: Unpost/Sửa/Build/Repost → Bước 5: Verify & Loop → Bước 6: Lưu session | Sau khi user duyệt giải pháp ở Bước 3 |
| [`rules/04-tham-chieu-vi-du.rule.md`](rules/04-tham-chieu-vi-du.rule.md) | Kịch bản mẫu đầy đủ + file liên quan + skill liên quan | Khi cần ví dụ minh họa toàn luồng |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp `00-nguyen-tac-mcp-buoc0.rule.md` (luôn cần), verify MCP `ledgercompare` sống.
2. Nạp `01-buoc1-doi-chieu.rule.md`, chạy đối chiếu, **DỪNG chờ user xác nhận**.
3. User "tiếp tục" → nạp `02-buoc2-3-phan-tich-de-xuat.rule.md`, phân tích + đề xuất, **DỪNG chờ user duyệt**.
4. User duyệt → gợi ý `/compact`, nạp `03-buoc4-5-6-unpost-repost-loop.rule.md`, unpost/sửa/build/repost/verify. Còn sai khác → quay lại bước 3 (Bước 2 trong file 02). Khớp 100% → ghi `history_compare.md`, gợi ý `/compact` trước validate chứng từ tiếp theo.
5. Mỗi điểm cắt ngữ cảnh đánh dấu `⚠️` trong các file rule — chỉ gợi ý, không tự thực thi thay user.
