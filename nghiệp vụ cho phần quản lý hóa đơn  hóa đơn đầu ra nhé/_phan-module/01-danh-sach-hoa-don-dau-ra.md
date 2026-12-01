# 01 — Danh sách Hóa đơn đầu ra (menu Hóa đơn → Hóa đơn đầu ra, tab "Danh sách hóa đơn")

> Phạm vi file này: tab **Danh sách hóa đơn** (xem, lọc, xóa, kiểm tra trạng thái, đặt lại ghép mã, lập chứng từ, xem bản in), phần BE tương ứng, vòng đời trạng thái hóa đơn, và mối quan hệ với **Hóa đơn bán hàng (SAInvoice)**.
> KHÔNG nằm trong file này: tab "Tự động xử lý hóa đơn" (số liệu, xác nhận mã mới, kiểm soát kết quả), tab "Đối soát hóa đơn", "Quy tắc hạch toán", "Bảng ghép mã" — do các phần khác mô tả. Chỉ nhắc khi chúng chạm vào danh sách.

**Quy ước viết tắt đường dẫn** (để bảng gọn):
- `FE/` = `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/`
- `FEQL/` = `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/` (phần dùng chung 2 loại hóa đơn)
- `BE/` = `accounting-be/KetoanApi/`
- `Repo` = `BE/Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs`
- `Svc` = `BE/Services/Invoice/IVOutputService.cs`
- `Ctl` = `BE/Controllers/Business/Invoice/IVOutputController.cs`
- `Doc` = `BE/Infrastructure/MongoDb/Documents/Invoice/IVOutputDocument.cs`
- `SVS` = `BE/Services/Sales/SalesVoucherService.cs` (chứng từ bán hàng)

Nhãn độ tin cậy: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]` = suy luận từ code liên quan, chưa chạy thử; `[CHƯA XÁC MINH]` = chưa tìm thấy bằng chứng (ghi rõ đã tìm ở đâu).

---

## A. Tổng quan phần này

**Hóa đơn đầu ra** là danh sách các hóa đơn điện tử mà công ty mình **đã phát hành cho khách hàng** (hóa đơn bán ra). Phần mềm kế toán SASUCO không tự phát hành những hóa đơn này: chúng được **hệ thống hóa đơn điện tử InvoiceApi đẩy sang** (qua Kafka, hoặc qua cơ chế kiểm tra lại "Recheck"). Kế toán dùng màn này để **nhìn lại hóa đơn đã phát hành** và **biến mỗi hóa đơn thành một chứng từ bán hàng / bán dịch vụ** để ghi sổ.

Ví dụ đời thường: Công ty ABC xuất hóa đơn số 0000125 cho khách Công ty Minh Phát: tiền hàng 10.000.000đ, thuế GTGT 8% = 800.000đ, tổng 10.800.000đ. Hóa đơn tự xuất hiện trên danh sách (trạng thái "Chưa hạch toán"). Chị Lan (kế toán) bấm **Lập chứng từ bán hàng** để tạo phiếu bán hàng ghi nhận doanh thu + thuế + công nợ phải thu từ hóa đơn đó. Sau khi phiếu được ghi sổ, hóa đơn chuyển thành "Đã hạch toán".

Khái niệm chính:
| Khái niệm | Giải nghĩa ngắn |
|---|---|
| Hóa đơn đầu ra (IVOutput) | Bản sao hóa đơn bán ra, lưu trong bảng `accounting_iv_output` (`Doc:12`). Chỉ đọc là chính. |
| Chứng từ bán hàng / bán dịch vụ (CTBH / CTBDV) | Phiếu kế toán sinh ra từ hóa đơn; đây mới là nơi ghi sổ. |
| Ghép mã | Hóa đơn chỉ có **tên** khách / hàng hóa; kế toán cần **mã** trong danh mục. "Ghép mã" là gắn tên trên hóa đơn với mã trong danh mục. Thiếu ghép mã thì chưa lập được chứng từ. |
| Trạng thái ghép mã/lập chứng từ (MappingStatus) | Chưa mapping / Đang xử lý / Đã lập chứng từ / Thất bại. |
| Hóa đơn bán hàng (SAInvoice) | Một loại chứng từ khác trong menu Bán hàng — **không phải** hóa đơn đầu ra. Xem mục F.3. |

---

## B. Mô tả màn hình/chức năng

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

## C. Luồng nghiệp vụ

### C.1 Kịch bản "Chị Lan lập chứng từ cho hóa đơn 0000125"

Bối cảnh: công ty ABC bật hạch toán hóa đơn đầu ra ở chế độ **Xác nhận** (không tự ghi sổ). Hóa đơn 0000125 (mẫu 1, ký hiệu C26TAA) bán cho Công ty Minh Phát, ngày 05/11/2026: tiền hàng 10.000.000đ, thuế 8% = 800.000đ, tổng 10.800.000đ.

1. Hệ thống hóa đơn điện tử phát hành hóa đơn → đẩy sang SASUCO. Trên danh sách xuất hiện dòng 0000125: TT hạch toán "Chưa hạch toán", Trạng thái mapping "Chưa mapping" (hoặc đã Đã lập chứng từ nếu job nền xử lý).
2. Chị Lan chọn dòng, đọc khung Chi tiết (2 dòng hàng), nháy đúp để xem bản hóa đơn.
3. Chị bấm **Lập chứng từ bán hàng**. Nếu quy tắc hạch toán chưa tick "Không hỏi lại", hệ thống mở trước hộp **"Thiết lập quy tắc hạch toán"**; chị bấm Lưu (`FE/hooks/useHDDRPostingRuleGuard.tsx`).
4. Mở form Chứng từ bán hàng đã điền sẵn từ hóa đơn (khách, hàng, tài khoản theo quy tắc, ngày chứng từ = ngày hóa đơn). Chị kiểm tra và Lưu (và/hoặc Ghi sổ).
5. Hóa đơn được gắn `SyncStatus=Posted`, `VoucherId`, `VoucherNo` (`SVS:203-212`). Nút chính của dòng đổi thành **Xem chứng từ**. Khi chứng từ được **ghi sổ**, cờ `IsPosted` của hóa đơn mới thành "Đã hạch toán" (`SalesPostingService.cs:267`).

```mermaid
flowchart LR
  subgraph NCC["Hệ thống hóa đơn điện tử (InvoiceApi)"]
    A1["(1) Phát hành hóa đơn bán ra"]
  end
  subgraph HT["Hệ thống SASUCO"]
    B1["(2) Nhận qua Kafka, lưu hóa đơn đầu ra"]
    B2["(5) Dựng chứng từ mặc định từ hóa đơn + quy tắc + bảng ghép mã"]
    B3["(7) Gắn hóa đơn với chứng từ: Đã có chứng từ"]
    B4["(9) Ghi sổ: hóa đơn thành Đã hạch toán"]
  end
  subgraph KT["Kế toán (chị Lan)"]
    C1["(3) Mở danh sách, xem chi tiết hóa đơn"]
    C2["(4) Bấm Lập chứng từ bán hàng"]
    C3{"(4b) Quy tắc đã tick Không hỏi lại?"}
    C4["(4c) Lưu Thiết lập quy tắc hạch toán"]
    C5["(6) Kiểm tra và Lưu chứng từ"]
    C6["(8) Bấm Ghi sổ chứng từ"]
  end
  A1 --> B1
  B1 --> C1
  C1 --> C2
  C2 --> C3
  C3 -->|Có| B2
  C3 -->|Chưa| C4
  C4 --> B2
  B2 --> C5
  C5 --> B3
  B3 --> C6
  C6 --> B4
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | InvoiceApi | Phát hành hóa đơn | Gửi thông điệp hóa đơn | `BE/Background/InvoiceKafkaConsumerBackground.cs:163-233` |
| 2 | Hệ thống | Lưu/ghi đè hóa đơn theo `InvoiceId`, `SyncStatus=Synced` (giữ `Posted` nếu đã Posted) | Hóa đơn hiện trên danh sách | `InvoiceKafkaConsumerBackground.cs:222-233`; `Repo:585-634` |
| 3 | Kế toán | Danh sách + khung Chi tiết + dialog xem | Biết nội dung | `DanhSach.tsx`, `HDDRViewDialog.tsx` |
| 4 | Kế toán | "Lập chứng từ bán hàng" (hộp quy tắc nếu cần) | Mở form CTBH với `hoaDonId` | `DanhSach.tsx:601-613` |
| 5 | Hệ thống | Dựng mặc định: khách, từng dòng hàng, quy tắc gần nhất theo mẫu số, tài khoản | Form điền sẵn | `SVS:1090-1135` (`GET sales/vouchers/default?ivOutputId=`, `SalesVoucherController.cs:95-98`) |
| 6 | Kế toán | Lưu chứng từ | Chứng từ có `IVOutputId` | `FE/../useCTBH.dlg.form.ts:~580-588` |
| 7 | Hệ thống | `MarkPostedAsync` | Hóa đơn: `SyncStatus=Posted`, `VoucherId/No/RefType` | `SVS:203-208`; `Repo:715-730` |
| 8 | Kế toán | Ghi sổ chứng từ | — | — |
| 9 | Hệ thống | `UpdateIsPostedAsync(true)` | `IsPosted=true` ("Đã hạch toán") | `SalesPostingService.cs:267`; `Repo:778-790` |

Chú thích: các bước (1)–(2) là nền, kế toán không làm gì; từ (3) trở đi là thao tác của người.

### C.2 Kịch bản "Hóa đơn bị lỗi vì thiếu mã khách hàng, anh Hùng xử lý"

Hóa đơn 0000130 mua bởi "Công ty TNHH Gia Bảo" (MST 0312345678) chưa có trong danh mục. Job nền thử lập chứng từ → **Thất bại** ("Chưa liên kết khách hàng (MST: 0312345678)" — memo do `ValidateMappingComplete`, `SVS:1673-1678`). Trên danh sách: Trạng thái mapping "Thất bại", rê chuột thấy memo.
1. Anh Hùng vào tab Tự động xử lý → "Xác nhận" mã khách hàng mới (phần khác mô tả) hoặc thêm bảng ghép mã.
2. Sau khi xác nhận, hệ thống gọi `reset-failed-mapping` → hóa đơn về "Chưa mapping".
3. Hoặc anh vào danh sách, chọn hóa đơn → ▾ "Reset mapping" → về "Chưa mapping" → job nền lập lại, hoặc anh tự bấm "Lập chứng từ bán hàng".

```mermaid
flowchart LR
  subgraph HT["Hệ thống"]
    H1["(1) Job nền quét hóa đơn Chưa mapping"]
    H2{"(2) Đủ mã khách và hàng?"}
    H3["(3) Lập chứng từ: Đã lập chứng từ"]
    H4["(4) Đánh dấu Thất bại và ghi memo"]
    H5["(7) Đặt về Chưa mapping"]
  end
  subgraph KT["Kế toán (anh Hùng)"]
    K1["(5) Xem memo, bổ sung bảng ghép mã"]
    K2["(6) Bấm Reset mapping hoặc Xác nhận mã mới"]
  end
  H1 --> H2
  H2 -->|Đủ| H3
  H2 -->|Thiếu| H4
  H4 --> K1
  K1 --> K2
  K2 --> H5
  H5 --> H1
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Hệ thống | Job quét mỗi 300 giây (mặc định), tối đa 500 hóa đơn/chu kỳ/domain | Lấy hóa đơn Chưa mapping, chưa có chứng từ, từ mốc ngày áp dụng | `BE/Background/IVOutputMappingJob.cs:83-94, 243-244`; `Repo:883-908` |
| 2 | Hệ thống | `ValidateMappingComplete` | Thiếu thì Thất bại | `SVS:1308` (gọi), `SVS:1673-1678` (hàm) |
| 3 | Hệ thống | Tạo chứng từ + ghi sổ (best-effort) | `MappingStatus=Mapped`, memo "Đã lập chứng từ bán hàng {số}" | `SVS:1370-1395`; `Repo:966-996` |
| 4 | Hệ thống | `UpdateMappingResultAsync(Failed, memo, errorType)` | Badge "Thất bại" | `IVOutputMappingJob.cs:281-283` |
| 5 | Kế toán | Bảng ghép mã | Có đủ mã | (phần khác) |
| 6 | Kế toán | Reset mapping / Xác nhận mã mới | Gọi API reset | `useHDDRResetMapping.ts`, `useHDDRResetFailedMapping.ts` |
| 7 | Hệ thống | `ResetMappingAsync` / `ResetFailedMissingMappingAsync` | `NotMapped`, xóa memo | `Repo:1318-1344, 1888-1930` |

### C.3 Kịch bản "Xóa hóa đơn nhập nhầm"

Chị Mai thấy hóa đơn thử nghiệm số 0000001 chưa lập chứng từ. Chọn dòng → ▾ → **Xóa** → xác nhận → toast "Xóa hóa đơn thành công". Nếu hóa đơn đã ghi sổ thì dòng này **không có** nút Xóa (nếu đã có chứng từ liên kết) hoặc BE trả "Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa" (xem E).

---

## D. Công thức và quy tắc tính

### D.1 Tiền trên mỗi hóa đơn
| Số | Hiển thị ở | Công thức | Ghi chú |
|---|---|---|---|
| Tiền hàng (`totalAmount`) | Cột "Tiền hàng"; ô "Thành tiền" chân khung Chi tiết | Hóa đơn đồng bộ: lấy nguyên `TotalBeforeTax` từ InvoiceApi (`InvoiceKafkaConsumerBackground.cs:~425`). Tạo tay: số FE gửi (D.6) | Số nhập từ nguồn ngoài, không tự tính lại trên luồng đồng bộ |
| Tiền thuế (`totalTaxAmount`) | Cột "Tiền thuế" | `TotalTax` từ InvoiceApi | |
| Giá trị hóa đơn (`totalPayment`) | Cột "Giá trị hóa đơn" | `TotalAfterTax` từ InvoiceApi; ý định thiết kế: tiền hàng + tiền thuế (`Doc:123-125, 250-259`) | |
| Hiển thị | | `Math.round()` rồi định dạng số nguyên (`DanhSach.tsx:96-98`) | Làm tròn **chỉ khi hiển thị** |

Ví dụ: tiền hàng 10.000.000 + thuế 8% (800.000) = 10.800.000. Trường hợp biên: một dòng hàng có `amount=1.234,5` và `taxAmount=98,76` hiển thị 1.235 và 99, còn tổng thực lưu vẫn 1.333,26 → hiện 1.333 (cộng 1.235+99=1.334 trên màn hình, **lệch 1** do làm tròn khi hiển thị).

### D.2 Hàng "Tổng cộng" cuối bảng
- Tên số: Tổng Tiền hàng / Tổng Tiền thuế / Tổng Giá trị hóa đơn, hiện ở cuối bảng khi có dòng (`DanhSach.tsx:982-1024`).
- Công thức lời: **cộng trên toàn bộ tập hóa đơn khớp mọi bộ lọc** (tìm, ngày, lọc cột, nhóm điều hướng), **không chỉ trang đang xem**. BE chạy 3 phép tổng song song cùng bộ lọc với danh sách (`Svc:181-198`; `Repo:434-460`). Hiển thị `Math.round(tổng)` (`DanhSach.tsx:1008-1010`).
- Loại trừ: hóa đơn đã xóa mềm (`IsDeleted`) và khác domain (`Repo:528-540`).
- Ví dụ: lọc tháng 11/2026 có 3 hóa đơn tiền hàng 100,4 ; 100,4 ; 100,4 (nếu có số lẻ): mỗi dòng hiện 100, hàng Tổng hiện round(301,2) = 301 (không phải 300).
- Biên: lọc ra 0 hóa đơn → hàng Tổng ẩn (`filteredRows.length > 0`).

### D.3 Phân trang
`Tổng trang = ceil(tổng số / số dòng mỗi trang)`; `Có trang sau = trang × cỡ trang < tổng` (`Svc:211-213`). Ví dụ 123 hóa đơn, 50/trang → 3 trang; trang 3 không có trang sau.

### D.4 "Chọn tất cả"
Trả `id + isPosted + mappingStatus + invoiceNo` của mọi hóa đơn khớp bộ lọc, **tối đa 100.000**; dư 1 để biết có bị cắt (`Svc:151-157`, `SelectionBuilder.cs:13`). Khi bị cắt FE báo cảnh báo (`useSelectionAll`, `selectionOutcome`) — nội dung `[CHƯA XÁC MINH]` vì chưa đọc `buildSelectionTruncatedMessage`. Trong dialog lập chứng từ, tối đa **200** hóa đơn/lô (`Svc:63, 151`).

### D.5 Lập chứng từ hàng loạt (`create-vouchers`)
- Tối đa **1.000 id/lần**; quá ngưỡng BE trả "Mỗi lần chỉ được lập tối đa 1.000 chứng từ." (`SVS:1457-1460`; `Supplement.cs:77`); FE chặn sớm bằng toast "Chỉ được lập chứng từ tối đa 1000 hóa đơn/lần. Vui lòng giảm số lượng đã chọn" (`useHDDRCreateVouchers.ts:41-44`).
- Với mỗi hóa đơn: không tồn tại → *Bỏ qua* ("Hóa đơn đầu ra không tồn tại hoặc đã bị xóa"); đã có chứng từ → *Bỏ qua* ("Hóa đơn đã có chứng từ bán hàng"); không "claim" được → *Bỏ qua* ("Hóa đơn đang được xử lý bởi job/phiên khác"); còn lại lập → *Thành công* hoặc *Thất bại* + memo (`SVS:1478-1560`). Kết quả tổng: `{total, successCount, failedCount, skippedCount, items[]}`.
- Hóa đơn **Thất bại** vẫn được xử lý lại luôn (không cần reset trước) và nhóm **bị thay thế/hủy/bị điều chỉnh đã bị job đánh Mapped (chưa có chứng từ)** cũng lập tay được (`Repo:911-950`).
- Loại chứng từ: nếu **mọi dòng đã ghép là hàng "Dịch vụ"** → chứng từ bán dịch vụ (dải số BDV); còn lại (hỗn hợp hoặc có dòng chưa ghép) → chứng từ bán hàng (`SVS:1294-1295`, hàm `DetermineGoodsTypeAsync`). Hai nút "Lập chứng từ bán hàng"/"bán dịch vụ" ở thanh hàng loạt **gọi cùng một hàm** (H.6).
- Ngày chứng từ & ngày hạch toán lấy **theo ngày hóa đơn**, không theo ngày chạy (`SVS:1281-1287`).
- Số chứng từ được đặt chỗ nguyên tử sau khi qua mọi kiểm tra để không "đốt số" (`SVS:1325-1333`).

### D.6 Tổng khi tạo/sửa tay qua API
`TotalAmount`, `TotalTaxAmount`, `TotalPayment` lấy từ request (`Svc:306-308, 355-357`). `Doc.OnBeforeSave` định nghĩa tổng = tổng các dòng (Amount, TaxAmount) và `TotalPayment = TotalAmount + TotalTaxAmount` nếu có dòng (`Doc:250-259`), nhưng `IVOutputRepository.CreateAsync/UpdateAsync` dùng `InsertOne/ReplaceOne` trực tiếp (`Repo:486-499`), nên việc tự tính lại `[SUY RA]` có thể không chạy. Không có kiểm tra tiền ≥ 0 (validator tắt).

### D.7 Phạm vi theo "mốc ngày áp dụng hạch toán tự động"
Cấu hình `AutoPostingOutputInvoiceFromDate` (lấy từ AdminApi, cắt về đầu ngày) giới hạn các nhóm sẵn sàng / không chi tiết / thiếu mã khi điều hướng từ tab Tự động xử lý; các nhóm đó chỉ xét hóa đơn có ngày hóa đơn ≥ mốc (`Svc:122-124, 143-145, 172-176`). Danh sách thường (không điều hướng) **không** bị giới hạn bởi mốc này.

---

## E. Trường hợp đặc biệt và thông báo lỗi

### E.1 Trạng thái và vòng đời
Hóa đơn mang **bốn bộ trạng thái độc lập** (dễ nhầm):

| Bộ | Giá trị | Ai ghi | Hiển thị ở |
|---|---|---|---|
| **TT hạch toán** `isPosted` | Chưa / Đã hạch toán | Chức năng ghi sổ/bỏ ghi sổ chứng từ bán hàng (`SalesPostingService.cs:267, 841, 977`) | Cột "TT hạch toán" |
| **Trạng thái đồng bộ** `syncStatus` | 0 Đang chờ (`Pending`) · 1 Đã đồng bộ (`Synced`) · 2 Đã hạch toán (`Posted`) · 3 Lỗi (`Failed`) (`InvoiceEnums.cs:80-86`) | Luồng đồng bộ + lập/xóa chứng từ + "Kiểm tra lại trạng thái" | Badge trong dialog xem; **quyết định nút "Lập chứng từ/Xem chứng từ/Xóa" trên dòng** |
| **Trạng thái ghép mã/lập chứng từ** `mappingStatus` | 0 Chưa mapping · 1 Đang xử lý · 2 Đã lập chứng từ · 3 Thất bại (`InvoiceEnums.cs:92-105`) | Job nền, lập tay hàng loạt, reset | Cột "Trạng thái mapping" |
| **Trạng thái thuế** `taxInvoiceStatus` | 0 Bình thường · 1 Gốc · 2 Bị thay thế · 3 Thay thế · 4 Bị điều chỉnh · 5 Điều chỉnh · 6 Hủy (`InvoiceEnums.cs:58-74`) | InvoiceApi | Cột "Trạng thái kiểm tra" |

Loại lỗi khi `Thất bại` (`mappingErrorType`): 1 Không có chi tiết · 2 Thiếu mã/ghép mã · 3 Lỗi tạo chứng từ (kể cả thiếu quy tắc, thiếu tài khoản) · 4 Đã tạo chứng từ nhưng lỗi ghi sổ (`InvoiceEnums.cs:124-137`). Lỗi cũ chưa có loại coi như "Thiếu mã" (`Doc:215-222`).

Nhãn FE `TaxInvoiceStatus.Normal` và `Original` cùng hiện "Hóa đơn gốc" (`HDDR.types.api.ts:196-197`) trong khi BE `Normal` là "thông thường" — chỉ khác nhãn.

```mermaid
flowchart LR
  subgraph SYNC["Đồng bộ (InvoiceApi)"]
    S1["(1) Đẩy hóa đơn: Đã đồng bộ, Chưa mapping"]
    S2["(2) Đẩy lại sự kiện: giữ Đã hạch toán và trạng thái mapping"]
  end
  subgraph JOB["Hệ thống và job nền"]
    J1["(3) Đang xử lý (claim)"]
    J2["(4) Đã lập chứng từ"]
    J3["(5) Thất bại và memo"]
    J4["(6) Thay thế, hủy, điều chỉnh: Đã lập chứng từ nhưng không có chứng từ"]
  end
  subgraph KT["Kế toán"]
    K1["(7) Reset mapping hoặc Xác nhận mã mới"]
    K2["(8) Xóa chứng từ: về Đã đồng bộ"]
    K3["(9) Ghi sổ chứng từ: Đã hạch toán"]
  end
  S1 --> J1
  J1 --> J2
  J1 --> J3
  J1 --> J4
  J3 --> K1
  K1 --> S1
  J2 --> K3
  J2 --> K2
  K2 -.->|chưa xử lý được tự động| K1
  S2 --> J2
```

| STT | Chuyển trạng thái | Điều kiện | Nguồn |
|---|---|---|---|
| 1 | tạo → `Synced` + `NotMapped` | Nhận message hợp lệ | `InvoiceKafkaConsumerBackground.cs:222-233`; `Doc:179, 208` |
| 2 | Upsert giữ `Posted`, `VoucherId/No`, `MappingStatus/Memo/ErrorType/AutoTried`, mã CQT | Hóa đơn đã có | `Repo:585-632` |
| 3 | `NotMapped`→`Processing` | Claim nguyên tử (job hoặc tay) | `Repo:911-960` |
| 4 | →`Mapped` + `Posted` | Lập xong | `IVOutputMappingJob.cs:281-283`; `SVS:203-208` |
| 5 | →`Failed` | Thiếu mã/thiếu tài khoản/lỗi tạo/lỗi ghi sổ | `SVS:1308-1311, 1338-1356` |
| 6 | Thay thế/hủy/bị điều chỉnh → `Mapped` + memo, không lập chứng từ | Job (không áp dụng khi lập tay) | `SVS:1256-1272, 1591-1665` |
| 7 | →`NotMapped` | Reset | `Repo:1318-1344` |
| 8 | Xóa chứng từ → `SyncStatus=Synced`, bỏ `VoucherId/No` (nếu không còn chứng từ khác) | `SVS:853-870`; `Repo:737-764` |
| 9 | Ghi sổ → `IsPosted=true` (đồng thời `Failed/PostFailed`→`Mapped`) | `Repo:778-803` |

**Hóa đơn bị thay thế / hủy** (`BeingReplaced`, `Cancelled`) khi job xử lý: chưa có chứng từ → `Mapped`, memo "Hóa đơn bị thay thế/hủy, không lập chứng từ"; có chứng từ **chưa ghi sổ** → job **tự xóa chứng từ**, memo "Hóa đơn bị thay thế/hủy, đã xóa chứng từ {số} (chưa ghi sổ)"; có chứng từ **đã ghi sổ** → giữ nguyên, memo "...đã có chứng từ {số} ghi sổ, giữ nguyên (cần xử lý thủ công)". **Bị điều chỉnh** (`BeingAdjusted`) → giữ chứng từ gốc, memo "Hóa đơn bị điều chỉnh, giữ nguyên chứng từ gốc" (`SVS:1591-1665`). Hóa đơn *thay thế* (3) và *điều chỉnh* (5) được lập chứng từ bình thường.

### E.2 Bảng thông báo lỗi/thông tin (nguyên văn)
| Tình huống | Thông báo | Nguồn |
|---|---|---|
| Không thấy hóa đơn (xem/xóa/sửa/kiểm tra) | "Không tìm thấy hóa đơn đầu ra" | `Others.cs:1050` |
| Xóa/sửa hóa đơn đã ghi sổ | "Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa" | `Others.cs:1054` |
| Trùng số hóa đơn (tạo/sửa) | "Số hóa đơn đầu ra đã tồn tại trong Domain" | `Others.cs:1052` |
| Tổng hợp tab Tự động xử lý lỗi | "Không tổng hợp được số lượng hóa đơn đầu ra theo nhóm" | `Supplement.cs:92` |
| Danh sách VTHH/KH chưa có mã lỗi | "Không lấy được danh sách VTHH chưa có mã đang chờ xác nhận" / "Không lấy được danh sách khách hàng chưa có mã đang chờ xác nhận" | `Supplement.cs:85, 90` |
| Reset mapping: không chọn | "Chưa chọn mục nào để đặt lại." | `Supplement.cs:82` |
| Reset mapping: quá 100.000 | "Mỗi lần chỉ được đặt lại tối đa 100.000 mục." | `Supplement.cs:83` |
| Reset có chọn lọc lỗi | "Không đặt lại được các hóa đơn thiếu mã sau khi bổ sung liên kết." | `Supplement.cs:87` |
| Lập hàng loạt quá 1.000 | "Mỗi lần chỉ được lập tối đa 1.000 chứng từ." | `Supplement.cs:77` |
| (Mã tồn tại, có thông báo) hóa đơn có chứng từ còn hiệu lực khi reset | "Hóa đơn đang có chứng từ bán hàng còn hiệu lực, không thể reset mapping (tránh tạo trùng)." | `Supplement.cs:236` — mã `IVOutputMappingHasActiveVoucher` hiện **không được dùng** trong luồng reset (`Svc:224-251` chỉ đếm bỏ qua) `[ĐÃ XÁC MINH]` |
| Chứng từ tạo từ hóa đơn: không tìm thấy hóa đơn | "Không tìm thấy hóa đơn đầu ra." | `Supplement.cs`/`SalesMessageCodes.cs:67` (`ACCOUNTING_SAL_IVOUTPUT_NOT_FOUND`) |
| Không có số hóa đơn khi tạo tay | "Số hóa đơn không được để trống" (≤50 ký tự: "Số hóa đơn tối đa 50 ký tự") | `IVOutputRequestValidator.cs:11-13` |
| Không có ngày hóa đơn | "Ngày hóa đơn không được để trống" | `:15-16` |
| Không có dòng chi tiết | "Phải có ít nhất một dòng chi tiết" | `:27-28` |
| Mất kết nối | toast "Không thể kết nối đến máy chủ" | các hook `useHDDR*` |
| Không tải được chi tiết | toast "Không thể tải chi tiết hóa đơn" | `useHDDR.dlg.form.ts:34` |
| Lô > 200 khi lập từ nhóm sẵn sàng | "Chương trình chỉ hỗ trợ thực hiện hàng loạt 200 chứng từ cho 1 lần thực hiện." | `FEQL/components/GioiHanLoChungTuDialog.tsx:33` |
| Lô rỗng | toast "Không có hóa đơn nào cần lập chứng từ" | `FEQL/hooks/useLapChungTuHoaDon.ts:66` |
| Không tải được lô | toast "Không tải được danh sách hóa đơn" | `FE/hooks/useHDDRLapChungTu.tsx:47` |
| Lưu tất cả chứng từ xong | toast "Đã lưu tất cả chứng từ" | `useLapChungTuHoaDon.ts:136` |

### E.3 Hủy/xóa/hoàn tác
- Xóa là **xóa mềm** (`IsDeleted=true`), nhưng hộp xác nhận ghi "không thể hoàn tác" — người dùng không có chức năng khôi phục `[ĐÃ XÁC MINH]`.
- **Hóa đơn bị xóa có thể "sống lại"**: luồng đồng bộ ghi đè theo `InvoiceId` mà không loại trừ bản đã xóa mềm (`Repo:585-632`, bước `Find` không lọc `IsDeleted`; bản mới có `IsDeleted` mặc định false) → nếu InvoiceApi đẩy lại cùng hóa đơn, hóa đơn xuất hiện lại `[SUY RA]`.
- Xóa chứng từ bán hàng liên kết → hóa đơn tự về "Đã đồng bộ" nếu không còn chứng từ nào khác trỏ tới; nếu bước này lỗi, **việc xóa chứng từ bị hoàn tác** và báo lỗi (`SVS:853-875`).
- Đổi hóa đơn nguồn trên chứng từ (sửa chứng từ): hóa đơn cũ về `Synced` nếu không còn chứng từ trỏ tới, hóa đơn mới thành `Posted` (`SVS:1021-1060`, `SyncIVOutputStatusOnUpdateAsync`).
- Hủy ghi sổ chứng từ → `IsPosted=false` (`SalesPostingService.cs:977`) nhưng `SyncStatus` vẫn `Posted` (chứng từ còn tồn tại).

### E.4 Dữ liệu cũ
- Hóa đơn cũ thiếu trường `MappingStatus` được coi là "Chưa mapping" (`Repo:888-893, 920-923`).
- Hóa đơn đã có `VoucherId` nhưng `MappingStatus` cũ/null: job **backfill** thành "Đã lập chứng từ" mỗi chu kỳ (`IVOutputMappingJob.cs:227-235`; `Repo:1164-1200`).
- Lỗi cũ chưa phân loại: coi là "Thiếu mã" (`Doc:215-217`).

### E.5 Hai người cùng thao tác / chạy song song
- Lập chứng từ (job hoặc nút) dùng "claim" nguyên tử `NotMapped/Failed → Processing` để **không lập trùng**; ai claim sau sẽ bị *Bỏ qua* với memo "Hóa đơn đang được xử lý bởi job/phiên khác" (`Repo:911-960`; `SVS:1511-1522`). Thông báo này cũng xuất hiện khi hóa đơn ở trạng thái `Mapped` mà chứng từ đã mất (xem H.7) — dễ gây hiểu nhầm.
- Hóa đơn đang `Processing` mà job chết giữa chừng `[CHƯA XÁC MINH]` có cơ chế tự mở khóa không (đã tìm: `Repo:911-1000`, `IVOutputMappingJob.cs`; không thấy).
- Job nền **chỉ chạy cho domain** bật cờ `AllowAutoPostingOutputInvoice` **và** có `AutoPostingOutputInvoiceFromDate`; thiếu một trong hai → bỏ qua (`IVOutputMappingJob.cs:209-225`). Chế độ **Xác nhận/Tự động** quyết định có tự tạo mã và tự ghi sổ hay không (`BE/Services/Invoice/IVOutputAccountingModeResolver.cs:21-34`) — do phần "Tự động xử lý" mô tả.

### E.6 Phân quyền
Mã quyền từng nút khai trong `PAGE_FEATURES` (`HoaDonDauRaPage.tsx:23-41`), trong đó "Lập hóa đơn (`row-create-invoice`)" có quyền nhưng chức năng chưa làm. Trên BE `IVOutputController` kế thừa `BaseController`; kiểm quyền chi tiết theo endpoint `[CHƯA XÁC MINH]` (đã tìm `Ctl` — không có attribute phân quyền riêng).

---

## F. Liên kết với màn/module khác

### F.1 Bảng "tạo/đổi gì → ai dùng lại"
| Từ màn này | Tạo/đổi | Ai dùng lại |
|---|---|---|
| Danh sách hóa đơn đầu ra | Lập chứng từ → chứng từ bán hàng/bán dịch vụ có `IVOutputId`, tham chiếu sẵn "Hóa đơn đầu ra" (`useCTBH.dlg.form.ts:~585-592`) | Chứng từ bán hàng, sổ cái, báo cáo công nợ/doanh thu |
| Lập chứng từ | Hóa đơn: `SyncStatus=Posted`, `VoucherId/No/RefType` (`SVS:203-208`) | Cột "Chứng từ hạch toán", nút "Xem chứng từ", đối soát |
| Ghi sổ chứng từ | `IsPosted=true/false` (`SalesPostingService.cs:267, 841, 977`) | Cột "TT hạch toán", chặn xóa hóa đơn |
| Xóa chứng từ | Hóa đơn về `Synced` (`SVS:859-866`) | Danh sách (nút Lập chứng từ trở lại) |
| Lập chứng từ (đồng bộ bảng ghép mã) | Ghi/đồng bộ mapping KH/VTHH từ chứng từ (`SVS:~190-200`, `IVOutputObjectMapping`...) | Bảng ghép mã; lần lập sau tự điền |
| Nhập mã mới (tab Tự động xử lý) | Gọi `reset-failed-mapping` | Danh sách: hóa đơn Thất bại → Chưa mapping |
| Quy tắc hạch toán gần nhất theo **mẫu số** hóa đơn | Tài khoản/kho/thuế điền trên chứng từ (`SVS:1117-1135`) | Chứng từ sinh ra |
| Điều hướng "Xác nhận" từ tab Tự động xử lý | Bộ lọc ẩn cho danh sách: `readyToCreate` 1/2/3/4/5/6, `hasNoDetail`, `taxInvoiceStatuses`, `mappingStatus` (`useHDDR.page.list.ts:18-26`; `Svc:78-120`) | Chip "bộ lọc điều hướng" |
| `ChonChungTuThamChieuDrawer` | Đăng ký loại "Hóa đơn đầu ra" (giá trị 9401) để chứng từ khác tham chiếu (`accounting-fe/components/ChonChungTuThamChieu/voucherTypeRegistry.ts:192, 414-416`) | Các chứng từ cho phép tham chiếu |

Chiều ngược lại — danh sách đọc từ: InvoiceApi (Kafka `InvoiceKafkaConsumerBackground`; recheck `InvoiceRecheckService.cs:262-274`; đối soát `InvoiceReconcileService.cs`), cấu hình AdminApi (cờ/mốc ngày/chế độ tự động), Quy tắc hạch toán, Bảng ghép mã, danh mục khách hàng/VTHH/tài khoản/kho.

### F.2 Hóa đơn đầu ra và chứng từ bán hàng
Quan hệ **1 hóa đơn → tối đa 1 chứng từ bán hàng đang hoạt động** (kiểm bởi "claim", kiểm `VoucherId`, `CountActiveByIVOutputIdAsync`). Chứng từ lưu `IVOutputId` (`BE/Infrastructure/MongoDb/Documents/Sales/SalesVoucherDocument.cs:255`); hóa đơn lưu ngược `VoucherId/VoucherNo`.

### F.3 Hóa đơn đầu ra (IVOutput) khác Hóa đơn bán hàng (SAInvoice) thế nào

Cả hai đều bị gọi là "hóa đơn" nhưng là **hai thứ khác nhau**, ở hai menu khác nhau:

| Tiêu chí | **Hóa đơn đầu ra** (IVOutput) — menu Hóa đơn → Hóa đơn đầu ra | **Hóa đơn bán hàng** (SAInvoice) — menu Bán hàng → Hóa đơn |
|---|---|---|
| Bản chất | Bản sao hóa đơn điện tử **đã phát hành** (nguồn ngoài, từ InvoiceApi) | Chứng từ kế toán "xuất hóa đơn" **do kế toán nhập/lập trong phần mềm** (gốc từ thẻ SAInvoice của MISA) (`BE/Infrastructure/MongoDb/Documents/Sales/SAInvoiceDocument.cs:6-10`) |
| Kho dữ liệu | `accounting_iv_output` (`Doc:14`) | `accounting_sa_invoice` (`SAInvoiceDocument.cs:10`) |
| API | `/api/accounting/v1/invoices/output` (`Ctl:18`) | `/api/accounting/v1/sales/invoices` (`BE/Controllers/Business/Sales/SAInvoiceController.cs:17`) |
| Số hóa đơn | `InvoiceNo`, mẫu số/ký hiệu từ nguồn | `RefNo` + `InvNo`, `InvTemplateNo`, `InvSeries`, `InvDate` (`SAInvoiceDocument.cs:19-30, 118-130`) |
| Có sửa được trên FE | Không (chỉ xem; BE có API sửa nhưng không có UI) | Có (Thêm/Sửa/Xóa, `ban-hang/hoa-don/pages/HoaDonPage.tsx:35-43`) |
| Ghi sổ | Cờ `IsPosted` **bị điều khiển bởi chứng từ bán hàng liên kết** | Có cờ `IsPosted` riêng (`IPostingDocument`); cột "TT lập chứng từ" của nó là *đã liên kết CTBH gốc hoặc tick tay "Đã lập chứng từ"*, **không phải ghi sổ** (`HoaDonPage.tsx:56-57`) |
| Phát hành hóa đơn điện tử | Là kết quả của việc phát hành (`InvoiceApiStatus`, `TaxInvoiceStatus`, `CqtIssuedCode`) | Cờ `IsEInvoicePublished`, `PostedEInvoice`, `EInvoiceLookupCode/Url` — **người dùng đánh dấu**; tìm trong `SAInvoiceService.cs`, `SAInvoiceController.cs` **không thấy** gọi InvoiceApi/Kafka (`[ĐÃ XÁC MINH]`, đã grep "InvoiceApi\|Kafka\|IVOutput") |
| Liên kết với nhau | **Không có liên kết trực tiếp** giữa hai bảng `[ĐÃ XÁC MINH]` (SAInvoice không chứa `IVOutputId`) | |

**Cầu nối** là **chứng từ bán hàng (SalesVoucher)**:
- Hóa đơn đầu ra → (lập) → Chứng từ bán hàng (`IVOutputId`).
- Chứng từ bán hàng ↔ Hóa đơn bán hàng (SAInvoice): liên kết 1–1 qua `OriginalVoucherId` — **Luồng A**: CTBH tích "Lập kèm hóa đơn" → tự sinh/đồng bộ 1 SAInvoice (`IsFromAttachedVoucher=true`); **Luồng B**: lập SAInvoice từ CTBH chưa tích (`BE/Services/Abstractions/Sales/ISalesVoucherInvoiceLinker.cs:12-18`).
- Khi lập CTBH **từ hóa đơn đầu ra**, cả FE (form thủ công: `attachInvoice: true`, `invoiceStatus: Invoiced`, `useCTBH.dlg.form.ts:~574-575`) lẫn BE (đường tự động/hàng loạt: `BuildCreateRequestFromDefault` đặt `AttachInvoice = true`, `InvoiceStatus = 2 // Đã lập hóa đơn`, `SVS:1719-1770`) đều bật "Lập kèm hóa đơn" `[ĐÃ XÁC MINH]` → theo Luồng A, **mỗi chứng từ lập từ hóa đơn đầu ra thường kéo theo 1 SAInvoice** `[SUY RA]` (kết quả cuối cùng chưa chạy thử). Nghĩa là một hóa đơn thật có thể xuất hiện ở **ba nơi**: Hóa đơn đầu ra, Chứng từ bán hàng, Hóa đơn bán hàng.
- Hệ quả khi xóa: SAInvoice đã ghi sổ hoặc đã phát hành thì CTBH không được bỏ tích/xóa (`SalesVoucherInvoiceLocked`, `ISalesVoucherInvoiceLinker.cs:14`) — nghĩa là xóa chứng từ để "trả" hóa đơn đầu ra về `Synced` có thể bị chặn bởi SAInvoice.

Hiểu đơn giản: *Hóa đơn đầu ra* = "tờ hóa đơn thật đã gửi khách"; *Hóa đơn bán hàng (SAInvoice)* = "bản ghi hóa đơn trong sổ bán hàng của kế toán"; hai thứ gặp nhau ở chứng từ bán hàng.

---

## G. Thuật ngữ

| Thuật ngữ | Giải thích |
|---|---|
| Hóa đơn đầu ra | Hóa đơn bán ra, đã phát hành cho khách |
| InvoiceApi | Hệ thống phát hành hóa đơn điện tử, nguồn đẩy dữ liệu sang kế toán |
| Kafka | Kênh nhắn tin giữa hệ thống; hóa đơn đến qua đây |
| Recheck | Cơ chế kéo lại hóa đơn từ InvoiceApi để bù thiếu |
| Đồng bộ (Sync) | Việc đưa hóa đơn về SASUCO; `SyncStatus` |
| Mapping / Ghép mã | Gắn tên khách/hàng trên hóa đơn với mã trong danh mục |
| Claim | Giành quyền xử lý một hóa đơn (chuyển Processing) để tránh lập trùng |
| CTBH / CTBDV | Chứng từ bán hàng / bán dịch vụ |
| Ghi sổ (Post) | Đưa chứng từ vào sổ cái; `IsPosted` |
| CQT | Cơ quan thuế; "Mã CQT cấp" là mã hóa đơn do cơ quan thuế cấp |
| TT | Trạng thái |
| Mốc ngày áp dụng | Ngày bắt đầu hệ thống tự hạch toán hóa đơn đầu ra (cấu hình AdminApi) |
| Chế độ Xác nhận / Tự động | Xác nhận: thiếu mã thì chờ người; Tự động: hệ thống tự ghép/tạo mã và ghi sổ (`InvoiceEnums.cs:~110-120`) |
| SAInvoice | Hóa đơn bán hàng (Bán hàng → Hóa đơn) |
| Xóa mềm | Đánh dấu đã xóa, không xóa khỏi DB |

---

## H. Điểm lệch, chưa làm, câu hỏi mở

1. **Nhập file XML/PDF không khớp BE** (nghiêm trọng): FE gửi multipart `Files` (`HDDRApiService.ts:141-148`), BE chỉ nhận JSON danh sách hóa đơn (`Ctl:174-185`); chú thích FE tự nhận là "endpoint tạm". Brief gọi là "nhập Excel" nhưng **không có nhập Excel**. Không có giao diện thêm/sửa dù BE có API.
2. **Hai khái niệm "đã hạch toán" trộn nhau**: cột "TT hạch toán" theo `isPosted` (đã ghi sổ), còn nút trên dòng và phím tắt xóa/ghi sổ theo `syncStatus` (đã có chứng từ). Ví dụ: hóa đơn đã lập chứng từ nhưng *chưa ghi sổ* hiện badge "Chưa hạch toán" nhưng nút là "Xem chứng từ" (không có Xóa). Ngược lại BE chặn xóa theo `IsPosted`. Câu hỏi mở: có chủ ý không?
3. **Cột "TT hóa đơn" luôn trống**: có trong cấu hình cột và bộ lọc nhưng `CELL_VALUE` không có `invoiceStatus` (`DanhSach.tsx:87-103`); luồng đồng bộ cũng không ghi `InvoiceStatus` (chỉ `TaxInvoiceStatus`, `InvoiceKafkaConsumerBackground.cs:~409`). Xuất Excel cũng ra cột trống. Bộ lọc cột "TT hóa đơn" lọc trường luôn = 0.
4. **Bản in/XML thiếu dữ liệu**: nhiều trường (SĐT, STK, người mua, hình thức thanh toán, bảng kê, "Tính chất", phí) BE chưa trả (`HDDR.types.api.ts:333-352`; `Svc:1092-1159` không map); `Discount` các dòng không được đồng bộ; `TotalFeeAmount=0` cứng (`Svc:1119`); tiêu đề bản in cố định "GTGT"; không có nút In/PDF.
5. **Đồng bộ ghi đè một số cờ**: `UpsertByInvoiceIdAsync` chỉ giữ lại `SyncStatus=Posted`, `VoucherId/No`, trạng thái mapping và mã CQT; **không giữ** `IsPosted`, `IsChecked`, `CheckResult/Status`, `LastCheckTime`, `VoucherRefType` `[SUY RA]` → InvoiceApi đẩy lại có thể làm "TT hạch toán" quay về "Chưa hạch toán" dù chứng từ đã ghi sổ. Cần xác nhận bằng thử nghiệm. Ngoài ra hóa đơn đã xóa mềm có thể "sống lại" (E.3).
6. **Hai nút hàng loạt trùng chức năng**: "Lập chứng từ bán hàng" và "Lập chứng từ bán dịch vụ" cùng gọi `handleBulkCreateVouchers` (`DanhSach.tsx:728, 741`); BE tự phân loại theo dòng hàng. Nhãn có thể gây hiểu lầm rằng chọn được loại.
7. **Kẹt trạng thái sau khi xóa chứng từ**: xóa chứng từ chỉ đặt `SyncStatus=Synced`; `MappingStatus` vẫn "Đã lập chứng từ" (trừ lỗi PostFailed) (`SVS:859-866`; `Repo:737-764`). Job nền không nhặt lại; nút hàng loạt báo "đang được xử lý bởi job/phiên khác" (claim không được). Người dùng phải "Reset mapping" trước `[SUY RA]`. Lập từng cái bằng nút trên dòng (mở form theo `hoaDonId`) thì vẫn làm được.
8. **Thông báo "Nền tự động sẽ lập chứng từ lại" có thể sai**: chỉ đúng khi domain bật cờ và có mốc ngày (E.5). Batch của job bị kẹp ở 500 (`IVOutputMappingJob.cs:94`) dù chú thích nói 1000 (`:19`).
9. `NotFoundCount` luôn 0 (`Svc:247`) nên nhánh "Không tìm thấy {n} hóa đơn" ở FE (`useHDDRResetMapping.ts:72-73`) không bao giờ xảy ra; hóa đơn không tồn tại bị tính là "bỏ qua" và FE báo "Hóa đơn đã có chứng từ bán hàng, không thể reset" — sai nguyên nhân. Mã thông báo `IVOutputMappingHasActiveVoucher` không được dùng.
10. **Dây API FE không có BE**: `POST /{id}/create-document` và `GET /export` (`HDDRApiService.ts:153, 213`) — không có trong `Ctl`. Hiện không thấy nơi gọi (xuất Excel dùng phía FE `useExcelExport` + `fetchAllPages`), `[ĐÃ XÁC MINH]` bằng grep `handleCreateSalesDocument|exportExcel|createSalesDocument`. Tham số lọc FE `postingStatus` không có ở BE (BE dùng `IsPosted`) nhưng FE không có điều khiển gán nó (chỉ lọc cột `IsPosted` hoạt động).
11. **Nút "Xóa tất cả" bộ lọc** (chip) đặt lại ngày về "Tháng này" thay vì bỏ lọc (`DanhSach.tsx:814-818`), trong khi trạng thái ban đầu là không lọc ngày. Câu hỏi: chủ ý?
12. **Tìm kiếm**: từ khóa được đưa thẳng vào biểu thức chính quy không thoát ký tự đặc biệt (`Repo:572-577`) `[SUY RA]` ký tự như `(`, `[`, `*` có thể gây lỗi hoặc khớp lạ.
13. **Quyền**: phím tắt luôn bật (`DanhSach.tsx:668-671`); cơ chế chặn quyền theo `PAGE_FEATURES` chưa xác minh.
14. **Tạo tay chỉ chặn trùng theo số hóa đơn** (không xét mẫu số/ký hiệu), trong khi đối soát dùng cả bộ ba số/mẫu/ký hiệu (`Repo:1275-1287`) — hai chuẩn trùng khác nhau.
15. **Mock không dùng**: `FE/mock/HDDR.mock.data.ts` (dữ liệu giả 16 dòng) không được import ở đâu `[ĐÃ XÁC MINH]` (grep trong thư mục). Chú thích đầu `HDDR.types.api.ts` và mock vẫn nói "chưa có backend" — lỗi thời.
16. **"Lập hóa đơn"** (tạo SAInvoice từ hóa đơn đầu ra) **chưa làm**: mục menu bị vô hiệu hóa, có quyền `row-create-invoice` (`DanhSach.tsx:204-207, 1225-1226`).
17. Câu hỏi mở: chức năng "Kiểm tra" có định cập nhật `Kết quả kiểm tra/Thời gian kiểm tra gần nhất` (đối chiếu cơ quan thuế) không? Hiện các cột này chỉ được hiển thị, không thấy chỗ nào ghi trong phần đã đọc (đã tìm trong `Svc`, `Repo`, `Ctl`, consumer Kafka).

---

## Danh sách đã đọc

**FE** (`accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/`): `pages/HoaDonDauRaPage.tsx`; `components/comHDDR.page.DanhSach.tsx` (đủ), `comHDDR.page.ChiTiet.tsx`, `comHDDR.page.PrintView.tsx`; `dialogs/HDDRImportDialog.tsx`, `HDDRCheckStatusDialog.tsx`, `HDDRViewDialog.tsx`; `hooks/useHDDR.page.list.ts`, `useHDDR.dlg.form.ts`, `useHDDRCheckStatus.ts`, `useHDDRCreateVouchers.ts`, `useHDDRLapChungTu.tsx`, `useHDDRResetMapping.ts`, `useHDDRResetFailedMapping.ts`, `useHDDRSelectAll.ts`, `useHDDRPostingRuleGuard.tsx`, `HDDRDetailCache.ts`, `useHDDR.dlg.pendingMappings.ts`; `services/HDDRApiService.ts`; `types/HDDR.types.api.ts` (dòng 1–420); `utils/HDDR.invoice.utils.ts`; `mock/HDDR.mock.data.ts` (đầu file); `index.ts`.
**FE dùng chung**: `quan-ly-hoa-don/hooks/useLapChungTuHoaDon.ts`, `components/GioiHanLoChungTuDialog.tsx`, `CreateVouchersResultDialog.tsx` (bề mặt), `shared/drillDownFilterChip.ts`; `accounting-fe/shared/constants/table-settings/quan-ly-hoa-don.const.ts`; `layout/NavMenuKetoan.tsx`, `routes/routeConfig.tsx` (đoạn liên quan); `features/nghiep-vu/ban-hang/chung-tu-ban-hang/hooks/useCTBH.dlg.form.ts` (đoạn ~560-600); `features/nghiep-vu/ban-hang/hoa-don/pages/HoaDonPage.tsx` (đầu file).
**BE** (`accounting-be/KetoanApi/`): `Controllers/Business/Invoice/IVOutputController.cs` (đủ); `Services/Invoice/IVOutputService.cs` (dòng 1–914, 1000–1161; đoạn 915–1000 là kết quả tự động ghi nhận — thuộc phần khác); `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs` (các đoạn bộ lọc, upsert, MarkPosted, Reset*, Claim, Summary đếm, danh sách id sẵn sàng); `Infrastructure/MongoDb/Documents/Invoice/IVOutputDocument.cs` (đủ); `Validators/Invoice/IVOutputRequestValidator.cs` (đủ); `DTOs/Request/Invoice/IVOutputRequests.cs`; `Share/Enums/InvoiceEnums.cs`; `Share/Constants/InvoiceMessageCodes.cs` + file thông báo `Share/Resources/MessageResources/*`; `Background/IVOutputMappingJob.cs` (đủ); `Background/InvoiceKafkaConsumerBackground.cs` (150–470); `Services/Sales/SalesVoucherService.cs` (các đoạn 195-215, 395-405, 850-870, 1080-1135, 1225-1680); `Services/Posting/SalesPostingService.cs` (các dòng 260-270, 835-845, 970-980); `Services/Invoice/IVOutputAccountingModeResolver.cs`; `Services/Abstractions/Sales/ISalesVoucherInvoiceLinker.cs`; `Infrastructure/MongoDb/Documents/Sales/SAInvoiceDocument.cs`, `Controllers/Business/Sales/SAInvoiceController.cs` (route).

**Chưa đọc / chưa đầy đủ:** `IVOutputResponses.cs` (chỉ đọc `MapToResponse`), phần còn lại `IVOutputService.cs` 915–1000 (kết quả tự động), các hàm tổng hợp summary trong `Repo` (thuộc tab Tự động xử lý), `InvoiceRecheckService`, `InvoiceReconcileService` (chỉ lướt), `SalesVoucherService` ngoài các đoạn trên (`BuildCreateRequestFromDefault` chỉ đọc các dòng AttachInvoice/InvoiceStatus), `SAInvoiceService` (chỉ grep), `useListShortcuts` (phím cụ thể), cơ chế phân quyền, file test (`KetoanApi.IntegrationTests`, `accounting-fe/e2e`) — tìm nhưng không thấy test nào cho Hóa đơn đầu ra; chưa chạy phần mềm nên mọi mục `[SUY RA]` cần kiểm chứng thực tế.
