# Trường hợp đặc biệt và thông báo lỗi

> File này trả lời: khi nào bị chặn, thông báo lỗi nguyên văn, hủy/xóa/hoàn tác, dữ liệu cũ, thao tác đồng thời, phân quyền.

---

## Phần: Danh sách Hóa đơn đầu ra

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

---

## Phần: Bảng ghép mã

| # | Tình huống | Hành vi | Thông báo nguyên văn | Nguồn |
|---|---|---|---|---|
| E1 | Sửa/xóa dòng không còn tồn tại (người khác xóa trước) | Trả lỗi không tìm thấy | "Không tìm thấy liên kết mã VTHH" / "Không tìm thấy liên kết mã khách hàng" | `BE Share/Resources/MessageResources/MessageResources.Supplement.cs:78,84`; `IVOutputMappingService.cs:62-63,93-94` |
| E2 | Xóa không chọn dòng nào | Chặn | "Chưa chọn liên kết nào để xóa." | `MessageResources.Supplement.cs:80`; `IVOutputMappingCleanupService.cs:212-213` |
| E3 | Xóa quá 200 dòng | Chặn | "Mỗi lần chỉ được xóa tối đa 200 liên kết." | `MessageResources.Supplement.cs:81`; `...CleanupService.cs:214-215` |
| E4 | Lỗi bất ngờ khi xem trước/xóa | Chặn | "Không xem trước/xóa hàng loạt được các liên kết." | `MessageResources.Supplement.cs:79`; `...CleanupService.cs:101-105,162-166` |
| E5 | Tạo thủ công (API) thiếu tên | Lỗi dữ liệu | "Tên vật tư trong hóa đơn không được để trống"; "Mã khách hàng trong hóa đơn không được để trống"; "Tên khách hàng trong hóa đơn không được để trống" | `BE Validators/Invoice/IVOutputMappingRequestValidator.cs:11-12,30-34` |
| E6 | Hai người cùng sửa một dòng | Không có khóa phiên bản; người lưu sau ghi đè | — | `IVOutputMappingService.cs:90-114` [SUY RA] |
| E7 | Xóa dòng ghép nhưng đang có hóa đơn đã lập chứng từ | Hóa đơn/chứng từ giữ nguyên, không reset | Khung vàng cảnh báo (B.5) | `...CleanupService.cs:126-127` |
| E8 | Hóa đơn bị thay thế/hủy/điều chỉnh | Job không lập chứng từ, đặt Mapped + ghi chú: "Hóa đơn bị thay thế/hủy nhưng đã có chứng từ {số} ghi sổ, giữ nguyên (cần xử lý thủ công)" hoặc "Hóa đơn bị điều chỉnh, giữ nguyên chứng từ gốc" | | `SalesVoucherService.cs:1630-1667` |
| E9 | Dữ liệu cũ: dòng ghép có mã hàng trống/null | Vẫn dùng được; khớp theo tên | | `IVOutputItemMappingService.cs:77-79`; `IVOutputItemMappingRepository.cs:116-122` |
| E10 | Dữ liệu cũ: dòng ghép trỏ tới vật tư đã xóa | Hiển thị cột kết quả trống; khi lập chứng từ coi như chưa ghép | | `IVOutputMappingService.cs:136-155` (mã/tên lấy `null`) |
| E11 | Chế độ Tự động, lập chứng từ lỗi | Hóa đơn Failed kèm ghi chú: "Hóa đơn không có dòng chi tiết"; "Chưa có quy tắc hạch toán áp dụng cho hóa đơn (mẫu số …) — thiếu …" hoặc "Quy tắc hạch toán thiếu …"; "Đã lập chứng từ {số} nhưng ghi sổ thất bại: …" | | `SalesVoucherService.cs:1275-1276,1209-1217,1301-1316,1380` |
| E12 | Lỗi bất ngờ khi job xử lý 1 hóa đơn | Failed, ghi chú "Lỗi hệ thống khi lập chứng từ: {lỗi}", job tiếp tục | | `IVOutputMappingJob.cs:301-318` |

---

---

## Phần: Quy tắc hạch toán và Tự động xử lý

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

---

## Phần: Đối soát và Đồng bộ hóa đơn

| Tình huống | Hành vi | Thông báo / nguồn |
|---|---|---|
| Bấm "Đối soát toàn bộ" khi đang có lượt Running (kể cả lượt tự động) | Bị từ chối, 409 | BE: "Đang có lượt đối soát khác đang chạy. Chờ lượt đó hoàn thành rồi thử lại."; FE toast: "Đang có lượt đối soát đang chạy, vui lòng chờ" |
| Hai máy chủ cùng đến hạn một lượt tự động | Chỉ một máy giành khóa (chỉ mục duy nhất theo doanh nghiệp khi Running); máy còn lại kiểm tra lại hạn rồi trả khóa | InvoiceReconcileService.cs:416-436 |
| Máy chủ chết giữa lượt | Sau 15 phút không cập nhật nhịp, lượt chuyển Lỗi ở lần giành khóa kế | "Lease hết hạn: lượt quét không cập nhật heartbeat (node dừng giữa chừng)" |
| Ứng dụng tắt giữa lượt | Lượt Lỗi | "Lượt quét bị dừng do ứng dụng tắt" |
| Hệ thống hóa đơn điện tử lỗi/không trả lời | Lượt Lỗi, không kết luận "thiếu" từ dữ liệu dở dang; lượt kế thử lại sau tối thiểu 30 phút | ":657" "Lỗi đọc danh sách hóa đơn InvoiceApi: ..." |
| Nguồn trả 0 hóa đơn mà kế toán có dữ liệu | "Bỏ qua", không bù | "InvoiceApi trả 0 hóa đơn nhưng IVOutput có {N} bản ghi trong cửa sổ — bỏ qua, không bù" |
| Hóa đơn bị xóa ở kế toán | Không tự bù; liệt kê "Đã xóa"; chỉ khôi phục thủ công | B.4 |
| Hóa đơn nguồn bị hủy sau khi đã về kế toán | Thành "Thừa", không tự xóa, không cảnh báo riêng ngoài số liệu | D.2, D.4 |
| Khôi phục khi đang có lượt Running | 409 | "Domain đang có lượt đối soát đang chạy. Vui lòng chờ lượt đó hoàn thành rồi khôi phục."; FE toast "Đang có lượt đối soát đang chạy, vui lòng chờ" |
| Khôi phục: trùng số với hóa đơn đang hoạt động | Bỏ qua từng hóa đơn | "Đã có hóa đơn đầu ra khác đang hoạt động trùng số {số}/{ký hiệu}" |
| Khôi phục: hóa đơn nằm ở doanh nghiệp kế toán khác | Bỏ qua | "Hóa đơn đang tồn tại ở domain kế toán khác (cần xóa vật lý ở domain cũ trước khi đồng bộ lại)" |
| Hai người cùng khôi phục một hóa đơn | Người sau thấy bị bỏ qua vì không còn xóa | "Hóa đơn không còn ở trạng thái đã xóa (đã khôi phục trước đó)" (khi chọn tay). Với "Khôi phục tất cả" thì không báo lý do này (khi `restoreAll` các id đã khôi phục lặng lẽ bị lọc, Service.cs:281-282) |
| Khôi phục: lỗi nguồn giữa chừng | Dừng, trả phần đã làm | 503 "Đã khôi phục {x} hóa đơn, dừng do lỗi gọi hệ thống hóa đơn: {lý do}"; FE hộp kết quả "Khôi phục bị dừng giữa chừng — kết quả dưới đây là phần đã xử lý" |
| Hóa đơn đã Posted (có chứng từ bán hàng) được đồng bộ lại | Giữ Posted và liên kết chứng từ | D.5 |
| Hóa đơn đã ghi sổ bị người dùng xóa | Chặn | "Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa" |
| Trigger với Từ ngày > Đến ngày | Chặn | FE "Đến ngày phải lớn hơn hoặc bằng Từ ngày"; BE "Từ ngày không được lớn hơn Đến ngày" |
| Mất kết nối khi bấm | Toast | "Không thể kết nối đến máy chủ" |
| Dữ liệu cũ: lượt tạo trước bản 2b | Chi tiết hiện id thô thay vì `số/ký hiệu (id)` | DoiSoat.utils.ts:38-47 |
| Phân quyền | BE chỉ yêu cầu đăng nhập, dữ liệu lọc theo doanh nghiệp trong token | InvoiceReconcileController.cs:21,44; kiểm quyền theo chức năng `[CHƯA XÁC MINH]` |
| API nội bộ `internal/synced-invoices` | **Không cần đăng nhập** (`[AllowAnonymous]`), dựa vào cách ly mạng; lấy hóa đơn theo `invoiceId` + `domainId` truyền vào, `retry-failed` đặt các hóa đơn Failed về Pending | InvoiceSyncInternalController.cs:14-17,35-53; InvoiceSyncInternalService.cs:50-83 |

---

