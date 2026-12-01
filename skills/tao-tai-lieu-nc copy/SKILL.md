---
name: tao-tai-lieu-nc
description: "Lập tài liệu kế hoạch nâng cấp nc_*.md cho 1 tính năng/module: xác định project, khảo sát codebase thực tế, tạo tài liệu theo cấu trúc chuẩn, review 1 lần bằng 5 checklist inline, rà soát tác động ADR/business rules. Dùng khi: tạo tài liệu nâng cấp, viết tài liệu thiết kế nc_, lập kế hoạch nâng cấp tính năng. Đây là Phase 1 của skill ppt-nc-toan-trinh — chỉ dừng ở tài liệu, không code."
---

# Tạo tài liệu nâng cấp & Review tự động — JdiTaxSolution

> Dùng khi cần lập tài liệu kế hoạch nâng cấp (nc_*) cho một tính năng/module.
> Tài liệu sẽ được review tự động **1 lần duy nhất** bằng **checklist inline trong phiên chính** (KHÔNG gọi subagent — giữ ngữ cảnh liền mạch), trọng tâm vào tính đúng đắn của logic code.
> Khi cần sang giai đoạn code, dùng skill [`ppt-nc-toan-trinh`](../ppt-nc-toan-trinh/SKILL.md) ở phiên mới.

---

## 📋 Checklist tiến trình (đánh dấu `[x]` theo thời gian thực)

| # | Bước | Trạng thái |
|---|------|------------|
| 1 | Pre-flight: kiểm tra 3 yếu tố đầu vào | ⬜ |
| 2 | Bước 1: Xác định project + đọc governance (chỉ phần chưa auto-load) | ⬜ |
| 3 | Bước 1.3: Khảo sát codebase thực tế | ⬜ |
| 4 | Bước 2: Tạo tài liệu nc_ (đúng cấu trúc + encoding) | ⬜ |
| 5 | Bước 3: Review tài liệu bằng 5 checklist (1 lần) | ⬜ |
| 6 | Bước 4: Rà soát ADR & Business Rules | ⬜ |
| 7 | Bước 5: Báo cáo kết quả → 🔴 DỪNG chờ user quyết định | ⬜ |

> **🚨 KẾT THÚC PHIÊN:** Nếu còn ⬜ → phiên CHƯA HOÀN THÀNH. Bước không áp dụng → ghi `[x] N/A` kèm lý do.

---

## ✅ Đồng bộ Todo List (chống quên khi compact)

> **Bắt buộc:** Đầu phiên, đồng bộ checklist tiến trình ở trên vào tool `TodoWrite` (tool todo của Claude Code — bản gốc Copilot dùng `manage_todo_list`).
> Todo list tồn tại xuyên turn và hiển thị trên UI. Nếu context bị compact/truncate giữa phiên, todo vẫn còn → agent KHÔNG được quên việc.
> Quy tắc: 1 mục checklist = 1 todo. Hoàn thành mục nào → đánh dấu `[x]` cả checklist lẫn todo.

---

## Input

- Mô tả yêu cầu nâng cấp (`upgradeDescription`): lấy từ `$ARGUMENTS` — mô tả ngắn gọn nội dung nâng cấp. Nếu `$ARGUMENTS` trống → hỏi lại user, không tự suy đoán.

> **Không cần nhập thêm** — agent tự xác định project, tự đặt slug file và thư mục lưu.

---

## Pre-flight: Kiểm tra đầu vào

Trước khi bắt đầu bất kỳ bước nào, kiểm tra `upgradeDescription` có đủ **3 yếu tố** sau không:
1. Nghiệp vụ / tính năng cụ thể là gì?
2. Module / project nào bị ảnh hưởng?
3. Vấn đề cần giải quyết là gì (lỗi, thiếu tính năng, refactor...)?

Nếu thiếu bất kỳ yếu tố nào → **dừng ngay**, hỏi user:

    ⚠️ Mô tả chưa đủ rõ để tạo tài liệu. Vui lòng bổ sung:
    - [ ] Nghiệp vụ/tính năng cụ thể là gì?
    - [ ] Module/project nào bị ảnh hưởng?
    - [ ] Vấn đề cần giải quyết là gì?

> Chờ user bổ sung. Chỉ tiếp tục sau khi đủ 3 yếu tố.

> ✅ Đánh dấu `[x]` mục #1.

---

## Bước 1: Xác định project & đọc tài liệu

### 1.1 Xác định project tác động

Phân tích `upgradeDescription` để xác định:
- **Project chính bị tác động** theo danh sách trong `.claude/instructions/architecture.instructions.md`
- **Thư mục đặt tài liệu:** `{ProjectChính}/Docs/Nâng-cấp/`
- **Slug file:** agent tự đặt tối đa 5 từ, không dấu, dùng dấu `-` (ví dụ: `monitor-invoice-partner`)
- **Tên file:** `yyyyMMdd-nc_{slug}.md` (dùng ngày thực tế khi chạy prompt — ngày đặt đầu để sắp xếp file theo thứ tự thời gian)

> Tác động nhiều project mà không rõ project chính → **XIN XÁC NHẬN GIẢI PHÁP**, liệt kê các phương án.

### 1.2 Đọc tài liệu governance - CHỈ phần chưa auto-load

> ⚠️ **Tối ưu ngữ cảnh:** Claude Code chỉ auto-load `CLAUDE.md` (gốc workspace + sub-project). **KHÔNG `Read` lại** các `CLAUDE.md` đã nằm trong system prompt. Các file `.github/instructions/*.instructions.md` KHÔNG tự nạp — chỉ `Read` khi thực sự cần.
>
> **Mục đích tại bước này:** kiểm tra vi phạm để không tạo tài liệu sai ngay từ đầu.
> Việc kiểm tra tài liệu governance có cần **cập nhật** sau nâng cấp sẽ thực hiện riêng ở Bước 4.

Chỉ đọc các file **CHƯA có** trong system prompt:
1. `.github/glossary.md` — nắm thuật ngữ domain
2. `.claude/skills/README.md` → xác định skill phù hợp → đọc từng `SKILL.md` liên quan
3. `.github/business-rules/` liên quan → nếu phát hiện vi phạm → **dừng, XIN XÁC NHẬN**
4. `.github/ADR/` liên quan → nếu giải pháp vi phạm ADR đã có → **dừng, XIN XÁC NHẬN**
5. `sasuco-{ProjectChính}\.github\business-rules\README.md` — quy định nghiệp vụ riêng của project bị tác động. Nếu nội dung liên quan đến tính năng đang nâng cấp → **phải tuân thủ đúng quy định**, không được tự sáng tạo luồng mới trái với quy định.
6. `sasuco-{ProjectChính}\.github\system-rules\README.md` — quy chuẩn kỹ thuật riêng của project bị tác động (API rules, glossary, message-codes...). Nếu nội dung liên quan → **phải làm đúng quy chuẩn**, không được bỏ qua.

> ⚠️ **Quy tắc bắt buộc:** Khi `business-rules/README.md` hoặc `system-rules/README.md` của project có quy định liên quan đến tính năng đang nâng cấp, giải pháp PHẢI tuân thủ quy định đó. Nếu giải pháp đề xuất mâu thuẫn với quy định → **dừng, XIN XÁC NHẬN GIẢI PHÁP** và nêu rõ mâu thuẫn.

> Nếu không tìm được skill phù hợp → **XIN XÁC NHẬN GIẢI PHÁP**.

Liệt kê sau khi đọc xong:
- ✅ Skills áp dụng / ❌ Skills cần nhưng không tồn tại
- 📋 ADR đã đọc: [danh sách file — dùng lại ở Bước 4]
- 📋 Business rules đã đọc: [danh sách file — dùng lại ở Bước 4]
- 📋 Business rules project `{ProjectChính}`: [tóm tắt quy định liên quan, hoặc "Không có quy định liên quan"]
- 📋 System rules project `{ProjectChính}`: [tóm tắt quy chuẩn liên quan, hoặc "Không có quy chuẩn liên quan"]

> ✅ Đánh dấu `[x]` mục #2.

### 1.3 Khảo sát codebase thực tế

> **Mục đích:** lấy dữ liệu thực để viết Section 2 (Hiện trạng). Không suy đoán.

Dựa trên project và module đã xác định ở 1.1, tìm và đọc:
- Controller xử lý endpoint liên quan đến tính năng cần nâng cấp
- Service xử lý logic nghiệp vụ tương ứng
- Repository/Document nếu có thay đổi data layer
- DTO hiện tại nếu có thay đổi request/response

Ghi chú ngắn gọn những gì quan sát được để dùng ở Bước 2 (Section 2).

> ✅ Đánh dấu `[x]` mục #3.

---

## Bước 2: Kiểm tra file tồn tại & Tạo tài liệu

File đã tồn tại → hỏi user: _"File đã tồn tại. Ghi đè hay tạo file mới với suffix khác?"_ → chờ xác nhận.

### ⚠️ Encoding & Markdown Format Check

**Bắt buộc tuân thủ — tránh lỗi JSON parse khi gửi lên model:**

- ❌ **CẤM** dùng `|\n` (literal pipe + backslash + n) trong bảng markdown — đây là ký tự lỗi gây "lone leading surrogate in hex escape" khi encode JSON
- ❌ **CẤMM** dùng smart quotes (`"` `"` `'` `'`) — dùng ASCII straight quotes (`"` `'`) thay thế
- ❌ **CẤM** dùng em-dash (`—`) — dùng hyphen (`-`) hoặc double hyphen (`--`) thay thế
- ✅ **YÊU CẦU** khi có nhiều dòng trong ô table: dùng `<br>` hoặc tách thành nhiều row, **không dùng `|\n` hoặc escaped newline**
- ✅ **YÊU CẦU** lưu file UTF-8 (không BOM) để đảm bảo encoding đúng

**Kiểm tra trước commit:**
```powershell
$content = [System.IO.File]::ReadAllText('path/file.md', [System.Text.Encoding]::UTF8)
if ($content -match '\|\s*\\n\s*\|') { Write-Warning "Found illegal |\n| in table" }
```

---

Tạo file với cấu trúc sau — **không để placeholder trống**, điền nội dung thực từ 1.2 và 1.3:

    # Nâng cấp: {tóm tắt upgradeDescription}

    **Ngày tạo:** <dd/MM/yyyy thực tế>
    **Project:** {Tên project chính}
    **Trạng thái:** Draft

    ---

    ## 1. Phạm vi tác động

    ### 1.1 Tổng quan

    | Hạng mục | Nội dung |
    |----------|----------|
    | **Project chính** | [tên project] |
    | **Project phụ thuộc** | [TaxInfrastructure / TaxShare / ... nếu có] |
    | **Luồng nghiệp vụ** | [mô tả luồng bị ảnh hưởng] |
    | **Loại tác động** | feat / fix / refactor |
    | **Mức độ rủi ro** | 🟢 Thấp / 🟡 Trung bình / 🔴 Cao — [lý do cụ thể] |
    | **Phụ thuộc nc_ khác** | [tên file nc_ phải hoàn thành trước, hoặc "Không có"] |

    ### 1.2 Danh sách file/module tác động

    | Project | File/Module | Loại thay đổi | Ghi chú |
    |---------|-------------|---------------|---------|
    | [thực tế] | [thực tế] | feat/fix/refactor | [thực tế] |

    ### 1.3 Rủi ro chi tiết

    > Liệt kê từng rủi ro cụ thể. Mức độ rủi ro tổng thể đã ghi tóm tắt ở 1.1.

    | Rủi ro cụ thể | Mức độ | Biện pháp xử lý |
    |---------------|--------|-----------------|
    | [ví dụ: thay đổi response schema (thêm/sửa/xóa field) — mọi thay đổi đều cần inbox FE] | 🟡 | [thực tế] |

    ---

    ## 2. Hiện trạng & Vấn đề

    ### 2.1 Hiện trạng thực tế

    > Dựa trên kết quả khảo sát code ở Bước 1.3 — không suy đoán.

    [Mô tả trạng thái code/nghiệp vụ hiện tại: tên file, class, method, collection liên quan]

    ### 2.2 Vấn đề cần giải quyết

    - **[KT]** Vấn đề kỹ thuật: ...
    - **[NV]** Vấn đề nghiệp vụ: ...

    ---

    ## 3. Giải pháp nâng cấp

    ### 3.1 Hướng giải quyết

    [Mô tả tổng quan — tại sao chọn hướng này, tại sao không chọn hướng khác]

    ### 3.2 Luồng xử lý sau khi nâng cấp

    ```
    [Sơ đồ luồng hoặc mô tả bước-by-bước]
    ```

    ### 3.3 API thay đổi (nếu có)

    | Endpoint | Method | Loại thay đổi | Mô tả |
    |----------|--------|---------------|-------|
    | [thực tế] | GET/POST | new/modified/removed | [thực tế] |

    ### 3.4 Data model thay đổi (nếu có)

    [Mô tả Document/Collection/Field/DTO mới hoặc sửa. Kèm ví dụ code nếu phức tạp]

    ---

    ## 4. Trình tự thực hiện

    > Thực hiện đúng thứ tự. Bước sau phụ thuộc bước trước.

    **Bước 1 — [Tên bước]:**
    - [Chi tiết việc cần làm]
    - File cần tạo/sửa: [liệt kê]
    - 📖 Skill áp dụng: [`tên-skill`](.claude/skills/tên-skill/SKILL.md) — [lý do cần skill này]

    **Bước 2 — [Tên bước]:**
    - [Chi tiết việc cần làm]
    - File cần tạo/sửa: [liệt kê]
    - 📖 Skill áp dụng: [`tên-skill`](.claude/skills/tên-skill/SKILL.md) — [lý do cần skill này]

    [... tiếp tục cho đến hết]

    > **Lưu ý:** Nếu bước nào không cần skill riêng (ví dụ: chỉ sửa DTO đơn giản), ghi `Skill áp dụng: Không có — áp dụng convention chuẩn`.

    ---

    ## 5. Checklist sau khi code xong

    ### Code & Build
    - [ ] [Bước code cụ thể 1]
    - [ ] [Bước code cụ thể 2]
    - [ ] Build: `dotnet build {ProjectChính}/{ProjectChính}.csproj` — không có compile error

    ### Hoàn thiện sau code
    - [ ] Cập nhật tài liệu API (submit-api-doc) cho endpoint mới/sửa
    - [ ] Tạo inbox task FrontendWeb nếu response schema thay đổi (thêm/sửa kiểu/đổi tên/xóa field — kể cả chỉ THÊM field additive; 🚨 CẤM tự suy luận "không vỡ parse nên không cần" — phải kiểm tra thực tế DTO response cũ vs mới trong code để kết luận)
    - [ ] Commit & push theo skill `commit-local-push-server`

    ### Nếu phát sinh từ Bug
    > Chỉ áp dụng khi được kích hoạt bởi bug report từ KiemThu.
    - [ ] Thực hiện đúng quy trình skill `bug-fix-auto`
    - [ ] Cập nhật trạng thái bug sau khi fix — không tự đóng, để QA verify

    ### Nếu phát sinh từ Inbox Task
    > Chỉ áp dụng khi được kích hoạt bởi inbox task từ agent khác.
    - [ ] Thực hiện đúng quy trình skill `inbox-task`
    - [ ] Đánh dấu `inbox-completed` với kết quả cụ thể — không tự đóng khi chưa verify

    ---

    ## 6. Tham chiếu

    - **Skills áp dụng:** [danh sách từ Bước 1]
    - **ADR liên quan:** [nếu có — ghi rõ số ADR và tên file]
    - **Business rules (nền tảng):** [nếu có — ghi rõ file path]
    - **Business rules ({ProjectChính}):** [nếu có quy định liên quan — ghi rõ đường dẫn README.md]
    - **System rules ({ProjectChính}):** [nếu có quy chuẩn liên quan — ghi rõ đường dẫn README.md]
    - **Source pattern tham chiếu:** [file/service dùng làm mẫu, nếu có]

> ✅ Đánh dấu `[x]` mục #4 (sau khi tạo xong file tài liệu).

---

## Bước 3: Review tài liệu bằng checklist inline (1 lần duy nhất)

> ⚠️ **Tối ưu cache & ngữ cảnh:** Review được thực hiện **inline trong phiên chính** — **KHÔNG gọi subagent** (`agent-reviewer`).
> Lý do: gọi subagent làm vỡ prefix cache của phiên chính (lượt main kế tiếp chỉ cache ~16%) và subagent không có toàn bộ ngữ cảnh tài liệu. Review inline giữ cache ổn định (~100%) và có đủ ngữ cảnh để đánh giá chính xác.

Thực hiện review đúng **1 lần** sau khi tạo tài liệu xong, đối chiếu tài liệu với **mô tả yêu cầu nâng cấp (`upgradeDescription` = `$ARGUMENTS`)** và 5 checklist sau:

### Checklist 1 - Logic code có sai không?
- [ ] **Section 3 (Giải pháp):** luồng xử lý, điều kiện rẽ nhánh, xử lý ngoại lệ có đúng nghiệp vụ không?
- [ ] **Section 4 (Trình tự):** các bước có đúng thứ tự, bước sau KHÔNG phụ thuộc ngược bước trước?
- [ ] **Code mẫu (nếu có):** kiểm tra từng dòng — tên biến, method, kiểu dữ liệu, cú pháp đúng chưa?

### Checklist 2 - Ảnh hưởng tới code nghiệp vụ khác
- [ ] Đã rà soát file/service nào **gọi đến hoặc được gọi bởi** vùng code bị thay đổi chưa?
- [ ] API/DTO: đã so sánh **response schema cũ vs mới** (thêm/sửa kiểu/đổi tên/xóa field) chưa?
- [ ] **Mọi thay đổi response (kể cả chỉ THÊM field additive)** đều đã ghi vào checklist tạo inbox task FE chưa? — 🚨 CẤM tự suy luận "additive nên không cần"

### Checklist 3 - Nguy cơ gây lỗi (crash, exception, mất dữ liệu)
- [ ] Null reference / chia cho 0 / ép kiểu sai?
- [ ] Transaction không rollback / race condition?
- [ ] Thiếu try/catch / index hoặc collection không tồn tại?

### Checklist 4 - Thừa hoặc overthinking
- [ ] Giải pháp có phức tạp hơn cần thiết không?
- [ ] Có trùng lặp logic đã có sẵn, tạo class/abstraction thừa, hoặc viết lại thứ nền tảng đã cung cấp không?

### Checklist 5 - Cấu trúc tài liệu & tuân thủ governance
- [ ] Đủ 6 sections, không placeholder trống?
- [ ] Không vi phạm `architecture.instructions.md`, `business-rules/README.md`, `system-rules/README.md` của project bị tác động?

**Xử lý kết quả:**
1. Tất cả checklist đạt → **kết thúc** (LGTM).
2. Có mục chưa đạt → sửa tài liệu theo từng mục checklist, rồi kết thúc (**không chạy lại vòng review**).
3. Ghi tóm tắt thay đổi sau khi sửa (dùng trong Bước 5).

> Review chỉ chạy **1 lần** - không lặp lại. Nếu sau khi sửa vẫn còn vấn đề chưa giải quyết → ghi nhận vào Bước 5 làm vấn đề tồn đọng.

> ✅ Đánh dấu `[x]` mục #5.

---

## Bước 4: Rà soát tác động lên ADR & Business Rules

> **Mục đích tại bước này:** kiểm tra giải pháp có làm **lỗi thời hoặc cần cập nhật** tài liệu governance không.
> Khác với Bước 1.2 là kiểm tra vi phạm — ở đây kiểm tra xem tài liệu đã đúng nhưng cần bổ sung/chỉnh sửa để phản ánh thực tế mới.

Dùng danh sách ADR và business-rules đã ghi nhận ở Bước 1.2, điền vào bảng:

| Loại | File | Giải pháp có làm lỗi thời không? | Mô tả tác động |
|------|------|----------------------------------|----------------|
| ADR | `.github/ADR/[tên]` | Có / Không | [nếu Có: mô tả cụ thể] |
| Business Rule | `.github/business-rules/[path]` | Có / Không | [nếu Có: mô tả cụ thể] |

Với **mỗi hàng "Có"**, hỏi user:

    ⚠️ [Loại]: `[file]` — [mô tả tác động]

    Có cần cập nhật không?
    - A) Cập nhật nội dung hiện có — agent hỗ trợ soạn
    - B) Tạo ADR mới (chỉ áp dụng với ADR, khi giải pháp đủ lớn để thành quyết định riêng)
    - C) Giữ nguyên — ghi chú vào nc_ rằng tài liệu chưa được cập nhật

> Chờ user chọn từng mục. Không tự cập nhật khi chưa được xác nhận.

Nếu tất cả hàng đều "Không" → ghi nhận: `✅ Không có ADR/business rule nào cần cập nhật.`

> ✅ Đánh dấu `[x]` mục #6.

---

## Bước 5: Báo cáo kết quả

    ## Kết quả tạo tài liệu nâng cấp

    **File:** `{ProjectChính}/Docs/Nâng-cấp/yyyyMMdd-nc_{slug}.md`
    **Project:** [tên project]
    **Số lần review:** 1/1
    **Trạng thái cuối:** ✅ Đã duyệt / ⚠️ Còn [X] vấn đề chưa giải quyết

    ### Lịch sử review:
    - Lần 1 (duy nhất, inline checklist): [tóm tắt mục checklist chưa đạt + kết quả sửa]

    ### Tài liệu governance cần cập nhật:
    - [tên file]: [quyết định của user — A/B/C]
    - ✅ Không có (nếu không phát hiện tác động)

    ### Vấn đề còn tồn đọng (nếu có):
    - [ ] ...

    ### ✅ Kiểm tra encoding trước khi commit:
    - [ ] File markdown không chứa `|\n` (literal pipe + backslash + n) trong bảng
    - [ ] Không dùng smart quotes (`"` hoặc `'`), chỉ dùng ASCII straight quotes
    - [ ] Không dùng em-dash (`—`), chỉ dùng hyphen (`-`)
    - [ ] File save UTF-8 encoding (không BOM)
    - [ ] Model có thể parse file JSON khi gửi lên để review (test: gọi model với file content)

**🔴 DỪNG - Chờ user quyết định:** Báo cáo xong → **KHÔNG tự ý làm tiếp**. Chờ user chọn 1 trong 3:
- **A) Sửa tiếp tài liệu** — theo từng góp ý của user
- **B) Sang code** — user mở phiên mới với prompt `ppt-nc-toan-trinh.prompt.md` (prompt này chỉ dừng ở tạo tài liệu)
- **C) Kết thúc** — ghi nhận kết quả

> ✅ Đánh dấu `[x]` mục #7 (sau khi user quyết định).
