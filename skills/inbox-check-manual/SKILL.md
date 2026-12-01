---
name: inbox-check-manual
description: "Quản lý inbox task agent (phối hợp user). Dùng khi: kiểm tra/tạo/đóng/hủy/xem task inbox, phân công agent."
---

# Quản lý Agent Task Inbox — 5 Tools MCP

## Tổng quan

| Tool | Chức năng | Input chính |
|------|-----------|-------------|
| `inbox-check` | Lấy danh sách task Pending của agent | `agentType`, `projectCodes?` |
| `inbox-create` | Tạo task phân công cho agent khác | `projectCode`, `agentType`, `title` |
| `inbox-completed` | Đóng task + ghi kết quả | `taskId`, `result` |
| `inbox-cancel` | Hủy task (chỉ Pending/InProgress) | `taskId`, `cancelReason` |
| `inbox-detail` | Xem chi tiết task | `taskId` |

---

## Chi tiết từng tool

### `inbox-check`
```json
{ "agentType": 0, "projectCodes": ["INVOICE", "SSO"] }
```
- `agentType`: mã số AgentRoleType (bắt buộc)
- `projectCodes`: mảng mã project HOA (tùy chọn, bỏ qua = tất cả)

### `inbox-create`
```json
{ "projectCode": "INVOICE", "agentType": 1, "title": "...", "description": "...", "priority": "High" }
```
- `projectCode` (bắt buộc), `agentType` (bắt buộc), `title` (bắt buộc)
- `description` (tùy chọn), `priority`: `Low`/`Normal`(mặc định)/`High`

### `inbox-completed`
```json
{ "taskId": "67890abc", "result": "Đã làm X, file Y, build OK." }
```

### `inbox-cancel`
```json
{ "taskId": "67890abc", "cancelReason": "Không còn cần thiết" }
```
> Chỉ hủy được Pending hoặc InProgress

### `inbox-detail`
```json
{ "taskId": "67890abc" }
```

---

## Enum

### AgentRoleType (truyền MÃ SỐ, không truyền chuỗi)
| 0=Backend | 1=FrontendWeb | 2=FrontendApp | 3=QA | 4=DocWriter |

### TaskPriority: `Low` | `Normal`(mặc định) | `High`
### TaskInboxStatus: `Pending` → `InProgress` → `Done` / `Cancelled`

---

## Workflow

**Hoàn thành task:** `inbox-check` → `inbox-detail` → thực hiện → `inbox-completed`

**Hủy task:** `inbox-check` → phân tích không phù hợp → `inbox-cancel`

## Checklist BE Agent

**Trước khi tạo task cho agent khác:**
- [ ] `AgentRoleType` đúng với agent sẽ xử lý
- [ ] `ProjectCode` đã có trong hệ thống
- [ ] `Title` ngắn gọn (< 100 ký tự), rõ ràng hành động
- [ ] `Description` đủ chi tiết để agent hiểu và thực thi mà không cần hỏi thêm
- [ ] `Priority` = High chỉ khi thực sự cấp bách

**Trước khi đóng task:**
- [ ] Đã hoàn thành đầy đủ yêu cầu trong task
- [ ] `Result` mô tả rõ những gì đã làm (PR nào, commit nào, file nào...)
- [ ] Nếu chưa xong hết → dùng `report-task-progress` thay vì `inbox-completed`

**Trước khi hủy task:**
- [ ] Task thực sự không còn cần thiết (không phải vì khó làm)
- [ ] `CancelReason` giải thích rõ lý do (để người tạo task hiểu)
