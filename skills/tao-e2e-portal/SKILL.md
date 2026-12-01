---
name: tao-e2e-portal
description: "Tạo bộ test E2E Playwright cho 1 phân hệ (portal) theo khuôn đã chạy ổn định ở KetoanApp: khảo sát trang → viết spec → chạy trên môi trường Development thật → ổn định hóa → cập nhật COVERAGE. Dùng khi: viết e2e cho TaiSanApp/CrmApp/BaseIndexApp/..., nhân bản bộ spec Ketoan sang portal khác, thêm spec danh mục (CRUD master page + dialog) vào e2e/specs. KHÔNG dùng cho test thủ công/ghi kết quả lên hub (đó là skill kiem-thu) hay debug 1 lỗi (find-bug-by-logs)."
argument-hint: "Tên portal + danh sách trang cần phủ (vd: TaiSanApp — Nhóm tài sản, Loại tài sản)"
---

# Tạo bộ E2E cho 1 portal (Playwright)

Hạ tầng dùng chung nằm ở `e2e/` (auth theo pool tài khoản, `fixtures/test-base.ts`, guard lỗi, `helpers/`).
**Đọc trước:** `e2e/README.md` (quy tắc viết spec), `src/modules/KetoanApp/Docs/E2E/kh-e2e-toolkit-2026-08-28.md`
(mục 2.3 anti-pattern, mục 3 quyết định nền tảng). Spec mẫu chuẩn: `e2e/specs/danh-muc/kho.spec.ts` (Ketoan),
`e2e/taisanapp/specs/danh-muc/*.spec.ts` (TaiSan — mẫu cho portal có FK + cây).

## Quy tắc không thương lượng

1. **Mọi thao tác VÀ assert đi qua UI** — không gọi API (kể cả đọc). Dữ liệu tiền đề tạo qua UI trong chính spec, dọn ở cuối.
2. **Không `waitForTimeout`/sleep**, không assert "> 0 dòng". Chờ bằng `expect(...).toBeVisible/toHaveCount`, `waitForResponse`, hoặc `toPass`.
3. **Mã dữ liệu theo run:** `run.code('xxx')` → `E2E-<runId>-XXX-nn`. Test độc lập, không dựa dữ liệu run trước.
4. `test` import từ `fixtures/test-base` (không từ `@playwright/test`). Locator ưu tiên `getByTestId` (= `data-qa`).
5. **Không sửa code sản phẩm để cho test xanh.** Thiếu `data-qa` → báo user, bổ sung đúng chuẩn đặt tên của portal (commit riêng). Bug thật tìm thấy → ghi lại + báo, không giấu bằng timeout.
6. **Không chạy 2 tiến trình Playwright cùng lúc trên cùng tài khoản** — setup đăng nhập lại làm vô hiệu phiên của tiến trình kia (xem kế hoạch, phát hiện #8). Chạy 1 lệnh một lúc.
7. Mỗi spec phải trả lời: *"bắt được bug gì mà tầng khác không bắt?"* Không viết spec chỉ để tăng số lượng.

## Quy trình (làm lần lượt, mỗi trang xanh ổn định mới sang trang kế)

### B1 — Khảo sát trang (dùng codebase-memory-mcp / đọc đúng file đã biết đường dẫn)
Thu thập từ source, KHÔNG đoán:
- **Route hash** (`routes/routeConfig.tsx` → `pageIdToPath`), chuẩn bị `#/<portal>/...`.
- **data-qa**: nút Thêm, ô tìm kiếm, dòng grid (`row_*` hay `*-row`), nút hành động dòng (`btn_sua_/btn_xoa_/btn_nhan_ban_${id}`), field dialog, footer.
- **Luật validate** (hook `use*.dlg.form.ts`): field bắt buộc + câu thông báo chính xác.
- **Hành vi đặc biệt**: FK combobox, auto-sinh mã (race `useEffect`), panel chọn bước trước, nút hành động chỉ lộ khi hover, xóa bị chặn khi có tham chiếu, trạng thái ghi sổ.
- **Dữ liệu nền** cần có (FK bắt buộc) → quyết định tự tạo qua UI (helper `*-data.ts`).

### B2 — Spike 1 lượt rồi mới viết đủ
Viết spec tối thiểu: vào trang → bấm Thêm → `screenshot` → chạy `npx playwright test <file> --project=chromium --reporter=line`. Đọc ảnh để xác nhận đúng form, rồi mới viết đủ bộ.

### B3 — Bộ test khuôn "danh mục" (tối thiểu 5–6 test)
| Test | Tag |
|---|---|
| tạo → thấy trên grid → sửa → cập nhật đúng → xóa → biến mất | @p0 |
| lưu xong mở lại: so sánh mọi field (bắt bug "mất field") | @p0 |
| validate: bỏ trống bắt buộc → toast lỗi, dialog giữ mở | @p0 |
| trùng mã → dialog lỗi server, không tạo bản ghi thứ 2 | @p1 |
| hủy giữa chừng → không tạo rác | @p1 |
| (nếu có) nhân bản / đổi trạng thái / cha-con bị chặn xóa | @p1 |

Khuôn "chứng từ" (ghi sổ, grid chi tiết, quick-add lồng nhau) **khác hẳn** — dùng `e2e/specs/nghiep-vu/dvmh.spec.ts` làm mẫu, đừng dùng khuôn danh mục.

### B4 — Chạy thật + ổn định hóa
1. Chạy từng file, sửa đến xanh. Mỗi lần đỏ: **đọc `test-failed-1.png` trước khi đoán**.
2. Chạy `--repeat-each=3` toàn bộ spec của portal. Đỏ ngẫu nhiên = flaky → tìm nguyên nhân gốc (race, selector rộng), **không** vá bằng tăng timeout.
3. Spec đỏ để lại dữ liệu mồ côi → dọn bằng 1 spec tạm (xóa theo tiền tố `E2E-`), chạy xong **xóa file tạm**.

### B5 — Ghi nhận
- Cập nhật `e2e/COVERAGE.md` (ma trận trang × test), thêm mục portal.
- Ghi bài học mới vào docblock đầu spec/helper (như `kho.spec.ts`), không tạo file `.md` ngoài yêu cầu.
- Báo user: số test xanh, số lần lặp, bug sản phẩm phát hiện, `data-qa` còn thiếu.

## Khác biệt giữa các portal — kiểm tra từng cái, đừng giả định

| Điểm | KetoanApp | TaiSanApp (đã xác nhận 2026-10-13) |
|---|---|---|
| Hash | `#/ketoan/...` | `#/tai-san/danh-muc/...` (portal `/tai-san/*`) |
| Input dialog | `i_code`, `i_name` | `inp_ten_*`, `inp_ma_*` (theo từng màn) |
| Dòng grid | `kho-row` (tên + `-row`) | `row_nhom_tai_san`, `row_loai_tai_san` (tiền tố `row_`) |
| Ô tìm kiếm | `i_tim_kiem` | `i_tim_kiem` (giống) |
| Footer dialog | `btn_luu/btn_huy/btn_luu_them` | giống (`TsDialogFooter`) |
| Xác nhận xóa | nút "Xác nhận" | nút **"Xóa"** (`getByRole('alertdialog')`, `exact: true`) |
| Lỗi server | dialog "Thông báo từ hệ thống" | dialog **"Lỗi từ máy chủ"** (+ nút Copy lỗi/Báo bug/Đóng — nhắm đúng nút "Đóng") |
| Combobox FK | `selectFromCombobox` (input luôn có) | **`selectFromTsCombobox`** — phải click wrapper để input xuất hiện |
| Điểm vào sau login | `#/ketoan/trang-chu` | cùng phiên đăng nhập, đổi hash là tới |

Portal mới: đặt TOÀN BỘ vào thư mục riêng `e2e/<tenportal>/` (vd. `e2e/taisanapp/`, chữ thường): `helpers/<portal>.ts` (`goto<Portal>Page`, helper combobox riêng nếu component khác), `helpers/<portal>-data.ts` (tạo/xóa dữ liệu nền qua UI), `specs/danh-muc/*.spec.ts`. Helper/fixture dùng chung (`fixtures/`, `helpers/dialog.ts`...) vẫn ở `e2e/`; import bằng `../../../fixtures/...` và `../../../helpers/...` từ spec, `../../helpers/...` từ helper của portal.

## Bẫy đã gặp thật — áp dụng ngay, đừng phát hiện lại

- **`getByText(regex)` không an toàn để khẳng định lỗi validate**: lỗi hiện ở cả toast gộp lẫn inline. Scope vào toast Sonner: `page.locator('[data-title]')`.
- **`getByRole('row', { name })` khớp accessible name, không phải text hiển thị** → dùng `getByRole('row').filter({ hasText })`.
- **Dòng popover combobox trùng mã với dòng grid phía sau dialog** → lấy `.last()` (popover portal cuối body).
- **`TableSearchCombobox` (TaiSan) có race thật**: mở dropdown gọi `doLoad('')`, gõ gọi `doLoad(kw)` sau debounce 400ms, cả hai `setRows` theo thứ tự response đến (không chống out-of-order) → dòng biến mất hoặc detach. Helper phải thử lại cả chuỗi gõ→chờ→click trong `toPass` **và** xác nhận combobox hết placeholder (click trượt ra ngoài cũng đóng dropdown, input biến mất nhưng chưa chọn được).
- **Nút hành động dòng chỉ lộ khi hover** (`opacity-0 group-hover`) → `row.hover()` trước khi click.
- **Dialog/hook có `useEffect` gọi API sinh mã hoặc khởi tạo mặc định** ghi đè state → `waitForResponse` trước khi chạm field (VTHH, DVMH).
- **Login page đổi `aria-label`**: hiện là "Tên đăng nhập" (regex `auth.setup.ts` đã chấp nhận cả nhãn cũ). Setup đỏ cả pool = nghi UI login đổi, đọc ảnh lỗi.
- **Heredoc `cat <<EOF` trong Bash tool có thể hỏng với ký tự đặc biệt** → tạo file bằng tool Write.
- **Tái dùng `storageState` cũ làm phiên hết hạn** → luôn chạy qua `--project=chromium` (có `dependencies: ['setup']`).

## Checklist trước khi báo xong

- [ ] Mỗi trang ≥ 5 test, đủ tạo/sửa/xóa + validate + trùng mã + hủy.
- [ ] Chạy `--repeat-each=3` toàn bộ spec của portal: không đỏ.
- [ ] Không còn `waitForTimeout`, không còn file tạm, không còn dữ liệu `E2E-` mồ côi trên môi trường.
- [ ] `COVERAGE.md` đã cập nhật; docblock đầu spec ghi rõ route, data-qa khác biệt, bẫy.
- [ ] Báo rõ bug sản phẩm tìm được + phần chưa phủ (không giấu).
