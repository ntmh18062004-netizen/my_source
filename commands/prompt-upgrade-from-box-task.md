---
description: Điều phối toàn trình nâng cấp/fix từ Task Box. Đầu vào: taskId + mô tả bổ sung của người ra lệnh + portal bắt buộc + chức năng. Trình tự 3 giai đoạn: B1-tạo tài liệu (prompt-tao-tai-lieu-upgrade-fix) → B2-code (prompt-code-tu-tai-lieu) → B3-review (prompt-review-sau-code) → đóng task.
argument-hint: "BẮT BUỘC cung cấp 4 thông tin: [Task ID] [Mô tả bổ sung] [PORTAL bị tác động] [Chức năng]. Thiếu PORTAL → không thực hiện."
---

# Điều Phối — Nâng Cấp/Fix Từ Task Box

> Nhận 1 task từ Box → điều phối toàn vòng đời: **Tài liệu → Code → Review → Đóng task**.

---

## 📋 ĐIỀN THÔNG TIN ĐẦU VÀO (4 ô bắt buộc — thiếu sẽ không thực hiện)

```text
- Task ID:              [ID task trong Box, vd: KT-1234]
- Mô tả bổ sung:        [yêu cầu/thay đổi thêm ngoài nội dung task]
- PORTAL bị tác động:   [tên theo mục lục dưới, vd: ketoanapp]
- Chức năng:            [chức năng/màn hình bị ảnh hưởng, vd: Phiếu thu]
```

> ⚠️ Thiếu ô nào → agent **DỪNG hỏi lại**. **Không nói rõ PORTAL → KHÔNG thực hiện.**

### 📚 Mục Lục Portal — gõ tên không phân biệt hoa/thường

> Mỗi portal là **1 repo git độc lập (branch `development`)** — sửa/commit/push đúng repo của portal đó, không nhầm repo khác.

| Tên gõ vào | Thư mục | Repo Git |
|-----------|---------|----------|
| `invoiceapp` | `src/modules/InvoiceApp/` | `SASUCO/jdx-portal-invoice` |
| `adminapp` | `src/modules/AdminApp/` | `SASUCO/jdx-portal-admin` |
| `partnerapp` | `src/modules/PartnerApp/` | `SASUCO/jdx-portal-partner` |
| `ssoapp` | `src/modules/SsoApp/` | `SASUCO/jdx-portal-sso` |
| `ketoanapp` | `src/modules/KetoanApp/` | `SASUCO/jdx-portal-accounting` |
| `crmapp` | `src/modules/CrmApp/` | `SASUCO/jdx-portal-crm` |
| `taisanapp` | `src/modules/TaiSanApp/` | `SASUCO/jdx-portal-taisan` |
| `kiemthuapp` | `src/modules/KiemThuApp/` | `SASUCO/jdx-portal-kiemthu` |
| `baseindexapp` | `src/modules/BaseIndexApp/` | `SASUCO/jdx-portal-baseindex` |

> ℹ️ Repo khác: `.github/` = `SASUCO/jdx-portal-agentskill` (development), `Docker/` = `SASUCO/sasuco-docker-website` (branch **master**).

---

## B0 — 🚪 Gate: Kiểm Tra Đầu Vào

- Còn thiếu thông tin nào trong 4 ô ở trên → **DỪNG**, hỏi lại theo mẫu:

```
🛑 THIẾU THÔNG TIN BẮT BUỘC — CẦN XÁC NHẬN

- Task ID: [đã có / thiếu]
- Mô tả bổ sung: [đã có / thiếu]
- PORTAL bị tác động: [thiếu — bắt buộc, gõ đúng tên theo mục lục: adminapp, invoiceapp, ...]
- Chức năng liên quan: [thiếu]
```

- Tra cứu portal/chức năng bằng `search_graph` / `trace_path` / `get_architecture` (codebase-memory-mcp). **🚫 CẤM** `grep_search`, `file_search`, `semantic_search`, `vscode_listCodeUsages`.

---

## B1 — 📖 Đọc Chi Tiết Task

- `mcp_hub-mcp_inbox-detail` (`taskId`, `agentType: 1` = FrontendWeb) → tổng hợp: mô tả FE + phản hồi BE + endpoint
- Kết hợp mô tả bổ sung → xác định `PORTAL_PATH`, `FEATURE_PATH`, `shortName`
- Task bug → tham chiếu skill `bug-check` / `lam-task-inbox`

---

## B2 — 📝 GĐ1: Tạo Tài Liệu Giải Pháp

> **Áp dụng:** `.claude/commands/prompt-tao-tai-lieu-upgrade-fix.prompt.md`

- Thực hiện đủ B1→B6 của prompt tài liệu; mục **0. Prompt gốc** = nội dung task + mô tả bổ sung; tài liệu đặt tại `{portal}/docs/Nang-cap/nc-{tinh-nang}-{yyyy-mm-dd}.md`
- Kết thúc: `runSubagent("review-tai-lieu-giai-phap", ...)` → tài liệu phải đạt `✅ APPROVED` — **chưa APPROVED → KHÔNG code, báo user**

---

## B3 — 💻 GĐ2: Triển Khai Code

> **Áp dụng:** `.claude/commands/prompt-code-tu-tai-lieu.prompt.md`

- Đọc tài liệu (cần APPROVED) → load skills chỉ định → code theo thứ tự `types → services → hooks → components → dialogs → pages → route → menu`, **không thêm ngoài tài liệu**
- Sau mỗi nhóm file: `get_errors` = 0 mới tiếp tục
- Test UI Playwright theo tài liệu (skill `test-ui` / `test-field-update`)

---

## B4 — ✅ GĐ3: Review Sau Code

> **Áp dụng:** `.claude/commands/prompt-review-sau-code.prompt.md`

- Chạy `check-for-skill/check-all.cjs` (tĩnh) + `check-for-runtime/runtime-check.cjs` (runtime) + review thủ công (API mapping, UI layout, routes & menu, validate, TypeScript)
- Còn critical → **quay lại B3 sửa → chạy lại** đến khi PASS
- Commit/push **đúng repo git của portal** (xem mục lục) — ≥ 5 commit thì push

---

## B5 — 🏁 Đóng Task

- `mcp_hub-mcp_inbox-completed`: `taskId` + `result` (đường dẫn tài liệu, files tạo/sửa, kết quả check, commit hash)
- Là bug → đóng theo luồng `bug-check` (sau khi FE verify OK)

---

## Tổng Kết

```
✅ Task ID: [id] | Portal: [portal] | Chức năng: [chức năng]
✅ GĐ1 Tài liệu: [đường dẫn — APPROVED]
✅ GĐ2 Code: [danh sách file chính]
✅ GĐ3 Review: check-all [PASS/FAIL] | runtime-check [PASS/FAIL]
✅ Commit: [hash] | Push: [N] | Task: [đã đóng]
```
