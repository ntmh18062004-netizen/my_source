---
name: xac-dinh-codebase
description: "Xác định loại thực thể code (Route/Function/Method/Class/Module/File/Channel/Interface/Variable) từ mô tả người dùng và chọn đúng bộ MCP tools để tra cứu — tối ưu token, tránh gọi thừa. Dùng khi: tìm code, tra cứu symbol, tìm route, tìm function, tìm class, tìm file, trace dependency, khám phá codebase qua MCP Codebase-memory-mcp."
---

# Xác định Entity & Chọn MCP Tool (Compact)

> Ref: [`mcp-tools.md`](../../docs/giai-phap-thuat-toan/mcp-tools.md) · [`quan-he-csdl.md`](../../docs/giai-phap-thuat-toan/quan-he-csdl.md)

---

## Nguyên tắc cứng

1. **Xác định project từ bảng Bước 0 → gọi `project="..."`** — KHÔNG gọi `list_projects` trừ khi project lạ.
2. **Luôn: Xác định entity type → gọi `search_graph` với `label` tương ứng** (không gọi mù không label)
3. **Tối đa 2 tool / câu hỏi** (1 chính + 1 bổ trợ). Quá 2 → đang lãng phí.
4. **Không `get_code_snippet` trước `search_graph`** — chưa có `qualified_name` thì không đọc code
5. **Không `search_code` khi đã biết tên symbol** — đó là việc của `search_graph`

---

## Bước 0: Xác định Project (trước khi gọi MCP tool)

### Danh sách project đã index (hardcoded — KHÔNG gọi `list_projects`)

| Mã project MCP | Thư mục | Tên nghiệp vụ / Từ khóa nhận diện |
|---------------|---------|----------------------------------|
| `sasuco-core` | `sasuco-core/` | ⚠️ CHỈ THAM KHẢO — mỗi service đã tự phát triển Share/Infrastructure riêng, không dùng chung runtime. Code trong đây không còn là code thật đang chạy. |
| `sasuco-sso` | `sasuco-sso/` | SSO, SsoApi, xác thực, đăng nhập, auth, login, token, JWT |
| `sasuco-admin` | `sasuco-admin/` | AdminApi, admin, quản trị, cấu hình hệ thống, danh mục |
| `sasuco-partner` | `sasuco-partner/` | PartnerApi, partner, đối tác, portal |
| `sasuco-invoice` | `sasuco-invoice/` | InvoiceApi, InvoiceGate, hóa đơn, invoice, gate |
| `sasuco-accounting` | `sasuco-accounting/` | KetoanApi, kế toán, accounting, tài khoản ngân hàng |
| `sasuco-bhxh` | `sasuco-bhxh/` | BhxhApi, BHXH, bảo hiểm xã hội, bảo hiểm |
| `sasuco-crm` | `sasuco-crm/` | CrmApi, CRM, khách hàng, customer |
| `sasuco-kiemthu` | `sasuco-kiemthu/` | KiemThuApi, kiểm thử, testing, bug, test |
| `sasuco-syncMongo2Clickhouse` | `sasuco-syncMongo2Clickhouse/` | SyncMongoCHApi, sync, đồng bộ MongoDB→ClickHouse, buffer queue, SyncQueue |
| `Sasuco` | _(root workspace)_ | Toàn bộ workspace (dùng khi cần cross-project) |
| ⛔ `sasuco-taisan` | `sasuco-taisan/` | Chưa index — cần index khi có nhu cầu |
| ⛔ `sasuco-baseindex` | `sasuco-baseindex/` | CHỈ THAM KHẢO — không dùng cho dự án thật. Danh mục đã phân tán về AdminApi, PartnerApi và các Domain Service. |

### Quy tắc chọn project

1. **Xác định project từ ngữ cảnh câu hỏi** — dùng bảng trên để map từ khóa nghiệp vụ → mã project MCP.
2. **Không rõ project** → dùng `Sasuco` (cross-project toàn workspace) để tìm trước, rồi thu hẹp.
3. **KHÔNG gọi `mcp__codebase-jdx__list_projects`** trừ khi:
   - Câu hỏi đề cập đến project **không có trong bảng trên**.
   - Kết quả `search_graph` trả về 0, và nghi ngờ project chưa được index.
4. Luôn truyền `project="<mã>"` vào mọi MCP tool (`search_graph`, `get_architecture`, `trace_path`, v.v.).

---

## Bước 1: Nhận diện Entity (dấu hiệu → label)

| Dấu hiệu trong câu hỏi | Label |
|-----------------------|-------|
| URL path (`/api/...`), HTTP method, "endpoint", "route", "API" | `Route` |
| `Class.Method`, "method", "phương thức", "hàm trong class" | `Method` |
| "function", "func", "hàm" (đứng riêng, không gắn class) | `Function` |
| "class", "lớp", "entity", "model", "DTO", "service", "repository" | `Class` |
| "interface", "contract", tiền tố `I...` | `Interface` |
| "package", "namespace", "module", "thư viện" | `Module` |
| Đuôi file (`.cs`, `.go`, `.ts`), "file", "tập tin" | `File` |
| "channel", "event", "pub/sub", "emit", "listen", "kênh" | `Channel` |
| "variable", "constant", "config", "setting", "biến" | _(không label)_ |
| Mô tả chung chung, chỉ từ khóa nghiệp vụ | _(không label)_ |

**Decision tree:** URL/HTTP? → `Route`. `A.B`? → `Method`. "interface"/"I..."? → `Interface`. Đuôi file? → `File`. "channel"/"event"? → `Channel`. "class"/"entity"? → `Class`. "package"/"namespace"? → `Module`. "function"/"hàm"? → `Function`. Còn lại → không label.

---

## Bước 2: Chọn tool

### 2.1 Tool chính — luôn `search_graph`

| Entity | Gọi |
|--------|-----|
| Route | `search_graph(label="Route", query="...")` |
| Method | `search_graph(label="Method", query="...")` |
| Function | `search_graph(label="Function", query="...")` |
| Class | `search_graph(label="Class", query="...")` |
| Interface | `search_graph(label="Interface", query="...")` |
| Module | `search_graph(label="Module", query="...")` |
| File | `search_graph(label="File", query="...")` |
| Channel | `search_graph(label="Channel", query="...")` |
| Variable / Ko rõ | `search_graph(query="...")` _(không label)_ |

### 2.2 `query` vs `name_pattern`

- Biết **tên chính xác** → `name_pattern=".*TenChinhXac.*"`
- Biết **một phần tên** → `name_pattern=".*keyword1.*keyword2.*"`
- **Mô tả tự nhiên** → `query="từ khóa tiếng Việt"`
- **Kết hợp** → `query` + `semantic_query=[...]`

### 2.3 Tool bổ trợ (CHỈ sau khi có kết quả)

| Khi có | Gọi thêm | Để |
|--------|---------|----|
| `qualified_name` | `get_code_snippet` | Đọc source |
| Route / Channel node | `trace_path(mode="cross_service")` | Cross-service links |
| Method / Function node | `trace_path(mode="calls", depth=2)` | Call chain |
| Class / Interface node | `query_graph` (INHERITS/IMPLEMENTS) | Kế thừa |
| Nhiều node cùng module | `get_architecture` | Tổng quan |

### 2.4 Khi nào `search_code` thay `search_graph`

- Tìm **pattern text thô**: comment, string literal, error message, `TODO|FIXME`
- Tìm tất cả file chứa 1 import → `search_code(mode="files")`
- **KHÔNG dùng `search_code` khi đã biết tên symbol** → đó là việc của `search_graph`

---

## Bước 3: Xử lý kết quả

- **0 kết quả**: bỏ `label` → thử lại. Vẫn 0 → `name_pattern`. Vẫn 0 → `search_code`. Vẫn 0 → kiểm tra project có trong bảng Bước 0 không. Nếu không → gọi `list_projects` một lần để cập nhật.
- **>10 kết quả**: KHÔNG phân trang. Thu hẹp: thêm `label`, `file_pattern`, `min_degree`, hoặc chuyển sang `name_pattern`.
- **1-10 kết quả**: đọc, chọn node phù hợp, gọi bổ trợ nếu cần.

---

## Bảng tra nhanh (đầy đủ)

| Entity | Label | Tool chính | Bổ trợ | Edge trace |
|--------|-------|-----------|--------|------------|
| Route | `Route` | `search_graph` | `trace_path(cross)` | HANDLES, HTTP_CALLS, CROSS_HTTP_CALLS |
| Method | `Method` | `search_graph` | `trace_path(calls)` | CALLS, DEFINES |
| Function | `Function` | `search_graph` | `trace_path(data_flow)` | CALLS, DATA_FLOWS |
| Class | `Class` | `search_graph` | `query_graph` | INHERITS, IMPLEMENTS |
| Interface | `Interface` | `search_graph` | `query_graph` | IMPLEMENTS |
| Module | `Module` | `search_graph` | `get_architecture` | IMPORTS |
| File | `File` | `search_graph` | `search_code(files)` | DEFINES, IMPORTS |
| Channel | `Channel` | `search_graph` | `trace_path(cross)` | EMITS, LISTENS_ON, CROSS_CHANNEL |
| Variable | _(none)_ | `search_graph` | `search_code` | READS, WRITES |
| Ko rõ | _(none)_ | `search_graph` | `search_code` | — |

---

## Token Optimization Checklist

- ✅ Xác định project từ bảng Bước 0, KHÔNG gọi `list_projects` trừ khi project lạ
- ✅ Luôn dùng `label` khi đã xác định entity → giảm 50-80% noise
- ✅ Dùng `name_pattern` khi biết chính xác tên → kết quả gọn, ít token
- ✅ `include_neighbors=true` khi `get_code_snippet` → tiết kiệm 1 `trace_path`
- ✅ `query_graph` cho thống kê (COUNT, GROUP BY) thay vì `search_graph`
- ❌ Không gọi `search_graph` không label khi đã biết entity type
- ❌ Không gọi ≥3 tool cho 1 câu hỏi
- ❌ Không phân trang — thu hẹp query thay vì offset
- ❌ Không `search_code` để tìm symbol definition
- ❌ Không gọi `list_projects` khi project đã có trong bảng Bước 0
