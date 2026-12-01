# Xuất kho và giao hàng: mô tả từng màn hình

File này trả lời: "Trên phần mềm KHO, nhóm Xuất kho và Giao hàng có những màn hình nào, mỗi màn dùng để làm gì, bấm gì, nhập gì, bị chặn khi nào?".
Gồm 17 màn/chức năng: 5 tab của trang Xuất kho, các hộp phụ, 3 trang Giao hàng. Mỗi màn theo đúng 8 mục: Mục đích; Ai dùng và khi nào; Thao tác từng bước; Trường quan trọng; Trạng thái và điều kiện chặn; Công thức; Các trường hợp; Liên kết.
Quy ước nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]` = suy từ code/tài liệu; `[CHƯA XÁC MINH]` = chưa thấy bằng chứng. Mã nguồn tính từ `kho-backend` hoặc `kho-portal`. Mốc: nhánh feature/20261104_longhh_bao-cao, BE 7415193, FE 869846a, ngày 09/11/2026.

Từ khó dùng lần đầu: **Chứng từ** = giấy tờ ghi một nghiệp vụ (phiếu, lệnh). **Sổ tác động tồn kho** = cuốn sổ phần mềm ghi mỗi lần tồn kho tăng/giảm. **Lô** = một mẻ hàng cùng số lô, cùng hạn sử dụng. **Mã quy cách** = biến thể của hàng (màu, size, serial). **Combo** = một "bộ" gồm nhiều hàng.

**Điều cần biết trước khi đọc (áp dụng cho mọi màn):**
- Phần mềm hiện **chưa kiểm tra quyền** theo người dùng: BE `Middlewares/KhoPermissionAttribute.cs:11-26` luôn cho qua; FE `shared/hooks/useKhoPermission.ts` luôn trả "được xem, được sửa". `[ĐÃ XÁC MINH]` Nghĩa là ai đăng nhập cũng làm được mọi thao tác ở các màn dưới đây.
- Dữ liệu tách theo từng công ty/miền (`DomainId` lấy từ đăng nhập); người này không thấy chứng từ của miền khác. `[SUY RA]` từ mọi hàm service nhận `domainId`.
- Các hộp "Đính kèm", "In", "Xuất Excel", "Nhập từ Excel" chỉ là nút, bấm báo "đang phát triển".

---

## M1. Trang "Xuất kho" (khung 5 tab)

1. **Mục đích**: gom mọi việc xuất kho trên một trang: xem đơn đặt hàng, yêu cầu xuất kho, lập lệnh xuất kho, lập phiếu xuất kho, quy trình.
2. **Ai dùng, khi nào**: thủ kho, nhân viên điều phối kho, mỗi ngày khi cần xuất hàng. Đường dẫn: Hoạt động kho → Xuất kho (`kho-portal/routes/routeConfig.tsx:63`, mã trang `hoat-dong-kho-xuat-kho`).
3. **Thao tác**: bấm 1 trong 5 tab theo thứ tự: **Đơn đặt hàng · Yêu cầu xuất kho · Lệnh xuất kho · Xuất kho · Quy trình** (`features/xuat-kho/constants/xuatKhoTabs.constants.ts:4-10`). Tab mở sẵn là **Xuất kho** (dòng 17). Thêm `?demo=1` vào địa chỉ để xem dữ liệu mẫu của hai tab đầu.
4. **Trường dữ liệu**: không có; mỗi tab giữ bộ lọc riêng, chuyển tab qua lại không mất trạng thái (`features/xuat-kho/pages/XuatKhoPage.tsx:154-168`).
5. **Trạng thái/điều kiện chặn**: khi đang mở form (lệnh hoặc phiếu) form phủ cả vùng tab.
6. **Công thức**: không có.
7. **Trường hợp**: sau khi "Hoàn thành" lệnh hoặc xóa phiếu, cả hai tab Lệnh xuất kho và Xuất kho tự tải lại (`XuatKhoPage.tsx:157-160`). `[ĐÃ XÁC MINH]`
8. **Liên kết**: tab Lệnh xuất kho sinh ra phiếu ở tab Xuất kho; phiếu ở tab Xuất kho là nguồn của trang Giao hàng tự vận chuyển.

**Tình trạng triển khai**: chạy thật (tab Xuất kho, Lệnh xuất kho); dữ liệu mẫu (Đơn đặt hàng); chạy thật một phần (Yêu cầu xuất kho); chưa làm (Quy trình).

---

## M2. Tab "Đơn đặt hàng"

1. **Mục đích**: nơi sẽ hiện các **đơn đặt hàng của khách** do ứng dụng Bán hàng tạo rồi đồng bộ sang Kho. Kho **không tự tạo, không sửa** đơn này (Docs `Xuat-kho.md` mục 2).
2. **Ai dùng, khi nào**: thủ kho, xem để biết khách cần gì; chưa dùng được vì chưa có nguồn.
3. **Thao tác**: ô **Tìm kiếm**; **Thời gian** (lọc theo Ngày đơn hàng); nút **Tình trạng đơn hàng** (Chưa thực hiện, Đang thực hiện, Hoàn thành); dải chip lọc nhanh **Tất cả · Chưa giao hàng · Đang giao hàng · Giao một phần · Giao lại** kèm số đơn; nút Làm mới, Xuất Excel, Thiết lập bảng dữ liệu. Chọn nhiều dòng chỉ hiện "Đã chọn N · Bỏ chọn", chưa có hành động hàng loạt. Bấm số đơn: báo "đang phát triển".
4. **Trường quan trọng** (24 cột, `features/xuat-kho/constants/salesOrder.constants.ts`): Số đơn hàng, Ngày đơn hàng, Tên khách hàng, Hạn giao hàng, Diễn giải, Tình trạng xuất kho (Chưa xuất, Đang xuất, Đã xuất đủ), Tình trạng lập lệnh (Chưa lập, Đang lập, Đã lập đủ), Giữ hàng (Không giữ hàng, Đang giữ hàng), Tình trạng đơn hàng, Tình trạng vận chuyển. Khung Chi tiết hàng hóa có SL yêu cầu, SL đã lập lệnh, SL đã xuất, SL đã giao.
5. **Trạng thái/chặn**: không có thao tác ghi nên không có chặn.
6. **Công thức**: không có (đếm số đơn trên chip chỉ đếm dòng đã qua các bộ lọc khác).
7. **Trường hợp**: mở bình thường thì bảng **trống**. Có `?demo=1` thì hiện 4 đơn mẫu mà mọi chữ có "mock" (`features/xuat-kho/components/SalesOrderTab.tsx:49-68`, `[ĐÃ XÁC MINH]` dòng 68: `demo ? SALES_ORDER_DEMO : []`).
8. **Liên kết**: ô "Nhập số đơn đặt hàng" ở form Lệnh xuất kho loại 1 và loại phiếu "Lập từ đơn đặt hàng" của Giao hàng đều **chưa nối** tới đơn thật (xem M5, M13).

**Tình trạng triển khai**: dữ liệu mẫu (không có BE, không đồng bộ). `[ĐÃ XÁC MINH]` Không có controller "sales orders" trong `Controllers/Business`.

---

## M3. Tab "Yêu cầu xuất kho"

1. **Mục đích**: hiện các yêu cầu xuất kho do ứng dụng khác gửi sang. Hiện **chỉ có một nguồn thật**: "đề nghị trả lại hàng mua" của ứng dụng Mua hàng, gửi qua Kafka (kênh nhắn tin giữa các ứng dụng) (Docs `Xuat-kho.md` mục 2b, cập nhật 06/11/2026).
2. **Ai dùng, khi nào**: thủ kho khi Mua hàng đề nghị trả hàng cho nhà cung cấp.
3. **Thao tác**: ô Tìm kiếm; **Thời gian** (Ngày yêu cầu); **Trạng thái xuất kho** (Chưa xuất, Đang xuất, Đã xuất đủ); lọc cột (Loại yêu cầu, Trạng thái lập lệnh, Trạng thái xuất kho). Ở dòng có hai nút: **Lập lệnh xuất kho** (chỉ báo "đang phát triển") và **Hoàn thành** (hiện hộp "Cảnh báo!" rồi đổi trạng thái); dòng đã hoàn thành chỉ còn **Bỏ đánh dấu hoàn thành** (`features/xuat-kho/components/ExportRequestTab.tsx:152-178`).
4. **Trường quan trọng**: Số yêu cầu xuất kho, Loại yêu cầu, Ngày yêu cầu, Bộ phận yêu cầu, Người yêu cầu, Mã/Tên đối tượng nhận hàng, Hạn xuất kho, Trạng thái lập lệnh, Trạng thái xuất kho. Khung Chi tiết có SL yêu cầu, SL đã lập lệnh, SL đã xuất.
5. **Trạng thái/chặn**: Hoàn thành → Trạng thái lập lệnh = "Đã lập đủ", Trạng thái xuất kho = "Đã xuất đủ", và Kho báo ngược sang Mua hàng. Bỏ đánh dấu → về "Chưa lập"/"Chưa xuất" (Docs `Kafka/Tai-lieu/De-nghi-tra-lai-hang-chieu-kho-ve-mua-hang.md` mục 9). API: `POST api/kho/v1/purchase-returns/{id}/complete` và `/undo-complete` (`Controllers/Business/PurchaseReturnsController.cs:32-37`) `[ĐÃ XÁC MINH]`.
6. **Công thức**: không có.
7. **Trường hợp**: bình thường: bấm Hoàn thành khi đã xuất xong bằng cách khác. **Không tạo lệnh hay phiếu xuất** (quy tắc dự án: Kafka chưa tạo lệnh/phiếu). Với `?demo=1` bấm nút chỉ báo "Đang xem dữ liệu mẫu, thao tác không được thực hiện" (`ExportRequestTab.tsx:152`).
8. **Liên kết**: nút "Lập lệnh xuất kho" **chưa nối** với tab Lệnh xuất kho; vì vậy cột "Số yêu cầu xuất kho" của lệnh vẫn do người dùng gõ tay (xem M5).

**Tình trạng triển khai**: chạy thật một phần (đọc dữ liệu thật + Hoàn thành/Bỏ đánh dấu); chưa làm (Lập lệnh xuất kho; thao tác hàng loạt).

---

## M4. Tab "Lệnh xuất kho" (danh sách)

1. **Mục đích**: **lệnh xuất kho** là bản kế hoạch "sẽ xuất những hàng này, từ kho này, cho người này". Lệnh **chưa làm giảm tồn**; chỉ khi bấm Hoàn thành lệnh mới sinh ra phiếu xuất kho và tồn mới giảm. `[ĐÃ XÁC MINH]` `Services/OutboundOrders/OutboundOrderService.cs:262-269`.
2. **Ai dùng, khi nào**: người giao việc (quản lý kho) lập lệnh; người thực hiện (thủ kho) soạn hàng rồi Hoàn thành.
3. **Thao tác**: ô **Tìm kiếm**; **Thời gian** (lọc Ngày lập lệnh, mặc định 01/01/1970 đến hôm nay); **Tình trạng thực hiện** (tích chọn: Chưa thực hiện, Đang thực hiện, Hoàn thành; **Đặt lại mặc định**); Làm mới; **Xuất Excel**, **Nhập từ Excel** (chỉ nút); **Thiết lập bảng**; **Thêm** (vào form, mặc định loại 1). Ở dòng lệnh Đang thực hiện: **Sửa**, **Hoàn thành**, menu "…" (Nhân bản, Xóa). Dòng lệnh Hoàn thành: **Nhân bản**, **Xóa**, "…" (Sửa); Sửa/Xóa bấm được nhưng bị chặn. Chọn nhiều dòng: **Xóa**, **Lập phiếu xuất kho** (hoàn thành hàng loạt).
4. **Trường quan trọng** (23 cột, `features/xuat-kho/constants/outboundOrder.constants.ts:89-122`): Số lệnh xuất kho, Ngày lập lệnh, Mã đối tượng, Tên đối tượng nhận hàng, Hạn xuất kho, Kho xuất, Người giao việc, Người thực hiện, Tình trạng thực hiện, **Tình trạng vận chuyển**, Tham chiếu, Loại lệnh, Diễn giải (hiện mặc định). Ẩn mặc định: Số yêu cầu xuất NVL, Người liên hệ, Số điện thoại, Địa chỉ giao hàng, Người liên quan, Số lệnh sản xuất, Người tạo/Ngày tạo/Người sửa/Ngày sửa. Lọc cột chọn một: Tình trạng thực hiện, Tình trạng vận chuyển (12 giá trị), Loại lệnh (4 loại).
5. **Trạng thái và chặn**:
   - Lệnh lưu ở 3 trạng thái: Chưa thực hiện (0), Đang thực hiện (1), Hoàn thành (2) (`Share/Enums/Kho/OutboundOrderEnums.cs:20-30`). Thực tế lệnh **chỉ lưu được ở Đang thực hiện hoặc Hoàn thành**: Lưu tạm đặt Đang thực hiện (`OutboundOrderService.cs:187, 238`). Giá trị "Chưa thực hiện" chỉ có trong bộ lọc. `[ĐÃ XÁC MINH]`
   - Sửa lệnh đã Hoàn thành: "Lệnh xuất kho đã sinh phiếu xuất <PXK…>, bạn phải xóa các phát sinh liên quan trước khi sửa lệnh này." (`KHO_OUTORDER_EDIT_NOT_ALLOWED`, `Share/Resources/MessageResources/MessageResources.Kho.cs:279`). Xóa: "…trước khi xóa lệnh này." (dòng 280). Chặn do `OutboundOrderIntegration.cs:42-46`.
   - Hoàn thành lệnh đã hoàn thành: "Lệnh xuất kho đã hoàn thành" (dòng 281).
   - Xóa/hoàn thành hàng loạt: tối đa 100 lệnh một lần, trùng id hoặc rỗng thì báo "Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh xuất kho)" (dòng 319; `OutboundOrderService.cs:68`).
6. **Công thức**: **Tình trạng vận chuyển của lệnh = tình trạng vận chuyển của phiếu xuất sinh ra từ lệnh**; chưa có phiếu thì "Chưa giao hàng". Tính lúc đọc, không lưu. `[ĐÃ XÁC MINH]` `OutboundOrderRules.cs:479-485`. Ví dụ: lệnh LXK00007 đã sinh PXK00017; phiếu đang "Đang giao hàng" thì cột của lệnh cũng hiện "Đang giao hàng".
7. **Trường hợp**: (a) lệnh mới lưu tạm: hiện "Đang thực hiện", tình trạng vận chuyển "Chưa giao hàng". (b) Hoàn thành hàng loạt: lệnh không đủ điều kiện bị bỏ qua và xếp vào danh sách "không thực hiện được" kèm lý do (`OutboundOrderService.cs:385-407`). (c) Cột "Số yêu cầu xuất NVL" và "Số lệnh sản xuất" chỉ có dữ liệu với lệnh loại Xuất kho sản xuất; các lệnh khác hiện "-".
8. **Liên kết**: Hoàn thành lệnh tạo phiếu ở tab Xuất kho (M7); Tham chiếu hai chiều (lệnh ghi số phiếu, phiếu ghi số lệnh). Xóa phiếu đó thì lệnh quay về Đang thực hiện (xem luồng L3 trong `xuatkho-luong.md`).

**Tình trạng triển khai**: chạy thật (BE thử trên MongoDB thật 30/10/2026; FE theo tài liệu "chưa thử trên trình duyệt" lúc viết, `[CHƯA XÁC MINH]` kết quả thử trình duyệt sau đó).

---

## M5. Form "Thêm/Sửa lệnh xuất kho" (4 loại)

1. **Mục đích**: lập hoặc chỉnh lệnh xuất. Chọn 1 trong 4 loại lệnh (ô **Loại lệnh**): **Xuất kho bán hàng**, **Xuất kho sản xuất**, **Xuất trả lại hàng mua**, **Xuất khác** (`outboundOrder.constants.ts:58-63`).
2. **Ai dùng**: quản lý kho/người giao việc.
3. **Thao tác từng bước**: (1) bấm **Thêm**; (2) chọn **Loại lệnh**; (3) chọn **Mã đối tượng** (khách hàng/nhà cung cấp/nhân viên tùy loại) để tự điền Tên đối tượng nhận hàng, Người liên hệ, Số điện thoại, Địa chỉ giao hàng, Diễn giải; (4) chọn **Kho xuất** (bắt buộc, một kho cho cả lệnh); (5) thêm dòng hàng: Mã hàng, ĐVT, **SL yêu cầu**, **SL thực xuất**, Số lô (Hạn sử dụng tự điền theo lô), mã quy cách (loại 2, 3, 4); (6) nút chân form: **Hủy · Lưu tạm · Hoàn thành**. Nút phụ ở bảng hàng: **Thêm dòng · Xóa hết dòng · Thêm ghi chú · Xuất đủ tất cả VTHH**.
4. **Trường quan trọng**:
   - **Bắt buộc**: Số lệnh xuất kho (tự điền LXK + 5 số, sửa được; `OutboundOrderRules.cs:20-23, 64-73`), Ngày lập lệnh, Kho xuất, ít nhất một dòng hàng. Hoàn thành thêm: ít nhất một dòng có SL thực xuất lớn hơn 0.
   - **Tự điền**: Người giao việc = họ tên người đang đăng nhập (không sửa); Diễn giải theo loại ("Xuất kho bán hàng", "Xuất kho sản xuất", "Xuất kho trả lại hàng mua", "Xuất kho khác", kèm " cho <tên>" khi chọn đối tượng); Hạn xuất kho = ngày hiện tại (sửa được).
   - **Riêng loại 1**: 5 số đo (Chiều dài, Chiều rộng, Chiều cao, Bán kính, Lượng) gõ tay, mặc định 0,00, **không ảnh hưởng tồn và không chép sang phiếu**; ô "Nhập số đơn đặt hàng" chỉ là khung trống.
   - **Riêng loại 2**: thêm Số yêu cầu, Người yêu cầu, Bộ phận yêu cầu; cột Mã sản phẩm (hàng Thành phẩm) và Số lệnh sản xuất (gõ tối đa 50 ký tự, không bắt buộc).
   - Đơn đặt hàng, Số yêu cầu xuất kho, Mã công trình, Đơn mua hàng, Đối tượng THCP, Tham chiếu: **chỉ giao diện, không lưu**.
   - Đối tượng cho phép theo loại (`OutboundOrderRules.cs:55`, Docs `Lenh-xuat-kho.md` mục 17): loại 1 khách hàng; loại 2 khách hàng + nhà cung cấp + nhân viên; loại 3 khách hàng + nhà cung cấp; loại 4 khách hàng + nhân viên.
5. **Trạng thái, quy tắc, chặn** (thông báo nguyên văn lấy từ `MessageResources.Kho.cs`):
   - Thiếu số lệnh: "Số lệnh xuất kho không được để trống" (246). Trùng số lệnh: "Số lệnh xuất kho đã tồn tại" (247).
   - Kho xuất sai/ngừng: "Kho xuất không hợp lệ (bắt buộc và phải đang hoạt động)" (258).
   - Không có dòng hàng: "Lệnh phải có ít nhất một dòng hàng hóa" (264). Tối đa 500 dòng (265).
   - SL yêu cầu: "SL yêu cầu phải lớn hơn 0 và tối đa 4 chữ số thập phân" (268). SL thực xuất: "SL thực xuất phải từ 0 và tối đa 4 chữ số thập phân (hàng có serial là số nguyên)" (269).
   - Loại 2, 3, 4, hàng có quy cách: SL thực xuất phải bằng tổng quy cách: "Số lượng thực xuất của mã hàng <{0}> phải bằng tổng số lượng các mã quy cách. Vui lòng kiểm tra lại." (276).
   - **Hoàn thành mà hàng có quy cách chưa chọn**: "Mã hàng <{0}> chưa chọn mã quy cách. Bạn vui lòng chọn mã quy cách trước khi hoàn thành." (277). **Loại 1 chặn MỌI dòng hàng có quy cách** (kể cả SL thực xuất 0 và hàng con combo); loại 2-4 chặn khi có SL thực xuất mà chưa chọn quy cách (`OutboundOrderRules.cs:383-390`) `[ĐÃ XÁC MINH]`. Lưu tạm vẫn được.
   - Combo không có hàng con: "Có combo chưa có hàng hóa chi tiết. Vui lòng thêm hàng hóa vào combo hoặc xóa combo" (233).
   - Không có dòng nào để xuất khi Hoàn thành: "Chưa có dòng hàng nào có số lượng thực xuất lớn hơn 0 để lập phiếu xuất kho" (278).
   - Người khác vừa sửa lệnh: "Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại" (282).
   - Cảnh báo (chỉ ở FE, có nút Hủy/Tiếp tục): "Số lượng thực xuất vượt quá yêu cầu" khi SL thực xuất lớn hơn SL yêu cầu (Docs mục 2). Vượt tồn khi Hoàn thành thì lỗi của phiếu, xem M7.
6. **Công thức**:
   - **Đánh dấu đủ** = SL thực xuất ≥ SL yêu cầu (`OutboundOrderRules.cs:344`). Dòng combo đủ khi có hàng con và mọi hàng con đủ (dòng 369).
   - **SL hàng con combo** = SL combo × SL trong định mức, làm tròn 4 chữ số thập phân (`features/xuat-kho/utils/outboundCombo.ts:48`). Ví dụ combo HH00019 SL 4, định mức 1 cái HH00014 và 2 cái HH00015 → hàng con 4 và 8.
   - **Dòng Tổng**: SL yêu cầu = cộng dòng thường + dòng combo, **bỏ hàng con**; SL thực xuất = cộng dòng thường (combo không có SL thực xuất) (`utils/outboundOrderForm.ts:305-314`). Ví dụ lệnh có HH_A yêu cầu 2/thực xuất 1, HH_B 2/1, combo SL 1 có hàng con 2/2: Tổng yêu cầu = 2+2+1 = 5, Tổng thực xuất = 1+1 = 2 (số 5 và 2 khớp ảnh MISA ghi trong Docs mục 11).
   - **Chi tiết đầy đủ** ở `xuatkho-cong-thuc.md`.
7. **Trường hợp**: (a) **Lưu tạm** không kiểm tra tồn. (b) **Hoàn thành** tạo phiếu; thiếu tồn thì phiếu lỗi và **lệnh KHÔNG hoàn thành**, không mất dữ liệu đã nhập. (c) Đổi loại lệnh giữa chừng: các cột riêng của loại cũ bị bỏ (cảnh báo mất dữ liệu). (d) Nhân bản lệnh: tạo lệnh mới Đang thực hiện, không mang số phiếu. (e) Đổi SL combo sau khi đã sửa tay hàng con: hộp xác nhận ghi đè.
8. **Liên kết**: Mã hàng/ĐVT/quy cách từ **Vật tư hàng hóa**; Kho xuất từ **Kho**; đối tượng từ **Khách hàng, Nhà cung cấp, Nhân viên**; Đơn vị từ **Cơ cấu tổ chức**; tồn theo lô lấy từ **sổ tồn kho** (cùng nguồn với phiếu xuất).

**Tình trạng triển khai**: chạy thật; ô đơn đặt hàng/đơn mua/mã công trình/đính kèm/tham chiếu là chỉ giao diện.

---

## M6. Hộp "Xem lệnh xuất kho" và "Nhật ký truy cập"

1. **Mục đích**: xem nhanh một lệnh và biết ai làm gì với lệnh.
2. **Ai dùng**: bất kỳ ai mở số lệnh (chữ xanh) ở danh sách.
3. **Thao tác**: bấm số lệnh → hộp xem. Lệnh Hoàn thành: nút **In** (chỉ nút), **Tiện ích** (Nhật ký truy cập, Nhân bản, Xóa), **Sửa**. Hoàn thành xong hiện thông báo xanh "Hoàn thành lệnh xuất kho LXK… và tự động sinh phiếu xuất kho số <số phiếu>" (Docs mục 1).
4. **Trường quan trọng**: toàn bộ đầu lệnh + bảng hàng (kèm hàng con combo, ghi chú); Người giao việc hiện ở đây (không phải ô trong form).
5. **Chặn**: Sửa/Xóa lệnh đã Hoàn thành bị chặn như M4.
6. **Công thức**: không có.
7. **Nhật ký** ghi các hành động Thêm, Sửa (liệt kê thay đổi), Hoàn thành, Xóa; khi phiếu bị xóa, lệnh ghi thêm một dòng Sửa "phiếu … đã bị xóa" (`OutboundOrderIntegration.cs:169-170`; `OutboundOrderAudit.cs`). `[ĐÃ XÁC MINH]`
8. **Liên kết**: số phiếu ở Tham chiếu dẫn sang phiếu xuất kho.

**Tình trạng triển khai**: chạy thật (nút In: chưa làm).

---

## M7. Tab "Xuất kho" (danh sách phiếu xuất kho)

1. **Mục đích**: **phiếu xuất kho** là chứng từ xuất thật; lưu phiếu là **trừ tồn** ngay. Có 4 loại: Xuất kho bán hàng, Xuất kho sản xuất, Trả lại hàng mua, Xuất khác.
2. **Ai dùng, khi nào**: thủ kho khi giao hàng ra khỏi kho; hoặc tự động sinh từ lệnh.
3. **Thao tác**: ô Tìm kiếm; **Thời gian** (Ngày xuất kho); Làm mới; Xuất Excel/Nhập từ Excel (chỉ nút); Thiết lập bảng; **Thêm** (chọn 1 trong 4 loại). Mỗi dòng 3 nút: **Sửa · Nhân bản · Xóa**. Chọn nhiều dòng: chỉ có **Xóa** (phiếu không xóa được thì vào danh sách "không xóa được" kèm lý do).
4. **Trường quan trọng** (cột): Số phiếu xuất kho, Ngày xuất kho, Tên đối tượng nhận hàng, Kho xuất, Chi nhánh, Diễn giải, Loại phiếu, Tham chiếu (có thêm số lệnh giao hàng GHTVC), **Tình trạng vận chuyển** (12 giá trị), Số lệnh sản xuất... Khung Chi tiết hàng hóa: Mã hàng, Tên hàng, Kho, ĐVT, SL xuất, Số lô, Hạn sử dụng.
5. **Chặn khi xóa**:
   - Phiếu đã nằm trong lệnh giao hàng: "Phiếu xuất kho đã được lệnh giao hàng {0} tham chiếu. Vui lòng xóa lệnh giao hàng trước khi xóa phiếu." (`KHO_ISSUE_DELIVERY_IN_USE`, `MessageResources.Kho.cs:413`; chặn tại `OutboundReceiptIntegration.cs:42`).
   - Kho đang bị đóng băng do kiểm kê: sổ chặn khi hoàn tác (thông báo "Vật tư hàng hóa {0} tại kho {1} đang bị đóng băng do phiếu kiểm kê {2}…", dòng 471; `OutboundReceiptIntegration.cs:46-48`).
   - Chiều ngược lại (không phải xóa phiếu xuất mà là xóa/sửa giảm **phiếu nhập** hoặc tồn đầu kỳ đã bị phiếu xuất dùng): "Không thể hoàn tác vì hàng hóa {0} tại kho {1} của chứng từ này đã được chứng từ {2} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước" (dòng 172). Muốn xóa phiếu nhập đó phải xóa phiếu xuất trước.
   - Thao tác hàng loạt: tối đa 100 phiếu (dòng 241).
6. **Công thức**: Tồn giảm theo từng dòng sổ; xem `xuatkho-cong-thuc.md` mục 2.
7. **Trường hợp**: xóa phiếu sinh từ lệnh → trả tồn và đưa lệnh về Đang thực hiện (M4, luồng L3). Nhân bản phiếu sinh từ lệnh chép cả dòng combo và con nhưng phiếu mới **không còn nguồn lệnh**.
8. **Liên kết**: Giao hàng tự vận chuyển lấy phiếu từ đây; báo cáo tồn kho/thẻ kho dùng số liệu phiếu (xem `xuatkho-lien-ket.md`).

**Tình trạng triển khai**: chạy thật.

---

## M8. Form "Thêm/Sửa phiếu xuất kho" (4 loại)

1. **Mục đích**: lập phiếu xuất bằng tay (không qua lệnh) hoặc sửa phiếu.
2. **Ai dùng**: thủ kho.
3. **Thao tác**: bấm **Thêm** → chọn loại → điền Thông tin chung (Kho xuất ngầm định, Chi nhánh, Mã đối tượng, Người nhận, Số điện thoại, Địa chỉ giao hàng, Nhân viên bán hàng, Đơn vị, Diễn giải, Tham chiếu, Số phiếu, Ngày xuất kho) → thêm dòng hàng → **Lưu** hoặc **Lưu và Thêm** hoặc **Hủy**. Nút phụ: **Thêm dòng · Xóa hết dòng · Thêm ghi chú**.
4. **Trường quan trọng**:
   - **Bắt buộc**: Số phiếu xuất kho (tự điền PXK + 5 số, `OutboundReceiptRules.cs:19, 101-104`), Ngày xuất kho, Kho của mỗi dòng, Mã hàng, SL xuất lớn hơn 0.
   - **Tự điền**: Diễn giải theo loại; Kho từng dòng = Kho xuất ngầm định (đổi được); Hạn sử dụng theo lô (chỉ đọc); Tình trạng vận chuyển mặc định "Chưa giao hàng".
   - Cột riêng: loại Sản xuất có Mã sản phẩm, Số lệnh sản xuất, Đối tượng THCP (chỉ giao diện); loại Trả lại hàng mua có Đơn mua hàng; loại Xuất khác có Đơn mua hàng, Đơn đặt hàng (đều chỉ giao diện).
5. **Quy tắc/chặn** (nguyên văn):
   - Thiếu số phiếu: "Số phiếu xuất kho không được để trống" (229); trùng: "Số phiếu xuất kho đã tồn tại" (230).
   - SL: "Số lượng xuất phải lớn hơn 0 và tối đa 4 chữ số thập phân" (238).
   - **Vượt tồn của kho** (409): "Số lượng xuất kho vượt quá số lượng tồn khả dụng trong kho. Bạn vui lòng kiểm tra lại số lượng xuất kho, đơn vị tính, kho xuất:" + từng dòng "- HH00021 Số lượng tồn khả dụng trong kho CS-CG là 20,00 Cái; Số lượng trên chứng từ 26,00 Cái" (242; ghép ở `OutboundReceiptService.cs:205-208`).
   - **Vượt tồn theo lô/hạn**: "Số lượng xuất kho của các lô và hạn sử dụng vượt quá số lượng tồn trong kho." + "- <HH00021> với số lô <slo09> và hạn sử dụng <30/10/2026> trong kho <CS-HĐ> còn tồn: 0,00" + "Vui lòng kiểm tra lại." (243).
   - **Vượt tồn theo mã quy cách**: "Số lượng xuất kho của các mã quy cách vượt quá số lượng tồn trong kho." (244).
   - Làm tồn âm theo dòng thời gian (nhập sau ngày xuất): "Không thể thực hiện vì làm tồn kho của hàng hóa {0} tại kho {1} bị âm" (171).
   - Đang bị đóng băng do kiểm kê: "Vật tư hàng hóa {0} tại kho {1} đang bị đóng băng do phiếu kiểm kê {2}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng." (471).
   - Phiếu đã thuộc lệnh giao hàng, đổi loại phiếu/kho xuất/dòng hàng: "Phiếu xuất kho đang nằm trong lệnh giao hàng {0}, chỉ được sửa thông tin chung (không sửa loại phiếu, kho xuất và dòng hàng)." (414). FE khóa ô và phủ mờ bảng hàng; BE là chốt chặn thật (`OutboundReceiptService.cs:304-305`).
6. **Công thức**: quy đổi ĐVT → ĐVT chính, kiểm tra 3 tầng (kho → lô+hạn → quy cách), tồn còn lại khi nhập nhiều dòng; xem `xuatkho-cong-thuc.md`.
7. **Trường hợp**: **Lưu và Thêm** giữ lại loại phiếu, kho, đối tượng, mọi dòng hàng, đổi số phiếu sang số kế tiếp và Ngày xuất kho sang giờ hiện tại, bỏ Tham chiếu. **Phím tắt F3/Ctrl+2/Ctrl+V và biểu tượng phím tắt/bánh răng/trợ giúp chưa làm** (Docs `Phieu-xuat-kho.md` mục 11).
8. **Liên kết**: sau Lưu → tồn giảm (sổ tác động tồn kho), tham chiếu hai chiều với lệnh (nếu sinh từ lệnh), sẵn sàng cho lệnh giao hàng.

**Tình trạng triển khai**: chạy thật. Ô "Nhập số lệnh xuất kho" ở phiếu vẫn chỉ là khung (phiếu từ lệnh chỉ sinh bằng nút Hoàn thành của lệnh).

---

## M9. Các hộp phụ khi chọn hàng của lệnh/phiếu

1. **Mục đích**: giúp chọn đúng lô, quy cách, chứng từ tham chiếu.
2. **Ai dùng**: người nhập dòng hàng.
3. **Thao tác**:
   - **Số lô**: bấm ô → bảng "Số lô · Hạn sử dụng · Số lượng tồn" chỉ gồm lô còn tồn trong kho của dòng; có Tìm nhanh (F3). Chọn lô thì Hạn sử dụng tự điền.
   - Liên kết **Chọn nhiều lô** → bảng có nút **Tự phân bổ** (điền dần theo FEFO).
   - **Chọn quy cách** → hộp "Chọn mã quy cách" (cột thuộc tính quy cách + Số lượng tồn + Số lượng xuất) với nút Hủy/Chọn.
   - **Chọn chứng từ tham chiếu**: chỉ khung, 34 loại chứng từ, danh sách luôn trống.
4. **Trường**: lô, hạn, giá trị quy cách, số lượng xuất.
5. **Chặn**: tổng số lượng quy cách phải bằng SL của dòng: "Số lượng mã quy cách của mã hàng <mã> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." (Docs `Phieu-xuat-kho.md` mục 3.5). `[ĐÃ XÁC MINH]` mã `KHO_RECEIPT_SPEC_QUANTITY_INVALID` (`MessageResources.Kho.cs:219`, dùng ở `Services/OutboundReceipts/OutboundReceiptRules.cs:368`). Lệnh xuất kho dùng câu riêng ở dòng 276.
6. **Công thức**: gợi ý lô **FEFO** (hạn gần nhất trước, lô không hạn sau cùng, cùng hạn thì theo tên lô) chỉ là **gợi ý ở giao diện**; BE không ép chọn lô nào. `[ĐÃ XÁC MINH]` `features/xuat-kho/utils/outboundStock.ts:82-92, 116-128`; BE không có phép xếp lô.
7. **Trường hợp**: một dòng chỉ một lô; muốn xuất nhiều lô thì nhiều dòng (hộp Chọn nhiều lô tự sinh dòng). Đổi kho thì xóa lô/hạn của dòng. Để trống lô nghĩa là xuất phần tồn không lô.
8. **Liên kết**: số liệu tồn lấy từ `GET outbound-receipts/stock-options` (sổ tồn kho).

**Tình trạng triển khai**: chạy thật (hộp chứng từ tham chiếu: chỉ giao diện).

---

## M10. Hộp "Xem phiếu xuất kho" và "Nhật ký truy cập"

1. **Mục đích**: xem phiếu và lịch sử thao tác. 2. **Ai dùng**: thủ kho, kế toán kho.
3. **Thao tác**: bấm số phiếu → hộp xem; **In** (chỉ nút), **Tiện ích** (Nhật ký truy cập, Nhân bản, Xóa), **Sửa**.
4. **Trường**: như M8; dòng combo hiện SL của combo (không ghi sổ) và hàng con ngay dưới.
5. **Chặn**: như M7, M8.
6. **Công thức**: Dòng Tổng của phiếu = cộng SL xuất các dòng thường; **bỏ dòng combo, hàng con, ghi chú** (`utils/outboundCombo.ts:126-128`).
7. **Nhật ký** ghi mọi Thêm/Sửa/Xóa vào `kho_audit_logs` (`OutboundReceiptService.cs:394`).
8. **Liên kết**: Tham chiếu dẫn tới lệnh xuất kho và lệnh giao hàng.

**Tình trạng triển khai**: chạy thật (In: chưa làm).

---

## M11. Tab "Quy trình"

1. **Mục đích**: dự kiến hiện sơ đồ quy trình. 2. **Ai dùng**: chưa dùng được.
3. **Thao tác**: bấm tab thì thấy vùng trống (không có chữ "đang phát triển", theo quyết định `Xuat-kho.md` mục 1). `[ĐÃ XÁC MINH]` `XuatKhoPage.tsx:154-168` không có nội dung cho tab này.
4-7. Không có trường, trạng thái, công thức hay trường hợp.
8. **Liên kết**: không có.

**Tình trạng triển khai**: chưa làm.

---

## M12. Trang "Giao hàng tự vận chuyển" (danh sách lệnh giao hàng)

1. **Mục đích**: **lệnh giao hàng** là quyết định "xe nào, ai lái, giao những phiếu xuất nào". Công ty tự giao bằng xe của mình. Trang liệt kê mọi lệnh.
2. **Ai dùng**: người điều phối giao hàng. Đường dẫn: Giao hàng → Giao hàng tự vận chuyển (`routes/routeConfig.tsx:69`, mã `giao-hang-tu-van-chuyen`).
3. **Thao tác**: nút chính **Điều phối** (mở form M13); ô Tìm kiếm; **Thời gian** (Ngày lập lệnh); **Tình trạng thực hiện** (7 giá trị); nút **Xem theo danh sách** (mặc định) / **Xem theo lịch** (báo "đang phát triển"); Làm mới; Xuất Excel; Thiết lập bảng. Rê chuột vào dòng: biểu tượng **Sửa**, **Xóa**. Chọn nhiều dòng: **Xóa**. Bấm số lệnh để xem (M14).
4. **Trường quan trọng** (22 cột, `features/giao-hang/constants/deliveryOrder.constants.ts:94-117`): Số lệnh giao hàng (dạng GHTVC00001), Ngày lập lệnh, Mã phương tiện, Tên phương tiện, Biển kiểm soát, Người giao hàng, Ghi chú, Tình trạng thực hiện, **Đơn đã hoàn tất/Tổng đơn**, Tham chiếu hiện mặc định. Ẩn: Người liên quan, Thời gian bắt đầu, **Thời gian kết thúc** (dự kiến), Thu tiền COD, Số tiền thực thu, Tiền mặt, Chuyển khoản, Còn thiếu, Người tạo/sửa. Hàng **Tổng cộng** ở dưới cộng 5 cột tiền, cộng trên **toàn bộ kết quả sau lọc** (không chỉ trang hiện tại; `DeliveryOrderService`/Docs mục 4.2).
5. **7 trạng thái của lệnh** (`Share/Enums/Kho/DeliveryOrderEnums.cs:20-42`): Chờ xác nhận (0), Chờ điều phối lại (1), Chờ vận chuyển (2), Đang vận chuyển (3), Hoàn thành (4), Thất bại (5), Đã hủy (6). **"Thất bại" có trong bộ lọc nhưng phần mềm không bao giờ tạo ra** `[ĐÃ XÁC MINH]` (grep `DeliveryOrderStatus.Failed` chỉ thấy nhãn ở `DeliveryOrderRules.cs:115`). Sửa/Xóa chỉ cho khi Chờ xác nhận, Chờ vận chuyển, Chờ điều phối lại (`DeliveryOrderRules.cs:142-146`).
   - Thông báo: sửa sai trạng thái "Chỉ sửa được lệnh giao hàng ở trạng thái Chờ xác nhận, Chờ vận chuyển hoặc Chờ điều phối lại" (400); xóa "Chỉ xóa được lệnh giao hàng ở trạng thái Chờ xác nhận, Chờ vận chuyển hoặc Chờ điều phối lại" (401).
6. **Công thức**: **Còn thiếu** = Tiền COD − Số tiền thực thu của cả lệnh, không âm (`DeliveryOrderRules.cs:380-386`). **Đơn đã hoàn tất/Tổng đơn** = số đơn ở trạng thái cuối (Giao hàng thành công hoặc Đã hủy) / tổng số đơn (`DeliveryOrderRules.cs:364`). Ví dụ lệnh 2 đơn, 1 thành công 1 đã hủy hiện "2/2". Chi tiết ở `xuatkho-cong-thuc.md`.
7. **Trường hợp**: danh sách đọc đầu lệnh cả miền rồi lọc trong bộ nhớ (Docs mục 4.5) nên số lệnh quá lớn sẽ chậm. `[SUY RA]`
8. **Liên kết**: phiếu xuất kho (tab Xuất kho) và Phương tiện vận chuyển.

**Tình trạng triển khai**: chạy thật (BE xanh 30/10/2026; FE chưa thử trình duyệt tại thời điểm viết tài liệu `[CHƯA XÁC MINH]` sau đó). Xuất Excel, Xem theo lịch, In: chưa làm.

---

## M13. Form "Điều phối giao hàng" (tạo, sửa, điều phối lại)

1. **Mục đích**: tạo lệnh giao hàng: chọn xe, người giao, các phiếu xuất cần giao, tiền thu hộ (COD), khối lượng, thứ tự giao.
2. **Ai dùng**: người điều phối.
3. **Thao tác từng bước**: (1) bấm **Điều phối**; (2) ô loại phiếu ở tiêu đề: **Lập từ đơn đặt hàng · Lập từ lệnh xuất kho · Lập từ phiếu xuất kho (giao theo đơn) · Lập từ phiếu xuất kho (giao theo phiếu)** (`deliveryOrder.constants.ts:42-47`); (3) tab 1 **Thông tin chung**: Mã phương tiện*, Người giao hàng*, Người liên quan, Ghi chú, Tham chiếu, Số lệnh giao hàng*, Ngày lập lệnh*, Thời gian bắt đầu, Thời gian kết thúc*; (4) tab 2 **Chọn phiếu xuất kho**: chọn **Kho xuất***, ô **Loại phiếu** (Tất cả, Xuất kho bán hàng, Xuất kho sản xuất, Xuất trả lại hàng mua, Xuất khác), tích từng phiếu hoặc **Chọn tất cả phiếu xuất kho**; mỗi phiếu có công tắc **Thu tiền COD** (bật thì nhập **Số tiền (VNĐ)***), ô **Khối lượng (kg)**, liên kết **Xem chi tiết hàng hóa**; (5) bên phải xem **Xác nhận lệnh điều phối**, kéo thả đổi thứ tự đơn, nút bản đồ **Xem lộ trình trên Google Maps**; (6) **Tạo lệnh điều phối**.
4. **Trường quan trọng**:
   - **Bắt buộc**: Mã phương tiện, Người giao hàng, Số lệnh (tự điền GHTVC + 5 số), Ngày lập lệnh, **Thời gian kết thúc**, Kho xuất, ít nhất một phiếu.
   - **Tự điền**: Tên phương tiện, Biển kiểm soát (chỉ đọc); Ngày lập lệnh và Thời gian bắt đầu = giờ hiện tại.
   - Ô chọn phương tiện chỉ hiện xe **đang sử dụng**; xe đang chạy vẫn chọn được (chỉ nhắc "Phương tiện đang thực hiện N đơn hàng").
5. **Quy tắc/chặn** (nguyên văn, `MessageResources.Kho.cs`):
   - "<Số lệnh giao hàng> không được để trống." (378) · "<Mã phương tiện> không được để trống." (382) · "<Người giao hàng> không được để trống." (384) · "<Kho xuất> không được để trống." (387) · "<Thời gian kết thúc> không được để trống." (389).
   - "<Thời gian bắt đầu> phải lớn hơn hoặc bằng <Ngày lập lệnh>." (390) · "<Thời gian kết thúc> phải lớn hơn <Thời gian bắt đầu>." (391) (`DeliveryOrderRules.cs:229-230`).
   - "Vui lòng chọn ít nhất một đơn hàng để giao" (392).
   - COD bật: "<Số tiền (VNĐ)> thu COD phải lớn hơn 0." (394). Khối lượng: "Khối lượng phải lớn hơn hoặc bằng 0, tối đa 2 chữ số thập phân" (393).
   - Phiếu đã nằm ở lệnh khác: "Phiếu {0} đã nằm trong lệnh giao hàng {1}" (397, HTTP 409).
   - Phiếu không hợp lệ: "Phiếu xuất kho <{0}> không hợp lệ để giao hàng (không tồn tại, không phải Xuất kho bán hàng, sai kho xuất hoặc tình trạng vận chuyển không cho phép)" (396). **Lưu ý: câu chữ còn nhắc "không phải Xuất kho bán hàng" dù từ 04/11/2026 phần mềm cho cả 4 loại phiếu** (xem `xuatkho-lech.md`).
   - Số lệnh trùng: "Số lệnh giao hàng đã tồn tại" (379). Người khác vừa sửa: "Lệnh giao hàng đã bị người khác thay đổi, vui lòng tải lại và thử lại." (404).
   - **Cảnh báo vượt hạn mức chở** (khung đỏ, **không chặn lưu**): "Vượt định mức tối đa cho phép. Tổng khối lượng các đơn hàng đã chọn vượt quá trọng tải cho phép (…kg > …kg, …). Vui lòng bỏ bớt hoặc chọn đơn hàng khác." (`features/giao-hang/components/DeliveryOrderForm.tsx:359-360`).
6. **Công thức**: Hạn mức chở, Tổng khối lượng, Tổng COD: xem `xuatkho-cong-thuc.md`.
7. **Trường hợp**: (a) kho đã chọn mà không có phiếu hợp lệ thì không tạo được lệnh. (b) Đổi loại phiếu hoặc đổi Kho xuất khi đã tích phiếu: hộp xác nhận rồi xóa các phiếu đã tích; riêng đổi **Loại phiếu (lọc)** thì **giữ** phiếu đã tích. (c) Ba loại lập lệnh đầu (đơn đặt hàng, lệnh xuất kho, phiếu xuất giao theo đơn) **chưa có nguồn**: tab 2 chỉ báo "Không tìm thấy <…>. Vui lòng kiểm tra lại." (d) Sửa lệnh Chờ vận chuyển → lệnh quay về Chờ xác nhận (`DeliveryOrderRules.cs:328`). (e) Điều phối lại (lệnh Chờ điều phối lại) mở đúng form này; lưu xong về Chờ xác nhận.
8. **Liên kết**: giữ chỗ phiếu (phiếu mang số lệnh, không chọn vào lệnh khác); xe lấy từ **Phương tiện vận chuyển**; người giao/liên quan từ **Nhân viên**; kho từ **Kho**.

**Tình trạng triển khai**: chạy thật cho loại "Lập từ phiếu xuất kho (giao theo phiếu)"; chưa làm nguồn cho 3 loại còn lại. Tối ưu lộ trình, quãng đường: chưa làm (hiện "-" hoặc "CXĐ").

---

## M14. Màn "Xem lệnh giao hàng" (thao tác lệnh và từng đơn)

1. **Mục đích**: theo dõi và đổi trạng thái lệnh và từng đơn (phiếu) trong lệnh.
2. **Ai dùng**: người giao hàng (xác nhận, bắt đầu, báo kết quả) và người điều phối. **Hiện chưa kiểm tra "chỉ người giao hàng mới được thao tác"**: `DeliveryOrderRules.CanActAsDeliverer` luôn trả `true` (`DeliveryOrderRules.cs:135`) `[ĐÃ XÁC MINH]`.
3. **Thao tác** (nút ở chân màn theo trạng thái, `DeliveryOrderView.tsx:469-482`):
   | Trạng thái lệnh | Nút |
   |---|---|
   | Chờ xác nhận | Xóa · Sửa · Từ chối · Xác nhận |
   | Chờ vận chuyển | Xóa · Sửa · Bắt đầu giao hàng |
   | Đang vận chuyển | Hủy giao hàng (cả lệnh) |
   | Chờ điều phối lại | Xóa · Điều phối lại |
   | Hoàn thành, Đã hủy, Thất bại | chỉ xem |
   Chọn một đơn trong "Đơn hàng đi giao" rồi dùng nút theo tình trạng đơn: Đang giao hàng hoặc Giao lại → **Hủy giao hàng · Thất bại · Hoàn thành**; Giao hàng thất bại → **Hủy giao hàng · Giao lại**; Giao hàng thành công, Đã hủy → không còn nút (`DeliveryOrderRules.cs:162-170`).
4. **Trường quan trọng**: Thông tin chung (Trạng thái thực hiện, Lý do hủy/từ chối, Thời gian dự kiến, Phương tiện, Người giao hàng, Kho xuất, Tham chiếu, Tổng tiền COD, Tổng khối lượng); mỗi đơn: số phiếu, đối tượng, địa chỉ, COD "thực thu / COD", Người nhận, Điện thoại. Hộp **Hoàn thành**: Hình thức thanh toán (Tiền mặt mặc định / Chuyển khoản), Số tiền thực thu (VNĐ) điền sẵn = COD, Số tiền còn thiếu (ô khóa), Ghi chú.
5. **Chặn và thông báo**:
   - Hủy cả lệnh khi đã có đơn Giao hàng thành công: hộp "Hủy không thành công" với nội dung "Lệnh giao hàng đã có đơn hàng được giao. Bạn không thể hủy lệnh giao hàng này." (402; `DeliveryOrderRules.cs:445`).
   - Trạng thái đã đổi do người khác: "Trạng thái đã thay đổi, vui lòng tải lại." (403).
   - Thiếu lý do khi Từ chối/Hủy/Thất bại: "<Lý do> không được để trống." (398).
   - Thực thu: "<Số tiền thực thu> phải lớn hơn hoặc bằng 0 và không vượt quá số tiền COD" (395).
   - Ai không phải người giao hàng thao tác: thông báo "Chỉ Người giao hàng của lệnh mới thực hiện được thao tác này" (405) **hiện chưa bao giờ xảy ra** vì chưa kiểm tra.
6. **Công thức**: tổng thực thu/tiền mặt/chuyển khoản chỉ cộng đơn **Giao hàng thành công** có COD; xem `xuatkho-cong-thuc.md`.
7. **Trường hợp**: (a) Đơn nào xong trước thì **nhảy lên đầu** danh sách. (b) Khi **mọi đơn ở trạng thái cuối** lệnh **tự Hoàn thành**, kể cả khi tất cả đơn bị hủy (`DeliveryOrderRules.cs:477-482`). (c) Giao lại không giới hạn số lần ("Giao lại lần N"). (d) Nút "Xem lộ trình trên Google Maps" mở tab mới; chỉ hỗ trợ xem đường, không đổi dữ liệu (tối đa 10 điểm giao, đơn Đã hủy bị bỏ). (e) Nút In, Đính kèm: báo "đang phát triển".
8. **Liên kết**: mỗi bước đổi **Tình trạng vận chuyển** của phiếu xuất (và qua đó của lệnh xuất kho) và trạng thái Sẵn sàng/Chưa sẵn sàng của phương tiện.

**Tình trạng triển khai**: chạy thật; quyền Người giao hàng chưa làm; In, Đính kèm chưa làm.

---

## M15. "Lịch sử hoạt động" và "Nhật ký truy cập" của lệnh giao hàng

1. **Mục đích**: ghi lại ai làm gì, lúc nào, với lệnh giao hàng.
2. **Ai dùng**: người điều phối, kiểm tra khi có tranh chấp.
3. **Thao tác**: ở màn xem lệnh, ngăn bên phải **Lịch sử hoạt động** liệt kê câu mô tả theo giờ (mới nhất ở trên); bấm **Xem chi tiết** mở hộp **Nhật ký truy cập** (bảng Tên người dùng, Thời gian, Hành động, Mô tả chi tiết). Form sửa mở thẳng hộp Nhật ký.
4. **Trường**: hành động gồm Thêm, Sửa, Xóa, Xác nhận, Từ chối, Bắt đầu giao hàng, Hủy lệnh, Cập nhật trạng thái, Điều phối lại, Hoàn thành lệnh (tự động) (Docs `Giao-hang.md` mục 3.7 và 4.1).
5. **Chặn**: không có.
6. **Công thức**: không có.
7. **Trường hợp**: "Xem chi tiết" luôn mở bảng nhật ký của cả lệnh (không lọc riêng bản ghi đã bấm) (Docs mục 5.3).
8. **Liên kết**: dùng chung bảng `kho_audit_logs`; mỗi bản ghi lưu thêm câu mô tả sẵn (`Sentence`).

**Tình trạng triển khai**: chạy thật.

---

## M16. Trang "Giao hàng qua đơn vị vận chuyển"

1. **Mục đích**: sau này dùng cho hàng gửi qua hãng vận chuyển bên ngoài (cần kết nối hệ thống của hãng).
2. **Ai dùng**: chưa dùng được.
3. **Thao tác**: đầu trang có nút **Thêm** và liên kết **Kết nối đơn vị vận chuyển**; bấm cả hai chỉ hiện hộp "Chưa kết nối đơn vị vận chuyển" ("Chưa có kết nối với đơn vị vận chuyển. Vui lòng thiết lập kết nối trước khi tạo lệnh giao hàng."), nút **Đóng / Thiết lập ngay** (nút sau chỉ báo "đang phát triển"). Có Tìm kiếm, Thời gian, ô **Đơn vị vận chuyển** (chỉ có "Tất cả").
4. **Trường**: 20 cột như Số lệnh giao hàng, Mã vận đơn, Người gửi, Địa chỉ gửi hàng, Người nhận, Ca lấy hàng (Sáng, Chiều, Tối, Cả ngày), Tình trạng vận chuyển (10 giá trị).
5-6. Không có chặn nghiệp vụ, không có công thức.
7. **Trường hợp**: bảng trống; thêm `?demo=1` hiện 3 lệnh mẫu "mock" (`features/giao-hang/data/carrierDeliveryDemo.ts`).
8. **Liên kết**: không nối BE nào. `[ĐÃ XÁC MINH]` Không có controller cho chức năng này.

**Tình trạng triển khai**: dữ liệu mẫu / chưa làm (chỉ giao diện).

---

## M17. Trang "Phương tiện vận chuyển" (phần liên quan tới xuất/giao hàng)

1. **Mục đích**: danh mục xe dùng khi điều phối (mã, tên, biển, loại xe máy/ô tô, trọng tải). Mô tả đầy đủ màn này thuộc nhóm danh mục (file `Phuong-tien-van-chuyen.md`); ở đây chỉ nêu phần giao hàng dùng.
2. **Ai dùng**: quản trị danh mục; điều phối khi chọn xe.
3. **Thao tác liên quan**: khai báo **Trọng tải** (Tấn hoặc Kg) cho xe.
4. **Trường dùng cho giao hàng**: Trọng tải + đơn vị (hạn mức chở); loại xe (Xe máy/Ô tô); trạng thái **Sẵn sàng/Chưa sẵn sàng**; **Số lệnh thực hiện**.
5. **Quy tắc**: xe nhận lệnh Đang vận chuyển thì **Chưa sẵn sàng**, hết lệnh thì **Sẵn sàng** (`DeliveryOrderRules.cs:564-570`). Xóa xe đã có lệnh giao hàng bị chặn (Docs mục 4.4).
6. **Công thức**: Số lệnh thực hiện = số lệnh của xe ở trạng thái Đang vận chuyển + Hoàn thành + Đã hủy (không đếm lệnh chưa chạy) (`DeliveryOrderRules.cs:566`).
7. **Trường hợp**: xe không khai báo trọng tải: dùng mặc định xe máy 55 kg, ô tô 2000 kg.
8. **Liên kết**: M13 (chọn xe), M12 (hiện mã/tên/biển).

**Tình trạng triển khai**: chạy thật (phần giao hàng đã nối).

---

## Phụ: "Seed xuất kho" (dữ liệu mẫu)

Tài liệu `Seed-xuat-kho.md` (04/11/2026) **chỉ là kịch bản đề xuất** cho 6 phiếu mẫu PXK-T1-01 đến PXK-T1-06 (4 loại phiếu cho hàng HH00001-HH00008 và 2 phiếu cho 4 hàng check HH00011-HH00014). Trạng thái ghi trong tài liệu: "chờ chủ dự án duyệt, CHƯA đưa vào DB, chỉ seed khi nói chốt". `[ĐÃ XÁC MINH]` Tìm toàn bộ `*.cs`, `*.json` trong `kho-backend` không có đoạn mã seed phiếu xuất (chỉ có tài liệu). Không chạy seed trong quá trình viết tài liệu này. Dữ liệu minh họa trong các file `xuatkho-*.md` là ví dụ tính tay, không phải dữ liệu thật.

---

*Chưa kiểm render Mermaid (file này không có sơ đồ; sơ đồ nằm ở `xuatkho-luong.md`).*
