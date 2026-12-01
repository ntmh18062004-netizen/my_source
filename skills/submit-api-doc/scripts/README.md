# Script validate-submit.mjs

> Trình kiểm tra tài liệu API Endpoint trước khi submit lên KiemThu.
> Tuân thủ nghiêm ngặt [skill submit-api-doc](../SKILL.md).

## Yêu cầu

- **Node.js >= 18** (đã cài sẵn `v24.14.1` trên máy dev)
- **KHÔNG** dùng trong Docker build — đây là tiện ích dev cục bộ

## Cài đặt (chỉ chạy 1 lần)

```powershell
cd .claude/skills/submit-api-doc/scripts
npm install   # chỉ cần nếu thêm dependencies sau này
```

## Cách dùng

### Validate từ file JSON

```powershell
node .claude/skills/submit-api-doc/scripts/validate-submit.mjs --file path/to/endpoints.json
```

### Validate từ stdin (pipe)

```powershell
Get-Content endpoints.json | node .claude/skills/submit-api-doc/scripts/validate-submit.mjs --stdin
```

### Chế độ strict (warning cũng chặn submit)

```powershell
node .claude/skills/submit-api-doc/scripts/validate-submit.mjs --file endpoints.json --strict
```

## Input format

File JSON là mảng các endpoint object, cùng format với `doc-submit-batch-endpoints`:

```json
[
  {
    "projectCode": "TAI_SAN",
    "groupCode": "APPROVAL",
    "httpMethod": "GET",
    "routePath": "/api/taisan/v1/approvals/my-inbox",
    "controllerName": "ApprovalController",
    "actionName": "GetMyInbox",
    "title": "Inbox phiếu chờ tôi duyệt",
    "summary": "Lấy danh sách phiếu phê duyệt đang chờ user hiện tại xử lý",
    "description": "## Input\n...\n## Output\n...\n## Bảng mã lỗi\n...",
    "inputFieldCount": 2,
    "outputFieldCount": 8,
    "requiresAuth": true,
    "tags": ["approval", "inbox"],
    "keywords": ["phê duyệt", "inbox", "duyệt phiếu", "chờ duyệt", "workflow"],
    "sourceFile": "sasuco-taisan/TaiSanApi/Controllers/ApprovalController.cs"
  }
]
```

## Danh sách kiểm tra

| # | Kiểm tra | Mức độ |
|---|---------|--------|
| 1 | Tất cả required fields có mặt | ❌ Lỗi |
| 2 | `projectCode` hợp lệ | ❌ Lỗi |
| 3 | `httpMethod` hợp lệ (GET/POST/PUT/DELETE/PATCH) | ❌ Lỗi |
| 4 | `routePath` bắt đầu bằng `/` | ❌ Lỗi |
| 5 | `title` ≠ `summary` | ❌ Lỗi |
| 6 | `tags` ≥ 2 | ❌ Lỗi |
| 7 | `keywords` ≥ 5 | ❌ Lỗi |
| 8 | `inputFieldCount` khớp số dòng bảng Input | ❌ Lỗi |
| 9 | `outputFieldCount` khớp số dòng bảng Output | ❌ Lỗi |
| 10 | Không lộ `ApiResponse<T>` / `PagingInfo<T>` trong Output | ❌ Lỗi |
| 11 | Field name **camelCase** trong Output | ❌ Lỗi |
| 12 | Có section `## Bảng mã lỗi` | ❌ Lỗi |
| 13 | Bảng mã lỗi có 401, 403 | ❌ Lỗi |
| 14 | `description` đủ dài (≥ 100 ký tự) | ❌ Lỗi |
| 15 | `groupCode` viết HOA | ⚠️ Warning |
| 16 | `sourceFile` là file `.cs` | ⚠️ Warning |
| 17 | `tags` dùng tiếng Anh | ⚠️ Warning |
| 18 | `keywords` có ≥ 3 từ tiếng Việt có dấu | ⚠️ Warning |
| 19 | `keywords` không trùng `title` | ⚠️ Warning |
| 20 | `controllerName` kết thúc bằng `Controller` | ⚠️ Warning |

## Exit codes

| Code | Ý nghĩa |
|------|---------|
| 0 | ✅ Pass — sẵn sàng submit |
| 1 | ❌ Có lỗi — phải sửa trước khi submit |

## Quy trình tích hợp (Agent workflow)

```
Agent đọc code → dựng description → ghi ra file JSON tạm
    ↓
Chạy validate-submit.mjs --file temp.json
    ↓
├── PASS → gọi MCP doc-submit-batch-endpoints
└── FAIL → sửa lỗi → validate lại → mới được submit
```
