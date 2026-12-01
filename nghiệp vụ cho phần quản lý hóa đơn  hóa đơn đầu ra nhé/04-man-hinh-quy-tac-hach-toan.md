# Màn hình: Quy tắc hạch toán và Tự động xử lý

> File này trả lời: từng màn hình/chức năng của phần "Quy tắc hạch toán và Tự động xử lý" để làm gì, ai dùng, thao tác ra sao, có quy tắc và lỗi gì, đã làm thật hay chưa.

### B1. Màn "Quy tắc hạch toán" (danh sách quy tắc)

**1. Mục đích.** Xem, thêm, sửa, xóa các quy tắc hạch toán của hóa đơn đầu ra. Tiêu đề trang: "Quy tắc hạch toán"; mô tả: "Quản lý quy tắc tự động hạch toán cho hóa đơn đầu ra" (`QT/pages/QuyTacHachToanPage.tsx:119-122`).

**2. Ai dùng, khi nào.** Kế toán trưởng/kế toán thiết lập một lần khi bắt đầu dùng, và chỉnh khi đổi cách hạch toán (ví dụ đổi tài khoản doanh thu). Phân quyền theo 4 chức năng: "Làm mới", "Thêm mới", "Sửa", "Xóa" (`PAGE_FEATURES`, dòng 30-35).

**3. Thao tác từng bước.**
1. Mở menu Hóa đơn → Hóa đơn đầu ra → Quy tắc hạch toán. Bảng hiện các quy tắc, mới tạo đứng trước (BE sắp xếp theo ngày tạo giảm dần: `BE/Infrastructure/MongoDb/Repositories/Invoice/IVOutputRuleRepository.cs:57-65`).
2. Gõ vào ô tìm kiếm để lọc. Lưu ý: BE chỉ tìm theo nội dung ô "Diễn giải chứng từ bán hàng" (dòng 144-149), mà ô này hiện không nhập được từ giao diện (xem H) nên tìm kiếm thực tế gần như không có kết quả `[ĐÃ XÁC MINH]`.
3. Bấm **Thêm** (nút `btn_them_moi`) → mở dialog "Thiết lập quy tắc hạch toán" (xem B2) → bấm **Lưu** → toast "Tạo quy tắc hạch toán thành công".
4. Bấm vào dòng hoặc nút bút chì **Sửa** → dialog nạp sẵn giá trị → **Lưu** → toast "Cập nhật quy tắc hạch toán thành công".
5. Rê chuột vào dòng, bấm thùng rác **Xóa** → hộp xác nhận "Xóa quy tắc hạch toán" → toast "Xóa quy tắc hạch toán thành công". Xóa là xóa mềm (BE đánh `IsDeleted`, `IVOutputRuleRepository.cs:88-99`).

**4. Trường dữ liệu trên bảng.**

| Cột hiển thị | Lấy từ | Ghi chú |
|---|---|---|
| Ký hiệu hóa đơn áp dụng | `applyScope`, `applyTemplateNos` | "Tất cả" nếu phạm vi All, ngược lại hiện ký hiệu (dòng 97-102) |
| Mã khách hàng | `commonCustomerCode` | Chỉ có giá trị khi quy tắc hạch toán chung vào 1 khách (dòng 105-107) |
| Hình thức thanh toán | `commonPaymentMethod` | Hiện "Tiền mặt / Chuyển khoản / Chưa thu tiền" hoặc "Theo hóa đơn" (dòng 110-115) |

**5. Trạng thái, quy tắc, điều kiện chặn.** Xem mục E (lỗi nguyên văn). Không có ràng buộc "chỉ một quy tắc": hệ thống cho tạo nhiều quy tắc; quy tắc nào được dùng xem mục D1.

**6. Công thức.** Không có tính tiền ở màn này. Cách chọn quy tắc: mục D1.

**7. Các trường hợp.** Xóa quy tắc đang dùng: chứng từ đã lập không đổi; hóa đơn mới sau đó dùng quy tắc còn lại, hoặc nếu không còn quy tắc nào thì bị lỗi ở chế độ Tự động (mục E).

**8. Liên kết.** Quy tắc được đọc khi: lập chứng từ bán hàng từ hóa đơn; job tự lập chứng từ; tự tạo vật tư hàng hóa mới (mục F).

**Tình trạng triển khai:** chạy thật (CRUD nối BE `api/accounting/v1/invoices/output-rules`, `BE/Controllers/Business/Invoice/IVOutputRuleController.cs:15-85`). Một số ô trong dialog chưa nối hoặc không được lưu (mục H).

---

### B2. Dialog "Thiết lập quy tắc hạch toán" (QuyTacHachToanFormDialog)

Mở từ 2 nơi: trang Quy tắc hạch toán (thêm/sửa) và **chốt chặn mềm** `useHDDRPostingRuleGuard` (mục B4).

**1. Mục đích.** Khai báo một quy tắc: áp dụng cho hóa đơn nào + lấy thông tin gì lên chứng từ. Dòng hướng dẫn xanh đầu dialog: "Hệ thống sẽ dùng các thiết lập trong quy tắc này để tự động điền thông tin lên chứng từ hạch toán." (`QT/dialogs/QuyTacHachToanFormDialog.tsx:1324`).

**2. Ai dùng, khi nào.** Kế toán, lần đầu bật tự động hạch toán hoặc khi lập chứng từ từ hóa đơn mà chưa tick "Không hỏi lại".

**3. Thao tác từng bước.**
1. Chọn **Phạm vi áp dụng**: "Áp dụng cho tất cả hóa đơn" hoặc "Áp dụng cho ký hiệu hóa đơn" + gõ ký hiệu (dòng 1330-1356).
2. Mở từng nhóm trong "Quy tắc lấy thông tin lên chứng từ" (7 nhóm: Mã hàng, Tên hàng, Đơn vị tính, Thông tin chung của chứng từ, Diễn giải, Thông tin chi tiết của chứng từ, Khác; dòng 250-258). Nút ô vuông +/- ở góc là "Mở rộng tất cả/Thu gọn tất cả".
3. Tick "Không hỏi lại mỗi khi lập chứng từ" nếu muốn bỏ qua dialog ở các lần sau (dòng 1404).
4. Bấm **Lưu**. Hủy/X/ESC để đóng không lưu.

**4. Trường dữ liệu quan trọng** (nhãn trên màn → trường BE → ý nghĩa). Nguồn BE: `BE/Infrastructure/MongoDb/Documents/Invoice/IVOutputRuleDocument.cs`; nguồn FE: `QT/utils/ruleConverter.ts:102-165`.

**Nhóm Phạm vi**

| Nhãn | Trường BE | Ý nghĩa |
|---|---|---|
| Áp dụng cho tất cả hóa đơn / ký hiệu hóa đơn | `applyScope` (0 = All, 1 = ByTemplate), `applyTemplateNos` | Xem D1 về cách so khớp |
| Không hỏi lại mỗi khi lập chứng từ | `noAskAgain` | Chốt chặn mềm bỏ qua dialog nếu đã tick |

**Nhóm Mã hàng** (`ItemCodeMethod`, `itemCodeMethod`)

| Nhãn | Trường | Ý nghĩa |
|---|---|---|
| Hệ thống tự động ghép mã | `itemCodeMethod = 0 AutoGenerate` | Tra bảng ghép mã, rồi tự khớp danh mục theo mã/tên (xem D4) |
| Hạch toán chung vào một mã hàng | `itemCodeMethod = 1 CommonCode` + `commonItemId` | Mọi dòng hàng dùng 1 vật tư hàng hóa cố định |
| Lấy mã hàng theo hóa đơn cho một số khách hàng | `itemCodeByCustomer`, `applicableCustomerIds` | Lưu được nhưng **BE chưa dùng khi lập chứng từ** (mục H) |
| Kho ngầm định khi thêm mới mã hàng | `defaultWarehouseId` | Gán kho cho vật tư hàng hóa do hệ thống tự tạo (chế độ Tự động) |

**Nhóm Tên hàng / Đơn vị tính**

| Nhãn | Trường | Ý nghĩa thực tế trong BE |
|---|---|---|
| Tên hàng lấy theo danh mục / theo hóa đơn (áp dụng cho khách hàng) | `itemNameMethod`, `applyItemNameForCustomer` | Lưu được; BE **luôn** lấy tên theo danh mục khi đã ghép mã (`SalesVoucherService.cs:2975-2976`), chưa đọc cờ này |
| Đơn vị tính lấy theo danh mục / theo hóa đơn (áp dụng cho mặt hàng) | `unitMethod`, `applicableItemIds` | `ByCatalog` thì lấy đơn vị danh mục; còn lại lấy đơn vị trên hóa đơn, thiếu thì lấy danh mục (`SalesVoucherService.cs:2981-2991`). Danh sách mặt hàng áp dụng chưa dùng |

**Nhóm Thông tin chung của chứng từ**

| Nhãn | Trường | Ý nghĩa |
|---|---|---|
| Hình thức thanh toán: "Dựa theo hình thức thanh toán của từng hóa đơn" / "Chung một hình thức thanh toán" (Tiền mặt / Chuyển khoản / Chưa thu tiền) | `paymentMethod`, `commonPaymentMethod` (0/1/2) | Xem D3: BE luôn áp `commonPaymentMethod` |
| Riêng với các khách hàng sau thì luôn luôn là hình thức "Chưa thu tiền" | `alwaysUnpaidCustomerIds` | Lưu được; BE chưa dùng khi lập chứng từ (mục H) |
| Mã khách hàng: "Dựa theo khách hàng của từng hóa đơn" / "Hạch toán chung vào một mã khách hàng" | `customerCodeMethod`, `commonCustomerId` | CommonCode: mọi hóa đơn dùng 1 khách cố định |
| Riêng hóa đơn trống MST người mua thì ghi nhận cho KH | `commonCustomerId` (cùng ô) | Xem H: FE và BE hiểu khác nhau |
| Nhân viên bán hàng | `salesEmployeeId` | Gán vào chứng từ |
| Lập kiêm phiếu xuất kho | `createStockVoucher` (0 No / 1 Yes) | Chứng từ hàng hóa có kèm phiếu xuất kho (D2, D5) |

**Nhóm Diễn giải.** Gồm các mẫu câu (ví dụ "Bán hàng {customer} theo hóa đơn số {invoiceNumber}") và token chèn: Tên khách hàng, Ký hiệu hóa đơn, Số hóa đơn, Ngày hóa đơn, Tháng, Năm, Hình thức thanh toán, Nhân viên bán hàng (dòng 183-226). **Không được gửi lên BE** (mục H).

**Nhóm Thông tin chi tiết của chứng từ**

| Nhãn | Trường | Ý nghĩa |
|---|---|---|
| Kho: "Hạch toán vào kho khai báo trong danh mục VTHH" / "Hạch toán chung vào kho" + chọn kho | `warehouseMethod`, `selectedWarehouseId` | Kho của dòng chứng từ (D4) |
| Tài khoản công nợ | `debtAccountId` | **TK Nợ** (thường 131) |
| Tài khoản doanh thu bán hàng | `revenueAccountId` | **TK Có** doanh thu hàng hóa (thường 5111) |
| Tài khoản doanh thu bán dịch vụ | `serviceRevenueAccountId` | **TK Có** doanh thu dịch vụ (thường 5113) |
| Tài khoản thuế GTGT | `taxAccountId` | **TK Có** thuế đầu ra (thường 33311) |
| Tài khoản chiết khấu bán hàng / bán dịch vụ | `salesDiscountAccountId` / `serviceDiscountAccountId` | TK chiết khấu (thường 521) |
| Tài khoản giá vốn | `costAccountId` | **TK Nợ** giá vốn (thường 632), chỉ dùng khi kiêm phiếu xuất |
| Tài khoản kho | `warehouseAccountId` | **TK Có** kho (thường 156), chỉ dùng khi kiêm phiếu xuất |
| Khoản mục chi phí | `costItem` | Gán vào từng dòng chứng từ |
| Đối tượng tập hợp chi phí, Đơn vị | `costObject`, `department` | Lưu được; chưa thấy BE gán vào chứng từ `[CHƯA XÁC MINH]` (đã tìm trong `SalesVoucherService.cs`: không có tham chiếu) |
| Dự án, Mã thống kê, Mục thu/chi | (không có) | Ô bị khóa, ghi "(chưa hỗ trợ)" (dòng 1214-1221) |
| Nhóm ngành nghề | `industryGroupId` | Gán cho dòng chứng từ (dùng tính tờ khai 01/CNKD) và cho vật tư mới tạo |
| Nguồn gốc doanh thu | `revenuePurposeId` | Gán cho từng dòng chứng từ |

Nhóm "Khác": "Cảnh báo khi có chênh lệch giữa chứng từ hạch toán và hóa đơn đầu ra" (Cảnh báo / Không cảnh báo, `warnDifference`) và "Lựa chọn loại chứng từ bán hàng để hạch toán hóa đơn ngoại tệ trên phần mềm" (Bán hàng hóa trong nước / Bán hàng xuất khẩu, `saleVoucherType`).

**5. Trạng thái, quy tắc, điều kiện chặn.**
- Tài khoản phải là **tài khoản chi tiết (lá)**, không phải tài khoản cha. Ô tài khoản chỉ gợi ý tài khoản lá (`QuyTacHachToanFormDialog.tsx:362-367`); khi bấm Lưu, FE kiểm tra 8 ô tài khoản, nếu có tài khoản cha thì **không lưu**, ô tài khoản viền đỏ (`accountParentGuard.ts`, dòng 574-586) `[ĐÃ XÁC MINH]`. Văn bản báo lỗi nằm ở hook `useAccountParentError` `[CHƯA XÁC MINH]` nội dung nguyên văn (không đọc file đó).
- BE chặn khi thiếu giá trị đi kèm (mục E).

**6. Công thức.** Không có.

**7. Các trường hợp.** Quy tắc cũ lưu tài khoản cha: lần sửa kế tiếp bị chặn đến khi chọn lại tài khoản lá (dòng 574 ghi rõ cả quy tắc cũ).

**8. Liên kết.** Danh mục dùng cho ô chọn: Vật tư hàng hóa, Khách hàng, Kho, Nhân viên, Tài khoản, Khoản mục chi phí, Đối tượng tập hợp chi phí, Đơn vị, Nhóm ngành nghề, Nguồn gốc doanh thu. Mỗi ô có nút "+" tạo nhanh danh mục (dòng 553-571).

**Tình trạng triển khai:** chạy thật cho phần lớn ô; một số ô lưu nhưng BE chưa dùng; ô Diễn giải không lưu lên BE; 3 ô "(chưa hỗ trợ)" - xem H.

---

### B3. Tab "Tự động xử lý hóa đơn" (trang Hóa đơn đầu ra)

**1. Mục đích.** Bật/tắt tự động hạch toán, chọn mốc ngày và chế độ, theo dõi hóa đơn nào đã/chưa xử lý (`FE/components/comHDDR.page.TuDongXuLy.tsx`).

**2. Ai dùng, khi nào.** Kế toán trưởng bật lần đầu; kế toán viên theo dõi hằng ngày.

**3. Thao tác từng bước.**
1. Bật công tắc **Hạch toán tự động**. Nếu quy tắc áp dụng chưa tick "Không hỏi lại" (hoặc chưa có quy tắc nào), hiện dialog "Thiết lập quy tắc hạch toán"; Lưu xong mới mở bước 2 (dòng 78-82).
2. Hộp "Thiết lập hạch toán tự động với JDX" mở ra: chọn **Áp dụng cho hóa đơn từ ngày** (bắt buộc) và **Phương thức ghi nhận kết quả** (2 thẻ: "Xác nhận trước khi lưu" / "Tự động ghi nhận kết quả"). Bấm **Lưu** (`components/AutoAccountingSettingDialog.tsx`).
3. Nếu chọn "Tự động ghi nhận kết quả": hiện hộp "Xác nhận các loại hóa đơn không áp dụng"; phải tick "Tôi không phát sinh các loại hóa đơn trên" mới bấm được "Đã hiểu & Tiếp tục bật tự động" (`components/XacNhanLoaiHoaDonKhongApDungDialog.tsx:96-104`).
4. **Chế độ Xác nhận:** màn hiện bảng "Đã xử lý / Có lỗi khi xử lý", nhóm "hóa đơn thiếu mã hoặc thông tin VTHH/KH" (3 dòng: vật tư hàng hóa chưa có mã, khách hàng chưa có mã, hóa đơn không có thông tin khách hàng) và nhóm "hóa đơn sẵn sàng lập chứng từ" (chứng từ bán bán hàng, chứng từ bán dịch vụ, hóa đơn bị thay thế/hủy, hóa đơn điều chỉnh). Bấm **Xác nhận** ở từng dòng để bổ sung mã hoặc lập chứng từ theo lô tối đa 200 hóa đơn (dòng 48-73).
5. **Chế độ Tự động:** màn đổi sang dashboard "Kiểm soát kết quả của JDX" (mục B3.2).

**4. Trường dữ liệu quan trọng.**

| Hiển thị | Nguồn | Nghĩa |
|---|---|---|
| Công tắc Hạch toán tự động | `allowAutoPostingOutputInvoice` (cấu hình kế toán, `GET/PUT /api/accounting/v1/settings`) | Dùng chung với màn Thiết lập → Cấu hình kế toán (`hooks/useAutoPostingInvoiceSetting.ts:3-9`) |
| Áp dụng cho hóa đơn từ ngày | `autoPostingOutputInvoiceFromDate` | Mốc ngày |
| Phương thức ghi nhận kết quả | `outputInvoiceAccountingMode` (0 Confirm, 1 Auto) | Chế độ hiệu lực: mục D6 |

**5. Trạng thái, quy tắc, điều kiện chặn.**
- Không chọn ngày mà bấm Lưu: toast "Vui lòng chọn ngày bắt đầu áp dụng" (`AutoAccountingSettingDialog.tsx:96`).
- Tải cấu hình lỗi: toast "Không thể tải cấu hình hạch toán tự động" (`useAutoPostingInvoiceSetting.ts:96`).
- Chưa tải xong cấu hình mà lưu: "Chưa tải được cấu hình, vui lòng thử lại" (dòng 119).
- Máy chủ trả chế độ khác chế độ vừa chọn: "Máy chủ chưa lưu được phương thức ghi nhận kết quả" (dòng 220).
- Bên BE, job chỉ chạy cho domain có cờ `AllowAutoPostingOutputInvoice = true` **và** có mốc ngày; thiếu mốc thì bỏ qua chu kỳ (`BE/Background/IVOutputMappingJob.cs:209-225`).

**6. Công thức/cách đếm.** Xem D7.

**7. Các trường hợp.** Đổi từ Tự động về Xác nhận: dashboard biến mất, quay lại bố cục Xác nhận. Tắt công tắc: tắt ngay không cần xác nhận (dòng 80-81).

**8. Liên kết.** Dùng chung cấu hình với "Cấu hình kế toán"; nút số liệu chuyển sang tab "Danh sách hóa đơn" kèm bộ lọc (`onNavigateToList`).

**Tình trạng triển khai:** chạy thật (`AUTO_POSTING_SETTING_LOCAL_MODE = false`, `hooks/autoPostingSettingMode.ts:10`, nghĩa là lưu lên máy chủ, không lưu tạm trình duyệt).

#### B3.2. Dashboard "Kiểm soát kết quả" (chế độ Tự động)

Thành phần `FE/components/comHDDR.page.TuDongXuLy.KiemSoatKetQua.tsx`; chi tiết `FE/dialogs/KetQuaTuDongChiTietDialog.tsx`.

Thanh tiến độ "Kết quả xử lý trong 30 ngày gần nhất" có 4 màu:

| Màu | Nhãn | Nghĩa | Nguồn số |
|---|---|---|---|
| Xanh lá | đã hoàn thành | Số chứng từ đã lập + hóa đơn thay thế/hủy + hóa đơn điều chỉnh trong 30 ngày | `IVOutputService.cs:852-863` |
| Xanh dương | đang xử lý | Hóa đơn chưa xử lý (NotMapped/Processing), chưa có chứng từ, ngày hóa đơn từ mốc áp dụng | `IVOutputRepository.cs:1082-1105` |
| Đỏ | lỗi khi xử lý | Hóa đơn ở trạng thái Failed hiện còn | `IVOutputRepository.cs:1139-1150` |
| Cam | không xử lý | Hóa đơn chưa xử lý nhưng **ngày hóa đơn trước mốc áp dụng** (tooltip: "Hóa đơn có ngày trước mốc áp dụng hạch toán tự động") | `IVOutputRepository.cs:1105-1115` |

Phần "Chi tiết kết quả xử lý" có 3 khối:
1. **Cần kiểm tra lại** ("Có lỗi khi xử lý (tính đến thời điểm hiện tại)"): 4 dòng lỗi (mục E1) kèm gợi ý. Bấm số để mở danh sách lỗi.
2. **Hoàn thành - Kết quả tạo/chọn N mã**: vật tư hàng hóa và khách hàng "đã tạo mới hoặc chọn mã có sẵn".
3. **Hoàn thành - Kết quả tạo N chứng từ**: chứng từ bán hàng, chứng từ bán dịch vụ, hóa đơn (bị thay thế, bị hủy...), hóa đơn điều chỉnh.

Dialog chi tiết: bảng có cột tùy loại. Với danh sách lỗi: Số hóa đơn, Ngày, Khách hàng, (Số chứng từ nếu lỗi ghi sổ), Lý do lỗi. Với danh sách mã: chọn nhiều dòng rồi **Xóa** bản ghi ghép mã (có tùy chọn xóa mã tự tạo; mã đã phát sinh được giữ lại, toast "N mã tự tạo được giữ lại do đã phát sinh hoặc còn được dùng"). Với danh sách chứng từ bán hàng/dịch vụ: chọn nhiều rồi **Bỏ ghi** hoặc **Xóa** (chứng từ đã ghi sổ không bị xóa). Xem E.

---

### B4. Chốt chặn mềm `useHDDRPostingRuleGuard`

**Mục đích.** Trước khi lập chứng từ từ hóa đơn hoặc bật tự động hạch toán, bảo đảm có quy tắc (`FE/hooks/useHDDRPostingRuleGuard.tsx:1-15`).

**Cách chạy** `[ĐÃ XÁC MINH]` (dòng 39-65):
1. Gọi `GET /output-rules/nearest` (kèm mẫu số hóa đơn nếu có).
2. Quy tắc đã tick "Không hỏi lại mỗi khi lập chứng từ" → chạy tiếp việc đang làm.
3. Chưa tick, hoặc chưa có quy tắc → mở dialog "Thiết lập quy tắc hạch toán". **Lưu** (POST nếu chưa có, PUT nếu đã có) rồi mới chạy việc đang chờ. Hủy/ESC/X hủy việc đang chờ.
4. Lỗi gọi API kiểm tra **không** chặn thao tác (chạy tiếp).

Được gọi ở: nút lập chứng từ từ danh sách hóa đơn (`comHDDR.page.DanhSach.tsx:583-613`) và tab Tự động xử lý (dòng 53-56, 80).

Hệ quả `[SUY RA]`: tick "Không hỏi lại" không đảm bảo quy tắc **đủ** tài khoản; thiếu tài khoản vẫn sẽ lỗi ở bước lập/ghi sổ (mục E).

---
