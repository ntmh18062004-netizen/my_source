# E2E TaiSanApp: ma trận phủ (cập nhật 15/10/2026, sau đợt 3)

Chạy: `npx playwright test -c playwright.taisanapp.config.ts --project=chromium --no-deps <spec>` (đăng nhập trước bằng `--project=setup`; phiên hết hạn nhanh).
Báo cáo case chi tiết: `src/modules/TaiSanApp/docs/hoantm-bao-cao-test-case/tao-moi-tai-san/TestCase_Tao_moi_tai_san_20261015.xlsx`.

## Luồng 1 — Tạo/quản lý tài sản (`/#/tai-san/tai-san/danh-sach-tai-san`, `/#/tai-san/tai-san/qua-trinh-su-dung`)

| Spec | Case phủ |
|---|---|
| `them-tai-san-cap-phat.spec.ts` | NVU-05, 08, 09, 10, QTSD-03 (ADR-TS013; chạy lặp 3 lần 12/12) |
| `ghi-tang-so-luong.spec.ts` | GT-01 (theo mã bị từ chối đúng câu), GT-02 (validate + số biên bản GT- BE điền sẵn), GT-03 (ghi tăng: SL 25, dòng "Ghi tăng"), GT-04 (số biên bản trùng), GT-05a (Thông tin tài sản nhãn trên/ô dưới), GT-05b (cấp phát giống form Đã cấp phát, nhánh Nhân viên/Phòng ban), GT-05 (kèm cấp phát: Ghi tăng và Cấp phát CÙNG số biên bản), GT-06 (menu hàng loạt không có Ghi tăng), GT-07 (dropdown tiền tệ 2 cột 13 loại) - ADR-TS019, 22/10/2026, 11/11 trên BE thật |
| `sua-cap-phat.spec.ts` | TSD-26, TSD-27 |
| `validate.spec.ts`, `validate2.spec.ts` | VLD-01..15 (trừ chưa có) |
| `dialog.spec.ts`, `dialog2.spec.ts` | TSD-01..10, 13, 15..28 (trừ 11, 12, 14) |
| `nghiep-vu.spec.ts` | NVU-01..04, 06, 07, 11..14, QTSD-01, 02 |
| `danh-sach.spec.ts`, `danh-sach-loc.spec.ts` | DS-01, 04..11 |
| `hang-loat.spec.ts` | HL-01..06 |
| `nhap-excel.spec.ts` | XLS-01..10 |
| `he-thong.spec.ts` | HT-01..03, QTSD-04, 06, 07, 08 |
| `con-lai.spec.ts` | DS-02, 03, 12, TSD-11, 12, 14, HL-07, 08, QTSD-05, HT-05 |
| `xuyen-man-hinh.spec.ts` | LNV-01..05 (dùng Loại tài sản riêng của lần chạy) |

Helper: `helpers/taisan.ts` (đăng nhập dùng chung, combobox bảng, chọn loại theo cách quản lý, tạo/xóa tài sản qua UI), `helpers/excel.ts` (sinh file .xlsx theo mẫu nhập khẩu); thêm tạo/xóa nhà cung cấp, tạo/xóa/đọc số lượng Loại tài sản.

## In tem và thêm ảnh (portal gốc, cổng 3003, 28/10/2026)

| Spec | Case |
|---|---|
| `tai-san/in-tem.spec.ts` | IT-01..IT-11 (in tem full màn: bulk, sửa số lượng, chọn nhanh, khổ giấy, danh sách mẫu, lưu thiết lập BE thật, giới hạn tem, xem trước, menu "..." của dòng, dọn dữ liệu). Lần chạy cuối: 11/11 pass |
| `tai-san/them-anh.spec.ts` | IMG-01 (Thêm ảnh mở đúng dialog với 1 tài sản đã tick, hủy), IMG-02 (Thêm ảnh hàng loạt với 2 tài sản, hủy), IMG-03 (Chọn tất cả giữ trạng thái chọn), IMG-04 (tìm theo serial và không phân biệt hoa/thường), IMG-05 (Bảo dưỡng linh kiện mở không báo lỗi). Chạy lặp 2 lần: 10/10 pass |

Không có upload ảnh trong spec: `media/upload` trả 500 `SYSTEM_ERROR` (BUG-01 trong báo cáo `docs/hoantm-bao-cao-test-case/them-anh-in-tem/`), nên case lưu ảnh chưa chạy được.

## Toàn luồng phạm vi triển khai (30/10/2026)

Báo cáo case: `src/modules/TaiSanApp/docs/hoantm-bao-cao-test-case/pham-vi-trien-khai/TestCase_Pham_vi_trien_khai_20261030.xlsx` (1.054 case: 889 Pass, 59 Fail trong đó 15 giả định, 106 Blocked). Chạy song song theo tài khoản: `E2E_ACCOUNT=N` (phiên + kết quả riêng), phiên hết hạn ~1 giờ nên chạy `--project=setup` trước từng tệp; spec đọc thêm `E2E_TAISAN_API_URL` (viec-can-lam-*), `E2E_FE_URL` (in-bien-ban-chan-trang), `E2E_API_BASE`/`E2E_TAISAN_API` (cổng BE).

| Spec mới | Phủ |
|---|---|
| `pham-vi/khung-chuan-trang-danh-sach.spec.ts` | 19 trang danh sách x 4 case (mở trang sạch, khung có đủ nút, chọn tất cả/Làm mới/tìm, xuất Excel + F5); case 03/04 tự bỏ qua khi bảng rỗng |
| `tai-san/them-anh-luu.spec.ts`, `tai-san/in-tem-bo-sung.spec.ts` | ANH-17..26, ITB-12..28 (cover ảnh, Esc, nút Lưu, upload, In tem Tài sản/Linh kiện, chi tiết tài sản); 28/28 In tem đạt |
| `bao-cao/*` | 14 báo cáo (bc-04, 09, 10, 12, 16, 17, 19..26): khung, tham số, đối chiếu số liệu giữa màn |
| `danh-muc/*-crud.spec.ts`, `loai-tai-san`, `nhom-tai-san`, `nha-cung-cap`, `mau-van-ban`, `ly-do-*` | CRUD, validate, trùng mã, cây cha-con, xóa hàng loạt, phím tắt, nhập khẩu danh mục |

Spec cũ đã lỗi thời so với giao diện/nghiệp vụ hiện hành (không phải lỗi sản phẩm đã xác định, xem sheet case): `tai-san/nhap-excel.spec.ts` (wizard đổi sang 4 loại), `nhap-excel-tai-san-4-loai.spec.ts` (số cột tệp mẫu BE đổi: GT 18, CN 20...), `viec-can-lam-de-nghi-sua-chua.spec.ts` (dựa dòng mock QT-2026-xxxx đã gỡ), `he-thong.spec.ts` QTSD-08, `tai-san-di-thue.spec.ts` TSDT-01/04. `tim-kiem-theo-cot-nhom1.spec.ts` cần dữ liệu seed của BE cô lập (UITEST_SEED_FILE), không chạy được trên DB dev dùng chung.

Cập nhật 30/10 (vòng 2): `van-hanh/chon-tat-ca-dong-bo.spec.ts` kỳ vọng nút "Chọn tất cả N" bị KHÓA (không ẩn) khi đã chọn đủ - đúng thiết kế BulkActionBar; `tai-san/chon-tat-ca-danh-sach.spec.ts` đo ô tick bằng `input[type=checkbox]:checked` (bảng dùng input thuần) và chờ poll.

Bẫy mới: `afterAll` dọn dữ liệu `E2E-` hết 150-420 s vì DB dev có ~4.700 tài sản/3.800 nhóm E2E tồn đọng (thân test vẫn chạy xong; báo cáo ghi chú rõ); `new Date().toISOString()` là ngày UTC - từ 00:00 đến 07:00 giờ VN lệch ngày với quy tắc "ngày thực hiện từ ngày phát sinh mới nhất" của BE (BM-05); phím Esc nay bỏ chọn dòng nên không bấm "Bỏ chọn" sau Escape; khi có dòng được chọn thanh chọn THAY thanh tìm kiếm (không còn `i_tim_kiem`).

## Chưa phủ

HT-04 và LNV-06 (Blocked): cần tài khoản chỉ có quyền xem; pool E2E không có thông tin quyền và không đăng nhập thử tài khoản khác để khỏi làm mất phiên của phiên test khác. Đối chiếu báo cáo bc-17 thuộc luồng 3. Luồng 2 (bảo trì) và luồng 3 (báo cáo bc-12, 16, 25) chưa làm.

## Bẫy đã gặp (đừng phát hiện lại)

- `getByTestId` phải đặt `testIdAttribute: 'data-qa'` (đã có trong config riêng).
- Chọn Loại tài sản tự điền Tên bằng tên loại: muốn test "bỏ trống tên" phải xóa ô sau khi chọn loại.
- Danh sách loại tài sản lẫn loại theo mã và theo số lượng (do nhiều lần chạy để lại): dùng `pickAssetType(page, 'code' | 'quantity', nth)`.
- Lưới chưa lọc kịp sau khi gõ tìm kiếm: KHÔNG thao tác lên `rows.first()`; luôn lọc theo tên của chính lần chạy và chờ phản hồi `GET /assets?...`.
- `toHaveCount(0)`/`toBe(1)` ngay sau thao tác dễ đạt giả: chờ `waitForResponse` rồi mới assert.
- Chế độ Xem đặt giá trị trong ô chỉ-đọc (input/textarea) và dữ liệu tải sau khi nút Chỉnh sửa hiện: dùng `shownText` + `expect.poll`.
- Bước "Kết quả" của wizard Excel là màn hình (không phải toast): chờ "N dòng thành công" rồi bấm Đóng.
- Phiên đăng nhập hết hạn nhanh: mã tài sản không tự điền, mọi test hỏng. Chạy lại `--project=setup`. Cần VPN cho API đăng nhập.
- Playwright dọn `outputDir` mỗi lần chạy: dùng `--output` riêng nếu cần giữ ảnh.
- Regex trong script tạo qua shell dễ mất dấu `\` hoặc thành ký tự điều khiển (`\b` → backspace): sửa file bằng công cụ Edit.
- Môi trường dùng chung với phiên khác (nhiều dữ liệu `E2E-MV9...`): chỉ xóa bản ghi khớp đúng tên của mình.

- Ô tìm kiếm của danh sách giữ từ khóa cũ khi `page.goto` cùng route (chỉ đổi hash, không nạp lại): `gotoDanhSachTaiSan` đã xóa từ khóa và chờ có dòng đầu tiên trước khi thao tác (bấm Thêm mới quá sớm không mở dialog).
- Trang Danh mục > Loại tài sản hiển thị 0 ở mọi cột số lượng (BUG-14): không dùng được để đối chiếu số liệu cho tới khi sửa.
- `collect-evidence`: Playwright dọn outputDir mỗi lần chạy; copy ảnh lỗi ngay sau lần chạy cho từng case, tránh lấy nhầm ảnh cũ.
