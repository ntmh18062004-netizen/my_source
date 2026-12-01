---
description: Review code sau khi triển khai — kiểm tra tính đúng đắn, đầy đủ, chuẩn logic so với tài liệu thiết kế. Tự động hóa bằng check-for-skill (tĩnh) + check-for-runtime (Playwright). Chỉ review thủ công những thứ script không kiểm tra được.
---

# Review Code Sau Khi Triển Khai

> **Mục đích:** Kiểm soát chất lượng code sau khi triển khai — đảm bảo đúng, đủ, chuẩn so với tài liệu thiết kế và các skill của dự án.
>
> **Đầu vào:** File tài liệu giải pháp (Giai đoạn 1) + Code đã triển khai (Giai đoạn 2)
>
> **Trình tự 6 bước (tự động hóa → bổ sung thủ công → commit):**
> B1-Đọc tài liệu → B2-Chạy check-for-skill (auto) → B3-Chạy check-for-runtime (auto) → B4-Review bổ sung thủ công → B5-Báo cáo → B6-Commit

---

## 🚀 Nguyên Tắc Cốt Lõi

> **Script làm trước, agent review sau.** Mọi bước có thể tự động đều được chạy qua script trong `checklist-sau-code`. Agent CHỈ can thiệp thủ công những phần script không kiểm tra được.

| Giai đoạn | Công cụ | Thời gian ~ |
|-----------|---------|:-----------:|
| **GĐ1 — Static check** | `check-for-skill/check-all.cjs` | 10-30s |
| **GĐ2 — Runtime check** | `check-for-runtime/runtime-check.cjs` | 30-90s |
| **GĐ3 — Manual bổ sung** | Agent đọc code + browser | 3-5 phút |

---

## B1 — Đọc Tài Liệu & Xác Định Phạm Vi

`read_file` toàn bộ file tài liệu giải pháp.

> **🔍 Tra cứu codebase:** Dùng `search_graph` / `trace_path` / `get_architecture` (codebase-memory-mcp) để tra cứu Portal, thư mục feature, shortName, route, menu, file cần tạo/sửa, API endpoint.
>
> **🚫 CẤM dùng:** `grep_search`, `file_search`, `semantic_search`, `vscode_listCodeUsages`.

> Nếu tài liệu không có dòng `✅ APPROVED` hoặc user chưa xác nhận → **DỪNG**.

**Xác định các biến cho bước sau:**

| Biến | Giá trị | Ví dụ |
|------|---------|-------|
| `PORTAL_PATH` | Đường dẫn thư mục portal | `src/modules/KetoanApp` |
| `FEATURE_PATH` | Đường dẫn feature (tùy chọn) | `features/danh-muc/khach-hang` |
| `PORTAL_NAME` | Tên portal (cho runtime-check) | `ketoan`, `invoice` |

---

## B2 — 🤖 Chạy Script Tĩnh `check-for-skill` (Tự Động)

> Script này thay thế **toàn bộ** việc kiểm tra thủ công ở B2→B7 của prompt cũ.

### Chạy lệnh

```bash
# Check toàn bộ portal (nếu không có feature cụ thể)
node .claude/skills/checklist-sau-code/scripts/check-for-skill/check-all.cjs {PORTAL_PATH}

# Check 1 feature cụ thể
node .claude/skills/checklist-sau-code/scripts/check-for-skill/check-all.cjs {PORTAL_PATH} {FEATURE_PATH}
```

### 📤 Cách đọc output (tối ưu token)

> `check-all.cjs` **CHỈ in các check FAIL** — không in PASS. Mỗi lỗi gồm đủ thông tin:
> `file:dòng: [loại lỗi] mô tả — nội dung dòng vi phạm` + dòng `→ Fix: đọc skill [path]`.
> Cuối cùng là summary: `=== SUMMARY: N/34 checks FAIL ===` + `Failed: check-x.cjs, ...`.
>
> **Agent xử lý:**
> 1. Chỉ quan tâm các file trong `{FEATURE_PATH}` đang làm — bỏ qua lỗi code cũ ngoài phạm vi (ghi nhận tồn đọng).
> 2. Lỗi thuộc feature → đọc skill gợi ý ở dòng `→ Fix:` → sửa → chạy lại đến khi feature sạch.
> 3. Không cần đọc lại từng file kiểm tra — script đã chỉ đúng file:dòng.

### 36 script tự động chạy — ánh xạ với bước thủ công cũ

| Script | Kiểm tra | Thay thế bước cũ | Sev |
|--------|----------|:----------------:|:---:|
| `check-naming.cjs` | Tên file đúng pattern (Page/Dialog/Hook/Service), folder kebab-case | B2.2 | ⚠️ |
| `check-barrel.cjs` | Barrel `index.ts` export đủ sibling | B2.2 | ⚠️ |
| `check-dead-files.cjs` | File không được import bởi ai (dead code) | B2 | ⚠️ |
| `check-any.cjs` | `:any`, `as any`, `<any>` | B3 | 🔴 |
| `check-console.cjs` | `console.log/console.error` (phải dùng `ApiLogger`) | B3 | 🟡 |
| `check-vietnamese.cjs` | Comment tiếng Việt đúng encoding | B3 | 🟡 |
| `check-import-order.cjs` | Thứ tự import: React → shared → types → services → hooks → components | B3 | ⚠️ |
| `check-import-paths.cjs` | Import relative path resolve đúng file không | B3 | 🔴 |
| `check-layer.cjs` | API call / business logic trong file `.tsx` | B3 + B5.1 | 🔴 |
| `check-shared.cjs` | `@/shared/` hoặc `@/modules/business` còn sót (portal đã tách độc lập) | B3 | 🔴 |
| `check-encoding.cjs` | UTF-8 corrupt tiếng Việt (PowerShell double-encode) | B3 | 🔴 |
| `check-syntax.cjs` | Brace/parentheses/JSX tag mismatch | B3 | 🔴 |
| `check-closing-tags.cjs` | `</span>` → `}` hỏng, mixed quotes | B3 | 🔴 |
| `check-dup-keys.cjs` | Duplicate keys trong object literal | B3 | 🔴 |
| `check-ts-strict.cjs` | tsconfig `strict:true`, type safety score | B3 | 🔴 |
| `check-circular-deps.cjs` | Import vòng tròn A→B→C→A | B3 | 🔴 |
| `check-unused-deps.cjs` | npm packages trong `package.json` không dùng đến | B3 | 🟡 |
| `check-hook-patterns.cjs` | Hook pattern: useCallback+useEffect, reset page=1 khi filter đổi | B5.2 | 🔴 |
| `check-api-service.cjs` | `try/catch` trong service, thiếu `BASE_PATH`, deprecated import, thiếu `static` | B4.4 | 🔴 |
| `check-api-validation.cjs` | `toast.error` thay vì `ValidationErrorDialog` khi API fail | B5.4 | 🔴 |
| `check-validate.cjs` | HTML5 validation, onBlur, gate-keeper, progressive helper | B7.1 | 🔴 |
| `check-date-input.cjs` | `<input type="date">`, `format()` thủ công, DatePicker | B7.2 | 🟡 |
| `check-md-tailwind.cjs` | `md:flex/md:hidden/md:w-*` trong layout (phải dùng `sm:`) | B6 | 🟡 |
| `check-grid-span.cjs` | Grid column span validation | B6 | 🟡 |
| `check-cross-imports.cjs` | Import xuyên portal không hợp lệ | B8 | 🔴 |
| `check-performance-react.cjs` | 12 checks: inline object/array JSX, `useState(fn())`, thiếu deps, thiếu key, infinite loop patterns, Context value inline, unstable nested component | B3 | 🔴 |
| `check-performance-bundle.cjs` | 6 checks: import namespace nặng, icon bulk, `export *`, page ko lazy, CSS-in-JS runtime, CDN import | B3 | 🟡 |
| `check-performance-render.cjs` | 5 checks: tính toán nặng ko useMemo, useLayoutEffect chặn paint, component >500 dòng, lazy thiếu Suspense, JSON.stringify trong render | B3 | 🔴 |
| `check-file-size.cjs` | File `.ts`/`.tsx` > 500 dòng → phải tách thành sub-components (UI) hoặc hooks nhỏ hơn (logic). Bỏ qua barrel `index.*`, `*.d.ts`, `*.test.*`/`*.spec.*`, file có marker `// @check-file-size-ignore` | B3 | 🔴 |
| `check-app-isolation.cjs` | **Quy hoạch cô lập app:** mỗi domainApp (SsoApp, InvoiceApp, KetoanApp...) CHỈ được dùng code/util/hook/component trong chính app đó. Cấm import ra ngoài app: relative `../../XxxApp/...`, alias `@/modules/XxxApp/...`, `@/shared/...`, absolute `src/modules/XxxApp/...` | B8 | 🔴 |
| `check-menu-routes.cjs` | **Đứt liên kết menu → route:** mỗi `id` trong menu item (NavMenu/TopMenu) phải có entry trong `pageIdToPath` hoặc `ssoPageIdToPath` của route config. Menu có `id` nhưng không có route mapping → click menu không navigate → dead link runtime | B8 | 🔴 |
| `check-security.cjs` | 16 checks: hardcoded secrets, XSS, insecure storage, eval, tabnabbing, HTTP URL, sensitive logging, Math.random, open redirect, iframe sandbox | B3 | 🔴 |
| `check-a11y.cjs` | Accessibility: `<img>` thiếu alt, `<button>` thiếu type, `<input>` thiếu label, heading skip, tabIndex>0, autofocus | B3 | 🟡 |
| `check-dialog.cjs` | **Dialog maxWidth: `DialogContent` có `w-[...]` nhưng thiếu prop `maxWidth` → width KHÔNG hiệu lực (bị giới hạn `sm:max-w-lg` 512px); `maxWidth=` nhét sai trong className; `maxWidth` ≠ `w-[...]` mismatch** | B4.2 | 🔴 |

> 🔴 = CRITICAL (gây lỗi build/runtime) | 🟡 = HIGH (vi phạm convention) | ⚠️ = WARNING (nên sửa)

### 📚 Ánh xạ Script → Skill (dùng khi script báo lỗi)

> **Quy tắc:** Khi script báo FAIL, agent PHẢI `read_file` skill tương ứng trước khi sửa — không tự suy diễn. Skill cung cấp quy tắc CHÍNH THỨC để đối chiếu xem code sai hay script báo sai (false positive).

| Script báo lỗi | Skill cần đọc | Áp dụng cho |
|----------------|---------------|-------------|
| `check-naming.cjs` | `dat-ten` | Tên file, folder, class, component, hook, service |
| `check-barrel.cjs` | `cau-truc-du-an` | Barrel `index.ts`, cấu trúc thư mục |
| `check-dead-files.cjs` | `cau-truc-du-an` | File không được import → xóa hoặc tái sử dụng |
| `check-any.cjs` | `quy-tac-code` | Cấm `any`, strict typing |
| `check-console.cjs` | `quy-tac-code` | Dùng `ApiLogger` thay `console.log` |
| `check-vietnamese.cjs` | `quy-tac-code` | Comments tiếng Việt chuẩn encoding |
| `check-import-order.cjs` | `quy-tac-code` | Thứ tự import |
| `check-import-paths.cjs` | `cau-truc-du-an` | Import relative path đúng |
| `check-layer.cjs` | `tich-hop-api-ui` | Không API/business logic trong `.tsx` |
| `check-shared.cjs` | `cach-refactor-kien-truc-doc-lap` | Portal đã tách độc lập, không dùng `@/shared/` root |
| `check-encoding.cjs` | `sua-file-an-toan` | UTF-8 corrupt, PowerShell double-encode |
| `check-syntax.cjs` | `sua-file-an-toan` | Cú pháp sai, thiếu braces/JSX tags |
| `check-closing-tags.cjs` | `sua-file-an-toan` | Tag đóng sai, quotes lẫn lộn |
| `check-dup-keys.cjs` | `sua-file-an-toan` | Duplicate keys trong object |
| `check-ts-strict.cjs` | `quy-tac-code` | TypeScript strict mode |
| `check-circular-deps.cjs` | `cau-truc-du-an` | Import vòng tròn |
| `check-unused-deps.cjs` | `cau-truc-du-an` | npm packages không dùng |
| `check-hook-patterns.cjs` | `tich-hop-api-ui` + `filter-phan-trang` | Hook pattern, pagination |
| `check-api-service.cjs` | `tao-apiservice` | API Service pattern, try/catch, BASE_PATH, deprecated |
| `check-api-validation.cjs` | `tich-hop-api-ui` | `ValidationErrorDialog` thay `toast.error` khi API fail |
| `check-validate.cjs` | `validate-input` | Validate form, onBlur, progressive helper |
| `check-date-input.cjs` | `date-input` | DatePicker, format date |
| `check-md-tailwind.cjs` | `tao-ui-giao-dien` | `md:` → `sm:` cho Tailwind |
| `check-grid-span.cjs` | `tao-ui-giao-dien` | Grid layout |
| `check-cross-imports.cjs` | `cach-refactor-kien-truc-doc-lap` | Import xuyên portal |
| `check-performance-react.cjs` | `quy-tac-code` | Hiệu năng React (memo/callback/deps) |
| `check-performance-bundle.cjs` | `quy-tac-code` | Bundle size, lazy load |
| `check-performance-render.cjs` | `quy-tac-code` | Render performance, useMemo |
| `check-file-size.cjs` | `quy-tac-code` | File `.ts`/`.tsx` > 500 dòng → tách thành sub-components/hooks |
| `check-app-isolation.cjs` | `cach-refactor-kien-truc-doc-lap` | Mỗi app chỉ dùng code trong app đó — không import xuyên app |
| `check-menu-routes.cjs` | `tao-layout-navmenu-topmenu` | Menu `id` có trong pageIdToPath không — đứt liên kết → click không đi đâu |
| `check-security.cjs` | `quy-tac-code` | Bảo mật (XSS, secrets, eval...) |
| `check-a11y.cjs` | `tao-ui-giao-dien` | Accessibility (alt, label, heading...) |
| `check-dialog.cjs` | `tao-ui-dialog` | Dialog kích thước: maxWidth prop bắt buộc khi có w-[...], không nhét vào className, maxWidth khớp w-[...] |

> **Lưu ý về script:** Script là công cụ hỗ trợ, không phải chân lý tuyệt đối. Có thể xảy ra:
> - **False positive:** Script báo lỗi nhưng code đúng theo skill → bỏ qua, ghi nhận để sửa script sau
> - **False negative:** Script PASS nhưng code sai skill → đọc skill để phát hiện thủ công
> - **Script crash / lỗi runtime:** Script có lỗi → **báo user** kèm log lỗi, không tự sửa script trừ khi user yêu cầu
>
> Khi nghi ngờ script sai → đọc skill → nếu code đúng skill → báo user: "Script [tên] báo lỗi nhưng code đúng theo skill [tên]. Có thể script cần sửa."

### Xử lý kết quả

1. **PASS hết** (summary `0/34 checks FAIL`) → ✅ Chuyển sang B3
2. **Có FAIL** → **Lọc theo scope:** chỉ fix lỗi thuộc `{FEATURE_PATH}` đang làm; lỗi file ngoài feature/code cũ → ghi nhận tồn đọng. Với lỗi trong scope → đọc skill ở dòng `→ Fix:` → sửa → chạy lại đến khi hết lỗi trong scope
3. **Không fix được** (vd: `any` từ code cũ không trong scope) → ghi nhận vào báo cáo tồn đọng

---

## B3 — 🤖 Chạy Script Runtime `check-for-runtime` (Tự Động)

> Script này thay thế **toàn bộ** B9 (Playwright thủ công) của prompt cũ.

### Chạy lệnh

```bash
# Check toàn bộ portal (tự tìm tất cả page + dialog)
node .claude/skills/checklist-sau-code/scripts/check-for-runtime/runtime-check.cjs {PORTAL_NAME}

# Check 1 feature cụ thể
node .claude/skills/checklist-sau-code/scripts/check-for-runtime/runtime-check.cjs {PORTAL_NAME} {FEATURE_PATH}
```

### Script tự động làm gì?

```
1. Mở Chromium headless → đăng nhập (từ .github/assets/account-test.md)
2. Duyệt từng hash route → dừng 2s mỗi page
3. Bắt lỗi: console.error / pageerror / requestfailed / HTTP 500 / Vite error overlay
4. Nếu có feature → quét pages/*Page.tsx → dialogs/*Dialog.tsx → click nút Thêm test dialog
5. Báo cáo: PASS/FAIL + danh sách lỗi kèm file
```

### Các lỗi script bắt được

| Loại lỗi | Ví dụ |
|----------|-------|
| `console.error` | `XXX is not defined`, `Cannot read properties of undefined` |
| `pageerror` | Uncaught exception, white screen |
| `requestfailed` | Import sai path → 404 |
| `HTTP 500` | Server crash |
| Vite error overlay | Compile error lúc runtime |

### Cơ chế chống spam

| Cơ chế | Giới hạn |
|--------|:------:|
| Tổng lỗi tối đa / session | 50 |
| Tối đa mỗi loại lỗi | 15 |
| Tối đa lỗi mỗi page | 10 |
| Dedup lỗi trùng (chuẩn hóa số) | ✅ |
| Lọc 3rd-party (chrome-extension, Vite internal, React DevTools) | ✅ |

### Xử lý kết quả

1. **PASS** → ✅ Chuyển sang B4
2. **Có lỗi runtime** → Phân tích → **fix** → chạy lại
3. **Lỗi 404 API** → BE chưa deploy → ghi nhận tồn đọng
4. **Không login được** → Báo user kiểm tra server

---

## B4 — 🔍 Review Bổ Sung Thủ Công

> **CHỈ làm những việc script KHÔNG tự động kiểm tra được.** Không đọc lại từng file để check `any`, `console.log`, import order... (đã có script làm).

### B4.1 — API Field Mapping (B4.2-B4.3 cũ)

Script `check-api-service.cjs` chỉ kiểm tra **pattern** (try/catch, BASE_PATH, deprecated import). KHÔNG kiểm tra được field mapping với BE doc.

- [ ] `read_file` service → đối chiếu từng endpoint với tài liệu BE:
  - HTTP method đúng? URL path đúng?
  - **Tên field FE GIỐNG HỆT BE** — không đổi tên, không viết tắt
  - VD: BE `accountNumber` → FE `accountNumber` (không `accNum`)
- [ ] Số lượng method trong service ≥ số endpoint BE → thiếu → **CRITICAL**

### B4.2 — UI Layout Trực Quan (B6 cũ)

Script không kiểm tra được visual layout. Mở browser xác nhận:

- [ ] **Master Page:** `open_browser_page` → `read_page` → verify: Header (`DmPageHeader`) → Filters (`DmSearchToolbar`) → Table (`DmTable`) → Pagination (`DmTablePagination`)
- [ ] **Dialog:** Mở dialog → verify `maxWidth`, 3 mode (View/Create/Edit), FK dùng `SearchCombobox`
- [ ] **Buttons:** CSS class `btn-primary`/`btn-secondary`/`btn-danger` — không `bg-*` trực tiếp
- [ ] **Filter:** `DmTablePagination` component, debounce 800ms, nút Làm mới

> Nếu cần review CHI TIẾT UI convention (format, alignment, màu sắc, badge, truncate...), dùng prompt chuyên biệt: `.claude/commands/prompt-review-ui-convention.md`

### B4.3 — Routes & Menu (B8 cũ)

Script `check-cross-imports.cjs` chỉ kiểm tra import xuyên portal. KHÔNG kiểm tra được:

- [ ] Route đã đăng ký? `pageId` khớp `PAGE_ID` trong page?
- [ ] Menu đã thêm? Export đủ: `TOP_MENU_ITEMS`, `NAV_MENU_ITEMS`, `PAGE_TO_TOP_MENU`...
- [ ] `pageIdToPath` + `defaultPageByTopMenu` có entry mới?

### B4.4 — Validate Runtime Thủ Công (B9.5 cũ)

`runtime-check.cjs` chỉ kiểm tra console errors, không tương tác form. Nếu có dialog quan trọng:

- [ ] Mở dialog → gõ `100000` vào input số → verify hiển thị `100.000` (formatNumber)
- [ ] Mở dialog → gõ `100000` vào input số → verify hiển thị `100.000` (formatNumber)
- [ ] Progressive helper (Email/Phone/TaxCode): gõ từng ký tự → verify message đổi màu
- [ ] DatePicker: chọn ngày → verify state `yyyy-MM-dd`, UI `dd-MM-yyyy`

### B4.5 — TypeScript Compile Check

- [ ] `get_errors` → 0 TypeScript errors
- [ ] Nhánh git hiện tại là `development` — `git branch --show-current`

---

## B5 — Báo Cáo Kết Quả

```
## 📋 Báo Cáo Review — {Tên tính năng}

### Kết quả tự động

| Giai đoạn | Script | Kết quả | Issues |
|-----------|--------|:-------:|:------:|
| GĐ1 — Static | `check-all.cjs` | ✅ / ❌ | N issues |
| GĐ2 — Runtime | `runtime-check.cjs` | ✅ / ❌ | N errors |

### Kết quả thủ công

| Hạng mục | Kết quả |
|----------|:-------:|
| B4.1 — API Field Mapping vs BE | ✅ / ❌ |
| B4.2 — UI Layout trực quan | ✅ / ❌ |
| B4.3 — Routes & Menu | ✅ / ❌ |
| B4.4 — Validate Runtime thủ công | ✅ / ❌ / N/A |

### Lỗi đã fix

| # | Lỗi | Script phát hiện | File | Fix |
|---|-----|:---------------:|------|-----|

### Vấn đề tồn đọng

| # | Vấn đề | Loại | Lý do |
|---|--------|:----:|-------|

### Kết luận

- ✅ **PASS** — Tất cả critical đã fix
- ❌ **FAIL** — Còn critical, cần sửa (liệt kê)
```

---

## B6 — Commit & Đóng Task

1. `get_errors` → 0 errors
2. `git status --short` → `git add` → `git commit`
3. `git log origin/development..HEAD --oneline` → đếm
4. ≥ 5 commit → `git push origin development`
5. `mcp_hub-mcp_inbox-completed(taskId)` / đóng bug

---

## Tổng Kết

```
✅ Tài liệu: [đường dẫn] | Tính năng: [tên] | Portal: [portal]
✅ GĐ1 check-all: [PASS/FAIL] | GĐ2 runtime-check: [PASS/FAIL]
✅ Manual review: B4.1 API mapping | B4.2 UI layout | B4.3 Routes | B4.4 Validate
✅ Runtime errors: [số] | Commit: [hash] | Push: [N]
✅ Task/Bug: [đã đóng / chưa verify]
```

---

## 📊 So Sánh Với Prompt Cũ

| Tiêu chí | Prompt cũ (11 bước) | Prompt mới (6 bước) |
|----------|:---:|:---:|
| **Thời gian review** | 20-40 phút | 5-10 phút |
| **Số bước thủ công** | 8 bước (B2→B9) | 1 bước (B4) |
| **Độ phủ kiểm tra** | ~25 rules | 33 rules (tĩnh) + runtime |
| **Phát hiện lỗi** | Phụ thuộc agent đọc kỹ | Script quét toàn bộ file |
| **Bảo mật** | Không check | 16 checks (XSS, secrets, injection...) |
| **Hiệu năng** | Không check | 23 checks (React perf + bundle + render) |
| **Accessibility** | Không check | 7 checks (a11y) |
| **Circular deps** | Không check | DFS graph cycle detection |
| **Runtime errors** | Agent click từng nút | Script tự động duyệt toàn bộ page |
