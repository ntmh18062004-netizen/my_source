---
name: review-sau-code
description: 'Review code sau khi triển khai (Claude Code) — 6 bước: đọc tài liệu → script tĩnh check-for-skill (34 checks) + `npm run type-check` bắt buộc (bắt lỗi "used before declaration"/TDZ mà 34 check regex và Playwright đều bỏ sót) → script runtime check-for-runtime (Playwright) → review bổ sung thủ công (API mapping, UI, routes/menu, validate) → báo cáo → commit. Dùng khi: vừa code xong 1 feature/fix trong bất kỳ portal nào (KetoanApp, SsoApp, KiemThuApp, BaseIndexApp...), cần kiểm tra trước khi commit. Port từ `.github/prompts/prompt-review-sau-code.prompt.md`, thay các tool MCP không có ở Claude Code.'
---

# Review Code Sau Khi Triển Khai

> Bản port sang Claude Code của `.github/prompts/prompt-review-sau-code.prompt.md` +
> `.github/skills/checklist-sau-code/SKILL.md`. Script (`check-for-skill`, `check-for-runtime`)
> **giữ nguyên vị trí gốc** ở `.github/skills/checklist-sau-code/scripts/` — chỉ đổi cách agent
> gọi tool xung quanh cho khớp Claude Code (không có MCP `codebase-memory-mcp`, không tự động push).

> **Trình tự 6 bước:** B1-Đọc tài liệu → B2-`check-for-skill` (auto) + `type-check` (auto, **bắt buộc**)
> → B3-`check-for-runtime` (auto) → B4-Review bổ sung thủ công → B5-Báo cáo → B6-Commit (không tự push)

---

## 🚀 Nguyên Tắc Cốt Lõi

> **Script làm trước, agent review sau.** Mọi bước có thể tự động đều chạy qua script trong
> `checklist-sau-code`. Agent CHỈ can thiệp thủ công những phần script không kiểm tra được.

| Giai đoạn | Công cụ | Thời gian ~ |
|-----------|---------|:-----------:|
| **GĐ1 — Static check** | `check-for-skill/check-all.cjs` | 10-30s |
| **GĐ1.5 — TypeScript compiler** | `npm run type-check` (`tsc --noEmit`) | 5-20s |
| **GĐ2 — Runtime check** | `check-for-runtime/runtime-check.cjs` | 30-90s |
| **GĐ3 — Manual bổ sung** | Agent đọc code + browser | 3-5 phút |

> ⚠️ **GĐ1.5 KHÔNG được bỏ qua dù GĐ1 PASS hết.** `check-all.cjs` (34 check regex) và
> `check-for-runtime` (Playwright) đều **không** bắt được lỗi "dùng biến/hook trước dòng khai báo"
> (temporal dead zone) — xem lý do chi tiết ở B2.5.

---

## B1 — Đọc Tài Liệu & Xác Định Phạm Vi

`Read` toàn bộ file tài liệu giải pháp.

> **🔍 Tra cứu codebase:** Repo này **không có** MCP `codebase-memory-mcp` cho Claude Code — không
> dùng `search_graph`/`trace_path`/`get_architecture`. Thay bằng `Grep`/`Glob` để tìm nhanh
> symbol/route, hoặc `Agent` (subagent `Explore`) khi cần dò rộng trên nhiều thư mục/tên gọi khác
> nhau (xem `.claude/CLAUDE.md` § "Trước khi code").

> Nếu tài liệu không có dòng `✅ APPROVED` hoặc user chưa xác nhận → **DỪNG**.

**Xác định các biến cho bước sau:**

| Biến | Giá trị | Ví dụ |
|------|---------|-------|
| `PORTAL_PATH` | Đường dẫn thư mục portal | `src/modules/KetoanApp` |
| `FEATURE_PATH` | Đường dẫn feature (tùy chọn) | `features/danh-muc/khach-hang` |
| `PORTAL_NAME` | Tên portal (cho runtime-check) | `ketoan`, `kiemthu` |

---

## B2 — 🤖 Chạy Script Tĩnh `check-for-skill` (Tự Động)

### Chạy lệnh (dùng tool `Bash`/`PowerShell`)

```bash
# Check toàn bộ portal (nếu không có feature cụ thể)
node .github/skills/checklist-sau-code/scripts/check-for-skill/check-all.cjs {PORTAL_PATH}

# Check 1 feature cụ thể
node .github/skills/checklist-sau-code/scripts/check-for-skill/check-all.cjs {PORTAL_PATH} {FEATURE_PATH}
```

### 📤 Cách đọc output (tối ưu token)

> `check-all.cjs` **CHỈ in các check FAIL** — không in PASS. Mỗi lỗi gồm đủ thông tin:
> `file:dòng: [loại lỗi] mô tả — nội dung dòng vi phạm` + dòng `→ Fix: đọc skill [path]`.
> Cuối cùng là summary: `=== SUMMARY: N/34 checks FAIL ===` + `Failed: check-x.cjs, ...`.

**Xử lý:**
1. Chỉ quan tâm các file trong `{FEATURE_PATH}` đang làm — bỏ qua lỗi code cũ ngoài phạm vi (ghi nhận tồn đọng).
2. Lỗi thuộc feature → `Read` skill gợi ý ở dòng `→ Fix:` (nằm ở `.github/skills/<ten-skill>/SKILL.md`) → sửa → chạy lại đến khi feature sạch.
3. Không cần đọc lại từng file kiểm tra — script đã chỉ đúng file:dòng.

### Bảng script → skill cần đọc khi FAIL

| Script báo lỗi | Skill cần đọc (`.github/skills/<skill>`) | Sev |
|----------------|-------------------------------------------|:---:|
| `check-naming.cjs` | `dat-ten` | ⚠️ |
| `check-barrel.cjs` | `cau-truc-du-an` | ⚠️ |
| `check-dead-files.cjs` | `cau-truc-du-an` | ⚠️ |
| `check-any.cjs` | `quy-tac-code` | 🔴 |
| `check-console.cjs` | `quy-tac-code` | 🟡 |
| `check-vietnamese.cjs` | `quy-tac-code` | 🟡 |
| `check-import-order.cjs` / `check-import-paths.cjs` | `quy-tac-code` / `cau-truc-du-an` | ⚠️/🔴 |
| `check-layer.cjs` | `tich-hop-api-ui` | 🔴 |
| `check-shared.cjs` / `check-cross-imports.cjs` / `check-app-isolation.cjs` | `cach-refactor-kien-truc-doc-lap` | 🔴 |
| `check-encoding.cjs` / `check-syntax.cjs` / `check-closing-tags.cjs` / `check-dup-keys.cjs` | `sua-file-an-toan` | 🔴 |
| `check-ts-strict.cjs` / `check-performance-*.cjs` / `check-security.cjs` / `check-file-size.cjs` | `quy-tac-code` | 🔴 |
| `check-circular-deps.cjs` / `check-unused-deps.cjs` | `cau-truc-du-an` | 🔴/🟡 |
| `check-hook-patterns.cjs` | `tich-hop-api-ui` + `filter-phan-trang` | 🔴 |
| `check-api-service.cjs` | `tao-apiservice` | 🔴 |
| `check-api-validation.cjs` | `tich-hop-api-ui` | 🔴 |
| `check-validate.cjs` | `validate-input` | 🔴 |
| `check-date-input.cjs` | `date-input` | 🟡 |
| `check-md-tailwind.cjs` / `check-grid-span.cjs` / `check-a11y.cjs` | `tao-ui-giao-dien` | 🟡 |
| `check-menu-routes.cjs` | `tao-layout-navmenu-topmenu` | 🔴 |
| `check-dialog.cjs` | `tao-ui-dialog` | 🔴 |

> 🔴 = CRITICAL (gây lỗi build/runtime) | 🟡 = HIGH (vi phạm convention) | ⚠️ = WARNING (nên sửa)

> **Script không phải chân lý tuyệt đối:** nếu nghi ngờ false positive (script sai, code đúng skill)
> → `Read` skill để đối chiếu → nếu code đúng, báo user: "Script [tên] báo lỗi nhưng code đúng theo
> skill [tên]. Có thể script cần sửa." — không tự sửa code cho khớp script khi script mới là bên sai.

### Xử lý kết quả

1. **PASS hết** (`0/34 checks FAIL`) → ✅ Chuyển B3
2. **Có FAIL** → lọc theo scope: chỉ fix lỗi thuộc `{FEATURE_PATH}` đang làm; lỗi ngoài feature/code cũ → ghi nhận tồn đọng
3. **Không fix được** (vd: `any` từ code cũ ngoài scope) → ghi vào báo cáo tồn đọng

---

## B2.5 — 🤖 Chạy TypeScript Compiler `type-check` (Tự Động, Bắt Buộc)

> **Vì sao cần bước riêng, không tin GĐ1 PASS hay `npm run dev` chạy mượt là đủ:**
> - `check-undef-symbols.cjs` (1 trong 34 check của GĐ1) chỉ kiểm tra symbol có được khai báo
>   **ở đâu đó trong file** hay không — **KHÔNG kiểm tra thứ tự khai báo**. Một `const`/hook dùng
>   **trước** dòng khai báo của chính nó (temporal dead zone) vẫn PASS check này vì symbol "có tồn tại".
> - `vite dev`/`vite build` dùng `@vitejs/plugin-react-swc` — chỉ strip type, **không type-check**
>   → lỗi loại này không hiện gì khi code chạy trong dev server, chỉ nổ khi user thao tác đúng
>   nhánh code chứa biến đó (thường là mở 1 dialog/tương tác cụ thể).
> - **Case thực tế** (`NKFormBody.tsx`, nhập kho): `const unitQuickAdd = useRowQuickAdd()` khai báo
>   ở dòng 790 nhưng bị dùng ở dòng 380 (`enabled: open && !unitQuickAdd.open` trong
>   `useDialogShortcuts`) — GĐ1 (34 check) lẫn GĐ2 (Playwright duyệt route) đều PASS, lỗi chỉ lộ khi
>   mở dialog trên UI thật: `ReferenceError: Cannot access 'unitQuickAdd' before initialization`.
>   `tsc --noEmit` bắt lỗi này ngay (mã `TS2448`/`TS2454`) mà không cần mở browser.

```bash
npm run type-check
```

**Xử lý:**
1. 0 lỗi trên các file vừa sửa → ✅ chuyển B3.
2. Có lỗi `TS2448 Block-scoped variable used before its declaration` / `TS2454 used before being
   assigned` → thường do thêm 1 `const`/state/hook mới vào giữa file dài (`*FormBody.tsx` 2000-5000+
   dòng) nhưng có chỗ dùng nó nằm PHÍA TRÊN dòng khai báo → dời khai báo lên trước điểm dùng đầu
   tiên trong cùng scope, KHÔNG đổi logic. Chạy lại `type-check`.
3. Lỗi type khác (không phải TDZ) trên file vừa sửa → sửa theo đúng lỗi TS báo.
4. Lỗi ở file KHÔNG thuộc phạm vi `{FEATURE_PATH}` đang sửa (code cũ, nợ kỹ thuật có sẵn) → ghi
   nhận tồn đọng ở B5, không block, không tự sửa ngoài phạm vi yêu cầu.

---

## B3 — 🤖 Chạy Script Runtime `check-for-runtime` (Tự Động)

```bash
# Check toàn bộ portal (tự tìm tất cả page + dialog)
node .github/skills/checklist-sau-code/scripts/check-for-runtime/runtime-check.cjs {PORTAL_NAME}

# Check 1 feature cụ thể
node .github/skills/checklist-sau-code/scripts/check-for-runtime/runtime-check.cjs {PORTAL_NAME} {FEATURE_PATH}
```

> ⚠️ **Kiểm tra trước khi chạy:** script mặc định trỏ dev server ở IP VPN cố định
> (`100.64.0.15:8888`) và SSO `sso.vtax.id.vn` (xem `.github/skills/checklist-sau-code/SKILL.md`).
> Máy hiện tại chạy dev qua `dev-all.ps1` ở `:3000` (FE) / `:5301` (BE) theo `CLAUDE.md` gốc — nếu
> 2 cấu hình lệch nhau, script sẽ không kết nối được. Không tự sửa script để đổi host/port —
> **hỏi user xác nhận** cấu hình đúng trước khi chạy B3.

**Script tự động làm gì:** mở Chromium headless → login → duyệt hết hash route (bắt
`console.error`/`pageerror`/`requestfailed`/HTTP 500/Vite overlay) → nếu có feature thì quét
`pages/*Page.tsx` + `dialogs/*Dialog.tsx`, click nút Thêm để test mở dialog → báo PASS/FAIL kèm lỗi.

### Xử lý kết quả

1. **PASS** → ✅ Chuyển B4
2. **Có lỗi runtime** → phân tích → fix → chạy lại
3. **Lỗi 404 API** → BE chưa deploy/chưa chạy → ghi nhận tồn đọng, không phải lỗi FE
4. **Không login được / không kết nối được server** → báo user kiểm tra cấu hình dev server, không tự đoán

---

## B4 — 🔍 Review Bổ Sung Thủ Công

> **CHỈ làm những việc script KHÔNG tự động kiểm tra được.** Không đọc lại từng file để check `any`,
> `console.log`, import order... (đã có script làm ở B2).

### B4.1 — API Field Mapping

`check-api-service.cjs` chỉ kiểm tra **pattern** (try/catch, BASE_PATH, deprecated import). KHÔNG
kiểm tra field mapping với tài liệu BE.

- [ ] `Read` service → đối chiếu từng endpoint với tài liệu BE: HTTP method đúng? URL path đúng?
- [ ] **Tên field FE GIỐNG HỆT BE** — không đổi tên, không viết tắt (VD: BE `accountNumber` → FE `accountNumber`, không `accNum`)
- [ ] Số lượng method trong service ≥ số endpoint BE → thiếu → **CRITICAL**

### B4.2 — UI Layout Trực Quan

Script không kiểm tra được visual layout. Mở app trong browser (dev server đang chạy) xác nhận:

- [ ] **Master Page:** Header → Filters → Table → Pagination đúng component chuẩn portal
- [ ] **Dialog:** mở dialog → verify `maxWidth`, 3 mode (View/Create/Edit), FK dùng `SearchCombobox`
- [ ] **Buttons:** class `btn-primary`/`btn-secondary`/`btn-danger` — không `bg-*` trực tiếp
- [ ] **Filter:** debounce, nút Làm mới, pagination component chuẩn

> Cần review UI convention chi tiết hơn (format/alignment/màu sắc/badge/truncate) → dùng skill
> `review-ui-convention` (`.github/skills/review-ui-convention/SKILL.md`).

### B4.3 — Routes & Menu

- [ ] Route đã đăng ký? `pageId` khớp `PAGE_ID` trong page?
- [ ] Menu đã thêm? (`NavMenu`/`TopMenu` của portal tương ứng)
- [ ] `pageIdToPath` (hoặc tương đương của portal) có entry mới?

### B4.4 — Validate Runtime Thủ Công

`runtime-check.cjs` chỉ bắt console errors, không tương tác form. Nếu có dialog quan trọng:

- [ ] Gõ số lớn vào input tiền tệ → verify hiển thị đúng `formatNumber`/`formatCurrency`
- [ ] Progressive helper (Email/Phone/TaxCode): gõ từng ký tự → verify message đổi màu
- [ ] DatePicker: chọn ngày → verify state `yyyy-MM-dd`, UI `dd-MM-yyyy`

### B4.5 — Kiểm Tra Branch Git

> TypeScript compile check đã chạy bắt buộc ở **B2.5** (`npm run type-check`) — không lặp lại ở đây.

- [ ] Nhánh git hiện tại đúng — với `KetoanApp` phải là `development-quyen` (xem skill
      `commit-ketoan-app`); với repo `website` (root) là branch đang làm việc hiện tại

---

## B5 — Báo Cáo Kết Quả

```
## 📋 Báo Cáo Review — {Tên tính năng}

### Kết quả tự động

| Giai đoạn | Script | Kết quả | Issues |
|-----------|--------|:-------:|:------:|
| GĐ1 — Static | check-all.cjs | ✅ / ❌ | N issues |
| GĐ1.5 — TypeScript | `npm run type-check` | ✅ / ❌ | N errors |
| GĐ2 — Runtime | runtime-check.cjs | ✅ / ❌ | N errors |

### Kết quả thủ công

| Hạng mục | Kết quả |
|----------|:-------:|
| B4.1 — API Field Mapping vs BE | ✅ / ❌ |
| B4.2 — UI Layout trực quan | ✅ / ❌ |
| B4.3 — Routes & Menu | ✅ / ❌ |
| B4.4 — Validate Runtime thủ công | ✅ / ❌ / N/A |

### Lỗi đã fix

| # | Lỗi | Script phát hiện | File | Fix |
|---|-----|:---:|------|-----|

### Vấn đề tồn đọng

| # | Vấn đề | Loại | Lý do |
|---|--------|:----:|-------|

### Kết luận

- ✅ **PASS** — Tất cả critical đã fix
- ❌ **FAIL** — Còn critical, cần sửa (liệt kê)
```

---

## B6 — Commit (KHÔNG Tự Động Push)

> Khác với prompt gốc (`prompt-review-sau-code.prompt.md` B6 có tự push khi ≥5 commit và tự đóng
> task qua MCP hub) — repo này **không có** MCP hub inbox cho Claude Code, và mọi push cần user xác
> nhận trước (xem quy tắc an toàn chung, và skill `commit-ketoan-app`: "CHỈ commit local — KHÔNG push").

1. 0 lỗi TypeScript trên file đã sửa
2. Nếu sửa trong `src/modules/KetoanApp/` → dùng skill `commit-ketoan-app` (kiểm tra branch
   `development-quyen`, commit local, không push)
3. Nếu sửa ở repo `website` (root) hoặc portal khác → `git status --short` → `git add` (chỉ file
   liên quan) → `git commit` theo hướng dẫn commit trong CLAUDE.md gốc
4. Báo cho user số commit chưa push (`git log origin/<branch>..HEAD --oneline`) — **hỏi trước khi
   push**, không tự chạy `git push`
5. Không có bước "đóng task inbox" (MCP hub không tồn tại ở Claude Code) — báo trực tiếp kết quả cho user

---

## Tổng Kết

```
✅ Tài liệu: [đường dẫn] | Tính năng: [tên] | Portal: [portal]
✅ GĐ1 check-all: [PASS/FAIL] | GĐ1.5 type-check: [PASS/FAIL] | GĐ2 runtime-check: [PASS/FAIL]
✅ Manual review: B4.1 API mapping | B4.2 UI layout | B4.3 Routes | B4.4 Validate | B4.5 Branch git
✅ Runtime errors: [số] | Commit: [hash hoặc "chưa commit"] | Push: [chờ user xác nhận]
```
