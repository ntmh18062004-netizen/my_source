---
name: inbox-to-be
description: 'Gửi inbox task cho Backend (BE) kèm thông tin API của trang hiện tại. Dùng khi: cần báo BE về API của một màn hình, gửi yêu cầu cho BE kèm danh sách endpoint, thông báo cho BE về thay đổi cần hỗ trợ từ API. Tự động tìm service + API endpoint từ trang người dùng chỉ định.'
---

# Inbox To BE — Gửi Yêu Cầu Cho Backend

> **Mục tiêu:** Từ tên trang hoặc URL hiện tại → tự động tìm các service & API endpoint liên quan → soạn inbox gửi BE với đầy đủ context.
>
> **Kế thừa:** Skill này bổ trợ cho `inbox-check` (xử lý task được giao). `inbox-to-be` dùng để **tạo** task gửi cho BE, trong khi `inbox-check` dùng để **nhận và xử lý** task từ người khác.

---

## 🧭 Vị Trí Trong Hệ Thống Inbox

```
FE Agent                           BE Agent
   │                                  │
   ├─ inbox-to-be (skill này) ──────→│  tạo task cho BE
   │  └─ inbox-create                │
   │                                  │
   ├─ inbox-check ←──────────────────│  nhận task từ BE
   │  ├─ inbox-detail                │
   │  ├─ report-task-progress        │
   │  └─ inbox-completed             │
   │                                  │
   ├─ question-check ←──────────────→│  hỏi/đáp kỹ thuật
   └─ bug-check ←───────────────────→│  bug report
```

---

## 🔢 AgentType Enum

| Giá trị | Tên | Vai trò |
|---------|-----|---------|
| `0` | **Backend** | ← **Đích gửi của skill này** |
| `1` | FrontendWeb | Chúng ta |
| `2` | FrontendApp | Mobile App |
| `3` | QA | Kiểm thử |
| `4` | DocWriter | Viết tài liệu |

---

## ⚠️ QUY TẮC BẮT BUỘC

1. **LUÔN hiển thị bản nháp (draft) để user review TRƯỚC KHI gửi** — không tự động gửi
2. **Chỉ gửi sau khi user xác nhận** nội dung inbox
3. Nếu không xác định được trang → hỏi user
4. **Không dùng lời chào/lời cảm ơn** trong nội dung inbox — vào thẳng vấn đề, giọng văn kỹ thuật:
   - ❌ `"Hi BE team,"` `"Cảm ơn!"` `"Xin chào"` `"Thanks"`
   - ✅ Mở đầu: `"FE đang làm..."` / `"[Portal] > [PageLabel]"` / mô tả trực tiếp
   - ✅ Kết thúc: yêu cầu cụ thể, không thêm lời cảm ơn

---

## Quy Trình

### Bước 1: Xác Định Trang

Người dùng có thể cung cấp:

| Cách | Ví dụ | Cách xác định |
|------|-------|---------------|
| **URL hash** | `#/admin/accounts/customers` | Dùng trực tiếp với `lookup-feature.cjs --url=` |
| **Tên trang** | "KhachHang", "Khách hàng", "Phiếu thu" | grep_search trong `project-index.ndjson` → lookup-feature |
| **Màn hình hiện tại** | "trang hiện tại", "màn hình này" | Hỏi user cung cấp URL hoặc tên trang |
| **Tên pageId** | `customer-user` | lookup-feature trực tiếp |

```bash
# Tìm bằng tên
grep_search(query="<tên người dùng nói>", includePattern=".claude/skills/xac-dinh-pham-vi/generated/project-index.ndjson", isRegexp=false)

# Sau khi có portal + pageId → lookup chi tiết
node .claude/skills/xac-dinh-pham-vi/scripts/lookup-feature.cjs --portal=<p> --pageId=<id>

# Hoặc nếu biết URL
node .claude/skills/xac-dinh-pham-vi/scripts/lookup-feature.cjs --url=<url>
```

### Bước 2: Đọc Chi Tiết API Từ Service Files

Sau khi có danh sách `files.services[]` và `apiEndpoints` từ lookup-feature:

1. **Đọc từng service file** trong `files.services[]`
2. **Trích xuất thông tin chi tiết** mỗi endpoint:
   - HTTP Method (`GET`, `POST`, `PUT`, `DELETE`)
   - Full path (từ `buildApiUrl` / `buildAdminApiUrl` / `buildBaseIndexApiUrl`)
   - Mô tả (từ JSDoc comment)
   - Tham số (từ type parameter trong generic)

**Pattern cần tìm trong service file:**

```typescript
// Pattern 1: BASE_PATH
private static readonly BASE_PATH = '/api/admin/xxx'

// Pattern 2: Endpoint với method + path + JSDoc
/**
 * Mô tả tiếng Việt
 * POST /api/admin/xxx/endpoint
 */
static async methodName(data: RequestType): Promise<ApiResponse<ResponseType>> {
  const url = buildAdminApiUrl(`${this.BASE_PATH}/endpoint`)
  const response = await apiCall(url, {
    method: 'POST',        // ← HTTP method
    body: JSON.stringify(data),
  })
  return response.json()
}

// Pattern 3: GET với params
static async getList(params: QueryParams): Promise<ApiResponse<PagingInfo<Item>>> {
  const url = buildAdminApiUrlWithParams(`${this.BASE_PATH}/list`, params)
  const response = await apiCall(url, { method: 'GET' })
  return response.json()
}
```

### Bước 3: Soạn Nội Dung Inbox

Tổng hợp thành bản nháp với format:

```markdown
## 📋 Yêu cầu từ Frontend — [Portal] > [TopMenu] > [PageLabel]

**Trang:** [PageLabel] (`[pageId]`)
**URL:** `#[url]`
**Portal:** [portalLabel]

---

### 🔌 Danh sách Service Files

| # | Service File | Số endpoint |
|---|-------------|-------------|
| 1 | `services/XxxApiService.ts` | N |

---

### 🌐 Chi Tiết API Endpoints

#### Service: `XxxApiService.ts`
> BASE_PATH: `/api/admin/xxx`

| # | Method | Endpoint | Mô tả | Request Type | Response Type |
|---|--------|----------|-------|-------------|---------------|
| 1 | GET | `/api/admin/xxx/list` | Lấy danh sách | `QueryParams` | `PagingInfo<Item>` |
| 2 | POST | `/api/admin/xxx/create` | Tạo mới | `CreateRequest` | `Item` |
| 3 | PUT | `/api/admin/xxx/update` | Cập nhật | `UpdateRequest` | `Item` |
| 4 | DELETE | `/api/admin/xxx/delete` | Xóa | `DeleteRequest` | `{}` |

---

### 📌 Yêu cầu / Ghi chú

> (Người dùng sẽ bổ sung yêu cầu cụ thể ở đây, hoặc agent điền dựa trên mô tả)

[Nội dung yêu cầu từ user]
```

### Bước 4: Hiển Thị Bản Nháp & Chờ Xác Nhận

- **Hiển thị toàn bộ nội dung inbox** dưới dạng Markdown
- Hỏi user: "Bản nháp trên đã OK chưa? Có cần sửa gì không?"
- Đợi user xác nhận TRƯỚC KHI gửi

### Bước 5: Gửi Inbox

Sau khi user xác nhận, gọi MCP tool:

```
mcp_hub-mcp_inbox-create
  projectCode: <xác định từ portal>
  agentType:   0                  ← Backend
  title:       "[Portal] > [PageLabel] — [mô tả ngắn]"
  description: "<nội dung đã duyệt>"
  priority:    "Normal"
```

---

## 🔧 Toàn Bộ MCP Tools — Inbox (Tham Khảo)

> Skill này chỉ dùng `inbox-create`. Các tool còn lại được `inbox-check` sử dụng khi nhận task.

```
# Tạo task mới — ĐÂY LÀ TOOL CHÍNH của skill này
mcp_hub-mcp_inbox-create
  projectCode: string    ← xác định từ portal (bảng mapping bên dưới)
  agentType:   0         ← Backend
  title:       string    ← "[Portal] > [PageLabel] — [mô tả ngắn]"
  description: string    ← nội dung đã user duyệt
  priority:    string    ← "Low" | "Normal" | "High" (mặc định Normal)

# Kiểm tra task Pending (dùng trong inbox-check)
mcp_hub-mcp_inbox-check
  agentType: 1           ← FrontendWeb

# Xem chi tiết task
mcp_hub-mcp_inbox-detail
  taskId: string

# Báo cáo tiến độ (→ InProgress)
mcp_hub-mcp_report-task-progress
  taskId:       string
  progressNote: string

# Đánh dấu hoàn thành
mcp_hub-mcp_inbox-completed
  taskId: string
  result: string

# Hủy task
mcp_hub-mcp_inbox-cancel
  taskId:       string
  cancelReason: string
```

---

## Bảng Mapping Portal → ProjectCode

| Portal | projectCode |
|--------|-------------|
| `business` | `INVOICE` |
| `admin` | `INVOICE` |
| `partner` | `INVOICE` |
| `ketoanhkd` | `KETOAN_HKD` |
| `baseindex` | `BASE_INDEX` |
| `sso` | `SSO` |
| `taisan` | `TAI_SAN` |
| `crm` | `CRM` |
| `kiemthu` | `INVOICE` |

> Nếu không chắc chắn → hỏi user projectCode nào.

---

## Ví Dụ Cụ Thể

### User nói: "inbox to BE về trang Khách hàng"

```
B1: grep_search "khách hàng" → tìm thấy customer-user (admin)
B2: lookup-feature --portal=admin --pageId=customer-user
    → Service files: services/CustomerUserApiService.ts, services/ServicePaymentApiService.ts
    → API endpoints: users/owners, admin/service-payment/purchase, ...
B3: Đọc từng service file → trích xuất chi tiết method, path, mô tả
B4: Soạn draft → hiển thị cho user
B5: User OK → gửi inbox với projectCode=INVOICE, agentType=0
```

---

## Lưu Ý

- **Nếu không tìm thấy service file** trong feature directory → báo user: "Trang này không có service file riêng, có thể dùng shared service hoặc API chưa được khai báo."
- **Nếu user muốn gửi thêm yêu cầu cụ thể** → bổ sung vào phần `📌 Yêu cầu / Ghi chú` trong nội dung inbox
- **Nếu user không chỉ định trang** → hỏi: "Bạn muốn inbox về trang nào? (URL / tên trang / pageId)"
- **Priority mặc định là `Normal`** — user có thể yêu cầu `High` nếu cần gấp
