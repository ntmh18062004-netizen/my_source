# Liên kết giữa các màn hình

> File này trả lời: màn nào tạo hoặc đổi gì, màn/báo cáo nào dùng lại.

---

## Phần: Danh sách Hóa đơn đầu ra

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

---

## Phần: Bảng ghép mã

| Tạo/đổi gì (ở đây) | Ai dùng lại | Nguồn |
|---|---|---|
| Dòng ghép VTHH/khách hàng (do hệ thống hoặc do người dùng khi lập/sửa chứng từ) | Lập chứng từ bán hàng từ hóa đơn đầu ra (mở "mặc định từ hóa đơn", tạo hàng loạt, job nền) tra bảng này để điền khách hàng, vật tư | `SalesVoucherService.cs:1119-1122,2766,2846` |
| Chứng từ bán hàng khi tạo/sửa có ghi lại cặp (mã, tên trên hóa đơn → mã danh mục) | Bảng ghép mã: thêm dòng mới, người tạo là người lập chứng từ (không phải `system`); nếu cặp đã có thì cập nhật mã danh mục | `SalesVoucherService.cs:184,194,378,388,2483-2603` |
| Xóa dòng ghép | Hóa đơn đầu ra (màn "Hóa đơn đầu ra", tab tự động xử lý): hóa đơn chưa lập chứng từ quay về "chưa ghi nhận"; nhật ký "Tự động ghi nhận" ẩn bớt dòng | `IVOutputMappingCleanupService.cs:134-142` |
| Vật tư/khách hàng "Tự động tạo" | Danh mục Vật tư hàng hóa / Khách hàng (xuất hiện như mã bình thường, `CreatedBy = system`); xóa ở đây có thể xóa khỏi danh mục | `IVOutputAutoMappingService.cs:145-158,261-271`; `...CleanupService.cs:171-206` |
| Quy tắc hạch toán (màn "Quy tắc hạch toán" đầu ra) | Quyết định dùng chung một mã (bỏ qua bảng ghép), và điền tài khoản/kho/nhóm ngành cho vật tư tự tạo | `IVOutputAutoMappingService.cs:67-73,323-360` |
| Cấu hình kế toán AdminApi (cờ hạch toán tự động, ngày mốc, chế độ) | Quyết định job có chạy và chế độ nào | `IVOutputMappingJob.cs:182-226`; `IVOutputAccountingModeResolver.cs` |
| Hộp thoại "Xác nhận mã mới" (màn Hóa đơn đầu ra) | Dùng lại `BangGhepMaApiService.bulkDelete` để xóa dòng ghép (chia lô) | `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/dialogs/XacNhanMaMoiVTHHDialog.tsx:19,200` |
| Chứng từ bán hàng (nhập hàng loạt VTHH/khách) gọi trực tiếp API `item-mappings`, `object-mappings` | Bảng ghép mã | `accounting-fe/features/nghiep-vu/ban-hang/chung-tu-ban-hang/utils/bulkVTHH.adapter.ts:12`, `hooks/useBulkKH.ts:313` |
| Danh sách chọn mã mới trong hộp thoại sửa | Danh mục Vật tư hàng hóa / Khách hàng (đọc có cache) | `FE dialogs/SuaKetQuaGhepMaDialog.tsx:239`, `SuaKetQuaGhepMaKhachHangDialog.tsx:52` |

---

---

## Phần: Quy tắc hạch toán và Tự động xử lý

| Tạo/đổi gì | Ai dùng lại |
|---|---|
| Quy tắc hạch toán (tài khoản, mã chung, kho, thanh toán) | Form "Lập chứng từ bán hàng" từ hóa đơn (`GetDefaultAsync`); job `IVOutputMappingJob`; `create-vouchers` (lập hàng loạt); `useHDDRPostingRuleGuard` |
| Cờ "Không hỏi lại" | Chốt chặn mềm ở danh sách hóa đơn và tab Tự động xử lý |
| Cấu hình kế toán (bật tự động, mốc ngày, chế độ) | Màn Thiết lập → Cấu hình kế toán (hai chiều); job nền; dashboard đếm "không xử lý" |
| Bảng ghép mã (`IVOutputItemMapping`, `IVOutputObjectMapping`) | Ghép khách/vật tư khi lập chứng từ; tab Xác nhận đếm "chưa có mã"; xóa bản ghi ở dashboard trả hóa đơn về chưa xử lý |
| Vật tư hàng hóa/khách hàng tự tạo (chế độ Tự động) | Danh mục Hàng hóa, Khách hàng (người tạo "system") |
| Chứng từ bán hàng/bán dịch vụ (`SalesVoucher`, mang `IVOutputId`, tham chiếu `RefType.OutputInvoice`) | Sổ cái (GL), sổ bán hàng, sổ công nợ, sổ kho, sổ thuế; báo cáo; tờ khai (nhóm ngành nghề) |
| Ghi sổ chứng từ | Đồng bộ ngược `IsPosted` cho hóa đơn (`SalesPostingService.cs:263-273`) và bỏ ghi đặt lại `false` (dòng 973-981) |
| Xóa chứng từ chưa ghi sổ | Đặt hóa đơn về trạng thái Synced để lập lại (`SalesVoucherService.cs:859-871`) |
| `SalesVoucherInvoiceLinker` | Phía chứng từ bán hàng ↔ hóa đơn bán hàng (SAInvoice): tự tạo/cập nhật hóa đơn kèm, khóa xóa chứng từ khi hóa đơn đã ghi sổ hoặc đã phát hành điện tử. Đây là liên kết với **hóa đơn bán hàng nội bộ**, không phải trực tiếp với HĐĐR; chứng từ lập từ HĐĐR giữ trạng thái "Đã lập hóa đơn" theo hóa đơn điện tử (`SalesVoucherInvoiceLinker.cs:96-98`) |
| Nhật ký kết quả (`accounting_iv_output_auto_result_log`) | Chỉ dashboard Kiểm soát kết quả |

---

---

## Phần: Đối soát và Đồng bộ hóa đơn

| Tạo/đổi gì | Ai dùng lại |
|---|---|
| Hóa đơn đầu ra mới (qua Kafka hoặc bù từ đối soát), SyncStatus = Synced, SyncSource = Kafka/RecheckApi | Tab "Danh sách hóa đơn" của Hóa đơn đầu ra; `IVOutputMappingJob` |
| Trạng thái đồng bộ Pending/Failed/Posted | Cột trạng thái trong danh sách; thống kê màn Đồng bộ hóa đơn; đối soát xếp "Lỗi đồng bộ" |
| Mã CQT cấp (mhdon) điền từ tin CQT bán ra | Cột mã CQT của Hóa đơn đầu ra |
| Hóa đơn khôi phục | Được xử lý lại như hóa đơn thường; có thể tự lập Chứng từ bán hàng nếu doanh nghiệp bật tự động ghi nhận (cảnh báo hiển thị khi xác nhận) |
| Hóa đơn đầu vào từ tin CQT (loại mua vào) | Màn Hóa đơn đầu vào; bộ ghép mã đầu vào `IVInputMappingJob` (ngoài phạm vi file này) |
| Lịch sử lượt đối soát (`accounting_invoice_reconcile_runs`, TTL 90 ngày) | Tab "Đối soát hóa đơn" |
| Xóa hóa đơn đầu ra (người dùng) | Đối soát sau đó đếm vào "Đã xóa" |
| Cấu hình nhận hóa đơn (`AccountingDomainId`, quyết định từ hệ thống hóa đơn theo "Cấu hình chung") | Chọn doanh nghiệp kế toán nhận hóa đơn ở Kafka, CQT và đối soát |

---

