# Rule 03 - Phase 1: Tạo tài liệu nâng cấp (đến GATE 1)

> Nạp khi bắt đầu Phase 1. Sau khi nạp -> gọi bằng tên, không đọc lại.
> Đồng bộ checklist #1->#7 vào `TodoWrite` trước khi bắt đầu.

## Nhánh rẽ theo ncDocPath

> Xác định ngay từ đầu Phase 1, trước Pre-flight:

**Nếu `ncDocPath` được cung cấp** (tài liệu nc_ đã tồn tại):
1. **Skip** Pre-flight + mục 1.1-1.3 + Bước 2 (tạo file mới)
2. Vào thẳng **Bước 3 (Review tài liệu bằng checklist inline)** với file đã chỉ định
3. Review xong -> Báo cáo Phase 1 (GATE 1) -> sang Phase 2 (code theo tài liệu có sẵn)

**Nếu `ncDocPath` bỏ trống** (tạo tài liệu mới):
1. Pre-flight -> 1.1 -> 1.2 -> 1.3 -> Bước 2 (tạo file) -> Bước 3 (review) -> ...

## Pre-flight: Kiểm tra đầu vào

Kiểm tra `upgradeDescription` có đủ **3 yếu tố** không:
1. Nghiệp vụ / tính năng cụ thể là gì?
2. Module / project nào bị ảnh hưởng?
3. Vấn đề cần giải quyết là gì (lỗi, thiếu tính năng, refactor...)?

Thiếu bất kỳ yếu tố nào -> **dừng ngay**, hỏi user:

    ⚠️ Mô tả chưa đủ rõ để tạo tài liệu. Vui lòng bổ sung:
    - [ ] Nghiệp vụ/tính năng cụ thể là gì?
    - [ ] Module/project nào bị ảnh hưởng?
    - [ ] Vấn đề cần giải quyết là gì?

> Chờ user bổ sung. Chỉ tiếp tục khi đủ 3 yếu tố.

> ✅ Đánh dấu `[x]` mục #1.

## 1.1 Xác định project tác động

- **Project chính** theo danh sách trong `.claude/instructions/architecture.instructions.md`
- **Thư mục đặt tài liệu:** `{ProjectChính}/Docs/Nâng-cấp/`
- **Slug file:** tối đa 5 từ, không dấu, dùng dấu `-` (ví dụ: `monitor-invoice-partner`)
- **Tên file:** `yyyyMMdd-nc_{slug}.md` (ngày thực tế khi chạy)

> Tác động nhiều project mà không rõ project chính -> **XIN XÁC NHẬN GIẢI PHÁP**.

## 1.2 Đọc tài liệu governance - CHỈ phần chưa auto-load

> ⚠️ **Tối ưu ngữ cảnh:** Claude Code chỉ auto-load `CLAUDE.md` (gốc workspace + sub-project). **KHÔNG `Read` lại** các `CLAUDE.md` đã nằm trong system prompt. Các file `.github/instructions/*.instructions.md` KHÔNG tự nạp — chỉ `Read` khi thực sự cần.
>
> Chỉ đọc các file **CHƯA có** trong system prompt:
1. `.github/glossary.md` - nếu cần thuật ngữ domain
2. `.claude/skills/README.md` -> xác định skill phù hợp -> đọc `SKILL.md` liên quan
3. `.github/business-rules/` liên quan -> vi phạm -> **dừng, XIN XÁC NHẬN**
4. `.github/ADR/` liên quan -> vi phạm ADR -> **dừng, XIN XÁC NHẬN**
5. `sasuco-{ProjectChính}/.github/business-rules/README.md` - quy định nghiệp vụ riêng
6. `sasuco-{ProjectChính}/.github/system-rules/README.md` - quy chuẩn kỹ thuật riêng

> ⚠️ **Quy tắc bắt buộc:** Nếu business-rules/system-rules của project có quy định liên quan -> giải pháp PHẢI tuân thủ. Mâu thuẫn -> **dừng, XIN XÁC NHẬN GIẢI PHÁP**.
> Nếu không tìm được skill phù hợp -> **XIN XÁC NHẬN GIẢI PHÁP**.

Liệt kê sau khi đọc xong:
- ✅ Skills áp dụng / ❌ Skills cần nhưng không tồn tại
- 📋 ADR đã đọc: [danh sách - dùng lại ở Bước 6]
- 📋 Business rules project `{ProjectChính}`: [tóm tắt, hoặc "Không có quy định liên quan"]
- 📋 System rules project `{ProjectChính}`: [tóm tắt, hoặc "Không có quy chuẩn liên quan"]

> ✅ Đánh dấu `[x]` mục #2.

## 1.3 Khảo sát codebase thực tế

> Mục đích: lấy dữ liệu thực cho Section 2 (Hiện trạng). Không suy đoán.

Tìm và đọc:
- Controller xử lý endpoint liên quan
- Service xử lý logic nghiệp vụ
- Repository/Document nếu có thay đổi data layer
- DTO hiện tại nếu có thay đổi request/response

> ✅ Đánh dấu `[x]` mục #3.

## Bước 2: Kiểm tra file tồn tại & Tạo tài liệu

File đã tồn tại -> hỏi user: *"File đã tồn tại. Ghi đè hay tạo file mới với suffix khác?"* -> chờ xác nhận.

### ⚠️ Encoding & Markdown Format Check (bắt buộc)

> 🚨 **Nội dung tài liệu BẮT BUỘC viết tiếng Việt có dấu đầy đủ** (đúng quy tắc chung ở `CLAUDE.md` gốc - "Tương tác bằng tiếng Việt"). Quy tắc "không dấu" ở mục 1.1 **CHỈ áp dụng cho tên slug file** (`yyyyMMdd-nc_{slug}.md`), **KHÔNG áp dụng cho nội dung bên trong**. Đã ghi nhận trường hợp agent tự suy diễn nhầm "ASCII only" từ skill `mongodb/rules/02-migration-script.rule.md` (chỉ áp dụng cho script `mongosh`/`mongo` legacy shell, phạm vi hẹp) rồi lan sang viết cả tài liệu `.md` không dấu - đây là lỗi generalize sai phạm vi, không phải quy tắc đúng. Trước khi kết thúc Bước 2, agent tự rà lại: nội dung có bị viết không dấu do nhầm lẫn tương tự không.

- ❌ **CẤM** dùng `|\n` (literal pipe + backslash + n) trong bảng markdown - gây lỗi JSON parse
- ❌ **CẤM** dùng smart quotes (`"` `"` `'` `'`) - dùng ASCII straight quotes (`"` `'`)
- ❌ **CẤM** dùng em-dash (`-`) - dùng hyphen (`-`) hoặc double hyphen (`--`)
- ✅ Nhiều dòng trong ô table: dùng `<br>` hoặc tách nhiều row, **không dùng `|\n`**
- ✅ Lưu file UTF-8 (không BOM)

**Kiểm tra trước commit:**
```powershell
$content = [System.IO.File]::ReadAllText('path/file.md', [System.Text.Encoding]::UTF8)
if ($content -match '\|\s*\\n\s*\|') { Write-Warning "Found illegal |\n| in table" }
```

### Cấu trúc tài liệu (không để placeholder trống)

    # Nâng cấp: {tóm tắt upgradeDescription}

    **Ngày tạo:** <dd/MM/yyyy thực tế>
    **Project:** {Tên project chính}
    **Trạng thái:** Draft

    ---

    ## 1. Phạm vi tác động
    ### 1.1 Tổng quan (Project chính, Project phụ thuộc, Luồng nghiệp vụ, Loại tác động, Mức độ rủi ro, Phụ thuộc nc_ khác)
    ### 1.2 Danh sách file/module tác động (Project | File/Module | Loại thay đổi | Ghi chú)
    ### 1.3 Rủi ro chi tiết (Rủi ro cụ thể | Mức độ | Biện pháp xử lý)

    ## 2. Hiện trạng & Vấn đề
    ### 2.1 Hiện trạng thực tế (từ khảo sát 1.3 - không suy đoán)
    ### 2.2 Vấn đề cần giải quyết ([KT] kỹ thuật / [NV] nghiệp vụ)

    ## 3. Giải pháp nâng cấp
    ### 3.1 Hướng giải quyết (tại sao chọn, tại sao không chọn hướng khác)
    ### 3.2 Luồng xử lý sau nâng cấp (sơ đồ hoặc bước-by-bước)
    ### 3.3 API thay đổi (Endpoint | Method | Loại | Mô tả)
    ### 3.4 Data model thay đổi (Document/Collection/Field/DTO + ví dụ nếu phức tạp)

    ## 4. Trình tự thực hiện (thứ tự, bước sau phụ thuộc bước trước)
    Mỗi bước: Tên bước + Chi tiết + File cần tạo/sửa + 📖 Skill áp dụng (hoặc "Không có - convention chuẩn")

    ## 5. Checklist sau khi code xong
    ### Code & Build: [bước code] + Build: `dotnet build {ProjectChính}/{ProjectChính}.csproj`
    ### Hoàn thiện sau code: submit-api-doc + inbox FE (mọi thay đổi response kể cả additive) + commit-local-push-server
    ### Nếu phát sinh từ Bug: skill bug-fix-auto + không tự đóng bug
    ### Nếu phát sinh từ Inbox Task: skill inbox-task + inbox-completed khi verify

    ## 6. Tham chiếu
    - Skills áp dụng | ADR liên quan | Business rules (nền tảng + project) | System rules project | Source pattern tham chiếu

> ✅ Đánh dấu `[x]` mục #4.

## Bước 3: Review tài liệu bằng checklist inline (1 lần duy nhất)

> ⚠️ **Tối ưu cache & ngữ cảnh:** Review thực hiện **inline trong phiên chính** - **KHÔNG gọi subagent** (vỡ prefix cache ~16%, mất ngữ cảnh tài liệu). Inline giữ cache ~100% và có đủ ngữ cảnh.

Đối chiếu tài liệu với **`upgradeDescription`** và 5 checklist sau:

### Checklist 1 - Logic code có sai không?
- [ ] **Section 3 (Giải pháp):** luồng xử lý, điều kiện rẽ nhánh, xử lý ngoại lệ đúng nghiệp vụ?
- [ ] **Section 4 (Trình tự):** bước sau KHÔNG phụ thuộc ngược bước trước?
- [ ] **Code mẫu (nếu có):** tên biến, method, kiểu dữ liệu, cú pháp đúng?

### Checklist 2 - Ảnh hưởng tới code nghiệp vụ khác
- [ ] Đã rà soát file/service **gọi đến hoặc được gọi bởi** vùng code thay đổi?
- [ ] API/DTO: đã so sánh **response schema cũ vs mới** (thêm/sửa kiểu/đổi tên/xóa field)?
- [ ] **Mọi thay đổi response (kể cả additive)** đều ghi vào checklist inbox FE? 🚨 CẤM tự suy luận "additive nên không cần"

### Checklist 3 - Nguy cơ gây lỗi (crash, exception, mất dữ liệu)
- [ ] Null reference / chia cho 0 / ép kiểu sai?
- [ ] Transaction không rollback / race condition?
- [ ] Thiếu try/catch / index hoặc collection không tồn tại?

### Checklist 4 - Thừa hoặc overthinking
- [ ] Giải pháp phức tạp hơn cần thiết?
- [ ] Trùng lặp logic đã có sẵn, abstraction thừa, viết lại thứ nền tảng đã cung cấp?

### Checklist 5 - Cấu trúc tài liệu & tuân thủ governance
- [ ] Đủ 6 sections, không placeholder trống?
- [ ] Không vi phạm architecture/business-rules/system-rules của project?

**Xử lý kết quả:** Tất cả đạt -> kết thúc. Có mục chưa đạt -> sửa theo từng mục, rồi kết thúc (**không chạy lại vòng review**). Ghi tóm tắt thay đổi (dùng ở báo cáo Phase 1).

> ✅ Đánh dấu `[x]` mục #5.

## Bước 4: Rà soát tác động lên ADR & Business Rules

Dùng danh sách ADR/business-rules ghi nhận ở 1.2, điền bảng:

| Loại | File | Giải pháp làm lỗi thời? | Mô tả tác động |
|------|------|--------------------------|----------------|
| ADR | `.github/ADR/[tên]` | Có / Không | [nếu Có: mô tả] |
| Business Rule | `.github/business-rules/[path]` | Có / Không | [nếu Có: mô tả] |

Với **mỗi hàng "Có"**, hỏi user:
    ⚠️ [Loại]: `[file]` - [mô tả tác động]
    Có cần cập nhật không?
    - A) Cập nhật nội dung hiện có - agent hỗ trợ soạn
    - B) Tạo ADR mới (chỉ với ADR, khi giải pháp đủ lớn)
    - C) Giữ nguyên - ghi chú vào nc_ rằng chưa cập nhật

> Chờ user chọn từng mục. Không tự cập nhật khi chưa xác nhận.
> Tất cả "Không" -> ghi nhận: `✅ Không có ADR/business rule nào cần cập nhật.`

> ✅ Đánh dấu `[x]` mục #6.

## Bước 5: Báo cáo Phase 1 -> 🔴 GATE 1

    ## Kết quả Phase 1 - Tạo tài liệu nâng cấp

    **File:** `{ProjectChính}/Docs/Nâng-cấp/yyyyMMdd-nc_{slug}.md`
    **Project:** [tên project]
    **Review:** 1 lần (inline checklist) - [kết quả từng checklist 1->5]
    **Trạng thái cuối:** ✅ Đã duyệt / ⚠️ Còn [X] vấn đề chưa giải quyết

    ### Lịch sử review:
    - Lần 1 (duy nhất, inline checklist): [mục chưa đạt + kết quả sửa]

    ### Tài liệu governance cần cập nhật:
    - [tên file]: [quyết định user - A/B/C]
    - ✅ Không có (nếu không phát hiện)

    ### Vấn đề còn tồn đọng (nếu có):
    - [ ] ...

    ### ✅ Kiểm tra encoding trước khi sang Phase 2:
    - [ ] Không chứa `|\n` trong bảng | Không smart quotes | Không em-dash | UTF-8 không BOM

**🔴 GATE 1:** Báo cáo xong -> **DỪNG, chờ user gõ "OK"**.
**➡️ Gate tiếp theo: Phase 2 - Code theo tài liệu** (nạp `04-phase2-code.rule.md` khi nhận "OK").

> ✅ Đánh dấu `[x]` mục #7 (sau khi user xác nhận).
