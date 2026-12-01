# 03 - Quy tắc hạch toán và Tự động xử lý hóa đơn đầu ra

Phạm vi file này: (1) màn **Quy tắc hạch toán** của Hóa đơn đầu ra; (2) tab **Tự động xử lý hóa đơn** (chế độ Xác nhận / Tự động, dashboard "Kiểm soát kết quả"); (3) đường đi từ hóa đơn đầu ra đến chứng từ bán hàng và sổ cái.

Quy ước đường dẫn viết tắt:
- `FE` = `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra`
- `BE` = `accounting-be/KetoanApi`
- `QT` = `FE/quy-tac-hach-toan`

Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[SUY RA]` suy từ code liên quan; `[CHƯA XÁC MINH]` chưa tìm thấy bằng chứng.

---

## A. Tổng quan phần này

Hóa đơn điện tử đầu ra (HĐĐR) được đồng bộ vào phần mềm. Kế toán không muốn gõ lại hóa đơn thành chứng từ bán hàng, nên phần mềm tự lập chứng từ. Để lập đúng, phần mềm cần biết: **lấy mã hàng/khách hàng nào, hạch toán vào tài khoản nào, thanh toán kiểu gì**. Tập các lựa chọn này gọi là **Quy tắc hạch toán**.

Ví dụ đời thường: chị Lan là kế toán công ty bán đồ gỗ. Chị khai một lần "mọi hóa đơn bán hàng ghi Nợ 131, Có 5111, thuế Có 33311". Từ đó mỗi hóa đơn mới về, phần mềm tự ghi theo đúng khuôn này.

Khái niệm chính:

| Khái niệm | Hiểu đơn giản |
|---|---|
| Quy tắc hạch toán (IVOutputRule) | "Khuôn" điền sẵn chứng từ: mã hàng, mã khách, kho, tài khoản Nợ/Có, thanh toán. Lưu trong bảng `accounting_iv_output_rule`. |
| Tự động hạch toán | Công tắc bật/tắt việc phần mềm tự đọc hóa đơn và lập chứng từ. |
| Chế độ Xác nhận (Confirm) | Thiếu mã hàng/khách thì **dừng**, chờ người dùng bổ sung. |
| Chế độ Tự động (Auto) | Thiếu mã thì **tự tạo hoặc ghép**, lập chứng từ rồi **ghi sổ luôn**. |
| Kiểm soát kết quả | Bảng theo dõi kết quả 30 ngày gần nhất (chỉ hiện khi chế độ Tự động đang bật). |
| Mốc "Áp dụng cho hóa đơn từ ngày" | Hóa đơn có ngày trước mốc này bị bỏ qua (hiện là "không xử lý"). |

Vị trí menu: Hóa đơn → nhóm "Hóa đơn đầu ra" → "Quy tắc hạch toán" (`layout/NavMenuKetoan.tsx:281`, route `hoa-don/quy-tac-hach-toan` tại `routes/routeConfig.tsx:1652`) `[ĐÃ XÁC MINH]`. Tab "Tự động xử lý hóa đơn" nằm trong trang "Hóa đơn đầu ra" (3 tab: Danh sách hóa đơn / Tự động xử lý hóa đơn / Đối soát hóa đơn, `FE/pages/HoaDonDauRaPage.tsx:3`).

---

## B. Mô tả màn hình/chức năng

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

## C. Luồng nghiệp vụ

### C1. Kịch bản có số liệu

Công ty đồ gỗ của chị Lan bật tự động hạch toán ngày 01/11/2026, chế độ **Tự động**, mốc áp dụng 01/11/2026.

Quy tắc đã khai: phạm vi "Tất cả hóa đơn"; mã hàng "Hệ thống tự động ghép mã"; mã khách "Dựa theo khách hàng của từng hóa đơn"; TK công nợ 131; TK doanh thu bán hàng 5111; TK doanh thu bán dịch vụ 5113; TK thuế GTGT 33311; TK chiết khấu 5211; TK giá vốn 632; TK kho 156; "Lập kiêm phiếu xuất kho" tick.

Hóa đơn về ngày 05/11/2026 (mẫu số 1, ký hiệu C26TAA, số 123), khách "Công ty TNHH ABC" MST 0101234567 (chưa có trong danh mục):

| Dòng | Hàng | SL | Đơn giá | Thành tiền | Thuế suất | Tiền thuế |
|---|---|---|---|---|---|---|
| 1 | Bàn làm việc | 2 | 1.500.000 | 3.000.000 | 10% | 300.000 |
| 2 | Ghế xoay | 4 | 500.000 | 2.000.000 | 8% | 160.000 |

Cộng: tiền hàng 5.000.000; thuế 460.000; tổng thanh toán 5.460.000.

Job nền chạy chu kỳ 5 phút: ghép/tạo khách hàng và 2 vật tư, lập chứng từ, ghi sổ. Kết quả trên dashboard: +1 khách hàng "tạo mới", +2 vật tư "tạo mới", +1 chứng từ bán hàng. Bút toán: xem D2.

### C2. Sơ đồ swimlane - Tự động hạch toán một hóa đơn (chế độ Tự động)

```mermaid
flowchart LR
  subgraph KT["Kế toán"]
    A1["(1) Khai quy tắc hạch toán, bật Tự động, chọn mốc ngày"]
    A9["(9) Xem Kiểm soát kết quả, sửa lỗi nếu có"]
  end
  subgraph HT["Hệ thống"]
    B2["(2) Job quét hóa đơn NotMapped từ mốc ngày"]
    B3{"(3) Hóa đơn thay thế, hủy, điều chỉnh?"}
    B4["(4) Tự ghép hoặc tạo khách hàng và vật tư"]
    B5["(5) Dựng chứng từ theo quy tắc gần nhất"]
    B6{"(6) Đủ TK Nợ, Có, thuế?"}
    B7["(7) Lập chứng từ và ghi sổ"]
    B8["(8) Ghi nhật ký kết quả, cập nhật trạng thái hóa đơn"]
    B10["Không lập chứng từ, ghi chú Mapped"]
    B11["Failed, ghi lý do"]
  end
  A1 --> B2
  B2 --> B3
  B3 -->|Có| B10
  B3 -->|Không| B4
  B4 -->|Thành công| B5
  B4 -->|Thất bại| B11
  B5 --> B6
  B6 -->|Có| B7
  B6 -->|Không| B11
  B7 --> B8
  B10 --> B8
  B11 --> B8
  B8 --> A9
  A9 -.->|Sửa quy tắc, đặt lại| B2
```

| STT | Làn | Hành động/màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Kế toán | Khai quy tắc; bật công tắc; chọn mốc ngày + chế độ Tự động; tick cam kết | Cấu hình lưu vào cấu hình kế toán | `QuyTacHachToanFormDialog.tsx`, `AutoAccountingSettingDialog.tsx:96-103` |
| 2 | Hệ thống | Job `IVOutputMappingJob` mỗi `IntervalSeconds` (mặc định 300 giây, tối thiểu 10); quét hóa đơn NotMapped, chưa có chứng từ, `InvoiceDate >=` mốc ngày, xếp theo ngày hóa đơn; chế độ Tự động thêm hóa đơn Failed do thiếu mã (thử đúng 1 lần) | Danh sách xử lý | `IVOutputMappingJob.cs:83-93, 242-256`; `IVOutputRepository.cs:883-909, 998-1019` |
| 3 | Hệ thống | Kiểm tra trạng thái hóa đơn | Thay thế/hủy: không lập (D8); điều chỉnh: giữ chứng từ gốc | `SalesVoucherService.cs:1591-1667` |
| 4 | Hệ thống | `EnsureMappingsAsync`: nếu rule không "chung 1 mã" thì ghép/tạo khách hàng và từng vật tư | Bảng ghép mã + nhật ký NewCustomer/MatchedCustomer/NewItem/MatchedItem | `IVOutputAutoMappingService.cs:61-101` |
| 5 | Hệ thống | `BuildVoucherDefaultFromIVOutputAsync` dựng chứng từ nháp theo quy tắc | Mỗi dòng có TK Nợ/Có/thuế... | `SalesVoucherService.cs:1094-1140` |
| 6 | Hệ thống | `ValidateMappingComplete` + `ValidateAccountsForAutoAsync` | Đủ thì đi tiếp, thiếu thì Failed (mục E) | `SalesVoucherService.cs:1307-1320, 1429-1441, 1673-1691` |
| 7 | Hệ thống | Cấp số chứng từ nguyên tử, tạo chứng từ, ghi sổ | Chứng từ + bút toán sổ cái | `SalesVoucherService.cs:1325-1371` |
| 8 | Hệ thống | Cập nhật trạng thái hóa đơn (Mapped/Failed) và ghi 1 dòng nhật ký | Số liệu dashboard | `IVOutputMappingJob.cs:281-283`; `SalesVoucherService.cs:1399-1405` |
| 9 | Kế toán | Mở dashboard, bấm số lỗi, sửa nguyên nhân, đặt lại hóa đơn | Job xử lý lại | Mục E |

### C3. Sơ đồ - Chế độ Xác nhận (người dùng duyệt)

```mermaid
flowchart LR
  subgraph KT["Kế toán"]
    A1["(1) Mở tab Tự động xử lý hóa đơn"]
    A3["(3) Xác nhận mã VTHH, khách hàng mới"]
    A5["(5) Xác nhận lập chứng từ theo lô"]
  end
  subgraph HT["Hệ thống"]
    B2["(2) Đếm hóa đơn thiếu mã và hóa đơn sẵn sàng"]
    B4["(4) Đặt lại hóa đơn Failed thiếu mã về NotMapped"]
    B6["(6) Lập chứng từ, ghi sổ tốt nhất có thể"]
  end
  A1 --> B2
  B2 --> A3
  A3 --> B4
  B4 --> A5
  A5 --> B6
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Kế toán | Mở tab | Thấy 2 nhóm số liệu | `comHDDR.page.TuDongXuLy.tsx:58-73` |
| 2 | Hệ thống | `GetSummaryAsync` tính số VTHH/KH chưa ghép, số sẵn sàng | Hiển thị | `IVOutputService.cs:564-618` |
| 3 | Kế toán | Bấm **Xác nhận** ở dòng "vật tư hàng hóa chưa có mã"/"khách hàng chưa có mã" | Mở hộp xác nhận mã mới | `comHDDR.page.TuDongXuLy.tsx:59-60` |
| 4 | Hệ thống | `reset-failed-mapping` | Hóa đơn Failed do thiếu mã nay đủ mã về NotMapped | `IVOutputController.cs:215-224` |
| 5 | Kế toán | Bấm **Xác nhận** ở dòng "chứng từ bán bán hàng/dịch vụ/..." | Dialog full màn lập chứng từ, tối đa 200 hóa đơn/lô | dòng 48-50, 69-72 |
| 6 | Hệ thống | `create-vouchers` hoặc form chứng từ | Chứng từ lập (xem D6 về hành vi job ở chế độ này) | `SalesVoucherService.cs:1451-1580` |

---

## D. Công thức và quy tắc tính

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

## E. Trường hợp đặc biệt và thông báo lỗi

### E1. Bốn loại lỗi của hóa đơn (hiện ở "Cần kiểm tra lại")

Nhãn trên màn (`KiemSoatKetQua.tsx:75-105`) và cách sửa:

| Loại (mã) | Nhãn trên màn | Gợi ý trên màn | Nguyên nhân thường gặp | Cách sửa |
|---|---|---|---|---|
| NoDetail (1) | hóa đơn không có dòng chi tiết | "Cần xóa và đồng bộ lại hóa đơn để tiếp tục xử lý" | Hóa đơn đồng bộ về thiếu dòng hàng | Xóa hóa đơn rồi đồng bộ lại theo gợi ý |
| MissingMapping (2) | hóa đơn thiếu mã VTHH/khách hàng | "Bấm vào số lượng để kiểm tra nguyên nhân và xử lý" | Xem E2 | Bổ sung mã ở Bảng ghép mã, hoặc sửa tên/MST; rồi đặt lại |
| VoucherCreateFailed (3) | hóa đơn gặp lỗi khi tạo chứng từ | như trên | Thiếu quy tắc/tài khoản, không cấp được số chứng từ | Bổ sung quy tắc, rồi đặt lại |
| PostFailed (4) | hóa đơn gặp lỗi khi ghi sổ chứng từ | như trên | Chứng từ đã lập nhưng ghi sổ lỗi (kỳ khóa, thiếu kho...) | Mở chứng từ (cột "Số chứng từ" có liên kết), sửa, ghi sổ tay |

Hóa đơn Failed cũ chưa có loại lỗi được tính là MissingMapping (`IVOutputRepository.cs:1091-1094`).

Đặt lại để job xử lý lại: nút/đường API `reset-mapping` (1 hoặc nhiều hóa đơn, bỏ qua hóa đơn đang có chứng từ), hoặc `reset-failed-mapping` (tự chạy sau khi xác nhận mã mới). Trong chế độ Tự động, `reset-mapping` xóa cờ "đã thử" (`MappingAutoTried`) để được thử lại (`IVOutputDocument.cs:225-230`). Người dùng cũng có thể bấm lập chứng từ thẳng ở danh sách hóa đơn: endpoint `create-vouchers` nhận cả hóa đơn Failed (`SalesVoucherService.cs:1504-1509`).

### E2. Lý do lỗi nguyên văn (cột "Lý do lỗi", trường `memo`)

Do job tự động ghi (chép nguyên văn từ code):

| Tình huống | Thông báo | Nguồn |
|---|---|---|
| Hóa đơn bị xóa/không có | "Hóa đơn đầu ra không tồn tại hoặc đã bị xóa" | `SalesVoucherService.cs:1244` |
| Không có dòng | "Hóa đơn không có dòng chi tiết" | dòng 1275 |
| Thiếu cả tên và MST khách | "Hóa đơn không có tên khách hàng và mã số thuế — không thể tự tạo khách hàng" | `IVOutputAutoMappingService.cs:121` |
| Có MST chưa có trong danh mục, không tên | "Hóa đơn không có tên khách hàng (MST {MST} chưa có trong danh mục) — không thể tự tạo khách hàng" | dòng 138 |
| Dòng thiếu tên hàng | "Dòng {n} không có tên hàng hóa — không thể tự tạo vật tư hàng hóa" | dòng 234 |
| Không sinh được mã khách | "Không sinh được mã khách hàng tự động: {lý do}" | dòng 143 |
| Không sinh được mã vật tư | "Không sinh được mã vật tư hàng hóa tự động: {lý do}" | dòng 258 |
| Lỗi không lường | "Lỗi khi tự tạo/ghép mã khách hàng, vật tư: {lỗi}" | dòng 98 |
| Chưa ghép khách | "Chưa liên kết khách hàng (MST: {MST hoặc -})" | `SalesVoucherService.cs:1678` |
| Chưa ghép vật tư | "Chưa liên kết vật tư dòng {n} (Tên hàng: {tên hoặc -})" | dòng 1686 |
| Không có quy tắc nào khớp, thiếu TK | "Chưa có quy tắc hạch toán áp dụng cho hóa đơn (mẫu số {mẫu số hoặc -}) — thiếu {danh sách}" | dòng 1439 |
| Quy tắc thiếu TK | "Quy tắc hạch toán thiếu {danh sách}" | dòng 1440 |
| Không cấp được số chứng từ | "Không lấy được số chứng từ tự động: {lý do}" | dòng 1329 |
| Tạo chứng từ thất bại | thông báo của bước tạo, hoặc "Tạo chứng từ bán hàng thất bại" | dòng 1344 |
| Ghi sổ thất bại | "Đã lập chứng từ {số} nhưng ghi sổ thất bại: {lỗi}" | dòng 1370 |
| Ghi sổ thất bại (chế độ Xác nhận, không làm hỏng) | "Đã lập chứng từ bán hàng {số} nhưng ghi sổ tự động thất bại: {lỗi}. Vui lòng Ghi sổ thủ công." | dòng 1390 |
| Lỗi hệ thống 1 hóa đơn | "Lỗi hệ thống khi lập chứng từ: {lỗi}" | `IVOutputMappingJob.cs:314` |
| Thành công | "Đã lập và ghi sổ chứng từ bán hàng {số}" hoặc "Đã lập chứng từ bán hàng {số}" | dòng 1375-1377 |

Danh sách `{danh sách}` thiếu tài khoản gồm một hoặc nhiều mục, ngăn bởi ", ": "TK công nợ phải thu (Nợ)", "TK doanh thu (Có)", "TK thuế GTGT đầu ra" (dòng 1432-1434). Điều kiện: bất kỳ dòng nào thiếu TK Nợ; thiếu TK Có; hoặc có tiền thuế khác 0 mà thiếu TK thuế.

Ví dụ biên: dòng thuế suất 0% (tiền thuế 0) không cần TK thuế nên không bị báo thiếu TK thuế. Dòng KCT/không kê khai: cũng tiền thuế 0. Còn nếu thuế 8% mà quy tắc chưa chọn TK thuế GTGT thì lỗi "Quy tắc hạch toán thiếu TK thuế GTGT đầu ra".

Cách sửa lỗi quy tắc: vào Quy tắc hạch toán (hoặc dialog khi bấm lập), chọn tài khoản còn thiếu (tài khoản lá), Lưu; sau đó đặt lại hóa đơn như E1. Lưu ý quy tắc **mới nhất khớp** mới được dùng (D1): nếu có nhiều quy tắc, sửa đúng quy tắc đang thắng.

### E3. Thông báo khi ghi sổ (từ Sổ cái, `Share/Resources/MessageResources/MessageResources.Ledger.cs:23-39`)

| Mã | Nguyên văn |
|---|---|
| `LEDGER_DEBIT_ACCOUNT_REQUIRED` | "{0} chưa chọn tài khoản Nợ." |
| `LEDGER_CREDIT_ACCOUNT_REQUIRED` | "{0} chưa chọn tài khoản Có." |
| `LEDGER_TAX_ACCOUNT_REQUIRED` | "{0} có thuế GTGT nhưng chưa chọn tài khoản thuế." |
| `LEDGER_WAREHOUSE_REQUIRED` | "{0} chưa chọn kho." |
| `LEDGER_COST_ACCOUNT_REQUIRED` | "{0} chưa chọn tài khoản giá vốn." |
| `LEDGER_INVENTORY_ACCOUNT_REQUIRED` | "{0} chưa chọn tài khoản kho." |
| Tóm tắt (ví dụ) | "Không thể ghi sổ: có {0} dòng chưa chọn tài khoản Nợ: {1}." / "Không thể ghi sổ: chứng từ kiêm phiếu xuất có {0} dòng hàng chưa chọn tài khoản giá vốn: {1}." |

### E4. Lỗi khi lưu quy tắc (BE, `IVOutputRuleRequestValidator.cs`)

| Điều kiện | Thông báo nguyên văn |
|---|---|
| Phạm vi "theo ký hiệu" mà không có ký hiệu | "Phải chọn ít nhất một ký hiệu hóa đơn khi phạm vi là 'Chỉ cho ký hiệu'" |
| Mã hàng "Hạch toán chung" mà không chọn mã | "Phải chọn mã hàng khi cách lấy mã hàng là 'Hạch toán chung 1 mã'" |
| Tick "theo hóa đơn cho một số khách hàng" mà không chọn khách | "Phải chọn ít nhất một khách hàng khi bật 'Lấy mã hàng theo khách hàng'" |
| Mã khách "Hạch toán chung" mà không chọn khách | "Phải chọn mã khách hàng khi cách lấy là 'Hạch toán chung 1 mã'" |
| Kho "Hạch toán chung" mà không chọn kho | "Phải chọn kho khi cách hạch toán là 'Hạch toán chung kho'" |
| Sửa/xóa quy tắc không tồn tại | "Không tìm thấy quy tắc hóa đơn đầu ra" (`ACCOUNTING_IV_OUTPUT_RULE_NOT_FOUND`, `MessageResources.Supplement.cs:91`) |

Lỗi máy chủ hiện trong hộp "Thông báo từ hệ thống"; mất kết nối: "Lỗi kết nối máy chủ" (`useQuyTacHachToan.form.ts:44`); không rõ: "Lỗi không xác định từ máy chủ" (dòng 103). Không đọc được dữ liệu cục bộ của dialog: toast "Không đọc được dữ liệu quy tắc".

Chú ý một bẫy `[ĐÃ XÁC MINH]`: chọn "Hạch toán chung vào một mã khách hàng" nhưng không chọn khách ở ô "Riêng hóa đơn trống MST người mua thì ghi nhận cho KH" → BE từ chối với thông báo "Phải chọn mã khách hàng khi cách lấy là 'Hạch toán chung 1 mã'", vì ô "mã khách hàng chung" và ô "hóa đơn trống MST" là cùng một trường dữ liệu (`commonCustomerId`, `ruleConverter.ts:132`).

### E5. Ngoại lệ khác

| Tình huống | Hành vi | Nguồn |
|---|---|---|
| Hai người/hai job cùng xử lý 1 hóa đơn | Claim nguyên tử NotMapped → Processing, người đến sau bị bỏ qua | `IVOutputRepository.cs:911-964` |
| Tổ chức chưa bật cờ hoặc thiếu mốc ngày | Job bỏ qua, ghi log | `IVOutputMappingJob.cs:209-225` |
| Hóa đơn trước mốc ngày | Không xử lý (màu cam), job không quét | `IVOutputRepository.cs:898-901` |
| Dữ liệu cũ thiếu trạng thái mapping | Coi như chưa mapping | `IVOutputRepository.cs:889-893` |
| Hóa đơn đã có chứng từ nhưng trạng thái cũ | Job chuyển về Mapped ("backfill") | `IVOutputMappingJob.cs:227-235` |
| Chứng từ tự lập bị xóa (chưa ghi sổ) | Hóa đơn được giải phóng, job/người dùng lập lại | `SalesVoucherService.cs:859-871` |
| Xóa bản ghi ghép mã đã sinh từ nhật ký | Nhật ký bị ẩn (`IsMappingRemoved`), hóa đơn "sẽ được ghi nhận lại" | `IVOutputAutoResultLogDocument.cs:86-92`; `KetQuaTuDongChiTietDialog.tsx:209` |
| Xóa chứng từ đã ghi sổ từ dashboard | Không xóa; toast "N chứng từ không xóa được (đã ghi sổ hoặc không tồn tại)" - cần "Bỏ ghi" trước | `KetQuaTuDongChiTietDialog.tsx:247, 498` |
| Bỏ ghi hàng loạt | "Bỏ ghi sổ N chứng từ đã chọn? Bút toán đã sinh sẽ được gỡ; chứng từ chưa ghi sổ được bỏ qua." | dòng 498 |
| Xóa chứng từ từ dashboard | "Xóa N chứng từ đã chọn và reset mapping các hóa đơn đầu ra liên quan để hệ thống lập lại chứng từ? Chứng từ đã ghi sổ sẽ không bị xóa." | dòng 508 |
| Lập tay quá 1.000 hóa đơn | "Mỗi lần chỉ được lập tối đa 1.000 chứng từ." | `MessageResources.Supplement.cs:77` |
| Chứng từ đã gắn hóa đơn bán hàng đã ghi sổ/phát hành | Chặn xóa chứng từ (`SalesVoucherInvoiceLocked`) | `SalesVoucherInvoiceLinker.cs:44-57` (thông báo nguyên văn `[CHƯA XÁC MINH]`) |
| Phân quyền | Trang quy tắc có 4 quyền: Làm mới, Thêm mới, Sửa, Xóa | `QuyTacHachToanPage.tsx:30-35` |
| Hóa đơn chọn nhóm ngành nghề cha | Không cho chọn, giữ giá trị cũ: "Không thể chọn nhóm ngành nghề cha, vui lòng chọn nhóm con" | `shared/constants/combobox-columns.constants.ts:88` |
| Nhật ký quá 30 ngày | Mongo tự xóa, số "đã hoàn thành" giảm theo thời gian | `IVOutputAutoResultLogDocument.cs:9-12` |

---

## F. Liên kết với màn/module khác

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

## G. Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| HĐĐR | Hóa đơn đầu ra (hóa đơn công ty bán hàng xuất cho khách) |
| Quy tắc hạch toán | Khuôn điền sẵn thông tin chứng từ từ hóa đơn |
| Phạm vi áp dụng | Quy tắc dùng cho mọi hóa đơn hay chỉ một ký hiệu |
| Ký hiệu hóa đơn (trên màn quy tắc) | Thực chất là mẫu số hóa đơn (`InvoiceTemplateNo`), không phải seri |
| TK Nợ / TK Có | Tài khoản bên Nợ / bên Có của bút toán |
| TK công nợ | Tài khoản phải thu khách hàng, thường 131 |
| TK doanh thu | 5111 bán hàng hóa, 5113 bán dịch vụ (ví dụ phổ biến) |
| TK thuế GTGT đầu ra | Thường 33311 |
| TK giá vốn / TK kho | 632 / 156 (ví dụ phổ biến) |
| Ghi sổ | Đẩy chứng từ vào sổ cái và các sổ chi tiết; chưa ghi sổ thì chưa ảnh hưởng số liệu |
| Bảng ghép mã | Bảng nối "tên/mã trên hóa đơn" với "mã trong danh mục" |
| VTHH | Vật tư hàng hóa |
| Chế độ Xác nhận (Confirm) | Thiếu mã thì dừng, chờ người dùng |
| Chế độ Tự động (Auto) | Tự tạo/ghép mã, lập và ghi sổ |
| Mốc áp dụng | Ngày bắt đầu hóa đơn được xử lý tự động |
| NotMapped / Processing / Mapped / Failed | Chưa xử lý / Đang xử lý / Đã xong (hoặc không cần lập) / Thất bại (`InvoiceEnums.cs:92-105`) |
| Claim | Giành quyền xử lý hóa đơn nguyên tử để tránh lập trùng |
| Kiêm phiếu xuất kho | Chứng từ bán hàng đồng thời là phiếu xuất kho (`CheckOutward`) |
| JDX | Tên "trợ lý hạch toán" hiển thị trên giao diện (`AUTO_ACCOUNTING_NAME`) |

---

## H. Điểm lệch, chưa làm, câu hỏi mở

### H1. Điểm lệch giữa giao diện và BE (quan trọng, đã xác minh)

1. **Diễn giải không được lưu.** Dialog có nhóm "Diễn giải" với mẫu câu và token, nhưng chỉ lưu tạm trình duyệt. Khi lưu, `saleVoucherDescription: null`, `defaultCustomerCode: null` (`ruleConverter.ts:133, 136`), và khi nạp lại `dienGiai: { templates: {} }` (dòng 220). BE chỉ lấy `SaleVoucherDescription` làm diễn giải mặc định (`SalesVoucherService.cs:3135`); các trường `receiptDescription`, `stockOutDescription` có trong BE nhưng FE không gửi. Hệ quả: người dùng cấu hình diễn giải xong không có tác dụng trên chứng từ tự lập, và ô tìm kiếm của trang quy tắc (tìm theo diễn giải) không tìm được gì.
2. **Sửa không xóa được giá trị.** BE cập nhật theo kiểu "có truyền mới ghi" (`if (request.X != null)`, `IVOutputRuleService.cs:188-270`). FE gửi `null` khi ô trống (ví dụ bỏ chọn TK thuế). Kết quả: bỏ chọn một tài khoản/kho/nhân viên rồi lưu **không xóa** được giá trị cũ ở BE (ngoại lệ: nhóm ngành nghề và nguồn gốc doanh thu gửi chuỗi rỗng để xóa, `ruleConverter.ts:157, 161`; danh sách khách/mặt hàng gửi `null` khi rỗng nên cũng không xóa được) `[SUY RA từ 2 đoạn code, chưa chạy thử]`.
3. **Hình thức thanh toán "theo từng hóa đơn" không có tác dụng.** `ApplyRuleSettingsToDefault` luôn áp `commonPaymentMethod` (mặc định Tiền mặt), không đọc `paymentMethod` (D3). Danh sách "khách hàng luôn Chưa thu tiền" (`alwaysUnpaidCustomerIds`) cũng chưa được đọc ở BE (chỉ có trong document, service CRUD, DTO; tìm trong `BE/Services` không thấy dùng khi dựng chứng từ).
4. **Ô "Riêng hóa đơn trống MST người mua thì ghi nhận cho KH" hiểu khác nhau.** Nhãn FE cho biết chỉ áp dụng khi hóa đơn trống MST. BE chỉ có một mã khách chung `commonCustomerId` và áp cho **mọi** hóa đơn khi chọn "Hạch toán chung vào một mã khách hàng"; không có nhánh "chỉ khi MST trống" (`SalesVoucherService.cs:2759`). Ngoài ra, chọn khách ở ô này mà đang ở "Dựa theo khách hàng của từng hóa đơn" thì giá trị được lưu nhưng không dùng.
5. **Nhiều cờ của quy tắc chưa được BE dùng khi lập chứng từ** (tìm bằng tên trường trong `BE/Services`, chỉ thấy ở lớp CRUD): `itemNameMethod`/`applyItemNameForCustomer` (BE luôn lấy tên danh mục), `itemCodeByCustomer`/`applicableCustomerIds`, `applicableItemIds`, `costObject`, `department`, `warnDifference` (chỉ chép sang bản nháp, chưa thấy nơi cảnh báo), `noAskAgain` (chỉ FE dùng).
6. **Quy tắc theo "ký hiệu hóa đơn" thực chất theo mẫu số.** Xem D1.
7. **Lưu ý "hóa đơn liên năm" không có logic.** Dialog nói chương trình tự áp dụng ký hiệu các năm khác; repository chỉ so khớp tuyệt đối.
8. **Mặc định loại chứng từ ngoại tệ.** Dialog FE mặc định "Bán hàng xuất khẩu" (`DEFAULT_DETAIL.saleVoucherType: 'export'`, dòng 152) còn BE mặc định `Domestic` (`IVOutputRuleDocument.cs:245`). Quy tắc tạo mới từ dialog sẽ lưu Xuất khẩu nếu người dùng không đổi.
9. **Chế độ Xác nhận vẫn có thể tự lập chứng từ.** Xem D6; câu chữ giao diện "cần xác nhận trước khi lưu" chưa khớp hoàn toàn.
10. **Tài liệu cũ lỗi thời.** Nhận xét đầu `QuyTacHachToanFormDialog.tsx:5-6` ghi "Chưa có API BE... lưu tạm localStorage", nhưng API quy tắc đã chạy; localStorage nay chỉ là bộ nhớ đệm của form. Tài liệu `accounting-be/KetoanApi/Docs/Nâng-cấp/20260924-nc_tu-dong-ghi-so-iv-output.md:73-77` nói FE không có ô "Lập kiêm phiếu xuất kho" và converter ép `No`; hiện code đã có ô (dòng 1006) và đã ánh xạ (`ruleConverter.ts:134, 198`).
11. **Cấu hình `BatchSize`.** Chú thích job nói mặc định 1000, nhưng code ép về khoảng 1-500 (`IVOutputMappingJob.cs:94`) và mặc định đọc 1000 rồi cắt còn 500.
12. **Tên chế độ nhãn hiển thị.** Thẻ "Xác nhận trước khi lưu" / "Tự động ghi nhận kết quả"; cột enum tên `Confirm`/`Auto`. Không lệch, chỉ để đối chiếu.

### H2. Chưa làm / đang phát triển

- Ô "Dự án", "Mã thống kê", "Mục thu/chi" trong quy tắc: bị khóa, ghi "(chưa hỗ trợ)" (`QuyTacHachToanFormDialog.tsx:1214-1221`); `mucThuChiId` luôn rỗng khi nạp (`ruleConverter.ts:214`).
- Nút trợ giúp "?" và liên kết "Xem hướng dẫn" trong dialog quy tắc: chưa có hành động (không có `onClick`, dòng 1088, 1310).
- Nhóm "Diễn giải" chưa nối BE (H1.1).
- Hóa đơn mẫu đặc thù (vé máy bay, khách sạn, vận tải, điện nước, vàng bạc đá quý, bất động sản...) và hóa đơn giảm 2% thuế GTGT: hệ thống **chưa hỗ trợ hạch toán đúng** ở chế độ Tự động; người dùng phải tick cam kết (`XacNhanLoaiHoaDonKhongApDungDialog.tsx:53-74`).
- Chiết khấu trên hóa đơn không đi vào chứng từ (D2).
- Phiên bản "Đồng bộ hóa đơn" bị comment khỏi menu (theo brief); không thuộc phần này.

### H3. Câu hỏi mở

1. Có chủ ý để quy tắc "Tất cả" tạo sau đè quy tắc "theo ký hiệu" tạo trước không? Nếu không, cần ưu tiên quy tắc cụ thể hơn.
2. Chế độ Xác nhận: job có nên tự lập chứng từ cho hóa đơn đủ mã không, hay chỉ hiển thị chờ xác nhận? (D6).
3. Nhập "ký hiệu" ở quy tắc là mẫu số (1, 2...) hay seri (C26TAA)? Cần sửa nhãn hoặc logic.
4. Khi thu tiền ngay (Tiền mặt/Chuyển khoản), TK Nợ vẫn là TK công nợ trong quy tắc hay chuyển sang TK tiền? Chưa tìm thấy chỗ đổi TK theo hình thức thanh toán trong các file đã đọc `[CHƯA XÁC MINH]`.
5. Chưa đọc nội dung hàm bộ phân loại Hàng hóa/Dịch vụ tự động (`InventoryItemTypeClassifier`, `ItemTypeClassifierOptions`) nên chưa mô tả được tiêu chí.
6. Tham số cấu hình BE (`IVOutputMapping:Enabled`, `IntervalSeconds`, `BatchSize`, `ForceAutoPostingDomains`, `ForceAutoPostingFromDate`, `AutoModeDomains`) là giá trị môi trường, không nằm trong tài liệu người dùng; chưa đọc giá trị thật của môi trường.

---

## Danh sách file đã đọc

**BE** (`accounting-be/KetoanApi`): `Controllers/Business/Invoice/IVOutputRuleController.cs`; `Controllers/Business/Invoice/IVOutputController.cs` (các endpoint reset/create/auto-result); `Services/Invoice/IVOutputRuleService.cs`; `Services/Invoice/IVOutputAccountingModeResolver.cs`; `Services/Invoice/IVOutputAutoMappingService.cs`; `Services/Invoice/IVOutputService.cs` (đoạn 555-640, 825-900); `Validators/Invoice/IVOutputRuleRequestValidator.cs`; `Infrastructure/MongoDb/Documents/Invoice/IVOutputRuleDocument.cs`, `IVOutputAutoResultLogDocument.cs`, `IVOutputDocument.cs` (đoạn chi tiết dòng, 225-314); `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRuleRepository.cs`; `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs` (đoạn 255-330, 880-1150); `Background/IVOutputMappingJob.cs`; `Services/Sales/SalesVoucherService.cs` (đoạn 1060-1830, 2745-3144, tham chiếu 859-871); `Services/Sales/SalesVoucherInvoiceLinker.cs` (dòng 1-120); `Services/Posting/SalesPostingService.cs` (đoạn 225-715, 1681-1690); `Share/Enums/InvoiceEnums.cs` (85-345); `DTOs/Response/Sales/SaleVoucherDefaultResponse.cs` (chi tiết dòng); `DTOs/Request/Sales/SalesVoucherRequests.cs` (tìm trường); `Share/Resources/MessageResources/MessageResources.Ledger.cs`, `MessageResources.Supplement.cs` (thông báo); `Share/Constants/InvoiceMessageCodes.cs`, `SalesMessageCodes.cs`, `LedgerMessageCodes.cs` (mã).

**FE** (`accounting-fe`): `features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/quy-tac-hach-toan/` (dialogs/QuyTacHachToanFormDialog.tsx đọc gần đủ; pages/QuyTacHachToanPage.tsx; hooks/useQuyTacHachToan.form.ts; utils/ruleConverter.ts); `hoa-don-dau-ra/hooks/useHDDRPostingRuleGuard.tsx`; `hoa-don-dau-ra/components/comHDDR.page.TuDongXuLy.tsx`, `comHDDR.page.TuDongXuLy.KiemSoatKetQua.tsx`; `hoa-don-dau-ra/dialogs/KetQuaTuDongChiTietDialog.tsx`; `quan-ly-hoa-don/components/AutoAccountingSettingDialog.tsx`, `XacNhanLoaiHoaDonKhongApDungDialog.tsx`; `quan-ly-hoa-don/hooks/useAutoPostingInvoiceSetting.ts`; `shared/utils/accountParentGuard.ts`; `layout/NavMenuKetoan.tsx` (đoạn 276-285); `routes/routeConfig.tsx` (tìm đường dẫn).

## Phần chưa đọc

- `QuyTacHachToanFormDialog.tsx` dòng 590-730 (hàm hiển thị Diễn giải, nhóm ngành/nguồn doanh thu `renderRevenueAndIndustry`).
- `AutoAccountingLayout.tsx` (chỉ xem nhãn), `useHDDRLapChungTu.tsx`, `LapChungTuHoaDonDialog`, `XacNhanMaMoiVTHHDialog`, `XacNhanMaMoiKhachHangDialog`, `comHDDR.page.DanhSach.tsx` (ngoài chỗ gọi chốt chặn).
- BE: `IVOutputService` phần `PurgeStaleVoucherLogsAsync`, `ReconcilePostFailedAsync`, `ResetMappingAsync`, `ResetFailedMissingMappingAsync`, `GetAutoResultDetailsAsync`; `IVOutputMappingResolver`, `IVOutputMappingCleanupService`; `InventoryItemTypeClassifier`; `SalesVoucherService.CreateCoreAsync` (đường tự ghi sổ, tự tạo phiếu thu/xuất kho); nhánh ghi sổ phiếu xuất kho; chi tiết `AdminApiClient`/`AccountingSettingController`.
- Bộ test `KetoanApi.IntegrationTests` và thư mục `accounting-fe/e2e`: chỉ tìm theo từ khóa, không có test riêng cho quy tắc/auto-result (1 file không liên quan `AuditScopeTests.cs`).
- Các tài liệu `Docs/Nâng-cấp` ngoài file `20260924-nc_tu-dong-ghi-so-iv-output.md` (chỉ đọc đoạn trích qua tìm kiếm).
