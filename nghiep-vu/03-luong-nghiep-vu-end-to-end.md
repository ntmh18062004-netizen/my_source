# Luồng nghiệp vụ end-to-end

File này trả lời: một việc từ đầu đến cuối đi qua những màn nào, ai làm gì, hệ thống tự làm gì. Chia theo 5 nhóm: Danh mục, Nhập kho, Xuất kho và giao hàng, Điều chuyển/kiểm kê/lắp ráp, Báo cáo. Mỗi luồng có sơ đồ swimlane, bảng bước và bảng trước/sau.


---

<!-- Nhóm: Danh mục -->
# Danh mục và dữ liệu gốc: các luồng nghiệp vụ từ đầu đến cuối

**File này trả lời câu hỏi:** một người thật làm từng việc trong nhóm Danh mục theo thứ tự nào, phần mềm tự làm gì ở mỗi bước, số liệu trước và sau ra sao, và khi từ chối/hủy/làm một phần thì chuyện gì xảy ra.
Gồm 4 luồng: (L1) thiết lập ban đầu theo thứ tự; (L2) tạo hàng hóa có quy cách, lô, hạn dùng, đơn vị quy đổi; (L3) ngừng sử dụng và xóa danh mục đang được dùng; (L4) đồng bộ lại khi BaseIndex thay đổi. Cuối file có bảng trạng thái của từng đối tượng.
Tên người, mã, số liệu là **ví dụ minh họa** (lấy cảm hứng từ dữ liệu mẫu trong Docs), không phải dữ liệu thật của khách. Phiên bản đối chiếu: BE `7415193`, FE `869846a`, 09/11/2026. Nhãn: `[ĐÃ XÁC MINH]`, `[THEO TÀI LIỆU]`, `[SUY RA]`, `[CHƯA XÁC MINH]`.

Cách đọc sơ đồ: chữ nhật = một bước; hình thoi = một quyết định; **nét đứt** = việc làm ngoài phần mềm KHO hoặc chưa có trong phần mềm. Số trong ngoặc (1), (2)… trùng với bảng bước ngay dưới sơ đồ. Mọi sơ đồ **chưa kiểm render** (không chạy được công cụ vẽ trong lúc viết).

---

## L1. Thiết lập ban đầu theo thứ tự

**Kịch bản.** Công ty Sasuco vừa cài phần mềm KHO. Chị Lan (quản trị dữ liệu) cần dựng nền: tổ chức, kho, đơn vị tính, nhóm, hàng hóa, nhà cung cấp/khách hàng, nhân viên, phương tiện. Chị làm đúng thứ tự dưới đây vì mỗi bước cần dữ liệu của bước trước.

**Thứ tự khuyến nghị và lý do** (khóa ngoại thật):

| Thứ | Danh mục | Vì sao đứng đây | Ép buộc? |
|---|---|---|---|
| 1 | Cơ cấu tổ chức (đồng bộ) | Kho **bắt buộc** có ít nhất 1 chi nhánh lấy từ đây | Bắt buộc trước Kho |
| 2 | Kho | Cần có kho trước khi nhập tồn đầu kỳ và mọi phiếu | Bắt buộc trước chứng từ |
| 3 | Đơn vị tính | Hàng chọn đơn vị chính và đơn vị chuyển đổi từ đây | Nên trước Hàng hóa (đơn vị chính không bắt buộc, nhưng thiếu thì không khai được đơn vị chuyển đổi) |
| 4 | Nhóm vật tư hàng hóa | Hàng chọn nhiều nhóm | Tùy chọn |
| 5 | Vật tư hàng hóa | Là danh mục lớn nhất, tham chiếu 3 và 4 và NCC | |
| 6 | Nhà cung cấp, Khách hàng | Hàng gắn nhà cung cấp ở tab Nhà cung cấp; phiếu nhập/xuất cần đối tượng | Nếu muốn điền tab Nhà cung cấp của hàng ngay thì làm NCC **trước** bước 5 |
| 7 | Nhân viên (đồng bộ) | Tên đơn vị công tác lấy từ bước 1; làm người phụ trách xe | Nên sau 1 |
| 8 | Phương tiện vận chuyển | Chọn người phụ trách từ nhân viên đang làm việc | Người phụ trách tùy chọn |

`[ĐÃ XÁC MINH]` các ràng buộc: chi nhánh bắt buộc `Services/Warehouses/WarehouseRules.cs:52`, `WarehouseService.cs:109`; đơn vị chuyển đổi cần đơn vị chính `Services/Items/ItemRules.cs:149`; NCC trong hàng phải đang sử dụng `ItemRules.cs:212`; người phụ trách là nhân viên đang làm việc `Services/Vehicles/VehicleService.cs:151,299`.

### L1-A. Tổ chức và Kho

```mermaid
flowchart LR
  subgraph QT["Quản trị dữ liệu (chị Lan)"]
    A1["(1) Danh mục > Cơ cấu tổ chức, bấm Đồng bộ với BaseIndex"]
    A2["(4) Xem cây, sửa Mã số thuế nếu cần"]
    A3["(5) Danh mục > Kho, bấm Thêm"]
    A4["(6) Nhập Mã kho, Tên kho, chọn Chi nhánh, bấm Lưu"]
  end
  subgraph HT["Hệ thống"]
    H1["(2) Khóa đồng bộ theo công ty và gọi BaseIndex bằng đăng nhập của người bấm"]
    H2{"(3) Lấy đủ dữ liệu?"}
    H3["(3a) Thêm, cập nhật, ngừng nút; báo Thêm N, cập nhật N, ngừng N"]
    H4["(3b) Báo lỗi và giữ dữ liệu cũ"]
    H5{"(7) Mã kho trùng hoặc chi nhánh không hợp lệ?"}
    H6["(8) Lưu kho với trạng thái Đang hoạt động"]
    H7["(7a) Báo lỗi tại ô, không lưu"]
  end
  subgraph BI["BaseIndex (hệ thống nguồn, làm ngoài KHO)"]
    B1["Giữ cây tổ chức gốc"]
  end
  A1 --> H1
  H1 -.-> B1
  B1 -.-> H2
  H2 -->|Có| H3
  H2 -->|Không| H4
  H3 --> A2
  A2 --> A3
  A3 --> A4
  A4 --> H5
  H5 -->|Có| H7
  H5 -->|Không| H6
  classDef ngoai stroke-dasharray: 5 5
  class B1 ngoai
```
Chú thích: chữ nhật = bước, thoi = quyết định, nét đứt = làm ngoài phần mềm KHO (BaseIndex).

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Quản trị | Danh mục → Cơ cấu tổ chức, bấm **Đồng bộ với BaseIndex** | Gửi yêu cầu đồng bộ | `kho-portal/features/co-cau-to-chuc/pages/CoCauToChucPage.tsx:145` |
| 2 | Hệ thống | Khóa theo công ty (người thứ hai nhận "Đang đồng bộ cơ cấu tổ chức, vui lòng thử lại sau"); gọi BaseIndex với JWT của người bấm | Lấy cây tổ chức | `Services/OrgUnits/OrgUnitService.cs:85-89` |
| 3 | Hệ thống | Lấy đủ thì lập kế hoạch thêm/cập nhật/ngừng và ghi một lần | Báo "Đồng bộ thành công: thêm N, cập nhật N, ngừng N" | `OrgUnitService.cs:96-105`; `OrgUnitSyncPlanner.cs:93-121` |
| 3b | Hệ thống | BaseIndex lỗi, token hết hạn | "Không lấy được dữ liệu cơ cấu tổ chức từ BaseIndex", dữ liệu cũ nguyên vẹn | `OrgUnitService.cs:89` |
| 4 | Quản trị | Rê chuột vào dòng, **Sửa**, nhập **Mã số thuế** (10 số hoặc 10-3), **Lưu** | Ghi mã số thuế, thời điểm và người sửa | `Validators/OrgUnits/TaxCodeRules.cs:9`; `OrgUnitService.cs:69-73` |
| 5 | Quản trị | Danh mục → Kho (hoặc Quản lý kho → Danh mục kho), bấm **Thêm** | Mở form | `kho-portal/layout/navConfig.ts:48,91` |
| 6 | Quản trị | Nhập Mã kho (không tự sinh), Tên kho, chọn Chi nhánh (ô cây có ô tích), Địa chỉ, Mã kho kế toán; **Lưu** | Gửi yêu cầu lưu | `WarehouseRules.cs:48-60` |
| 7 | Hệ thống | Kiểm tra: mã không trống, ≤ 50, không trùng; chi nhánh 1-50, tồn tại, **đang hoạt động và còn ở nguồn** | Lỗi "Mã kho đã tồn tại", "Chi nhánh không được để trống", "Chi nhánh không hợp lệ (...)" nếu sai | `WarehouseRules.cs:52-54,99-103` |
| 8 | Hệ thống | Lưu kho, trạng thái Đang hoạt động, Nguồn dữ liệu = Tự tạo | Kho hiện trong danh sách, mới sửa nằm đầu | `WarehouseService.cs:99-125` |

**Trước và sau (số liệu):**

| Thời điểm | Cơ cấu tổ chức | Kho | Ghi chú |
|---|---|---|---|
| Trước | 0 nút | 0 kho | Ô Chi nhánh của form Thêm kho không có gì để chọn |
| Sau bước 3 | 12 nút (1 công ty, 2 chi nhánh, 8 phòng ban "Cơ sở", 1 cửa hàng): Thêm 12, cập nhật 0, ngừng 0 | 0 kho | Mã số thuế các nút còn trống |
| Sau bước 8 | 12 nút | 1 kho `KHO-HD` "Kho Hà Đông" gắn "Chi nhánh Hà Đông" | Tồn kho chưa có |

**Nhánh từ chối / hủy / làm một phần:**
- Chưa đồng bộ mà vào Kho bấm Lưu: lỗi **Chi nhánh không được để trống** (không có gì để chọn).
- Đồng bộ kho từ BaseIndex (nếu dùng nút **Đồng bộ với BaseIndex** ở màn Kho): dòng thiếu chi nhánh bị **bỏ qua một phần**, các dòng còn lại vẫn nhập; ví dụ `KH001` "Kho Sài Gòn" lấy, `KHO001` "Kho Đội Cấn" lấy, `KHO8872` "Kho tổng cục" báo `KHO8872: thiếu chi nhánh` (ví dụ lấy từ Kho.md mục 7.2, cần đồng bộ Cơ cấu tổ chức **trước**). `[THEO TÀI LIỆU]`.
- Hai người cùng bấm đồng bộ: người sau bị từ chối (khóa trong bộ nhớ của một máy chủ).
- Hủy: đóng form khi có thay đổi → hộp **Thoát và không lưu?**, chọn Ở lại hoặc Thoát.

### L1-B. Đơn vị tính, Nhóm, Hàng hóa

```mermaid
flowchart LR
  subgraph QT["Quản trị dữ liệu"]
    A1["(1) Đơn vị tính: Thêm Thùng, Gói"]
    A2["(3) Nhóm: Thêm HH rồi HH-1 thuộc HH"]
    A3["(5) Vật tư hàng hóa: Thêm, chọn tính chất, nhập Tên hàng"]
    A4["(6) Chọn Đơn vị tính chính, Nhóm, Đơn vị chuyển đổi, Lưu"]
  end
  subgraph HT["Hệ thống"]
    H1["(2) Kiểm tra tên không trùng, lưu Đang sử dụng"]
    H2["(4) Kiểm tra mã nhóm, độ sâu tối đa 10 cấp"]
    H3["(5a) Điền sẵn mã HH và 5 chữ số"]
    H4{"(7) Dữ liệu hợp lệ?"}
    H5["(8) Lưu hàng, tồn bằng 0,00"]
    H6["(7a) Báo lỗi tại ô"]
  end
  A1 --> H1
  H1 --> A2
  A2 --> H2
  H2 --> A3
  A3 --> H3
  H3 --> A4
  A4 --> H4
  H4 -->|Không| H6
  H4 -->|Có| H5
```
| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Quản trị | Danh mục → Đơn vị tính → **Thêm**, nhập "Thùng", **Lưu và Thêm**, nhập "Gói", **Lưu** | Hai đơn vị | `Services/Units/UnitService.cs:109` |
| 2 | Hệ thống | Cắt khoảng trắng, so trùng tên (không phân biệt hoa thường, giữ dấu), lưu **Đang sử dụng** | Nếu trùng: "Đơn vị tính đã tồn tại" | `Services/Units/UnitRules.cs:25-26,35-38` |
| 3 | Quản trị | Danh mục → Nhóm vật tư, hàng hóa → **Thêm** "HH" / "Hàng hóa"; **Thêm** "HH-1" / "Hàng chế biến sẵn" với **Thuộc nhóm VTHH** = HH | Cây HH → HH-1 | `ItemGroupService.cs:86` |
| 4 | Hệ thống | Kiểm tra mã ≤ 50 và không trùng, cha đang sử dụng, không vòng lặp, ≤ 10 cấp | Lỗi nếu sai (xem file trường hợp) | `ItemGroupRules.cs:35-68` |
| 5 | Quản trị | Danh mục → Vật tư, hàng hóa → **Thêm**; ô tính chất để **Hàng hóa**; nhập Tên hàng | Form có tab Thông tin chung / Định mức tồn kho / Nhà cung cấp | `ItemFormDialog.tsx:82-83` |
| 5a | Hệ thống | Điền sẵn mã kế tiếp `HH00001` | Ô Mã hàng đã có mã | `ItemCodeGenerator.cs:14-29` |
| 6 | Quản trị | Chọn Đơn vị tính chính, các Nhóm (nhóm HH được điền sẵn), mở **Đơn vị chuyển đổi**, **Lưu** | Gửi yêu cầu | |
| 7 | Hệ thống | Kiểm tra bắt buộc Mã hàng, Tên hàng; đơn vị đang sử dụng; nhóm đang sử dụng; đơn vị chuyển đổi hợp lệ; quy cách; công thức; tồn tối thiểu/tối đa; nhà cung cấp | Xem file trường hợp | `ItemRules.cs:80-197` |
| 8 | Hệ thống | Lưu hàng **Đang sử dụng**; tồn hiện **0,00** | Hàng nằm trong bảng; ba nút đếm cập nhật | `ItemService.cs:184-209` |

**Trước và sau:** Trước: 0 đơn vị, 0 nhóm, 0 hàng. Sau: 2 đơn vị (Thùng, Gói), 2 nhóm (HH, HH-1), 1 hàng `HH00001`; cột Số lượng tồn = 0,00; ba nút Tất cả 1 / Sắp hết 0 / Hết hàng 1 (vì tồn 0 ≤ 0 tính là **Hết hàng**).

**Nhánh:** chưa có đơn vị mà khai đơn vị chuyển đổi → "Phải chọn đơn vị tính chính trước khi khai báo đơn vị chuyển đổi". Mã hàng nhập tay trùng → "Mã hàng đã tồn tại". Hai người cùng bấm Lưu mã `HH00002`: chỉ mục duy nhất chặn bản thứ hai, người sau nhận "Mã hàng đã tồn tại" (`ItemService.cs:203-206`). [ĐÃ XÁC MINH]

### L1-C. Nhà cung cấp, Khách hàng, Nhân viên, Phương tiện

```mermaid
flowchart LR
  subgraph QT["Quản trị dữ liệu"]
    A1["(1) Nhà cung cấp: Thêm NCC, nhập Tên"]
    A2["(3) Khách hàng: Thêm hoặc Đồng bộ với BaseIndex"]
    A3["(5) Nhân viên: Đồng bộ với BaseIndex"]
    A4["(7) Phương tiện: Thêm, nhập Mã, Tên, Biển, chọn Người phụ trách"]
  end
  subgraph HT["Hệ thống"]
    H1["(2) Điền sẵn mã NCC00001, kiểm tra trùng mã"]
    H2["(4) Sinh mã KH00001; đồng bộ bỏ qua mã trùng và báo"]
    H3["(6) Đọc 3 lượt theo trạng thái, đối chiếu tổng, lưu nếu đủ"]
    H4{"(8) Mã, biển số trùng? Người phụ trách đang làm việc?"}
    H5["(9) Lưu xe: Đang sử dụng, Sẵn sàng, 0 lệnh"]
    H6["(8a) Báo lỗi tại ô"]
  end
  A1 --> H1
  H1 --> A2
  A2 --> H2
  H2 --> A3
  A3 --> H3
  H3 --> A4
  A4 --> H4
  H4 -->|Có| H6
  H4 -->|Không| H5
```
| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Quản trị | Danh mục → Nhà cung cấp → **Thêm**, chọn Tổ chức hoặc Cá nhân | Form | `features/party/components/PartyFormDialog.tsx` |
| 2 | Hệ thống | Điền sẵn mã `NCC` + 5 chữ số; kiểm tra bắt buộc, định dạng điện thoại/email, mã trùng | Lưu hoặc lỗi | `PartyRules.cs:58-76,168-182` |
| 3 | Quản trị | Danh mục → Khách hàng → **Thêm**, hoặc **Đồng bộ với BaseIndex** | Có khách tự tạo và/hoặc khách đồng bộ | `PartySyncButton.tsx:66` |
| 4 | Hệ thống | Mã `KH00001`…; khi đồng bộ gặp mã trùng khách tự tạo: bỏ qua và báo mã | Thông báo giữ 15 giây | `PartyRules.cs`; `Services/Integration/SourceSync.cs:166,195` |
| 5 | Quản trị | Danh mục → Nhân viên → **Đồng bộ với BaseIndex** | | `NhanVienPage.tsx:186` |
| 6 | Hệ thống | Đọc ba lượt, gộp, đối chiếu `total`; lỗi hoặc thiếu thì không ghi gì | "Đồng bộ thành công: thêm N, cập nhật N, ngừng N" | `Services/Employees/EmployeeSync.cs:56-73` |
| 7 | Quản trị | Danh mục → Phương tiện vận chuyển → **Thêm**; ô **Người phụ trách** chọn nhân viên | | `PhuongTienVanChuyenPage.tsx` |
| 8 | Hệ thống | Mã, biển không trống và không trùng; người phụ trách phải đang làm việc | Lỗi "Mã phương tiện đã tồn tại" / "Biển kiểm soát đã tồn tại" / "Người phụ trách không hợp lệ" | `VehicleRules.cs:44-48`; `VehicleService.cs:151,172` |
| 9 | Hệ thống | Lưu: Trạng thái **Đang sử dụng**, Trạng thái chờ lệnh **Sẵn sàng**, Số lệnh thực hiện **0** | Xe sẵn sàng cho lệnh giao hàng | `Docs/Phuong-tien-van-chuyen.md` mục 2.2 `[THEO TÀI LIỆU]` |

**Trước và sau:** Trước: 0 NCC, 0 khách, 0 nhân viên, 0 xe. Sau (ví dụ): 3 NCC (NCC00001-NCC00003), 5 khách (2 tự tạo KH00001-2, 3 đồng bộ), 120 nhân viên (đồng bộ: thêm 120), 2 xe (1 ô tô trọng tải 2 Tấn = hạn mức 2.000 kg, 1 xe máy không khai trọng tải = hạn mức 55 kg).
**Nhánh:** nhân viên đồng bộ thiếu 1 bản ghi so với tổng → "Không lấy đủ dữ liệu nhân viên từ BaseIndex, dữ liệu cũ được giữ nguyên", **không ghi gì** (không làm một phần). Nhân viên đã nghỉ việc không chọn được làm người phụ trách mới (nhưng người đã gán từ trước vẫn hiện, gỡ được).

---

## L2. Tạo hàng hóa có quy cách, lô, hạn dùng, đơn vị quy đổi

**Kịch bản.** Anh Hùng (thủ kho) cần khai hai mặt hàng:
- `HH00001` **Mì tôm Hảo Hảo 75g**: kho đếm bằng **Thùng**, bán lẻ bằng **Gói**, 1 Thùng = 30 Gói; có lô và hạn dùng; cảnh báo khi dưới 10 Thùng.
- `HH00002` **Máy in laser Canon LBP 2900**: đếm **Chiếc**, nhập theo **Thùng** 4 Chiếc; mỗi máy có **số seri** riêng, thêm quy cách Màu sắc.

**Điều cần hiểu trước (quan trọng):** trong danh mục hàng **không có ô "có quản lý lô" hay "hạn dùng"**. **Số lô và hạn dùng được nhập ở chứng từ** (ví dụ phiếu Tồn đầu kỳ có ô Số lô, Hạn dùng); danh mục hàng chỉ khai **Mã quy cách** (loại có thể trùng như Màu sắc, hoặc loại là **serial** không được trùng) và **Đơn vị chuyển đổi**. `[ĐÃ XÁC MINH]`: `ItemDocument` không có trường lô/hạn (`Infrastructure/MongoDb/Documents/ItemDocument.cs:74-146`); lô và hạn dùng nằm ở chứng từ (`DTOs/OpeningStocks/OpeningStockDtos.cs:90,93`; kiểm `Services/OpeningStocks/OpeningStockRules.cs:82,84`, tối đa 100 ký tự cho số lô `:36`).

```mermaid
flowchart LR
  subgraph TK["Thủ kho (anh Hùng)"]
    A1["(1) Vật tư hàng hóa > Thêm, chọn Hàng hóa, nhập Tên"]
    A2["(2) Đơn vị chính Thùng; Đơn vị chuyển đổi Gói, tỷ lệ 30, Phép chia"]
    A3["(3) Mã quy cách: tích Sử dụng, tên Hương vị, Cho phép trùng"]
    A4["(4) Định mức tồn kho: tối thiểu 10, tối đa 200; Lưu"]
    A5["(8) Nhập tồn đầu kỳ 90 Gói, số lô L2611, hạn dùng 30/06/2027"]
  end
  subgraph HT["Hệ thống"]
    H1{"(5) Kiểm tra đủ điều kiện?"}
    H2["(6) Lưu HH00001, tồn 0,00"]
    H3["(5a) Báo lỗi tại ô"]
    H4["(9) Quy đổi 90 chia 30 bằng 3,0000 Thùng, ghi sổ tồn"]
    H5["(10) Tồn 3,00 nhỏ hơn tối thiểu 10, đếm vào Sắp hết hàng"]
  end
  subgraph NG["Nghiệp vụ Tồn đầu kỳ (nhóm khác)"]
    N1["(7) Mở phiếu Tồn đầu kỳ"]
  end
  A1 --> A2
  A2 --> A3
  A3 --> A4
  A4 --> H1
  H1 -->|Không| H3
  H1 -->|Có| H2
  H2 --> N1
  N1 --> A5
  A5 --> H4
  H4 --> H5
```
| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Thủ kho | Vật tư, hàng hóa → **Thêm**; tính chất **Hàng hóa**; Mã hàng điền sẵn `HH00001`; Tên hàng | | `ItemCodeGenerator.cs:14-29` |
| 2 | Thủ kho | **Đơn vị tính chính** = Thùng. Mở mục **Đơn vị chuyển đổi**: chọn Gói, **Tỷ lệ chuyển đổi** 30, **Phép tính** = Phép chia | Mô tả tự sinh "1 Gói = 1/30,00 Thùng" | `ItemRules.cs:149-160` |
| 3 | Thủ kho | Mục **Mã quy cách**: dòng 1 tích **Sử dụng**, Tên quy cách "Hương vị", tích **Cho phép trùng** | Quy cách loại không serial | `ItemRules.cs:168-180` |
| 4 | Thủ kho | Tab **Định mức tồn kho**: Tồn kho tối thiểu 10, tối đa 200; **Lưu** | | `ItemRules.cs:193-198` |
| 5 | Hệ thống | Kiểm tra: tên/mã bắt buộc; đơn vị chuyển đổi không trùng đơn vị chính; tỷ lệ > 0 và ≤ 4 chữ số lẻ; quy cách có tên và đã chọn đúng một trong hai ô; tối đa ≥ tối thiểu | Lỗi tại ô nếu sai | `ItemRules.cs:80-197` |
| 6 | Hệ thống | Lưu, trạng thái Đang sử dụng, tồn 0,00 | Hàng xuất hiện trong bảng | `ItemService.cs:184-209` |
| 7 | Nghiệp vụ khác | Mở Quản lý kho → Tồn đầu kỳ (đã mô tả ở nhóm nghiệp vụ kho) | | `navConfig.ts:49` |
| 8 | Thủ kho | Nhập Kho `KHO-HD`, Đơn vị Gói, Số lượng 90, Số lô L2611, Hạn dùng 30/06/2027, quy cách "Hương vị" = Vị tôm chua cay | | `OpeningStockRules.cs:79-114` |
| 9 | Hệ thống | Số lượng chính = 90 ÷ 30 = **3,0000 Thùng**; ghi sổ tồn | Tồn của hàng = 3,00 | `OpeningStockRules.cs:63-65`; `StockLedger.cs:231-240` |
| 10 | Hệ thống | 3 > 0 và 3 < 10 → **Sắp hết hàng** | Số đếm nút Sắp hết hàng tăng 1 | `ItemQueryEngine.cs:75-78,149-150` |

**Trước và sau (số liệu):**

| Mốc | Cột Số lượng tồn của HH00001 | Hết hàng | Sắp hết hàng | Tất cả |
|---|---|---|---|---|
| Sau bước 6 (mới tạo) | 0,00 | 1 | 0 | 1 |
| Sau bước 9 (nhập 90 Gói = 3 Thùng) | 3,00 | 0 | 1 | 1 |
| Sau khi nhập thêm 210 Gói (7 Thùng, tổng 10 Thùng) | 10,00 | 0 | 0 | 1 (vì 10 không nhỏ hơn tối thiểu 10) |

**Hàng có serial (HH00002):** quy cách "Số seri" tích **Là serial** (không chọn Cho phép trùng); khi nhập tồn đầu kỳ 5 máy, phiếu phải có **5 dòng serial, mỗi dòng số lượng 1**, và tổng bằng số lượng của mã hàng; serial trùng một phiếu khác bị báo "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại." (`OpeningStockRules.cs:141,151`; thông báo `MessageResources.Kho.cs:163-166`). `[ĐÃ XÁC MINH]`.

**Nhánh từ chối / hủy / hoàn tác / làm một phần:**
- **Từ chối:** thông báo nguyên văn ở file trường hợp (`Tồn kho tối đa phải lớn hơn hoặc bằng tồn kho tối thiểu ...`, `Quy cách đã sử dụng phải chọn Cho phép trùng hoặc Là serial`, v.v.).
- **Đổi sau khi đã có phiếu:** muốn bớt/đổi tên quy cách hoặc đổi "Là serial" khi đã có phiếu tồn → "Vật tư hàng hóa đã có phát sinh. Không thể thêm, bớt, đổi tên quy cách hoặc đổi Cho phép trùng / Là serial." (`ItemService.cs:240-244`). Đổi **tính chất** → hộp **Cảnh báo** (nút **Đóng**, **Xem phát sinh**). Đổi **Đơn vị tính chính** khi phiếu đang dùng đơn vị cũ → hộp **Sửa đơn vị tính** với ba nút **Hủy / Không cập nhật / Cập nhật**: **Cập nhật** đổi đơn vị trên mọi phiếu nhưng **giữ nguyên số lượng**, không quy đổi (`ItemService.cs:247-250`; Vat-tu-hang-hoa.md mục "Đổi đơn vị tính chính").
  - Ví dụ: HH00001 có phiếu "90 Gói". Đổi đơn vị chính từ Thùng sang Hộp rồi chọn **Cập nhật**: phiếu vẫn ghi số lượng 90, nhưng đơn vị chính là Hộp, **không** quy đổi lại thành 3.
- **Hủy / hoàn tác:** xóa phiếu tồn đầu kỳ thì tồn của hàng quay về số trước (ghi sổ tác động hoàn tác). Xóa chính hàng: chỉ được khi chưa có phiếu nào (L3).
- **Làm một phần:** hàng tạo xong **chưa** nhập tồn thì chỉ có danh mục, tồn 0; không bắt buộc nhập tồn ngay.
- **Hai người cùng sửa một hàng:** lưu theo kiểu **ghi đè toàn bộ trường**, người lưu sau thắng (không có khóa phiên bản) `[ĐÃ XÁC MINH]` `Infrastructure/MongoDb/Repositories/ItemRepository.cs:55-66`.
- **Phân quyền:** mọi người dùng đăng nhập có quyền như nhau (xem man-hinh mục 0.4).

---

## L3. Ngừng sử dụng và xóa danh mục đang được dùng

**Kịch bản.** Chị Lan muốn dọn: (a) xóa đơn vị tính "Gói" mà `HH00001` đang dùng; (b) xóa nhóm "HH" còn nhóm con "HH-1"; (c) xóa kho "Kho Hà Đông" đã có tồn đầu kỳ; (d) xóa nhà cung cấp `NCC00001` đang gắn vào tab Nhà cung cấp của `HH00001`; (e) ngừng sử dụng nhóm HH.

```mermaid
flowchart LR
  subgraph QT["Quản trị dữ liệu"]
    A1["(1) Chọn dòng, menu ... bấm Xóa"]
    A2["(2) Hộp Xác nhận xóa, bấm Xóa"]
    A3["(7) Đọc thông báo, gỡ chỗ đang dùng hoặc chọn Ngừng sử dụng"]
    A4["(8) Bấm Ngừng sử dụng"]
  end
  subgraph HT["Hệ thống"]
    H1{"(3) Bản ghi đồng bộ còn ở nguồn?"}
    H2{"(4) Còn bản ghi con hoặc chứng từ, hàng hóa tham chiếu?"}
    H3["(5) Xóa mềm, mã dùng lại được"]
    H4["(6) Báo không thể xóa, giữ nguyên"]
    H5["(9) Đổi sang Ngừng; nhóm cha kéo theo con cháu"]
  end
  A1 --> A2
  A2 --> H1
  H1 -->|Có| H4
  H1 -->|Không| H2
  H2 -->|Có| H4
  H2 -->|Không| H3
  H4 --> A3
  A3 --> A4
  A4 --> H5
```
| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1-2 | Quản trị | Rê chuột vào dòng → **…** → **Xóa** → hộp **Xác nhận xóa** → **Xóa** | Gửi yêu cầu xóa | `shared/components/common/ConfirmDialogs.tsx:7-30` |
| 3 | Hệ thống | Với Đơn vị tính / Kho / NCC / KH **đồng bộ** còn ở nguồn: không cho xóa | "Không thể xóa ... đồng bộ từ BaseIndex (chỉ có thể ngừng ...)" | `UnitUsageGuard.cs:58`; `WarehouseUsageGuard.cs:64-65`; `PartyUsageGuard.cs:74` |
| 4 | Hệ thống | Kiểm tra tham chiếu: nhóm có con, nhóm/đơn vị/NCC còn hàng dùng, kho có chứng từ, hàng có phát sinh, xe có phiếu điều chuyển/lệnh giao hàng | Cho xóa hoặc chặn | `ItemGroupUsageGuard.cs:57-58`; `UnitUsageGuard.cs:59`; `PartyUsageGuard.cs:75-76`; `WarehouseUsageGuard.cs:66-67`; `ItemUsageGuard.cs:132-134`; `VehicleUsageGuard.cs:56-60` |
| 5 | Hệ thống | Xóa mềm (đánh dấu đã xóa) | Bản ghi biến khỏi danh sách; mã/tên dùng lại được | Docs (các file danh mục) `[THEO TÀI LIỆU]` |
| 6 | Hệ thống | Trả thông báo (bảng bên dưới) | Không thay đổi gì | |
| 7-8 | Quản trị | Gỡ chỗ đang dùng, hoặc chọn **Ngừng sử dụng** (luôn được phép với đơn vị, nhóm, hàng, NCC/KH, xe) | | `ItemUsageGuard.cs:136` |
| 9 | Hệ thống | Ngừng nhóm cha → ngừng toàn bộ nhóm con cháu | Nhóm con cũng hiện Ngừng sử dụng | `ItemGroupService.cs:177` |

**Thông báo cho từng tình huống** (nguyên văn):

| Việc muốn làm | Điều kiện bị chặn | Thông báo |
|---|---|---|
| Xóa đơn vị tính "Gói" | Hàng `HH00001` dùng làm đơn vị chuyển đổi | `Không thể xóa vì đơn vị tính đã phát sinh nghiệp vụ` |
| Xóa nhóm "HH" | Còn nhóm con HH-1 | `Nhóm còn nhóm con, hãy xóa hoặc chuyển nhóm con trước` |
| Xóa nhóm "HH-1" | Hàng `HH00001` thuộc nhóm | `Không thể xóa vì nhóm đã phát sinh nghiệp vụ` |
| Xóa kho | Có tồn đầu kỳ/phiếu | `Không thể xóa vì kho đã phát sinh nghiệp vụ` |
| Xóa NCC | Hàng có NCC trong tab, hoặc có phiếu | `Không thể xóa vì nhà cung cấp đã phát sinh nghiệp vụ` |
| Xóa hàng | Hàng nằm trong phiếu hoặc định mức/combo | `Không thể xóa vì vật tư, hàng hóa đã có phát sinh` |
| Xóa xe | Có phiếu điều chuyển hoặc lệnh giao hàng | `Không thể xóa vì phương tiện đã phát sinh nghiệp vụ` |
| Xóa đơn vị/kho/NCC/KH đồng bộ còn ở nguồn | | `Không thể xóa đơn vị tính đồng bộ từ BaseIndex (chỉ có thể ngừng sử dụng)` và tương tự |
| Sử dụng lại nhóm con khi cha đang ngừng | | `Nhóm cha đang ngừng sử dụng, hãy sử dụng lại nhóm cha trước` |

**Trước và sau (ví dụ ngừng nhóm):** Trước: HH (Đang sử dụng) → HH-1 (Đang sử dụng). Bấm **Ngừng sử dụng** HH. Sau: HH **Ngừng**, HH-1 **Ngừng**. Muốn dùng lại HH-1 phải **Sử dụng** HH trước; **Sử dụng** HH chỉ bật riêng HH, HH-1 vẫn Ngừng, cần bấm thêm.
Hàng đã gắn nhóm HH vẫn giữ nhóm (nhóm ngừng vẫn hiện); chỉ không chọn thêm được nhóm đó cho hàng mới.

**Nhánh làm một phần (hàng loạt):** chọn 5 đơn vị tính, bấm **Xóa**: hệ thống kiểm từng dòng, báo dòng nào không đủ điều kiện kèm lý do; người dùng đồng ý thì **chỉ xóa các dòng đủ điều kiện**; kết quả tổng hợp "Thành công N, không thực hiện M". Dòng đã ngừng mà bấm "Ngừng sử dụng" hàng loạt thì bỏ qua, không tính lỗi. `[THEO TÀI LIỆU]` (Phuong-tien-van-chuyen.md mục 2.4; Don-vi-tinh.md mục 5 câu 4); kế hoạch phân loại ở `Services/Units/UnitBulkPlanner.cs` `[CHƯA XÁC MINH]` từng dòng.

**Hai người cùng thao tác:** A đang mở form sửa nhóm HH, B ngừng sử dụng HH và con. A bấm Lưu: máy chủ ghi đè các trường A gửi (tên, nhóm cha); trạng thái do B đặt không bị A ghi đè nếu thao tác sửa không đụng trạng thái `[SUY RA]`; nhưng nếu A chọn nhóm cha đang ngừng làm cha mới thì bị chặn "Nhóm cha không hợp lệ (...)".
**Phân quyền:** ai cũng xóa được (chưa kiểm quyền chức năng), chỉ chặn bằng quy tắc dữ liệu.

---

## L4. Đồng bộ lại khi BaseIndex thay đổi

**Kịch bản.** Sau một tháng, công ty đóng "Cơ sở Cầu Giấy" ở BaseIndex và thêm "Cửa hàng Thanh Xuân". Chị Lan bấm **Đồng bộ với BaseIndex** ở Cơ cấu tổ chức.

| Bước | Hệ thống làm gì | Kết quả |
|---|---|---|
| 1 | Lấy cây mới, so từng nút theo khóa nguồn | |
| 2 | Nút mới "Cửa hàng Thanh Xuân" → thêm | Thêm 1 |
| 3 | Nút cũ đổi tên hoặc trạng thái → cập nhật trường **thuộc nguồn**; **không đụng** Mã số thuế đã sửa | Cập nhật N |
| 4 | Nút "Cơ sở Cầu Giấy" không còn trong dữ liệu nguồn → **không xóa**, đánh dấu ngừng | Ngừng 1; hiện **Ngừng hoạt động** |
| 5 | Các kho đã gắn "Cơ sở Cầu Giấy" vẫn giữ chi nhánh đó; tên chi nhánh lấy theo cơ cấu hiện tại, chú thích "(ngừng hoạt động)" | Kho không đứt liên kết |

`[ĐÃ XÁC MINH]`: `OrgUnitSyncPlanner.cs:93-121` (thêm/cập nhật/ngừng, không chạm trường riêng); `WarehouseRules.cs:99-103` (chi nhánh đã gán được giữ dù đã ngừng); chú thích "(ngừng hoạt động)" ở chip là `[THEO TÀI LIỆU]` (Kho.md mục 6).
**Với Kho đồng bộ:** nếu nguồn bỏ chi nhánh mà kho đã có phiếu với chi nhánh đó thì kho **giữ lại** chi nhánh (thêm cuối) và có cảnh báo (`WarehouseService.cs:249-274`). Với NCC/KH/Đơn vị tính/Kho/Nhân viên: bản ghi biến mất ở nguồn chỉ bị đánh dấu **Không còn ở nguồn**, từ đó mới xóa được (trừ nhân viên không có chức năng xóa).
**Làm một phần:** đồng bộ thiếu dữ liệu thì không ghi gì; riêng Kho/Đơn vị tính/NCC/KH, từng dòng sai (thiếu mã, thiếu tên, không có chi nhánh) bị **bỏ qua và báo**, dòng tốt vẫn ghi (`Services/Integration/SourceSync.cs:147,166,188,195`).

---

## Bảng trạng thái của các đối tượng

| Đối tượng | Từ trạng thái | Sang trạng thái | Ai/điều kiện | Điều kiện chặn (thông báo) | Nguồn |
|---|---|---|---|---|---|
| Đơn vị tính | Đang sử dụng | Ngừng sử dụng | Người dùng | Đồng bộ + trạng thái nguồn lạ: "Trạng thái của đơn vị tính từ BaseIndex chưa xác định được ý nghĩa nên chưa thể đổi trong kho" | `UnitUsageGuard.cs:71-73` |
| Đơn vị tính | Ngừng sử dụng | Đang sử dụng | Người dùng | như trên | |
| Đơn vị tính | Còn | Đã xóa (mềm) | Người dùng | Có hàng dùng; hoặc đồng bộ còn ở nguồn | `UnitUsageGuard.cs:58-59` |
| Nhóm | Đang sử dụng | Ngừng sử dụng | Người dùng | không chặn; **kéo theo mọi con cháu** | `ItemGroupService.cs:177` |
| Nhóm | Ngừng | Đang sử dụng | Người dùng | Nhóm cha đang ngừng | `ItemGroupUsageGuard.cs:67-68` |
| Nhóm | Còn | Đã xóa | Người dùng | Còn nhóm con; có hàng thuộc nhóm | `ItemGroupUsageGuard.cs:57-58` |
| Hàng | Đang sử dụng ⇄ Ngừng sử dụng | | Người dùng | không chặn | `ItemUsageGuard.cs:136,139` |
| Hàng | Còn | Đã xóa | Người dùng | Có phát sinh | `ItemUsageGuard.cs:132-134` |
| Hàng | Tính chất X | Tính chất Y | Người dùng khi sửa | Đã có phát sinh | `ItemUsageGuard.cs:142-146` |
| Kho | Đang hoạt động ⇄ Ngừng hoạt động | | Người dùng | trạng thái nguồn lạ | `WarehouseUsageGuard.cs:79-80` |
| Kho | Còn | Đã xóa | Người dùng | Có chứng từ; đồng bộ còn ở nguồn | `WarehouseUsageGuard.cs:62-68` |
| NCC / KH | Đang sử dụng ⇄ Ngừng sử dụng | | Người dùng | trạng thái nguồn lạ | `PartyUsageGuard.cs:88-89` |
| NCC / KH | Tổ chức ⇄ Cá nhân | | Người dùng khi sửa | Bản ghi đồng bộ | `PartyUsageGuard.cs:67-68` |
| NCC / KH | Còn | Đã xóa | Người dùng | Có hàng/phiếu dùng; đồng bộ còn ở nguồn | `PartyUsageGuard.cs:74-76` |
| Phương tiện | Đang sử dụng ⇄ Ngừng sử dụng | | Người dùng | không chặn, kể cả xe đang có lệnh | `VehicleUsageGuard.cs:62-66` |
| Phương tiện | Còn | Đã xóa | Người dùng | Có phiếu điều chuyển/lệnh giao hàng | `VehicleUsageGuard.cs:56-60` |
| Phương tiện | Sẵn sàng ⇄ Không sẵn sàng | | **Chỉ nghiệp vụ giao hàng** | Người dùng không sửa được | `Docs/Phuong-tien-van-chuyen.md` mục 9 |
| Cơ cấu tổ chức / Nhân viên | Còn ở nguồn | Không còn ở nguồn | Đồng bộ tự động | Không có nút xóa | `OrgUnitSyncPlanner.cs:119-121`; `employee.constants.ts:55` |


---

<!-- Nhóm: Nhập kho, tồn đầu kỳ, đơn mua hàng (Kafka) -->
# Nhập kho: các luồng nghiệp vụ từ đầu đến cuối

**File này trả lời câu hỏi gì?** Từ lúc có đơn mua hàng cho đến lúc tồn kho tăng lên, ai làm gì, phần mềm tự làm gì, số liệu trước và sau ra sao; cùng các nhánh từ chối, nhập một phần, xóa/hoàn tác, tồn đầu kỳ và đề nghị trả lại hàng mua. Mỗi luồng có kịch bản người thật, sơ đồ làn bơi, bảng bước, bảng "trước và sau".

Cách đọc sơ đồ: **hình chữ nhật = bước**, **hình thoi = quyết định**, **nét đứt = bước chưa có trong phần mềm hoặc làm ngoài**. Số `(1)`, `(2)`… trùng với cột STT của bảng bước ngay dưới sơ đồ. Nhãn `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Nguồn code ghi `file:dòng` (BE = `kho-backend/KhoApi/`, FE = `kho-portal/features/`). Số liệu mẫu lấy từ bộ dữ liệu mẫu "T1" ghi trong `Docs/Seed-*.md`; hiện trạng DB thật **chưa xác minh** (không có quyền truy cập DB).

**Quy ước tên:** phía Kho gọi chứng từ này là "đơn đặt hàng", phía Mua hàng gọi "đơn mua" (cùng một chứng từ). Nhãn tab trong phần mềm Kho giữ là **Đơn mua hàng**.

**Điều quan trọng cần nói thẳng với khách:** hiện **đơn mua hàng và lệnh nhập kho chưa được nối với nhau**. Kafka mới chỉ nhận đơn, hiển thị, và ghi nhận Hoàn thành / Từ chối rồi báo ngược; nút **Lập lệnh nhập kho** ở tab Đơn mua hàng vẫn báo "đang phát triển". Thủ kho muốn nhập hàng của một đơn mua thì phải tự lập Lệnh (hoặc Phiếu) bằng tay; đơn mua **không tự đổi tình trạng** khi có lệnh/phiếu. `[ĐÃ XÁC MINH]` `PurchaseOrderProgress.cs:19-34` chỉ nhìn hai cờ thủ công; `InboundOrderRules.cs:333-347` không có trường đơn mua; FE `PurchaseOrderTab.tsx:157`.

---

## Mục lục luồng

| Luồng | Nội dung | Tình trạng |
|---|---|---|
| A | Nhận đơn mua hàng từ Mua hàng (Kafka) | Chạy thật, mặc định tắt |
| B | Hoàn thành / Từ chối / Bỏ đánh dấu đơn mua và báo ngược Mua hàng | Chạy thật, mặc định tắt chiều gửi |
| C | Mua hàng thu hồi đơn | Chạy thật (không chặn khi đã có lệnh/phiếu: chưa làm) |
| D | Lệnh nhập kho → Phiếu nhập kho → tăng tồn (nhập đủ) | Chạy thật |
| E | Nhập một phần / nhập lệch so với yêu cầu | Chạy thật |
| F | Lập phiếu nhập kho trực tiếp (không qua lệnh) | Chạy thật |
| G | Xóa phiếu nhập kho: hoàn tác tồn, lệnh quay về Đang thực hiện | Chạy thật |
| H | Nhập tồn đầu kỳ | Chạy thật |
| I | Đề nghị trả lại hàng mua (Mua hàng → Kho → báo lại) | Chạy thật phần ghi nhận trạng thái; tạo lệnh/phiếu xuất: chưa làm |

---

## Bảng trạng thái (đối tượng nào chuyển từ trạng thái nào sang trạng thái nào)

### T1. Lệnh nhập kho

Trạng thái trong phần mềm (nhãn người dùng thấy): **Chưa thực hiện** (xám) · **Đang thực hiện** (xanh dương) · **Hoàn thành** (xanh lá). Nguồn: `Share/Enums/Kho/InboundOrderEnums.cs`, `InboundOrderRules.cs:38-43`.

| Từ | Sang | Do thao tác | Điều kiện chặn / thông báo |
|---|---|---|---|
| (chưa có) | Đang thực hiện | **Lưu tạm** ở form Thêm | Dữ liệu hợp lệ (xem `nhapkho-truong-hop.md`); số lệnh không trùng. `InboundOrderService.cs:157-181` |
| Đang thực hiện | Đang thực hiện | **Lưu tạm** ở form Sửa | Phiên bản khớp, nếu không: "Lệnh nhập kho vừa được người khác thay đổi". `:184-233` |
| (chưa có) | Hoàn thành | **Hoàn thành** ngay ở form Thêm | Như dưới + phiếu tạo được. `:284-297` |
| Đang thực hiện | Hoàn thành | **Hoàn thành** (form Sửa, màn xem, nút ở danh sách, hàng loạt) | Phải có ít nhất 1 dòng thực nhập > 0: "Chưa có dòng hàng nào có số lượng thực nhập lớn hơn 0 để lập phiếu nhập kho"; phiếu tạo lỗi (serial trùng, kho/hàng ngừng, kho không thuộc chi nhánh, tồn âm…) thì lệnh **giữ nguyên** và hiện đúng lỗi của phiếu. `:239-281` |
| Hoàn thành | Hoàn thành | Hoàn thành lần nữa | Chặn: "Lệnh nhập kho đã hoàn thành". `:311-315` |
| Hoàn thành | Đang thực hiện | **Xóa phiếu** đã sinh từ lệnh (đơn lẻ hoặc hàng loạt) | Tự động, ghi nhật ký ở lệnh. `InboundOrderIntegration.cs:168-181` |
| Hoàn thành | (sửa) | Sửa lệnh | Chặn: "Lệnh nhập kho đã phát sinh phiếu nhập kho. Bạn phải xóa phiếu nhập kho đã phát sinh trước khi sửa." `InboundOrderIntegration.cs:41-42` |
| Đang thực hiện | (đã xóa) | Xóa lệnh | Cho phép, xóa mềm, ghi nhật ký. `InboundOrderService.cs:322-336` |
| Hoàn thành | (xóa) | Xóa lệnh | Chặn: "Lệnh nhập kho đã sinh phiếu nhập <số phiếu>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này." `InboundOrderIntegration.cs:45-46` |
| Chưa thực hiện | — | — | **Không có đường nào tạo ra trạng thái này** (chỉ có trong bộ lọc). Dự kiến dành cho lệnh tự sinh từ đơn mua/yêu cầu nhập kho, chưa làm. `[ĐÃ XÁC MINH]` |

### T2. Đơn mua hàng (3 tình trạng, tính ra từ hai cờ)

| Trạng thái đang có | Thao tác | Kết quả (Nhận hàng / Nhập kho / Lập lệnh) | Điều kiện chặn |
|---|---|---|---|
| Mặc định: Chưa giao / Chưa thực hiện / Chưa lập | **Hoàn thành** | Hoàn thành / Chưa thực hiện / **Đã lập đủ** | Đơn Mua hàng phải `da-duyet` và đang ở mặc định |
| Mặc định | **Từ chối** (có lý do) | Từ chối / **Từ chối nhập kho** / Chưa lập | Như trên; lý do bắt buộc |
| Hoàn thành (thủ công) | **Bỏ đánh dấu hoàn thành** | Về mặc định | Chỉ khi đang hoàn thành thủ công |
| Từ chối | — | — | **Không có hoàn tác**. Gỡ bằng cách Mua hàng Thu hồi rồi Đẩy lại |
| Bất kỳ | Mua hàng **Thu hồi** | Đơn đánh dấu xóa, hai cờ đặt lại, tin chờ gửi bị hủy | Hiện không chặn dù đã có lệnh/phiếu (kho chưa gắn lệnh/phiếu vào đơn) |
| Đã thu hồi | Mua hàng **Đẩy lại** | Đơn sống lại ở mặc định | — |
| Hoàn thành / Từ chối | Mua hàng **Đẩy lại không qua Thu hồi** (ví dụ chạy republish) | Nội dung đơn ghi đè, **hai cờ giữ nguyên** | — |

Các giá trị "Đang giao", "Đang thực hiện", "Hoàn thành" của Nhập kho, "Đang lập" **chưa bao giờ xuất hiện** vì cần lệnh/phiếu gắn với đơn (chưa làm). Nguồn: `PurchaseOrderProgress.cs:19-34`, `PurchaseOrderActionService.cs:48-104`, `PurchaseOrderRepository.cs:37-95`. `[ĐÃ XÁC MINH]`

### T3. Đề nghị trả lại hàng mua (DNTL, tab Yêu cầu xuất kho)

| Từ | Thao tác | Sang (Trạng thái lập lệnh / Trạng thái xuất kho) |
|---|---|---|
| Chưa lập / Chưa xuất | **Hoàn thành** (hộp "Cảnh báo!" → Đồng ý) | Đã lập đủ / Đã xuất đủ |
| Đã lập đủ / Đã xuất đủ (thủ công) | **Bỏ đánh dấu hoàn thành** (chạy ngay) | Chưa lập / Chưa xuất |
| Bất kỳ | Mua hàng **Thu hồi** | Đánh dấu xóa, cờ về mặc định |

Nguồn: `PurchaseReturnActionService.cs`, `PurchaseReturnProgress.cs`. `[ĐÃ XÁC MINH]` mức đọc file; điều kiện chi tiết theo tài liệu `Kafka/Tai-lieu/De-nghi-tra-lai-hang-chieu-kho-ve-mua-hang.md` mục 9.

### T4. Phiếu nhập kho và Tồn đầu kỳ

Không có trạng thái "nháp": **Lưu là ghi sổ ngay**. Chỉ có hai tình trạng: đang sống / đã xóa (xóa mềm, kèm hoàn tác tồn).

---

## Luồng A. Nhận đơn mua hàng từ Mua hàng

**Kịch bản.** Chị Lan bên Mua hàng duyệt đơn **DMH00110** (nhà cung cấp mua mặt hàng HH00009 số lượng 12) và bấm **Đẩy sang ứng dụng khác**. Anh An, thủ kho, mở tab **Đơn mua hàng** để xem.

```mermaid
flowchart LR
  subgraph MH["Phần mềm Mua hàng"]
    a1["(1) Bấm Đẩy đơn DMH00110"]
  end
  subgraph HT["Hệ thống Kho"]
    a2["(2) Nhận tin từ topic Kafka"]
    a3{"(3) Tin hợp lệ, đúng tenant, phiên bản mới?"}
    a4["(4) Lưu hộp thư và đơn, 3 tình trạng mặc định"]
    a5["(5) Bỏ qua, ghi log"]
  end
  subgraph TK["Thủ kho An"]
    a6["(6) Mở tab Đơn mua hàng, thấy đơn"]
    a7["(7) Lập lệnh nhập kho từ đơn"]
  end
  a1 --> a2 --> a3
  a3 -->|Có| a4 --> a6
  a3 -->|Không| a5
  a6 -.-> a7
  classDef ngoai stroke-dasharray: 5 5
  class a7 ngoai
```

Chú thích: chữ nhật = bước, thoi = quyết định, nét đứt = chưa có (bước 7: nút còn báo "đang phát triển").

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Mua hàng | Bấm Đẩy; tin có `domainId`, `loaiChungTu = don-mua-hang`, `dongBo = true`, `phienBan` | Tin lên topic `jdx-topic.muahang.purchase_order` | Hợp đồng `Kafka/20261104-huong-dan-...md` mục 4.2 |
| 2 | Hệ thống Kho | Tiến trình nền đọc tin (chỉ chạy khi `Kafka:Enabled=true`) | Có tin cần xử lý | `Infrastructure/Kafka/PurchaseOrderConsumerBackground.cs:51-150`; `Extensions/ServiceRegistrationExtensions.cs:275-283` |
| 3 | Hệ thống Kho | Kiểm tra theo thứ tự: JSON/trường bắt buộc → `schemaVersion` bắt đầu `1.` và `eventType = status_changed` → `domainId` nằm trong `Kafka:AllowedDomainIds` → `loaiChungTu` hỗ trợ → phiên bản không cũ hơn bản đã lưu | Hợp lệ hoặc bị loại (Invalid / IgnoredUnsupported / IgnoredDomain / IgnoredOld) | `Services/Kafka/PurchaseMessageParser.cs:93-118`; `PurchaseOrderIngestService.cs:47-62` |
| 4 | Hệ thống Kho | Ghi `kho_kafka_inbox` (bản gốc) rồi upsert `kho_kafka_purchase_orders` (đơn tách trường, dòng hàng, nhà cung cấp dạng chữ); giữ nguyên hai cờ Hoàn thành/Từ chối nếu đơn đã có | Đơn hiện với Chưa giao / Chưa thực hiện / Chưa lập | `PurchaseOrderIngestService.cs:55-66`; `PurchaseOrderRepository.cs:37-65` |
| 5 | Hệ thống Kho | Tin bị loại: ghi log, **vẫn xác nhận (commit)** để không kẹt hàng đợi; lỗi hạ tầng thì không xác nhận, thử lại 1s, 2s… tối đa 30s | Không có đơn mới | `PurchaseOrderConsumerBackground.cs:119-150` |
| 6 | Thủ kho | Mở Nhập kho → tab Đơn mua hàng (Thời gian mặc định Quý này) | Thấy DMH00110, dòng HH00009 SL yêu cầu 12 | FE `nhap-kho/components/PurchaseOrderTab.tsx:47,65-77`; API `POST /api/kho/v1/purchase-orders/query` |
| 7 | Thủ kho | (Dự kiến) Lập lệnh nhập kho từ đơn | **Chưa làm**, báo "Chức năng lập lệnh nhập kho (DMH00110) đang được phát triển" | `PurchaseOrderTab.tsx:157` |

**Trước và sau.**

| Số liệu | Trước | Sau |
|---|---|---|
| Đơn DMH00110 ở Kho | Không có | Có, 1 dòng hàng HH00009 SL 12 |
| Tồn kho HH00009 | Không đổi | **Không đổi** (đơn mua không làm đổi tồn) |
| Số lần đọc tin / số đơn | — | Tin gửi trùng không sinh thêm dòng (khóa `ux_domain_external`) |

**Nhánh đặc biệt.** Tin Đẩy lại cùng đơn: ghi đè nội dung, `ReceiveCount` tăng. Tin cũ đến sau tin mới: bị bỏ (so tick phiên bản). Tenant lạ: bỏ qua, không báo lỗi. Danh sách `AllowedDomainIds` rỗng: bỏ qua **mọi** tin (thủ kho thấy tab trống — lỗi cấu hình hay gặp).

---

## Luồng B. Hoàn thành / Từ chối / Bỏ đánh dấu đơn mua và báo Mua hàng

**Kịch bản.** Đơn DMH00110 đã duyệt. Nhà cung cấp báo hết hàng nên anh An **Từ chối** với lý do "NCC không còn hàng". Hôm sau với đơn DMH00111 anh An bấm **Hoàn thành**, rồi nhận ra bấm nhầm và **Bỏ đánh dấu hoàn thành**.

```mermaid
flowchart LR
  subgraph TK["Thủ kho An"]
    b1["(1) Bấm Hoàn thành hoặc Từ chối kèm lý do"]
  end
  subgraph HT["Hệ thống Kho"]
    b2{"(2) Đơn đã duyệt và đang ở mặc định?"}
    b3["(3) Báo lỗi không ở trạng thái cho phép"]
    b4["(4) Cập nhật có điều kiện cờ Hoàn thành hoặc Từ chối"]
    b5["(5) Tính lại 3 tình trạng"]
    b6["(6) Ghi ảnh chụp vào hộp thư đi, phiên bản tăng"]
    b7["(7) Tiến trình nền gửi lên topic inward_info"]
  end
  subgraph MH["Phần mềm Mua hàng"]
    b8["(8) Cập nhật tình trạng giao hàng của đơn"]
  end
  b1 --> b2
  b2 -->|Không| b3
  b2 -->|Có| b4 --> b5 --> b6 --> b7 --> b8
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Thủ kho | Tab Đơn mua hàng → Hoàn thành (hộp xác nhận) hoặc Từ chối (hộp nhập Lý do) | Gửi yêu cầu `POST purchase-orders/{id}/complete` hoặc `/reject` | `PurchaseOrdersController.cs:32-46`; FE `PurchaseOrderTab.tsx:157-171` |
| 2 | Hệ thống Kho | Kiểm tra: đơn còn sống; `PurchaseStatus = da-duyet`; chưa hoàn thành/từ chối | Qua hoặc lỗi | `PurchaseOrderActionService.cs:103-104` |
| 3 | Hệ thống Kho | Trả lỗi "Đơn mua hàng không ở trạng thái cho phép thực hiện thao tác này" (hoặc "Không tìm thấy đơn mua hàng hoặc đơn đã được thu hồi"; từ chối thiếu lý do: "Lý do từ chối không được để trống") | Không ghi gì | `MessageResources.Kho.cs:249-251` |
| 4 | Hệ thống Kho | Cập nhật có điều kiện (chống hai người bấm cùng lúc); thất bại thì "Đơn mua hàng vừa được thay đổi. Vui lòng làm mới danh sách rồi thử lại" | Cờ `ManuallyCompleted` hoặc `Rejected` + `Rejections[]` được đặt | `PurchaseOrderActionService.cs:48-97`; `PurchaseOrderRepository.cs:119-146` |
| 5 | Hệ thống Kho | `PurchaseOrderProgress.Compute` | Hoàn thành: Hoàn thành/Chưa thực hiện/Đã lập đủ. Từ chối: Từ chối/Từ chối nhập kho/Chưa lập | `PurchaseOrderProgress.cs:19-34` |
| 6 | Hệ thống Kho | Dựng JSON ảnh chụp đầy đủ, `phienBan` = max(giờ UTC, bản trước + 1 ms); ghi `kho_kafka_outbox` (mỗi đơn chỉ 1 dòng chờ gửi) | Có tin chờ gửi | `InwardInfoMessageBuilder.cs:28-67`; `KafkaOutboxRepository.cs:54` |
| 7 | Hệ thống Kho | Quét 0,5 giây/lần, gửi `acks=all`, idempotent; lỗi thử lại tối đa 60 giây | Tin lên `jdx-topic.kho.inward_info` | `Infrastructure/Kafka/InwardInfoOutboxBackground.cs:15-16,54-116` |
| 8 | Mua hàng | Đọc tin, cập nhật cột tình trạng giao hàng | **Chưa kiểm chứng** phía Mua hàng đã nhận (tài liệu ghi chưa chạy thử chiều này) | `Kafka/Tai-lieu/Tu-choi-va-hoan-thanh-don-mua-hang.md` mục 7.4 |

**Trước và sau.**

| Đơn | Trước (Nhận hàng / Nhập kho / Lập lệnh) | Sau |
|---|---|---|
| DMH00110 sau Từ chối | Chưa giao / Chưa thực hiện / Chưa lập | Từ chối / Từ chối nhập kho / Chưa lập (+ ghi lý do, tên người, giờ) |
| DMH00111 sau Hoàn thành | Chưa giao / Chưa thực hiện / Chưa lập | Hoàn thành / Chưa thực hiện / Đã lập đủ |
| DMH00111 sau Bỏ đánh dấu | Hoàn thành / Chưa thực hiện / Đã lập đủ | Chưa giao / Chưa thực hiện / Chưa lập |
| Tồn kho | — | **Không đổi** ở cả ba trường hợp |

**Nhánh.** Từ chối không hoàn tác được. Hoàn thành và Từ chối **không** làm Mua hàng bị chặn Thu hồi/sửa/xóa đơn. Hai thủ kho cùng bấm: người sau nhận thông báo xung đột. Kafka tắt: trạng thái vẫn lưu ở Kho, tin nằm lại hộp thư đi, Mua hàng chưa biết.

---

## Luồng C. Mua hàng thu hồi đơn

**Kịch bản.** Chị Lan thấy sai giá nên bấm **Thu hồi** đơn DMH00110 (đã bị Kho Từ chối), sửa, rồi Đẩy lại.

```mermaid
flowchart LR
  subgraph MH["Phần mềm Mua hàng"]
    c1["(1) Thu hồi đơn DMH00110"]
    c7["(7) Sửa rồi Đẩy lại"]
  end
  subgraph HT["Hệ thống Kho"]
    c2["(2) Nhận tin dongBo = false"]
    c3{"(3) Phiên bản mới hơn bản đã lưu?"}
    c4["(4) Đánh dấu xóa đơn, đặt lại cờ Hoàn thành và Từ chối"]
    c5["(5) Hủy tin chờ gửi trong hộp thư đi, giữ bia mộ"]
    c6["(6) Bỏ tin cũ"]
    c8["(8) Đơn sống lại ở mặc định"]
  end
  c1 --> c2 --> c3
  c3 -->|Có| c4 --> c5
  c3 -->|Không| c6
  c5 --> c7 --> c8
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Mua hàng | Thu hồi | Tin `dongBo=false` | Hợp đồng mục 4.2 |
| 2 | Hệ thống | Nhận tin | — | `PurchaseOrderIngestService.cs:47` |
| 3 | Hệ thống | So tick phiên bản | Mới hơn thì xử lý | `PurchaseOrderIngestService.cs:55-62` |
| 4 | Hệ thống | `TryTombstoneAsync`: `IsSynced=false`, `IsDeleted=true`, `ManuallyCompleted=false`, `Rejected=false`, xóa `Rejections` | Đơn biến khỏi tab | `PurchaseOrderRepository.cs:78-95` |
| 5 | Hệ thống | `CancelPendingAsync`: hủy ảnh chụp tình trạng chưa gửi; hộp thư nhận **giữ dòng** làm "bia mộ" | Tin Đẩy cũ đến muộn không làm đơn sống lại | `PurchaseOrderIngestService.cs:69-71`; `KafkaOutboxRepository.cs:91` |
| 6 | Hệ thống | Tin cũ: `IgnoredOld` | Không đổi | `PurchaseOrderIngestService.cs:61-62` |
| 7 | Mua hàng | Đẩy lại (phiên bản mới) | Tin `dongBo=true` | — |
| 8 | Hệ thống | Upsert, `IsDeleted=false` | Đơn hiện lại, Chưa giao / Chưa thực hiện / Chưa lập | `PurchaseOrderRepository.cs:37-65` |

**Trước và sau.** Đơn Từ chối → (Thu hồi) biến mất → (Đẩy lại) về mặc định, **lý do từ chối cũ bị xóa** (bản gốc còn trong `kho_kafka_inbox`). Tồn kho không đổi.

**Chưa làm.** Hợp đồng quy định: nếu Kho đã có lệnh Đang thực hiện/Hoàn thành hoặc phiếu cho đơn thì Kho **không xóa** và gửi lại ảnh chụp để Mua hàng bật lại cờ. Hiện Kho **không có** quan hệ lệnh/phiếu ↔ đơn nên mọi Thu hồi đều xóa được. `[ĐÃ XÁC MINH]` `Kafka/Nhan-don-mua-hang-giai-doan-1.md` mục 4 ("⏸ Hoãn"); không tìm thấy chặn Thu hồi trong `PurchaseOrderIngestService.cs`.

---

## Luồng D. Lệnh nhập kho → Phiếu nhập kho → tăng tồn (nhập đủ)

**Kịch bản.** Anh An (thủ kho Cầu Giấy) biết ngày 10/11/2026 sẽ có hàng của nhà cung cấp **TC - Shopee**: **3 Máy in Canon LBP 2900 (HH00002, Chiếc, có serial)** và **12 Gói mì tôm Hảo Hảo (HH00001, đơn vị chính Thùng, 1 Thùng = 30 Gói)**. An lập lệnh **LNK00010** loại *Nhập kho mua hàng*, kho nhập **KH-0001 Kho Cầu Giấy**, ngày lập lệnh 10/11/2026 09:00, rồi Lưu tạm. Hàng về, An ghi số thực nhập kèm mã quy cách và bấm Hoàn thành.

```mermaid
flowchart LR
  subgraph TK["Thủ kho An"]
    d1["(1) Lập lệnh LNK00010, kho KH-0001, 2 dòng hàng"]
    d2["(2) Bấm Lưu tạm"]
    d4["(4) Hàng về: nhập mã quy cách và thực nhập, Lưu tạm"]
    d5["(5) Bấm Hoàn thành, chọn Tiếp tục nếu có cảnh báo"]
    d9["(9) Xem lệnh Hoàn thành, số phiếu PNK"]
  end
  subgraph HT["Hệ thống Kho"]
    d3["(3) Kiểm tra lệnh và lưu Đang thực hiện"]
    d6["(6) Dựng phiếu từ lệnh: ngày = Ngày lập lệnh"]
    d7{"(7) Phiếu hợp lệ, serial không trùng, tồn không âm?"}
    d8["(8) Ghi sổ cộng tồn, giữ serial, lưu lệnh Hoàn thành, ghi nhật ký"]
    d10["(7b) Báo đúng lỗi của phiếu, lệnh giữ Đang thực hiện"]
  end
  d1 --> d2 --> d3 --> d4 --> d5 --> d6 --> d7
  d7 -->|Có| d8 --> d9
  d7 -->|Không| d10
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Thủ kho | Tab Lệnh nhập kho → Thêm: Loại lệnh *Nhập kho mua hàng*, chọn nhà cung cấp, Kho nhập; dòng 1 HH00002 Chiếc yêu cầu 3; dòng 2 HH00001 Gói yêu cầu 12 | Form chưa lưu; Số lệnh gợi ý `LNK00010` | `InboundOrderRules.cs:57-67`; FE `InboundOrderForm.tsx` |
| 2 | Thủ kho | Bấm **Lưu tạm** | Gửi `POST /api/kho/v1/inbound-orders` | `InboundOrdersController.cs:51` |
| 3 | Hệ thống | `Validate`: số lệnh, loại, kho đang hoạt động, hàng không Combo, SL yêu cầu > 0, SL thực nhập ≥ 0, quy cách; tạo lệnh với trạng thái Đang thực hiện; ghi nhật ký "Thêm" | Lệnh lưu, **tồn không đổi** | `InboundOrderService.cs:157-181`; `InboundOrderRules.cs:81-202` |
| 4 | Thủ kho | Mở lại lệnh → Sửa. Dòng 1: Mã quy cách = 3 serial `CNLBP2900-0021`, `-0022`, `-0023` → SL thực nhập tự = 3. Dòng 2: Mã quy cách Hương vị: Tôm chua cay 7, Thịt bằm 5 → SL thực nhập tự = 12; Số lô `LO-MI-2611H`, Hạn dùng 2026-12-31. Lưu tạm | Lệnh cập nhật, Đánh dấu đủ tự tích cả hai dòng (3 ≥ 3, 12 ≥ 12) | `InboundOrderRules.cs:174,284`; `InboundOrderService.cs:211-233` |
| 5 | Thủ kho | Bấm **Hoàn thành** (ở form hoặc màn xem). Nếu thực nhập khác yêu cầu, hộp cảnh báo Hủy / Tiếp tục | Gửi `PUT /inbound-orders/{id}/complete` | `InboundOrdersController.cs:76`; FE `InboundOrderForm.tsx:555-585` |
| 6 | Hệ thống | Lấy số phiếu kế tiếp `PNK`+5 số; dựng yêu cầu phiếu: loại *Nhập kho mua hàng*, ngày nhập = **Ngày lập lệnh**, kho mỗi dòng = kho của lệnh, chỉ dòng thực nhập > 0, diễn giải/đối tượng chép từ lệnh, chi nhánh = chi nhánh to nhất của kho, Người giao theo quy tắc phiếu, tham chiếu hai chiều | Yêu cầu tạo phiếu | `InboundOrderService.cs:239-246`; `InboundOrderRules.cs:307-348` |
| 7 | Hệ thống | Kiểm tra như phiếu thường: serial không trùng (giữ chỗ bằng chỉ mục duy nhất), kho thuộc chi nhánh, tồn không âm theo dòng thời gian | Hợp lệ hoặc lỗi | `InboundReceiptService.cs:252-301` |
| 8 | Hệ thống | Tạo phiếu → `ledger.PostAsync` cộng tồn tại **kho của dòng**, theo lô/hạn/quy cách; lưu lệnh Hoàn thành + `ReceiptId/Code`; ghi nhật ký "Hoàn thành" ("Đã tạo phiếu nhập kho <PNK…>."); lưu lệnh lỗi sau khi có phiếu thì **xóa phiếu vừa tạo** | Lệnh Hoàn thành, phiếu có hiệu lực | `InboundReceiptService.cs:300`; `InboundOrderService.cs:249-278` |
| 9 | Thủ kho | Mở modal xem lệnh vừa lưu | Thấy Tham chiếu = số phiếu; nút Hoàn thành biến mất | FE `InboundOrderView.tsx` |
| 7b | Hệ thống | Nhánh lỗi: lệnh **không** đổi, hiện đúng lỗi của phiếu | Sửa lệnh rồi Hoàn thành lại | `InboundOrderService.cs:247` |

**Trước và sau** (số liệu minh họa theo bộ mẫu T1: tồn trước Máy in 28 Chiếc, Mì tôm 5,4 Thùng; tính theo đơn vị chính):

| Mục | Trước | Sau | Cách tính |
|---|---|---|---|
| Lệnh LNK00010 | — (hoặc Đang thực hiện) | **Hoàn thành**, Tham chiếu PNK… | — |
| Phiếu nhập | Chưa có | Có, ngày 10/11/2026 (ngày lập lệnh), 2 dòng hàng | — |
| Tồn HH00002 Máy in | 28 Chiếc | **31 Chiếc** | 28 + 3 |
| Tồn HH00001 Mì tôm | 5,4 Thùng | **5,8 Thùng** | 5,4 + 12 ÷ 30 = 5,4 + 0,4 |
| Serial `CNLBP2900-0021..23` | Chưa có | 3 serial được ghi (từ nay không nhập trùng được) | — |
| Đơn mua hàng DMH… | Không đổi | **Không đổi** (lệnh không gắn với đơn) | — |
| Nhật ký lệnh | — | Thêm, Sửa, Hoàn thành | — |

---

## Luồng E. Nhập một phần / nhập lệch so với yêu cầu

**Kịch bản.** Lệnh **LNK00011** loại *Nhập khác*, yêu cầu **3 Máy in** (HH00002) và **4 Thùng Máy khoan** (HH00008). Hàng về chỉ có **2 Máy in** (thiếu 1) và **5 Thùng Máy khoan** (thừa 1). An vẫn muốn ghi nhận những gì đã nhận.

```mermaid
flowchart LR
  subgraph TK["Thủ kho An"]
    e1["(1) Nhập thực nhập 2 Máy in và 5 Máy khoan"]
    e2["(2) Bấm Hoàn thành"]
    e3{"(3) Chọn Tiếp tục hay Hủy trên hộp cảnh báo?"}
    e6["(6) Phần thiếu: lập lệnh mới hoặc Nhân bản"]
  end
  subgraph HT["Hệ thống Kho"]
    e4["(4) Phiếu theo SL thực nhập: 2 và 5"]
    e5["(5) Lệnh Hoàn thành, một lệnh chỉ sinh một phiếu"]
    e7["Quay lại sửa lệnh, chưa tạo gì"]
  end
  e1 --> e2 --> e3
  e3 -->|Tiếp tục| e4 --> e5 --> e6
  e3 -->|Hủy| e7
  classDef ngoai stroke-dasharray: 5 5
  class e6 ngoai
```

Chú thích: bước 6 vẽ nét đứt vì phần mềm **không tự** tạo lệnh cho phần còn thiếu; người dùng tự làm bằng tay (SUY RA).

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Thủ kho | Ghi thực nhập 2 và 5 (kèm serial đúng số lượng) | Đánh dấu đủ: dòng 1 **bỏ tích** (2 < 3), dòng 2 **tự tích** (5 ≥ 4) | `InboundOrderRules.cs:284` |
| 2 | Thủ kho | Hoàn thành | FE so thực nhập với yêu cầu | FE `InboundOrderForm.tsx:555-585` |
| 3 | Thủ kho | Hộp "Số lượng thực nhập khác với yêu cầu": nêu mã hàng vượt và mã hàng chưa đủ | Chọn Tiếp tục hoặc Hủy. **BE không chặn** thừa/thiếu | — |
| 4 | Hệ thống | Dựng phiếu với số lượng = SL thực nhập (2 và 5) | Phiếu Nhập khác | `InboundOrderRules.cs:309-320` |
| 5 | Hệ thống | Lệnh Hoàn thành | Không sửa, không hoàn thành lại | `InboundOrderIntegration.cs:41-46` |
| 6 | Thủ kho | Phần thiếu 1 Máy in: **Nhân bản** lệnh hoặc lập lệnh mới | Lệnh mới, SL thực nhập 0 | Docs `Lenh-nhap-kho.md` mục 8.3 điểm 5 |

**Trước và sau** (tồn minh họa Máy in 28, Máy khoan 5,8333 Thùng): Máy in 28 → **30** (+2); Máy khoan 5,8333 → **10,8333 Thùng** (+5; nếu nhập theo Chiếc: 5 Chiếc ÷ 6 = 0,8333). Chênh lệch hiển thị ở lệnh: Máy in 2 − 3 = **−1,00**; Máy khoan 5 − 4 = **+1,00**.

**Nhánh liên quan.** Lệnh có **mọi** dòng thực nhập = 0: "Chưa có dòng hàng nào có số lượng thực nhập lớn hơn 0 để lập phiếu nhập kho". Dòng có thực nhập 0 trong lệnh có dòng khác > 0: dòng đó **không vào phiếu** (`InboundOrderRules.cs:309`). Hàng loạt: chọn nhiều lệnh → Hoàn thành; lệnh nào lỗi bị bỏ qua kèm lý do, lệnh khác vẫn chạy (`InboundOrderService.cs:365-387`).

---

## Luồng F. Lập phiếu nhập kho trực tiếp (không qua lệnh)

**Kịch bản.** Khách lẻ **KH00004 CN - Khách A** trả lại 2 Bộ tua vít (HH00007) vào kho **KH-0004 Kho Thanh Xuân**; chi nhánh **Chi Nhánh Hà Nội**, ngày 12/11/2026. Chị Mai lập phiếu loại *Hàng bán bị trả lại*.

```mermaid
flowchart LR
  subgraph NV["Nhân viên kho Mai"]
    f1["(1) Tab Nhập kho, bấm Thêm, chọn loại Hàng bán bị trả lại"]
    f2["(2) Điền đối tượng, kho, dòng hàng, bấm Lưu"]
  end
  subgraph HT["Hệ thống Kho"]
    f3{"(3) Dữ liệu hợp lệ, kho thuộc chi nhánh?"}
    f4["(4) Giữ chỗ serial rồi lưu phiếu"]
    f5["(5) Ghi sổ cộng tồn, ghi nhật ký Thêm"]
    f6["Báo lỗi, không lưu gì"]
  end
  f1 --> f2 --> f3
  f3 -->|Có| f4 --> f5
  f3 -->|Không| f6
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Nhân viên | Thêm; Loại phiếu *Hàng bán bị trả lại* (không có ô "Nhập số lệnh nhập kho"); Diễn giải tự điền "Nhập kho hàng bán bị trả lại" | Form | FE `InboundReceiptForm.tsx` |
| 2 | Nhân viên | Mã đối tượng KH00004 (cá nhân: chỉ điền Tên đối tượng, Người giao trống); Kho nhập ngầm định KH-0004 → Chi nhánh tự điền; dòng HH00007, ĐVT Bộ, SL 2 | Gửi `POST /inbound-receipts` | `InboundReceiptsController.cs:67` |
| 3 | Hệ thống | `Validate` (số phiếu, ngày, đối tượng thuộc danh sách của loại, kho hoạt động và **thuộc chi nhánh**, hàng không Combo, SL > 0…) | Hợp lệ hoặc lỗi | `InboundReceiptRules.cs:174-325` |
| 4 | Hệ thống | Giữ chỗ serial → tạo phiếu | Phiếu mới | `InboundReceiptService.cs:252-298` |
| 5 | Hệ thống | `ledger.PostAsync`; không ghi được sổ thì **xóa phiếu và gỡ serial** | Tồn tăng ngay | `InboundReceiptService.cs:300-305` |

**Trước và sau.** HH00007 tại KH-0004: +2 Bộ ngay khi bấm Lưu. Ngày nhập có thể là tương lai (không chặn) nhưng tồn "đến ngày hôm nay" của báo cáo chỉ tính từ ngày chứng từ.

---

## Luồng G. Xóa phiếu nhập kho: hoàn tác tồn

**Kịch bản.** An phát hiện phiếu sinh từ lệnh LNK00010 (Máy in 3 Chiếc + Mì tôm 12 Gói) nhập nhầm nhà cung cấp và xóa phiếu. Trường hợp 2: trước đó kho đã xuất 2 Máy in mang serial của phiếu này đi bán.

```mermaid
flowchart LR
  subgraph TK["Thủ kho An"]
    g1["(1) Xóa phiếu PNK trên danh sách hoặc màn xem"]
    g7["(7) Muốn xóa phiếu: xóa phiếu xuất sau trước"]
  end
  subgraph HT["Hệ thống Kho"]
    g2{"(2) Hàng của phiếu đã bị chứng từ sau dùng?"}
    g3["(3) Hoàn tác dòng sổ, tồn trở về như trước"]
    g4["(4) Xóa mềm phiếu, giải phóng serial, ghi nhật ký Xóa"]
    g5["(5) Lệnh nguồn về Đang thực hiện, bỏ tham chiếu phiếu"]
    g6["Báo: Không thể hoàn tác vì hàng hóa tại kho đã được chứng từ khác sử dụng"]
  end
  g1 --> g2
  g2 -->|Không| g3 --> g4 --> g5
  g2 -->|Có| g6 --> g7
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Thủ kho | Xóa (đơn lẻ hoặc chọn nhiều) | Hộp xác nhận; hàng loạt kiểm tra trước (`dryRun`) | `InboundReceiptsController.cs:77-82` |
| 2 | Hệ thống | `CheckReverseAsync`: dựng lại dòng thời gian của từng khóa tồn (hàng + kho + lô + hạn + giá trị quy cách) bỏ dòng của phiếu, nếu có điểm số dư < 0 thì chặn | Cho xóa hoặc chặn | `InboundReceiptIntegration.cs:49-55`; `Services/Stock/StockLogic.cs:44-52,126` |
| 3 | Hệ thống | `ledger.ReverseAsync`: đánh dấu dòng sổ "đã hoàn tác" (giữ lịch sử, **không xóa dòng, không ghi dòng đảo**), trừ số dư | Tồn về | `InboundReceiptService.cs:434` |
| 4 | Hệ thống | `SoftDeleteManyAsync`, `DeleteBySourcesAsync` (serial), nhật ký Xóa | Phiếu mất khỏi danh sách | `InboundReceiptService.cs:438-440` |
| 5 | Hệ thống | `InboundOrderReceiptHook`: lệnh `SourceOrderId` → `Status = InProgress`, `ReceiptId = null`, bỏ tham chiếu, ghi nhật ký lệnh "Phiếu nhập kho <số> đã bị xóa, lệnh trở về Đang thực hiện." | Lệnh sửa/hoàn thành lại được | `InboundOrderIntegration.cs:168-185` |
| 6 | Hệ thống | Chặn: "Không thể hoàn tác vì hàng hóa {mã hàng} tại kho {mã kho} của chứng từ này đã được chứng từ {số chứng từ} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước" | Không đổi gì | `MessageResources.Kho.cs:172`; `StockLedger.cs:127-130` |

**Trước và sau** (trường hợp 1): Máy in 31 → **28 Chiếc**; Mì tôm 5,8 → **5,4 Thùng**; lệnh LNK00010 Hoàn thành → **Đang thực hiện**; Tham chiếu lệnh bỏ số phiếu; serial `CNLBP2900-0021..23` được dùng lại được. Trường hợp 2: nếu 2 trong 3 serial đã xuất thì khóa tồn của 2 serial đó sẽ âm → **bị chặn**, không đổi gì; còn nếu hàng không serial và tồn cùng lô vẫn đủ sau khi trừ thì xóa được.

**Đóng băng kiểm kê.** Nếu cặp (hàng, kho) đang bị đóng băng bởi một phiếu kiểm kê, thao tác xóa/sửa phiếu nhập bị chặn: "Vật tư hàng hóa {…} tại kho {…} đang bị đóng băng do phiếu kiểm kê {…}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng." (`StockLedger.cs:152-156`, `MessageResources.Kho.cs:471`). **Tồn đầu kỳ được miễn** đóng băng (`StockLedger.cs:107`).

**Sửa phiếu** (liên quan): sửa = hoàn tác dòng cũ + ghi dòng mới, chỉ áp **biến động ròng**; giảm số lượng hoặc dời ngày làm tồn âm thì bị chặn "Không thể thực hiện vì làm tồn kho của hàng hóa {…} tại kho {…} bị âm". Hai người cùng sửa: "Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại". `InboundReceiptService.cs:322-420`.

---

## Luồng H. Nhập tồn đầu kỳ

**Kịch bản.** Khi bắt đầu dùng phần mềm, anh An nhập tồn đầu kỳ cho **Mì tôm (HH00001)** tại **Kho Cầu Giấy**: 5 Thùng, lô `LO-MI-2611A`, hạn 24/10/2026; và 12 Gói tại **Kho Hà Đông**, lô `LO-MI-2611B`. Hàng có quy cách *Hương vị*.

```mermaid
flowchart LR
  subgraph TK["Thủ kho An"]
    h1["(1) Quản lý kho, Tồn đầu kỳ, bấm Thêm"]
    h2["(2) Chọn hàng, kho, số lô, đơn vị, số lượng"]
    h3["(3) Nhập mã quy cách Hương vị, tổng bằng số lượng"]
    h4["(4) Bấm Lưu"]
  end
  subgraph HT["Hệ thống Kho"]
    h5{"(5) Hợp lệ: tổng quy cách bằng số lượng, serial không trùng?"}
    h6["(6) Tính SL theo đơn vị chính"]
    h7["(7) Ghi serial, lưu phiếu, ghi sổ cộng tồn"]
    h8["Hiện hộp Cảnh báo, không lưu"]
  end
  h1 --> h2 --> h3 --> h4 --> h5
  h5 -->|Có| h6 --> h7
  h5 -->|Không| h8
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Thủ kho | Thêm | Hộp "Thêm tồn kho đầu kỳ" | FE `ton-dau-ky/pages/TonDauKyPage.tsx` |
| 2 | Thủ kho | Hàng HH00001; Ngày nhập kho; Kho; ĐVT *Thùng*; Số lượng tồn 5 | Đơn vị tự lấy ĐVT chính | FE `OpeningStockFormDialog.tsx` |
| 3 | Thủ kho | Hộp Nhập mã quy cách: Tôm chua cay 3; Thịt bằm 2 | Tổng 5 = số lượng | `OpeningStockRules.cs:146` |
| 4 | Thủ kho | Lưu | `POST /api/kho/v1/opening-stocks` | `OpeningStocksController.cs:46` |
| 5 | Hệ thống | `Validate`; serial trùng báo cả danh sách | Qua hoặc lỗi | `OpeningStockRules.cs:79-154` |
| 6 | Hệ thống | `ComputeMainQuantity` | 5 Thùng × 1 = 5; 12 Gói ÷ 30 = 0,4 Thùng | `OpeningStockRules.cs:64-65` |
| 7 | Hệ thống | Ghi serial (nếu có), lưu `kho_opening_stocks`, `ledger.PostAsync` | Tồn tăng ngay | `OpeningStockService.cs:183-215` |

**Trước và sau.** Tồn Mì tôm (tổng mọi kho): 0 → **5,4 Thùng** (5 + 0,4). Cột "Số lượng tồn" trang Vật tư hàng hóa và báo cáo tồn tăng tương ứng. **Sửa mà đổi hàng hóa:** phiếu cũ bị xóa mềm (hoàn tác tồn, gỡ serial), tạo phiếu mới Id mới, giữ Số phiếu và Ngày nhập kho (`OpeningStockService.cs:219-300`).

**Nhánh.** Xóa phiếu tồn đầu kỳ đã bị chứng từ sau dùng → "Không thể hoàn tác…" (cùng cơ chế sổ). Hàng chưa có đơn vị tính chính: không lập được. Nhập từ Excel: chưa làm.

---

## Luồng I. Đề nghị trả lại hàng mua (Mua hàng → Kho → báo lại)

**Kịch bản.** Mua hàng đề nghị trả lại nhà cung cấp 3 Hộp nhựa (đề nghị DNTL00005). Kho nhận, hiển thị ở tab Yêu cầu xuất kho. Kho đã xử lý bên ngoài nên bấm **Hoàn thành** để Mua hàng biết.

```mermaid
flowchart LR
  subgraph MH["Phần mềm Mua hàng"]
    i1["(1) Đẩy đề nghị DNTL00005"]
    i7["(7) Cập nhật tình trạng xuất kho của đề nghị"]
  end
  subgraph HT["Hệ thống Kho"]
    i2["(2) Nhận tin, lưu kho_kafka_purchase_returns"]
    i5["(5) Đánh dấu hoàn thành, ghi hộp thư đi"]
    i6["(6) Gửi tin tinhTrangXuatKho hoan-thanh"]
  end
  subgraph TK["Thủ kho"]
    i3["(3) Mở tab Yêu cầu xuất kho thấy đề nghị"]
    i4["(4) Bấm Hoàn thành, Đồng ý"]
    i8["(8) Lập lệnh xuất, phiếu xuất từ đề nghị"]
  end
  i1 --> i2 --> i3 --> i4 --> i5 --> i6 --> i7
  i3 -.-> i8
  classDef ngoai stroke-dasharray: 5 5
  class i8 ngoai
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Mua hàng | Đẩy (`loaiChungTu = de-nghi-tra-lai-hang`) | Tin cùng topic với đơn mua | Hợp đồng mục 6 |
| 2 | Hệ thống | Phân tích tin DNTL, upsert đề nghị (có `lines[].id` để dùng sau) | Đề nghị lưu; Thu hồi thì xóa mềm | `PurchaseOrderIngestService.cs:74-84`; `PurchaseMessageParser.cs:141` |
| 3 | Thủ kho | Mở Xuất kho → Yêu cầu xuất kho | Thấy đề nghị, Trạng thái lập lệnh Chưa lập, xuất kho Chưa xuất | FE `xuat-kho/components/ExportRequestTab.tsx`; `PurchaseReturnsController.cs` |
| 4 | Thủ kho | Hoàn thành → hộp "Cảnh báo!" → Đồng ý | `POST purchase-returns/{id}/complete` | `PurchaseReturnActionService.cs` |
| 5–6 | Hệ thống | Tính `hoan-thanh`/`lap-du`, ghi hộp thư đi, gửi `tinhTrangXuatKho = hoan-thanh`, `tinhTrangXuatKhoTen = "Đã xuất đủ"`, `lenhXuatKho`/`phieuXuatKho` rỗng | Mua hàng nhận | `InwardInfoMessageBuilder.cs:73-99` |
| 7 | Mua hàng | Cập nhật | **Chưa kiểm chứng** | Tài liệu DNTL mục 9.4 |
| 8 | Thủ kho | Lập lệnh xuất / phiếu xuất từ đề nghị | **Chưa làm**; người dùng chốt thảo luận lại khi tới lượt | Tài liệu DNTL mục 0 |

**Trước và sau.** Tồn kho **không đổi** (chưa có phiếu xuất). Trạng thái đề nghị: Chưa lập/Chưa xuất → Đã lập đủ/Đã xuất đủ; Bỏ đánh dấu về lại.

---

## Ghi chú chung cho mọi luồng

**Hai người cùng thao tác.** Lệnh và phiếu dùng số phiên bản (người sau nhận "Lệnh nhập kho vừa được người khác thay đổi" / "Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại"); serial dùng chỉ mục duy nhất nên hai người lưu cùng serial thì một người bị báo trùng; nút trên đơn mua/đề nghị dùng cập nhật có điều kiện. Chi tiết: `nhapkho-truong-hop.md`.

**Phân quyền.** Mọi người đã đăng nhập làm được mọi bước (chưa kiểm quyền). Xem `nhapkho-lech.md`.

**Chưa kiểm render sơ đồ Mermaid** (không chạy được công cụ dựng hình trong phiên này).


---

<!-- Nhóm: Xuất kho và giao hàng -->
# Xuất kho và giao hàng: các luồng nghiệp vụ từ đầu đến cuối

File này trả lời: "Một lần xuất hàng đi qua những bước nào, ai làm, phần mềm tự làm gì, số liệu đổi ra sao, và khi từ chối/hủy/xóa thì chuyện gì xảy ra?".
Gồm 7 luồng: (L1) đơn đặt hàng → lệnh xuất → phiếu xuất → giảm tồn; (L2) xuất một phần; (L3) xóa phiếu xuất hoàn tác tồn; (L4) tồn không đủ; (L5) lập phiếu tay không qua lệnh; (L6) lệnh giao hàng từ phiếu xuất → giao → hoàn thành/hủy; (L7) hủy cả lệnh giao hàng.
Tên người và số liệu trong kịch bản là **ví dụ minh họa** để dễ hiểu, không phải dữ liệu thật. Quy tắc và thông báo lấy từ code, nguồn ghi ở bảng bước. Nhãn: `[ĐÃ XÁC MINH]`, `[SUY RA]`, `[CHƯA XÁC MINH]`.

Cách đọc sơ đồ: hình chữ nhật = bước; hình thoi = quyết định; nét đứt = bước chưa có trong phần mềm hoặc làm ngoài phần mềm. Mỗi làn là một vai trò; làn "Hệ thống" là việc phần mềm tự làm.

---

## 0. Bảng trạng thái (tra nhanh)

### 0.1 Lệnh xuất kho (`Share/Enums/Kho/OutboundOrderEnums.cs:20-30`)

| Từ trạng thái | Sang trạng thái | Khi nào | Điều kiện chặn |
|---|---|---|---|
| (mới, chưa lưu) | Đang thực hiện | Bấm **Lưu tạm** | Thiếu số lệnh, kho xuất, dòng hàng... (xem `xuatkho-truong-hop.md`) |
| Đang thực hiện | Đang thực hiện | Sửa rồi **Lưu tạm** | Phiên bản cũ: "Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại" |
| Đang thực hiện | Hoàn thành | Bấm **Hoàn thành** | Hàng quy cách chưa chọn; không dòng nào có SL thực xuất > 0; phiếu sinh ra thiếu tồn |
| (mới, chưa lưu) | Hoàn thành | Bấm **Hoàn thành** ngay ở form Thêm | như trên (`POST outbound-orders/complete`, `OutboundOrderService.cs` hàm `CreateAndCompleteAsync`) |
| Hoàn thành | Đang thực hiện | **Xóa phiếu xuất** sinh từ lệnh | không có điều kiện riêng của lệnh |
| Hoàn thành | (không đổi) | Sửa/Xóa lệnh | **Bị chặn**: phải xóa phiếu trước |
| Chưa thực hiện | — | chỉ có trong bộ lọc; lệnh không lưu ở trạng thái này | `[ĐÃ XÁC MINH]` mọi đường lưu đều đặt Đang thực hiện hoặc Hoàn thành |

### 0.2 Lệnh giao hàng (7 trạng thái, `Share/Enums/Kho/DeliveryOrderEnums.cs:20-42`; máy trạng thái `Services/DeliveryOrders/DeliveryOrderRules.cs:149-157, 404-460`)

| Từ | Sang | Hành động (nút) | Ai | Điều kiện chặn |
|---|---|---|---|---|
| (mới) | Chờ xác nhận | **Tạo lệnh điều phối** | Điều phối | phiếu bị lệnh khác giữ; thiếu thời gian kết thúc... |
| Chờ xác nhận | Chờ vận chuyển | **Xác nhận** | Người giao hàng | trạng thái đã đổi: "Trạng thái đã thay đổi, vui lòng tải lại." |
| Chờ xác nhận | Chờ điều phối lại | **Từ chối** (lý do bắt buộc) | Người giao hàng | thiếu lý do: "<Lý do> không được để trống." |
| Chờ xác nhận / Chờ vận chuyển | Chờ xác nhận | **Sửa** rồi lưu (sửa ở Chờ vận chuyển quay về Chờ xác nhận) | Điều phối | |
| Chờ điều phối lại | Chờ xác nhận | **Điều phối lại** rồi lưu | Điều phối | |
| Chờ xác nhận / Chờ vận chuyển / Chờ điều phối lại | (xóa) | **Xóa** | Điều phối | các trạng thái khác: "Chỉ xóa được lệnh giao hàng ở trạng thái Chờ xác nhận, Chờ vận chuyển hoặc Chờ điều phối lại" |
| Chờ vận chuyển | Đang vận chuyển | **Bắt đầu giao hàng** | Người giao hàng | |
| Đang vận chuyển | Đã hủy | **Hủy giao hàng** (cả lệnh, lý do bắt buộc) | Người giao hàng | có ≥ 1 đơn Giao hàng thành công: "Lệnh giao hàng đã có đơn hàng được giao. Bạn không thể hủy lệnh giao hàng này." |
| Đang vận chuyển | Hoàn thành | **tự động** khi mọi đơn ở trạng thái cuối | Hệ thống | |
| bất kỳ | Thất bại | **không bao giờ xảy ra** (có trong bộ lọc để khớp MISA) | — | `[ĐÃ XÁC MINH]` không có dòng nào gán `DeliveryOrderStatus.Failed` |

Quyền "chỉ Người giao hàng": `DeliveryOrderRules.cs:135` luôn trả `true`, nên **ai cũng bấm được** `[ĐÃ XÁC MINH]`.

### 0.3 Từng đơn (phiếu) trong lệnh giao hàng và Tình trạng vận chuyển của phiếu (12 giá trị, `Share/Enums/Kho/OutboundReceiptEnums.cs:20-56`)

12 giá trị: Chưa giao hàng, Đang giao hàng, Giao một phần, Giao lại, Giao hàng thành công, Giao hàng thất bại, Đã hủy, Chờ lấy hàng, Đang lấy hàng, Đã bàn giao cho ĐVVC, Đang chuyển hoàn, Đã hoàn hàng. Lệnh giao hàng tự vận chuyển chỉ dùng 6 giá trị đầu (trừ Giao một phần); 5 giá trị cuối dành cho giao qua đơn vị vận chuyển (chưa làm).

| Đơn / phiếu từ | Sang | Hành động | Điều kiện |
|---|---|---|---|
| Chưa giao hàng | Chưa giao hàng | lệnh tạo, xác nhận, từ chối: phiếu **được giữ** nhưng không đổi tình trạng | |
| Chưa giao hàng | Đang giao hàng | lệnh **Bắt đầu giao hàng** (mọi đơn) | |
| Đang giao hàng / Giao lại | Giao hàng thành công | **Hoàn thành** (có COD: hình thức, thực thu) | 0 ≤ thực thu ≤ COD |
| Đang giao hàng / Giao lại | Giao hàng thất bại | **Thất bại** (lý do bắt buộc) | |
| Giao hàng thất bại | Giao lại | **Giao lại** (lần N+1, không giới hạn) | |
| Đang giao hàng / Giao lại / Giao hàng thất bại | Đã hủy | **Hủy giao hàng** đơn (lý do bắt buộc) | phiếu **được nhả** khỏi lệnh |
| Giao hàng thành công, Đã hủy | — | trạng thái cuối | |
| Đang giao hàng, Giao lại... | Chưa giao hàng | **Hủy cả lệnh** (đơn chưa xong) | phiếu được nhả |
| Chưa giao hàng (đang bị lệnh giữ) | Chưa giao hàng (tự do) | lệnh bị **Xóa** hoặc sửa bỏ phiếu ra | |

Phiếu chọn lại được vào lệnh mới khi tình trạng ∈ {Chưa giao hàng, Giao một phần, Giao lại, Giao hàng thất bại, Đã hủy} và chưa bị lệnh nào giữ (`DeliveryOrderRules.cs:83-86`). Phiếu **Giao hàng thành công** thì không chọn lại được. `[ĐÃ XÁC MINH]`

---

## L1. Đơn đặt hàng → Lệnh xuất kho → Phiếu xuất kho → giảm tồn (xuất đủ)

**Kịch bản**: Khách "TC - Vin" (KH00001) đặt 10 thùng Mì tôm (HH00001). Chị Lan (quản lý kho) lập lệnh LXK00010. Anh Bình (thủ kho) xuất từ kho Cầu Giấy (KH-0001). Tồn trước khi xuất: lô LO-MI-A (hạn 31/12/2026) 6 thùng; lô LO-MI-B (hạn 15/01/2027) 20 thùng. Anh Bình xuất 6 thùng lô A và 4 thùng lô B (hai dòng, vì một dòng chỉ một lô).

```mermaid
flowchart LR
  subgraph NGOAI["Bên ngoài (ứng dụng Bán hàng)"]
    A1["(1) Khách đặt 10 thùng mì tôm"]:::ngoai
  end
  subgraph QL["Quản lý kho (chị Lan)"]
    B1["(2) Lập lệnh LXK00010, chọn kho Cầu Giấy, bấm Lưu tạm"]
  end
  subgraph TK["Thủ kho (anh Bình)"]
    C1["(4) Nhập SL thực xuất 6 lô A + 4 lô B"]
    C2["(5) Bấm Hoàn thành"]
  end
  subgraph HT["Hệ thống"]
    S1["(3) Lệnh = Đang thực hiện, ghi nhật ký, KHÔNG đổi tồn"]
    S2{"(6) Có hàng quy cách chưa chọn?"}
    S3["(7) Dựng phiếu PXK từ lệnh, ngày phiếu = Ngày lập lệnh"]
    S4{"(8) Đủ tồn mọi tầng?"}
    S5["(9) Trừ tồn, lệnh = Hoàn thành, ghi số phiếu hai chiều"]
    E1["Báo lỗi, lệnh giữ nguyên Đang thực hiện"]
  end
  A1 -.-> B1
  B1 --> S1
  S1 --> C1
  C1 --> C2
  C2 --> S2
  S2 -->|Có| E1
  S2 -->|Không| S3
  S3 --> S4
  S4 -->|Không| E1
  S4 -->|Có| S5
  classDef ngoai stroke-dasharray: 5 5
```

*Chú thích: chữ nhật = bước; thoi = quyết định; nét đứt = làm ngoài phần mềm (đơn đặt hàng chưa nối vào Kho).*

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Bên ngoài | Khách đặt hàng ở ứng dụng Bán hàng | Tab **Đơn đặt hàng** vẫn trống, ô "Nhập số đơn đặt hàng" chỉ là khung; Kho tự gõ tay | `features/xuat-kho/components/SalesOrderTab.tsx:68`; Docs `Xuat-kho.md` mục 2 `[ĐÃ XÁC MINH]` |
| 2 | Quản lý kho | Tab Lệnh xuất kho → **Thêm** → loại "Xuất kho bán hàng" → chọn Mã đối tượng KH00001, Kho xuất → dòng hàng → **Lưu tạm** | Lệnh LXK00010 được tạo | `Services/OutboundOrders/OutboundOrderService.cs:177-199` |
| 3 | Hệ thống | Đặt Tình trạng thực hiện = Đang thực hiện; Người giao việc = tên người đăng nhập; ghi Nhật ký "Thêm" | Tồn **không đổi** | `OutboundOrderService.cs:187, 199`; `OutboundOrderRules.cs` `[ĐÃ XÁC MINH]` |
| 4 | Thủ kho | Mở lệnh → **Sửa**, chọn Số lô (Hạn sử dụng tự điền), nhập SL thực xuất | Dòng 1: yêu cầu 6/thực xuất 6; dòng 2: yêu cầu 4/thực xuất 4; Đánh dấu đủ tự tích | `OutboundOrderRules.cs:344` |
| 5 | Thủ kho | Bấm **Hoàn thành** (nếu SL thực xuất > SL yêu cầu, FE hỏi "Số lượng thực xuất vượt quá yêu cầu" Hủy/Tiếp tục) | Gọi `PUT outbound-orders/{id}/complete` | `Controllers/Business/OutboundOrdersController.cs:70` |
| 6 | Hệ thống | Kiểm tra hàng có mã quy cách chưa chọn (loại 1: mọi hàng có quy cách bị chặn) | Có → báo "Mã hàng <…> chưa chọn mã quy cách…" | `OutboundOrderRules.cs:383-390`; `OutboundOrderService.cs:262-263` |
| 7 | Hệ thống | Lấy số phiếu kế tiếp (PXK + 5 số); dựng phiếu loại "Xuất kho bán hàng": chỉ dòng có SL thực xuất > 0; kho dòng = kho xuất; Người nhận = Người liên hệ; Ngày xuất kho = **Ngày lập lệnh** | Yêu cầu tạo phiếu (chưa lưu) | `OutboundOrderRules.cs:398-470`; `OutboundOrderService.cs:265-267` |
| 8 | Hệ thống | Phiếu kiểm tồn 3 tầng (kho → lô và hạn → quy cách) rồi ghi sổ | Thiếu → lỗi `KHO_ISSUE_*_STOCK_NOT_ALLOWED`, **lệnh không đổi** | `Services/OutboundReceipts/OutboundReceiptService.cs:262, 272`; `OutboundReceiptStock.cs` |
| 9 | Hệ thống | Lệnh = Hoàn thành; lưu số phiếu; thêm Tham chiếu "OutboundReceipt"; ghi Nhật ký "Hoàn thành"; nếu lưu lệnh lỗi thì **xóa phiếu vừa tạo** | Phiếu PXK00020 có `SourceOrderCode = LXK00010` | `OutboundOrderService.cs:271-298` |

**Bảng trước và sau** (kho KH-0001, hàng HH00001 Mì tôm):

| Số liệu | Trước (bước 1-2) | Sau lưu tạm (bước 3) | Sau Hoàn thành (bước 9) |
|---|---|---|---|
| Lệnh LXK00010 | chưa có | Đang thực hiện | Hoàn thành |
| Phiếu PXK00020 | chưa có | chưa có | Có, 2 dòng, tổng SL xuất 10 |
| Tồn lô LO-MI-A | 6 | 6 | 0 |
| Tồn lô LO-MI-B | 20 | 20 | 16 |
| Tồn tổng kho KH-0001 | 26 | 26 | 16 |
| Tình trạng vận chuyển của lệnh | Chưa giao hàng | Chưa giao hàng | Chưa giao hàng (theo phiếu) |
| Tham chiếu | — | — | lệnh ghi PXK00020; phiếu ghi LXK00010 |

**Chọn lô theo quy tắc nào?** Phần mềm **không tự chọn lô**; người dùng chọn lô từng dòng. Giao diện chỉ **gợi ý FEFO** (hạn gần nhất trước, lô không hạn sau cùng, cùng hạn thì theo tên lô) ở danh sách lô và nút **Tự phân bổ** (`features/xuat-kho/utils/outboundStock.ts:82-92, 116-128`). Trong ví dụ, FEFO gợi ý lô A (hạn 31/12/2026) trước lô B (15/01/2027) nên cần 10 thùng thì lấy 6 từ A rồi 4 từ B. BE **không kiểm tra** có theo FEFO hay không; xuất lô B trước vẫn hợp lệ. `[ĐÃ XÁC MINH]` Mặt hàng có trường "Phương pháp xuất kho" (`issueMethod`) nhưng màn xuất kho **không dùng** trường này (grep trong `features/xuat-kho` không có).

**Nhánh từ chối/hủy/hoàn tác**: lệnh Đang thực hiện xóa được (Xóa); lệnh Hoàn thành thì xóa phiếu rồi mới xóa lệnh (L3). **Làm một phần**: xem L2.

---

## L2. Xuất một phần (thực xuất ít hơn yêu cầu)

**Kịch bản**: lệnh LXK00011 yêu cầu 10 thùng Mì tôm, nhưng kho chỉ còn 7. Anh Bình nhập SL thực xuất 7 rồi bấm Hoàn thành.

```mermaid
flowchart LR
  subgraph TK["Thủ kho"]
    A1["(1) Nhập SL thực xuất 7 trên dòng yêu cầu 10"]
    A2["(2) Bấm Hoàn thành"]
    A3["(6) Muốn xuất nốt 3 thùng: Nhân bản lệnh hoặc lập lệnh mới"]
  end
  subgraph HT["Hệ thống"]
    S1["(3) Đánh dấu đủ KHÔNG tích vì 7 nhỏ hơn 10"]
    S2["(4) Không cảnh báo khi thiếu, chỉ cảnh báo khi vượt"]
    S3["(5) Phiếu chỉ ghi 7, lệnh = Hoàn thành và bị khóa"]
  end
  A1 --> S1
  S1 --> A2
  A2 --> S2
  S2 --> S3
  S3 --> A3
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Thủ kho | Nhập SL thực xuất 7 (SL yêu cầu 10) | Dòng hiện 7/10 | `features/xuat-kho/utils/outboundOrderForm.ts:295` |
| 2 | Thủ kho | Bấm Hoàn thành | | `OutboundOrdersController.cs:70` |
| 3 | Hệ thống | Đánh dấu đủ = (thực xuất ≥ yêu cầu) = sai | Ô không tích | `OutboundOrderRules.cs:344` |
| 4 | Hệ thống | `CheckCanComplete` **không so sánh** thực xuất với yêu cầu; FE chỉ hỏi khi **vượt** | Không có cảnh báo thiếu | `OutboundOrderRules.cs:383-390` `[ĐÃ XÁC MINH]`; Docs `Lenh-xuat-kho.md` mục 5 điểm 3 |
| 5 | Hệ thống | Dựng phiếu chỉ với dòng có SL thực xuất > 0, SL = 7; lệnh Hoàn thành | Tồn giảm 7 | `OutboundOrderRules.cs:400-433` |
| 6 | Thủ kho | Phần chưa xuất (3 thùng) **không tự thành lệnh còn lại**; lệnh Hoàn thành bị khóa. Phải **Nhân bản** hoặc lập lệnh mới | `[SUY RA]`: code không có trường "còn phải xuất" cho lệnh, không thấy cơ chế mở lại lệnh | Đã tìm trong `Services/OutboundOrders`, `DTOs` không thấy |

**Bảng trước và sau**: SL yêu cầu 10 | SL thực xuất 7 | phiếu ghi 7 | tồn giảm 7 | chênh lệch 3 không còn được theo dõi trên lệnh.

**Trường hợp biên**: dòng có SL thực xuất **bằng 0** bị bỏ khỏi phiếu. Nếu **mọi** dòng bằng 0 → báo "Chưa có dòng hàng nào có số lượng thực xuất lớn hơn 0 để lập phiếu xuất kho" (`KHO_OUTORDER_NOTHING_TO_ISSUE_INVALID`; `OutboundOrderService.cs:267`). Hàng con của combo vẫn được xuất; dòng combo của lệnh chỉ chuyển sang phiếu nếu có ít nhất một hàng con được xuất (`OutboundOrderRules.cs:402, 415`).

---

## L3. Xóa phiếu xuất kho (hoàn tác tồn, đưa lệnh về trạng thái trước)

**Kịch bản**: anh Bình phát hiện PXK00020 nhầm kho, bấm Xóa.

```mermaid
flowchart LR
  subgraph TK["Thủ kho"]
    A1["(1) Bấm Xóa phiếu PXK00020"]
  end
  subgraph HT["Hệ thống"]
    S1{"(2) Phiếu nằm trong lệnh giao hàng?"}
    S2["(3) Chặn: xóa lệnh giao hàng trước"]
    S3{"(4) Kho đang đóng băng do kiểm kê?"}
    S4["(5) Hoàn tác sổ: cộng trả tồn, đánh dấu Đã hoàn tác, giữ lịch sử"]
    S5["(6) Xóa mềm phiếu, ghi Nhật ký Xóa"]
    S6{"(7) Phiếu sinh từ lệnh?"}
    S7["(8) Lệnh về Đang thực hiện, bỏ số phiếu khỏi Tham chiếu, ghi nhật ký lệnh"]
  end
  A1 --> S1
  S1 -->|Có| S2
  S1 -->|Không| S3
  S3 -->|Có| S2
  S3 -->|Không| S4
  S4 --> S5
  S5 --> S6
  S6 -->|Có| S7
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Thủ kho | Xóa phiếu (một hoặc chọn nhiều dòng) | | `OutboundReceiptService.cs:377`, hàng loạt `:399` |
| 2-3 | Hệ thống | Phiếu có `DeliveryOrderId` → từ chối: "Phiếu xuất kho đã được lệnh giao hàng {0} tham chiếu. Vui lòng xóa lệnh giao hàng trước khi xóa phiếu." | Không đổi gì | `OutboundReceiptIntegration.cs:42` |
| 4 | Hệ thống | Sổ kiểm tra hoàn tác; kho đóng băng bởi phiếu kiểm kê → lỗi "Vật tư hàng hóa {0} tại kho {1} đang bị đóng băng do phiếu kiểm kê {2}…" | Không đổi gì | `OutboundReceiptIntegration.cs:43-48`; `MessageResources.Kho.cs:471` |
| 5 | Hệ thống | `ReverseAsync`: cộng trả tồn theo từng dòng sổ | Tồn tăng lại đúng lô/hạn/quy cách | `OutboundReceiptService.cs:389` |
| 6 | Hệ thống | `SoftDeleteManyAsync` + nhật ký Xóa | Phiếu biến mất khỏi danh sách | `:392-393` |
| 7-8 | Hệ thống | `OnReceiptDeletedAsync`: nếu `SourceOrderId` có và lệnh còn trỏ phiếu này → lệnh Đang thực hiện, `ReceiptId` rỗng | Có thể sửa/xóa/Hoàn thành lệnh lại | `OutboundOrderIntegration.cs:154-168` `[ĐÃ XÁC MINH]` |

**Bảng trước và sau**:

| Số liệu | Trước xóa | Sau xóa |
|---|---|---|
| Phiếu PXK00020 | tồn tại | đã xóa (lịch sử sổ giữ, đánh dấu Đã hoàn tác) |
| Tồn lô LO-MI-A / LO-MI-B | 0 / 16 | 6 / 20 |
| Lệnh LXK00010 | Hoàn thành | Đang thực hiện |
| Tình trạng vận chuyển lệnh | (theo phiếu) Chưa giao hàng | Chưa giao hàng (vì không còn phiếu) |

**Hai người cùng thao tác**: nếu người thứ hai vừa sửa lệnh, `ReplaceWithVersionAsync` thất bại thì lệnh **không** được đưa về Đang thực hiện mà không báo lỗi (hàm `return` im lặng, `OutboundOrderIntegration.cs:167`); khi đó phiếu đã xóa nhưng lệnh có thể còn "Hoàn thành" với số phiếu cũ. `[SUY RA]` từ đoạn mã, `[CHƯA XÁC MINH]` bằng thử nghiệm.

---

## L4. Tồn không đủ khi xuất

**Kịch bản**: kho Hà Đông (KH-0002) có Thép tấm HH00003 lô LO-TT-2611A tồn 5 tấn. Phiếu xuất 8 tấn.

Phần mềm chặn ở **hai lớp**: giao diện nhắc ngay, BE chặn khi lưu.

| Lớp | Nội dung | Kết quả |
|---|---|---|
| Giao diện | Tồn còn lại của lô = tồn sổ − số đã xuất ở **các dòng khác của chính phiếu đang nhập** (cùng hàng, kho, lô, hạn, quy cách). Ô SL xuất viền đỏ kèm "Tồn còn lại 5" | Chỉ nhắc; vẫn bấm Lưu được |
| BE tầng 1 (kho) | Tổng cần xuất của hàng trong kho > tổng tồn khả dụng của hàng trong kho (mọi lô) → liệt kê **tất cả** chỗ vi phạm, dừng ở tầng này | "Số lượng xuất kho vượt quá số lượng tồn khả dụng trong kho. Bạn vui lòng kiểm tra lại số lượng xuất kho, đơn vị tính, kho xuất:\n- HH00003 Số lượng tồn khả dụng trong kho KH-0002 là 5,00 Tấn; Số lượng trên chứng từ 8,00 Tấn" |
| BE tầng 2 (lô+hạn) | Đủ tổng kho nhưng riêng lô/hạn không đủ | "Số lượng xuất kho của các lô và hạn sử dụng vượt quá số lượng tồn trong kho.\n- <HH00003> với số lô <LO-TT-2611A> và hạn sử dụng <trống> trong kho <KH-0002> còn tồn: 5,00\nVui lòng kiểm tra lại." |
| BE tầng 3 (quy cách) | Đủ lô nhưng bộ quy cách không đủ | "Số lượng xuất kho của các mã quy cách vượt quá số lượng tồn trong kho.\n- <…> với mã quy cách <…> số lô <…> trong kho <…> còn tồn: …\nVui lòng kiểm tra lại." |
| Sổ (chốt cuối) | Dòng thời gian: nhập sau ngày xuất làm tồn âm tại một ngày chứng từ; hai người cùng xuất một lô, người lưu sau bị chặn | "Không thể thực hiện vì làm tồn kho của hàng hóa {0} tại kho {1} bị âm" |

Nguồn: `Services/OutboundReceipts/OutboundReceiptStock.cs` (hàm `FindShortages`), `OutboundReceiptService.cs:185-232`, `Services/Stock/StockLedger.cs:127`, `MessageResources.Kho.cs:171, 242-244`. `[ĐÃ XÁC MINH]`

**Sơ đồ**: không vẽ riêng vì trùng bước 8 của L1; nhánh "Không đủ tồn" của L1 dẫn đến "Báo lỗi, lệnh giữ nguyên".

**Với lệnh xuất**: Lưu tạm **không kiểm tra tồn**; Hoàn thành kiểm tra qua phiếu, lỗi thì **lệnh không hoàn thành** và không tạo phiếu (`OutboundOrderService.cs:269-270`). Sửa số lượng hoặc đổi lô trong lệnh rồi Hoàn thành lại.

**Bảng trước và sau** (khi bị chặn): tồn 5 tấn → vẫn 5 tấn; phiếu không tạo; lệnh vẫn Đang thực hiện; số phiếu PXK kế tiếp không bị tiêu thụ vì phiếu chưa lưu.

---

## L5. Lập phiếu xuất kho bằng tay (không qua lệnh)

**Kịch bản**: thủ kho Dũng xuất khẩn 3 hộp nhựa (HH00006) cho khách ngay tại quầy.

```mermaid
flowchart LR
  subgraph TK["Thủ kho (Dũng)"]
    A1["(1) Tab Xuất kho, bấm Thêm, chọn loại Xuất kho bán hàng"]
    A2["(2) Chọn khách, kho, dòng hàng, lô"]
    A3["(3) Bấm Lưu"]
  end
  subgraph HT["Hệ thống"]
    S1["(4) Tự điền số PXK, kiểm tồn 3 tầng"]
    S2{"(5) Đủ tồn?"}
    S3["(6) Ghi sổ trừ tồn, tình trạng vận chuyển = Chưa giao hàng, ghi nhật ký Thêm"]
    E1["(7) Hộp cảnh báo, không lưu"]
  end
  A1 --> A2
  A2 --> A3
  A3 --> S1
  S1 --> S2
  S2 -->|Có| S3
  S2 -->|Không| E1
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1-3 | Thủ kho | Như hình | | `features/xuat-kho/components/OutboundReceiptForm.tsx` |
| 4 | Hệ thống | Số phiếu = số lớn nhất + 1 (PXK00021); `CheckStockAsync` | | `OutboundReceiptRules.cs:19, 101-104`; `OutboundReceiptService.cs:262` |
| 5 | Hệ thống | `FindShortages` rỗng = đủ | | `OutboundReceiptStock.cs` |
| 6 | Hệ thống | `PostAsync` ghi dòng giảm tồn theo kho của dòng | Tồn giảm; hiện modal xem | `OutboundReceiptService.cs:272` |
| 7 | Hệ thống | Hộp "Cảnh báo!" chỉ nút Đóng, liệt kê tất cả dòng sai | Không lưu | `MessageResources.Kho.cs:242-244` |

**Bảng trước và sau**: HH00006 tồn kho KH-0001 lô LO-HN-2611C: 10 → 7; phiếu PXK00021 (1 dòng, 3 hộp, tham chiếu trống); không có lệnh nào đổi.

**Lưu và Thêm**: giữ lại toàn bộ dòng hàng để lập phiếu giống, số phiếu sang số kế tiếp; **tồn bị trừ 2 lần** nếu lưu 2 lần (mỗi lần là một phiếu thật). `[SUY RA]`

---

## L6. Lệnh giao hàng từ phiếu xuất → giao → hoàn thành

**Kịch bản**: anh Hùng lái xe máy XM-2 (trọng tải chưa khai báo, hạn mức mặc định 55 kg) giao hai phiếu của kho Cầu Giấy: PXK00020 (25 kg, thu hộ COD 1.000.000 đ) và PXK00022 (30 kg, COD 500.000 đ). Chị Mai điều phối.

### L6a. Lập lệnh, xác nhận, bắt đầu

```mermaid
flowchart LR
  subgraph DP["Điều phối (chị Mai)"]
    A1["(1) Bấm Điều phối, chọn xe XM-2, anh Hùng, kho Cầu Giấy"]
    A2["(2) Tích 2 phiếu, bật COD, nhập kg; bấm Tạo lệnh điều phối"]
    A3["(9) Điều phối lại nếu bị từ chối"]
  end
  subgraph NG["Người giao hàng (anh Hùng)"]
    B1["(5) Mở lệnh GHTVC00005"]
    B2{"(6) Nhận lệnh?"}
    B3["(10) Bấm Bắt đầu giao hàng"]
  end
  subgraph HT["Hệ thống"]
    S1{"(3) Phiếu đã bị lệnh khác giữ?"}
    S2["(4) Giữ chỗ 2 phiếu; lệnh = Chờ xác nhận"]
    S3["(7) Lệnh = Chờ vận chuyển"]
    S4["(8) Lệnh = Chờ điều phối lại, lưu lý do"]
    S5["(11) Lệnh = Đang vận chuyển; phiếu = Đang giao hàng; xe = Chưa sẵn sàng"]
    E1["Báo lỗi nêu số phiếu và số lệnh đang giữ"]
  end
  A1 --> A2
  A2 --> S1
  S1 -->|Có| E1
  S1 -->|Không| S2
  S2 --> B1
  B1 --> B2
  B2 -->|Có| S3
  B2 -->|Không| S4
  S4 --> A3
  S3 --> B3
  B3 --> S5
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Điều phối | Giao hàng → Giao hàng tự vận chuyển → **Điều phối**; chọn Mã phương tiện, Người giao hàng, Kho xuất | Hạn mức chở = trọng tải xe (chưa khai báo → 55 kg xe máy) | `DeliveryOrderRules.cs:177-181` |
| 2 | Điều phối | Tab "Chọn phiếu xuất kho": tích PXK00020 (25 kg, COD 1.000.000), PXK00022 (30 kg, COD 500.000); Thời gian kết thúc bắt buộc | Tổng 55 kg, không vượt | `DeliveryOrderRules.cs:187` (vượt khi tổng **lớn hơn** hạn mức) |
| 3 | Hệ thống | Kiểm tra từng phiếu và **giữ chỗ** bằng cập nhật có điều kiện | Phiếu thuộc lệnh khác → "Phiếu {0} đã nằm trong lệnh giao hàng {1}" | `DeliveryOrderRules.cs:264-290`; `DeliveryOrderService.cs:168-205` |
| 4 | Hệ thống | Lệnh = Chờ xác nhận; tính tổng COD 1.500.000, tổng kg 55 | Phiếu vẫn "Chưa giao hàng" nhưng mang số lệnh (không xóa được) | `DeliveryOrderRules.cs:295-330, 358-373` |
| 5-6 | Người giao hàng | Xem lệnh, **Xác nhận** hoặc **Từ chối** (lý do) | | `:404-420` |
| 7 | Hệ thống | Xác nhận → Chờ vận chuyển | | `:404-409` |
| 8 | Hệ thống | Từ chối → Chờ điều phối lại; phiếu vẫn bị giữ | | `:412-420` |
| 9 | Điều phối | **Điều phối lại** (mở form tạo, sửa mọi trường), lưu → Chờ xác nhận | | `:328` |
| 10-11 | Người giao hàng / Hệ thống | **Bắt đầu giao hàng** → mọi đơn Đang giao hàng, phiếu tương ứng; xe Chưa sẵn sàng | Số lệnh thực hiện của xe tăng | `:424-436, 564-570` |

### L6b. Giao từng đơn và kết thúc lệnh

```mermaid
flowchart LR
  subgraph NG["Người giao hàng (anh Hùng)"]
    A1["(1) Chọn một đơn đang giao"]
    A2{"(2) Kết quả?"}
    A3["(3) Hoàn thành: chọn hình thức, nhập thực thu"]
    A4["(4) Thất bại + lý do"]
    A5["(5) Hủy giao hàng + lý do"]
    A6{"(8) Giao lại?"}
  end
  subgraph HT["Hệ thống"]
    S1["(6) Đơn = Giao hàng thành công; phiếu = Giao hàng thành công"]
    S2["(7) Đơn = Giao hàng thất bại; phiếu = Giao hàng thất bại"]
    S3["(9) Đơn = Giao lại lần N; phiếu = Giao lại"]
    S4["(10) Đơn = Đã hủy; phiếu = Đã hủy và được nhả"]
    S5{"(11) Mọi đơn ở trạng thái cuối?"}
    S6["(12) Lệnh tự Hoàn thành; xe = Sẵn sàng"]
  end
  A1 --> A2
  A2 -->|Thành công| A3
  A2 -->|Không giao được| A4
  A2 -->|Hủy| A5
  A3 --> S1
  A4 --> S2
  S2 --> A6
  A6 -->|Giao lại| S3
  A6 -->|Hủy| A5
  A5 --> S4
  S1 --> S5
  S4 --> S5
  S5 -->|Có| S6
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1-2 | Người giao hàng | Chọn đơn; nút hiện theo tình trạng đơn | Đang giao hàng/Giao lại: Hủy giao hàng, Thất bại, Hoàn thành | `DeliveryOrderRules.cs:162-170` |
| 3 | Người giao hàng | **Hoàn thành**: có COD thì chọn **Hình thức thanh toán** (Tiền mặt mặc định / Chuyển khoản) và **Số tiền thực thu** (điền sẵn = COD) | Thực thu phải 0 ≤ x ≤ COD, không thì "<Số tiền thực thu> phải lớn hơn hoặc bằng 0 và không vượt quá số tiền COD" | `:489-516` |
| 4 | Người giao hàng | **Thất bại**, lý do bắt buộc | | `:520-531` |
| 5 | Người giao hàng | **Hủy giao hàng** đơn, lý do bắt buộc | | `:546-557` |
| 6 | Hệ thống | Đơn → Giao hàng thành công (cuối); ghi giờ hoàn tất (giờ máy chủ) | Phiếu đổi tình trạng | `:512-516` |
| 7 | Hệ thống | Đơn → Giao hàng thất bại (chưa phải cuối) | Lệnh chưa tự hoàn thành | `:528-530` |
| 8-9 | Người giao hàng / Hệ thống | **Giao lại**: số lần +1, không giới hạn | | `:534-542` |
| 10 | Hệ thống | Đơn → Đã hủy (cuối); phiếu **nhả khỏi lệnh** nên chọn lại được vào lệnh khác | | `:554-557` |
| 11-12 | Hệ thống | Mọi đơn ở trạng thái cuối (Giao hàng thành công hoặc Đã hủy) → lệnh Hoàn thành, kể cả tất cả đã hủy | | `:477-482` |

**Bảng trước và sau (kết thúc thuận lợi, PXK00020 thu đủ tiền mặt, PXK00022 thu thiếu bằng chuyển khoản)**:

| Số liệu | Khi tạo lệnh | Sau Bắt đầu | Sau kết thúc |
|---|---|---|---|
| Lệnh GHTVC00005 | Chờ xác nhận | Đang vận chuyển | Hoàn thành |
| PXK00020 | Chưa giao hàng | Đang giao hàng | Giao hàng thành công (thu 1.000.000, Tiền mặt) |
| PXK00022 | Chưa giao hàng | Đang giao hàng | Giao hàng thành công (thu 300.000, Chuyển khoản) |
| Thu tiền COD (lệnh) | 1.500.000 | 1.500.000 | 1.500.000 |
| Số tiền thực thu | "-" | "-" | 1.300.000 (Tiền mặt 1.000.000, Chuyển khoản 300.000) |
| Còn thiếu | 1.500.000 (Chờ xác nhận: chưa thu nên thiếu hết) | 1.500.000 | 200.000 |
| Đơn đã hoàn tất/Tổng đơn | 0/2 | 0/2 | 2/2 |
| Xe XM-2 | Sẵn sàng | Chưa sẵn sàng | Sẵn sàng |
| Tồn kho | không đổi (đã giảm khi lập phiếu xuất) | không đổi | không đổi |

Ghi chú "Còn thiếu": theo quy tắc chốt 04/11/2026 `Còn thiếu = Tiền COD − Số tiền thực thu` (không âm) cho cả lệnh nên lệnh chưa thu hiện thiếu hết. Docs cũ (mục 3.8) nói "chỉ tính đơn thành công"; **đã bị thay thế** (`DeliveryOrderRules.cs:380-386`). `[ĐÃ XÁC MINH]`

**Giao hàng không đụng tồn kho**: chỉ đổi tình trạng vận chuyển của phiếu (Docs `Giao-hang.md` mục 3.9 điểm 8, mục 4.4). `[ĐÃ XÁC MINH]` Không có lời gọi sổ tồn kho trong `Services/DeliveryOrders`.

### Cảnh báo vượt trọng tải (nhánh)
Thêm PXK00023 nặng 1 kg thì tổng = 56 kg > 55 kg: giao diện hiện khung đỏ "Vượt định mức tối đa cho phép…" nhưng **vẫn tạo được lệnh** (BE chỉ trả cờ `overCapacity`, không chặn; `DeliveryOrderRules.cs:187`; Docs `Giao-hang.md` mục 4.4). Tổng đúng 55 kg thì không cảnh báo.

---

## L7. Hủy cả lệnh giao hàng và xóa lệnh

**Kịch bản A**: lệnh GHTVC00006 đang vận chuyển, chưa đơn nào thành công; xe hỏng, chị Mai/anh Hùng bấm **Hủy giao hàng**.

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Người giao hàng | Bấm **Hủy giao hàng**, nhập lý do | Hộp "Xác nhận hủy lệnh giao hàng" | `features/giao-hang/components/DeliveryOrderView.tsx:480` |
| 2 | Hệ thống | Có đơn Giao hàng thành công? → **chặn** "Lệnh giao hàng đã có đơn hàng được giao. Bạn không thể hủy lệnh giao hàng này." | Hộp "Hủy không thành công" | `DeliveryOrderRules.cs:445` |
| 3 | Hệ thống | Không có → các đơn chưa Đã hủy về Chưa giao hàng và **nhả phiếu**; đơn đã hủy trước đó giữ Đã hủy; lệnh = Đã hủy | Phiếu chọn lại được vào lệnh khác; xe Sẵn sàng | `:448-457` |

**Kịch bản B**: xóa lệnh Chờ xác nhận/Chờ vận chuyển/Chờ điều phối lại: phiếu được nhả, trả "Chưa giao hàng", lệnh xóa mềm (`DeliveryOrderService.cs:317-323`).

**Bảng trước và sau (kịch bản A)**: Lệnh Đang vận chuyển → Đã hủy; mỗi phiếu chưa xong: Đang giao hàng → Chưa giao hàng; xe: Chưa sẵn sàng → Sẵn sàng; **Còn thiếu** vẫn tính COD chưa thu (quy tắc 04/11/2026).

**Hai người cùng thao tác**: mọi bước đọc lại lệnh, kiểm tra trạng thái hiện tại, ghi có chiếm phiên bản; người đến sau gặp "Trạng thái đã thay đổi, vui lòng tải lại." (`DeliveryOrderService.cs`; Docs `Giao-hang.md` mục 3.10 điểm 4). Hai điều phối cùng chọn một phiếu: người đến sau gặp "Phiếu {0} đã nằm trong lệnh giao hàng {1}".

---

*Chưa kiểm render Mermaid (không chạy được mermaid-cli trong phiên này). Mỗi sơ đồ ≤ 15 nút; số trong ngoặc khớp cột STT của bảng bước ngay dưới.*


---

<!-- Nhóm: Điều chuyển, kiểm kê, lắp ráp, sổ tồn kho -->
# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: các luồng nghiệp vụ từ đầu đến cuối

**File này trả lời câu hỏi**: một việc thật (chuyển hàng giữa kho, kiểm kê, lắp ráp, tháo dỡ) đi qua những bước nào, ai làm, phần mềm tự làm gì, số liệu trước và sau ra sao, và khi từ chối/hủy/làm một phần thì chuyện gì xảy ra.
Có 7 luồng: (1) điều chuyển giữa hai kho, (2) điều chuyển nhiều kho, (3) kiểm kê từ yêu cầu đến điều chỉnh tồn, (4) trạng thái yêu cầu và phiếu kiểm kê, (5) lắp ráp, (6) tháo dỡ, (7) cơ chế sổ tác động tồn kho (dành cho người không rành kỹ thuật).
Mỗi luồng có kịch bản người thật, sơ đồ làn bơi (swimlane), bảng bước, bảng "trước và sau", các nhánh đặc biệt. Số trong ngoặc ở sơ đồ `(1)`, `(2)`... trùng cột STT của bảng bước.
Chú thích sơ đồ: hình chữ nhật = bước; hình thoi = quyết định; nét đứt = bước **chưa có trong phần mềm hoặc làm ngoài phần mềm**. Nhãn: `[ĐÃ XÁC MINH]`, `[SUY RA]`, `[CHƯA XÁC MINH]`. Đường dẫn BE tính từ `kho-backend/`, FE từ `kho-portal/`.

---

## Luồng 1. Điều chuyển hàng giữa hai kho (một kho xuất, một kho nhập)

### Kịch bản
Chị **Lan** là thủ kho **Kho Hà Nội** (KHO-HN). Công ty cần chuyển **10 cái Bàn gỗ (HH-BAN)** sang **Kho TP.HCM** (KHO-HCM) cho một cửa hàng mới. Hôm nay là 05/11/2026. Tồn Bàn gỗ: Kho Hà Nội **40**, Kho TP.HCM **5**. Anh **Minh** là thủ kho Kho TP.HCM. Trên xe có 10 cái, nhưng khi tới nơi anh Minh chỉ nhận được **8** cái (2 cái hỏng trên đường, để lại tại hiện trường).

### Sơ đồ

```mermaid
flowchart LR
  subgraph LAN["Thủ kho Hà Nội (Lan)"]
    A1["(1) Thêm phiếu: chọn Kho xuất, Kho nhập, dòng hàng, SL điều chuyển"]
    A2["(2) Bấm Lưu"]
  end
  subgraph HT["Hệ thống"]
    S1{"(3) Kho trùng, vượt tồn, hoặc thực nhận lớn hơn điều chuyển?"}
    E1["Báo lỗi, không lưu"]
    S2["(4) Sinh số PDC, tính tình trạng Chờ nhập kho"]
    S3["(5) Ghi sổ: kho xuất trừ SL điều chuyển"]
    S4["(7) Ghi sổ: kho nhập cộng SL thực nhận, tính lại tình trạng"]
    S5{"(8) Thực nhận nhỏ hơn điều chuyển?"}
    S6["(10) Sinh phiếu Nhập kho xử lý chênh lệch, cộng phần thiếu vào kho đã chọn"]
  end
  subgraph MINH["Thủ kho TP.HCM (Minh) hoặc quản lý"]
    V["(5b) Xe chở hàng tới Kho TP.HCM (ngoài phần mềm)"]
    A4["(6) Sửa phiếu, điền SL thực nhận"]
    A5["(9) Bấm Xử lý chênh lệch, chọn kho và nguyên nhân"]
  end
  A1 --> A2 --> S1
  S1 -->|Có| E1
  S1 -->|Không| S2 --> S3
  S3 -.-> V
  V -.-> A4
  A4 --> S4 --> S5
  S5 -->|Có| A5 --> S6
  S5 -->|Không| Z["Đã nhập đủ"]
  classDef ngoai stroke-dasharray: 5 5
  class V ngoai
```

Chú thích: chữ nhật = bước; thoi = quyết định; nét đứt = làm ngoài phần mềm (chuyển hàng thực tế).

### Bảng bước

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Thủ kho Hà Nội | Hoạt động kho → Điều chuyển → tab **Điều chuyển** → **Thêm**. Chọn Kho xuất = KHO-HN, Kho nhập = KHO-HCM; thêm dòng Bàn gỗ, SL điều chuyển 10; SL thực nhận để 0 | Form hiện thẻ "Chờ nhập kho" | FE `kho-portal/features/dieu-chuyen/components/TransferReceiptForm.tsx`; Docs `Phieu-dieu-chuyen.md` mục 2 |
| 2 | Thủ kho Hà Nội | Bấm **Lưu** | Gửi phiếu lên máy chủ | `KhoApi/Controllers/Business/TransferReceiptsController.cs` (`POST`) |
| 3 | Hệ thống | Kiểm: kho khác nhau; kho còn sử dụng; mỗi dòng SL > 0; SL thực nhận ≤ SL điều chuyển; tồn kho xuất đủ theo kho/lô/quy cách | Thiếu một điều kiện thì trả lỗi và **không lưu gì** | `TransferReceiptRules.cs:303`; `TransferReceiptService.cs:207-212` (kiểm thiếu hàng) |
| 4 | Hệ thống | Sinh số phiếu `PDC00005`, tính tình trạng từ tổng thực nhận = 0 | Tình trạng = **Chờ nhập kho** | `TransferReceiptRules.cs:99-112,506-513` |
| 5 | Hệ thống | Ghi sổ tồn một chứng từ loại `TransferReceipt`: dòng **xuất** −10 tại Kho HN, ngày 05/11/2026 | Kho HN: 40 → 30. Dòng nhập chưa ghi vì thực nhận = 0 | `TransferReceiptPostings.cs:34-76`; `TransferReceiptService.cs:278`; `StockLedger.cs:142-227` |
| 5b | (ngoài phần mềm) | Xe chở hàng; 2 cái hỏng | Hàng ở "đường đi", không thuộc kho nào trong sổ | không có trong phần mềm |
| 6 | Thủ kho (Minh) | Mở phiếu → **Sửa**; nhập SL thực nhận = 8 → **Lưu** (hoặc nút **Điều chuyển đủ tất cả VTHH** nếu nhận đủ) | Phiếu gửi lại kèm số phiên bản | `TransferReceiptService.cs:331` (chiếm phiên bản) |
| 7 | Hệ thống | Tính lại: tổng nhận 8 < tổng chuyển 10 → **Nhập một phần**. Sổ chỉ áp **biến động ròng**: dòng nhập +8 tại Kho HCM | Kho HCM: 5 → 13. Chênh lệch dòng = 2 | `TransferReceiptService.cs:343`; `StockLogic.cs:85-109` |
| 8 | Hệ thống | Cập nhật số "dòng còn chênh lệch chưa xử lý"; hiện nút Xử lý chênh lệch | Dòng Bàn gỗ: "Chưa xử lý" | `TransferReceiptRules.cs:497-498,533,537-538` |
| 9 | Quản lý hoặc thủ kho | Ở màn xem bấm **Xử lý chênh lệch**; chọn **Nhập tại kho xuất**; nguyên nhân "2 cái hỏng, đã trả về kho Hà Nội"; tích dòng Bàn gỗ | Gửi kèm số phiên bản | Docs `Phieu-dieu-chuyen.md` mục 9 |
| 10 | Hệ thống | Sinh **một** phiếu Nhập kho xử lý chênh lệch `PNK00060`, ngày = Ngày điều chuyển 05/11/2026, SL 2; ghi sổ dương vào Kho HN; dòng phiếu điều chuyển thành "Đã xử lý" | Kho HN: 30 → 32. Tình trạng phiếu điều chuyển **vẫn Nhập một phần**. Phiếu điều chuyển bị **khóa sửa/xóa** | `TransferReceiptService.cs:451,465`; `TransferReceiptIntegration.cs` |

### Bảng "trước và sau" (Bàn gỗ)

| Thời điểm | Kho Hà Nội | Kho TP.HCM | "Đường đi" (chưa thuộc kho nào) | Tổng sổ |
|---|---|---|---|---|
| Trước khi lập phiếu | 40 | 5 | 0 | 45 |
| Sau bước 5 (lập phiếu, thực nhận 0) | 30 | 5 | 10 | 45 |
| Sau bước 7 (nhận 8) | 30 | 13 | 2 | 45 |
| Sau bước 10 (xử lý nhập tại kho xuất) | 32 | 13 | 0 | 45 |
| Nếu thay vào đó chọn "Nhập tại kho nhập" | 30 | 15 | 0 | 45 |

Tổng 45 luôn không đổi: phần "đường đi" chính là chênh lệch. Cách tự kiểm: trên báo cáo tồn kho cộng tồn Bàn gỗ hai kho phải bằng 45 sau khi xử lý hết chênh lệch.

### Các nhánh đặc biệt

| Tình huống | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| **Làm một phần / nhiều lần** | Lập phiếu chưa nhận (Chờ nhập kho) rồi Sửa nhiều lần: mỗi lần chỉ áp phần thay đổi ròng. Nhận 3 rồi nhận thêm lên 8: kho nhập +3 rồi +5. | `StockLogic.cs:85-109` |
| **Từ chối: vượt tồn** | Nếu Kho HN chỉ còn 6, lập phiếu 10 bị báo "Số lượng điều chuyển vượt quá số lượng tồn khả dụng trong kho xuất…" và liệt kê mọi chỗ vi phạm theo kho/lô/quy cách. Không lưu. | `MessageResources.Kho.cs:305-307` |
| **Từ chối: nhận quá** | Nhập thực nhận 11 > 10: "SL thực nhận của mã hàng <HH-BAN> đang vượt quá SL điều chuyển. Vui lòng kiểm tra lại." | `MessageResources.Kho.cs:300` |
| **Từ chối: cùng kho** | "Kho xuất và kho nhập không được trùng nhau. Xin vui lòng chọn lại" | `MessageResources.Kho.cs:293` |
| **Xóa / hoàn tác** | Xóa phiếu `PDC00005` (chưa có PNK): dòng sổ đánh dấu "Đã hoàn tác", Kho HN 30 → 40, Kho HCM 13 → 5. Lịch sử giữ lại. | `TransferReceiptService.cs:372`; `StockLedger.cs:218` |
| **Xóa bị chặn (hàng đã bị dùng)** | Nếu ngày 06/11 Kho HCM đã xuất 10 cái (tồn 13 → 3), xóa phiếu điều chuyển cần trừ lại 8 ở Kho HCM → 3 − 8 < 0 → bị chặn "Không thể hoàn tác vì hàng hóa HH-BAN tại kho KHO-HCM của chứng từ này đã được chứng từ <số phiếu xuất> sử dụng. Hãy xóa hoặc sửa chứng từ đó trước". Phải xóa phiếu xuất trước. | `MessageResources.Kho.cs:172`; `StockLedger.cs:116-130` |
| **Sửa/xóa khi đã có PNK xử lý chênh lệch** | Bị chặn: "Phiếu điều chuyển đã có phiếu nhập xử lý chênh lệch <PNK00060>, bạn phải xóa phiếu nhập này trước khi sửa/xóa phiếu điều chuyển." Xóa PNK00060 thì dòng về "Chưa xử lý" và xử lý lại được. | `MessageResources.Kho.cs:308-309` |
| **Hai người cùng thao tác** | Hai thủ kho cùng lập phiếu lấy 30 cái khi Kho HN còn 40: người thứ hai bị `KHO_STOCK_NEGATIVE_NOT_ALLOWED` vì trừ tồn là cập nhật có điều kiện. Hai người cùng Sửa một phiếu: người lưu sau gặp "Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại". | `StockRepositories.cs:732-737`; `MessageResources.Kho.cs:313` |
| **Kho đang bị đóng băng kiểm kê** | Nếu Bàn gỗ tại Kho HN đang nằm trong phiếu kiểm kê đóng băng: không lập/sửa/xóa được phiếu điều chuyển, báo `KHO_STOCK_FROZEN_NOT_ALLOWED`. | `StockLedger.cs:152-157` |
| **Dữ liệu cũ** | Tồn đầu kỳ có từ trước đã được bổ sung sổ bằng công cụ chạy một lần (24 phiếu mẫu, đối chiếu lệch 0); phiếu điều chuyển chỉ có từ khi tính năng ra đời nên không có dữ liệu cũ cần chuyển. Dòng Tình trạng "(Trống)" chỉ để phòng phiếu từ nơi khác sinh ra. | Docs `So-tac-dong-ton-kho.md` mục 8 |
| **Phân quyền** | Mã quyền `hoat-dong-kho-dieu-chuyen` đã khai báo nhưng **chưa được kiểm tra**: mọi tài khoản đăng nhập đều lập/sửa/xóa/xử lý chênh lệch được. | `KhoPermissionAttribute.cs:22-25`; `useKhoPermission.ts:12-13` |
| **Combo** | Dòng combo chỉ để tính ra hàng con, không ghi sổ; chênh lệch và xử lý áp cho hàng con. | `TransferReceiptPostings.cs:36,56` |

### Trạng thái của phiếu điều chuyển

Phiếu **không có nút đổi trạng thái**; tình trạng tự tính lại mỗi lần lưu từ tổng thực nhận.

| Từ | Sang | Khi nào | Chặn |
|---|---|---|---|
| (mới) | Chờ nhập kho | Lưu phiếu với tổng thực nhận = 0 | kiểm tra ở bước 3 |
| Chờ nhập kho | Nhập một phần | Sửa: 0 < tổng nhận < tổng chuyển | thực nhận từng dòng ≤ điều chuyển; phiếu có PNK xử lý bị khóa |
| Chờ nhập kho / Nhập một phần | Đã nhập đủ | Sửa: tổng nhận ≥ tổng chuyển | như trên |
| Đã nhập đủ / Nhập một phần | Chờ nhập kho | Sửa: đưa thực nhận về 0 | kho nhập không được âm sau khi trừ lại (`REVERSE`) |
| Bất kỳ | (xóa) | Xóa phiếu | `REVERSE` nếu hàng đã nhận bị dùng; PNK xử lý chênh lệch còn tồn tại |

`[ĐÃ XÁC MINH]` `TransferReceiptRules.cs:506-513`.

---

## Luồng 2. Điều chuyển nhiều kho (mỗi dòng một cặp kho)

### Kịch bản
Chị **Hương** (điều phối) lập phiếu `PDCNK00001` ngày 06/11/2026, chi nhánh "Công ty Sasuco". Dòng 1: 20 Ghế từ Kho Hà Nội sang Kho Đà Nẵng. Dòng 2: 15 Ghế từ Kho Hải Phòng sang Kho Đà Nẵng. Dòng 3: 5 Bàn từ Kho Hà Nội sang Kho Hải Phòng.

### Sơ đồ

```mermaid
flowchart LR
  subgraph H["Điều phối (Hương)"]
    A1["(1) Thêm phiếu nhiều kho, chọn Chi nhánh, thêm từng dòng với kho xuất và kho nhập riêng"]
    A2["(2) Bấm Lưu"]
    A3["(5) Sửa phiếu khi hàng tới, điền SL thực nhận từng dòng"]
  end
  subgraph HT["Hệ thống"]
    S1{"(3) Dòng nào kho trùng, kho sai chi nhánh, hoặc thiếu tồn cộng dồn?"}
    E1["Báo lỗi, không lưu"]
    S2["(4) Sinh số PDCNK, ghi sổ trừ ở kho xuất của từng dòng"]
    S3["(6) Ghi sổ cộng ở kho nhập của từng dòng, tính lại tình trạng"]
    S4["(7) Xử lý chênh lệch tạo một phiếu nhập, mỗi dòng mang kho của dòng điều chuyển"]
  end
  A1 --> A2 --> S1
  S1 -->|Có| E1
  S1 -->|Không| S2
  S2 --> A3 --> S3 --> S4
```

### Bảng bước

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Điều phối | Tab **Điều chuyển nhiều kho** → **Thêm**; chọn Chi nhánh (không bắt buộc); mỗi dòng chọn Kho xuất, Kho nhập | Nếu có Chi nhánh thì kho của dòng chỉ lấy trong chi nhánh đó | Docs `Phieu-dieu-chuyen-nhieu-kho.md` mục 2, 3 |
| 2 | Điều phối | **Lưu** | Gọi `POST api/kho/v1/transfer-receipts/multi` | `MultiTransferReceiptsController.cs:19` |
| 3 | Hệ thống | Kiểm: mỗi dòng kho xuất ≠ kho nhập ("Kho xuất và kho nhập không được trùng nhau. Xin vui lòng chọn lại."); tồn thiếu **cộng dồn** các dòng cùng (kho xuất, hàng, lô, hạn, quy cách) | Lỗi thì không lưu | Docs mục 3, 6 |
| 4 | Hệ thống | Sinh `PDCNK00001` (bộ đếm riêng); ghi sổ: Ghế −20 Kho HN; Ghế −15 Kho HP; Bàn −5 Kho HN; dòng nhập chưa ghi (thực nhận 0) | Tình trạng Chờ nhập kho | `TransferReceiptRules.cs:26,115`; `TransferReceiptPostings.cs` (kho theo dòng) |
| 5 | Điều phối | Hàng tới, Sửa phiếu: dòng 1 nhận 20, dòng 2 nhận 12, dòng 3 nhận 5 | | |
| 6 | Hệ thống | Cộng Ghế +20 và +12 tại Kho ĐN, Bàn +5 tại Kho HP; tổng chuyển 40 > tổng nhận 37 | **Nhập một phần**; dòng 2 chênh lệch 3 | `TransferReceiptRules.cs:506-513` |
| 7 | Hệ thống | Xử lý chênh lệch dòng 2 "nhập tại kho xuất": một phiếu nhập `PNK…`, dòng mang kho của dòng điều chuyển (Kho HP), SL 3 | Kho HP +3; tham chiếu `PDCNK00001` | Docs `Phieu-dieu-chuyen-nhieu-kho.md` mục 3.4 |

### Trước và sau (Ghế)

| Thời điểm | Kho HN | Kho HP | Kho ĐN |
|---|---|---|---|
| Ban đầu (ví dụ) | 50 | 30 | 0 |
| Sau lập phiếu | 30 | 15 | 0 |
| Sau nhận (20 và 12) | 30 | 15 | 32 |
| Sau xử lý chênh lệch tại kho xuất | 30 | 18 | 32 |

Tổng trước 80, tổng sau 80. Bàn: Kho HN trừ 5, Kho HP cộng 5.

### Nhánh đặc biệt
- **Hai tab không thấy phiếu của nhau**: mở nhầm API trả "Không tìm thấy phiếu điều chuyển" (404). Số phiếu không được trùng giữa mọi loại.
- **Đổi Chi nhánh khi dòng đã có kho khác chi nhánh**: giao diện hỏi rồi xóa kho (và lô, quy cách) của các dòng đó.
- Xóa, sửa, hoàn tác, chặn khi có PNK xử lý chênh lệch, hai người cùng thao tác, phân quyền: **y hệt Luồng 1**.
- Màn xem của tab này **không có nút In**.

---

## Luồng 3. Kiểm kê: từ yêu cầu đến điều chỉnh tồn

### Kịch bản
Anh **Hải** (quản lý kho) muốn kiểm kê **Kho Hà Nội** tính đến hết ngày **02/11/2026**, theo từng lô. Sổ có Bàn gỗ lô L1 = 25 (20 nhập ngày 01/11, 5 nhập ngày 02/11) và Ghế lô L7 = 10. Chị **Lan** dẫn tổ đếm hàng thực tế: Bàn L1 đếm được **22**, Ghế L7 đếm được **12**. Ngoài sổ có thêm một món lạ: **Kệ sắt** lô K1 = 3 (không có trong danh sách).

### Sơ đồ

```mermaid
flowchart LR
  subgraph QL["Quản lý kho (Hải)"]
    Q1["(1) Tạo Yêu cầu kiểm kê YCKK, chọn kho và Kiểm kê đến ngày"]
    Q2["(2) Menu ba chấm, bấm Kiểm kê"]
    Q3["(11) Lập phiếu Xuất khác và phiếu Nhập khác"]
  end
  subgraph TK["Thủ kho và tổ kiểm kê"]
    T1["(4) Bắt đầu kiểm kê, Đóng băng hàng hóa"]
    X["(5) Đếm hàng thực tế (ngoài phần mềm)"]
    T2["(6) Nhập kết quả, thêm hàng ngoài danh sách"]
    T3["(8) Hoàn thành kiểm kê"]
  end
  subgraph HT["Hệ thống"]
    H1["(3) Chụp danh sách hàng và số sổ sách đến ngày, sinh PKK, yêu cầu thành Đang thực hiện"]
    H2["(7) Tính chênh lệch và cột Xử lý"]
    H3["(9) Dòng chưa nhập lấy 0, mở đóng băng, yêu cầu thành Hoàn thành"]
    D{"(10) Còn dòng chênh lệch?"}
    H4["(12) Ghi sổ tồn qua phiếu, tích Đã xử lý"]
  end
  Q1 --> Q2 --> H1 --> T1
  T1 -.-> X
  X -.-> T2
  T2 --> H2 --> T3 --> H3 --> D
  D -->|Có| Q3 --> H4
  D -->|Không| Z["Kết thúc, tồn không đổi"]
  classDef ngoai stroke-dasharray: 5 5
  class X ngoai
```

### Bảng bước

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Quản lý kho | Kiểm kê → tab **Yêu cầu kiểm kê** → **Thêm**: Kho kiểm kê = Kho Hà Nội, Kiểm kê đến ngày = 02/11/2026, Kiểm kê theo = Tất cả VTHH, tích Chi tiết theo = Số lô, HSD → **Lưu** | Yêu cầu `YCKK00001`, trạng thái Chưa thực hiện | `StocktakeRequestRules.cs:156-165`; Docs `Yeu-cau-kiem-ke.md` mục 3 |
| 2 | Quản lý kho | Ở dòng yêu cầu: menu "…" → **Kiểm kê** | Gọi `POST stocktake-requests/{id}/stocktake` | `StocktakeRequestService.cs:221-240` |
| 3 | Hệ thống | Lọc hàng (còn sử dụng, không combo, tồn đến 02/11 lớn hơn 0), tính số sổ sách đến hết 02/11, lưu danh sách; sinh `PKK00070` loại 1; yêu cầu → **Đang thực hiện**, có tham chiếu | Bàn L1 sổ 25; Ghế L7 sổ 10. Phiếu: Chưa thực hiện, Không khóa. Không có hàng đủ điều kiện thì báo lỗi và yêu cầu giữ nguyên | `StocktakeBook.cs:126,155`; `StocktakeRequestRules.cs:193-194` |
| 4 | Thủ kho | Tab Kiểm kê → mở `PKK00070` → **Bắt đầu kiểm kê** (xác nhận); bật **Đóng băng hàng hóa** (xác nhận hộp "Cảnh báo!") | Tình trạng **Đang kiểm kê**, khóa. Nhập/xuất/chuyển Bàn L1 và Ghế L7 tại Kho HN bị chặn. Bắt đầu **không** tự đóng băng | `StocktakeRules.cs:271-278,312-320`; `StockLedger.cs:152-157` |
| 5 | (ngoài phần mềm) | Tổ đếm hàng thực tế | Số đếm trên giấy | |
| 6 | Thủ kho | **Nhập kết quả**: Bàn L1 Theo kiểm kê 22; Ghế L7 12; ở tab **Vật tư, hàng hóa ngoài danh sách** thêm Kệ sắt lô K1, Theo kiểm kê 3 → **Lưu** | Dòng đã nhập thành "Đã kiểm kê" | `StocktakeService.cs:240`; Docs `Kiem-ke.md` mục 3.5, 9 |
| 7 | Hệ thống | Chênh lệch = kiểm kê − sổ sách: Bàn −3 (Xuất kho); Ghế +2 (Nhập kho); Kệ sắt: sổ sách tính theo ngày 02/11 của lô K1 (giả sử 0) nên +3 (Nhập kho) | Cờ cần nhập và cần xuất đều bật | `StocktakeRules.cs:123-127,198-199` |
| 8 | Thủ kho | **Hoàn thành kiểm kê** | Hộp xác nhận "…không thể sửa lại kết quả…" | `StocktakeRules.cs:281-296` |
| 9 | Hệ thống | Dòng chưa nhập lấy 0 và thành "Đã kiểm kê"; tự **mở đóng băng**; yêu cầu → **Hoàn thành** | Phiếu: Hoàn thành kiểm kê, Không khóa | `StocktakeRules.cs:281-296`; `StocktakeRequestRules.cs:218` |
| 10 | Hệ thống | Có dòng lệch → nút Lập phiếu xuất (có dòng âm) và Lập phiếu nhập (có dòng dương) hiện | Chưa đổi tồn | `StocktakeRules.cs:259-262` |
| 11 | Quản lý kho | **Lập phiếu xuất**: form Xuất khác diễn giải "Kiểm kê phát hiện thiếu", Bàn SL 3, chọn kho và lô L1, Lưu. **Lập phiếu nhập**: Nhập khác diễn giải "Kiểm kê phát hiện thừa", Ghế 2 và Kệ sắt 3, chọn kho, Lưu | Hai phiếu riêng, mỗi phiếu tham chiếu `PKK00070` | `StocktakeBook.cs:192-219`; `StocktakeService.cs:415` |
| 12 | Hệ thống | Mỗi phiếu ghi sổ như phiếu bình thường; phiếu kiểm kê cập nhật danh sách phiếu xử lý và tính "Đã xử lý": có phiếu nhập và phiếu xuất → tích | Tồn khớp thực tế | `StocktakeRules.cs:208-213`; `StocktakeIntegration.cs` |

### Bảng "trước và sau" (Kho Hà Nội)

| Hàng / lô | Sổ trước | Đếm thực tế | Chênh lệch | Phiếu xử lý | Sổ sau |
|---|---|---|---|---|---|
| Bàn gỗ L1 | 25 | 22 | −3 | Xuất khác 3 | 22 |
| Ghế L7 | 10 | 12 | +2 | Nhập khác 2 | 12 |
| Kệ sắt K1 (ngoài danh sách) | 0 | 3 | +3 | Nhập khác 3 | 3 |

Lưu ý quan trọng: **trong suốt Hoàn thành kiểm kê, tồn chưa đổi**; tồn chỉ đổi khi hai phiếu Nhập khác/Xuất khác được **lưu**. Nếu không lập phiếu, sổ vẫn giữ số cũ (xử lý chênh lệch là tùy chọn). Cách tự đối chiếu: sau khi lập đủ phiếu, báo cáo tồn Kho HN phải cho Bàn L1 = 22, Ghế L7 = 12, Kệ sắt K1 = 3.

### Các nhánh đặc biệt

| Tình huống | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| **Làm một phần** | Có thể Lưu kết quả nhiều lần khi Đang kiểm kê. Chưa nhập hết mà Hoàn thành: dòng còn lại lấy 0 (nên chênh lệch âm bằng toàn bộ sổ sách) sau hộp cảnh báo. | `StocktakeRules.cs:281-296` |
| **Bị chặn: đóng băng** | Trong lúc phiếu đóng băng, thủ kho khác nhập Bàn L1 vào Kho HN: "Vật tư hàng hóa HH-BAN tại kho KHO-HN đang bị đóng băng do phiếu kiểm kê PKK00070. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng." (Giao hàng không bị chặn. Tồn đầu kỳ được miễn.) Ngoại lệ: phiếu xử lý chênh lệch **của chính** PKK00070 không bị khóa của PKK00070 chặn; khóa của phiếu kiểm kê khác vẫn chặn. | `MessageResources.Kho.cs:471`; `StockLedger.cs:107`; `StockLogic.cs:7-10` |
| **Khóa theo đếm tham chiếu** | Cặp hàng + kho nằm trong hai phiếu cùng đóng băng: chỉ mở khi cả hai đã bỏ đóng băng/hoàn thành/xóa. Đóng băng chỉ khóa **cặp hàng + kho** trong phiếu, không khóa cả kho. | Docs `Kiem-ke.md` mục 6 (dòng "Cho phép tạo trùng"); `StocktakeIntegration.cs:91-123` |
| **Lùi trạng thái** | Phiếu Hoàn thành, **chưa** có phiếu xử lý: **Cập nhật tình trạng** → về Chưa thực hiện hoặc Đang kiểm kê (giữ kết quả, không tự đóng băng lại). **Đã** có phiếu xử lý: bị chặn "Phiếu kiểm kê đã phát sinh xử lý chênh lệch PXK00037. Bạn phải xóa các phiếu nhập/xuất trước khi cập nhật tình trạng." | `StocktakeRules.cs:302-310`; `MessageResources.Kho.cs:437` |
| **Hủy / xóa phiếu** | Xóa phiếu mọi tình trạng, chỉ chặn khi đã có phiếu xử lý ("…Bạn phải xóa các phiếu nhập/xuất trước khi xóa phiếu kiểm kê."). Xóa phiếu → tự mở đóng băng; yêu cầu về Chưa thực hiện. Xóa hàng loạt: phiếu nào có phiếu xử lý được báo và bỏ qua, các phiếu còn lại vẫn xóa. | `StocktakeRules.cs:332-333`; `MessageResources.Kho.cs:439` |
| **Hoàn tác phiếu xử lý** | Xóa phiếu Xuất khác 3 cái của Bàn → sổ trả lại 3 cái Bàn L1 (Kho HN lại 25), "Đã xử lý" bỏ tích, nút Lập phiếu xuất hiện lại. Nếu hoàn tác một phiếu **Nhập** khiến tồn âm (hàng nhập đã bị xuất đi) thì bị chặn như Luồng 7. | Docs `Kiem-ke.md` mục 6 đợt 7; `StockLedger.cs` |
| **Số sổ sách "đến ngày"** | Phiếu đến 01/11 chỉ tính nhập 20 ngày 01/11 (sổ 20), không tính 5 nhập ngày 02/11. **Lấy lại số tồn** chỉ tính lại đến đúng "Kiểm kê đến ngày", không tính đến hôm nay. | `StocktakeBook.cs`; `StockRepositories.cs:105` |
| **Hai người cùng thao tác** | Hai người cùng Lưu kết quả: người sau gặp "Phiếu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại phiếu". Hai người cùng bấm Kiểm kê trên một yêu cầu: người sau gặp "Yêu cầu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại" và phiếu thừa vừa sinh bị xóa. | `MessageResources.Kho.cs:440,467`; `StocktakeRequestService.cs:240` |
| **Dữ liệu cũ** | Phiếu kiểm kê chụp danh sách hàng lúc tạo; hàng tồn 0 lúc tạo về sau có tồn vẫn **không** vào phiếu. Yêu cầu/phiếu chưa được thử trên dữ liệu thật (xem `dckklr-lech.md`). | Docs `Kiem-ke.md` mục 7.6 |
| **Phân quyền** | Mã quyền `kiem-ke` dùng chung cho yêu cầu và phiếu; chưa kiểm tra thật. Phiếu nhập/xuất tạo từ kiểm kê dùng mã quyền riêng `hoat-dong-kho-nhap-kho`, `hoat-dong-kho-xuat-kho` (cũng chưa kiểm tra). | `StocktakesController.cs:17`; `InboundReceiptsController.cs:15`; `OutboundReceiptsController.cs:15` |

---

## Luồng 4. Trạng thái của Yêu cầu kiểm kê và Phiếu kiểm kê

### Bảng trạng thái phiếu kiểm kê

| Từ | Sang | Hành động | Điều kiện chặn (thông báo) |
|---|---|---|---|
| (mới) | Chưa thực hiện | Lưu ở hộp Thêm / sinh từ yêu cầu | Thiếu kho/ngày/nhóm/hàng, kho sai chi nhánh |
| Chưa thực hiện | Đang kiểm kê | **Bắt đầu kiểm kê** | Chỉ từ Chưa thực hiện: "Chỉ bắt đầu kiểm kê được phiếu ở tình trạng Chưa thực hiện" |
| Đang kiểm kê | Hoàn thành kiểm kê | **Hoàn thành kiểm kê** (không có đường tắt từ Chưa thực hiện) | "Chỉ hoàn thành kiểm kê được phiếu ở tình trạng Đang kiểm kê" |
| Hoàn thành kiểm kê | Chưa thực hiện hoặc Đang kiểm kê | **Cập nhật tình trạng** | Chỉ khi chưa có phiếu xử lý; "Chỉ cập nhật tình trạng được phiếu ở tình trạng Hoàn thành kiểm kê" |
| Bất kỳ | (xóa) | **Xóa** | Chặn nếu đã có phiếu xử lý |
| Không khóa ⇄ Khóa | | Đóng băng / Hủy đóng băng (Chưa thực hiện, Đang kiểm kê) | Hoàn thành thì không đóng băng/hủy được: "Phiếu đã hoàn thành kiểm kê nên không đóng băng hoặc hủy đóng băng được" |

### Bảng trạng thái yêu cầu kiểm kê

| Sự kiện | Yêu cầu chuyển thành | Nguồn |
|---|---|---|
| Lưu yêu cầu mới | Chưa thực hiện | `StocktakeRequestRules.cs:156` |
| Bấm **Kiểm kê** (sinh phiếu) | Đang thực hiện, có tham chiếu phiếu | `StocktakeRequestRules.cs:193-194` |
| Bấm **Hoàn thành** (chỉ khi chưa có phiếu hoặc phiếu còn Chưa thực hiện) | Hoàn thành | `StocktakeRequestRules.cs:184-186` |
| Phiếu **Hoàn thành kiểm kê** | Hoàn thành | `StocktakeRequestRules.cs:218` |
| Phiếu **Bắt đầu** hoặc **Cập nhật tình trạng** (lùi) | Đang thực hiện (kể cả yêu cầu đã Hoàn thành tay) | `StocktakeRequestRules.cs:218` |
| Phiếu **bị xóa** | Chưa thực hiện, bỏ tham chiếu | `StocktakeRequestRules.cs:205-211` |
| Xóa yêu cầu | Chỉ khi Chưa thực hiện | `StocktakeRequestRules.cs:176` |

Đồng bộ ngược chạy tự động sau mỗi thay đổi của phiếu (cập nhật có điều kiện theo phiên bản, thử lại tối đa 6 lần; lỗi chỉ ghi log, không làm hỏng phiếu đã lưu) `[ĐÃ XÁC MINH]` Docs `Yeu-cau-kiem-ke.md` mục 7 và `StocktakeRequestLink.cs`.

---

## Luồng 5. Lệnh lắp ráp (lắp thành phẩm từ linh kiện)

### Kịch bản
Anh **Tuấn** (quản lý lắp ráp) cần lắp **3 bộ Bàn làm việc** (thành phẩm HH00012) tại xưởng. Định mức: mỗi bộ cần **0,20** HH00008 (tấm mặt) và **0,10** HH00002 (bộ ốc). Ví dụ số liệu giữ theo ảnh MISA ghi trong Docs: yêu cầu 3 → linh kiện 0,60 và 0,30. Kho xuất linh kiện: Kho Vật tư; kho nhập thành phẩm: Kho Thành phẩm. Tồn trước: HH00008 = 5,00; HH00002 = 4,00; HH00012 = 1.

### Sơ đồ

```mermaid
flowchart LR
  subgraph QL["Quản lý lắp ráp (Tuấn)"]
    A1["(1) Thêm lệnh: chọn kho, thành phẩm HH00012, SL 3"]
    A3["(3) Bấm Lưu lệnh"]
    A5["(5) Bấm Lập phiếu xuất"]
    A10["(10) Bấm Lập phiếu nhập"]
  end
  subgraph TK["Thủ kho"]
    K7["(7) Chọn kho và lô, Lưu phiếu xuất khác"]
    X["(9) Lắp ráp thực tế (ngoài phần mềm)"]
    K11["(11) Chọn kho, Lưu phiếu nhập khác"]
  end
  subgraph HT["Hệ thống"]
    H2["(2) Giao diện tự điền linh kiện = SL x định mức"]
    H4["(4) Sinh số LLR, lưu lệnh, chưa đổi tồn"]
    H6["(6) Dựng nháp phiếu xuất với dòng còn thiếu, tham chiếu lệnh"]
    H8["(8) Ghi sổ trừ linh kiện, tính lại Số lượng đã xuất"]
    D{"(10b) Đã có phiếu xuất?"}
    E["Báo: phải lập phiếu xuất trước"]
    H12["(12) Ghi sổ cộng thành phẩm, tính lại Số lượng đã nhập"]
  end
  A1 --> H2 --> A3 --> H4 --> A5 --> H6 --> K7 --> H8
  H8 -.-> X
  X -.-> A10 --> D
  D -->|Không| E
  D -->|Có| K11 --> H12
  classDef ngoai stroke-dasharray: 5 5
  class X ngoai
```

### Bảng bước

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Quản lý lắp ráp | Lắp ráp - Tháo dỡ → tab **Lệnh lắp ráp** → **Thêm**; Kho xuất, Kho nhập, dòng Thành phẩm HH00012 SL 3 | Số lệnh gợi ý `LLR00003`... | FE `kho-portal/features/lap-rap-thao-do/components/AssemblyOrderForm.tsx` |
| 2 | Hệ thống (giao diện) | Chọn thành phẩm → bảng Linh kiện tự thêm theo Định mức nguyên vật liệu | HH00008 = 0,60; HH00002 = 0,30. Có thể sửa tay | FE `assemblyOrderForm.ts:98-132` |
| 3 | Quản lý lắp ráp | **Lưu** | Gửi lệnh | `AssemblyOrdersController.cs` |
| 4 | Hệ thống | Kiểm: thành phẩm có tính chất Thành phẩm; linh kiện không phải Combo; SL > 0, tối đa 4 chữ số lẻ; ít nhất một thành phẩm; sinh số; lưu | **Chưa đổi tồn**; Số lượng đã nhập/đã xuất = 0 | `AssemblyOrderRules.cs`; Docs `Lap-rap-thao-do.md` mục 11.4 |
| 5 | Quản lý lắp ráp | Ở dòng lệnh hoặc màn xem: **Lập phiếu xuất** | Gọi `GET assembly-orders/{id}/issue-draft` | `AssemblyOrderRules.cs:419-420` |
| 6 | Hệ thống | Kiểm lệnh có linh kiện và còn linh kiện thiếu; dựng nháp phiếu **Xuất khác**: kho xuất = Kho Vật tư, diễn giải = diễn giải của lệnh (hoặc mặc định "Xuất kho để lắp ráp"), tham chiếu = số lệnh, dòng = linh kiện còn thiếu, kèm mã dòng nguồn | Mở form phiếu xuất | `AssemblyOrderRules.cs:419-420`; Docs mục 14.3, 17.3 |
| 7 | Thủ kho | Chỉnh kho/lô/quy cách nếu cần; **Lưu** phiếu xuất | Phiếu `PXK…` | `OutboundReceiptService.cs` |
| 8 | Hệ thống | Kiểm tồn không âm (không bỏ qua được); cảnh báo xuất thừa nếu có; ghi sổ trừ; lệnh tính lại số đã xuất | HH00008: 5,00 → 4,40; HH00002: 4,00 → 3,70. Số đã xuất 0,60 và 0,30 | `AssemblyOrderRules.cs:371-380`; `StockLedger.cs:142-227` |
| 9 | (ngoài phần mềm) | Lắp ráp thật | | |
| 10 | Quản lý lắp ráp | **Lập phiếu nhập** | Hệ thống kiểm "đã có phiếu xuất chưa" | `AssemblyOrderRules.cs:424-428` |
| 10b | Hệ thống | Chưa có phiếu xuất → chặn: "Bạn phải lập chứng từ phiếu xuất kho hàng hóa để lắp ráp trước. Xin vui lòng chọn lại." Có phiếu xuất (kể cả xuất chưa đủ) → dựng nháp **Nhập khác**, kho nhập = Kho Thành phẩm, SL = thành phẩm còn thiếu | | `AssemblyOrderRules.cs:426` |
| 11 | Thủ kho | Chọn kho (kho phải thuộc chi nhánh), **Lưu** phiếu nhập | | `InboundReceiptService.cs` |
| 12 | Hệ thống | Ghi sổ cộng thành phẩm; lệnh tính lại số đã nhập | HH00012: 1 → 4. Đã nhập 3, đủ yêu cầu | `AssemblyOrderRules.cs:371-380` |

### Trước và sau

| Hàng | Trước | Sau lập phiếu xuất | Sau lập phiếu nhập |
|---|---|---|---|
| HH00008 (tấm mặt) | 5,00 | 4,40 | 4,40 |
| HH00002 (bộ ốc) | 4,00 | 3,70 | 3,70 |
| HH00012 (thành phẩm) | 1 | 1 | 4 |

Cách tự đối chiếu: ở lệnh, cột "Số lượng đã xuất" của HH00008 = 0,60 và tồn Kho Vật tư giảm đúng 0,60; "Số lượng đã nhập" của HH00012 = 3 và tồn Kho Thành phẩm tăng đúng 3.

### Các nhánh đặc biệt

| Tình huống | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| **Làm một phần** | Xuất thiếu (ví dụ chỉ 0,40 HH00008) hoặc nhập thiếu đều được; lập **phiếu mới** cho phần còn thiếu, hàng đã đủ/thừa tự bỏ khỏi phiếu mới. Có thể lập nhiều phiếu cho đến khi đủ. | Docs `Lap-rap-thao-do.md` mục 4, 5 |
| **Thừa** | Xuất 0,70 > 0,60: hộp "Số lượng xuất vượt quá yêu cầu của lệnh lắp ráp" (liệt kê mã hàng, thừa bao nhiêu); **Hủy** hoặc **Tiếp tục** (vẫn lưu). Nhập thừa tương tự "Số lượng nhập vượt quá yêu cầu của lệnh lắp ráp". Thiếu tồn thì báo lỗi tồn trước, không bỏ qua được. | `MessageResources.Kho.cs:347-348`; Docs mục 11.5 |
| **Đã đủ** | Mọi linh kiện đã xuất đủ/thừa mà bấm Lập phiếu xuất: "Các hàng hóa đã xuất đủ, không còn hàng cần lập phiếu xuất". Tương tự cho nhập: "Các hàng hóa đã nhập đủ, không còn hàng cần lập phiếu nhập". | `MessageResources.Kho.cs:343-344` |
| **Hủy / xóa / hoàn tác** | Xóa phiếu xuất hoặc nhập → sổ hoàn tác (như Luồng 7) và lệnh **tự tính lại** (vì tính lúc đọc). Xóa **lệnh** khi còn phiếu bị chặn: "Lệnh lắp ráp đã phát sinh phiếu nhập <PNK…>, phiếu xuất <PXK…>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này." Xóa phiếu **nhập** thành phẩm có thể bị chặn nếu thành phẩm đó đã được xuất bán (tồn âm) theo Luồng 7. | `MessageResources.Kho.cs:336` |
| **Sửa lệnh khi đã có phiếu** | Hộp "Cảnh báo!" rồi bảng Thành phẩm chỉ đọc; Linh kiện sửa được nhưng không hạ SL dưới số đã xuất và không xóa/đổi hàng dòng đã xuất. Đổi kho chỉ ảnh hưởng phiếu lập sau. | `AssemblyOrderRules.cs:205-236` |
| **Tách dòng** | Cùng một mã hàng ở hai dòng của lệnh: số đã xuất tính **theo từng dòng** nhờ mã dòng nguồn trên dòng phiếu (xem F11 trong `dckklr-cong-thuc.md`). | `AssemblyOrderRules.cs:335-360` |
| **Dữ liệu cũ** | Lệnh lưu trước khi có loại lệnh không có trường `Kind` được hiểu là lắp ráp. Phiếu cũ không có mã dòng nguồn được cộng theo mã hàng. | Docs `Lap-rap-thao-do.md` mục 14.1, 17.2 |
| **Hai người cùng thao tác** | Hai người cùng lập phiếu xuất khi tồn chỉ đủ một: người sau bị `KHO_STOCK_NEGATIVE_NOT_ALLOWED`. Hai người cùng sửa lệnh: "Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại". | `MessageResources.Kho.cs:337` |
| **Đóng băng kiểm kê** | Linh kiện/thành phẩm đang đóng băng ở kho liên quan: phiếu xuất/nhập khác bị chặn `KHO_STOCK_FROZEN_NOT_ALLOWED`; chính lệnh lắp ráp không có kiểm tra riêng (nó không đổi tồn). | `StockLedger.cs:152-157` |
| **Phân quyền** | Mã `hoat-dong-kho-lap-rap-thao-do` (chưa kiểm tra thật). | `AssemblyOrdersController.cs:17` |

Trạng thái đối tượng: **lệnh không có trạng thái** (không có cột Tình trạng). "Đủ / thiếu / thừa" là cờ tính theo từng dòng (F11), không phải trạng thái lưu.

---

## Luồng 6. Lệnh tháo dỡ (ngược với lắp ráp)

### Kịch bản
Chị **Mai** nhận 2 máy HH00012 hỏng cần **tháo ra linh kiện**. Lệnh tháo dỡ `LTD00001`: Kho xuất = Kho Thành phẩm (nơi lấy máy), Kho nhập = Kho Vật tư (nơi nhận linh kiện). Hàng hóa HH00012 SL 2. Theo định mức, thành phẩm tháo dỡ sinh tự động: HH00008 = 0,40 và HH00002 = 0,20 (số trong ảnh MISA ghi ở Docs).

### Sơ đồ

```mermaid
flowchart LR
  subgraph QL["Quản lý (Mai)"]
    A1["(1) Thêm lệnh tháo dỡ: Kho nhập, Kho xuất, Hàng hóa HH00012 SL 2"]
    A3["(3) Lưu; Lập phiếu xuất hàng hóa"]
    A6["(6) Lập phiếu nhập thành phẩm tháo dỡ"]
  end
  subgraph HT["Hệ thống"]
    H2["(2) Tự điền Thành phẩm tháo dỡ theo định mức"]
    H4["(4) Ghi sổ trừ hàng hóa ở kho xuất, tính lại Số lượng đã xuất"]
    D{"(6b) Đã có phiếu xuất?"}
    E["Báo: phải lập phiếu xuất để tháo dỡ trước"]
    H7["(7) Ghi sổ cộng thành phẩm tháo dỡ ở kho nhập, tính lại Số lượng đã nhập"]
  end
  subgraph TK["Thủ kho"]
    X["(5) Tháo dỡ thực tế (ngoài phần mềm)"]
  end
  A1 --> H2 --> A3 --> H4
  H4 -.-> X
  X -.-> A6 --> D
  D -->|Không| E
  D -->|Có| H7
  classDef ngoai stroke-dasharray: 5 5
  class X ngoai
```

### Bảng bước

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Quản lý | Tab **Lệnh tháo dỡ** → Thêm; chọn **Hàng hóa** (tính chất Hàng hóa hoặc Thành phẩm, không Combo) | | Docs `Lap-rap-thao-do.md` mục 13.2 |
| 2 | Hệ thống (giao diện) | Hàng hóa là thành phẩm có định mức → bảng phải tự hiện Thành phẩm tháo dỡ; không có định mức → một dòng gợi ý trống để tự thêm | HH00008 0,40; HH00002 0,20 | FE `assemblyOrderForm.ts:121-132` (tham số `placeholder`) |
| 3 | Quản lý | **Lưu**: mỗi hàng hóa phải có ít nhất một thành phẩm tháo dỡ (SL > 0), nếu không: "Hàng hóa <HH…> chưa có thành phẩm tháo dỡ. Vui lòng nhập." Rồi **Lập phiếu xuất**: nháp Xuất khác xuất **Hàng hóa**, diễn giải mặc định "Xuất kho để tháo dỡ" | | `MessageResources.Kho.cs:349` |
| 4 | Hệ thống | Ghi sổ: HH00012 −2 tại Kho Thành phẩm; Số lượng đã xuất 2 | | `AssemblyOrderRules.cs:371-380` |
| 5 | (ngoài phần mềm) | Tháo thực tế | | |
| 6 | Quản lý | **Lập phiếu nhập**; chưa có phiếu xuất thì chặn "Bạn phải lập chứng từ phiếu xuất kho hàng hóa để tháo dỡ trước. Xin vui lòng chọn lại." Có thì nháp Nhập khác, diễn giải "Nhập kho thành phẩm tháo dỡ", dòng là thành phẩm tháo dỡ | | `MessageResources.Kho.cs:369` |
| 7 | Hệ thống | Ghi sổ cộng HH00008 +0,40 và HH00002 +0,20 tại Kho Vật tư; lệnh tính lại số đã nhập | | |

### Trước và sau

| Hàng | Kho | Trước | Sau xuất | Sau nhập |
|---|---|---|---|---|
| HH00012 | Kho Thành phẩm | 6 | 4 | 4 |
| HH00008 | Kho Vật tư | 4,40 | 4,40 | 4,80 |
| HH00002 | Kho Vật tư | 3,70 | 3,70 | 3,90 |

### Nhánh đặc biệt
- Sửa lệnh khi đã có phiếu: bảng **Hàng hóa khóa hoàn toàn**; bảng Thành phẩm tháo dỡ sửa được nhưng không hạ SL dưới số đã nhập, không xóa/đổi hàng dòng đã nhận. Hộp cảnh báo có nút **Hủy / Sửa**.
- Xóa lệnh có phiếu bị chặn: "Lệnh tháo dỡ đã phát sinh phiếu nhập <…>, phiếu xuất <…>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này."
- Cảnh báo thừa: "Số lượng xuất vượt quá yêu cầu của lệnh tháo dỡ" / "Số lượng nhập vượt quá yêu cầu của lệnh tháo dỡ".
- Số lệnh duy nhất trong cả hai loại; lệnh loại kia trả "Không tìm thấy lệnh tháo dỡ".
- Hủy, hai người cùng thao tác, dữ liệu cũ, phân quyền: như Luồng 5.

---

## Luồng 7. Cơ chế sổ tác động tồn kho (giải thích cho người không rành kỹ thuật)

### Hình dung đơn giản
Hãy nghĩ tới **sổ cái của kho**. Mỗi lần có chứng từ làm thay đổi hàng (nhập, xuất, điều chuyển...), thủ kho **ghi thêm một dòng** vào sổ: "ngày nào, chứng từ nào, hàng gì, kho nào, lô/hạn/quy cách gì, tăng hay giảm bao nhiêu". Dòng đã ghi **không bị sửa hay xóa**. Đồng thời có một **bảng số dư** cho biết "hiện còn bao nhiêu" của từng tổ hợp hàng × kho × lô × hạn × quy cách, để tra nhanh và để chống xuất quá.

Khi bạn **xóa** chứng từ, phần mềm không xóa dòng cũ mà **đánh dấu "Đã hoàn tác"** rồi trả số dư về như trước. Khi bạn **sửa** chứng từ, phần mềm hoàn tác bản cũ và ghi bản mới trong cùng một lần, chỉ áp **phần chênh** (biến động ròng).

### Kịch bản
Hàng Bàn gỗ, Kho Hà Nội, lô L1. Ngày 01/11 phiếu nhập `PNK00010` nhập 10 (số dư 10). Ngày 05/11 phiếu xuất `PXK00020` xuất 6 (số dư 4).

### Sơ đồ

```mermaid
flowchart LR
  subgraph ND["Người dùng"]
    U1["(1) Lưu, sửa hoặc xóa một chứng từ"]
  end
  subgraph HT["Hệ thống (sổ tác động)"]
    S1["(2) Lấy dòng cũ còn hiệu lực của chứng từ, so với dòng mới, tính biến động ròng"]
    S2{"(3) Hàng và kho đang bị phiếu kiểm kê đóng băng?"}
    E1["Báo KHO_STOCK_FROZEN"]
    S3{"(4) Dòng thời gian có chỗ số dư âm?"}
    E2["Báo KHO_STOCK_NEGATIVE hoặc REVERSE"]
    S4["(5) Cộng số dư bằng upsert; trừ số dư có điều kiện đủ"]
    S5{"(6) Trừ đủ cho mọi khóa?"}
    E3["Hoàn lại các khóa đã áp, báo lỗi"]
    S6["(7) Ghi dòng mới với Seq và BalanceAfter"]
    S7["(8) Đánh dấu dòng cũ là Đã hoàn tác"]
  end
  U1 --> S1 --> S2
  S2 -->|Có| E1
  S2 -->|Không| S3
  S3 -->|Có| E2
  S3 -->|Không| S4 --> S5
  S5 -->|Không| E3
  S5 -->|Có| S6 --> S7
```

### Bảng bước

| STT | Làn | Hành động | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Người dùng | Lưu/sửa/xóa Tồn đầu kỳ, phiếu nhập, phiếu xuất, phiếu điều chuyển | Gọi `IStockLedger` (ghi, sửa, xóa/hoàn tác, chỉ kiểm tra) | `StockLedger.cs:44-60,89-102` |
| 2 | Hệ thống | Tìm các dòng sổ **đang Hiệu lực** của chứng từ; dựng kế hoạch: biến động ròng theo khóa = tổng dòng mới − tổng dòng cũ | Khóa nào biến động bằng 0 vẫn được kiểm vì ngày chứng từ có thể đổi | `StockLedger.cs:148-159`; `StockLogic.cs:85-109` |
| 3 | Hệ thống | Hỏi khóa đóng băng: cặp (hàng, kho) có trong phiếu kiểm kê đang khóa? (Tồn đầu kỳ được miễn) | Có → dừng, không đổi gì | `StockLedger.cs:152-157,107` |
| 4 | Hệ thống | Xếp dòng sổ của các khóa theo (ngày chứng từ, Seq), thêm biến động mới cuối ngày chứng từ, cộng dồn: có chỗ âm? | Có → dừng, báo lỗi nêu hàng, kho, ngày | `StockLogic.cs:44-53,115-130`; `StockLedger.cs:161-162` |
| 5 | Hệ thống | Áp lên bảng số dư: **cộng** bằng upsert tăng; **trừ** bằng cập nhật có điều kiện (chỉ khi số dư ≥ số trừ) | Nguyên tử trên từng khóa | `StockRepositories.cs:708-730,732-737` |
| 6 | Hệ thống | Nếu một khóa không đủ (người khác vừa lấy) thì trả lại các khóa đã áp, báo lỗi | Không để dữ liệu nửa vời | `StockLedger.cs:171-193` |
| 7 | Hệ thống | Ghi dòng mới: `Seq` tăng dần theo domain, `PostingId` chung cho một lần ghi, `BalanceAfter` = số dư sau khi ghi | | `StockLedger.cs:197-216`; `StockRepositories.cs:806` |
| 8 | Hệ thống | Đánh dấu các dòng cũ là **Đã hoàn tác** (ghi ai, lúc nào, bởi lần ghi nào) | Lịch sử được giữ nguyên | `StockLedger.cs:218`; `StockRepositories.cs:644-653` |

### Trước và sau (cùng kịch bản)

| Hành động | Dòng sổ | Số dư L1 Kho HN |
|---|---|---|
| 01/11 nhập `PNK00010` 10 | Dòng #1 +10 (Hiệu lực) | 10 |
| 05/11 xuất `PXK00020` 6 | Dòng #2 −6 (Hiệu lực) | 4 |
| Thử xóa `PNK00010` | Dòng thời gian còn −6 ngày 05/11 → **chặn** REVERSE, nêu `PXK00020` | 4 (không đổi) |
| Xóa `PXK00020` | Dòng #2 → Đã hoàn tác | 10 |
| Xóa `PNK00010` | Dòng #1 → Đã hoàn tác | 0 |
| Sửa `PNK00010` 10 → 6 (khi `PXK00020` còn) | Hoàn tác #1, ghi #3 +6; chỉ áp −4 | 6 − 6 = 0, hợp lệ (không âm) |

Lịch sử sau cùng: #1 Đã hoàn tác, #2 Đã hoàn tác (hoặc còn), ... **không dòng nào bị xóa** (thấy được trong báo cáo Thẻ kho `[SUY RA]` vì báo cáo dùng `StockMovementRepository`).

### Quy tắc và nhánh đặc biệt

| Tình huống | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| **Không xuất âm kể cả lùi ngày** | Xuất 1 cái dated 30/10, trước ngày nhập 01/11 → chặn dù hôm nay tồn đủ. | `StockLogic.cs:44-53`; Docs `So-tac-dong-ton-kho.md` mục 4 câu 10 |
| **Chặn xóa gộp** | Chủ dự án quyết định **không** thêm nút "xóa gộp": muốn xóa phiếu nhập đã bị phiếu xuất dùng thì phải xóa phiếu xuất trước. | Docs `So-tac-dong-ton-kho.md` cuối file |
| **Hai người cùng xuất** | Còn 4, hai người cùng xuất 3: đúng một người thành công; người kia gặp "Không thể thực hiện vì làm tồn kho của hàng hóa… bị âm". Đã thử trên Mongo thật. | `StockRepositories.cs:732-737`; Docs mục 8 |
| **Mất kết nối giữa chừng** | Không có transaction nhiều tài liệu (một nút Mongo). Phần mềm áp theo thứ tự hợp lý và quay lui phần đã áp nếu một bước lỗi; lỗi hạ tầng giữa chừng "tạm không coi là rủi ro" theo quyết định chủ dự án. | `StockLedger.cs:171-226`; Docs mục 4 câu 8 |
| **Dữ liệu cũ** | 24 phiếu Tồn đầu kỳ có sẵn đã được bổ sung 43 dòng sổ bằng công cụ chạy một lần, đối chiếu phiếu/số dư/sổ lệch 0. | Docs mục 8 |
| **Công cụ tính lại số dư từ sổ** | Chưa có trong sản phẩm (đối chiếu từng làm bằng công cụ tạm). | Docs mục 8 "Chưa làm" |
| **Phân quyền** | Người dùng thường không thao tác trực tiếp vào sổ; không có API riêng cho sổ. | Danh sách controller `KhoApi/Controllers/Business/` |

---

*Chưa kiểm render Mermaid: các sơ đồ trong file này chưa được dựng thử bằng công cụ (không chạy được mermaid-cli trong phiên đọc này). Cú pháp tuân theo quy ước: `flowchart LR`, mỗi làn một `subgraph`, id nút không dấu, nhãn trong dấu nháy kép, nhãn nhánh `-->|Có|`, nét đứt `-.->` kèm `classDef ngoai stroke-dasharray: 5 5`.*


---

<!-- Nhóm: Báo cáo, Tổng quan, Bàn làm việc -->
# Luồng nghiệp vụ: xem báo cáo, đối chiếu số liệu, Tổng quan, Bàn làm việc

File này trả lời các câu hỏi: người dùng đi từng bước thế nào khi xem một báo cáo, khi đối chiếu Nhập xuất tồn với Thẻ kho, khi đọc trang Tổng quan; phần mềm tự làm gì ở mỗi bước; số liệu thay đổi ra sao; nhánh lỗi/hủy/làm một phần là gì.
Có 5 luồng: L1 xem báo cáo (lần đầu và mở lại), L2 đối chiếu nhập xuất tồn với thẻ kho, L3 trang Tổng quan 4 thẻ, L4 tìm và đánh dấu sao báo cáo, L5 Bàn làm việc (tạm hoãn).
Nguồn: tài liệu `Docs/Bao-cao/*`, `Tong-quan.md`, `Ban-lam-viec.md` và code (đường dẫn trong bảng bước, tương đối từ `kho-backend` hoặc `kho-portal`). Nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, 09/11/2026.
Chú thích sơ đồ: hình chữ nhật = bước; hình thoi = quyết định; nét đứt = chưa có trong phần mềm hoặc làm ngoài phần mềm.

---

## L1. Xem một báo cáo (lần đầu, và mở lại tự chạy)

**Kịch bản**: Chị Lan là thủ kho. Cuối quý 4 chị cần xem Tổng hợp tồn kho của 3 kho Cầu Giấy, Hà Đông, Thanh Xuân. Lần đầu chị chọn tham số. Hôm sau chị mở lại thì báo cáo tự chạy theo tham số hôm trước.

```mermaid
flowchart LR
  subgraph NV["Nhân viên (chị Lan)"]
    A1["(1) Mở Báo cáo, bấm Tổng hợp tồn kho"]
    A3["(3) Bấm Chọn tham số: Kỳ Quý 4, 3 kho"]
    A4["(4) Bấm Xem báo cáo"]
    A6["(6) Đọc bảng, mở phiếu từ số chứng từ"]
  end
  subgraph HT["Hệ thống"]
    S2{"(2) Có tham số lần trước?"}
    S2a["(2a) Tự chạy theo tham số đã lưu"]
    S5v{"(5) Tham số hợp lệ?"}
    S5c["(5a) Lưu tham số, tính bảng, cộng hàng Tổng"]
    S5b["(5b) Báo lỗi tham số"]
  end
  A1 --> S2
  S2 -->|Có| S2a
  S2a --> A6
  S2 -->|Không| A3
  A3 --> A4
  A4 --> S5v
  S5v -->|Có| S5c
  S5c --> A6
  S5v -->|Không| S5b
  S5b --> A3
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Nhân viên | Menu Báo cáo > Báo cáo; chọn "Báo cáo quản trị"; bấm dòng "Tổng hợp tồn kho" | Mở `/bao-cao/bc-chi-tiet/tong-hop-ton-kho` | `kho-portal/features/bao-cao/constants/report.constants.ts:25-47`; `routes/routeConfig.tsx:76` |
| 2 | Hệ thống | Đọc tham số đã lưu của người dùng cho báo cáo này (GET `saved-params`) | Có: chuyển bước 2a. Chưa có, JSON hỏng, khác phiên bản: khung trống "Không có dữ liệu" | `Controllers/Business/ReportsController.cs:322`; `Services/Reports/SavedReportParamsService.cs:17-30` |
| 2a | Hệ thống | Bỏ kho đã xóa khỏi tham số; còn kho thì tự chạy, hiện "Đang tải..."; không còn kho: không chạy, hiện cảnh báo "Các kho đã chọn trước đó không còn. Vui lòng chọn lại tham số" | Bảng kết quả hoặc khung trống | `pages/TongHopTonKhoPage.tsx:103` |
| 3 | Nhân viên | Bấm nút xanh "Chọn tham số"; chọn Kỳ báo cáo "Quý 4", tích 3 kho | Hộp tham số đã điền | `pages/TongHopTonKhoPage.tsx:173` |
| 4 | Nhân viên | Bấm "Xem báo cáo" | Gửi POST `inventory-summary/query` | `Controllers/Business/ReportsController.cs:139` |
| 5 | Hệ thống | Kiểm tra tham số (kỳ, ít nhất một kho, số nhóm, đơn vị tính chính, số dòng/trang) | Hợp lệ: 5a. Sai: 400 `KHO_REPORT_PARAM_INVALID` (5b) | `Services/Reports/InventorySummaryRules.cs` (hàm kiểm tra) ; `Share/Resources/MessageResources/MessageResources.Kho.cs:411` |
| 5a | Hệ thống | Lưu tham số ở nền (PUT `saved-params`, không chặn người dùng); gộp sổ tồn kho theo (kho, hàng); tính Cuối kỳ; thêm hàng Tổng toàn kết quả | Bảng 28 cột, hàng Tổng, phân trang | `Services/Reports/InventorySummaryRules.cs`; `ReportsController.cs:327` |
| 5b | Hệ thống | Hiện báo lỗi; hộp tham số mở lại để sửa | Chị Lan chọn lại | `components/InventorySummaryParamDialog.tsx:161` ("Bạn phải chọn ít nhất một kho") |
| 6 | Nhân viên | Đọc số, kéo rộng cột, bấm số chứng từ (mở tab mới), vào bánh răng ẩn bớt cột | Số liệu để đối chiếu; thiết lập cột lưu ở trình duyệt | `hooks/useReportSettings.ts:6`; `components/ReportTable.tsx` |

**Trước và sau (số liệu và dữ liệu lưu)**

| Mốc | Tham số đã lưu của chị Lan cho báo cáo này | Bảng trên màn |
|---|---|---|
| Trước bước 4 (lần đầu) | Chưa có dòng nào | Khung trống "Không có dữ liệu" |
| Sau bước 4 | 1 dòng: kỳ "Quý 4" (lưu theo mốc), 3 mã kho, số dòng/trang 20 | Bảng Quý 4 năm nay |
| Hôm sau, sang quý mới (ví dụ chọn mốc "Quý này") | Vẫn 1 dòng (mốc "Quý này") | Tự chạy; ra quý hiện tại, không phải quý cũ. Riêng mốc "Tùy chọn" giữ đúng khoảng ngày |
| Chị Lan đổi số dòng/trang sang 50 | Cập nhật cùng dòng | Số trang không nhớ, luôn mở trang 1 |

**Các nhánh**
- Nhánh làm một phần: chị chọn 2 trong 3 kho thì dòng nghiêng ghi "Kho: A; B, Quý 4 năm 2026"; chọn hết kho thì chỉ ghi kỳ.
- Nhánh bị chặn: không chọn kho, báo "Bạn phải chọn ít nhất một kho". Chưa chọn hàng (Thẻ kho...): "Bạn chưa chọn vật tư, hàng hóa. Xin vui lòng chọn lại".
- Nhánh hủy: bấm "Hủy" đóng hộp, giữ nguyên báo cáo đang xem; bấm "Xóa điều kiện" chỉ đưa ô trong hộp về mặc định, không xóa tham số đã lưu (chỉ đổi khi bấm "Xem báo cáo" lần sau).
- Nhánh dữ liệu cũ: kho đã bị xóa khỏi tham số cũ bị bỏ; kho chỉ ngừng hoạt động vẫn giữ.
- Hai người cùng thao tác: mỗi người có tham số riêng (lưu theo mã người dùng). Một người mở hai tab: lần lưu sau ghi đè.
- Phân quyền: hiện mọi người xem mọi báo cáo (`ReportPermissionChecker.cs:17-18`); sau này quyền theo từng báo cáo, báo cáo không có quyền bị ẩn khỏi danh sách.
- Nhánh lỗi mạng khi lưu tham số: im lặng, không báo người dùng.

**Bảng trạng thái màn báo cáo (trạng thái hiển thị, không phải chứng từ)**

| Từ | Sang | Khi nào | Điều kiện chặn |
|---|---|---|---|
| Khung trống | Đang tải | Có tham số lưu hợp lệ, hoặc bấm "Xem báo cáo" | Tham số sai thì không chuyển |
| Đang tải | Có bảng | BE trả kết quả | Lỗi mạng: thông báo lỗi |
| Đang tải | Không có dữ liệu | Kết quả 0 dòng | - |
| Có bảng | Đang tải | Bấm "Làm mới" hoặc đổi trang/số dòng | "Làm mới" khi chưa có tham số: "Vui lòng chọn tham số trước khi xem báo cáo" |

---

## L2. Đối chiếu Tổng hợp nhập xuất tồn với Thẻ kho và Chi tiết tồn kho

**Kịch bản**: Cuối tháng 11, kế toán kho Hùng nghi ngờ một con số. Anh lấy cùng một kỳ (Tháng 11/2026) và cùng một bộ kho (Cầu Giấy, Hà Đông, Thanh Xuân) để chạy 3 báo cáo và so Cuối kỳ.

```mermaid
flowchart LR
  subgraph NV["Nhân viên (anh Hùng)"]
    B1["(1) Chạy Tổng hợp nhập xuất tồn nhiều kho"]
    B2["(2) Chạy Tổng hợp tồn kho cùng kỳ, cùng kho"]
    B3["(3) Chạy Thẻ kho một hàng nghi ngờ"]
    B4{"(4) Cuối kỳ các báo cáo khớp?"}
    B5["(5) Khớp: ghi nhận đã đối chiếu"]
    B6["(6) Xem Điều chuyển chưa nhập kho, phiếu điều chuyển nhận thiếu"]
  end
  subgraph HT["Hệ thống"]
    H1["(H1) Cộng sổ tác động theo hàng, bỏ điều chuyển nội bộ"]
    H2["(H2) Cộng sổ theo kho và hàng, giữ điều chuyển"]
    H3["(H3) Dựng từng phiếu, tồn chạy cộng dồn"]
  end
  subgraph NGOAI["Làm ngoài báo cáo"]
    N1["(7) Mở phiếu điều chuyển, xử lý chênh lệch ở màn Điều chuyển"]
  end
  B1 --> H1
  B2 --> H2
  B3 --> H3
  H1 --> B4
  H2 --> B4
  H3 --> B4
  B4 -->|Có| B5
  B4 -->|Không| B6
  B6 -.-> N1
  classDef ngoai stroke-dasharray: 5 5
  class N1 ngoai
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Nhân viên | Báo cáo > "Tổng hợp nhập xuất tồn trên nhiều kho"; Kỳ "Tháng 11"; tích 3 kho; Hiển thị "Có nhập xuất tồn" | Mỗi hàng một dòng: Tồn đầu kỳ, Nhập kho, Xuất kho, Cuối kỳ | `ReportsController.cs:185` |
| H1 | Hệ thống | Cộng sổ theo hàng mọi kho đã chọn; BỎ dòng sổ của phiếu điều chuyển mà kho đối ứng cũng được chọn; Cuối kỳ = Đầu + Nhập - Xuất | Hàng Tổng nhóm 12 hàng T1: 468,40 / 355,28 / 154,00 / 669,68 | `Services/Reports/InventoryFlowRules.cs:28, 56-62, 120-148` |
| 2 | Nhân viên | "Tổng hợp tồn kho", cùng Kỳ và cùng 3 kho | Mỗi (kho, hàng) một dòng | `ReportsController.cs:139` |
| H2 | Hệ thống | Cộng sổ theo (kho, hàng); điều chuyển tính vào "SL nhập khác"/"SL xuất khác"; Đầu kỳ là số dư thật | Hàng Tổng nhóm 12 hàng T1: Cuối kỳ 668,68 | `Services/Reports/InventorySummaryRules.cs:42-46` |
| 3 | Nhân viên | "Thẻ kho", chọn hàng nghi ngờ, cùng kỳ, cùng kho | Tồn đầu, từng phiếu, tồn chạy, "Cộng cuối kỳ" | `ReportsController.cs:199` |
| H3 | Hệ thống | Mỗi phiếu một dòng; phiếu điều chuyển một dòng cả hai bên; tồn chạy = đầu + nhập lũy kế - xuất lũy kế | Tồn cuối kỳ của hàng | `Services/Reports/StockCardRules.cs:33` |
| 4 | Nhân viên | So Cuối kỳ cùng hàng giữa 3 báo cáo | Khớp hoặc lệch | - |
| 5 | Nhân viên | Khớp: kết thúc | - | - |
| 6 | Nhân viên | Lệch: mở cột "Điều chuyển chưa nhập kho" của Tổng hợp tồn kho; mở "Đối chiếu chênh lệch điều chuyển nội bộ" xem phiếu nhận thiếu | Tìm ra phiếu có Chênh lệch > 0 | `Services/Reports/TransferDiscrepancyRules.cs:68-72` |
| 7 | Làm ngoài báo cáo | Xử lý chênh lệch ở màn Điều chuyển (báo cáo chỉ xem, không sửa) | Sinh phiếu nhập xử lý chênh lệch | `Docs/Phieu-dieu-chuyen.md` |

**Trước và sau (số liệu thật trong tài liệu, nhóm 12 hàng T1, 3 kho Cầu Giấy, Hà Đông, Thanh Xuân, Tháng 11/2026)**

| Chỉ số | Tổng hợp nhập xuất tồn nhiều kho | Tổng hợp tồn kho | Chênh |
|---|---|---|---|
| Đầu kỳ | 468,40 | (đầu kỳ tháng 11) tương ứng | - |
| Nhập | 355,28 | - | - |
| Xuất | 154,00 | - | - |
| Cuối kỳ | **669,68** (468,40 + 355,28 - 154,00) | **668,68** | **+1,00** |

Giải thích chênh +1,00 [SUY RA, số lấy từ `Tong-hop-nhap-xuat-ton-tren-nhieu-kho.md` mục 5 và `Tong-hop-ton-kho.md` mục 5]: có phiếu điều chuyển Giấy in A4 Cầu Giấy → Hà Đông, chuyển 2, nhận 1, phần thiếu 1 được xử lý bằng phiếu nhập +1 vào Cầu Giấy. Báo cáo nhập xuất tồn bỏ hai dòng điều chuyển (-2 và +1) vì cả hai kho cùng được chọn nhưng vẫn tính phiếu nhập xử lý +1 vào Nhập. Tổng hợp tồn kho giữ cả ba dòng (-2 + 1 + 1 = 0). Cùng bộ kho thì khi KHÔNG có phiếu điều chuyển nhận thiếu hai số này bằng nhau.

**Các nhánh**
- Chọn chỉ một kho: điều chuyển không còn là nội bộ nên được tính, hai báo cáo khớp theo kho.
- Thẻ kho chọn bộ kho khác (ví dụ có Kho Thái Hà, không có Thanh Xuân) thì tổng khác; luôn dùng cùng bộ kho khi đối chiếu.
- Lỗi biên mùng 1: phiếu Tồn đầu kỳ ngày 01/11 của Bộ tua vít bị MISA tính cả vào tháng 10; phần mềm này tính đúng vào tháng 11. Số tháng 10 khác MISA có chủ đích.
- Phân trang: số hàng Tổng tính trên toàn kết quả, không phải riêng trang đang xem.
- Hai người cùng xem: báo cáo chỉ đọc, không khóa; số có thể đổi nếu giữa hai lần chạy có phiếu mới được lập.

---

## L3. Trang Tổng quan: 4 thẻ cảnh báo

**Kịch bản**: Sáng thứ Hai 09/11/2026, anh Minh mở phần mềm. Hạt nhựa PP có mức tối thiểu 100 kg; kho Cầu Giấy còn 40 kg (lô A) + 35 kg (lô B) = 75 kg. Sữa lô L01 hạn 12/11/2026 còn 5 hộp ở Hà Đông.

```mermaid
flowchart LR
  subgraph NV["Nhân viên (anh Minh)"]
    C1["(1) Mở Tổng quan"]
    C4["(4) Đọc 4 thẻ"]
    C5{"(5) Muốn đổi số ngày trước hạn?"}
    C6["(6) Bánh răng, chọn 10 ngày, Áp dụng"]
  end
  subgraph HT["Hệ thống"]
    D2["(2) Tải song song 4 thẻ"]
    D3["(3) Tính từng thẻ trực tiếp, tối đa 100 dòng"]
    D7["(7) Lưu N theo người, tải lại thẻ 3"]
  end
  subgraph NGOAI["Làm ngoài Tổng quan"]
    N8["(8) Lập phiếu nhập, điều chuyển hoặc xử lý hàng hết hạn ở màn khác"]
  end
  C1 --> D2
  D2 --> D3
  D3 --> C4
  C4 --> C5
  C5 -->|Có| C6
  C6 --> D7
  D7 --> C4
  C5 -->|Không| N8
  classDef ngoai stroke-dasharray: 5 5
  class N8 ngoai
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn trong code |
|---|---|---|---|---|
| 1 | Nhân viên | Menu Tổng quan > Dashboard | Trang "Tổng quan" | `kho-portal/routes/routeConfig.tsx:54`; `layout/navConfig.ts:35-40` |
| 2 | Hệ thống | 4 thẻ gọi 4 API riêng song song (thẻ đang tải có biểu tượng quay) | Mỗi thẻ độc lập; thẻ lỗi hiện thông báo ngắn + "Tải lại" | `features/dashboard/hooks/useDashboardCard.ts`; `pages/DashboardPage.tsx:33-46` |
| 3 | Hệ thống | Thẻ 1, 2: cộng số dư theo (hàng, kho), so với tối thiểu/tối đa. Thẻ 3, 4: lấy dòng có hạn dùng, gộp hàng x kho x lô x hạn | Danh sách đã sắp xếp, cắt 100 dòng, kèm giờ máy chủ | `Services/Dashboard/DashboardRules.cs:35-121`; `DashboardService.cs:52-93` |
| 4 | Nhân viên | Đọc: Thẻ 1 có "Hạt nhựa PP, Cầu Giấy, SL tồn 75,00, tối thiểu 100,00"; thẻ 3 có "Sữa, Hà Đông, 12/11/2026, L01, 5,00" | Biết hàng nào cần xử lý | `dashboard.constants.ts` |
| 5 | Nhân viên | Muốn nhìn xa hơn 5 ngày | - | - |
| 6 | Nhân viên | Bánh răng ở thẻ 3 > "Chọn tham số" > "Số ngày trước hạn" chọn 10 > "Áp dụng" | Tiêu đề thành "Hàng hóa sắp hết hạn trong 10 ngày" | `components/ExpiryDaysPopover.tsx:27-56` |
| 7 | Hệ thống | Lưu số ngày theo người dùng ở trình duyệt; gọi lại API thẻ 3 với `days=10`; kiểm tra N thuộc {5,10,15,20,25,30} | Khoảng 09/11 đến 19/11 | `DashboardService.cs:74`; `utils/expiryDaysStorage.ts` |
| 8 | Làm ngoài | Tổng quan chỉ cảnh báo, bấm dòng chỉ làm sáng dòng, không mở gì | Người dùng tự vào Nhập kho, Điều chuyển... | `Tong-quan.md` mục 4.7 |

**Trước và sau**

| Mốc | Thẻ 1 (tối thiểu 100) | Thẻ 3 (N = 5, hôm nay 09/11) | Thẻ 3 (N = 10) |
|---|---|---|---|
| Trước khi nhập hàng | Hạt nhựa PP Cầu Giấy: 75 hiện (thiếu 25) | Sữa L01 hạn 12/11: hiện | hiện |
| Sau khi nhập thêm 30 kg (tồn 105) | Không còn hiện (105 không nhỏ hơn 100) | không đổi | không đổi |
| Hàng hạn 17/11 | - | không hiện (ngoài 14/11) | hiện (trong 19/11) |

**Các nhánh**
- Biên: tồn đúng 100 không hiện. Hạn đúng hôm nay (09/11) thuộc thẻ 3; hạn 08/11 thuộc thẻ 4.
- Hàng chưa khai tối thiểu: bị bỏ qua. Combo: bỏ. Hàng ngừng sử dụng: bỏ ở thẻ 1, 2; vẫn tính ở thẻ 3, 4.
- Hơn 100 dòng: chỉ hiện 100 dòng đầu theo thứ tự ưu tiên; số tổng có trong dữ liệu nhưng chưa hiển thị.
- Dữ liệu cũ: dòng số dư ≤ 0 bị bỏ ở thẻ 3, 4. Kho đã xóa mềm: tên kho để trống. Hàng đã xóa: bỏ dòng.
- Nhiều người cùng xem: mỗi người số ngày riêng; số liệu tính lại mỗi lần gọi, không lưu cache.
- Phân quyền: hiện chưa kiểm tra (`KhoPermissionAttribute.cs:25` TODO).

**Bảng trạng thái của một thẻ**

| Từ | Sang | Khi nào | Chặn |
|---|---|---|---|
| (mới mở) | Đang tải | Vào trang hoặc bấm ↻ / "Tải lại" | - |
| Đang tải | Có dòng / Không có dữ liệu | BE trả `items` | - |
| Đang tải | Lỗi | Gọi API lỗi | Hiện thông báo trong thẻ, các thẻ khác chạy tiếp |

---

## L4. Tìm báo cáo và đánh dấu sao

**Kịch bản**: Chị Lan hay xem "Thẻ kho" và "Tổng hợp tồn kho"; chị muốn tìm nhanh.

```mermaid
flowchart LR
  subgraph NV["Nhân viên"]
    E1["(1) Mở trang Báo cáo"]
    E3["(3) Bấm ngôi sao Thẻ kho"]
    E5["(5) Gõ tong vào ô tìm kiếm"]
  end
  subgraph HT["Hệ thống"]
    F2["(2) Tải danh mục 26 mẫu và sao của người dùng"]
    F4["(4) Lưu sao với thời điểm thích"]
    F6["(6) Lọc theo tên sau 1 giây, hiện thẻ Kết quả tìm kiếm"]
  end
  E1 --> F2
  F2 --> E3
  E3 --> F4
  F4 --> E5
  E5 --> F6
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Nhân viên | Menu Báo cáo > Báo cáo | Vào menu đã chọn lần cuối (lần đầu: Báo cáo quản trị) | `features/bao-cao/utils/reportMenuStorage.ts` |
| 2 | Hệ thống | GET `reports/catalog` | 5 menu, nhóm, 26 mẫu, mỗi mẫu có `isFavorite` | `ReportsController.cs:63`; `Services/Reports/ReportCatalog.cs` |
| 3 | Nhân viên | Bấm ngôi sao (sao xanh đặc là đã thích); không mở báo cáo | Sao đổi ngay | `ReportGroupCard.tsx` |
| 4 | Hệ thống | PUT `reports/favorites`: thích = thêm/giữ một dòng (người dùng, mã báo cáo); bỏ thích = xóa dòng. Lỗi thì trả sao về cũ và báo toast | Mục "Yêu thích" có Thẻ kho | `ReportsController.cs:68`; `Docs/Bao-cao/Trang-bao-cao.md` mục 7.1 |
| 5 | Nhân viên | Gõ "tong" | - | - |
| 6 | Hệ thống | Chờ 1 giây sau lần gõ cuối, lọc tên không phân biệt hoa thường và dấu | Thẻ "Kết quả tìm kiếm" (các mẫu có chữ "tổng"); bỏ chữ thì quay lại menu cũ ngay | `Trang-bao-cao.md` mục 3.6 |

Trước/sau: Yêu thích có 0 mẫu (thẻ trống chỉ có tiêu đề) → sau bước 3 có 1 mẫu (Thẻ kho); thích thêm Tổng hợp tồn kho thì đứng dưới Thẻ kho (xếp theo thời điểm thích).
Nhánh: bấm sao hai lần liên tiếp không sinh dòng trùng; mã báo cáo sai: lỗi 400 "Mã báo cáo không hợp lệ"; bấm mẫu chưa làm: toast "Báo cáo này đang được phát triển".

---

## L5. Bàn làm việc (TẠM HOÃN, chưa có trong phần mềm)

Luồng dự kiến theo `Ban-lam-viec.md`: người dùng mở Bàn làm việc để thấy việc cần làm của 9 loại chứng từ, huy hiệu số ở menu, bấm "Cần thực hiện" nhảy tới danh sách tương ứng. Hiện toàn bộ là khung với số 0 cứng.

```mermaid
flowchart LR
  subgraph NV["Nhân viên"]
    G1["(1) Mở Bàn làm việc"]
    G4["(4) Bấm Cần thực hiện để sang danh sách"]
  end
  subgraph HT["Hệ thống"]
    G2["(2) Hiện 9 thẻ với số 0 cố định"]
    G3["(3) Tính số chưa làm, đang làm, quá hạn từng loại"]
    G5["(5) Huy hiệu số ở menu"]
  end
  G1 --> G2
  G2 -.-> G3
  G3 -.-> G4
  G3 -.-> G5
  classDef ngoai stroke-dasharray: 5 5
  class G3,G4,G5 ngoai
```

| STT | Làn | Hành động | Kết quả hiện nay | Nguồn |
|---|---|---|---|---|
| 1 | Nhân viên | Menu Tổng quan > Bàn làm việc | Thấy 9 thẻ | `routes/routeConfig.tsx:55` |
| 2 | Hệ thống | Hàm `fetchSummary` trả 0 cho mọi chỉ số | Mọi số 0, "Số liệu tính đến" là giờ mở trang | `features/ban-lam-viec/pages/BanLamViecPage.tsx` (khoảng dòng 52-57) |
| 3 | Hệ thống (chưa có) | Tính chỉ số từ lệnh nhập/xuất, đơn, điều chuyển, giao hàng | Chưa làm, BE không có API | không thấy trong `KhoApi` |
| 4 | Nhân viên (chưa có) | Bấm "Cần thực hiện N" | Bấm không có tác dụng | `BanLamViecPage.tsx:96-101` |
| 5 | Hệ thống (chưa có) | Huy hiệu số ở menu = tổng "Cần thực hiện" các thẻ | Chưa làm | `Ban-lam-viec.md` mục 5 |

Nhánh: chưa chốt nghiệp vụ nên chưa có nhánh từ chối/hủy/phân quyền. Các câu hỏi mở ở `baocao-lech.md`.

---

Chưa kiểm render sơ đồ Mermaid (chưa chạy được mermaid-cli trong phiên này); cú pháp đã soát tay: `flowchart LR`, nhãn đặt trong dấu nháy kép, mỗi sơ đồ không quá 15 nút.

