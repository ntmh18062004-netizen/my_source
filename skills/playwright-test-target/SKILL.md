---
name: playwright-test-target
description: Khai báo màn hình cụ thể cần test/build (URL, đường dẫn code, ghi chú đặc thù). Dùng kèm skill playwright-rules-test-logic-ui mỗi lần đổi màn hình cần test.
---

# TEST TARGET — Điền thông tin màn hình cần test/build

> File này đi kèm skill `playwright-rules-test-logic-ui`. Mỗi lần cần test 1 màn hình khác,
> chỉ cần sửa file này (giữ nguyên rules), rồi gọi cả 2 skill cho Claude Code trong cùng 1 lần gọi.

---

## Thông tin màn hình

| Mục | Nội dung |
|---|---|
| Tên màn hình | Cấp phát - Thu hồi — theo trang MISA `/ams/allocation-reduce`, 3 tab **Nhân viên / Phòng ban / Vị trí tài sản**. Đây là BÁO CÁO HIỆN TRẠNG (ai/đâu đang giữ tài sản gì) — MISA không có nút "Thêm" trên báo cáo này (đã xác minh, xem ADR-TS003 repo `sasuco-taisan`). Bên dưới báo cáo còn có khu vực "Phiếu đang xử lý" — **bổ sung riêng của Sasuco, KHÔNG có trong MISA** — dùng để thực sự tạo/nộp duyệt/hoàn thành/huỷ phiếu cấp phát-thu hồi. |
| Loại yêu cầu | ☑ Chỉ test màn đã có sẵn (đã build xong Phase 1 — **KHÔNG phải skeleton rỗng**) &nbsp;&nbsp; ☐ Làm mới |
| Đường dẫn code nội bộ | `C:\Users\jdx-dev05\Source\Sasuco-web\src\modules\TaiSanApp\features\van-hanh\cap-phat-thu-hoi` — **lưu ý:** KHÔNG phải `features/tai-san/cap-phat-thu-hoi` (đường dẫn cũ đã sai, folder đó không tồn tại — pageId đã chuyển nhóm menu từ "Tài sản" sang "Vận hành", xem comment trong `routes/routeConfig.tsx` dòng 39). |
| URL nội bộ cần test | `http://localhost:3000/#/tai-san/van-hanh/cap-phat-thu-hoi` (pageId `cap-phat-thu-hoi`, xem `pageIdToPath` trong `routes/routeConfig.tsx`) |
| URL tham khảo UX (MISA thật) | `https://amisapp.misa.vn/ams/allocation-reduce` (3 tab: employee/department/location) |
| Có ảnh chụp màn hình tham khảo đính kèm không | ☐ Có &nbsp;&nbsp; ☑ Không — nhưng ĐÃ có ảnh chụp màn hình **nội bộ hiện tại** (do chủ dự án cung cấp khi báo bug) cho thấy layout đang rỗng/lệch — dùng ảnh đó làm bằng chứng "trạng thái lỗi trước khi sửa", không phải tham khảo đích |
| Module | TaiSanApp |
| Style đối chiếu theo | **Bắt buộc đối chiếu 2 nơi, không chỉ 1:** (1) `src/modules/TaiSanApp/features/danh-muc/loai-tai-san/pages/LoaiTaiSanPage.tsx` — mẫu chuẩn layout master page hiện có (toolbar `shrink-0`, bảng sticky, pagination, `BulkActionBar`); (2) bất kỳ trang KetoanApp nào dùng `DmRowActions` (vd tìm qua `grep group-hover KetoanApp`) — để đối chiếu đúng pattern "icon Thao tác chỉ hiện khi hover dòng" mà `TsRowActions` hiện tại **KHÔNG** làm giống (xem Ghi chú đặc thù bên dưới). |
| File context/lịch sử quyết định | `ADR-TS003`, `ADR-TS004` trong repo `sasuco-taisan` (đọc trước khi kết luận thiếu nút "Thêm" trên báo cáo là bug — theo comment code đây là chủ ý đã chốt) |
| File thông tin đăng nhập test | dùng session Chrome debug hiện có (port 9222) |
| File cấu trúc MISA đã lưu (`docs/misa-reference/structure/<key>.json`) | `docs/misa-reference/structure/allocation-reduce.json` — **kiểm tra xem đã có đủ cả 3 tab chưa**; nếu chỉ có 1 tab hoặc file chưa tồn tại, coi như Bước 1 (khám phá MISA) CHƯA làm xong, phải làm lại đủ 3 tab trước khi test tiếp |

---

## Ghi chú đặc thù riêng cho màn hình này

> Đây là các lỗi/thiếu sót chủ dự án đã chỉ ra sau lần test/build trước — **bắt buộc xử lý đủ
> trong lượt test tới, không lặp lại thiếu sót cũ**:

- [ ] **3 tab Nhân viên/Phòng ban/Vị trí tài sản là 3 entity khác nhau, cột khác nhau hoàn toàn**
      (`EMPLOYEE_REPORT_COLUMNS` / `DEPARTMENT_REPORT_COLUMNS` / `LOCATION_REPORT_COLUMNS` trong
      `constants/AllocationReport.constants.ts`). Lần test trước chỉ xem qua 1 tab rồi suy diễn
      sang tab khác — **cấm làm vậy**. Phải: (a) khám phá riêng từng tab trên MISA thật, lưu đủ cả
      3 vào `docs/misa-reference/structure/allocation-reduce.json`; (b) test riêng từng tab trên
      màn nội bộ — đổi tab thực sự phải load lại đúng cột, đúng dữ liệu, giữ đúng state chọn
      checkbox (code đã có `useEffect` clear selection khi đổi tab — xác nhận hoạt động đúng).
- [ ] **Checkbox cột đầu bảng báo cáo: đã CÓ trong code** (`CapPhatThuHoiPage.tsx` dòng 236-245,
      260-267 — `useBulkSelection`) — nếu lần test thấy "chưa có checkbox" thì khả năng cao do
      build cũ/cache, KHÔNG phải thiếu code; verify lại bằng DOM thật (`data-qa='report_chk_row'`,
      `report_chk_all`) trước khi kết luận. NHƯNG: **trang này KHÔNG import `BulkActionBar`** dù
      có state chọn dòng — nghĩa là tick chọn xong không có thao tác hàng loạt nào xảy ra. Theo
      `TaiSanApp/CLAUDE.md` mục 4 (mọi trang danh sách bắt buộc có `useBulkSelection` +
      `BulkActionBar`), đây là **thiếu sót cần hỏi lại chủ dự án**: có cần thao tác hàng loạt gì
      trên báo cáo này không (vd xuất Excel các dòng đã chọn), hay checkbox chỉ để chọn dòng phục
      vụ xuất Excel hiện tại (`handleExportReportExcel` đang export TOÀN BỘ `filteredReportItems`,
      không lọc theo `reportSelection` — xác nhận đây có phải bug không).
- [ ] **Bảng báo cáo (3 tab) KHÔNG có cột "Thao tác"/icon hover** — đây là CHỦ Ý theo comment code
      (đã xác minh MISA không có nút Thêm/Sửa/Xoá trên báo cáo, xem ADR-TS003) — **không tự thêm
      icon vào bảng này**, chỉ cần XÁC NHẬN lại bằng cách tự khám phá MISA thật ở Bước 1, không
      tin suông vào comment code.
- [ ] **Bảng "Phiếu đang xử lý" (mục riêng, mặc định ĐANG ĐÓNG — phải bấm mở mới thấy) mới là nơi
      có icon Thao tác thật** (`TsRowActions`, tuỳ trạng thái phiếu: Draft → Sửa/Nộp duyệt/Xoá;
      Approved → Hoàn thành/Huỷ; Submitted/InApproval → Huỷ). Lần test trước **chưa mở khu vực
      này ra để test** (đóng mặc định nên dễ bỏ sót) — bắt buộc bấm mở, test đủ tất cả trạng thái
      phiếu nếu có dữ liệu, hoặc tạo phiếu test đủ từng trạng thái nếu môi trường test chưa có.
- [ ] **Icon trong `TsRowActions` LUÔN hiển thị, KHÔNG ẩn/hiện theo hover** (đọc code
      `TsRowActions.tsx` — không có `opacity-0 group-hover:opacity-100` như hầu hết trang
      KetoanApp dùng `DmRowActions`). Đây là **lệch chuẩn chung đã ghi trong
      `playwright-rules-test-logic-ui` mục UI checklist** (cột Thao tác dạng ghost khi hover) —
      cần hỏi chủ dự án: giữ nguyên luôn-hiện (vì bảng phiếu ít dòng, hiện sẵn cho dễ thao tác) hay
      sửa lại theo đúng pattern KetoanApp. **Không tự quyết định, không tự sửa trước khi hỏi.**
- [ ] **Click vào dòng phiếu** hiện tại chỉ xử lý `onDoubleClick` → mở dialog view (không phải
      single click). Xác nhận với chủ dự án đây có đúng UX mong muốn không, vì phần lớn user có
      xu hướng single-click trước.
- [ ] **Click vào "mã" trong bảng báo cáo (vd mã nhân viên/mã vị trí) để mở dialog chi tiết khác**
      — chủ dự án phản ánh chức năng này CHƯA có. Đọc code xác nhận: bảng báo cáo hiện **không có
      `onClick` nào trên `TsTableRow`/ô mã** → đúng là thiếu. Cần làm rõ ở Bước 1 (khám phá MISA):
      MISA thật có cho click vào tên nhân viên/phòng ban/vị trí để xem chi tiết không, mở ra màn
      gì (trang chi tiết nhân viên bên BaseIndexApp? dialog xem nhanh?) — nếu MISA có, đây là bug
      thiếu chức năng cần đưa vào kế hoạch build; nếu MISA cũng không có, giữ nguyên và ghi rõ lý
      do trong báo cáo để chủ dự án khỏi hỏi lại.
- [ ] **Layout rỗng/lệch như ảnh đã gửi** (khoảng trắng lớn giữa toolbar và bảng, bảng ở cuối
      trang, phần "Phiếu đang xử lý" bị đẩy xuống rất xa) — đối chiếu trực tiếp với
      `LoaiTaiSanPage.tsx` (mẫu layout chuẩn hiện có, có `min-h-[58px] shrink-0` đúng comment
      trong `CapPhatThuHoiPage.tsx` dòng 204-207) để xác định phần nào đang set sai chiều cao/flex
      gây ra khoảng trắng đó — không đoán, phải đo bằng DevTools thật.

---

## Phạm vi ưu tiên (giới hạn lần chạy này — đúng các điểm chủ dự án vừa chỉ ra)

- [x] Bảng danh sách / nhiều tab
- [x] Icon thao tác khi hover dòng dữ liệu
- [x] Checkbox cột đầu + thao tác hàng loạt
- [x] Click dòng / click mã để mở dialog khác
- [ ] Dialog/Drawer Thêm — Sửa (đã có sẵn `CapPhatThuHoiDialog`, chỉ test lại nếu phát sinh liên
      quan tới các mục trên, không phải trọng tâm lần này)
- [ ] Xoá & ràng buộc dữ liệu liên quan
- [ ] Ảnh hưởng liên module

---

## Bộ icon thao tác kỳ vọng khi hover dòng dữ liệu

> Điền TRƯỚC khi test, dựa trên trang tham khảo MISA (Bước 1) + nghiệp vụ nội bộ đã chốt.

| Khu vực | Icon kỳ vọng | Điều kiện hiện | Nguồn xác nhận |
|---|---|---|---|
| Bảng báo cáo (3 tab) | *(không có icon nào — xem Ghi chú đặc thù)* | — | Comment code + cần xác nhận lại qua MISA thật ở Bước 1 |
| Bảng "Phiếu đang xử lý" — dòng trạng thái Nháp (Draft) | Sửa, Nộp duyệt, Xoá | `item.status === DRAFT` | Code `getTicketRowActions` trong `CapPhatThuHoiPage.tsx` |
| Bảng "Phiếu đang xử lý" — Đã duyệt (Approved) | Hoàn thành, Huỷ | `item.status === APPROVED` | như trên |
| Bảng "Phiếu đang xử lý" — Đã nộp/Đang duyệt (Submitted/InApproval) | Huỷ | `item.status === SUBMITTED \| IN_APPROVAL` | như trên |
| Bảng "Phiếu đang xử lý" — Hoàn thành/Đã huỷ | *(chưa rõ — cần xác nhận)* | — | Cần hỏi chủ dự án: phiếu đã hoàn thành/huỷ có action nào không (vd xem lại) |
