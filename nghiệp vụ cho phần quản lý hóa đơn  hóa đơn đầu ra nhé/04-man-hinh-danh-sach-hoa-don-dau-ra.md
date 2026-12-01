# Màn hình: Danh sách Hóa đơn đầu ra

> File này trả lời: từng màn hình/chức năng của phần "Danh sách Hóa đơn đầu ra" để làm gì, ai dùng, thao tác ra sao, có quy tắc và lỗi gì, đã làm thật hay chưa.

Màn hình `HoaDonDauRaPage` có tiêu đề "Hóa đơn đầu ra" và mô tả "Quản lý hóa đơn bán hàng hóa, dịch vụ đã phát hành cho khách hàng" (`FE/pages/HoaDonDauRaPage.tsx:72-73`), gồm 3 tab: **Danh sách hóa đơn** (mặc định) / Tự động xử lý hóa đơn / Đối soát hóa đơn (`HoaDonDauRaPage.tsx:51, 87-107`). Mục B.1–B.6 chỉ nói về tab đầu và các cửa sổ phụ của nó.

Đường vào: menu Hóa đơn → nhóm "Hóa đơn đầu ra" → "Hóa đơn đầu ra" (`accounting-fe/layout/NavMenuKetoan.tsx:278-280`); route lazy ở `accounting-fe/routes/routeConfig.tsx:600-602`. Menu "Đồng bộ hóa đơn" đang bị comment (`NavMenuKetoan.tsx:272`) — không có trên menu.

### B.1 Màn Danh sách hóa đơn (bảng chính + khung Chi tiết)

**1. Mục đích.** Xem toàn bộ hóa đơn bán ra đã đồng bộ về; lọc/tìm; chọn một hoặc nhiều hóa đơn để lập chứng từ, kiểm tra lại trạng thái, đặt lại ghép mã hoặc xóa. Nửa dưới màn hình là khung **Chi tiết** hiển thị các dòng hàng của hóa đơn đang chọn (`FE/components/comHDDR.page.DanhSach.tsx:1067-1082`, `comHDDR.page.ChiTiet.tsx`).

**2. Ai dùng, khi nào.** Kế toán bán hàng / kế toán tổng hợp, hằng ngày hoặc cuối kỳ, để biết hóa đơn nào đã/chưa vào sổ. Quyền: các thao tác khai báo mã quyền trong `PAGE_FEATURES` (Làm mới, Nhập XML/PDF, Lập chứng từ bán hàng/dịch vụ (từng dòng và hàng loạt), Lập hóa đơn, Xem chi tiết, Xóa, Xuất Excel, Thiết lập bảng, Kiểm tra lại trạng thái, v.v. — `HoaDonDauRaPage.tsx:23-41`). Cách quyền được kiểm khi bấm: `[CHƯA XÁC MINH]` (đã tìm: `HoaDonDauRaPage.tsx`, `DanhSach.tsx`; phím tắt cứng `canCreate/canEdit/canDelete/canPost: true` ở `DanhSach.tsx:668-671`, nghĩa là phím tắt không tự kiểm quyền).

**3. Thao tác từng bước.**
1. Vào menu → mở tab "Danh sách hóa đơn". Mặc định **không** lọc ngày (`useHDDR.page.list.ts:38-39` — `fromDate=''`, `toDate=''`), sắp xếp **ngày hóa đơn mới nhất lên đầu**, rồi theo ngày tạo mới nhất (`Repo:417-418`). Mỗi trang 50 dòng theo mặc định (`accounting-fe/shared/constants/pagination.constants.ts:9`); chọn lại được 10/20/50/100 (`DanhSach.tsx:1032`). Trang đang xem được nhớ trong phiên (`useHDDR.page.list.ts:15-16, 40-42`).
2. **Tìm kiếm**: gõ vào ô tìm; sau 800 ms hệ thống gửi đi (`useHDDR.page.list.ts:44`). BE tìm (không phân biệt hoa thường) trong **Số hóa đơn, Tên khách hàng, Mã số thuế, Số chứng từ hạch toán** (`Repo:570-578`).
3. **Bộ lọc (biểu tượng phễu)** mở ngăn "Bộ lọc" với "Thời gian" (kỳ báo cáo), "Từ ngày", "Đến ngày" (theo **ngày hóa đơn**) rồi "Áp dụng" (`DanhSach.tsx:416-438, 1087-1138`). Chip "Ngày hóa đơn: dd/mm — dd/mm" hiện phía trên bảng; bấm X để bỏ.
4. **Lọc theo cột** (biểu tượng ở tiêu đề mỗi cột, lọc phía máy chủ) cho các cột có cờ lọc: TT hạch toán, Ngày hóa đơn, Số hóa đơn, Mẫu số, Ký hiệu, Khách hàng, Mã số thuế, Tiền hàng, Tiền thuế, Giá trị hóa đơn, TT hóa đơn, Kết quả kiểm tra, Trạng thái kiểm tra, Thời gian kiểm tra gần nhất, Chứng từ hạch toán, Trạng thái mapping (`accounting-fe/shared/constants/table-settings/quan-ly-hoa-don.const.ts:63-80`; whitelist BE `Repo:366-383`). Điều kiện lọc cột được lưu lại trong trình duyệt (khóa `hoa-don-dau-ra`, `DanhSach.tsx:72, 307`).
5. Nút trên thanh công cụ (theo thứ tự `DanhSach.tsx:777-797`): Bộ lọc, **Làm mới**, **Xuất Excel**, **Thiết lập bảng** (ẩn/hiện, đổi chỗ, đổi độ rộng cột), **Nhập XML, PDF** (xanh lá).
6. **Chọn dòng**: tick ô vuông đầu dòng, hoặc tick ô ở tiêu đề để chọn cả trang. Khi có dòng được chọn, thanh công cụ đổi thành **thanh thao tác hàng loạt** (`DanhSach.tsx:713-755`): "Chọn tất cả" (chọn mọi hóa đơn khớp bộ lọc, tối đa 100.000, `BE/Services/Common/SelectionBuilder.cs:13`; xem `Svc:140-158`), Bỏ chọn, Xóa, **Lập chứng từ bán hàng**, **Lập chứng từ bán dịch vụ**, Kiểm tra trạng thái, Đặt lại mapping.
7. **Cột "Chức năng"** (neo bên phải, `DanhSach.tsx:108, 134-253`) — dạng nút tách đôi, nội dung phụ thuộc hóa đơn đã có chứng từ hay chưa:

| Hóa đơn thuộc nhóm | Nút chính | Trong mũi tên ▾ |
|---|---|---|
| Chưa có chứng từ liên kết (`syncStatus ≠ Đã hạch toán`, tức **chưa Posted**) (`DanhSach.tsx:907, 209-251`) | **Lập chứng từ bán hàng** | Lập chứng từ bán dịch vụ; "Lập hóa đơn" (mờ, tooltip "Chức năng đang phát triển"); Kiểm tra lại trạng thái hóa đơn; Reset mapping (chỉ khi Mapped/Failed); Xóa |
| Đã có chứng từ liên kết (`syncStatus = Posted`) (`DanhSach.tsx:171-202`) | **Xem chứng từ** (mở CTBH hoặc CTBDV ở chế độ xem, theo `voucherGoodsType`) | Kiểm tra lại trạng thái hóa đơn; Reset mapping (chỉ khi Mapped/Failed) |

8. **Click 1 lần** vào dòng → chọn dòng + nạp khung Chi tiết. **Nháy đúp** hoặc bấm vào **Số hóa đơn** → mở màn xem chi tiết (mục B.2). Mở thẳng bằng đường dẫn có `?view={id}` cũng được (`DanhSach.tsx:76-85, 485-493`).
9. **Phím tắt** (`DanhSach.tsx:649-690`): focus ô tìm; "thêm" → mở Nhập XML/PDF; "sửa" → mở xem chi tiết (không có sửa thật); "xóa" → hỏi xóa (nếu `syncStatus ≠ Posted`); "ghi sổ" → lập chứng từ bán hàng cho dòng đang chọn (nếu `syncStatus ≠ Posted`); mũi tên lên/xuống chuyển dòng. Phím cụ thể do `useListShortcuts` quy định `[CHƯA XÁC MINH]`.

**4. Trường dữ liệu quan trọng (các cột của bảng).** Hiển thị đúng nhãn người dùng thấy; tên kỹ thuật trong ngoặc.

| Cột | Ý nghĩa | Nguồn / cách hiển thị |
|---|---|---|
| TT hạch toán (`isPosted`) | "Đã hạch toán" nếu chứng từ bán hàng liên kết đã **ghi sổ**; ngược lại "Chưa hạch toán" | Badge màu cam/xanh; cờ `IsPosted` do chức năng ghi sổ chứng từ cập nhật (`Svc/Services/Posting/SalesPostingService.cs:267, 977`; `Repo:778-790`) |
| Ngày hóa đơn (`invoiceDate`) | Ngày hóa đơn | `formatDate` |
| Số hóa đơn (`invoiceNo`) | Số hóa đơn; bấm để xem | In đậm/màu theo `getPostedCellClass` |
| Mẫu số / Ký hiệu | `invoiceTemplateNo` / `invoiceSerial` | |
| Khách hàng / Mã số thuế | Tên và MST **ghi trên hóa đơn** (người mua), không phải mã trong danh mục | `customerName` / `taxCode` |
| Tiền hàng / Tiền thuế / Giá trị hóa đơn | Chưa thuế / thuế GTGT / tổng thanh toán | Làm tròn về số nguyên khi hiển thị (`DanhSach.tsx:96-98`) |
| TT hóa đơn (`invoiceStatus`) | Dự kiến "loại/trạng thái hóa đơn" | **Luôn trống** — xem mục H.3 |
| Kết quả kiểm tra hóa đơn (`checkResult`) | Chuỗi tự do do BE trả | Xanh lá nếu có giá trị (`DanhSach.tsx:259-262`) |
| Trạng thái kiểm tra (`taxInvoiceStatus` hiển thị) | Hóa đơn gốc / Bị thay thế / Hóa đơn thay thế / Bị điều chỉnh / Hóa đơn điều chỉnh / Hủy | `TAX_INVOICE_STATUS_LABELS` (`FE/types/HDDR.types.api.ts:196-204`). Lưu ý nhãn cột là "Trạng thái kiểm tra" nhưng giá trị là trạng thái thuế của hóa đơn |
| Thời gian kiểm tra gần nhất | `lastCheckTime` | |
| Chứng từ hạch toán (`voucherNo`) | Số chứng từ bán hàng/bán dịch vụ đã lập | |
| Trạng thái mapping (`mappingStatus`) | Chưa mapping / Đang xử lý / Đã lập chứng từ / Thất bại; rê chuột vào nhãn "Đã lập chứng từ"/"Thất bại" để xem ghi chú `mappingMemo` | `MappingStatusBadge` (`DanhSach.tsx:266-296`) |

Cột "Chức năng" không nằm trong "Thiết lập bảng" mà luôn hiển thị (`DanhSach.tsx:108`).

**5. Trạng thái, quy tắc, điều kiện chặn.**
| Tình huống | Hành vi | Nguồn |
|---|---|---|
| Xóa 1 hóa đơn đã hạch toán (`IsPosted=true`) | BE trả lỗi **"Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa"** (mã `ACCOUNTING_IV_OUTPUT_ALREADY_POSTED`) | `Svc:396-397`; thông báo `BE/Share/Resources/MessageResources/MessageResources.Others.cs:1054` |
| Xóa hóa đơn không tồn tại / đã bị xóa | **"Không tìm thấy hóa đơn đầu ra"** (`ACCOUNTING_IV_OUTPUT_NOT_FOUND`) | `Svc:392-394`, `Others.cs:1050` |
| Xóa thành công | Toast **"Xóa hóa đơn thành công"**; xóa mềm (đánh dấu `IsDeleted`), không mất dữ liệu trong DB | `FE/hooks/useHDDR.dlg.form.ts:43`; `Repo:502-512` |
| Hộp xác nhận xóa 1 | Tiêu đề "Xóa hóa đơn"; "Bạn có chắc chắn muốn xóa hóa đơn {số}? Thao tác này không thể hoàn tác." | `DanhSach.tsx:1234-1242` |
| Hộp xác nhận xóa hàng loạt | Tiêu đề "Xóa hàng loạt"; "Bạn có chắc chắn muốn xóa {n} hóa đơn đã chọn?" | `DanhSach.tsx:1244-1252` |
| Xóa hàng loạt | Tối đa **200 id/lần**; thành công từng phần; toast cảnh báo: "Đã xóa {a}/{b} hóa đơn, {c} không xóa được (đã hạch toán, đang được sử dụng hoặc không tồn tại)"; nếu BE chặn cả lô: hộp lỗi "Xóa hàng loạt không thành công" | `Svc:382-388`; `BE/Services/Common/BulkDeleteRunner.cs:32, 130-140`; `DanhSach.tsx:615-640` |
| Quá 200 id khi xóa hàng loạt | "Số bản ghi xóa mỗi lần vượt quá giới hạn cho phép của chức năng này" | `BE/Share/Resources/MessageResources/MessageResources.Others.cs:16` (mã `ACCOUNTING_BULK_DELETE_COUNT_INVALID`) |
| Không chọn gì mà xóa hàng loạt | "Vui lòng chọn ít nhất một bản ghi để xóa" | `MessageResources.Others.cs:15` (mã `ACCOUNTING_BULK_DELETE_IDS_REQUIRED`) |
| Hóa đơn có chứng từ rồi | Nút chính đổi thành "Xem chứng từ"; ẩn "Lập chứng từ" và "Xóa" | `DanhSach.tsx:171-202` |
| "Lập hóa đơn" | Đang phát triển — mục bị vô hiệu hóa | `DanhSach.tsx:204-207, 238-239` |

**Điều kiện chặn xóa nằm ở hai chỗ lệch nhau:** nút "Xóa" trên FE ẩn theo `syncStatus` (đã có chứng từ liên kết), còn BE chặn theo `IsPosted` (đã ghi sổ) — xem H.2.

**6. Công thức/cách tính** — xem mục D (Tổng cộng cuối bảng, tổng tiền hóa đơn, số trang).

**7. Các trường hợp** — xem mục E.

**8. Liên kết với màn khác** — xem mục F.

**Tình trạng triển khai (B.1):** Chạy thật cho danh sách, tìm, lọc, lọc cột, chọn tất cả, xóa/xóa hàng loạt, kiểm tra trạng thái, đặt lại mapping, lập chứng từ (đơn lẻ và hàng loạt). "Lập hóa đơn" **chưa làm**. "Xuất Excel" chạy thật nhưng xuất đúng các cột đang hiển thị (cột "TT hóa đơn" ra trống, H.3). Thêm/sửa trực tiếp trên màn **chưa có giao diện** (H.1).

---

### B.2 Xem chi tiết hóa đơn (HDDRViewDialog) và bản in (PrintView)

1. **Mục đích.** Xem lại hóa đơn ở dạng "bản thể hiện hóa đơn GTGT" (giống bản tra cứu của Tổng cục Thuế) — **chỉ đọc**. Tệp: `FE/dialogs/HDDRViewDialog.tsx`, `FE/components/comHDDR.page.PrintView.tsx`.
2. **Ai dùng, khi nào.** Kế toán muốn đối chiếu nội dung hóa đơn trước khi lập chứng từ, hoặc xem hóa đơn đã gắn với chứng từ nào.
3. **Thao tác.** Nháy đúp dòng / bấm Số hóa đơn → cửa sổ toàn màn hình. Đầu cửa sổ: biểu tượng, "Hóa đơn đầu ra #{số}", **badge trạng thái đồng bộ** (Đang chờ / Đã đồng bộ / Đã hạch toán / Lỗi), "Tổng tiền thanh toán", nút Lịch sử thay đổi, nút đóng (`HDDRViewDialog.tsx:63-92`). Thân: bản in. Chân: **Hủy**, **Tải XML**, và một trong hai nút — **Lập chứng từ bán hàng** (nếu hóa đơn chưa có `voucherId`) hoặc **Xem chứng từ** (nếu đã có) (`HDDRViewDialog.tsx:107-132`).
4. **Trường dữ liệu.** Bản in có: tiêu đề cố định "HÓA ĐƠN GIÁ TRỊ GIA TĂNG", ngày dạng "Ngày dd tháng mm năm yyyy", "Mã CQT cấp", Mẫu số / Ký hiệu / Số hóa đơn, khối người bán (tên, MST, địa chỉ, SĐT, STK), khối người mua (họ tên người mua, tên đơn vị, MST, địa chỉ, hình thức thanh toán, STK, số bảng kê, ngày bảng kê, đồng tiền), bảng hàng (STT, Tính chất, Tên hàng hóa dịch vụ, Đơn vị tính, Số lượng, Đơn giá, Thành tiền chưa trừ chiết khấu, Tiền chiết khấu, Thuế suất GTGT), bảng tổng hợp theo thuế suất (10%, 8%, 5%, 0%, KCT, KKKNT, Khác), tổng tiền chưa thuế / thuế / phí / chiết khấu thương mại / thanh toán bằng số và bằng chữ, chữ ký "Người mua hàng"/"Người bán hàng" (`PrintView.tsx:23-229`).
5. **Quy tắc.** Dữ liệu chi tiết lấy từ `GET /invoices/output/{id}` và được **lưu đệm 30 phút** (`FE/hooks/HDDRDetailCache.ts`, `accounting-fe/shared/query/queryPolicies.ts:34`). Hệ quả: trạng thái/ số chứng từ đổi từ máy khác hoặc từ job nền có thể hiện chậm tối đa 30 phút `[SUY RA]` từ chú thích ở `useHDDR.dlg.form.ts:26`. Nút "Lập chứng từ bán hàng" ở dialog này mở `CTBHDialog` với `hoaDonId`; **sau khi lập, không đóng cửa sổ** mà chuyển sang chế độ xem chứng từ (`HDDRViewDialog.tsx:136-144`).
6. **Công thức.** Bảng tổng hợp theo thuế suất = cộng `amount` và `taxAmount` các dòng cùng thuế suất, sắp xếp thuế suất giảm dần (`FE/utils/HDDR.invoice.utils.ts:28-43`); nhãn thuế suất do `formatVatRate`. "Tổng tiền thanh toán bằng chữ" = `convertNumberToVietnameseWords(totalPayment)` (`PrintView.tsx:224`).
7. **Trường hợp.** Nhiều ô bản in **luôn trống** vì BE chưa trả: SĐT/STK người bán, họ tên người mua, hình thức thanh toán, STK người mua, số/ngày bảng kê, "Tính chất" của dòng, tổng phí; "Tổng tiền chiết khấu thương mại" lấy từ cộng `Discount` các dòng (`Svc:1118`) nhưng luồng đồng bộ Kafka **không ghi `Discount`** nên thường là 0 (`BE/Background/InvoiceKafkaConsumerBackground.cs:~436-448` không map `Discount`) — xem H.4. Tiêu đề luôn là "Hóa đơn giá trị gia tăng" dù hóa đơn là loại bán hàng/xuất khẩu/tem vé (`PrintView.tsx:32`).
8. **Liên kết.** Mở CTBH/CTBDV (chế độ xem); nhật ký hệ thống (`AuditHistoryButton`).

**"In" thực sự?** Không có nút In/PDF trong màn này. "PrintView" chỉ là cách hiển thị theo bố cục bản in trên màn hình. `[ĐÃ XÁC MINH]` (đã tìm `print` trong `HDDRViewDialog.tsx`, `PrintView.tsx` — không có). Chức năng thực tế gần "in": **Tải XML**. XML này do FE **tự dựng** từ dữ liệu đang có (không phải file XML gốc của nhà cung cấp hóa đơn), **không có mã CQT lẫn chữ ký số** (`FE/utils/HDDR.invoice.utils.ts:1-6, 64-111`); tên file `{mẫu}_{mẫu}{ký hiệu}_{số}.xml` (`HDDR.invoice.utils.ts:56-61`).

**Tình trạng triển khai:** Xem chi tiết và Tải XML: chạy thật, nhưng một phần ô bản in chưa có dữ liệu. In ra giấy/PDF: **chưa làm**.

---

### B.3 Nhập hóa đơn từ file XML, PDF (HDDRImportDialog)

1. **Mục đích.** Cho kế toán đưa hóa đơn đầu ra vào phần mềm bằng file. Tệp: `FE/dialogs/HDDRImportDialog.tsx`.
2. **Lưu ý quan trọng:** brief ghi "nhập Excel", nhưng code là **XML/PDF**, **không có nhập Excel** cho hóa đơn đầu ra `[ĐÃ XÁC MINH]` (`HDDRImportDialog.tsx:44` chỉ nhận `.xml|.pdf`; đã tìm "excel/xlsx" trong thư mục `FE/dialogs`).
3. **Thao tác.** Bấm **Nhập XML, PDF** (hoặc phím tắt "thêm") → cửa sổ "Nhập hóa đơn từ file XML, PDF" → kéo thả file hoặc bấm vùng "Kéo thả file vào đây, hoặc bấm để chọn file" ("Hỗ trợ file .xml, .pdf — có thể chọn nhiều file") → danh sách file (bấm X bỏ từng file) → **Nhập hóa đơn** (bị khóa khi chưa có file hay đang gửi) / **Hủy**. File không đúng đuôi bị bỏ im lặng (`HDDRImportDialog.tsx:42-46`). Thành công: toast **"Đã nhập {n} hóa đơn thành công"** (`useHDDR.dlg.form.ts:54`) rồi tự đóng.
4. **Ghi chú kỹ thuật cho điều tra viên:** FE gửi `POST /api/accounting/v1/invoices/output/import` dạng multipart với trường `Files` (`FE/services/HDDRApiService.ts:141-148`). BE `Import` lại nhận **JSON** `ImportIVOutputRequest { Invoices: [...] }` — mỗi hóa đơn là `CreateIVOutputRequest` (`Ctl:174-185`, `BE/DTOs/Request/Invoice/IVOutputRequests.cs:~225-231`). BE không có đoạn đọc XML/PDF nào. Chú thích trong code FE cũng ghi "Endpoint tạm" (`HDDRImportDialog.tsx:3`). Kết luận: **luồng nhập file FE không khớp BE** → `[ĐÃ XÁC MINH]` hai phía lệch; hậu quả thực tế khi bấm (lỗi 415/400 hay thông báo gì) `[CHƯA XÁC MINH]` vì không chạy thử; không có test e2e nào cho màn này (đã tìm `accounting-fe/e2e`).
5. Nếu gọi đúng dạng JSON thì BE xử lý từng hóa đơn bằng đúng quy tắc tạo mới (mục B.6) và trả `{ total, successCount, errorCount, errors:[{row, invoiceNo, errorCode, message}] }` (`Svc:507-549`).

**Tình trạng triển khai:** Giao diện có; **nối API chưa đúng/chưa hoàn thiện** (H.1).

---

### B.4 Kiểm tra lại trạng thái hóa đơn (HDDRCheckStatusDialog, hook useHDDRCheckStatus)

1. **Mục đích.** "Tự chữa" khi dữ liệu liên kết giữa hóa đơn và chứng từ bán hàng bị lệch (ví dụ chứng từ bị xóa nhưng hóa đơn vẫn báo "Đã hạch toán", hoặc ngược lại). `Svc:407-505`.
2. **Ai dùng.** Kế toán khi thấy hóa đơn "kẹt" trạng thái. Từng dòng: menu ▾ → "Kiểm tra lại trạng thái hóa đơn". Hàng loạt: nút trên thanh thao tác (lặp từng hóa đơn).
3. **Thao tác.** Chọn mục → hệ thống gọi `POST /invoices/output/{id}/check-status` → hiện cửa sổ **"Kiểm tra trạng thái hóa đơn"** gồm: "Hóa đơn: {số}"; dải kết luận; hàng "Trạng thái: Trước [..] → Sau [..]"; hàng "Chứng từ: {số cũ} → {số mới}"; danh sách "Hành động đã thực hiện"; ghi chú (`HDDRCheckStatusDialog.tsx:58-152`). Hàng loạt **không** mở cửa sổ từng hóa đơn mà chỉ toast tổng hợp.
4. **Trường.** Trạng thái đồng bộ trước/sau (Đang chờ / Đã đồng bộ / Đã hạch toán / Lỗi), số chứng từ trước/sau.
5. **Quy tắc.** BE tìm chứng từ bán hàng **còn hiệu lực** trỏ tới hóa đơn (`SalesVoucherRepository.GetActiveByIVOutputIdAsync`, `Svc:432`):
   - **Có chứng từ** → nếu `SyncStatus ≠ Posted` hoặc liên kết lệch (khác `VoucherId`/`VoucherNo`) thì gán lại `SyncStatus=Posted`, `VoucherId`, `VoucherNo`, loại chứng từ → hành động `RE_LINK_VOUCHER` ("Đã tái lập liên kết chứng từ bán hàng"); nếu đã đúng → `NO_CHANGE` ("Không có thay đổi") (`Svc:441-466`). Ghi chú: "Có chứng từ bán hàng {số} (Id={id}) trỏ tới hóa đơn".
   - **Không có chứng từ** → nếu `SyncStatus ≠ Synced` hoặc còn `VoucherId/VoucherNo` thì đặt `SyncStatus=Synced`, xóa liên kết → `RESET_TO_SYNCED` ("Đã giải phóng liên kết và reset về trạng thái Đã đồng bộ"); đồng thời nếu hóa đơn đang `Failed` do lỗi ghi sổ (PostFailed) thì đưa về "Chưa mapping" (`Repo:737-764`) (`Svc:467-494`). Ghi chú: "Không còn chứng từ bán hàng trỏ tới hóa đơn".
   - Dải kết luận: có thay đổi → "Đã kiểm tra và sửa trạng thái thành công"; không → "Trạng thái hóa đơn đã đúng, không cần sửa" (`HDDRCheckStatusDialog.tsx:61, 92-98`).
6. **Công thức:** không có số. **Lưu ý:** "Kiểm tra" ở đây là kiểm tra *liên kết nội bộ*, **không** hỏi cơ quan thuế; các cột "Kết quả kiểm tra hóa đơn/Thời gian kiểm tra gần nhất" **không** được chức năng này cập nhật `[ĐÃ XÁC MINH]` (`Svc:413-505` chỉ đổi SyncStatus/Voucher*).
7. **Trường hợp lỗi.** Hóa đơn không còn: hộp "Thông báo từ hệ thống" với "Không tìm thấy hóa đơn đầu ra". Không nối được máy chủ: toast "Không thể kết nối đến máy chủ" (`useHDDRCheckStatus.ts:40-42`). Cập nhật thất bại giữa chừng: ghi chú "Không thể cập nhật trạng thái Posted (bản ghi không còn hoặc đã thay đổi)" / "Không thể reset về Synced (bản ghi không còn hoặc đã thay đổi)" (`Svc:457, 485`). Hàng loạt: toast "Đã kiểm tra trạng thái {n} hóa đơn thành công" / "Kiểm tra trạng thái thất bại cho {n} hóa đơn" / "Kiểm tra trạng thái: {a} thành công, {b} thất bại" (`useHDDRCheckStatus.ts:72-78`).
8. **Liên kết.** Đọc chứng từ bán hàng; ghi `SyncStatus` hóa đơn.

**Tình trạng triển khai:** Chạy thật.

---

### B.5 Đặt lại ghép mã (Reset mapping, hook useHDDRResetMapping / useHDDRResetFailedMapping)

1. **Mục đích.** Đưa hóa đơn "Thất bại" (hoặc "Đã lập chứng từ" nhưng chứng từ đã mất) **về "Chưa mapping"** để hệ thống/nhân viên xử lý lại sau khi đã bổ sung mã khách hàng/hàng hóa. `Ctl:187-214`, `Svc:219-251`.
2. **Ai dùng.** Kế toán, sau khi bổ sung bảng ghép mã.
3. **Thao tác.** Menu ▾ của dòng → "Reset mapping" (chỉ hiện khi trạng thái mapping là **Đã lập chứng từ** hoặc **Thất bại**, `DanhSach.tsx:160`), hoặc thanh hàng loạt → "Đặt lại mapping". Gọi `POST /{id}/reset-mapping` hoặc `POST /reset-mapping` (mảng `ids`).
4. **Quy tắc.**
   - Không chọn id: "Chưa chọn mục nào để đặt lại." (`ACCOUNTING_IV_OUTPUT_MAPPING_IDS_REQUIRED`, `Svc:228-229`; `MessageResources.Supplement.cs:82`).
   - Quá 100.000 id: "Mỗi lần chỉ được đặt lại tối đa 100.000 mục." (`Svc:231-232`; `Supplement.cs:83`).
   - Chỉ đặt lại hóa đơn **chưa có chứng từ liên kết** (`VoucherId` rỗng) và chưa xóa; BE xử lý theo lô 5.000 id (`Repo:1318-1344`). Hóa đơn bị bỏ qua được đếm vào `skippedCount = tổng − đã reset` (`Svc:240`).
   - Khi đặt lại: `MappingStatus=NotMapped`, xóa `MappingMemo`, `MappingErrorType`, `MappingAutoTried` (`Repo:1322-1327`).
   - Thông báo FE: "Đã reset trạng thái mapping. Nền tự động sẽ lập chứng từ lại"; "Hóa đơn đã có chứng từ bán hàng, không thể reset"; hàng loạt: "Đã reset trạng thái mapping {a}/{b} hóa đơn. Nền tự động sẽ lập chứng từ lại", "Đã reset {a} hóa đơn. Có {b} hóa đơn đã có chứng từ bán hàng, không thể reset", "Không có hóa đơn nào được reset" (`useHDDRResetMapping.ts:36-76`).
5. **Biến thể "reset có chọn lọc"** (`POST /reset-failed-mapping`, hook `useHDDRResetFailedMapping`): được gọi **một lần sau khi xác nhận mã mới** ở tab Tự động xử lý; chỉ đưa về "Chưa mapping" những hóa đơn **Thất bại do thiếu mã** (hoặc lỗi cũ chưa phân loại), chưa có chứng từ, đang trong phạm vi xử lý (không thay thế/hủy/bị điều chỉnh, từ mốc ngày áp dụng), có chi tiết và **nay đã đủ mã** khách + hàng (`Repo:1888-1930`, `Ctl:216-226`). Toast: "{n} hóa đơn đã đủ mã, sẵn sàng lập chứng từ" (`useHDDRResetFailedMapping.ts:17`). Lỗi: "Không đặt lại được các hóa đơn thiếu mã sau khi bổ sung liên kết." (`Supplement.cs:87`).
6. **Lưu ý.** Câu "Nền tự động sẽ lập chứng từ lại" chỉ đúng khi domain **bật "hạch toán tự động hóa đơn đầu ra" và có mốc ngày áp dụng** (H.5, mục E.5).

**Tình trạng triển khai:** Chạy thật.

---

### B.6 Thêm / sửa hóa đơn đầu ra (chỉ có ở BE)

BE có `POST /invoices/output` (tạo) và `PUT /invoices/output/{id}` (sửa), `Ctl:116-142`, nhưng **FE không có màn hình thêm/sửa** `[ĐÃ XÁC MINH]` (đã tìm: `HDDRApiService.ts` không có hàm `create`/`update`; phím tắt "sửa" chỉ mở xem chi tiết, `DanhSach.tsx:655-658`). Quy tắc BE nếu được gọi:
- Tạo: bắt buộc **Số hóa đơn** (tối đa 50 ký tự), **Ngày hóa đơn**, ít nhất một dòng chi tiết. Thông báo: "Số hóa đơn không được để trống", "Số hóa đơn tối đa 50 ký tự", "Ngày hóa đơn không được để trống", "Phải có ít nhất một dòng chi tiết" (`BE/Validators/Invoice/IVOutputRequestValidator.cs:11-28`). Các kiểm tra "số lượng > 0", "tiền không âm" đã bị tắt (comment, `IVOutputRequestValidator.cs:18-25, 39-48`).
- Trùng số hóa đơn trong cùng domain (không xét mẫu số/ký hiệu): **"Số hóa đơn đầu ra đã tồn tại trong Domain"** (`ACCOUNTING_IV_OUTPUT_CODE_DUP`, `Svc:285-287`; `Others.cs:1052`).
- Sửa: chặn khi `IsPosted=true` ("Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa"), chặn trùng số (trừ chính nó) (`Svc:337-343`).
- Hóa đơn tạo tay có `SyncSource=Manual` (`Svc:294`); hóa đơn đồng bộ có `Kafka` (0), `RecheckApi` (1), `Manual` (2) (`BE/Share/Enums/InvoiceEnums.cs:212-217`).
- Cách tính tổng khi lưu: xem D.6.

**Tình trạng triển khai:** BE có API; **FE chưa có giao diện**.

---
