---
name: skill-list
description: 'Danh mục tổng hợp toàn bộ skill trong .claude/skills — nhóm theo mục đích/giai đoạn công việc để biết cần đọc skill nào khi làm việc gì. Dùng khi: chưa chắc nên load skill nào, cần tra cứu nhanh bản đồ skill, muốn biết thứ tự skill cho 1 luồng việc (clone UI → tài liệu → code → review → commit).'
---

# Danh mục Skill — tra nhanh cần đọc skill nào

> File này là bản đồ, không thay thế nội dung chi tiết của từng skill. Khi làm việc, load thêm
> đúng skill được trỏ tới bên dưới.

## 1. Điều phối quy trình tổng (bắt đầu từ đây)

- **dev-workflow** — điều phối B0→B4: clone UI → đọc inbox → code → review → commit. Dùng khi làm 1 task từ đầu đến cuối.
- **inbox-check** / **lam-task-inbox** — xử lý task từ hệ thống Inbox (hàng loạt vs 1 task cụ thể theo ID).
- **bug-check** / **question-check** — xử lý bug / câu hỏi kỹ thuật được giao.
- **ppt-nc-toan-trinh** (+ `01-gd1-tao-tai-lieu.rule`, `02-gd2-trien-khai-code.rule`, `03-gd3-review-commit.rule`, `checklist-review-tai-lieu.rule`) — bộ điều phối "nâng cấp toàn trình" 3 giai đoạn (tài liệu → code → review+commit).

## 2. Trước khi code — thu thập & tài liệu hoá

- **clone-web-playwright** — Playwright mở trình duyệt (có auth), clone toàn bộ UI/UX một màn hình thành tài liệu thiết kế.
- **clone-dialog-ui-b0** — chỉ clone dialog/popup xuất hiện sau khi bấm "Thêm" (không clone toàn trang).
- **clone-dialog-ui-b1** — soạn tài liệu giải pháp cho **sửa** dialog đã tồn tại (thêm field, đổi validate, đổi layout...).
- **clone-dialog-ui-b2** — tạo tài liệu giải pháp cho dialog/master page **mới** từ mô tả tự nhiên.
- **doc-check** — tra cứu spec API endpoint (request/response, params, auth) trước khi viết logic FE.
- **ve-theo-template** — vẽ FE từ ảnh chụp màn hình (MISA hoặc web tham khảo khác), ánh xạ sang convention SASUCO.

## 3. Kiến trúc & cấu trúc dự án

- **cau-truc-du-an** — cấu trúc thư mục chuẩn (modules/features/shared) — đọc khi tạo feature mới hoặc chưa rõ đặt file ở đâu.
- **ketoanapp-architecture-guide** — luật kiến trúc bắt buộc riêng cho **KetoanApp**; luôn load kèm mọi skill khác khi code trong module này.
- Kiến trúc **TaiSanApp**: không có skill riêng — dùng `CLAUDE.md` gốc (luật bất biến) làm chuẩn, đối chiếu chi tiết với `docs/TAISANAPP-ARCHITECTURE-GUIDE.md`, và luôn "sao chép KetoanApp" khi phân vân (feature mẫu: `KetoanApp/features/nghiep-vu/tai-san/ghi-tang`, có ngoại lệ ghi trong CLAUDE.md).
- **man-hinh-loai-tai-san** — đặc tả riêng màn "Loại tài sản" (TaiSanApp) + bản đồ trỏ tới các skill quy ước gốc, ghi lại rule riêng của màn hình.
- **cach-refactor-kien-truc-doc-lap** — tách 1 portal thành repo độc lập (copy chọn lọc dependency vào shared/styles riêng).
- **dat-ten** — quy chuẩn đặt tên file (Page/Dialog/Component/Hook/Service/Types...).
- **quy-tac-code** — quy tắc TS/React chung: tránh `any`, tổ chức hooks, import order, performance, logging, không refactor ngoài phạm vi.
- **ts-tsx-conventions** — quy ước riêng cho file `.ts`/`.tsx`.
- **rule-styling** — quy tắc styling giữa 2 module trong cùng dự án (Tailwind + shadcn/ui + Radix).

## 4. Tạo UI: Page / Dialog / Table

- **tao-ui-giao-dien** / **tao-ui-giao-dien-new** — FOUNDATION UI (buttons, DmFormField, combobox, format, data-qa...) — luôn load trước khi tạo bất kỳ UI nào.
- **tao-ui-dialog** / **tao-dialog-new** / **tao-dialog** / **tao-dialog-crud** / **tao-dialog-full** — tạo/sửa Dialog (3 mode View/Create/Edit; pattern CRUD danh mục vs nghiệp vụ full-screen).
- **dialog-drawer-ui** — tạo Dialog hoặc Right Drawer CRUD, tự động test create/update sau khi tạo và báo field sai/thiếu so với BE.
- **tao-ui-master-page** / **tao-master-page** / **tao-master-page-2** — tạo trang danh sách (Master Page: Header→Filters→Table→Pagination).
- **tao-trang-danh-muc** — tạo trọn 1 trang danh mục mới (Master Page + Dialog/Drawer) trong KetoanApp.
- **tao-ui-sub-page** — trang con.
- **tao-sddk-page** — trang SDDK (đặc thù, xem nội dung skill khi cần).
- **tao-bao-cao** — trang Báo cáo (drawer tham số bên phải + bảng kết quả có hàng Tổng cộng).
- **tao-phieu-thu** — Phiếu thu/chi/tiền gửi/vay — mở rộng từ tao-master-page, thêm rule `isPosted`, màu sắc trạng thái.
- **tao-bang-data** — bảng dữ liệu có thể chỉnh sửa (EditableDataTable) trong dialog/page.
- **tao-cay** — hiển thị danh sách phẳng thành cây (parentId/grade, thụt lề, bold theo cấp).
- **tao-layout-navmenu-topmenu** — tạo/thêm NavMenu, TopMenu cho portal, đảm bảo auto-discovery sơ đồ dự án.
- **refactor-ketoan-crud-page** — nâng cấp trang CRUD KetoanApp từ pattern cũ (shadcn Table) sang pattern Dm* mới.

## 5. Logic / Data layer

- **api-service-conventions** / **tao-apiservice** — viết class ApiService (`apiCall`, `buildApiUrl`, `buildApiUrlWithParams`).
- **hook-conventions** — viết custom hook (page list, dialog form, data hook), reset state khi mở lại dialog.
- **page-dialog-conventions** — quy tắc file `.page.tsx`/`Dialog.tsx`/component (maxWidth, nút X, data-qa).
- **filter-phan-trang** — search/filter/pagination server-side, debounce, sessionStorage/localStorage.
- **validate-input** — validate onBlur, style input lỗi.
- **date-input** — nhập/hiển thị ngày tháng (format yyyy-MM-dd state, dd-MM-yyyy hiển thị).
- **table-combobox-id-only** — TableSearchCombobox FK: chỉ gửi ID lên BE, không gửi code/name.
- **them-nhanh-fk** — nút "+"/sửa nhanh cạnh dropdown FK để tạo/sửa nhanh không rời dialog.
- **tao-chung-tu** — field tham chiếu chứng từ dùng chung (`ChonChungTuThamChieuDrawer`).
- **nhap-tu-excel** — tích hợp "Nhập từ Excel" (ExcelImportWizard) vào 1 form/tab.
- **auto-code-generation** — tích hợp sinh mã tự động (AutoCodeConfig, useAutoCodePreview).
- **cdn-upload** — upload file lên CDN qua BaseIndexApi (bắt buộc có `fileId` song song `url`).
- **refresh-token** — JWT auto refresh token (smart scheduling, retry).
- **phan-quyen-portal** — cấu hình phân quyền hiển thị menu & route theo portal.
- **export-menu-page-permission** — xuất cấu trúc menu & page permission ra JSON chuẩn.
- **cach-tich-hop-nut-hdsd** — tích hợp nút Hướng dẫn sử dụng (HDSD) vào trang.
- **tich-hop-api-ui** — gắn kết API vào UI (tra cứu khi cần).
- **update-action** — quy ước cập nhật action (tra cứu khi cần).
- **promt-mock-api-real** — đối chiếu field FE-BE khi API thật đã có (fix payload theo field FE chuẩn) hoặc mock data khi API chưa có; KHÔNG dùng để lên kế hoạch build tổng thể.

## 6. Review, test, kiểm thử

- **checklist-sau-code** / **review-sau-code** — review sau khi code: script tĩnh (check-for-skill) + bắt buộc `npm run type-check` + Playwright runtime (check-for-runtime).
- **review-ui-convention** — review đối chiếu UI convention (format, CELL_VALUE/CLASS, data-qa, isPosted colors...).
- **playwright-rules-test-logic-ui** + **playwright-test-target** + **playwright-sumary-plan-build** — bộ 3 skill: rule test toàn diện → khai báo màn hình cần test → tổng hợp kết quả thành kế hoạch build.
- **build-execution-rules** — thực thi build theo kế hoạch đã điền ở `playwright-sumary-plan-build`.
- **kiem-thu** — quy trình kiểm thử UI/API tự động tổng quát (E2E, bug report).
- **find-bug-by-logs** — tìm nguyên nhân bug bằng console/network logs qua Playwright headless.
- **code-review** — review diff/PR tìm bug (nhiều mức effort, có thể `--fix`/`--comment`).
- **simplify** — chỉ review đơn giản hoá/tối ưu code (không tìm bug).
- **sua-file-an-toan** — sửa file an toàn, tránh mất Unicode tiếng Việt, sai vị trí replace.
- **test-field-update** / **test-form-multi-tab** / **test-ui** — các kịch bản test chuyên biệt (cập nhật field, form nhiều tab, UI) — xem nội dung khi cần.

## 7. Commit & vận hành repo

- **commit-local-push-server** — commit local + auto push theo ngưỡng (kiến trúc nhiều repo độc lập: 1 Root + Docker + .github + Portal).
- **commit-ketoan-app** — commit riêng cho submodule KetoanApp (nhánh development-quyen, chỉ local, không push).
- **merge-code-from-devs** — merge nhánh developer vào nhánh chính qua script an toàn (không gọi git trực tiếp).
- **build-docker** — hướng dẫn chạy script build Docker image (KHÔNG tự chạy).
- **rate-limit-rules** — chống rate limit khi gọi nhiều tool liên tiếp (đọc file, MCP, Playwright).
- **inbox-to-be** — gửi inbox báo Backend về API của 1 trang/tính năng.
- **update-tai-lieu-van-ban-hubdocs** — cập nhật tài liệu HubDocs.
- **optimize-skill-sasuco** — thống kê tần suất dùng skill từ git log, đề xuất tối ưu bộ skill.

## 8. Prompt tổng hợp / tài liệu nâng cấp

> Các mục dưới đây nằm ở `.claude/commands/` (slash command dùng qua `/tên-lệnh`), không phải
> folder `.claude/skills/` — liệt kê ở đây vì cùng nhóm mục đích với `ppt-nc-toan-trinh`.

- **/prompt-review-sau-code**, **/prompt-review-ui-convention**, **/prompt-tao-tai-lieu-upgrade-fix**, **/prompt-upgrade-from-box-task** — các prompt mẫu hỗ trợ giai đoạn tương ứng, xem nội dung khi cần dùng.
- **/tao-dialog-crud** — tạo dialog CRUD (Create/Edit/View) 3 mode nhanh, validate onBlur, footer chuẩn.
- **/tao-master-page-2** — biến thể lệnh tạo Master Page.

## 9. Ngoài phạm vi code nghiệp vụ (hạ tầng Claude Code)

- **artifact-design / artifact-diagramming / artifact-capabilities / dataviz** — khi tạo Artifact/chart.
- **update-config / keybindings-help / fewer-permission-prompts** — chỉnh `settings.json`, phím tắt, giảm permission prompt.
- **loop / schedule** — chạy lặp lại theo interval / cron.
- **claude-api** — tra cứu Claude API/Anthropic SDK — bắt buộc đọc trước khi làm bất cứ gì liên quan LLM/Claude/Anthropic.
- **run** — chạy & screenshot app thật để xác nhận thay đổi hoạt động (không chỉ dựa vào test).
- **security-review** — review bảo mật.

---

## Gợi ý luồng chuẩn cho TaiSanApp

```
man-hinh-loai-tai-san (nếu đụng màn Loại tài sản)
  hoặc build-execution-rules-2 (chung TaiSanApp)
→ cau-truc-du-an
→ tao-ui-giao-dien-new
→ tao-dialog-new / tao-ui-master-page (tuỳ loại màn hình)
→ api-service-conventions + hook-conventions
→ review-sau-code
→ commit-local-push-server
```

> Lưu ý: TaiSanApp KHÔNG port 1:1 từ `KetoanApp/.../ghi-tang` (đó là bút toán kế toán, khác domain)
> — xem CLAUDE.md gốc mục Bối cảnh.
