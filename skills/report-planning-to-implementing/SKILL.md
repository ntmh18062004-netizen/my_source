---
name: report-planning-to-implementing
description: "Tạo báo cáo (report) BE end-to-end từ đặc tả field tham số + field kết quả: đọc yêu cầu → lập checklist thiết kế → review thiết kế → code theo checklist → review code → submit API doc → tạo task FE. Dùng khi: làm báo cáo mới, sổ sách kế toán, report từ sổ cái/sổ phụ, thêm endpoint báo cáo, dựng form tham số + page kết quả."
---

# Tạo Báo Cáo BE: Từ Đặc Tả → Triển Khai

> Orchestrate toàn bộ vòng đời một báo cáo backend: đọc yêu cầu → thiết kế + checklist → review
> thiết kế → code → review code → submit doc → task FE. Mỗi bước có cổng kiểm soát (gate) rõ ràng,
> **không nhảy bước, không tự suy diễn khi thiếu thông tin.**

## Khi nào dùng

- Làm một **báo cáo mới** khi đã có (hoặc sắp có) 2 thứ: **danh sách field tham số** (form nhập
  điều kiện) và **danh sách field kết quả** (page hiển thị). Thường đi kèm 2 ảnh mockup: Form
  tham số + Page kết quả.
- Báo cáo đọc từ sổ cái / sổ phụ (GeneralLedger, AccountObjectLedger, InventoryLedger, TaxLedger)
  hoặc tổng hợp dữ liệu nghiệp vụ đã có.

## Không dùng khi

- Tạo CRUD nghiệp vụ mới (dùng `create-backend-api` + `create-tltk-from-spec`).
- Chỉ sửa 1 báo cáo đã có mà không đổi contract (sửa thẳng, chỉ chạy lại bước review code + verify).

---

## ⚠️ BẪY QUAN TRỌNG NHẤT — Quy ước KetoanApi khác với skill nền tảng

Các skill/agent nền tảng (`create-tltk-from-spec`, `submit-api-doc`,
`agent-review-bo-tai-lieu-thiet-ke`, `agent-review-code-implementation`) được viết cho nhóm repo
CRM/Invoice/Admin... dùng `TaxInfrastructure`/`TaxShare`, tài liệu tại `docs/phan-tich-thiet-ke/`.
**Repo `sasuco-accounting/KetoanApi` (kế toán doanh nghiệp) KHÁC hẳn** — phải dùng đúng quy ước thật
của nó, KHÔNG mù quáng theo bảng đường dẫn trong skill nền tảng:

| Hạng mục | Skill nền tảng nói | KetoanApi THỰC TẾ (dùng cái này) |
|----------|-------------------|----------------------------------|
| ApiFolder | `KetoanHKDApi` | `KetoanApi` (HKD là API riêng khác) |
| Route prefix | `api/ketoan/v1` | `api/accouting/v1` ⚠️ (giữ nguyên typo "accouting" cho khớp code hiện có) |
| Tài liệu | `docs/phan-tich-thiet-ke/` | `Docs/Tai-lieu-phan-tich/` |
| Enum | `TaxShare/Enums/` | `Share/Enums/` (trong project) |
| Document/Repo | `TaxInfrastructure/MongoDb/` | `Infrastructure/MongoDb/` (trong project) |
| DTO | `DTOs/{Module}/Requests` | `DTOs/Request/{Module}` và `DTOs/Response/{Module}` |
| Response wrapper | `ApiResponse<T>` | `ApiResponse<T>` (giống) — helper `OkResult()` trong `BaseController` |

> **Luôn xác minh đường dẫn/route/tên class bằng cách đọc code thật của module lân cận (Cash, Bank,
> Purchase) TRƯỚC khi tạo file mới. Đừng tin bảng trong skill nền tảng cho KetoanApi.**

---

## 📐 REFERENCE VÀNG — Báo cáo "Sổ chi tiết các tài khoản" đã hoàn thành

Báo cáo đầu tiên của module Reports đã build + verify xong. **Dùng nó làm khuôn mẫu, đọc trước khi
làm báo cáo mới:**

- **Tài liệu quyết định kiến trúc:** `KetoanApi/Docs/Tai-lieu-phan-tich/9.bao-cao/`
  - `01-quyet-dinh-kien-truc.md` — 14 ADR (QD-01..QD-14), contract read-store, thuật toán §4.2
  - `02-ke-hoach-clickhouse.md` — kế hoạch swap engine sau này
  - `03-danh-gia-kafka.md`, `04-submit-doc-va-fe-task.md` — payload doc + FE task mẫu
- **Code mẫu:**
  - `Share/Enums/ReportEnums.cs` — `ReportPeriodType`
  - `Services/Reports/ReportPeriodResolver.cs` — quy đổi kỳ → (from, to), DÙNG CHUNG mọi báo cáo
  - `Services/Reports/Models/` — model trung lập (`LedgerEntry`, `AccountBalance`)
  - `Services/Reports/Stores/IGeneralLedgerReadStore.cs` + `MongoGeneralLedgerReadStore.cs`
  - `Services/Reports/GeneralLedgerDetailReportService.cs` — logic báo cáo bằng C#
  - `DTOs/Request/Reports/`, `DTOs/Response/Reports/`, `Validators/Reports/`
  - `Controllers/Business/Reports/LedgerReportController.cs`

---

## Kiến trúc chuẩn của một báo cáo (bất biến — mọi báo cáo tuân theo)

```
Controller ─ DTO ─ Validator ─ ReportService (LOGIC bằng C#)   ← tài sản giữ lâu dài
                                      │
                                      ▼
                        I{Nguồn}ReadStore (interface)           ← ĐIỂM SWAP engine DUY NHẤT
                                      │
                    ┌─────────────────┴──────────────────┐
          Mongo{Nguồn}ReadStore              ClickHouse{Nguồn}ReadStore (tương lai)
```

**5 nguyên tắc bất biến (lấy từ ADR của reference vàng):**

1. **MongoDB là source of truth**; báo cáo chỉ đọc, không ghi.
2. **Read-store interface là điểm swap engine duy nhất** — trả dữ liệu THÔ mức chi tiết (leaf),
   filter `DomainId` + `Ne(IsDeleted, true)`, sort deterministic. Mỗi nhóm nguồn 1 interface.
3. **Toàn bộ logic nghiệp vụ nằm trong ReportService bằng C#** (roll-up cha-con, lũy kế, cộng gộp,
   dòng Cộng/Tổng cộng) — viết 1 lần, đúng cho cả Mongo lẫn ClickHouse sau này.
4. **Model trung lập** (`Services/Reports/Models/`) — KHÔNG tham chiếu Document/driver Mongo.
5. **Chọn engine qua config** (`ReportSettings:ReadStore`) — swap ClickHouse chỉ đổi 1 dòng config.

---

## Quy trình 7 bước (mỗi bước là 1 gate — không nhảy bước)

### Bước 1 — Đọc yêu cầu (TUYỆT ĐỐI KHÔNG SUY DIỄN)

Input tối thiểu cần có: **tên báo cáo**, **danh sách field tham số** (form), **danh sách field kết
quả** (page). Nếu thiếu bất kỳ thông tin nào dưới đây, **DỪNG và hỏi lại user** (dùng
`AskUserQuestion`) — không được đoán:

**Checklist câu hỏi bắt buộc làm rõ trước khi thiết kế:**

- [ ] **Nguồn dữ liệu**: báo cáo đọc từ sổ nào? (GeneralLedger / AccountObjectLedger / Inventory /
      Tax / tổng hợp nhiều nguồn). Nếu không rõ → hỏi, đừng đoán.
- [ ] **Từng field tham số**: kiểu dữ liệu, bắt buộc hay không, ý nghĩa nghiệp vụ, map sang field
      nào trong dữ liệu. Field lọc nào ảnh hưởng dữ liệu, field nào chỉ ảnh hưởng danh sách chọn?
- [ ] **Từng field kết quả**: lấy/tính từ đâu? Field nào là dữ liệu thô, field nào là **tính toán**
      (lũy kế, số dư đầu/cuối kỳ, tổng cộng, roll-up)? Công thức chính xác của mỗi field tính toán.
- [ ] **Cấu trúc hiển thị**: phẳng hay nhóm (group)? Nhóm theo gì? Có dòng đầu kỳ / dòng Cộng /
      dòng Tổng cộng không? Có phân trang không, đếm theo gì?
- [ ] **Kỳ báo cáo**: dùng `ReportPeriodType` sẵn có? Số dư đầu kỳ tính thế nào (có gồm bút toán
      mở sổ OPN không)?
- [ ] **Quy tắc nghiệp vụ đặc thù**: cộng gộp bút toán? roll-up tài khoản cha? xử lý số âm (dư Có)?
- [ ] **Phân quyền**: role nào được xem? (xem BẪY JWT ở cuối trước khi quyết định).

> **Nguyên tắc:** thà hỏi 1 câu thừa còn hơn code sai 1 field tính toán trong báo cáo tài chính.
> Một công thức lũy kế/tổng cộng sai là lỗi nghiêm trọng với kế toán.

**Gate 1:** User xác nhận đủ thông tin → sang Bước 1b.

---

### Bước 1b — Clone MISA stored procedure (BẮT BUỘC)

> ⚠️ **Bước này thường xuyên bị sót!** Kiểm tra file `.sql` trong `99.procedures/` trước khi tiếp tục.

Mọi báo cáo kế toán trong Sasuco đều có stored procedure gốc bên MISA SME. **Clone SP về luôn,
không được bỏ qua bước này** — MISA SP là chân lý duy nhất cho logic nghiệp vụ (công thức tính toán,
xử lý lũy kế, roll-up, filter HAVING, xử lý OPN...).

```powershell
cd sasuco-accounting

# Clone procedure từ MS SQL Server
# Yêu cầu: pyodbc (pip install pyodbc), ODBC Driver 17 for SQL Server
# Tạo file .env tại KetoanApi/.env nếu chưa có:
#   MISA_SERVER=100.64.0.16\MISASME2022
#   MISA_DATABASE=MISASME2023SampleTT133
#   MISA_USER=sa
#   MISA_PASSWORD=...
python scripts/clone_ms_procedure.py {TenProcedure} "{ten-bao-cao-tieng-viet}"

# Kiểm tra file đã được tạo
dir KetoanApi\Docs\Tai-lieu-phan-tich\9.bao-cao\99.procedures\{ten-bao-cao}-{TenProcedure}.sql
```

**Nếu tên procedure chưa biết chính xác:**
```powershell
# Tra cứu danh sách procedure trên MISA
python -c "
import pyodbc
conn = pyodbc.connect('DRIVER={ODBC Driver 17 for SQL Server};SERVER=100.64.0.16\\MISASME2022;DATABASE=MISASME2023SampleTT133;UID=sa;PWD=...', timeout=10)
cur = conn.cursor()
cur.execute(\"SELECT name FROM sys.procedures WHERE name LIKE '%TenLienQuan%' ORDER BY name\")
for row in cur.fetchall(): print(row[0])
conn.close()
"
```

**Gate 1b:** ✅ File `.sql` tồn tại trong `99.procedures/` → sang Bước 2. Nếu không → **dừng lại, clone ngay, không được bỏ qua!**

---

### Bước 2 — Lập checklist thiết kế (tham khảo `create-tltk-from-spec`)

Tham khảo **các bước** của skill `create-tltk-from-spec` (Enum → Data Model → DTO → Endpoint →
Integration) NHƯNG áp cho ngữ cảnh báo cáo (read-only, không tạo Document mới nếu dùng sổ có sẵn).
Sản phẩm bước này: **1 file quyết định kiến trúc + checklist** đặt tại
`KetoanApi/Docs/Tai-lieu-phan-tich/9.bao-cao/{NN}-{ten-bao-cao}.md`, gồm:

1. **Nguồn & read-store**: dùng lại `I{Nguồn}ReadStore` có sẵn hay tạo mới? Nếu nguồn mới → định
   nghĩa contract (2 method: lấy số dư đầu kỳ + lấy bút toán trong kỳ), theo khuôn
   `IGeneralLedgerReadStore`.
2. **Enum** (nếu cần thêm): append vào `Share/Enums/`, KHÔNG đổi giá trị enum đã release.
3. **DTO Request** (`DTOs/Request/Reports/`) — map 1-1 với field tham số, kiểu đúng, nullable đúng.
4. **DTO Response** (`DTOs/Response/Reports/`) — cấu trúc nhóm/phẳng đúng field kết quả; ghi rõ
   field nào tính toán + công thức.
5. **Validator** (`Validators/Reports/`) — FluentValidation, dùng `MessageCodes` sẵn có.
6. **ReportService** — mô tả thuật toán từng bước (resolve kỳ → load danh mục → query store →
   dựng nhóm → lũy kế → cộng gộp → tổng cộng → phân trang).
7. **Controller action** trong `Controllers/Business/Reports/` (route `api/accouting/v1/reports/...`).
8. **Index MongoDB** cần thêm cho shape query mới (đọc theo field lọc + kỳ).
9. **DI + config** trong `Extensions/ServiceRegistrationExtensions.cs`.
10. **Checklist file cụ thể** (bảng: file → loại thay đổi feat/refactor → trạng thái).

**Đối chiếu ADR của reference vàng** — quyết định nào tái dùng, quyết định nào khác (ghi rõ lý do).

> ### ⚠️ Bước 2b — Đối chiếu TOÀN BỘ cột SELECT MISA với DTO Response (BẮT BUỘC)
>
> **Đây là bước thường xuyên bị sót nhất — hậu quả: DTO Response thiếu cột so với MISA gốc.**
>
> 1. **Mở file `.sql` đã clone** trong `99.procedures/`
> 2. **Trích xuất TẤT CẢ cột trong SELECT cuối cùng** (bỏ CTE/temp table, chỉ lấy output cuối)
> 3. **Lập bảng đối chiếu 1-1** đưa vào file thiết kế:
>
> | # | Cột MISA | Kiểu | Có trong Document? | Xử lý | Tên DTO |
> |---|---------|------|-------------------|--------|---------|
> | 1 | AccountObjectCode | NVARCHAR | ✅ | ✅ Giữ | |
> | 2 | RowNum | BIGINT | — | ❌ Bỏ (tự tính) | — |
> | ... | ... | ... | ... | ... | ... |
>
> **Quy tắc bắt buộc:**
> - **Mọi cột MISA PHẢI có mặt trong bảng** — không bỏ sót bất kỳ cột nào
> - Mỗi cột có 1 trong 3 trạng thái: ✅ Giữ / 🔄 Gộp / ❌ Bỏ (kèm lý do)
> - Các cột được phép bỏ: `CustomField*`, `Branch*` (multi-branch chưa support), `IsWorkingWithManagementBook`, `RowNum`
> - Cột từ JOIN danh mục (Tel, Email, ContactName, PaymentTermName, DueTime...): kiểm tra Document có sẵn không → nếu không → đánh dấu ⚠️ cần JOIN
> - Cột nguyên tệ (OC): nếu chỉ VND → ghi rõ "bỏ (VND, OC = quy đổi)"

**Gate 2:** Checklist + thiết kế **+ bảng đối chiếu 100% cột MISA** viết xong → sang Bước 3.

---

### Bước 3 — Review thiết kế bằng agent `agent-review-bo-tai-lieu-thiet-ke`

Gọi agent `agent-review-bo-tai-lieu-thiet-ke` (`.github/agents/agent-review-bo-tai-lieu-thiet-ke.agent.md`)
review file thiết kế + checklist ở Bước 2.

- Nếu agent không khả dụng trong phiên (không launch được) → **tự áp phương pháp của agent đó**:
  review Data Model / DTO / Endpoint / nhất quán field / tuân thủ quy chuẩn, nhưng đối chiếu quy ước
  THỰC TẾ của KetoanApi (xem bảng BẪY ở trên), không theo đường dẫn nền tảng.
- Xử lý hết BLOCKER/WARNING agent nêu **trước khi** viết code.

**Gate 3:** Thiết kế PASS → sang Bước 4. Nếu FAIL → quay lại Bước 2 sửa.

---

### Bước 4 — Code theo checklist (từng bước an toàn)

Implement đúng thứ tự checklist Bước 2. Thứ tự an toàn (không tạo lỗi biên dịch giữa chừng):

```
1. Enum (nếu có)  →  2. Models trung lập  →  3. I{Nguồn}ReadStore + Mongo{Nguồn}ReadStore
4. DTO Request + Response  →  5. Validator  →  6. ReportService (interface + impl)
7. Controller  →  8. Index MongoDB  →  9. DI + config (appsettings ReportSettings)
```

**Tuân thủ rule dự án khi code** (kiểm tra từng file):
- Controller: kế thừa `BaseController`, chỉ inject Service, dùng `OkResult()` (không `Ok()` raw).
- ReportService: nhận `domainId` qua tham số (không inject HttpContext), trả `ApiResponse<T>`,
  không throw cho lỗi nghiệp vụ.
- Read-store: filter `DomainId` + `Ne(IsDeleted, true)` (KHÔNG `Eq(false)` — xem BẪY dữ liệu cũ),
  sort deterministic (thêm `Id` làm tie-breaker cuối).
- DateTime: dùng local (`DateTime.Now`) nhất quán toàn dự án — không tự ý UTC.
- Enum serialize số nguyên (không `JsonStringEnumConverter`).
- Đăng ký DI đầy đủ: read-store, service, validator (`IValidator<TQuery>`).

**Build sau khi code:** `dotnet build KetoanApi/KetoanApi.csproj` — 0 Error.

**Verify end-to-end (BẮT BUỘC, không chỉ build):** chạy app với dev DB, gọi endpoint bằng dev token
(`GET /api/dev/token?domainId=...`), đối chiếu số liệu bằng nhiều kịch bản (đặc biệt: chọn TK cha +
con cùng lúc để bắt lỗi double-count; kỳ có/không có dữ liệu; cộng gộp bật/tắt; phân trang).
> Verify bằng dữ liệu thật là bước bắt lỗi mạnh nhất — reference vàng lộ ra bug double-count chính
> nhờ bước này, build/test suông không phát hiện được.

**Gate 4:** Build OK + verify số liệu đúng → sang Bước 5.

---

### Bước 5 — Review code bằng agent `agent-review-code-implementation`

Gọi agent `agent-review-code-implementation`
(`.github/agents/agent-review-code-implementation.agent.md`) review code vừa viết.

- Agent này cũng viết cho repo nền tảng → **áp 13 chiều của nó nhưng đối chiếu quy ước THỰC TẾ
  KetoanApi** (Infrastructure/Share nội bộ, route accouting, docs Tai-lieu-phan-tich).
- Đọc lại code bằng mắt (không dựa trí nhớ) trước khi kết luận.
- Sửa hết BLOCKER, verify lại số liệu sau mỗi fix.

**Gate 5:** Review PASS (hoặc PASS_WITH_WARNINGS đã ghi nhận) → sang Bước 6.

---

### Bước 6 — Submit tài liệu API lên Hub Doc (`submit-api-doc`)

Theo `.claude/skills/submit-api-doc/SKILL.md`:
- Đọc code THẬT (controller + DTO + enum) để dựng description; đếm `inputFieldCount`/
  `outputFieldCount` đúng quy tắc (header bảng con tính 1 dòng).
- `projectCode: "KETOAN"`, chọn `groupCode` phù hợp (vd `BAO_CAO`).
- KHÔNG lộ `ApiResponse<T>`/`PagingInfo<T>` trong Output; enum có bảng riêng.
- Tool: `doc-submit-endpoint-doc` (1 endpoint) hoặc `doc-submit-batch-endpoints`.

**Nếu MCP `hub-mcp` chưa kết nối** (ToolSearch không thấy tool): ghi toàn bộ payload (tham số +
description markdown) vào file `Docs/Tai-lieu-phan-tich/9.bao-cao/{NN}-submit-doc-va-fe-task.md`
để user submit thủ công. Lưu `endpointId` trả về để lần sau update không tạo trùng.

**Gate 6:** Doc submit xong (hoặc payload đã ghi ra file) → sang Bước 7.

---

### Bước 7 — Tạo task FE (`inbox-check-manual` → `inbox-create`)

Theo `.claude/skills/inbox-check-manual/SKILL.md`, gọi `inbox-create`:
- `projectCode: "KETOAN"`, `agentType: 1` (FrontendWeb), `title` ngắn gọn, `priority` hợp lý.
- `description` markdown đầy đủ: bối cảnh, API route + auth, mô tả **Form tham số** (từng field →
  map DTO), **Page kết quả** (từng cột → map field response, cách render số âm/nhóm/Cộng/Tổng
  cộng/phân trang/drill-down), và **Lưu ý** (trạng thái auth hiện tại, timezone local, component
  tái dùng cho báo cáo sau).
- Ghi rõ field nào BE tính sẵn (FE KHÔNG tự cộng lại — vd Tổng cộng đã khử trùng lặp).
- Nút/tính năng BE chưa có API (Excel, email, báo cáo đã lưu) → đánh dấu placeholder.

**Nếu MCP chưa kết nối:** ghi payload `inbox-create` vào cùng file submit-doc để user tạo thủ công.

**Gate 7:** Task FE tạo xong (hoặc payload đã ghi ra file) → hoàn tất.

---

## 🐛 CÁC BẪY ĐÃ GẶP THẬT — kiểm tra mọi báo cáo

| Bẫy | Triệu chứng | Cách xử lý |
|-----|-------------|-----------|
| **Double-count Tổng cộng** | Chọn TK cha + con cùng lúc → grandTotal cộng trùng bút toán | Tính Tổng cộng từ danh sách bút toán PHẲNG, gán mỗi bút toán cho 1 "chủ sở hữu" = TK cụ thể nhất (AccountNumber dài nhất trong số TK hiển thị mà nó khớp). KHÔNG `groups.Sum(g => g.Total)`. |
| **Dữ liệu cũ thiếu field `isDeleted`** | Query `Eq(IsDeleted,false)` trả rỗng dù DB có dữ liệu | Dùng `Ne(IsDeleted, true)` ở read-store VÀ khi load danh mục (tránh `GetAllAsync` nếu nó dùng `Eq(false)`). |
| **JWT role-claim toàn dự án** | `[Authorize(Policy=...)]` với `RequireClaim("role",...)` chặn NHẦM mọi role | Lỗi hạ tầng có sẵn: JWT Bearer remap `"role"` → ClaimTypes.Role (URI dài). Trước mắt dùng `[Authorize]` trần + TODO comment; policy đã định nghĩa sẵn để bật khi sửa `TokenValidationParameters` (RoleClaimType / MapInboundClaims=false) trong `Program.cs`. Không tự sửa Program.cs nếu chưa được duyệt (ảnh hưởng auth toàn cục). |
| **Số dư đầu kỳ nuốt bút toán OPN** | Kỳ bắt đầu 01/01 tính nhầm OPN ghi 01/01 thành phát sinh | Số dư đầu kỳ = bút toán `PostedDate < from` + bút toán OPN trong kỳ; phát sinh trong kỳ LOẠI TRỪ OPN. |
| **Sort không ổn định** | Cột lũy kế lệch giữa 2 lần chạy / 2 engine | Sort deterministic `(PostedDate, RefDate, RefNo, Id)` — `Id` là tie-breaker cuối, ghi thành ràng buộc contract. |
| **Phân trang phá lũy kế** | Cắt trang phía DB làm số lũy kế/Cộng sai | Dựng đủ dữ liệu 1 kỳ rồi phân trang trong bộ nhớ; kỳ/tenant nhỏ nên rẻ. |
| **Route typo** | 404 vì dùng `api/ketoan/v1` | KetoanApi dùng `api/accouting/v1` — copy từ controller lân cận. |
| **MCP hub-mcp chưa kết nối** | ToolSearch không thấy `doc-submit-*`/`inbox-*` | Ghi payload ra file để submit thủ công; báo user reload MCP rồi thử lại. |

---

## Checklist tổng trước khi kết thúc

- [ ] Bước 1: user xác nhận đủ thông tin, không có field nào bị suy diễn
- [ ] Bước 1b: **procedure MISA đã clone** vào `99.procedures/` (⚠️ bước thường bị sót!)
- [ ] Bước 2: file thiết kế + checklist tại `Docs/Tai-lieu-phan-tich/9.bao-cao/`
- [ ] Bước 3: thiết kế đã review (agent hoặc tự áp phương pháp), hết BLOCKER
- [ ] Bước 4: code đúng kiến trúc read-store, build OK, **verify số liệu thật** nhiều kịch bản
- [ ] Bước 5: code đã review, hết BLOCKER, verify lại sau fix
- [ ] Bước 6: API doc submit (hoặc payload ghi ra file), lưu `endpointId`
- [ ] Bước 7: task FE tạo (hoặc payload ghi ra file), mô tả đủ 2 màn hình + lưu ý
- [ ] Đã rà toàn bộ bảng "Bẫy đã gặp thật" ở trên
- [ ] Cập nhật memory dự án nếu có quyết định kiến trúc mới đáng nhớ
