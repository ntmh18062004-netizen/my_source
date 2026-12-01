# Công thức và quy tắc tính

> File này trả lời: con số nào được tính, theo công thức/quy tắc nào, ví dụ ra sao.

---

## Phần: Danh sách Hóa đơn đầu ra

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

---

## Phần: Bảng ghép mã

### D.1 Ghép vật tư hàng hóa — thứ tự ưu tiên (không có điểm tin cậy)

Đối tượng so khớp: mỗi **dòng chi tiết** của hóa đơn (mã hàng `ItemCode`, tên hàng `InventoryItemName`). Dừng ở bước đầu tiên khớp.

| Ưu tiên | Bước | Cách so khớp | Nguồn |
|---|---|---|---|
| 1 | Quy tắc hạch toán "dùng chung 1 mã vật tư" (`ItemCodeMethod = CommonCode` và có `CommonItemId`) | Mọi dòng lấy chung mã đó; coi là đã ghép nếu mã còn tồn tại trong danh mục | `BE Services/Sales/SalesVoucherService.cs:2839-2842`; `Services/Invoice/IVOutputMappingResolver.cs:176-178` |
| 2 | **Bảng ghép mã** (`IVOutputItemMapping`) | Nếu hóa đơn có **cả mã và tên**: khớp dòng ghép có **cùng mã VÀ cùng tên**. Nếu chỉ có mã: khớp theo mã. Nếu chỉ có tên: khớp theo tên. So **không phân biệt hoa thường**, cắt khoảng trắng đầu/cuối phía hóa đơn; nếu nhiều dòng trùng khóa lấy dòng **mới tạo nhất**. Nếu cả mã lẫn tên trống: không khớp | `IVOutputItemMappingRepository.cs:123-144`; `IVOutputMappingResolver.cs:164-172` |
| 3 | **Khớp trực tiếp danh mục theo mã** | Mã hàng trên hóa đơn = Mã vật tư danh mục (không phân biệt hoa thường, cắt khoảng trắng) | `SalesVoucherService.cs:2639-2643`; `IVOutputMappingResolver.cs:183-185` |
| 4 | **Khớp danh mục theo tên** | Tên hàng = Tên vật tư danh mục (không phân biệt hoa thường, cắt khoảng trắng); nhiều kết quả lấy kết quả đầu tiên | `SalesVoucherService.cs:2646-2648` |
| 5 | Không khớp | Chế độ "Xác nhận": hóa đơn → Failed, ghi chú "Chưa liên kết vật tư dòng N (Tên hàng: …)". Chế độ "Tự động": tạo vật tư mới (D.3) | `SalesVoucherService.cs:1685-1686`; `IVOutputAutoMappingService.cs:253-282` |

Khi bước 3 hoặc 4 khớp, hệ thống **ghi lại** thành một dòng ghép mới (hoặc cập nhật dòng cũ chưa có mã) với người tạo `system`, lần sau khớp ở bước 2 (`SalesVoucherService.cs:2857-2866,2703-2736`).

Ví dụ: hóa đơn có dòng mã `XM01`, tên "Xi măng PCB40". Bảng ghép mã chưa có. Danh mục có vật tư mã `XM01` → khớp ở bước 3, ghi dòng ghép (`XM01`, "Xi măng PCB40") → `XM01`. Nếu danh mục không có mã `XM01` nhưng có tên "xi măng pcb40" → khớp bước 4. Trường hợp biên: dòng ghép có mã `XM01` + tên "Xi măng PCB40" nhưng hóa đơn mới ghi "Xi măng PCB 40" (thêm dấu cách) → khóa (mã,tên) không còn khớp ở bước 2 (so khớp chính xác); sang bước 3 vẫn khớp theo mã `XM01` [ĐÃ XÁC MINH từ ngữ nghĩa regex `^…$`].

Đặc biệt (dòng ghép trỏ tới mã không còn): nếu dòng ghép có mã vật tư nhưng vật tư đó đã bị xóa/khác công ty, hệ thống **không** thử khớp danh mục nữa mà coi là "chưa ghép" (`IVOutputMappingResolver.cs:181-182`; `SalesVoucherService.cs:2888-2896`).

### D.2 Ghép khách hàng — thứ tự ưu tiên

| Ưu tiên | Bước | Cách so khớp | Nguồn |
|---|---|---|---|
| 1 | Quy tắc "dùng chung 1 mã khách hàng" (`CustomerCodeMethod = CommonCode` + `CommonCustomerId`) | Mọi hóa đơn lấy khách chung đó | `SalesVoucherService.cs:2759-2762` |
| 2 | Bảng ghép mã khách hàng | Khớp **MST VÀ tên** hóa đơn với (`objectCodeInInvoice`, `objectNameInInvoice`), không phân biệt hoa thường, **không** cắt khoảng trắng phía hóa đơn; MST trống khớp dòng lưu MST trống; lấy dòng mới nhất | `BE Infrastructure/MongoDb/Repositories/Invoice/IVOutputObjectMappingRepository.cs:200-209`; `IVOutputMappingResolver.cs:196-198,233-235` |
| 3 | Khớp danh mục theo **MST** | MST (đã cắt khoảng trắng) = MST khách hàng trong danh mục, **phân biệt hoa thường** | `BE Infrastructure/MongoDb/Repositories/MasterData/AccountObjectRepository.cs:137-140`; `SalesVoucherService.cs:2618-2622`; `IVOutputMappingResolver.cs:203-207` |
| 4 | Khớp danh mục theo **tên** | Tên = tên đối tượng (không phân biệt hoa thường, cắt khoảng trắng); trong số kết quả ưu tiên loại **Khách hàng**, không có thì lấy kết quả đầu | `AccountObjectRepository.cs:153-157`; `SalesVoucherService.cs:2625-2628` |
| 5 | Không khớp | "Xác nhận": Failed, ghi chú "Chưa liên kết khách hàng (MST: …)". "Tự động": tạo khách hàng mới (D.3) | `SalesVoucherService.cs:1677-1678`; `IVOutputAutoMappingService.cs:135-167` |

Khi khớp ở bước 3/4: tự ghi dòng ghép (người tạo `system`) (`SalesVoucherService.cs:2779-2787`).
Ví dụ: hóa đơn MST `0312345678`, tên "CÔNG TY ABC". Danh mục có KH mã `KH007` MST `0312345678` tên "Cty ABC" → khớp theo MST (bước 3), tên khác cũng không sao. Trường hợp biên: hóa đơn không có MST (khách lẻ) và tên "Nguyễn Văn A" → chỉ khớp theo tên; nếu danh mục có hai người trùng tên thì lấy người loại "Khách hàng" đầu tiên.

### D.3 Tự tạo mã mới (chỉ chế độ "Tự động")

Điều kiện chung: hàm `EnsureMappingsAsync` chạy **trước** khi dựng chứng từ (`SalesVoucherService.cs:1278`).

**Khách hàng** (`IVOutputAutoMappingService.cs:106-176`):
1. Nếu đã có dòng ghép (khóa theo chuỗi gốc) có mã khách → xong, không làm gì.
2. Không có cả tên lẫn MST → lỗi "Hóa đơn không có tên khách hàng và mã số thuế — không thể tự tạo khách hàng".
3. Khớp danh mục: MST → tên (gộp nhiều dấu cách thành 1; ưu tiên loại Khách hàng) (`:179-189`).
4. Không khớp: nếu thiếu tên → lỗi "Hóa đơn không có tên khách hàng (MST … chưa có trong danh mục) — không thể tự tạo khách hàng". Còn lại **tạo khách hàng mới**: mã sinh tự động theo cấu hình mã tự động loại Khách hàng; Tên = tên hóa đơn đã gộp dấu cách; loại Khách hàng; MST; địa chỉ = địa chỉ người mua trên hóa đơn; đang hoạt động; người tạo `system` (`:140-158`).
5. Mỗi lượt xử lý có bộ nhớ đệm theo (MST, tên) viết thường: khách trùng trong cùng chu kỳ chỉ tạo/ghép 1 lần (`:123-126,172-174`).

**Vật tư hàng hóa** (`:220-290`):
1. Có dòng ghép có mã vật tư → xong.
2. Tên hàng trống → lỗi "Dòng N không có tên hàng hóa — không thể tự tạo vật tư hàng hóa".
3. Khớp danh mục: mã hàng (nếu có) → tên đã gộp dấu cách.
4. Không khớp: sinh mã (dải Vật tư hàng hóa); **phân loại Hàng hóa/Dịch vụ** theo D.5; Tên = tên đã gộp dấu cách; ĐVT = ĐVT dòng hóa đơn; đang hoạt động; người tạo `system`; điền tài khoản/kho theo Quy tắc hạch toán (`ApplyRuleAccountsAsync`, `:323-360`): nhóm ngành nghề; với **Dịch vụ**: TK doanh thu và chiết khấu theo TK dịch vụ, không có giá vốn/kho; với **Hàng hóa**: TK doanh thu, giá vốn, kho, chiết khấu và kho ngầm định. Thiếu quy tắc/giá trị thì để trống.
5. Cả hai loại: sinh mã lỗi → "Không sinh được mã khách hàng tự động: …" / "Không sinh được mã vật tư hàng hóa tự động: …" (`:143,258`). Lỗi bất ngờ → "Lỗi khi tự tạo/ghép mã khách hàng, vật tư: …" (`:98`).

Mỗi lần tạo/ghép đều ghi nhật ký "Tự động ghi nhận" với nội dung: "Ghép với khách hàng có sẵn trong danh mục", "Tự tạo khách hàng mới từ hóa đơn", "Ghép với vật tư hàng hóa có sẵn trong danh mục", "Tự tạo vật tư hàng hóa mới từ hóa đơn — {lý do chấm điểm}" (`:132,163,250,278`).

### D.4 Hai chế độ hạch toán và vai trò của job

Chế độ do `IVOutputAccountingModeResolver.Resolve` quyết định: giá trị `OutputInvoiceAccountingMode` lưu ở AdminApi theo từng công ty → danh sách ép Auto trong cấu hình `IVOutputMapping:AutoModeDomains` → mặc định **Confirm** (`BE Services/Invoice/IVOutputAccountingModeResolver.cs:20-34`; enum `Share/Enums/InvoiceEnums.cs:111-118`).

| | Xác nhận (Confirm, mặc định) | Tự động (Auto) |
|---|---|---|
| Khớp bảng ghép mã + danh mục (D.1, D.2) | Có | Có |
| Tạo mã danh mục mới | **Không**; thiếu mã → hóa đơn Failed chờ người dùng | **Có** (D.3) |
| Kiểm tra tài khoản trước khi lập | Không (ghi sổ thất bại vẫn tính Mapped, kế toán ghi sổ tay) | Có: thiếu TK Nợ phải thu/ TK Có doanh thu/ TK thuế GTGT → Failed |
| Ghi sổ | Cố gắng ghi sổ, lỗi không làm hỏng hóa đơn | Ghi sổ ngay; lỗi → Failed (loại PostFailed) |
| Hóa đơn Failed do thiếu mã | Job **không** tự thử lại; người dùng bổ sung mã rồi đặt lại | Thử lại đúng **1 lần** |

Nguồn: `SalesVoucherService.cs:1276-1297,1340-1399`; `IVOutputMappingJob.cs:250-256`; `IVOutputRepository.cs:998-1010`; ghi chú đầu `IVOutputMappingJob.cs:28-30`.

### D.5 Chấm điểm đoán loại Hàng hóa / Dịch vụ (`InventoryItemTypeClassifier`)

Chỉ dùng khi hệ thống **tự tạo vật tư mới**. Công thức: **Điểm = a + b + c + d − e − f + g**; Điểm ≥ ngưỡng (mặc định **2**) → **Dịch vụ**, ngược lại **Hàng hóa** (`BE Services/Invoice/InventoryItemTypeClassifier.cs:19,163-166`).

Trước khi tính: chuẩn hóa tên và ĐVT: viết thường, bỏ dấu (đ→d), ký tự không phải chữ/số thành dấu cách, gộp dấu cách (`:223-236`). Riêng chữ "thuế" được đổi thành chữ khác để không bị nhầm với "thuê" (thuê mướn) (`:98`).

| Ký hiệu | Thành phần | Điểm | Nguồn |
|---|---|---|---|
| a | Từ khóa dịch vụ trong tên (danh sách mặc định: dịch vụ, phí, cước, thuê, cho thuê, tư vấn, bảo hiểm, vận chuyển, vận tải, giao hàng, sửa chữa, bảo trì, bảo dưỡng, thiết kế, lắp đặt, thi công, hoa hồng, đào tạo, kiểm toán, quảng cáo, hosting, bản quyền, gia công, vệ sinh, chi phí, hỗ trợ, cài đặt, tiền điện, tiền nước, tiền thuê… ) | +2 mỗi từ khóa khác nhau, **tối đa +4**. Cụm dài được khớp trước và "ăn" đoạn đã khớp (cho thuê không tính thêm thuê) | `:25-33,107-113`, hàm `MatchKeywords` `:173-191` |
| b | Tên bắt đầu bằng phí/cước/tiền/dịch vụ/chi phí **và** a > 0 | +1 | `:86,115-119` |
| c | ĐVT là ĐVT dịch vụ (tháng, giờ, lần, chuyến, ngày công, ngày, người, suất, kỳ, quý, năm, gói dịch vụ, lượt, vụ, hợp đồng, công) | +1 | `:39-41,123-126` |
| d | "Trọn gói": SL = 1, đơn giá = thành tiền ≠ 0, không có từ khóa hàng hóa hiệu lực, ĐVT không phải ĐVT hàng hóa | +1 | `:147-152` |
| e | Từ khóa hàng hóa (sản phẩm, thiết bị, linh kiện, vật tư, nguyên liệu, hàng hóa, phụ tùng, máy, bộ, thùng, hộp). "máy/bộ/thiết bị" chỉ tính khi là từ **đầu** của tên và tên không có từ khóa dịch vụ mạnh (thuê, cho thuê, sửa chữa, bảo trì, lắp đặt, vận chuyển) | −2 mỗi từ khóa, **tối đa −4** | `:34-36,80-84,129-144` |
| f | ĐVT là ĐVT hàng hóa (cái, chiếc, kg, g, tấn, thùng, hộp, bộ, cuộn, mét, m, m2, m3, lít, chai, lon, túi, bao, đôi, cặp, viên, tờ, quyển, thanh, tấm, cây) | −1 | `:44-48,123-126` |
| g | "Học từ danh mục": tìm vật tư danh mục có tên gần giống nhất (độ giống Jaccard ≥ 0,7 trên các từ ≥ 2 ký tự, cả hai ≥ 2 từ, bỏ tên trùng tuyệt đối): nếu là Dịch vụ +3, là Hàng hóa −3 | ±3 | `:155-161,196-217` |

Ví dụ tính tay:
- "Phí vận chuyển tháng 9", ĐVT trống: a = 2 từ khóa (vận chuyển, phí) → +4; b = +1; điểm 5 ≥ 2 → **Dịch vụ**.
- "Sữa Vinamilk 1L", ĐVT "hộp": a = 0; f = −1; điểm −1 → **Hàng hóa**.
- "Máy in Canon LBP", ĐVT "cái": e = −2 ("máy" là từ đầu), f = −1; điểm −3 → **Hàng hóa**.
- "Cho thuê xe nâng", ĐVT "tháng": a = +2 ("cho thuê"); c = +1; điểm 3 → **Dịch vụ**.
- Biên: "Hỗ trợ kỹ thuật" (ĐVT trống): a = +2; điểm 2 = ngưỡng → **Dịch vụ**. Tên trống → **Hàng hóa** điểm 0 (`:100-101`). Tắt cấu hình `IVOutputMapping:ItemTypeClassification:Enabled=false` → luôn **Hàng hóa** (`:95-96`). Các danh sách và ngưỡng có thể ghi đè trong cấu hình (`:14-71`).
Test kiểm chứng: `accounting-be/KetoanApi.IntegrationTests/Modules/Invoice/InventoryItemTypeClassifierTests.cs:14-30`.

Kết quả và lý do chấm điểm lưu vào nhật ký "Tự động ghi nhận" (dạng "Dịch vụ (điểm 5: từ khóa 'vận chuyển','phí'; …)").

### D.6 Cách đếm hóa đơn bị ảnh hưởng khi xóa

- **Hóa đơn chưa lập chứng từ** (reset được) = hóa đơn không bị xóa, cùng công ty, có khóa trùng và `VoucherId` rỗng. **Hóa đơn đã lập chứng từ** (bị khóa) = cùng điều kiện nhưng có `VoucherId` (`IVOutputRepository.cs:1385-1395`).
- Khóa trùng với dòng ghép bị xóa: VTHH → có ít nhất một dòng chi tiết cùng mã (nếu mã không trống) và cùng tên (nếu tên không trống); so chính xác, không phân biệt hoa thường, cắt khoảng trắng. Khách hàng → MST (hoặc trống) và tên (`IVOutputRepository.cs:1347-1383`).
- Ví dụ: xóa dòng ghép (`XM01`, "Xi măng PCB40"); có 5 hóa đơn chứa dòng đó, 2 đã có chứng từ → xem trước báo 3 hóa đơn "sẽ được ghi nhận lại", 2 "giữ nguyên".
- Điều kiện xóa mã tự tạo: `CreatedBy = "system"` **và** không còn dòng ghép khác (ngoài các dòng đang xóa) trỏ tới **và** `FkService` không tìm thấy tham chiếu (chứng từ…) (`IVOutputMappingCleanupService.cs:258-287`). Trường hợp biên: mã tự tạo nhưng đã xuất hiện trên một chứng từ → được **giữ lại**, kèm lý do.
- Giới hạn: tối đa **200** dòng ghép mỗi lần xem trước/xóa (`IVOutputMappingCleanupService.cs:25,210-217`).

### D.7 Khi nào job chạy (tóm tắt)

| Điều kiện | Giá trị | Nguồn |
|---|---|---|
| Bật/tắt | `IVOutputMapping:Enabled`, mặc định bật; tắt thì job vẫn sống nhưng nghỉ | `IVOutputMappingJob.cs:82,121-126` |
| Chu kỳ | `IntervalSeconds`, mặc định **300 giây**, tối thiểu 10 | `:83,93` |
| Độ trễ khởi động | 5 giây | `:105` |
| Số hóa đơn mỗi chu kỳ/công ty | `BatchSize` (mặc định 1000 nhưng bị **chặn ở 500**) | `:84,94` |
| Nghỉ giữa 2 hóa đơn | 200 ms | `:41,298` |
| Công ty nào | Các công ty trong sổ đăng ký `accounting_domain_registry` loại IVOutput; registry rỗng thì bỏ qua chu kỳ | `:172-180` |
| Chỉ công ty đã bật | `AllowAutoPostingOutputInvoice = true` **và** có `AutoPostingOutputInvoiceFromDate`; hóa đơn có ngày ≥ đầu ngày mốc | `:209-226,240-245` |
| Dev có thể ép bật | `IVOutputMapping:ForceAutoPostingDomains` (+ `ForceAutoPostingFromDate`) | `:196-206` |
| Chạy đa máy | Giữ chỗ nguyên tử NotMapped → Processing | `IVOutputRepository.cs:911-964` |
| Bị tạm dừng | Cờ `IsPaused()` | `IVOutputMappingJob.cs:112` |
| Đăng ký | Dịch vụ nền được thêm khi khởi động | `BE Extensions/ServiceRegistrationExtensions.cs:1144-1149` |

Job còn chạy bước "backfill": hóa đơn đã có chứng từ nhưng trạng thái trống/cũ → chuyển Mapped (`IVOutputMappingJob.cs:229`). Ngoài job, **ghép mã cũng xảy ra tức thì** khi người dùng mở "chứng từ bán hàng mặc định từ hóa đơn" hoặc bấm tạo chứng từ hàng loạt (`SalesVoucherService.cs:1119-1122,1525`).

---

---

## Phần: Quy tắc hạch toán và Tự động xử lý

### D1. Quy tắc nào được dùng? (độ ưu tiên)

**Không có trường "độ ưu tiên" hay số thứ tự.** Quy tắc được chọn bằng hàm `GetNearestRuleAsync` (`IVOutputRuleRepository.cs:101-133`) `[ĐÃ XÁC MINH]`:

1. Chỉ xét quy tắc cùng tổ chức (DomainId) và chưa bị xóa.
2. Quy tắc **khớp** nếu: phạm vi là "Tất cả"; **hoặc** phạm vi "theo ký hiệu" và ký hiệu của hóa đơn nằm trong danh sách ký hiệu của quy tắc.
3. Trong các quy tắc khớp, lấy quy tắc **tạo sau cùng** (sắp theo ngày tạo giảm dần, lấy 1 dòng, dòng 130-132).
4. Không quy tắc nào khớp → không có quy tắc (null).

Hệ quả quan trọng (cần nói với người mới):
- Quy tắc "Tất cả" tạo **sau** quy tắc "theo ký hiệu" sẽ **thắng** hóa đơn của ký hiệu đó. Muốn quy tắc riêng thắng, tạo nó sau quy tắc chung hoặc xóa quy tắc chung `[SUY RA từ sắp xếp ngày tạo]`.
- Sửa quy tắc cũ **không** đưa nó lên đầu (sắp theo ngày tạo, không phải ngày sửa).
- Quy tắc không "trộn" (không gộp trường từ nhiều quy tắc): chỉ 1 quy tắc được dùng nguyên vẹn.
- "Ký hiệu hóa đơn" trên màn hình thực chất so với **mẫu số** hóa đơn (`InvoiceTemplateNo`, ví dụ "1"), **không** phải seri (`InvoiceSerial`, ví dụ "C26TAA"): FE gọi nearest bằng `invoiceTemplateNo` (`useHDDRPostingRuleGuard.tsx:13`), BE so với `iv.InvoiceTemplateNo` (`SalesVoucherService.cs:1116`); chú thích trường: "Ký hiệu hóa đơn (mẫu số)" (`IVOutputDocument.cs:29`) `[ĐÃ XÁC MINH]`. Placeholder ô nhập là "Nhập ký hiệu hóa đơn" nên dễ nhập nhầm seri.
- FE chỉ lưu **một** ký hiệu mỗi quy tắc (`applyTemplateNos: [state.serial]`, `ruleConverter.ts:107`), dù BE nhận danh sách.
- Dòng lưu ý trong dialog về "hóa đơn liên năm - chương trình tự áp cho ký hiệu các năm khác" (dòng 1358) **không có** logic tương ứng trong BE (so khớp tuyệt đối, `AnyEq`) `[ĐÃ XÁC MINH]` (xem H).

### D2. Định khoản Nợ/Có của chứng từ bán hàng

Ánh xạ từ quy tắc sang từng dòng chứng từ (`SalesVoucherService.cs:3053-3100`) `[ĐÃ XÁC MINH]`:

| Vai trò | Lấy theo thứ tự | Nếu không có |
|---|---|---|
| TK Nợ (công nợ) | `debtAccountId` của quy tắc | Không có nguồn thay thế: để trống |
| TK Có doanh thu | Hàng hóa: `revenueAccountId` rồi `serviceRevenueAccountId`. Dịch vụ: ngược lại. Rồi mã TK doanh thu khai trên vật tư hàng hóa | Để trống |
| TK thuế | `taxAccountId` | Để trống |
| TK chiết khấu | Hàng hóa: `salesDiscountAccountId` rồi `serviceDiscountAccountId` (dịch vụ ngược lại), rồi TK chiết khấu trên vật tư | Để trống |
| TK giá vốn | `costAccountId`, rồi TK giá vốn trên vật tư | Để trống |
| TK kho | `warehouseAccountId`, rồi TK kho trên vật tư; nếu kiêm phiếu xuất vẫn trống thì lấy TK của chính kho đã gán | Để trống |

"Là dịch vụ" khi vật tư hàng hóa đã ghép có loại Dịch vụ.

Bút toán sổ cái khi ghi sổ (`BE/Services/Posting/SalesPostingService.cs:410-578`) `[ĐÃ XÁC MINH]`, tính cho **từng dòng** chứng từ:

| Cặp | Điều kiện | Nợ | Có | Số tiền |
|---|---|---|---|---|
| 1 | Luôn | TK công nợ | TK doanh thu | Thành tiền chưa thuế |
| 2 | Thuế > 0 và có TK thuế | TK công nợ | TK thuế | Tiền thuế |
| 3 | Chiết khấu > 0 và có TK chiết khấu | TK chiết khấu | TK công nợ | Tiền chiết khấu |
| Giá vốn | Chứng từ kiêm phiếu xuất, hàng hóa không phải dịch vụ | TK giá vốn | TK kho | Giá vốn của dòng |

Ví dụ số (kịch bản C1, hai dòng):

| Bút toán | Nợ | Có | Số tiền |
|---|---|---|---|
| Dòng 1 tiền hàng | 131 | 5111 | 3.000.000 |
| Dòng 1 thuế 10% | 131 | 33311 | 300.000 |
| Dòng 2 tiền hàng | 131 | 5111 | 2.000.000 |
| Dòng 2 thuế 8% | 131 | 33311 | 160.000 |
| **Tổng** | **Nợ 131 = 5.460.000** | **Có 5111 = 5.000.000; Có 33311 = 460.000** | cân bằng 5.460.000 |

Giá vốn: vì chứng từ kiêm phiếu xuất, mỗi dòng hàng kho vẫn sinh cặp Nợ 632 / Có 156 kể cả khi giá vốn lúc ghi sổ bằng 0; số tiền được điền ở bước "Tính giá xuất kho" cuối kỳ (chú thích `SalesPostingService.cs:535-543`). Chứng từ tự lập từ hóa đơn **không** gửi giá vốn (`BuildCreateRequestFromDefault` không có `CostAmount`, `SalesVoucherService.cs:1791-1825`) nên ban đầu 0 `[ĐÃ XÁC MINH]`.

**Chiết khấu - lưu ý:** hóa đơn có trường tiền chiết khấu từng dòng (`IVOutputDetail.Discount`, `IVOutputDocument.cs:306-308`), nhưng chứng từ dựng từ hóa đơn **không mang theo** chiết khấu (`SaleVoucherDefaultDetail` không có trường tiền chiết khấu, và `BuildCreateRequestFromDefault` không gán `DiscountAmount`) `[ĐÃ XÁC MINH]`. Nghĩa là bút toán cặp 3 chỉ có khi người dùng nhập chiết khấu tay trên chứng từ. Ví dụ biên: hóa đơn có Thành tiền 3.000.000 đã giảm sẵn trong hóa đơn thì chứng từ vẫn ghi doanh thu đúng 3.000.000, không sinh bút toán chiết khấu riêng.

**Tổng tiền chứng từ** (`SalesVoucherService.cs:1724-1737`) `[ĐÃ XÁC MINH]`:
- Tổng tiền chứng từ = **tổng thanh toán** của hóa đơn (đã gồm thuế), không phải tiền chưa thuế. Hóa đơn: `TotalAmount` là chưa thuế, `TotalPayment = TotalAmount + TotalTaxAmount` (`IVOutputDocument.cs:253-257`).
- Nếu tổng thanh toán hóa đơn = 0 thì dùng `Σ thành tiền các dòng + Σ tiền thuế`, làm tròn đến đồng (làm tròn ra xa số 0 khi đúng .5).
- Tổng thuế = tổng thuế hóa đơn nếu > 0, ngược lại cộng từ các dòng.
- Ví dụ biên: hóa đơn từ hệ thống ngoài có tổng thanh toán 0, hai dòng 1.000.000 + 100.000 thuế và 2.000.000 + 200.000 thuế → tổng chứng từ 3.300.000.
- Hóa đơn trong nước luôn là VND: đơn giá và thành tiền gán thẳng; ngoại tệ OC chia theo tỷ giá nếu tỷ giá khác 0 và khác 1 (dòng 1788-1808).

FE và BE: phần định khoản chạy hoàn toàn ở BE. FE chỉ cho chọn tài khoản. Không có số nhập tay ở bước tự động.

### D3. Hình thức thanh toán

`ApplyRuleSettingsToDefault` (`SalesVoucherService.cs:3111-3121`) `[ĐÃ XÁC MINH]`:

| Quy tắc `commonPaymentMethod` | Chứng từ `PaymentMethod` | `IsPaidImmediately` |
|---|---|---|
| 0 Tiền mặt | 1 (Tiền mặt) | Có |
| 1 Chuyển khoản | 2 (Chuyển khoản) | Có |
| 2 Chưa thu tiền | 0 (Chưa thu) | Không |

BE **luôn** áp `commonPaymentMethod` (mặc định Tiền mặt = 0) kể cả khi quy tắc chọn "Dựa theo hình thức thanh toán của từng hóa đơn" (`paymentMethod = ByInvoice`), vì không có dòng nào đọc `paymentMethod` `[ĐÃ XÁC MINH]` (đã tìm trong `SalesVoucherService.cs`). Nghĩa là lựa chọn "theo từng hóa đơn" hiện không thực sự theo hóa đơn; nếu người dùng không chọn gì, chứng từ mặc định ghi Tiền mặt và đánh dấu đã thu tiền. Xem H. Mục "TK Nợ khi thu tiền ngay (ví dụ 1111 thay vì 131)" `[CHƯA XÁC MINH]`: nhánh lập phiếu thu kèm không nằm trong phạm vi file đọc.

### D4. Ghép mã khách hàng, vật tư, kho

Khách hàng (`SalesVoucherService.cs:2749-2802`) `[ĐÃ XÁC MINH]`:
1. Quy tắc "Hạch toán chung vào một mã khách hàng" và có `commonCustomerId` → dùng khách đó cho mọi hóa đơn.
2. Ngược lại tra **Bảng ghép mã** theo cặp (MST, tên khách trên hóa đơn).
3. Chưa có → tự khớp danh mục theo MST rồi theo tên (không phân biệt hoa thường); khớp thì ghi bảng ghép mã để lần sau nhanh.

Vật tư hàng hóa (dòng 2816-2873): quy tắc `CommonCode` + `commonItemId` → dùng 1 mã cho mọi dòng; ngược lại tra bảng ghép mã theo cặp (mã hàng, tên hàng trên hóa đơn); chưa có thì khớp danh mục theo mã rồi tên. Mã không thuộc tổ chức hiện tại bị coi là chưa ghép (dòng 2883-2897).

Kho (dòng 2899-2967): quy tắc "Hạch toán chung vào kho" → dùng kho đó; ngược lại dùng kho ngầm định của vật tư; kho không thuộc tổ chức bị bỏ. Nếu quy tắc "Lập kiêm phiếu xuất kho" mà dòng vẫn chưa có kho → lấy **kho đầu tiên còn hoạt động**.

Chế độ Tự động còn **tự tạo** khi chưa khớp (`IVOutputAutoMappingService.cs`):
- Khách hàng: khớp MST (chính xác) rồi tên. Không khớp: sinh mã tự động, tạo khách (loại Khách hàng) từ tên, MST, địa chỉ người mua (dòng 126-167). Hóa đơn thiếu cả tên lẫn MST → lỗi (mục E).
- Vật tư: khớp mã rồi tên; không khớp thì sinh mã tự động và tạo mới. Loại Hàng hóa/Dịch vụ được **phân loại tự động** theo tên, đơn vị, số lượng, đơn giá, thành tiền và cấu hình bộ phân loại (dòng 371-381; chi tiết bộ phân loại `[CHƯA XÁC MINH]`). Vật tư mới nhận từ quy tắc: nhóm ngành nghề, TK doanh thu/giá vốn/kho/chiết khấu (đổi ID tài khoản thành số tài khoản) và kho ngầm định (dòng 323-360).

### D5. Lập kiêm phiếu xuất kho

`CheckOutward` của chứng từ = chứng từ là **hàng hóa** (không phải dịch vụ) **và** quy tắc có "Lập kiêm phiếu xuất kho" (`SalesVoucherService.cs:1750`). Chứng từ bán dịch vụ luôn không kèm phiếu xuất. Khi kiêm phiếu xuất, ghi sổ **bắt buộc** mỗi dòng hàng kho có kho, TK giá vốn, TK kho; thiếu thì chặn ghi sổ (mục E3, `SalesPostingService.cs:323-337`).

Chứng từ là Hàng hóa hay Dịch vụ: **dịch vụ** chỉ khi mọi dòng đã ghép đều là vật tư loại Dịch vụ; còn lại (lẫn lộn hoặc có dòng chưa ghép) là Hàng hóa (`SalesVoucherService.cs:1704-1717`). Quyết định dải số chứng từ: bán hàng hay bán dịch vụ.

### D6. Chế độ hạch toán (Xác nhận/Tự động)

`IVOutputAccountingModeResolver.Resolve` (`BE/Services/Invoice/IVOutputAccountingModeResolver.cs:21-34`) `[ĐÃ XÁC MINH]`, thứ tự ưu tiên:
1. Giá trị `outputInvoiceAccountingMode` lưu trong cấu hình kế toán của tổ chức (nguồn "setting") nếu hợp lệ.
2. Danh sách tổ chức ép Auto trong cấu hình máy chủ `IVOutputMapping:AutoModeDomains` (nguồn "config").
3. Mặc định **Xác nhận**.
Chưa có giá trị hoặc giá trị lạ → luôn Xác nhận (không còn Auto toàn cục). Khi nguồn là "config", FE khóa lựa chọn? `[CHƯA XÁC MINH]` (FE đang truyền `modeReadOnly={false}` cố định, `comHDDR.page.TuDongXuLy.tsx:141, 157`; nên người dùng vẫn bấm được).

Khác biệt hành vi trong job (`SalesVoucherService.cs:1232-1407`):

| Nội dung | Xác nhận | Tự động |
|---|---|---|
| Tự tạo/ghép mã khách, vật tư thiếu | Không (thiếu thì Failed, chờ người dùng) | Có |
| Kiểm tra đủ TK Nợ/Có/thuế trước khi lập | Không | Có |
| Ghi sổ | Làm tốt nhất; lỗi ghi sổ không làm hỏng, chứng từ vẫn tính thành công, memo nhắc ghi sổ tay | Bắt buộc; lỗi ghi sổ = thất bại loại PostFailed |
| Ghi nhật ký kết quả | Không (chỉ ghi khi `autoCtx` có) | Có |
| Retry hóa đơn Failed thiếu mã | Không (cần đặt lại) | 1 lần/hóa đơn |

`[SUY RA]` Ở chế độ Xác nhận, job vẫn tự lập chứng từ cho hóa đơn **đã đủ mã** (job gọi `AutoCreateVoucherFromIVOutputAsync` với `autoCtx = null`, `IVOutputMappingJob.cs:249, 277`) nếu cờ bật tự động hạch toán đang bật; phần "xác nhận" chủ yếu áp cho việc tạo mã mới. Nội dung giao diện "Bạn cần xác nhận trước khi lưu kết quả vào hệ thống" (`comHDDR.page.TuDongXuLy.tsx:121`) hơi khác. Câu hỏi mở ở H.

### D7. Cách đếm trên tab Xác nhận và dashboard

- `ProcessedCount` ("Đã xử lý") = sẵn sàng lập + thiếu mã + không có thông tin khách hàng + thay thế/hủy + điều chỉnh. Không cộng chứng từ đã lập vì sẽ đếm trùng (`IVOutputService.cs:612-617`).
- "Có lỗi khi xử lý" của tab Xác nhận = số hóa đơn không có dòng chi tiết (`errorCount = summary.noDetailCount`, `comHDDR.page.TuDongXuLy.tsx:134`).
- Số "đã hoàn thành" của dashboard = tổng 4 loại nhật ký (bán hàng, bán dịch vụ, thay thế/hủy, điều chỉnh) trong cửa sổ 30 ngày. Nhật ký chỉ giữ 30 ngày (chỉ mục TTL trên `OccurredAt`, `IVOutputAutoResultLogDocument.cs:9-12`). Trước khi đếm, hệ thống dọn nhật ký chứng từ đã mất và đối soát lỗi ghi sổ (`PurgeStaleVoucherLogsAsync`, `ReconcilePostFailedAsync`, `IVOutputService.cs:841-843`; nội dung 2 hàm `[CHƯA XÁC MINH]`).
- Ví dụ: 30 ngày qua có 40 chứng từ bán hàng, 5 bán dịch vụ, 3 hóa đơn thay thế/hủy, 2 điều chỉnh → đã hoàn thành = 50. Có 4 hóa đơn Failed và 6 hóa đơn trước mốc ngày chưa xử lý → thanh tiến độ chia theo 50 : 0 : 4 : 6 (tổng 60). Biên: nếu tất cả bằng 0 thanh hiện màu xám (`KiemSoatKetQua.tsx:64-65`).

### D8. Hóa đơn bị thay thế/hủy/điều chỉnh

`HandleInvalidatedInvoiceAsync` (`SalesVoucherService.cs:1591-1667`) `[ĐÃ XÁC MINH]`:

| Trạng thái hóa đơn | Chưa có chứng từ | Có chứng từ chưa ghi sổ | Có chứng từ đã ghi sổ |
|---|---|---|---|
| Bị thay thế hoặc Hủy | Không lập; ghi "Hóa đơn bị thay thế/hủy, không lập chứng từ" | Tự xóa chứng từ, giải phóng hóa đơn | Giữ nguyên, ghi chú "cần xử lý thủ công" |
| Bị điều chỉnh | Giữ nguyên chứng từ gốc; "Hóa đơn bị điều chỉnh, giữ nguyên chứng từ gốc" | cùng | cùng |

Người dùng vẫn lập tay được ở tab Xác nhận (dòng 5 và 6 của "hóa đơn sẵn sàng"). Lập tay (`manualCreate = true`) bỏ qua bước này.

---

---

## Phần: Đối soát và Đồng bộ hóa đơn

### D.1 Lịch chạy tác vụ nền

| Tác vụ | Lịch | Bật/tắt | Nguồn |
|---|---|---|---|
| Nhận Kafka hóa đơn đầu ra | Liên tục, xử lý tuần tự từng tin; chờ nhận phân vùng tối đa 15 giây lúc khởi động, rồi chờ 3 giây | Luôn đăng ký, không có cờ tắt | `InvoiceKafkaConsumerBackground.cs:93-101`; `ServiceRegistrationExtensions.cs:1127-1133` |
| Nhận Kafka CQT | Liên tục, như trên | Luôn đăng ký | `CqtInvoiceKafkaConsumerBackground.cs`; `ServiceRegistrationExtensions.cs:1134-1139` |
| Đối soát | Thức dậy mỗi **5 phút**; mỗi doanh nghiệp: Hot đến hạn mỗi **2 giờ** (cửa sổ **7 ngày** gần nhất), Cold đến hạn mỗi **7 ngày** (từ **2026-01-01**) | `InvoiceReconcile:Enabled`, **mặc định false** trong repo (`appsettings.json:119-130`): không chạy lượt tự động; thủ công vẫn dùng được | `InvoiceReconcileBackground.cs:28`; `InvoiceReconcileOptions.cs:13-25` |
| Đối chiếu đêm | Mỗi đêm **2:00 sáng**; kiểm tra lại mỗi 1 giờ | Chạy trên danh sách doanh nghiệp ở cấu hình `InvoiceSync:ReconciliationDomains` (dấu phẩy); cấu hình trống thì ghi cảnh báo "Không có domain nào được cấu hình" và bỏ qua. Không thấy cấu hình trong `appsettings.json` đọc được → `[CHƯA XÁC MINH]` có chạy thật không | `InvoiceReconciliationJob.cs:22-24,50,132-160` |
| Ghép mã/lập chứng từ (`IVOutputMappingJob`) | Mỗi **300 giây**, lô 1.000, cấu hình theo doanh nghiệp (`Domains`) | `IVOutputMapping:Enabled=true` trong repo | `appsettings.json:131-136` |
| Sổ đăng ký doanh nghiệp | Mỗi **6 giờ** (+ chạy khi khởi động) | Luôn chạy | `DomainRegistryReconcileBackground.cs:21,44-90` |

Cách xét "đến hạn" (`IsDueAsync`, InvoiceReconcileService.cs:442-459): không chạy nếu lượt **Hoàn thành** gần nhất của cùng loại bắt đầu chưa quá chu kỳ; không chạy nếu lượt gần nhất (bất kỳ) đang Lỗi/Bỏ qua mà bắt đầu chưa quá **30 phút** (`FailedRetryBackoff`). Kiểm tra hai lần (trước và sau khi giành khóa) để hai máy chủ không chạy trùng; nếu lần 2 phát hiện máy khác vừa xong thì xóa vật lý bản ghi khóa vừa tạo (:416-436).

Giới hạn cấu hình được ép về khoảng an toàn (InvoiceReconcileOptions.cs:45-57): HotIntervalHours ≥ 1; HotWindowDays 1–60; ColdIntervalDays ≥ 1; IndexPageSize 1–1000; ByIdsBatchSize 1–100; MaxRepairPerCycle ≥ 1; GraceMinutes ≥ 0.

Cửa sổ ngày của lượt tự động (GetScheduledWindow, :462-469): Hot = từ (hôm nay − HotWindowDays) đến hết hôm nay; Cold = từ FromDate đến hết hôm nay. Ví dụ ngày 09/11/2026: Hot quét hóa đơn lập từ 02/11/2026 đến 09/11/2026 (cận trên là 10/11 không gồm).

### D.2 Phân loại một hóa đơn nguồn

Chỉ xét hóa đơn nguồn có trạng thái 9 và ngày hóa đơn trong cửa sổ. Với mỗi hóa đơn nguồn (khóa so khớp = mã hóa đơn `InvoiceId`), theo thứ tự (InvoiceReconcileService.cs:581-600):

1. Có ở kế toán và bản ghi **đã xóa mềm** → **Đã xóa**.
2. Có ở kế toán, chưa xóa, trạng thái đồng bộ là **Failed hoặc Pending** → **Lỗi đồng bộ**.
3. Có ở kế toán, chưa xóa, bình thường nhưng `Tổng thanh toán (kế toán) ≠ Tổng sau thuế (nguồn)` (so sánh bằng số thập phân chính xác, không có dung sai) → **Lệch tiền**.
4. Không có ở kế toán:
   - nếu ngày ký trong vòng `GraceMinutes` (mặc định **15 phút**) gần đây → **bỏ qua lượt này** (có thể tin đang trên đường đi);
   - ngược lại → **Thiếu**.
5. **Thừa** = hóa đơn ở kế toán, chưa xóa, mà không có trong nguồn (:602-603). Chỉ báo cáo, **không tự xóa, không bù** (doc nâng cấp: "thừa → CHỈ báo cáo").

Ngoại lệ chú ý: nếu cùng mã hóa đơn có cả bản đã xóa và chưa xóa, ưu tiên bản chưa xóa (:560-562).

Số hiển thị: Nguồn = số hóa đơn nguồn trong cửa sổ; Kế toán = số hóa đơn đích **chưa xóa** (:563-564).

**Kiểm tra an toàn (Bỏ qua):** nếu Nguồn = 0 mà Kế toán > 0 thì dừng, trạng thái "Bỏ qua" (:567-572).

**Ví dụ tính tay.** Nguồn 1.000 hóa đơn. Phân loại: 10 thiếu (ký cách đây hơn 15 phút), 1 đã xóa, 3 lỗi đồng bộ, 2 lệch tiền, 984 khớp. Kế toán có thêm 2 hóa đơn không có ở nguồn. Khi đó: Nguồn = 1.000; Kế toán = 984 + 3 + 2 + 2 (thừa) = 991; Thiếu 10; Lỗi đồng bộ 3; Lệch tiền 2; Thừa 2; Đã xóa 1; sẽ bù 10 + 3 + 2 = 15.
**Trường hợp biên:** hóa đơn thiếu ký lúc 14:50, lượt chạy lúc 15:00 → chênh 10 phút < 15 → không tính Thiếu lượt này; nếu ký lúc 14:40 (chênh 20 phút) → tính Thiếu.

### D.3 Bù và con số "Còn lại"

- Thứ tự ưu tiên bù: **Thiếu → Lỗi đồng bộ → Lệch tiền** (:627).
- Lượt **Cold** (kể cả bấm tay) chỉ bù tối đa `MaxRepairPerCycle` = **2.000** hóa đơn; phần còn lại tự lộ ra ở lượt sau. Lượt **Hot** không giới hạn (:628-629; InvoiceReconcileOptions.cs:33-34).
- `Còn lại = Thiếu + Lỗi đồng bộ + Lệch tiền − Đã bù`, không âm (:534).
- Ví dụ biên: Cold có 2.500 hóa đơn cần bù, mỗi lô 100 → bù 2.000 (20 lô), Còn lại = 2.500 − 2.000 = 500. Người dùng cần bấm "Đối soát toàn bộ" thêm lượt nữa (hoặc chờ lượt tự động tới hạn 7 ngày) `[SUY RA]` từ code.
- "Đã bù" đếm hóa đơn được ghi thành công; nếu hệ thống hóa đơn trả thiếu thì cảnh báo log và "Đã bù" nhỏ hơn số yêu cầu (:697-700).
- Mỗi lô bù: lấy chi tiết đầy đủ rồi ghi lại bằng đường ghi chung (D.5), chỉ nhận hóa đơn thuộc doanh nghiệp đang đối soát (so `AccountingDomainId`, nếu trống thì dùng `DomainId` phát hành, :743-749). Hóa đơn tồn tại ở doanh nghiệp kế toán khác thì bỏ qua (:729-736).

### D.4 Khi nào "tự động xóa / khôi phục"

`[ĐÃ XÁC MINH]` Không có mã nào trong phạm vi đã đọc **tự xóa** hóa đơn đầu ra do đồng bộ hay đối soát:
- Xóa mềm hóa đơn đầu ra chỉ xảy ra khi **người dùng xóa** ở màn Hóa đơn đầu ra (`IVOutputService.DeleteAsync` → `SoftDeleteAsync`, đặt `IsDeleted = true`) và **chỉ khi chưa ghi sổ**; đã ghi sổ thì lỗi "Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa" (`BE/Services/Invoice/IVOutputService.cs:390-403`; `MessageResources.Others.cs:1054`). Xóa hàng loạt tối đa 200 (:381-388).
- Hóa đơn nguồn bị hủy/đổi trạng thái khác 9 → không còn trong danh sách nguồn → thành **Thừa** (chỉ báo cáo), kế toán không tự mất hóa đơn.
- **Khôi phục** là hành động thủ công (B.4). Đối soát cố ý không bù hóa đơn đã xóa (GetReconcileSnapshotAsync không lọc IsDeleted, comment: "để KHÔNG bù lại (tránh khôi phục ngoài ý muốn)", `IVOutputRepository.cs:1228`).
- **Cảnh báo đường Kafka (đã đọc code, ý nghĩa là suy luận `[SUY RA]`):** lệnh ghi dùng chung `UpsertByInvoiceIdAsync` tìm bản ghi theo `InvoiceId + DomainId` **không lọc `IsDeleted`**, rồi thay thế cả bản ghi bằng bản mới có `IsDeleted` mặc định false (`IVOutputRepository.cs:585-630`). Vì vậy nếu hệ thống hóa đơn điện tử phát lại tin cho hóa đơn đã bị xóa mềm (ví dụ tin cập nhật, tin gửi lại), hóa đơn có thể **hiện lại** ngoài ý muốn. Cần kiểm thử thực tế để khẳng định (xem H).

### D.5 Điều gì được giữ khi ghi lại hóa đơn (đường chung của Kafka, đối soát, đồng bộ tay)

`UpsertByInvoiceIdAsync` (IVOutputRepository.cs:585-630) giữ nguyên từ bản ghi cũ: mã nội bộ `_id`; trạng thái Posted (nếu đã ghi sổ); mã chứng từ + số chứng từ (nếu có); trạng thái ghép mã (`MappingStatus`, `MappingMemo`, `MappingErrorType`, `MappingAutoTried`); mã CQT cấp (nếu tin mới không có mã). Mọi trường khác (người mua, tiền, dòng hàng...) bị thay bằng dữ liệu mới nhất của nguồn. `[ĐÃ XÁC MINH]` Nghĩa là mọi chỉnh sửa tay của kế toán trên các trường khác sẽ bị ghi đè khi hóa đơn được đồng bộ lại.

Ánh xạ trường từ tin sang Hóa đơn đầu ra (InvoiceKafkaConsumerBackground.cs:381-448): Số hóa đơn = InvoiceNumber; Mẫu số = InvoicePattern; Ký hiệu = InvoiceSeries; Tiền hàng = TotalBeforeTax; Tiền thuế = TotalTax; Tổng thanh toán = TotalAfterTax; Tỷ giá = ExchangeRate hoặc 1 nếu trống; Mã CQT = MaCQT (để trống nếu tin không có để không xóa mã cũ).

### D.6 Quy tắc nhận tin Kafka và thử lại

- Chống trùng: nếu hóa đơn đã có và mã tin `KafkaMessageId` trùng thì bỏ, chỉ xác nhận đã xử lý (:212-219).
- Lỗi khi xử lý: ghi bản ghi trạng thái Failed (lần 1) hoặc tăng `SyncRetryCount`; tối đa **5** lần (`MaxKafkaRetry`), đến lần 5 đánh dấu "[DEAD: hết retry]" và vẫn xác nhận để không kẹt hàng đợi. Nếu bản ghi đã Posted thì **không hạ xuống Failed** (:293-374).
- Lỗi trùng khóa `_id` (hóa đơn đã có ở doanh nghiệp kế toán khác): ghi log `INVOICE_EXISTS_IN_OTHER_DOMAIN`, bỏ qua, không thử lại (:244-256).
- Cảnh báo kỹ thuật `[ĐÃ XÁC MINH qua doc]` (`BE/Docs/Nâng-cấp/20260925-nc_tu-dong-doi-soat-hoa-don-kafka.md:69`): việc "thử lại" theo cách chỉ không xác nhận tin có thể không thật sự đọc lại tin, vì tin kế tiếp thành công sẽ xác nhận vị trí lớn hơn. Đây là lý do cần lưới đối soát. Tôi chưa đối chiếu runtime để biết tình trạng đã được sửa hay chưa (code hiện tại vẫn như mô tả).

### D.7 Phía hóa đơn đầu vào qua CQT (để phân biệt)

Tin từ CQT có `InvoiceType`: 0 = mua vào → ghi vào **Hóa đơn đầu vào** (kèm tự gán nhà cung cấp theo MST nếu có, **không tự tạo** nhà cung cấp); 1 = bán ra → chỉ điền mã CQT cho hóa đơn đầu ra có sẵn; khác (ví dụ 2) → bỏ qua (CqtInvoiceKafkaConsumerBackground.cs:214-248,257-272). Hóa đơn đầu vào đã có dòng hàng thì không ghi đè dữ liệu tay của kế toán (:287-322). Trạng thái hóa đơn CQT quy đổi từ `tchat`: 1 Gốc, 2 Bị thay thế, 3 Thay thế, 4 Bị điều chỉnh, 5 Điều chỉnh, 6 Hủy, còn lại Bình thường (:576-588).

---

