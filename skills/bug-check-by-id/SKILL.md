---
name: bug-check-by-id
description: "Phân tích 1 bug cụ thể theo bug ID (không qua hàng đợi, không giới hạn Backend/Frontend). Dùng khi: có bug ID cụ thể từ user/notification/link, cần phân tích nhanh 1 bug, kiểm tra bug theo ID, xác định nguyên nhân + đề xuất hướng xử lý cho 1 bug bất kỳ."
---

# Phân tích Bug theo ID (không qua hàng đợi)

> Dùng khi đã biết chính xác bug ID cần xử lý (user cung cấp trực tiếp, từ link, hoặc từ context) — bỏ qua cơ chế lấy bug theo hàng đợi (`bug-check agentType=...`). Không giới hạn phạm vi phân tích theo Backend hay Frontend — bug có thể do BE, FE Web, FE App, hoặc phối hợp nhiều phía.

---

## Khi nào dùng skill này
- User cung cấp thẳng 1 bug ID cụ thể (không phải "lấy bug tiếp theo trong hàng đợi")
- Cần phân tích nhanh 1 bug bất kỳ mà không cần tuân theo thứ tự cũ nhất trước / theo agentType
- Yêu cầu rõ: "kiểm tra bug \<id\>", "phân tích bug \<id\>", "bug \<id\> lỗi gì"

---

## Khác biệt so với skill `bug-check`

| | `bug-check` | `bug-check-by-id` |
|---|---|---|
| Input | `agentType` (Backend/FrontendWeb/FrontendApp) | bug ID cụ thể |
| Lấy bug | Hàng đợi — bug cũ nhất theo agentType, **tự set `InProgress`** | `bug-detail` — **read-only**, KHÔNG đổi status |
| Phạm vi phân tích | Mặc định vai trò BE Agent, giả định lỗi Backend trước | Không giả định trước — kiểm tra cả FE lẫn BE tùy bug |
| Output | Phân tích + **tự động** gọi tool ghi nhận kết luận | Chỉ **PHÂN TÍCH + ĐỀ XUẤT phương án** — dừng lại chờ xác nhận rồi mới ghi nhận |

⚠️ **Lưu ý rút ra từ thực tế**: `bug-reply` / `bug-need-confirm` / `bug-need-info` có thể báo lỗi hệ thống chung (`"Có lỗi xảy ra trong hệ thống"`, không đổi status) nếu bug chưa ở trạng thái `InProgress` do agent hiện tại claim qua `bug-check`, hoặc bug đã được gán thủ công cho một người cụ thể (AssigneeId khác). Vì vậy skill này **mặc định KHÔNG tự gọi các tool ghi nhận kết luận** — chỉ phân tích và đề xuất, để user xác nhận trước khi thực thi.

---

## Quy trình

### Bước 1 — Lấy thông tin bug (read-only)
```
bug-detail bugId=<id>
```
- Không đổi status — an toàn để tra cứu bất kỳ lúc nào, kể cả bug đã xử lý xong hoặc đang thuộc người khác.
- Lấy đủ: `Title`, `Description`, `AttachmentUrls`, `Status`, `ScreenUrl`, `ProjectCode`, và toàn bộ `replies` (lịch sử xử lý trước đó).
- Nếu `ReplyCount >= 5` → dừng phân tích sâu, cảnh báo user: bug đã vượt giới hạn 5 vòng reply theo quy trình chuẩn, nên chuyển QaManager thay vì tiếp tục.

### Bước 2 — Thu thập bằng chứng
- Có `AttachmentUrls` (ảnh chụp) → tải về scratchpad (curl/PowerShell) rồi xem bằng `Read` trước khi kết luận — không suy đoán khi chưa xem ảnh.
- Có `ScreenUrl` → xác định đúng màn hình/module bị ảnh hưởng.
- Xác định project bị ảnh hưởng qua `ProjectCode`:
  - Backend đã clone local (`sasuco-accounting`, `sasuco-admin`, `sasuco-invoice`, `sasuco-kiemthu`, `sasuco-taisan`) → đọc `CLAUDE.md` riêng của project đó trước.
  - Frontend (Sasuco-web) → xác định đúng module trong `src/modules/<AppName>` (vd `InvoiceApp`), dùng đường dẫn user cung cấp nếu có.

### Bước 3 — Phân tích nguyên nhân (không giới hạn BE/FE)
- Backend (C#/.NET trong workspace này): tra code theo skill [`xac-dinh-codebase`](../../.github/skills/xac-dinh-codebase/SKILL.md) → dùng MCP `codebase-jdx` (`search_graph`, `search_code`, `get_code_snippet`, `trace_path`...), **không** dùng `Grep`/`Read` để khám phá.
- Frontend (Sasuco-web hoặc app khác ngoài phạm vi index `codebase-jdx`): dùng `Glob`/`Grep`/`Read` bình thường.
- Phân loại (chỉ để đề xuất phương án — KHÔNG bắt buộc phải quy về Backend):

| Loại | Dấu hiệu |
|------|---------|
| `BackendError` | API trả sai data, lỗi 500, thiếu field, sai logic nghiệp vụ |
| `ClientError` | API đúng nhưng FE hiển thị/tính toán/layout/gọi sai endpoint |
| `NeedMoreInfo` | Không đủ info (thiếu ảnh, log, steps to reproduce) |
| Phối hợp BE+FE | Nêu rõ CẢ hai phần cần sửa và thứ tự phụ thuộc (vd: BE cần bổ sung field trước, FE mới có dữ liệu để hiển thị đúng) |

### Bước 4 — Đề xuất phương án (dừng lại ở đây, KHÔNG tự thực thi)
Trình bày cho user:
- Nguyên nhân gốc (root cause), trích dẫn cụ thể `file:line`
- Mức độ nếu là Backend (Minor/Major theo tiêu chí của `bug-check`)
- Đề xuất hướng xử lý: tự sửa ngay (Minor, đúng phạm vi sẵn có) / cần xác nhận kiến trúc (Major) / chuyển FE (ClientError) / cần bổ sung info (NeedMoreInfo) / cần sửa cả 2 phía
- Hỏi user: có xác nhận gọi tool ghi nhận kết luận tương ứng hay không, và có xác nhận cho sửa code luôn hay không (theo nguyên tắc chung: không sửa code khi chưa xác nhận)

### Bước 5 — Ghi nhận (chỉ khi user xác nhận)
- User xác nhận → gọi đúng tool tương ứng (`bug-reply` Fixed/ClientError, `bug-need-confirm`, hoặc `bug-need-info`), dùng mẫu nội dung `content` giống `bug-check/SKILL.md` (phân loại lỗi, nguyên nhân, hướng sửa/chuyển).
- Nếu tool báo lỗi hệ thống chung (không đổi status) → khả năng cao bug chưa `InProgress` dưới agent hiện tại hoặc đã gán cho người khác. Báo lại nguyên văn lỗi cho user, **KHÔNG** tự ý gọi `bug-check agentType=...` lặp lại để "rút" bug này ra hàng đợi — hành động đó có side-effect claim nhầm các bug khác đi qua vào `InProgress`. Hỏi user hướng xử lý tiếp (vd: xử lý thủ công trên hệ thống KiemThu, hoặc chấp nhận rủi ro cho bug-check dequeue).

---

## Nguyên tắc bắt buộc
- Không tự sửa code khi chưa được xác nhận.
- Không gọi `bug-check agentType=...` trong skill này — đó là cơ chế hàng đợi riêng của skill `bug-check`, không phù hợp khi đã có ID cụ thể.
- Không lặp lại gọi tool ghi nhận nhiều lần khi đã gặp lỗi hệ thống — dừng lại và hỏi user thay vì đoán mò.
- Trả lời bằng tiếng Việt, chú giải nguyên nhân kỹ thuật kèm `file:line` cụ thể.
