---
description: Giai đoạn 1 — Thu thập thông tin, soạn tài liệu giải pháp nâng cấp/fix lỗi. Đầu vào: mô tả, bug report, hoặc inbox task. Kết thúc: tài liệu đã review + approve, sẵn sàng cho Giai đoạn 2.
---

# Giai Đoạn 1 — Tạo Tài Liệu Giải Pháp

> Kết thúc: **1 file tài liệu đã review + approve**, đầu vào cho `prompt-code-tu-tai-lieu`.

---

## B1 — Thu Thập Thông Tin

### Luồng A — Từ mô tả / endpoint

1. Load `doc-check` → `mcp_hub-mcp_doc-get-projects-list` (nếu chưa biết projectCode)
2. Tìm endpoint: `mcp_hub-mcp_doc-search-api-docs` hoặc `mcp_hub-mcp_doc-get-by-endpoint`
3. Lấy đặc tả: `mcp_hub-mcp_doc-get-endpoint` hoặc `mcp_hub-mcp_doc-get-by-id`
4. Kiểm tra thay đổi: `mcp_hub-mcp_doc-get-changes`

### Luồng B — Từ Inbox Task

1. Load `inbox-check` → `mcp_hub-mcp_inbox-check` → `mcp_hub-mcp_inbox-detail`
2. Từ task → xác định endpoint → load `doc-check` → tra cứu đặc tả

### Luồng C — Từ Bug Report

1. Load `bug-check` → `mcp_hub-mcp_bug-detail` (bugId từ user)
2. Phân tích mô tả bug, steps, expected vs actual
3. Nếu liên quan API → load `doc-check` → tra cứu endpoint
4. Nếu thuần FE → ghi rõ file/component lỗi + nguyên nhân

**Kết quả B1:** Danh sách endpoint + request/response schema, mô tả vấn đề, thay đổi BE (nếu có), task/bug ID.

---

### ⚠️ Kiểm Tra Tính Hợp Lệ

> **🔍 BẮT BUỘC dùng codebase-memory-mcp** — `search_graph`, `trace_path`, `get_architecture` — để đối chiếu với codebase thực tế trước khi tiếp tục. **🚫 CẤM dùng `grep_search`, `file_search`, `semantic_search`, `vscode_listCodeUsages`.**

**BẮT BUỘC** đối chiếu với codebase trước khi tiếp tục:

| Dấu hiệu | Ví dụ |
|----------|-------|
| Mâu thuẫn kiến trúc | Yêu cầu gọi API từ component |
| Xung đột tính năng | Thay đổi behavior đang dùng nhiều nơi |
| Logic nghiệp vụ sai | Quy trình trạng thái không hợp lệ |
| Mô tả mâu thuẫn | Expected result ≠ đặc tả API |
| Phạm vi không rõ | Sửa shared component ảnh hưởng module khác |

**Nếu phát hiện → DỪNG**, báo user:

```
🛑 PHÁT HIỆN VẤN ĐỀ — CẦN XÁC NHẬN

Vấn đề: [mô tả]
Chi tiết: Yêu cầu/bug nói [...] | Code hiện tại: [...] | Mâu thuẫn: [...]
Phương án: A. [...] B. [...] C. [...]
→ Chọn phương án hoặc cung cấp thêm thông tin.
```

Chỉ tiếp tục sau khi user xác nhận.

---

## B2 — Xác Định Vị Trí Tài Liệu

| Portal | Thư mục |
|--------|---------|
| Business | `src/modules/InvoiceApp/` |
| Admin | `src/modules/AdminApp/` |
| Partner | `src/modules/PartnerApp/` |
| KetoanHKD | `src/modules/KetoanApp/` |
| SsoApp | `src/modules/SsoApp/` |
| KetoanApp | `src/modules/KetoanApp/` |
| KiemThuApp | `src/modules/KiemThuApp/` |

Tạo file: `{portal}/docs/Nang-cap/nc-{tinh-nang}-{yyyy-mm-dd}.md`

---

## B3 — Xác Định Thư Mục Triển Khai

1. Dùng `search_graph` / `get_architecture` (codebase-memory-mcp) tra cứu thư mục feature liên quan — **không dùng `file_search`, `list_dir`**
2. **Đã có** → ghi đường dẫn hiện tại, không hỏi
3. **Chưa có** → hỏi: đường dẫn + shortName + portal. Chờ user trả lời.

---

## B4 — Xác Định Menu

- Tính năng đã có → tự động chọn **[C] Không đổi menu**
- Tính năng mới + rõ yêu cầu → chọn [A]/[B] không hỏi
- Chưa rõ → hỏi: **[A] Tạo mới TopMenu+NavMenu / [B] Thêm item vào NavMenu có sẵn / [C] Không đổi**

---

## B5 — Load Skills & Soạn Tài Liệu

### 5.1 Load skills (BẮT BUỘC `read_file` trước)

| Công việc | Skill |
|-----------|-------|
| ApiService | `tao-apiservice` |
| API→UI | `tich-hop-api-ui` |
| Master page | `tao-ui-master-page` + `tao-ui-giao-dien` + `filter-phan-trang` |
| Dialog/Form | `tao-ui-dialog` + `tao-ui-giao-dien` |
| Sub page | `tao-ui-sub-page` + `tao-ui-giao-dien` |
| Validate | `validate-input` |
| File/class mới | `dat-ten` |
| Cấu trúc thư mục | `cau-truc-du-an` |
| Sửa file | `sua-file-an-toan` |
| Menu | `tao-layout-navmenu-topmenu` |

- Chú ý các quan điểm:
  * Không tự suy diễn.
  * Không suy nghĩ quá phức tạp, ưu tiên hướng đơn giản.
  * Tránh tác động đến các module khác, trừ khi user yêu cầu hoặc có lý do chính đáng phải thay đổi.
### 5.2 Soạn tài liệu (ghi vào file B2)

```markdown
## 0. Prompt gốc
[Dán nguyên văn câu lệnh user — không paraphrase]

## 1. Tổng quan
- Mục tiêu: [nâng cấp/fix/thêm mới] | Portal: [...] | Thư mục: [...] | shortName: [...]

## 2. Thay đổi từ BE (nếu có)
- Endpoint mới/đổi, field mới/đổi tên/xóa, status code mới

## 3. File cần xử lý
### Tạo mới
- types/{SN}.types.ts | services/{SN}ApiService.ts
- hooks/use{SN}.page.ts | hooks/use{SN}.dlg.form.ts
- dialogs/{SN}Dialog.tsx | pages/{SN}Page.tsx
### Sửa
- [file] — [mô tả]

## 4. Ánh xạ Request/Response → Types FE
[Field từ BE → type FE]

## 5. Routes (nếu có)
- path: [...] | component: [...]

## 6. Menu (nếu B4 là A/B)
- TopMenu: [...] | NavMenu: [...]
## 7. Thiết kế giao diện (nếu có)
- Giao diện thiết kế phải kế thừa quy định style của dự án.
- UI phải đẹp.
- UX phải thuận lợi, dễ dùng, không gây nhầm lẫn.
## 8. Checklist
- [ ] Types đủ | ApiService đủ method | Hooks tách biệt UI
- [ ] Validate client-side | Barrel index.ts | Route đúng
- [ ] Menu cập nhật (nếu cần)
```

> Mỗi endpoint BE → ApiService method + UI. Tất cả fields → type. Ghi rõ loại màn hình.

---

## ⚡ FAST PATH (sau B5)

Nếu **CẢ 3** điều kiện: (1) không tạo file mới (2) <20 dòng thay đổi (3) không đổi kiến trúc → hỏi user:

```
⚡ FAST PATH — Fix Đơn Giản
Tài liệu: [đường dẫn] | File: [danh sách] | ~X dòng
→ "ok" để áp dụng ngay / "review trước" để chạy B6
```

> KHÔNG tự code — phải chờ user xác nhận.

---

## B6 — Review Tài Liệu (Tối Đa 1 Lần)

```
runSubagent("review-tai-lieu-giai-phap", "[đường dẫn file]")
```

- Còn critical → sửa → review lại (tối đa 1 lần)
- Không còn critical → PASS (kể cả còn minor/suggestion) → dừng
- Sau 1 lần vẫn critical → báo user quyết định

---

## Tổng Kết

```
✅ Nguồn: [A/B/C] | Tài liệu: [đường dẫn] | Portal: [portal]
✅ Thư mục: [đường dẫn] | shortName: [...] | Menu: [A/B/C]
✅ Review: [số lần — PASS]
✅ → Gõ #prompt-code-tu-tai-lieu + dán đường dẫn tài liệu
```
