# Luồng nghiệp vụ end-to-end

> File này trả lời: các luồng chính chạy từ đầu đến cuối thế nào; mỗi luồng có kịch bản, sơ đồ swimlane và bảng bước.

---

## Phần: Danh sách Hóa đơn đầu ra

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

---

## Phần: Bảng ghép mã

### C.1 Kịch bản: hóa đơn của khách mới, hệ thống tự ghép (chế độ "Tự động")

Chị **Lan** (kế toán công ty Hoa Mai) bật hạch toán tự động hóa đơn đầu ra từ 01/11/2026. Ngày 05/11 phát hành hóa đơn số 125: khách "Công ty TNHH Minh Phát", MST 0312345678; 2 dòng: "Phí vận chuyển tháng 11" (ĐVT: tháng, SL 1, đơn giá = thành tiền 2.000.000) và "Xi măng PCB40" (ĐVT: bao, SL 100).

1. Hệ thống tìm trong bảng ghép mã: chưa có khóa (0312345678, Công ty TNHH Minh Phát).
2. Dò danh mục khách hàng theo MST: không có; theo tên: không có → **tạo khách hàng mới** mã tiếp theo trong dải mã khách (ví dụ KH0123), người tạo = `system`, ghi 1 dòng bảng ghép mã.
3. Dòng 1 "Phí vận chuyển tháng 11": không có mã hàng, không khớp tên → **tạo vật tư mới**, chấm điểm: từ khóa "vận chuyển"+"phí" (+4), tên bắt đầu bằng "phí" (+1), ĐVT "tháng" (+1) = 6 ≥ 2 → loại **Dịch vụ**.
4. Dòng 2 "Xi măng PCB40": không khớp → tạo vật tư, điểm: ĐVT "bao" là ĐVT hàng hóa (−1) → −1 < 2 → **Hàng hóa**.
5. Hệ thống lập chứng từ bán hàng, ghi sổ. Chị Lan vào Bảng ghép mã: thấy 3 dòng mới, "Người thực hiện" = `system`, cột kết quả có nhãn "Tự động tạo".
6. Chị thấy "Phí vận chuyển tháng 11" nên gộp vào mã có sẵn "Dịch vụ vận chuyển": bấm Sửa → chọn mã đó → Lưu. Từ hóa đơn sau, tên này (khóa cũ) sẽ ghép sang mã mới; chứng từ đã lập không đổi.

### C.2 Kịch bản: xóa dòng ghép sai (chế độ mặc định "Xác nhận")

Anh **Tuấn** thấy tên hàng "Gạo" bị ghép nhầm sang "Gạo nếp". Anh bấm Xóa → hộp thoại báo "Có 3 hóa đơn chưa lập chứng từ... đưa về 'chưa ghi nhận'" và "Có 1 hóa đơn đã lập chứng từ... giữ nguyên". Anh bấm Xóa. Dòng biến mất; 3 hóa đơn quay về chờ; chu kỳ job kế tiếp (tối đa ~5 phút) ghép lại: tên "Gạo" khớp danh mục "Gạo" (nếu có) hoặc thất bại và chờ anh xác nhận mã.

### C.3 Sơ đồ swimlane — job tự lập chứng từ và sinh dòng ghép mã (chế độ Tự động)

```mermaid
flowchart LR
  subgraph KT["Kế toán"]
    A1["(1) Bật hạch toán tự động + ngày bắt đầu (AdminApi)"]
    A9["(9) Xem Bảng ghép mã, sửa hoặc xóa dòng sai"]
  end
  subgraph HT["Hệ thống (job IVOutputMappingJob)"]
    B2["(2) Mỗi 300 giây: duyệt từng công ty"]
    B3["(3) Lấy tối đa 500 hóa đơn chưa ghi nhận từ ngày bắt đầu"]
    B4["(4) Giữ chỗ hóa đơn: NotMapped sang Processing"]
    B5["(5) Có quy tắc dùng chung 1 mã?"]
    B6["(6) Tìm dòng ghép; không có thì khớp danh mục; không khớp thì tạo mã mới"]
    B7["(7) Ghi dòng ghép mã, người tạo = system"]
    B8["(8) Lập chứng từ + ghi sổ, hóa đơn sang Mapped"]
    B10["(8b) Thiếu mã/quy tắc/tài khoản: hóa đơn sang Failed + ghi chú"]
  end
  A1 --> B2
  B2 --> B3 --> B4 --> B5
  B5 -->|Có| B8
  B5 -->|Không| B6 --> B7 --> B8
  B6 -->|Lỗi| B10
  B8 --> A9
  B10 --> A9
```

| STT | Làn | Hành động/màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Kế toán | Bật cờ "Hạch toán tự động hóa đơn đầu ra" + ngày bắt đầu áp dụng (cấu hình ở AdminApi) | Job mới xử lý công ty này | `BE Background/IVOutputMappingJob.cs:209-226` |
| 2 | Hệ thống | Job thức dậy sau 5 giây khi khởi động, rồi lặp mỗi `IntervalSeconds` (mặc định 300, tối thiểu 10) | Duyệt từng công ty trong sổ đăng ký (registry) | `IVOutputMappingJob.cs:105,82-94,172` |
| 3 | Hệ thống | Lấy hóa đơn chưa ghi nhận, sắp theo ngày hóa đơn; chế độ Tự động lấy thêm hóa đơn Failed do thiếu mã (đúng 1 lần) | Tối đa BatchSize (giới hạn cứng 500) | `IVOutputMappingJob.cs:243-257`; `BE Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs:883-909,998-1010` |
| 4 | Hệ thống | Giữ chỗ nguyên tử NotMapped → Processing | Tránh 2 máy cùng xử lý một hóa đơn | `IVOutputMappingJob.cs:271`; `IVOutputRepository.cs:911-964` |
| 5 | Hệ thống | Đọc Quy tắc hạch toán gần nhất theo mẫu số hóa đơn | Nếu quy tắc chọn "dùng chung 1 mã" thì bỏ qua bước ghép tương ứng | `BE Services/Invoice/IVOutputAutoMappingService.cs:67-73` |
| 6 | Hệ thống | Khách hàng rồi từng dòng hàng: tìm dòng ghép → khớp danh mục → tạo mới | Xem D.1, D.2 | `IVOutputAutoMappingService.cs:75-88,106-176,220-290` |
| 7 | Hệ thống | Ghi dòng ghép mã (khóa theo chuỗi GỐC trên hóa đơn) | Dòng mới xuất hiện ở màn Bảng ghép mã | `IVOutputAutoMappingService.cs:191-216,292-315` |
| 8 | Hệ thống | Lập chứng từ bán hàng và ghi sổ | Hóa đơn → Mapped, ghi nhật ký | `BE Services/Sales/SalesVoucherService.cs:1232-1399`; `IVOutputMappingJob.cs:277-282` |
| 8b | Hệ thống | Thiếu mã/ lỗi → Failed + ghi chú | Hiện ở màn Hóa đơn đầu ra | `SalesVoucherService.cs:1278-1284,1301-1316` |
| 9 | Kế toán | Mở Bảng ghép mã, kiểm tra, sửa/xóa | Xem B | |

Chú thích: Làn "Hệ thống" chạy không cần ai bấm; ở chế độ mặc định "Xác nhận" (không phải Tự động) bước 6 chỉ **khớp** danh mục, **không tạo** mã mới (xem D.4).

### C.4 Sơ đồ swimlane — xóa dòng ghép mã

```mermaid
flowchart LR
  subgraph KT["Kế toán"]
    K1["(1) Chọn dòng, bấm Xóa"]
    K3["(3) Tích hoặc không tích xóa luôn mã tự tạo, bấm Xóa"]
  end
  subgraph HT["Hệ thống"]
    H2["(2) Xem trước: đếm hóa đơn reset, hóa đơn khóa, mã tự tạo"]
    H4["(4) Xóa mềm các dòng ghép"]
    H5["(5) Ẩn nhật ký Tự động ghi nhận liên quan"]
    H6["(6) Hóa đơn chưa có chứng từ về NotMapped"]
    H7["(7) Nếu chọn: xóa mã danh mục tự tạo đủ điều kiện"]
    H8["(8) Job chu kỳ sau ghép lại hóa đơn đã reset"]
  end
  K1 --> H2 --> K3 --> H4 --> H5 --> H6 --> H7 --> H8
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Kế toán | Chọn 1 hoặc nhiều dòng (tối đa 200 mỗi lần), bấm Xóa/Delete | Mở hộp thoại | `FE pages/BangGhepMaPage.tsx:141-164,290-295` |
| 2 | Hệ thống | `POST .../delete-preview` | Trả số liệu tác động | `BE IVOutputMappingCleanupService.cs:68-106` |
| 3 | Kế toán | Quyết định, bấm Xóa | Gọi `POST .../bulk-delete` | `FE hooks/useBangGhepMa.page.list.ts:121`; `BE Controllers/.../IVOutputItemMappingController.cs:97-104` |
| 4 | Hệ thống | Xóa mềm (đánh `IsDeleted`) | Dòng biến khỏi bảng | `IVOutputMappingCleanupService.cs:129-132`; `IVOutputItemMappingRepository.cs:179-191` |
| 5 | Hệ thống | Đánh dấu nhật ký NewItem/MatchedItem (hoặc NewCustomer/MatchedCustomer) là đã gỡ | Danh sách "Tự động ghi nhận" không còn hiện | `IVOutputMappingCleanupService.cs:134-139` |
| 6 | Hệ thống | Hóa đơn chưa có chứng từ dùng đúng khóa này → NotMapped, xóa ghi chú/loại lỗi/cờ đã thử tự động | Hóa đơn chờ ghép lại | `IVOutputMappingCleanupService.cs:141-142`; `IVOutputRepository.cs:1397-1413` |
| 7 | Hệ thống | Với mã do `system` tạo, không còn dòng ghép khác trỏ tới, không có tham chiếu (FkService) → xóa mã danh mục | Số mã đã xóa/ giữ lại trả về | `IVOutputMappingCleanupService.cs:151-153,171-206,258-287` |
| 8 | Hệ thống | Job quét lại | Hóa đơn được ghép/lập chứng từ lại | `IVOutputMappingJob.cs:243` |

---

---

## Phần: Quy tắc hạch toán và Tự động xử lý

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

---

## Phần: Đối soát và Đồng bộ hóa đơn

### C.1 Kịch bản có tên

Chị Lan (kế toán) làm cho Cửa hàng An Phát, mã số thuế đã gắn với hệ thống hóa đơn điện tử. Sáng thứ Hai 09/11/2026:

1. Bộ phận bán hàng phát hành hóa đơn số 000123 (ký hiệu `C26TAA`), tổng thanh toán 11.000.000 đ. Hệ thống hóa đơn điện tử gửi lên CQT, được chấp nhận (trạng thái 9) và đẩy tin vào Kafka.
2. Trong vài giây, tiến trình nền của phần mềm kế toán nhận tin, ghi hóa đơn vào danh sách Hóa đơn đầu ra với trạng thái đồng bộ "Synced". Ít lâu sau, tin từ CQT mang "mã của cơ quan thuế" (mhdon) đến, hệ thống ghép theo số hóa đơn + mẫu số + ký hiệu + MST người bán và điền cột mã CQT.
3. Tuần trước mạng Kafka chập chờn, 10 hóa đơn không về. Lúc 14:00 lượt "Vùng nóng" tự chạy (nếu bật), thấy 10 hóa đơn thiếu, tự gọi hệ thống hóa đơn lấy bản đầy đủ và ghi vào. Chị Lan vào tab "Đối soát hóa đơn" thấy dòng "Hoàn thành", Thiếu 10, Đã bù 10, Còn lại 0.
4. Chị lỡ xóa hóa đơn 000099 (chưa ghi sổ). Đối soát xếp nó vào "Đã xóa" và **không tự khôi phục**. Chị mở Chi tiết, tích 000099, bấm "Khôi phục đã chọn", xác nhận. Hóa đơn trở lại danh sách và được xử lý tiếp như bình thường.

### C.2 Sơ đồ swimlane 1 — Từ hệ thống hóa đơn điện tử đến danh sách Hóa đơn đầu ra

```mermaid
flowchart LR
  subgraph HDDT["Hệ thống hóa đơn điện tử"]
    A1["(1) Hóa đơn được CQT chấp nhận - trạng thái 9"]
    A2["(2) Đẩy tin lên Kafka topic hóa đơn"]
    A3["(8) Cung cấp danh sách và chi tiết hóa đơn theo yêu cầu"]
  end
  subgraph HT["Hệ thống kế toán"]
    B1["(3) Nhận tin, kiểm tra có miền và có DomainId"]
    B2["(4) Xác định doanh nghiệp kế toán nhận hóa đơn"]
    B3["(5) Ghi hoặc cập nhật Hóa đơn đầu ra, giữ trạng thái đã ghi sổ"]
    B4["(6) Tin mã CQT cấp: ghép theo số mẫu số ký hiệu MST rồi điền mã CQT"]
    B5["(7) Đối soát theo lịch hoặc theo lệnh: so khớp rồi tự bù"]
    B6["(9) Bộ xử lý nền ghép mã và lập chứng từ bán hàng"]
  end
  subgraph ND["Người dùng kế toán"]
    C1["(10) Xem Danh sách hóa đơn đầu ra"]
    C2["(11) Bấm Đối soát toàn bộ, xem lịch sử, khôi phục hóa đơn đã xóa"]
  end
  A1 --> A2
  A2 --> B1
  B1 -->|Hợp lệ| B2
  B1 -->|Thiếu payload hoặc thiếu DomainId| X1["Bỏ qua, chỉ ghi log"]
  B2 --> B3
  B3 --> B6
  A2 -.-> B4
  B4 --> B3
  B5 -->|Lấy danh sách và chi tiết| A3
  A3 --> B5
  B5 -->|Bù hóa đơn thiếu lỗi lệch| B3
  B6 --> C1
  C2 --> B5
  B3 -.->|Mất tin hoặc lỗi nhiều lần| B5
  classDef ngoai stroke-dasharray: 5 5
  class X1 ngoai
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Hệ thống hóa đơn điện tử | Hóa đơn được ký và CQT chấp nhận (trạng thái nguồn = 9) | Đủ điều kiện đồng bộ | `InvoiceReconcileService.cs:64-65` |
| 2 | Hệ thống hóa đơn điện tử | Phát tin vào topic `jdx-topic.invoice.inv_invoices` | Tin chờ trong Kafka | `appsettings.json:99-101`; `InvoiceKafkaConsumerBackground.cs:63` |
| 3 | Hệ thống kế toán | Tiến trình `InvoiceKafkaConsumerBackground` đọc tin; tin thiếu nội dung hoặc thiếu DomainId bị bỏ (đã xác nhận đã xử lý) | Qua kiểm tra | `InvoiceKafkaConsumerBackground.cs:179-194` |
| 4 | Hệ thống kế toán | Chọn doanh nghiệp nhận: `AccountingDomainId` của tin → DomainId trên tin → DomainId của hóa đơn | Biết hóa đơn thuộc công ty kế toán nào | `:279-287` |
| 5 | Hệ thống kế toán | Ghi vào Hóa đơn đầu ra, khóa chính = mã hóa đơn nguồn; nếu đã có và đang "Posted" thì giữ "Posted"; trạng thái mới = "Synced", nguồn = Kafka | Hóa đơn xuất hiện trong danh sách | `:221-233,381-448` |
| 6 | Hệ thống kế toán | Tin từ CQT có loại bán ra: tìm hóa đơn đầu ra theo số + mẫu số + ký hiệu + MST người bán, điền "mã CQT cấp"; thử tối đa 3 lần, cách 2 giây; khớp nhiều hơn 1 hóa đơn thì bỏ để tránh gán nhầm | Cột mã CQT có giá trị | `CqtInvoiceKafkaConsumerBackground.cs:218-232,349-352,366-437` |
| 7 | Hệ thống kế toán | Đối soát: so khớp, tự bù (xem C.3) | Hóa đơn thiếu/lỗi/lệch được ghi lại | `InvoiceReconcileService.cs:551-640` |
| 8 | Hệ thống hóa đơn điện tử | Trả danh sách gọn (từng trang tối đa 1.000) và chi tiết theo lô tối đa 100 | Dữ liệu để so khớp/bù | `InvoiceApiClient.cs:121-140`; `InvoiceReconcileOptions.cs:28-31` |
| 9 | Hệ thống kế toán | `IVOutputMappingJob` chạy mỗi 300 giây, lô 1.000 hóa đơn | Ghép mã hàng/đối tượng, có thể lập chứng từ bán hàng | `appsettings.json:131-136` |
| 10 | Người dùng | Mở Hóa đơn đầu ra, tab "Danh sách hóa đơn" | Thấy hóa đơn | `HoaDonDauRaPage.tsx:90-96` |
| 11 | Người dùng | Tab "Đối soát hóa đơn" → "Đối soát toàn bộ" / chi tiết / khôi phục | Kích hoạt hoặc xem đối soát | B.1-B.4 |

Chú thích: nét liền = luồng tự động chính; nét đứt = đường điều kiện/dự phòng. Ô `Bỏ qua, chỉ ghi log` là tin bị bỏ (đóng nét đứt).

### C.3 Sơ đồ swimlane 2 — Một lượt đối soát (tự động hoặc thủ công) và khôi phục

```mermaid
flowchart LR
  subgraph ND["Người dùng kế toán"]
    U1["(1) Bấm Đối soát toàn bộ, chọn khoảng ngày"]
    U2["(10) Chọn hóa đơn đã xóa, bấm Khôi phục, xác nhận"]
  end
  subgraph HT["Hệ thống kế toán"]
    S0["(2) Job nền kiểm tra mỗi 5 phút: đến hạn chưa"]
    S1["(3) Giành khóa: mỗi doanh nghiệp 1 lượt Running"]
    S2["(4) Tải danh sách nguồn trạng thái 9 và danh sách kế toán cùng khoảng ngày"]
    S3["(5) Phân loại: Thiếu, Lỗi đồng bộ, Lệch tiền, Đã xóa, Thừa"]
    S4["(6) Bù theo thứ tự Thiếu, Lỗi, Lệch rồi ghi lịch sử"]
    S5["(11) Lọc id còn xóa, bỏ trùng số, lấy dữ liệu mới, ghi lại và gỡ cờ xóa"]
  end
  subgraph HDDT["Hệ thống hóa đơn điện tử"]
    H1["(7) Trả danh sách gọn và chi tiết theo lô"]
  end
  S0 -->|Đến hạn| S1
  U1 --> S1
  S1 -->|Đã có lượt Running| X1["Từ chối 409 hoặc bỏ qua chu kỳ"]
  S1 -->|Giành được| S2
  S2 --> H1
  H1 --> S2
  S2 --> S3
  S3 -->|Nguồn 0 mà kế toán có dữ liệu| X2["Trạng thái Bỏ qua, không bù"]
  S3 --> S4
  S4 --> H1
  S4 --> U2
  U2 --> S5
  S5 --> H1
  classDef ngoai stroke-dasharray: 5 5
  class X1,X2 ngoai
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Người dùng | "Đối soát toàn bộ" với Từ/Đến ngày tùy chọn | Gửi lệnh trigger-cold | `useDoiSoat.dlg.trigger.ts:71-74` |
| 2 | Hệ thống | Job nền thức dậy mỗi 5 phút (đợi 30 giây sau khi khởi động); mỗi doanh nghiệp chạy Hot rồi Cold nếu đến hạn | Quyết định có chạy | `InvoiceReconcileBackground.cs:28,58,60-91`; `InvoiceReconcileService.cs:377-410` |
| 3 | Hệ thống | Giải phóng lượt Running treo >15 phút (đánh dấu Lỗi), rồi tạo bản ghi Running; không tạo được thì dừng | Có khóa hoặc bị từ chối | `:475-504`, `:67-68` |
| 4 | Hệ thống | Gọi hệ thống hóa đơn lấy toàn bộ hóa đơn trạng thái 9 trong khoảng, phân trang; lỗi nguồn → lượt Lỗi, không kết luận | Bản đồ nguồn | `:646-670` |
| 5 | Hệ thống | Phân loại từng hóa đơn nguồn (D.2) | Các số đếm | `:581-609` |
| 6 | Hệ thống | Bù theo lô 100, nghỉ 200 ms giữa các lô; ghi kết quả cuối | Lượt Hoàn thành, "Đã bù", "Còn lại" | `:627-640,511-545` |
| 7 | Hệ thống hóa đơn điện tử | Trả dữ liệu theo yêu cầu | — | `InvoiceApiClient.cs:121-140` |
| 10 | Người dùng | Khôi phục (B.4) | Gửi lệnh | `useDoiSoat.dlg.restore.ts:123-194` |
| 11 | Hệ thống | Các bước kiểm tra ở B.4 mục 5 | Hóa đơn trở lại | `InvoiceReconcileService.cs:234-370` |

Hai nút `X1` (từ chối/bỏ qua) và `X2` (bỏ qua) vẽ nét đứt vì là nhánh dừng, không phải bước làm việc.

---

