# Liên kết giữa các màn hình

File này trả lời: màn nào tạo hoặc đổi gì thì màn/báo cáo nào dùng lại; phải thiết lập gì trước; cặp số liệu nào phải khớp nhau.


---

<!-- Nhóm: Danh mục -->
# Danh mục và dữ liệu gốc: liên kết giữa các màn và cách tự đối chiếu

**File này trả lời câu hỏi:** tạo hoặc đổi dữ liệu ở màn danh mục này thì ảnh hưởng đến màn/báo cáo nào; phải thiết lập theo thứ tự nào mới không bị kẹt; và những cặp số liệu nào bắt buộc khớp nhau, tự kiểm tra bằng cách nào.
Gồm 3 phần: (1) bảng liên kết, (2) thứ tự thiết lập bắt buộc, (3) cặp số liệu phải khớp. Nhãn: `[ĐÃ XÁC MINH]`, `[THEO TÀI LIỆU]`, `[SUY RA]`, `[CHƯA XÁC MINH]`. BE `7415193`, FE `869846a`, 09/11/2026.

---

## 1. Màn A tạo/đổi gì thì màn/báo cáo B dùng lại ở đâu

| Màn A (nơi tạo/đổi) | Dữ liệu A tạo ra | Màn/báo cáo B dùng lại | Dùng ở chỗ nào | Nếu A đổi hoặc ngừng thì B thế nào | Bằng chứng |
|---|---|---|---|---|---|
| **Cơ cấu tổ chức** (đồng bộ) | Cây công ty, chi nhánh, phòng ban, cửa hàng | **Kho** | Ô **Chi nhánh** (chọn 1 đến 50 nút) | Nút ngừng/không còn ở nguồn: kho đã gán **vẫn giữ**, chip ghi "(ngừng hoạt động)"; không chọn mới được nút ngừng | `Services/Warehouses/WarehouseRules.cs:99-103` |
| Cơ cấu tổ chức | Tên đơn vị | **Nhân viên** | Cột **Đơn vị công tác** (tra tên theo mã nguồn của đơn vị) | Chưa đồng bộ tổ chức thì cột hiện `-` | Docs Nhan-vien.md mục 3.2 `[THEO TÀI LIỆU]` |
| Cơ cấu tổ chức | Nút chi nhánh | Phiếu nhập/xuất (nhóm khác) | Chọn **Chi nhánh** trên phiếu; kho phải thuộc đúng nút chi nhánh đó | Không bỏ được chi nhánh của kho nếu đã có phiếu | `WarehouseService.cs:170`; Kho.md mục 10 |
| **Kho** | Mã kho, tên, chi nhánh | Tồn đầu kỳ, Nhập kho, Xuất kho, Điều chuyển, Lắp ráp/Tháo dỡ, Kiểm kê, Giao hàng; mọi báo cáo tồn kho (bộ lọc `WarehouseIds`) | Ô chọn **Kho** trên phiếu; cột/bộ lọc kho ở báo cáo | Kho có chứng từ thì **không xóa**; ngừng hoạt động thì không chọn mới được (kho đã gán giữ nguyên) | `WarehouseUsageGuard.cs:62-68`; `OpeningStockRules.cs:76`; `DTOs/Reports` có 15 chỗ `WarehouseIds` (Grep) |
| **Đơn vị tính** | Tên, mô tả | **Vật tư hàng hóa** | Ô **Đơn vị tính chính**, **Đơn vị chuyển đổi**, **ĐVT** trong định mức và combo | Ngừng: hàng đã gán giữ (hiện mờ); xóa bị chặn khi còn hàng dùng | `ItemRules.cs:90-96,152-158`; `UnitUsageGuard.cs:59` |
| Đơn vị tính (qua hàng hóa) | Đơn vị trên dòng phiếu | Tồn đầu kỳ, mọi phiếu, báo cáo (tham số `UnitMode`: Đơn vị tính chính / chuyển đổi) | Cột **Đơn vị tính**, **Tỷ lệ chuyển đổi**, **SL theo ĐVT chính** | Đổi đơn vị chính + chọn **Cập nhật** thì phiếu đổi theo, số lượng giữ nguyên | `Services/Items/ItemMainUnitChange.cs`; `DTOs/Reports` có `UnitMode` (Grep) |
| **Nhóm vật tư hàng hóa** | Cây nhóm | **Vật tư hàng hóa** | Cột **Nhóm VTHH** (mã nhóm, ngăn `;`), ô lọc Nhóm VTHH (chỉ hàng gắn **trực tiếp** nhóm), tab chọn nhiều nhóm | Ngừng nhóm: hàng giữ nhóm; xóa nhóm bị chặn khi còn hàng | `ItemGroupUsageGuard.cs:57-58`; `ItemRules.cs:129-143` |
| Nhóm vật tư hàng hóa | Nhóm | Kiểm kê (yêu cầu kiểm kê theo nhóm); báo cáo (`GroupIds`) | Tiêu chí lọc hàng theo nhóm | Nhóm đã xóa/ngừng bị bỏ qua khi lập phiếu | Nghiep-vu-tham-chieu-danh-muc.md mục 4 `[THEO TÀI LIỆU]`; `DTOs/Reports` 4 chỗ `GroupIds` |
| **Vật tư hàng hóa** | Mã hàng, tên, tính chất, đơn vị, quy cách, công thức, định mức | Tồn đầu kỳ, Nhập/Xuất/Điều chuyển/Lắp ráp/Tháo dỡ/Kiểm kê/Giao hàng, mọi báo cáo tồn (`ItemIds`) | Ô chọn **Hàng hóa**; **cột mã quy cách** của phiếu lấy từ các dòng quy cách đang **Sử dụng** của hàng | Hàng có phát sinh: không xóa, không đổi tính chất, không đổi quy cách, không bỏ/đổi đơn vị đang dùng | `ItemUsageGuard.cs:132-157`; `OpeningStockRules.cs:67-72` |
| Vật tư hàng hóa | Tồn kho tối thiểu | Chính màn Vật tư hàng hóa | Nút **Sắp hết hàng** và số đếm; báo cáo tồn thấp/vượt `[CHƯA XÁC MINH]` | Đổi tối thiểu thì số đếm đổi ngay | `ItemQueryEngine.cs:78,149-150` |
| Vật tư hàng hóa | Nhà cung cấp của hàng (Mã NCC, mã hàng của NCC, mã vạch/QR) | Chỉ lưu và hiện ở tab Nhà cung cấp | Chưa thấy chứng từ/báo cáo dùng "mã hàng của NCC" `[CHƯA XÁC MINH]` (tìm trong `Services/` chỉ thấy trong `Services/Items`) | NCC ngừng: dòng giữ nguyên (hiện mờ) | `ItemRules.cs:200-221` |
| Vật tư hàng hóa | Thành phẩm: **định mức NVL**; Combo: **hàng chi tiết** | Chính hàng hóa khác | Khi hàng nào đó đang là NVL của thành phẩm hoặc thành phần combo thì **không xóa**, **không đổi sang Combo** | | `CatalogItemReferenceProvider` trong `ItemUsageGuard.cs` |
| Vật tư hàng hóa | **Công thức tính số lượng** | **Chưa có màn nào dùng để tính** | | Chỉ lưu và kiểm cú pháp | Grep `.Formula` toàn `*.cs` `[ĐÃ XÁC MINH]` |
| **Nhà cung cấp** | Mã, tên, loại, liên hệ | **Vật tư hàng hóa** (tab Nhà cung cấp, chỉ NCC đang sử dụng); Phiếu nhập kho mua hàng, trả hàng mua; báo cáo theo NCC | Ô **Mã NCC** | NCC đang gán vào hàng hoặc có phiếu thì **không xóa**; ngừng thì dòng giữ | `PartyUsageGuard.cs:74-76` |
| **Khách hàng** | Mã, tên, địa chỉ giao hàng | Phiếu xuất kho bán hàng, lệnh giao hàng (đối tượng, địa chỉ, người nhận chép vào đơn dạng bản chụp), báo cáo giao hàng | Ô **Khách hàng** trên phiếu | Có phiếu thì không xóa; địa chỉ đổi sau **không** đổi đơn đã lập (đơn lưu bản chụp) | `PartyUsageGuard.cs:74-76`; Nghiep-vu-tham-chieu-danh-muc.md mục 4 (Giao hàng) `[THEO TÀI LIỆU]` |
| **Nhân viên** (đồng bộ) | Mã, tên, đơn vị công tác, trạng thái | **Phương tiện vận chuyển** (Người phụ trách), phiếu điều chuyển (người yêu cầu, người vận chuyển), lệnh giao hàng (người giao hàng), kiểm kê (thành viên), phiếu xuất (nhân viên bán hàng) | Ô chọn nhân viên | Nhân viên nghỉ việc: không chọn mới được; đã gán từ trước thì vẫn hiện, gỡ được. Nhân viên đã tham gia chứng từ: màn Nhân viên **không có nút xóa** nên không đụng tới | `VehicleService.cs:151,299`; `EmployeesController.cs` (chỉ query, sync) |
| **Phương tiện vận chuyển** | Xe, biển số, trọng tải, người phụ trách | **Giao hàng tự vận chuyển** (lệnh giao hàng), **Điều chuyển** | Chọn xe; **trọng tải quy kg làm hạn mức chở** (không khai: xe máy 55 kg, ô tô 2000 kg) | Xe có phiếu điều chuyển/lệnh thì không xóa; số lệnh thực hiện và trạng thái chờ lệnh do giao hàng cập nhật | `VehicleUsageGuard.cs:56-60`; `DeliveryOrderRules.cs:77,80,176-181` |
| **Tất cả bảng danh mục** | Thiết lập bảng, bộ lọc | Chỉ trình duyệt của người dùng | | Đổi máy thì mất thiết lập | Bo-loc-cot.md; Nhan-vien.md mục 4 `[THEO TÀI LIỆU]` |

---

## 2. Thứ tự thiết lập bắt buộc

Dựa trên khóa ngoại (ô bắt buộc) thật trong code. "Bắt buộc" nghĩa là nếu làm sai thứ tự thì **không lưu được**; "nên" nghĩa là làm sai thì lưu được nhưng thiếu dữ liệu.

```mermaid
flowchart LR
  subgraph NG["Nguồn BaseIndex (làm ngoài KHO)"]
    B1["Cây tổ chức, nhân viên"]
  end
  subgraph BB["Bắt buộc theo thứ tự"]
    C1["(1) Cơ cấu tổ chức"]
    C2["(2) Kho"]
  end
  subgraph NN["Nên làm trước khi tạo hàng"]
    D1["(3) Đơn vị tính"]
    D2["(4) Nhóm vật tư hàng hóa"]
    D3["(5) Nhà cung cấp"]
  end
  subgraph HH["Hàng hóa và đối tượng khác"]
    E1["(6) Vật tư hàng hóa"]
    E2["(7) Khách hàng"]
    E3["(8) Nhân viên"]
    E4["(9) Phương tiện vận chuyển"]
  end
  B1 -.-> C1
  B1 -.-> E3
  C1 --> C2
  D1 --> E1
  D2 --> E1
  D3 --> E1
  E3 --> E4
  classDef ngoai stroke-dasharray: 5 5
  class B1 ngoai
```
Chú thích: nét liền = phụ thuộc; nét đứt = dữ liệu lấy từ hệ thống nguồn ngoài phần mềm KHO; hộp "Bắt buộc theo thứ tự" là phụ thuộc cứng. Chưa kiểm render.

| Bước | Danh mục | Phụ thuộc | Cứng hay mềm | Nếu bỏ qua thì |
|---|---|---|---|---|
| 1 | Cơ cấu tổ chức | Đăng nhập có quyền xem dữ liệu ở BaseIndex | Cứng với Kho | Ô Chi nhánh của Kho trống; bấm Lưu: "Chi nhánh không được để trống" |
| 2 | Kho | Bước 1 | Cứng với mọi chứng từ | Không có kho để nhập tồn đầu kỳ |
| 3 | Đơn vị tính | | Mềm với Hàng hóa: đơn vị chính **không bắt buộc**, nhưng không có thì **không khai được** đơn vị chuyển đổi ("Phải chọn đơn vị tính chính trước khi khai báo đơn vị chuyển đổi") | Hàng không có đơn vị: nhập phiếu chưa chọn được đơn vị `[SUY RA]` |
| 4 | Nhóm | | Mềm | Hàng không thuộc nhóm nào; báo cáo theo nhóm không có dữ liệu |
| 5 | Nhà cung cấp | | Mềm với Hàng hóa: chỉ cần khi điền tab **Nhà cung cấp** | Tab Nhà cung cấp không có gì để chọn |
| 6 | Vật tư hàng hóa | 3, 4, 5 | Cứng với mọi chứng từ | |
| 7 | Khách hàng | | Cứng với phiếu xuất bán hàng/giao hàng | |
| 8 | Nhân viên | Bước 1 cho cột Đơn vị công tác | Mềm với Phương tiện (người phụ trách tùy chọn) | Người phụ trách trống |
| 9 | Phương tiện vận chuyển | Bước 8 (nếu có người phụ trách) | Cứng với lệnh giao hàng tự vận chuyển | Không lập được lệnh giao hàng bằng xe |

**Thứ tự người giữ source đề xuất** (cơ cấu → kho → ĐVT → nhóm → hàng hóa → NCC/KH → nhân viên → phương tiện) vẫn dùng được; chỉ lưu ý đưa **NCC lên trước hàng hóa** nếu muốn điền tab Nhà cung cấp ngay lúc tạo hàng, và **Nhân viên sau Cơ cấu tổ chức** để cột Đơn vị công tác có tên.
**Bên trong Vật tư hàng hóa:** Thành phẩm cần hàng nguyên vật liệu tạo **trước** (để chọn ở tab Định mức nguyên vật liệu); Combo cần các hàng thành phần tạo trước. Không chọn được hàng đã ngừng sử dụng hoặc Combo làm thành phần (`ItemRules.cs:115-126`). [ĐÃ XÁC MINH]

---

## 3. Cặp số liệu phải khớp nhau và cách tự đối chiếu

| # | Cặp số liệu phải khớp | Lý do | Cách tự đối chiếu (từng bước trên giao diện) |
|---|---|---|---|
| K1 | **Số lượng tồn** của một hàng ở màn Vật tư hàng hóa = tổng "SL theo ĐVT chính" của hàng đó ở báo cáo tồn kho (cộng mọi kho, lô, quy cách) | Cùng đọc bảng số dư (`SumByItemAsync`) | (1) Mở Vật tư hàng hóa, ghi Số lượng tồn của `HH00001`. (2) Mở Báo cáo tồn kho, chọn hàng đó, tất cả kho, **Đơn vị tính chính**. (3) Cộng cột tồn cuối kỳ qua các kho. Hai số phải bằng nhau. Lệch → tìm phiếu bị xóa/hoàn tác dở hoặc báo cáo lọc thiếu kho. |
| K2 | Số ở ba nút: **Sắp hết hàng + Hết hàng + hàng bình thường = Tất cả** (mỗi hàng đúng một nhóm) | Hàng hết hàng không tính vào sắp hết (`ItemQueryEngine.cs:149-150`) | Bấm lần lượt ba nút, đếm dòng ở "Tổng số". Tab **Hết hàng** + tab **Sắp hết hàng** ≤ Tất cả; phần còn lại là hàng có tồn ≥ tối thiểu hoặc không đặt tối thiểu. |
| K3 | **Quy đổi đơn vị:** tồn theo ĐVT chính = tồn theo ĐVT chuyển đổi × T (phép nhân) hoặc ÷ T (phép chia) | `ComputeMainQuantity` | Với `HH00001` (Thùng chính, Gói chia 30): nhập 90 Gói thì tồn chính phải là 3,0000 Thùng. Báo cáo chọn đơn vị chuyển đổi (nếu có) hiện 90. Sai số nhỏ (±0,0001/dòng) do làm tròn 4 chữ số là bình thường. |
| K4 | **Hàng có serial:** tổng số lượng các dòng quy cách = số lượng mã hàng; mỗi serial = 1 | Luật phiếu tồn đầu kỳ | Mở phiếu, cộng cột số lượng quy cách, so với ô Số lượng. Lệch → thông báo "Số lượng mã quy cách của mã hàng <mã> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." |
| K5 | **Số nút cơ cấu tổ chức:** "Tổng số" cuối bảng = nút đang có trước + số thêm ở lần đồng bộ (nút ngừng vẫn tính) | `Total = existing + inserted` (`OrgUnitService.cs:105`) | Ghi Tổng số trước khi đồng bộ; sau đồng bộ so với "thêm N". Nút "Ngừng hoạt động" vẫn nằm trong bảng. |
| K6 | **Số nhân viên** sau đồng bộ = số BaseIndex báo (gồm cả người nghỉ việc) + số "Không còn ở nguồn" | Đồng bộ chỉ ghi khi thu đủ `total` | Ô Trạng thái = **Tất cả**, đếm Tổng số; trừ số "Không còn ở nguồn" (lọc cột Trạng thái lao động không chọn được nhãn này, nên đếm bằng mắt) `[SUY RA]`. |
| K7 | **Tổng số nhóm** ở màn Nhóm = số nhóm mọi cấp, không phải số nhóm gốc | `displayTotal` | Mở hết cây, đếm dòng; so với "Tổng số". Khoảng "a - b" ở chân bảng đếm theo **nhóm gốc**. |
| K8 | **Chi nhánh của kho ↔ chi nhánh trên phiếu:** kho phải thuộc **đúng nút** chi nhánh được chọn trên phiếu (không tính cha/con) | Kho.md mục 10 `[THEO TÀI LIỆU]` | Mở Kho, xem cột Chi nhánh (rê chuột xem đủ); mở phiếu nhập, so ô Chi nhánh và Kho. |
| K9 | **Nhà cung cấp trong hàng ↔ danh mục NCC:** mỗi dòng ở tab Nhà cung cấp phải là NCC đang sử dụng; cặp (Mã NCC, Mã hàng của NCC) không trùng | `ItemRules.cs:200-221` | Mở tab Nhà cung cấp của hàng, đối chiếu từng mã với màn Nhà cung cấp. |
| K10 | **Xe: Số lệnh thực hiện** = số lệnh xe đã chạy (Đang vận chuyển, Hoàn thành, Đã hủy), không đếm lệnh chưa chạy | Phuong-tien-van-chuyen.md mục 2.2 `[THEO TÀI LIỆU]` | Màn Phương tiện cột Số lệnh thực hiện, so với danh sách lệnh giao hàng lọc theo xe. `[CHƯA XÁC MINH]` code cập nhật bộ đếm (thuộc nhóm Giao hàng). |
| K11 | **Hạn mức chở** của xe trong lệnh = trọng tải quy kg của xe (Tấn × 1000) hoặc mặc định 55/2000 | `DeliveryOrderRules.cs:176-181` | Xe 2 Tấn → 2.000 kg; xe máy không khai → 55 kg; so với cảnh báo "vượt hạn mức" khi lập lệnh. |
| K12 | **Số trùng giữa hai nguồn:** khách/NCC/đơn vị/kho tự tạo trùng mã (hoặc tên đơn vị) với bản đồng bộ thì bản đồng bộ **không được ghi** | `SourceSync.cs:166,195` | Sau đồng bộ đọc thông báo "mã trùng" (giữ 15 giây); đổi mã/tên bản tự tạo rồi đồng bộ lại. |

**Lưu ý chung khi đối chiếu:** (1) báo cáo và danh mục đều lọc theo công ty đăng nhập; (2) hàng, kho, nhóm đã xóa mềm không hiện ở danh mục nhưng chứng từ cũ vẫn tham chiếu qua mã nội bộ; (3) thiết lập bảng (ẩn cột) là riêng từng người nên hai người nhìn "cùng bảng" có thể thấy cột khác nhau.


---

<!-- Nhóm: Nhập kho, tồn đầu kỳ, đơn mua hàng (Kafka) -->
# Nhập kho, Tồn đầu kỳ, đơn mua hàng: liên kết giữa các màn, thứ tự thiết lập, số liệu phải khớp

**File này trả lời câu hỏi gì?** (1) Làm xong ở màn này thì số liệu hiện lại ở màn/báo cáo nào. (2) Muốn nhập kho được thì phải thiết lập những gì trước, theo thứ tự nào. (3) Những cặp số nào bắt buộc khớp nhau và cách tự đối chiếu. (4) Tin Kafka được lưu ở đâu (nguồn tin, bảng lưu, thao tác, tin gửi đi).

Nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Nguồn dạng `file:dòng` (BE từ `kho-backend/KhoApi/`, FE từ `kho-portal/features/`). Báo cáo thuộc nhóm khác; ở đây chỉ nói báo cáo **đọc** dữ liệu nhập kho thế nào, mức `[SUY RA]` nếu không đọc kỹ báo cáo.

---

## 1. Màn A tạo / đổi gì → nơi dùng lại

| Màn A (việc làm) | Tạo hoặc đổi | Dùng lại ở đâu | Ghi chú / nguồn |
|---|---|---|---|
| **Tồn đầu kỳ** (Thêm / Sửa / Xóa) | Phiếu `kho_opening_stocks`; dòng sổ tồn `kho_stock_movements`; số dư `kho_stock_balances`; serial `kho_item_serials` | Cột "Số lượng tồn" và nút Sắp hết hàng / Hết hàng ở Vật tư hàng hóa; Thẻ kho, Tổng hợp tồn kho, Chi tiết tồn kho (các biến thể theo lô/hạn/quy cách); kiểm kê (số tồn sổ sách); điều kiện chặn xóa kho/hàng | `OpeningStockService.cs:183-330`; `OpeningStockItemStockProvider`; `Services/Reports/StockCardRules.cs:114-157` `[ĐÃ XÁC MINH]` mức đọc; còn lại `[SUY RA]` |
| **Lệnh nhập kho** (Lưu tạm) | Lệnh `kho_inbound_orders` (Đang thực hiện) | Tab Lệnh nhập kho; khung Chi tiết hàng hóa; nhật ký `kho_audit_logs`; chặn xóa Kho / Nhà cung cấp / Khách hàng / Hàng hóa đã có lệnh. **Không đổi tồn**, **không thay báo cáo tồn** | `InboundOrderService.cs:157-181`; `InboundOrderIntegration.cs:85-135` |
| **Lệnh nhập kho** (Hoàn thành) | Tạo Phiếu nhập kho (ngày = Ngày lập lệnh, kho = kho của lệnh); lệnh lưu `ReceiptId/ReceiptCode`; phiếu lưu `SourceOrderId/Code` | Mọi nơi dùng phiếu (dòng dưới); Tham chiếu hai chiều lệnh ↔ phiếu | `InboundOrderService.cs:239-281`; `InboundOrderRules.cs:333-347` |
| **Phiếu nhập kho** (Thêm / Sửa) | Phiếu `kho_inbound_receipts`; dòng sổ **cộng** tồn tại kho của dòng; serial; nhật ký | Cột Số lượng tồn của hàng; Thẻ kho (cột nhập, đối tượng nhập `InObject`); Tổng hợp tồn kho (cột phân loại theo loại phiếu: Mua hàng, Hàng bán trả lại, Thành phẩm, Chênh lệch); Bảng kê chứng từ nhập xuất; Chi tiết/Tổng hợp tồn theo lô-hạn-quy cách; mở xem phiếu từ báo cáo bằng `?xem=<id>` | `InboundReceiptService.cs:252-319`; `InboundReceiptPostings.cs:14-48`; `Services/Reports/InventorySummaryRules.cs:142-149`; `StockCardRules.cs:162`; FE `NhapKhoPage.tsx:39-42` `[ĐÃ XÁC MINH]` |
| **Phiếu nhập kho** (Xóa) | Dòng sổ **đánh dấu đã hoàn tác** (không xóa dòng); số dư trừ lại; serial gỡ; lệnh nguồn về Đang thực hiện | Tồn và báo cáo tự cập nhật; lệnh mở lại Sửa/Hoàn thành được | `InboundReceiptService.cs:422-442`; `InboundOrderIntegration.cs:168-185` |
| **Phiếu nhập kho loại 5** (do Xử lý chênh lệch của Phiếu điều chuyển sinh ra) | Phiếu loại "Nhập kho xử lý chênh lệch" | Phiếu điều chuyển (cột xử lý), Đối chiếu chênh lệch điều chuyển nội bộ; xóa phiếu này thì dòng chênh lệch về "Chưa xử lý" | `Phieu-nhap-kho.md` mục "Loại thứ 5" (nhóm Điều chuyển mô tả chi tiết) |
| **Đơn mua hàng** (Hoàn thành / Từ chối / Bỏ đánh dấu) | Cờ trên `kho_kafka_purchase_orders`; dòng chờ gửi `kho_kafka_outbox`; tin lên `jdx-topic.kho.inward_info` | Phần mềm Mua hàng (tình trạng giao hàng của đơn); cột tình trạng tab Đơn mua hàng. **Không** tạo lệnh/phiếu, **không** đổi tồn | `PurchaseOrderActionService.cs:48-97` |
| **Đề nghị trả lại hàng mua** (Hoàn thành / Bỏ đánh dấu) | Cờ trên `kho_kafka_purchase_returns`; tin `tinhTrangXuatKho` | Mua hàng; tab Yêu cầu xuất kho. Không tạo lệnh/phiếu xuất | `PurchaseReturnActionService.cs` |
| **Vật tư hàng hóa** (đổi đơn vị chính, đổi quy cách) | Nếu hàng đã có phiếu/lệnh/tồn đầu kỳ: **không xóa**, không đổi tính chất, không đổi cấu hình quy cách; đổi đơn vị chính (luồng "Cập nhật") đổi `UnitId` của dòng phiếu/lệnh/tồn đầu kỳ từ đơn vị cũ sang mới | Màn "Xem phát sinh" của hàng liệt kê Tồn kho đầu kỳ, Phiếu nhập kho, Lệnh nhập kho | `OpeningStockReferenceProvider`, `InboundReceiptReferenceProvider` (`InboundReceiptIntegration.cs:96`), `InboundOrderReferenceProvider` (`InboundOrderIntegration.cs:85`) |
| **Kho** (xóa, bỏ chi nhánh, đồng bộ BaseIndex) | Kho có tồn đầu kỳ / phiếu / lệnh thì **không xóa**: "Không thể xóa vì kho đã phát sinh nghiệp vụ". Kho đã phát sinh với chi nhánh X không bỏ được chi nhánh X: "Kho đã phát sinh nghiệp vụ với chi nhánh <…>, không thể bỏ chi nhánh này"; đồng bộ BaseIndex **giữ lại** chi nhánh đã phát sinh | Form phiếu / lệnh (chỉ chọn kho đang hoạt động, đúng chi nhánh) | `InboundReceiptIntegration.cs:122-195`; MR.Kho:97,376 |
| **Nhà cung cấp / Khách hàng** | Có phiếu hoặc lệnh dùng làm đối tượng thì **không xóa** | Ô Mã đối tượng của lệnh/phiếu; Người giao tự điền = người liên hệ (tổ chức) | `InboundOrderIntegration.cs:123-150`; `InboundReceiptIntegration.cs:195` |
| **Nhân viên** | Là Người thực hiện của lệnh; làm đối tượng của phiếu loại thành phẩm / nhập khác (Người giao = chính tên nhân viên) | Tab Lệnh nhập kho (cột Người thực hiện) | `InboundOrderRules.cs:105-107` |
| **Cơ cấu tổ chức** | Là Chi nhánh của phiếu; Bộ phận yêu cầu của lệnh thành phẩm | Ô cây chi nhánh; lọc kho theo chi nhánh | `KhoBranchRules.cs:62-85`; `InboundOrderRules.cs:110-114` |
| **Nhật ký truy cập** | Bảng chung `kho_audit_logs` (loại chứng từ `InboundOrder` / `InboundReceipt`, thêm hành động **Hoàn thành**) | Hộp Nhật ký truy cập; dùng chung với các chứng từ khác | `InboundOrderService.cs:179,275-278` |

---

## 2. Thứ tự thiết lập bắt buộc

Dựa trên ô bắt buộc và khóa ngoại thật trong code (không phải khuyến nghị). Mỗi bước phải xong trước bước sau, nếu không thì **không thể chọn hoặc lưu** ở bước sau.

| Bước | Thiết lập | Vì sao bắt buộc (căn cứ) |
|---|---|---|
| 1 | **Đơn vị tính** | Hàng chưa có đơn vị tính chính thì không nhập tồn đầu kỳ / phiếu / lệnh được: `KHO_OPENING_STOCK_UNIT_INVALID`, `KHO_RECEIPT_UNIT_INVALID`, `KHO_ORDER_UNIT_INVALID` (`OpeningStockRules.cs:97`, `InboundOrderRules.cs:146`) |
| 2 | **Nhóm vật tư hàng hóa** (nếu dùng) | Chỉ để phân nhóm; cột "Nhóm VTHH" ở Tồn đầu kỳ. Không bắt buộc để nhập kho `[SUY RA]` |
| 3 | **Vật tư hàng hóa** (đang sử dụng, **không phải Combo**, có ĐVT chính; hàng có quy cách thì khai báo quy cách, mỗi quy cách đã Sử dụng phải chọn "Cho phép trùng" hoặc "Là serial") | Dòng hàng bắt buộc chọn hàng (`KHO_*_ITEM_INVALID`); Combo bị loại; quy cách quyết định có phải nhập mã quy cách không |
| 4 | **Cơ cấu tổ chức** (chi nhánh) rồi **Kho** (đang hoạt động; gắn chi nhánh) | Lệnh bắt buộc **Kho nhập**; phiếu bắt buộc **Kho ở từng dòng**; nếu phiếu có chọn chi nhánh thì mọi kho phải thuộc đúng chi nhánh đó (`KHO_RECEIPT_WAREHOUSE_BRANCH_INVALID`). Phiếu không chọn chi nhánh thì không kiểm. `InboundOrderRules.cs:100-103`, `InboundReceiptRules.cs:202-213` |
| 5 | **Nhà cung cấp / Khách hàng / Nhân viên** (nếu cần) | **Không bắt buộc**: Mã đối tượng và Người thực hiện để trống vẫn lưu được. Nếu chọn phải đang hoạt động và thuộc danh sách của loại lệnh/phiếu |
| 6 | **Tồn đầu kỳ** (nếu có hàng đã tồn từ trước) | Không bắt buộc cho **nhập** kho; **bắt buộc về mặt nghiệp vụ** trước khi xuất/điều chuyển (kho không cho tồn âm: tồn âm tại bất kỳ ngày nào đều bị chặn) |
| 7 | **Lệnh nhập kho** (tùy chọn) | Lệnh chỉ là kế hoạch; có thể bỏ qua và lập phiếu thẳng |
| 8 | **Phiếu nhập kho** | Làm tăng tồn |

**Riêng phần Kafka (đơn mua hàng):** không có khóa ngoại với danh mục Kho (nhà cung cấp, hàng, đơn vị, kho ở đơn chỉ là chữ), nhưng cần: (a) `Kafka:Enabled = true`, (b) `BootstrapServers`, (c) `AllowedDomainIds` có mã tenant của khách, (d) KhoApi nối được tới broker, (e) hai bên cùng tenant. Thiếu bất kỳ mục nào → tab Đơn mua hàng trống. `[ĐÃ XÁC MINH]` `KafkaSettings.cs:10-24`, `ServiceRegistrationExtensions.cs:275-283`.

---

## 3. Cặp số liệu phải khớp nhau và cách tự đối chiếu

| # | Hai số phải khớp | Cách đối chiếu bằng tay |
|---|---|---|
| 1 | **Tồn của hàng ở Vật tư hàng hóa** = tồn đầu kỳ + nhập − xuất ± điều chuyển ± kiểm kê (theo đơn vị chính, cộng mọi kho) | Mở báo cáo Tổng hợp tồn kho (hoặc Thẻ kho) cho hàng, khoảng thời gian bao trùm mọi ngày chứng từ (chú ý ngày tương lai); so cột Tồn cuối kỳ với cột Số lượng tồn của hàng |
| 2 | **Tồn đầu kỳ + Σ phiếu nhập** (một hàng, một kho) = số "Nhập" trên Thẻ kho + dòng "Tồn đầu kỳ" | Thẻ kho của hàng đó, kho đó: tổng cột nhập; mỗi phiếu hiện một dòng chứng từ |
| 3 | **SL phiếu sinh từ lệnh** = **SL thực nhập** của các dòng lệnh có thực nhập > 0 | Mở lệnh Hoàn thành → bấm số phiếu ở Tham chiếu → so từng dòng (đã quy đổi về cùng đơn vị). Dòng thực nhập 0 không có trong phiếu |
| 4 | **Ngày nhập kho của phiếu sinh từ lệnh** = **Ngày lập lệnh** | So hai ngày; nếu khác thì phiếu đã bị sửa tay sau khi sinh (phiếu và lệnh độc lập sau khi sinh) |
| 5 | **Lệnh Hoàn thành ↔ phiếu còn tồn tại**: lệnh có `ReceiptCode` thì phiếu mang `SourceOrderCode` đúng số lệnh | Lệnh Hoàn thành mà không tìm thấy phiếu → có sự cố (xóa phiếu phải đưa lệnh về Đang thực hiện) |
| 6 | **Tổng các dòng mã quy cách = SL của dòng hàng**; số serial = số lượng (hàng serial) | Hộp Nhập mã quy cách, dòng Tổng; BE chặn nên không lưu được nếu lệch |
| 7 | **Serial không trùng trong một hàng** giữa mọi lệnh/phiếu/tồn đầu kỳ chưa xóa | Thử nhập lại một serial đã có: báo "Một số mã quy cách nhập đã tồn tại" kèm số phiếu đang giữ |
| 8 | **Cờ Hoàn thành / Từ chối của đơn ↔ tin Kho gửi** (mã `tinhTrangNhanHang`, `tinhTrangNhapKho`, `tinhTrangLapLenh`) ↔ **cột tình trạng bên Mua hàng** | Xem topic `jdx-topic.kho.inward_info` trên Kafka UI (lọc Key = mã tenant, Key Serde và Value Serde = String); tin mới nhất của đơn phải có đúng ba mã như bảng ở `nhapkho-luong.md` mục T2. Lưu ý: chưa kiểm chứng phía Mua hàng đọc được |
| 9 | **Số đơn mua đang hiển thị ở Kho** = số đơn đã Đẩy và chưa Thu hồi bên Mua hàng (trong tenant được nhận, trong khoảng ngày lọc, tối đa 2000) | Đếm bên Mua hàng ("Đã đồng bộ"); bên Kho đổi ô Thời gian cho đủ khoảng |
| 10 | **Hộp thư nhận ↔ bảng đơn tách trường**: mỗi đơn có đúng một dòng ở `kho_kafka_inbox` (khóa tenant + loại + id) và đúng một dòng ở `kho_kafka_purchase_orders` (khóa tenant + id) | Kỹ thuật kiểm bằng truy vấn DB; phiên bản hai nơi bằng nhau; đơn Thu hồi: inbox còn dòng (bia mộ), đơn `IsDeleted = true` |
| 11 | **Dòng tổng ở Tồn đầu kỳ** (cộng toàn bộ kết quả đã lọc) = tự cộng cột Số lượng / SL theo ĐVT chính của mọi phiếu đang lọc | Đặt bộ lọc, đổi số dòng/trang, cộng tay vài trang |

---

## 4. Kafka: nguồn tin, bảng lưu, thao tác, tin gửi đi

### 4.1 Chiều Mua hàng → Kho (nhận)

| Mục | Nội dung |
|---|---|
| Nguồn tin | Phần mềm **Mua hàng** (`source = MuaHangApi`) |
| Topic | `jdx-topic.muahang.purchase_order` (đơn mua và đề nghị trả lại hàng mua dùng chung, phân biệt bằng `loaiChungTu` = `don-mua-hang` / `de-nghi-tra-lai-hang`) |
| Nhóm đọc (consumer group) | `jdx-group.kho.muahang.purchase_order` (cố định; đổi thì đọc lại từ đầu) |
| Cách đọc | Đọc từ đầu (`earliest`), không tự xác nhận (`enable.auto.commit=false`), không tự tạo topic, khóa tin = `domainId` |
| Khi nào Mua hàng phát tin | Bấm Đẩy (đơn đã lập hoặc đã duyệt); đơn duyệt xong ở Quy trình thì tự Đẩy; bấm Thu hồi; chạy đẩy lại hàng loạt (republish); Outbox gửi lại tin lỗi. **Không** phát tin khi Sửa nhanh, Xóa, Hủy hay "đánh dấu hoàn thành giao hàng" bên Mua hàng |
| Kho lưu ở đâu (DB `Sasuco-Kho`) | `kho_kafka_inbox` (hộp thư: bản gốc + phiên bản, kể cả Thu hồi làm "bia mộ"); `kho_kafka_purchase_orders` (đơn tách trường); `kho_kafka_purchase_returns` (đề nghị tách trường). **Không ghi vào collection `kho_*` nào khác** |
| Thao tác ở Kho | Nhận Đẩy/Duyệt → ghi đè; Thu hồi → xóa mềm + đặt lại cờ + hủy tin chờ gửi; xem danh sách; Hoàn thành / Bỏ đánh dấu / Từ chối đơn; Hoàn thành / Bỏ đánh dấu đề nghị |
| Chưa làm | Tạo lệnh nhập kho từ đơn; tạo lệnh/phiếu xuất từ đề nghị; chặn Thu hồi khi đã có lệnh/phiếu; tệp bằng chứng từ chối (`canCu`). Quy ước dự án: Kafka mới **ghi nhận / đổi trạng thái và gửi tin**, chưa tạo lệnh/phiếu tự động; sẽ thảo luận lại khi tới lượt |

Nguồn: `Docs/Kafka/Nhan-don-mua-hang-giai-doan-1.md` mục 1, 3, 4; `Infrastructure/Kafka/PurchaseOrderConsumerBackground.cs:51-197`; `Services/Kafka/PurchaseOrderIngestService.cs`. `[ĐÃ XÁC MINH]`

### 4.2 Bảng ánh xạ tin ↔ bảng lưu ↔ cột hiển thị (đơn mua)

| Trường trong tin | Lưu ở | Hiển thị ở tab Đơn mua hàng |
|---|---|---|
| `id` | `ExternalId` (khóa) | (khóa nối) |
| `soDonHang` | `Code` | Số đơn hàng |
| `ngayDonHang`, `ngayGiaoHang` | `OrderDate`, `DeliveryDate` | Ngày đơn hàng, Ngày giao hàng |
| `nhaCungCap.ma / ten / nguoiLienHe / soDienThoai` | `Supplier.Code / Name / ContactName / Phone` | Mã nhà cung cấp, Tên nhà cung cấp, Người liên hệ, Số điện thoại |
| `donViDeNghi.ten` | `RequestingUnitName` | Đơn vị đề nghị mua |
| `dienGiai` | `Description` | Diễn giải |
| `nguoiTao`, `ngayTao` | `SourceCreatedBy`, `SourceCreatedAt` | Người tạo, Ngày tạo |
| `lines[].id, maHang, tenHang, dvtTen, soLuong` | `Lines[].ExternalLineId, ItemCode, ItemName, UnitName, Quantity` | Chi tiết hàng hóa: Mã hàng, Tên hàng, ĐVT, SL yêu cầu |
| `lines[].khoMa / khoTen` | `Lines[].WarehouseCode / Name` | Kho (thường trống) |
| `trangThai`, `laDonChuoi`, `loaiTien`, `tyGia`, `diaDiemGiaoHang`, đơn giá, thành tiền | Lưu đủ | **Chưa hiển thị** |

Nguồn: `Nhan-don-mua-hang-giai-doan-1.md` mục 6; `PurchaseOrderService.cs:34-62`. `[ĐÃ XÁC MINH]`

### 4.3 Chiều Kho → Mua hàng (gửi)

| Mục | Nội dung |
|---|---|
| Topic | `jdx-topic.kho.inward_info` (cấu hình `Kafka:InwardInfoTopic`) |
| Nguồn tin | KhoApi (`source = KhoApi`), khóa tin = mã tenant |
| Khi nào gửi | Sau khi Kho **đã lưu xong** thao tác Hoàn thành / Bỏ đánh dấu / Từ chối đơn, hoặc Hoàn thành / Bỏ đánh dấu đề nghị |
| Bảng lưu tạm | `kho_kafka_outbox` (hộp thư đi: mỗi chứng từ một dòng chờ gửi; dòng đã gửi tự xóa sau 3 ngày) |
| Nội dung đơn mua | `donHangId, soDonHang, laDonChuoi, phienBan, tinhTrangNhapKho(+Ten), tinhTrangNhanHang(+Ten), tinhTrangLapLenh(+Ten), lenhNhapKho[] (luôn rỗng), phieuNhapKho[] (luôn rỗng), tuChoi[]` (id, ngày UTC, họ tên người từ chối, lý do; không có căn cứ) |
| Nội dung đề nghị | `loaiChungTu, deNghiId, soDeNghi, phienBan, tinhTrangXuatKho(+Ten), tinhTrangLapLenh(+Ten), lenhXuatKho[], phieuXuatKho[]` (hai mảng luôn rỗng) |
| Cách gửi | Quét 0,5 giây; `acks=all`, idempotent; lỗi thử lại 2, 4, 8… tối đa 60 giây; chạy trong tiến trình nền chỉ khi `Kafka:Enabled = true` |

Nguồn: `InwardInfoMessageBuilder.cs:32-99`; `InwardInfoOutboxBackground.cs:15-130`; `KafkaOutboxRepository.cs:54,91`. `[ĐÃ XÁC MINH]`

---

## 5. Màn hình tham chiếu chéo trong chính nhóm

| Từ | Sang | Cơ chế |
|---|---|---|
| Tab Lệnh nhập kho (Hoàn thành) | Tab Nhập kho (phiếu mới) | Mở modal xem lệnh, số phiếu ở Tham chiếu; phiếu có `SourceOrderId/Code`. Danh sách phiếu: cột Tham chiếu hiện số lệnh |
| Tab Nhập kho (xóa phiếu) | Tab Lệnh nhập kho | Lệnh về Đang thực hiện (cần tải lại danh sách) |
| Tab Đơn mua hàng | Tab Lệnh nhập kho | **Chưa nối** (nút Lập lệnh báo đang phát triển; ô "Nhập số đơn mua hàng" chỉ là khung) |
| Form phiếu | Tab Lệnh nhập kho | **Chưa nối**: ô "Nhập số lệnh nhập kho" trong form phiếu là khung, danh sách luôn trống; phiếu từ lệnh chỉ sinh bằng nút Hoàn thành của lệnh |
| Form phiếu / Hộp Chọn chứng từ tham chiếu | Đơn mua, lệnh, phiếu | **Chưa nối** (luôn trống) |
| Trang Tồn đầu kỳ | Vật tư hàng hóa, Kho | Liên kết "Danh mục vật tư hàng hóa" ở thanh công cụ; nút **+** thêm nhanh hàng ngay trong form |
| Báo cáo | Màn xem phiếu | `INBOUND_RECEIPT_VIEW_PATH = '/hoat-dong-kho/nhap-kho'` với `?tab=nhap-kho&xem=<id>` mở tab mới (`kho-portal/features/bao-cao/constants/transferDiscrepancy.constants.tsx:20`) |
| Bàn làm việc | Lệnh nhập kho | Có thẻ số liệu "Lệnh nhập kho" (quá hạn, Chưa thực hiện, Đang thực hiện) ở `ban-lam-viec/pages/BanLamViecPage.tsx:33`. `[CHƯA XÁC MINH]` nguồn số liệu thật hay mẫu (đã tìm: chỉ xem dòng khai báo thẻ, không đọc phần tính) |


---

<!-- Nhóm: Xuất kho và giao hàng -->
# Xuất kho và giao hàng: liên kết giữa các màn hình và cách đối chiếu số liệu

File này trả lời: "Làm ở màn này thì số liệu chạy sang đâu? Phải thiết lập gì trước thì mới lập được lệnh/phiếu? Hai con số nào phải bằng nhau và tự kiểm bằng cách nào?".
Gồm: (1) bảng màn A tạo/đổi gì → màn/báo cáo B dùng lại ở đâu; (2) thứ tự thiết lập bắt buộc; (3) các cặp số liệu phải khớp và cách tự đối chiếu; (4) liên kết còn thiếu.
Nhãn: `[ĐÃ XÁC MINH]`, `[SUY RA]`, `[CHƯA XÁC MINH]`. Đường dẫn tính từ `kho-backend` hoặc `kho-portal`.

---

## 1. Màn A tạo/đổi gì → màn/báo cáo B dùng lại ở đâu

| # | Thao tác ở màn A | Dữ liệu được tạo/đổi | Màn/báo cáo B dùng lại | Nguồn |
|---|---|---|---|---|
| 1 | **Lưu phiếu xuất kho** (tab Xuất kho) | Dòng giảm trong **sổ tác động tồn kho** (mỗi dòng hàng, mỗi dòng quy cách một dòng sổ), cập nhật số dư theo (hàng, kho, lô, hạn, quy cách) | Cột Tồn kho ở **Vật tư hàng hóa**; báo cáo **Tổng hợp tồn kho**, **Chi tiết tồn kho**, **Thẻ kho**, **Tổng hợp nhập xuất tồn trên nhiều kho**, **Bảng kê chứng từ nhập xuất**, **Theo dõi tình hình xuất kho**, **Phân loại tồn kho theo tần suất bán ra**; kiểm kê; điều chuyển | `Services/OutboundReceipts/OutboundReceiptService.cs:272` (`_ledger.PostAsync`); `OutboundReceiptStock.cs:18-42`; danh sách báo cáo `Docs/Bao-cao/` `[ĐÃ XÁC MINH]` phần ghi sổ, `[SUY RA]` báo cáo nào đọc sổ từ tên báo cáo/Docs |
| 2 | **Hoàn thành lệnh xuất kho** | Tạo **phiếu xuất kho** cùng loại (Sales→Xuất kho bán hàng...), lệnh ghi `ReceiptId`/`ReceiptCode` và thêm Tham chiếu | Tab **Xuất kho** (phiếu mới, cột Tham chiếu có số lệnh); cột Tham chiếu và **Tình trạng vận chuyển** của lệnh | `OutboundOrderService.cs:258-300`; `OutboundOrderRules.cs:476-486` |
| 3 | **Xóa phiếu xuất sinh từ lệnh** | Hoàn tác sổ (trả tồn); lệnh về Đang thực hiện, xóa `ReceiptId` | Tab **Lệnh xuất kho** (trạng thái, nút Sửa/Hoàn thành mở lại), mọi báo cáo tồn | `OutboundOrderIntegration.cs:154-170` |
| 4 | **Tạo/sửa lệnh giao hàng** (Điều phối) | "Giữ chỗ" phiếu: phiếu mang `DeliveryOrderId`/`DeliveryOrderCode`, tăng phiên bản phiếu | Tab **Xuất kho**: cột Tham chiếu có số GHTVC; phiếu bị khóa sửa loại/kho/dòng hàng và chặn xóa | `DeliveryOrderService.cs:168-205`; `Services/OutboundReceipts/OutboundReceiptService.cs:304-305`; `OutboundReceiptIntegration.cs:42` |
| 5 | **Bắt đầu giao hàng / xử lý đơn** | Đổi **Tình trạng vận chuyển** của phiếu (Đang giao hàng, Giao hàng thành công, Giao hàng thất bại, Giao lại, Đã hủy) | Tab **Xuất kho** (cột Tình trạng vận chuyển + lọc); tab **Lệnh xuất kho** (cột cùng tên, tính từ phiếu) | `DeliveryOrderRules.cs:424-436, 489-557`; `OutboundOrderRules.cs:479` |
| 6 | **Bắt đầu / xong / hủy lệnh giao hàng** | Cập nhật xe: Sẵn sàng / Chưa sẵn sàng, số đơn đang thực hiện, Số lệnh thực hiện | Trang **Phương tiện vận chuyển**; ô chọn xe ở form Điều phối | `DeliveryOrderRules.cs:564-570`; `DeliveryOrderService.cs:379-390` |
| 7 | **Hoàn thành đơn có COD** | Thực thu, hình thức thanh toán, giờ hoàn tất | Danh sách lệnh giao hàng (cột Thu tiền COD, Số tiền thực thu, Tiền mặt, Chuyển khoản, Còn thiếu); báo cáo **Tổng hợp lệnh giao hàng**, **Chi tiết lệnh giao hàng** | `DeliveryOrderRules.cs:358-373, 489-516`; `Services/Reports/DeliveryOrderSummaryService.cs`, `DeliveryOrderDetailService.cs` |
| 8 | **Hoàn thành yêu cầu xuất kho** (tab Yêu cầu xuất kho) | Trạng thái lập lệnh/xuất kho của đề nghị trả hàng; gửi tin về Mua hàng qua Kafka | Ứng dụng **Mua hàng** (đồng bộ ngược); không tạo lệnh/phiếu | Docs `Xuat-kho.md` mục 2b; `Controllers/Business/PurchaseReturnsController.cs:32-37` |
| 9 | Mọi thao tác Thêm/Sửa/Xóa/Hoàn thành/Xác nhận... | Bản ghi **Nhật ký truy cập** (`kho_audit_logs`) | Hộp Nhật ký ở lệnh, phiếu, lệnh giao hàng | `OutboundOrderService.cs:199, 291-298`; `OutboundReceiptService.cs:393` |
| 10 | **Xóa/ngừng danh mục** (Kho, Khách hàng, Nhà cung cấp, Nhân viên, Vật tư hàng hóa, Phương tiện, Đơn vị tính) | Bị **chặn** nếu đã có lệnh/phiếu/lệnh giao hàng dùng | Màn danh mục tương ứng ("Xem phát sinh" liệt kê chứng từ) | Docs `Lenh-xuat-kho.md` mục 17 (`OutboundOrderReferenceProvider`, `...WarehouseLookup`, `...ObjectUsageLookup`), `Phieu-xuat-kho.md` mục 10, `Giao-hang.md` mục 4.4 (`VehicleUsageGuard`, `DeliveryOrderWarehouseLookup`, `DeliveryOrderObjectUsageLookup`). `[ĐÃ XÁC MINH]` có các lớp trong `Services/*/…Integration.cs`; `[CHƯA XÁC MINH]` từng thông báo chặn của danh mục (thuộc nhóm danh mục) |
| 11 | **Sửa giảm/xóa phiếu nhập hoặc tồn đầu kỳ** đã bị phiếu xuất dùng | Bị chặn | Màn Nhập kho, Tồn đầu kỳ | `MessageResources.Kho.cs:172` (`KHO_STOCK_REVERSE_NOT_ALLOWED`) |
| 12 | **Đóng băng kho do phiếu kiểm kê** | Chặn mọi xuất của cặp (hàng, kho) | Phiếu xuất, lệnh Hoàn thành | `MessageResources.Kho.cs:471` (`KHO_STOCK_FROZEN_NOT_ALLOWED`) |
| 13 | Lệnh **lắp ráp / tháo dỡ** | Sinh phiếu xuất linh kiện (loại Xuất khác), dòng phiếu có `sourceLineNo` | Tab Xuất kho | Docs `Phieu-xuat-kho.md` cuối file; `MessageResources.Kho.cs:345-347, 372-374` (thuộc nhóm khác) |

**Chiều chưa có (nét đứt)**: đơn đặt hàng → lệnh xuất; yêu cầu xuất kho → lệnh xuất; phiếu xuất → chứng từ bán hàng/hóa đơn; lệnh giao hàng qua đơn vị vận chuyển; nguồn phiếu cho 3 loại lập lệnh giao hàng đầu (đơn đặt hàng, lệnh xuất, phiếu giao theo đơn). Xem `xuatkho-lech.md`.

---

## 2. Thứ tự thiết lập bắt buộc

Dựa trên các ô bắt buộc và kiểm tra thật trong code. Làm đủ từ trên xuống thì mới lập được chứng từ.

| Bước | Thiết lập | Vì sao bắt buộc (khóa ngoại/ô bắt buộc) | Nguồn |
|---|---|---|---|
| 1 | **Cơ cấu tổ chức / Chi nhánh** | Kho thuộc chi nhánh; phiếu xuất lấy chi nhánh cao nhất của kho; "Đơn vị" của phiếu chọn từ cây đơn vị | `OutboundOrderRules.cs:448-451`; Docs `Phieu-xuat-kho.md` mục 2 |
| 2 | **Kho** (trạng thái Đang hoạt động) | "Kho xuất" là ô bắt buộc của lệnh; kho ngừng bị từ chối: "Kho xuất không hợp lệ (bắt buộc và phải đang hoạt động)" | `OutboundOrderRules.cs:113-115`; `MessageResources.Kho.cs:258` |
| 3 | **Đơn vị tính** | Mỗi dòng hàng phải có ĐVT là đơn vị chính hoặc chuyển đổi của hàng | `OutboundOrderRules.cs:174`; `MessageResources.Kho.cs:267` |
| 4 | **Nhóm vật tư hàng hóa → Vật tư hàng hóa** (đang sử dụng; hàng Combo nếu dùng combo; hàng tính chất **Thành phẩm** nếu dùng Mã sản phẩm; mã quy cách nếu có) | Hàng phải "đang sử dụng"; Combo chỉ ở dòng combo; Mã sản phẩm phải là Thành phẩm | `OutboundOrderRules.cs:170, 186`; `MessageResources.Kho.cs:239, 266, 272` |
| 5 | **Khách hàng / Nhà cung cấp / Nhân viên** | "Mã đối tượng" thuộc danh sách theo loại; Người thực hiện, Người liên quan, Nhân viên bán hàng phải đang làm việc | `OutboundOrderRules.cs:55-62, 108-134`; `MessageResources.Kho.cs:257, 259-261` |
| 6 | **Có tồn**: Tồn đầu kỳ hoặc Phiếu nhập kho (hoặc điều chuyển, kiểm kê) với **ngày chứng từ không muộn hơn ngày xuất** | Xuất chỉ được khi tồn theo dòng thời gian đủ | `OutboundReceiptStock.cs:45-46`; `StockLedger.cs:127` |
| 7 | **Phương tiện vận chuyển** (trạng thái Đang sử dụng; khai báo Trọng tải nếu muốn hạn mức khác mặc định) | "Mã phương tiện" bắt buộc ở lệnh giao hàng; xe ngừng bị từ chối | `DeliveryOrderRules.cs:207`; `MessageResources.Kho.cs:382-383` |
| 8 | **Nhân viên** làm người giao hàng/người liên quan (còn làm việc) | Người giao hàng bắt buộc | `DeliveryOrderRules.cs:209-210`; `MessageResources.Kho.cs:384-386` |
| 9 | Lập **Lệnh xuất kho** (tùy chọn) → **Phiếu xuất kho** | Phiếu có thể lập tay không cần lệnh | `OutboundReceiptService.cs:235-290` |
| 10 | **Điều phối giao hàng**: cần ít nhất 1 phiếu xuất của đúng kho xuất đã chọn, tình trạng vận chuyển cho phép, chưa nằm trong lệnh khác | Không có phiếu thì không tạo được lệnh | `DeliveryReceiptSources.cs:50-62`; `DeliveryOrderRules.cs:264-290` |

Hệ quả: nếu chưa làm bước 6 thì **mọi** phiếu xuất sẽ bị báo vượt tồn. Nếu chưa có phiếu xuất thì trang Giao hàng tự vận chuyển không chọn được gì.

---

## 3. Các cặp số liệu phải khớp và cách tự đối chiếu

| # | Cặp số liệu | Quan hệ phải đúng | Cách tự đối chiếu (từng bước) |
|---|---|---|---|
| K1 | Phiếu xuất ↔ Thẻ kho | Tổng SL chính của các dòng hàng của phiếu (không tính dòng combo) = số xuất của chứng từ đó trên **Thẻ kho** cùng hàng, kho, lô | (1) Mở phiếu PXK…, ghi SL từng dòng, nhớ quy đổi ĐVT chính. (2) Mở báo cáo Thẻ kho, chọn hàng và kho, tìm dòng chứng từ PXK…; (3) so cột Xuất. Với combo phải cộng cả hàng con |
| K2 | Lệnh xuất ↔ Phiếu sinh ra | Σ SL thực xuất (dòng hàng có SL > 0, kể cả hàng con combo) của lệnh = Σ SL xuất các dòng hàng của phiếu | (1) Mở lệnh Hoàn thành, xem Tham chiếu để biết số phiếu; (2) so từng dòng. Lệnh sửa sau thì phiếu **không** tự đổi (phiếu sinh từ lệnh vẫn sửa được) nên có thể lệch |
| K3 | Tồn trước − xuất = tồn sau | Tồn lô sau khi lưu phiếu = tồn lô trước − SL chính phiếu | Xem hộp Số lô (cột Số lượng tồn) trước và sau khi lưu; hoặc báo cáo Chi tiết tồn kho theo số lô hạn dùng |
| K4 | Tổng hợp tồn ↔ Chi tiết tồn | Tồn cuối kỳ của hàng ở **Tổng hợp tồn kho** = Σ tồn các lô ở **Chi tiết tồn kho** = số dư trên Thẻ kho | So 3 báo cáo cùng kỳ, cùng kho |
| K5 | Tình trạng vận chuyển: lệnh xuất ↔ phiếu ↔ đơn giao | Cột của lệnh xuất = cột của phiếu sinh ra = tình trạng của đơn trong lệnh giao hàng đang giữ phiếu | Mở phiếu, ghi tình trạng; mở lệnh xuất liên quan (cùng giá trị); mở lệnh GHTVC theo Tham chiếu, xem biểu tượng tình trạng của đơn |
| K6 | Tham chiếu hai chiều | Số lệnh ở Tham chiếu của phiếu ⇔ số phiếu ở Tham chiếu của lệnh; số GHTVC ở phiếu ⇔ phiếu nằm trong lệnh giao hàng | So Tham chiếu hai bên. Phiếu của đơn **Đã hủy** được nhả nên có thể không còn số GHTVC (đúng quy tắc) |
| K7 | Tổng COD ↔ từng đơn | Thu tiền COD của lệnh = Σ COD các đơn bật COD (kể cả đơn đã hủy) | Mở lệnh, cộng COD các đơn |
| K8 | Thực thu = Tiền mặt + Chuyển khoản | Số tiền thực thu = Tiền mặt + Chuyển khoản (chỉ đơn thành công có COD) | Bật cột Tiền mặt, Chuyển khoản trong Thiết lập bảng |
| K9 | Còn thiếu | Còn thiếu = max(0, Thu tiền COD − Số tiền thực thu) | Tính tay từ 2 cột; so hàng Tổng cộng với báo cáo **Tổng hợp lệnh giao hàng** |
| K10 | Đã hoàn tất/Tổng đơn | Số đơn cuối (thành công + đã hủy) / tổng đơn; bằng nhau thì lệnh phải là Hoàn thành | Đếm biểu tượng ✔ và ✖ trên màn xem lệnh |
| K11 | Hàng Tổng cộng danh sách ↔ báo cáo | Tổng 5 cột tiền trên **toàn bộ kết quả sau lọc** = số liệu cùng bộ lọc của báo cáo Tổng hợp lệnh giao hàng | Đặt cùng khoảng ngày; so |
| K12 | Xe ↔ lệnh | Xe "Chưa sẵn sàng" ⇔ có lệnh Đang vận chuyển; "Số lệnh thực hiện" = số lệnh Đang vận chuyển + Hoàn thành + Đã hủy của xe | Lọc danh sách lệnh theo Mã phương tiện, đếm theo trạng thái |

Lưu ý khi đối chiếu K1/K4: **sổ tồn tính theo Ngày xuất kho (phần ngày)**, không theo giờ tạo; phiếu sinh từ lệnh mang **Ngày lập lệnh**. `[ĐÃ XÁC MINH]` (`OutboundOrderService.cs:266`, `OutboundReceiptStock.cs:45-46`).

**Điểm dễ lệch cần cảnh giác** (xem thêm `xuatkho-lech.md`):
- Dòng **Tổng** của phiếu/lệnh bỏ hàng con combo nên **không** bằng số tồn đã trừ khi có combo (C3/C4 ở `xuatkho-cong-thuc.md`).
- Sửa phiếu sinh từ lệnh không đổi lệnh (K2).
- Lệnh giao hàng cũ chụp địa chỉ/đối tượng lúc lập (sửa phiếu sau không tự đổi vào đơn) `[SUY RA]`.

---

## 4. Liên kết còn thiếu / chưa nối

| Liên kết dự kiến | Trạng thái |
|---|---|
| Đơn đặt hàng (Bán hàng) → ô "Nhập số đơn đặt hàng" ở lệnh xuất loại 1 | Chỉ khung, chưa nối (`OutboundOrderForm.tsx:371`) |
| Yêu cầu xuất kho → Lệnh xuất kho (nút Lập lệnh xuất kho) | Chỉ báo "đang phát triển" |
| Ô "Nhập số lệnh xuất kho" ở phiếu xuất → lấy dòng từ lệnh | Chỉ khung (`OutboundReceiptForm.tsx:385`) |
| Phiếu xuất → Chọn chứng từ tham chiếu (34 loại) | Khung, danh sách luôn trống |
| Lệnh giao hàng loại "Lập từ đơn đặt hàng / Lập từ lệnh xuất kho / Lập từ phiếu xuất kho (giao theo đơn)" | Chưa có nguồn (`DeliveryReceiptSources.cs`, `EmptyDeliveryReceiptSource`) |
| Giao hàng qua đơn vị vận chuyển | Chỉ giao diện/dữ liệu mẫu |
| Đơn mua hàng / Đơn đặt hàng / Mã công trình / Đối tượng THCP ở dòng hàng | Chỉ giao diện, không lưu |
| Liên kết tài khoản đăng nhập ↔ nhân viên (để ép quyền Người giao hàng) | Chưa có |
| Đính kèm file ở lệnh, phiếu, đơn giao | Chưa có (chưa có chỗ lưu file được duyệt) |

*Chưa kiểm render Mermaid (file này không có sơ đồ).*


---

<!-- Nhóm: Điều chuyển, kiểm kê, lắp ráp, sổ tồn kho -->
# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: liên kết giữa các màn, thứ tự thiết lập, số liệu phải khớp

**File này trả lời câu hỏi**: làm gì ở màn này thì ảnh hưởng gì ở màn/báo cáo khác; phải thiết lập những gì trước khi làm được nghiệp vụ; những cặp số liệu nào luôn phải khớp và tự đối chiếu bằng cách nào.
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Đường dẫn BE tính từ `kho-backend/`, FE từ `kho-portal/`. Mã màn M1-M16 xem `dckklr-man-hinh.md`.

---

## 1. Màn A tạo/đổi gì → màn/báo cáo B dùng lại ở đâu

| Màn A (hành động) | Tạo hoặc đổi cái gì | Màn / báo cáo B dùng lại | Cách thấy ở B | Nguồn |
|---|---|---|---|---|
| Phiếu điều chuyển (M4) Lưu | Dòng sổ **xuất** (âm) ở kho xuất, dòng **nhập** (dương) ở kho nhập; cập nhật số dư | Cột **Số lượng tồn** của Vật tư hàng hóa; báo cáo tồn kho, Thẻ kho; "tồn còn lại của lô" khi chọn lô ở Xuất kho/Điều chuyển | Số dư kho xuất giảm, kho nhập tăng ngay | `TransferReceiptPostings.cs:34-76`; `StockLedger.cs:238-240` |
| Phiếu điều chuyển (M4) Sửa thực nhận | Chỉ phần biến động ròng ở kho nhập; tính lại Tình trạng | Cột Tình trạng thực hiện (M3), bộ lọc tình trạng | Chờ nhập kho / Nhập một phần / Đã nhập đủ | `TransferReceiptRules.cs:506-513` |
| Xử lý chênh lệch (M5) | Sinh phiếu **Nhập kho xử lý chênh lệch** (loại 5 trong bộ lọc Loại phiếu, giá trị số 4), gắn tham chiếu hai chiều; khóa sửa/xóa phiếu điều chuyển | Màn **Nhập kho → tab Nhập kho** (cột Loại phiếu, cột "Phiếu điều chuyển", Tham chiếu); cột Tham chiếu của phiếu điều chuyển | Số `PNK…` hiện ở cả hai bên | `TransferReceiptService.cs:451-465`; Docs `Phieu-dieu-chuyen.md` mục 11.6 |
| Xóa phiếu Nhập xử lý chênh lệch (màn Nhập kho) | Dòng điều chuyển về "Chưa xử lý"; tăng phiên bản phiếu điều chuyển; nhật ký ghi "Sửa" | Màn xem phiếu điều chuyển (M5): nút Xử lý chênh lệch hiện lại | Mở khóa sửa/xóa | `TransferReceiptIntegration.cs` (hook, thử tối đa 5 lần) |
| Điều chuyển nhiều kho (M7) | như phiếu điều chuyển nhưng kho theo từng dòng; chặn xóa kho/chi nhánh đã dùng | Danh mục Kho, Chi nhánh | Không xóa được kho đã dùng | `TransferReceiptIntegration.cs:154-180` |
| Phiếu điều chuyển (M4) | Hàng, kho, phương tiện, nhân viên đã dùng thì bị chặn xóa | Danh mục Hàng hóa, Kho, Phương tiện, Nhân viên | `KHO_VEHICLE_IN_USE` "Không thể xóa vì phương tiện đã phát sinh nghiệp vụ" | `Services/Vehicles/VehicleUsageGuard.cs`; `MessageResources.Kho.cs:31` |
| Yêu cầu kiểm kê (M9) bấm **Kiểm kê** | Sinh phiếu kiểm kê, ghi `RequestId/RequestCode` vào phiếu; yêu cầu → Đang thực hiện | Tab Kiểm kê (M10): cột Tham chiếu hiện số yêu cầu đầu tiên; ô Tham chiếu của phiếu | `YCKK…` ở Tham chiếu phiếu | `StocktakeRequestService.cs:221-240`; Docs `Yeu-cau-kiem-ke.md` mục 7 |
| Phiếu kiểm kê (M10/M11): Bắt đầu / Hoàn thành / Cập nhật tình trạng / Xóa | Gọi đồng bộ ngược trạng thái yêu cầu | Tab Yêu cầu kiểm kê (cột Trạng thái, Tham chiếu) | Yêu cầu tự đổi trạng thái | `StocktakeRequestRules.cs:205-222` |
| Phiếu kiểm kê: **Đóng băng hàng hóa** | Tập khóa các cặp (hàng, kho) trong phiếu (cờ `Frozen`) | Mọi nơi ghi sổ: Nhập kho, Xuất kho, Điều chuyển (một kho, nhiều kho), phiếu Nhập khác/Xuất khác của Lắp ráp-Tháo dỡ; **không** chặn Tồn đầu kỳ, **không** chặn Giao hàng | Báo `KHO_STOCK_FROZEN_NOT_ALLOWED` | `StockLedger.cs:107,152-157`; `StocktakeIntegration.cs:91-123` |
| Phiếu kiểm kê: Lập phiếu nhập / xuất | Dựng bản nháp Nhập khác/Xuất khác, tham chiếu phiếu kiểm kê | Màn **Nhập kho** và **Xuất kho** (form mở sẵn); sau khi lưu: sổ tồn | Tồn đổi; phiếu kiểm kê có `References`, tích Đã xử lý | `StocktakeService.cs:415`; `StocktakeBook.cs:192-219`; `InboundReceiptPostings.cs:46`, `OutboundReceiptStock.cs:46` (truyền `StocktakeId`) |
| Phiếu Nhập/Xuất kho từ kiểm kê bị sửa/xóa | Đồng bộ lại danh sách phiếu xử lý và "Đã xử lý" của phiếu kiểm kê | Phiếu kiểm kê (cột Đã xử lý, Tham chiếu) | Tích/bỏ tích | `StocktakeIntegration.cs` (`IStocktakeReceiptLink`) |
| Phiếu kiểm kê (M10) | Hàng, kho, nhân viên (thành viên) đã dùng thì bị chặn xóa | Danh mục Hàng hóa (cũng chặn đổi tính chất/ĐVT), Kho, Chi nhánh, Nhân viên | | `StocktakeIntegration.cs:15-62` |
| Lệnh lắp ráp / tháo dỡ (M14/M15) | **Không đổi tồn**; chỉ lưu kế hoạch (kho, thành phẩm, linh kiện) | Hàng hóa (đang dùng làm thành phẩm/linh kiện thì không xóa, không đổi tính chất, không bỏ/đổi đơn vị); Kho (không xóa) | | `AssemblyOrderIntegration.cs:80-117` |
| Lập phiếu xuất khác từ lệnh | Sinh bản nháp (kho xuất, diễn giải, tham chiếu `AssemblyOrder`/`DisassemblyOrder`, dòng còn thiếu có `sourceLineNo`); sau Lưu: ghi sổ trừ | Xuất kho (phiếu loại Xuất khác); lệnh tính lại "Số lượng đã xuất" | Tồn linh kiện giảm; cột Phiếu xuất kho của lệnh | `AssemblyOrderRules.cs:419-420,371-380` |
| Lập phiếu nhập khác từ lệnh | Tương tự, ghi sổ cộng | Nhập kho (phiếu loại Nhập khác); lệnh tính lại "Số lượng đã nhập" | Tồn thành phẩm tăng; cột Phiếu nhập kho | `AssemblyOrderRules.cs:424-428` |
| Hàng hóa → tab **Định mức nguyên vật liệu** | Cấp danh sách linh kiện và số lượng định mức | Form Lệnh lắp ráp/tháo dỡ (tự điền linh kiện/thành phẩm tháo dỡ) | Hàng thành phẩm có định mức thì bảng tự điền | FE `assemblyOrderForm.ts:98-132` |
| Tồn đầu kỳ / Nhập kho / Xuất kho (nhóm khác) | Ghi sổ qua cùng `IStockLedger` | Điều chuyển (tồn để chọn), Kiểm kê (số sổ sách), mọi báo cáo | Số sổ sách, tồn khả dụng | `StockLedger.cs:44-60` |
| Mọi chứng từ làm đổi tồn | Dòng sổ + số dư | **Báo cáo tồn kho / Thẻ kho / Tổng hợp tồn / Nhập xuất tồn** (nhóm báo cáo) | Số cuối kỳ theo sổ | `Services/Reports/StockCardService.cs`, `InventorySummaryService.cs`, `InventoryFlowService.cs` (đều dùng `StockMovementRepository`/`StockBalanceRepository`) |

## 2. Thứ tự thiết lập bắt buộc

Thứ tự này dựa trên ô bắt buộc/kiểm tra thật trong code (không phải khuyến nghị chung).

### 2.1 Chuẩn bị chung (trước mọi nghiệp vụ trong nhóm)

| Bước | Thiết lập | Vì sao bắt buộc | Nguồn |
|---|---|---|---|
| 1 | **Đơn vị tính** (và tỷ lệ chuyển đổi nếu hàng có nhiều đơn vị) | Dòng hàng phải chọn ĐVT là "đơn vị chính hoặc đơn vị chuyển đổi của hàng"; sai báo `…_UNIT_INVALID` | `MessageResources.Kho.cs:297,331` |
| 2 | **Chi nhánh** (cây) | Phiếu kiểm kê bắt buộc có chi nhánh; kho phải thuộc chi nhánh đã chọn | `MessageResources.Kho.cs:421,425` |
| 3 | **Kho** (trạng thái còn hoạt động, gắn chi nhánh) | Điều chuyển, kiểm kê, lắp ráp chỉ chọn kho còn hoạt động; yêu cầu kiểm kê chọn **một** kho | `MessageResources.Kho.cs:292,326,424` |
| 4 | **Hàng hóa** (đang sử dụng; Combo không dùng được làm linh kiện, kiểm kê) | `…_ITEM_INVALID` nếu ngừng sử dụng | `MessageResources.Kho.cs:296,330,431` |
| 5 | **Tồn kho** có sẵn: **Tồn đầu kỳ** hoặc **Phiếu nhập kho** | Điều chuyển, Xuất, Lắp ráp (phiếu xuất linh kiện) cần tồn đủ ở kho xuất theo kho/lô/hạn/quy cách; kiểm kê có số sổ sách > 0 mới có hàng vào phiếu ("Tất cả VTHH") | `StockLogic.cs:44-53`; `StocktakeBook.cs:126` |

### 2.2 Riêng từng nghiệp vụ

| Nghiệp vụ | Thiết lập thêm | Ghi chú |
|---|---|---|
| Điều chuyển | Người yêu cầu/người vận chuyển (Nhân viên đang làm việc), Bộ phận yêu cầu (Cơ cấu tổ chức), Phương tiện (Phương tiện vận chuyển còn sử dụng) | **Không bắt buộc**; chọn thì phải hợp lệ (`KHO_TRANSFER_EMPLOYEE_INVALID` v.v.). Bắt buộc: Số phiếu, Ngày điều chuyển, Kho xuất, Kho nhập, ≥ 1 dòng hàng. |
| Điều chuyển nhiều kho | Chi nhánh (không bắt buộc) | Kho trên mỗi dòng bắt buộc |
| Kiểm kê (theo nhóm) | **Nhóm vật tư hàng hóa** | Nhóm không gồm nhóm con; nhóm không có hàng vẫn tạo được phiếu rỗng |
| Kiểm kê (chi tiết theo lô / quy cách) | Hàng có **quản lý lô** hoặc có **mã quy cách** | Loại 1: hàng không có lô sẽ không hiện; loại 2: hàng không có mã quy cách không hiện (BF) |
| Kiểm kê (thành viên) | Nhân viên | Vị trí công việc luôn trống vì danh mục nhân viên chưa có trường này |
| Lắp ráp | Hàng có **tính chất Thành phẩm**; **Định mức nguyên vật liệu** (không bắt buộc nhưng muốn Lập phiếu xuất phải có ≥ 1 linh kiện) | `KHO_ASSEMBLY_PRODUCT_INVALID`; `KHO_ASSEMBLY_NO_COMPONENT_NOT_ALLOWED` |
| Tháo dỡ | Hàng có tính chất **Hàng hóa hoặc Thành phẩm** để tháo; định mức nếu muốn tự điền | `KHO_DISASSEMBLY_GOODS_INVALID` |
| Lập phiếu nhập từ lệnh | Phải **có ít nhất một phiếu xuất** trước | `KHO_ASSEMBLY_NO_ISSUE_NOT_ALLOWED` |
| Xử lý chênh lệch điều chuyển | Kho đã chọn và hàng phải còn sử dụng | Nếu kho/hàng đã ngừng, phiếu nhập báo lỗi (không ép): `KHO_RECEIPT_WAREHOUSE_INVALID`/`KHO_RECEIPT_ITEM_INVALID` (Docs mục 11.7) |

Không thiết lập được theo kiểu "bật tắt" thì không phải ô bắt buộc: phân quyền **chưa có hiệu lực** nên không cần cấp quyền cho nhóm này trước khi dùng (`KhoPermissionAttribute.cs:22-25`).

## 3. Các cặp số liệu phải khớp và cách tự đối chiếu

| # | Cặp số liệu | Phải khớp khi | Cách tự đối chiếu (bằng tay, không cần kỹ thuật) | Nguồn |
|---|---|---|---|---|
| 1 | Tổng tồn hai kho của một hàng **trước** và **sau** điều chuyển | Đã xử lý hết chênh lệch (hoặc chưa xử lý: cộng thêm chênh lệch "đường đi") | Ghi tồn hàng X ở Kho A, Kho B trước khi làm phiếu. Sau xử lý chênh lệch xong: A + B phải bằng tổng cũ. Chưa xử lý thì A + B + chênh lệch trên phiếu bằng tổng cũ. | `TransferReceiptPostings.cs:34-76` |
| 2 | **SL điều chuyển** của phiếu = số giảm ở kho xuất; **SL thực nhận** = số tăng ở kho nhập | Luôn | Mở Thẻ kho của hàng ở hai kho trong ngày điều chuyển, thấy đúng dòng −SL điều chuyển và +SL thực nhận | `TransferReceiptPostings.cs` |
| 3 | SL của phiếu Nhập kho xử lý chênh lệch = Chênh lệch dòng điều chuyển (theo ĐVT chính) | Luôn | So cột "SL chênh lệch" trong hộp Xử lý chênh lệch với cột SL nhập của PNK; ngày PNK = Ngày điều chuyển | `TransferReceiptService.cs:451` |
| 4 | **Số dư (bảng tính sẵn)** = tổng dòng sổ **Hiệu lực** của cùng khóa | Luôn (cơ chế đảm bảo) | Chưa có công cụ tính lại trong sản phẩm. Cách gần đúng: báo cáo **Thẻ kho** có số tồn cuối; so với cột **Số lượng tồn** ở Vật tư hàng hóa (tổng mọi kho). Lệch = báo người giữ source. | Docs `So-tac-dong-ton-kho.md` mục 8 "Chưa làm" |
| 5 | Cột Số lượng tồn (Vật tư hàng hóa) = tổng tồn mọi kho/lô/quy cách trong báo cáo tồn | Luôn | Cộng các dòng kho của hàng trong báo cáo Tổng hợp tồn kho | `StockLedger.cs:238-240` |
| 6 | Kiểm kê: **Theo sổ sách** (đến ngày D) = tồn của hàng theo Thẻ kho / báo cáo tồn tại **cuối ngày D** ở các kho của phiếu | Khi bấm Làm mới/Lấy lại số tồn | Chạy Thẻ kho hàng đó, kho đó, đến D: số cuối kỳ bằng cột Theo sổ sách | `StocktakeBook.cs`; `StockRepositories.cs:105` |
| 7 | Kiểm kê: **Σ chênh lệch dương** (đã gộp theo mã hàng) = tổng SL phiếu Nhập khác; **Σ |chênh lệch âm|** = tổng SL phiếu Xuất khác | Khi đã lập đủ phiếu | So tổng SL trên phiếu `PNK`/`PXK` tham chiếu `PKK…` với tổng chênh lệch dương/âm theo hàng | `StocktakeBook.cs:219` |
| 8 | Sau khi lập phiếu xử lý: **tồn sổ = số đếm thực tế** của dòng | Khi đã lập và lưu đủ phiếu | Báo cáo tồn đến ngày lập phiếu nhập/xuất phải bằng cột Theo kiểm kê (lưu ý đơn vị: ĐVT chính) | Luồng 3 |
| 9 | Lệnh: **Số lượng đã xuất** (hàng X) = Σ SL (ĐVT chính) các dòng phiếu Xuất khác có tham chiếu lệnh và mã hàng X (đã phân bổ theo dòng) | Luôn (tính lúc đọc) | Mở từng phiếu `PXK` trong cột "Phiếu xuất kho" của lệnh, cộng SL ĐVT chính hàng X | `AssemblyOrderRules.cs:335-380` |
| 10 | Lệnh lắp ráp: **tồn linh kiện giảm** = Σ đã xuất; **tồn thành phẩm tăng** = Σ đã nhập | Khi phiếu chưa bị sửa lệch | Thẻ kho linh kiện/thành phẩm | Luồng 5 |
| 11 | Phiếu kiểm kê: **Đã xử lý** = có đủ phiếu theo hướng cần | Luôn (tự tính khi đã có phiếu) | Cột Tham chiếu liệt kê phiếu nhập/xuất; ô Đã xử lý tích khi đủ | `StocktakeRules.cs:208-213` |
| 12 | Yêu cầu kiểm kê ↔ Phiếu kiểm kê: trạng thái đồng bộ | Luôn (tự đồng bộ) | Yêu cầu Hoàn thành ⇔ phiếu Hoàn thành kiểm kê (trừ yêu cầu Hoàn thành tay) | `StocktakeRequestRules.cs:205-222` |

## 4. Những chỗ liên kết chưa làm hoặc chưa nối

- Ô "Nhập số yêu cầu" / "Nhập số đơn đặt hàng" trên form điều chuyển và cột Số yêu cầu / Số đơn hàng của dòng hàng: **chỉ có khung**, không chọn được, không lưu (chưa có nguồn từ ứng dụng khác).
- Tab **Yêu cầu điều chuyển** không có API: nó chưa nối với bất kỳ phiếu điều chuyển nào.
- Chip tham chiếu phiếu nhập/xuất ở phiếu kiểm kê **chưa bấm mở được** phiếu đó (chưa có đường dẫn trực tiếp tới một phiếu).
- Làm mới chéo trang: sau khi Xử lý chênh lệch ở Điều chuyển, danh sách Nhập kho chỉ tải lại khi mở trang (hai route riêng, không có báo chéo trang) (Docs `Phieu-dieu-chuyen.md` mục 12.3).
- Chưa có màn "Lịch sử tác động của hàng" (kiểu Thẻ kho) riêng trong nhóm này; người dùng xem qua báo cáo Thẻ kho.
- Giao hàng không đi qua sổ tác động (không có trong danh sách dùng `IStockLedger`) `[ĐÃ XÁC MINH]` bằng Grep `IStockLedger` trong `KhoApi/Services` (chỉ Inbound, Outbound, OpeningStock, Transfer, Stock).

*Chưa kiểm render Mermaid: file này không chứa sơ đồ.*


---

<!-- Nhóm: Báo cáo, Tổng quan, Bàn làm việc -->
# Liên kết giữa Báo cáo, Tổng quan, Bàn làm việc và các màn khác

File này trả lời các câu hỏi: màn nào tạo ra dữ liệu mà báo cáo và Tổng quan đọc; phải thiết lập gì trước thì báo cáo mới có số; những cặp số nào phải khớp nhau và cách tự kiểm.
Nguồn: code BE `kho-backend/KhoApi` (Services/Reports, Services/Dashboard, Infrastructure/MongoDb), FE `kho-portal/features`, tài liệu `Docs/Bao-cao/*`, `Docs/So-tac-dong-ton-kho.md`, `Docs/Tong-quan.md`. Nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, 09/11/2026.
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[THEO TÀI LIỆU]`; `[SUY RA]`; `[CHƯA XÁC MINH]`.

Nguyên tắc nền: báo cáo kho **không có dữ liệu riêng**. Mọi số lượng đến từ hai nguồn: (1) **sổ tác động tồn kho** (`kho_stock_movements`: mỗi lần nhập, xuất, điều chuyển, tồn đầu kỳ ghi một hoặc nhiều dòng cộng/trừ); (2) **số dư tồn** (`kho_stock_balances`: tồn hiện tại theo hàng, kho, lô, hạn, quy cách). Các báo cáo Tổng hợp, Chi tiết, Thẻ kho, Nhập xuất tồn đọc sổ; trang Tổng quan đọc số dư. Báo cáo lệnh giao hàng và đối chiếu điều chuyển đọc trực tiếp chứng từ (lệnh giao hàng, phiếu điều chuyển). [ĐÃ XÁC MINH cho Tổng quan: `Services/Dashboard/DashboardService.cs:29-31, 55`; THEO TÀI LIỆU cho các báo cáo: `Docs/Bao-cao/Tong-hop-ton-kho.md` đầu trang]

---

## 1. Màn A tạo hoặc đổi gì, báo cáo/màn B dùng lại ở đâu

| Màn A (nhập liệu) | Tạo hoặc đổi | Màn/báo cáo B dùng lại | Dùng ở chỗ nào |
|---|---|---|---|
| Kho (danh mục) | Mã kho, tên kho, trạng thái (đang/ngừng hoạt động), xóa mềm | Mọi báo cáo kho; Tổng quan cột "Kho" | Ô chọn kho trong hộp "Chọn tham số"; cột Mã kho, Tên kho. Kho ngừng hoạt động vẫn chọn được; kho đã xóa bị bỏ khỏi tham số đã lưu (cảnh báo nếu không còn kho nào) và để trống tên ở Tổng quan |
| Nhóm vật tư hàng hóa | Cây nhóm, hàng gắn nhóm | Mọi báo cáo có ô "Nhóm VTHH" | Lọc danh sách hàng (nhóm gắn trực tiếp); cột Nhóm VTHH (nối bằng "; ") |
| Đơn vị tính / quy đổi | ĐVT chính, hệ số quy đổi | Báo cáo theo mã quy cách, nhiều tiêu chí, Bảng kê (chi tiết theo hàng hóa) | Cột ĐVT, cột "theo ĐVT chính". Ô "Đơn vị tính" của hộp tham số chỉ nhận "Đơn vị tính chính" |
| Hàng hóa | Mã, tên, mô tả, loại (có Combo), trạng thái (đang/ngừng sử dụng), tồn tối thiểu `MinStock`, tồn tối đa `MaxStock`, nguồn gốc, mã quy cách, lô/hạn | Mọi báo cáo; Tổng quan thẻ 1, 2 (tối thiểu/tối đa, đang sử dụng, không Combo) | Bảng chọn hàng; cột Mô tả, Nguồn gốc, SL tồn tối thiểu/tối đa; Combo luôn bị bỏ khỏi báo cáo; hàng ngừng sử dụng bị bỏ ở Tổng quan thẻ 1, 2 nhưng vẫn tính ở thẻ 3, 4 (`Services/Dashboard/DashboardRules.cs:32, 102`) [ĐÃ XÁC MINH] |
| Tồn đầu kỳ (phiếu) | Dòng sổ cộng ngày trước kỳ → vào Đầu kỳ; ngày trong kỳ → tính vào "SL nhập khác" | Tổng hợp tồn kho, Nhập xuất tồn, Thẻ kho (dòng "Số tồn đầu kỳ"), Chi tiết tồn kho | Cột Đầu kỳ. Theo dõi xuất kho dùng cách "đặt lại" theo phiếu Tồn đầu kỳ gần nhất nên có thể khác |
| Nhập kho (phiếu nhập, theo loại: Mua hàng, Hàng bán bị trả lại, Thành phẩm, Nhập khác, Xử lý chênh lệch điều chuyển) | Dòng sổ cộng; số dư tồn tăng; kèm lô, hạn, quy cách | Tổng hợp tồn kho (cột SL mua hàng, SL bán trả lại, SL nhập kho thành phẩm, SL nhập xử lý chênh lệch, SL nhập khác), Nhập xuất tồn, Thẻ kho, Chi tiết tồn kho, Bảng kê chứng từ, Phân loại tồn (loại Hàng bán bị trả lại trừ vào số bán), Tổng quan | Cột Nhập kho; số chứng từ bấm mở phiếu |
| Xuất kho (phiếu xuất, theo loại: Bán hàng, Sản xuất, Trả lại hàng mua, Xuất khác) | Dòng sổ trừ; số dư tồn giảm | Tổng hợp tồn kho (SL mua trả lại, SL bán hàng, SL sản xuất, SL xuất khác), Phân loại tồn (loại Bán hàng là "Số lượng bán"), Theo dõi xuất kho (đếm phiếu xuất, số ngày xuất), Tổng quan | Cột Xuất kho; số lượng phiếu xuất (7) bấm mở danh sách phiếu |
| Điều chuyển (phiếu, thường và nhiều kho; xử lý chênh lệch) | Dòng sổ trừ ở kho xuất (đủ SL chuyển), cộng ở kho nhận (SL thực nhận); phần thiếu chờ xử lý; "Xử lý chênh lệch" sinh phiếu nhập | Đối chiếu chênh lệch điều chuyển nội bộ; cột "Điều chuyển chưa nhập kho"; Nhập xuất tồn (bỏ điều chuyển nội bộ); Thẻ kho (một dòng 2 bên) | Xem `baocao-bao-cao-so-lieu.md` mục 3 |
| Giao hàng (lệnh giao hàng tự vận chuyển, đơn trong lệnh, thu COD) | Trạng thái đơn, tiền COD, tiền thu | Tổng hợp lệnh giao hàng, Chi tiết lệnh giao hàng | Cột Tổng đơn, Thực giao, Tỷ lệ, COD, Thực thu, Còn thiếu; số lệnh bấm mở lệnh |
| Lệnh nhập kho / Lệnh xuất kho / Đơn đặt hàng / Đơn mua hàng / Yêu cầu và Phiếu kiểm kê / Yêu cầu điều chuyển | (các màn riêng) | **Bàn làm việc** (dự kiến, chưa nối) và 3 báo cáo "Theo dõi thực hiện" (chưa làm) | Chưa nối: không có API |
| Báo cáo > ngôi sao | Bảng `kho_report_favorites` | Trang Báo cáo (menu Yêu thích) | Theo từng người |
| Báo cáo > Xem báo cáo | Bảng `kho_report_user_params` (tham số JSON, <= 8 KB) | Chính báo cáo đó, lần mở sau tự chạy | Theo từng người và từng báo cáo |
| Báo cáo > Thiết lập mẫu / kéo cột | Trình duyệt (`localStorage`), không vào DB | Chính báo cáo đó trên cùng trình duyệt và người dùng | Đổi máy hoặc xóa dữ liệu trình duyệt thì mất |

Ghi chú: các cột "Điều chuyển chưa nhập kho" là cột của báo cáo, không phải cột nhập liệu. Danh mục Kho, Hàng hóa, Nhóm, Đơn vị tính, Nhập/Xuất/Điều chuyển/Tồn đầu kỳ/Giao hàng thuộc các nhóm tài liệu khác; ở đây chỉ nêu phần báo cáo đọc.

---

## 2. Thứ tự thiết lập bắt buộc để báo cáo có số

Thứ tự này dựa trên ô bắt buộc và khóa ngoại thực tế: dòng sổ gắn `WarehouseId` và `ItemId` (`Infrastructure/MongoDb/Documents/StockDocuments.cs:98-116`), hộp tham số bắt buộc chọn kho. [ĐÃ XÁC MINH các điểm này]

| Bước | Việc cần làm | Vì sao bắt buộc | Nếu bỏ qua thì báo cáo ra sao |
|---|---|---|---|
| 1 | Tạo **Kho** | Báo cáo bắt buộc chọn ít nhất một kho ("Bạn phải chọn ít nhất một kho"); dòng sổ gắn mã kho | Không chọn được kho, không chạy được báo cáo |
| 2 | Tạo **Nhóm vật tư hàng hóa** và **Đơn vị tính** | Hàng phải có ĐVT chính; nhóm để lọc | Báo cáo chạy nhưng không lọc theo nhóm được |
| 3 | Tạo **Hàng hóa** (nên khai tồn tối thiểu/tối đa; hàng có hạn dùng/lô/quy cách khai đúng) | Dòng sổ gắn mã hàng; Tổng quan thẻ 1, 2 cần MinStock/MaxStock | Thẻ 1, 2 bỏ qua hàng chưa khai; báo cáo không có hàng để chọn |
| 4 | Ghi **Tồn đầu kỳ** hoặc **Nhập kho** | Có dòng cộng thì mới có tồn | Báo cáo trống "Không có dữ liệu" |
| 5 | **Xuất kho**, **Điều chuyển** | Có dòng trừ; điều chuyển cần hai kho | Chưa có Xuất thì cột Xuất toàn "-" |
| 6 | **Lệnh giao hàng** (cần phiếu xuất, người giao, phương tiện... theo nhóm Giao hàng) | Hai báo cáo lệnh giao hàng đọc lệnh | Báo cáo giao hàng trống |
| 7 | Mới mở **Báo cáo**; chọn tham số, xem; đặt sao | Báo cáo chỉ đọc | - |
| 8 | Khi đã đủ dữ liệu, xem **Tổng quan** | Đọc số dư | Thẻ "Không có dữ liệu" |

Thứ tự cho Bàn làm việc: chưa áp dụng (chưa có API). Tab "Lịch gửi báo cáo định kỳ": chưa có điều kiện thiết lập.

---

## 3. Các cặp số liệu phải khớp và cách tự đối chiếu

Điều kiện chung khi đối chiếu: cùng kỳ, cùng bộ kho, cùng đơn vị tính chính, cùng nhóm lọc (hoặc không lọc), cùng ngày chạy. Chọn khác bộ kho là nguyên nhân lệch phổ biến nhất (ví dụ tài liệu có Thẻ kho chạy 3 kho Thái Hà, Cầu Giấy, Hà Đông còn nhập xuất tồn chạy Cầu Giấy, Hà Đông, Thanh Xuân).

| # | Cặp số phải khớp | Điều kiện | Cách tự đối chiếu | Vì sao có thể lệch (đã biết) |
|---|---|---|---|---|
| 1 | **Cuối kỳ** của Tổng hợp tồn kho (một kho, một hàng) = **Tồn cuối kỳ** (dòng "Cộng") của Thẻ kho đó = **Số lượng tồn** dòng cuối nhóm của Chi tiết tồn kho | Cùng kho, hàng, kỳ | Mở 3 báo cáo cùng tham số, so một hàng | Thẻ kho gom nhiều kho trong một dòng nếu chọn nhiều kho: chọn đúng một kho để so |
| 2 | **Cuối kỳ** kỳ này = **Đầu kỳ** của kỳ liền sau (cùng kho, hàng) | Tổng hợp tồn kho, theo lô, quy cách | Chạy tháng 11 rồi tháng 12 | Báo cáo Theo dõi xuất kho dùng cách đặt lại nên có thể không khớp |
| 3 | **Cuối kỳ** của Tổng hợp nhập xuất tồn nhiều kho (cộng các kho) = tổng Cuối kỳ các kho của Tổng hợp tồn kho | Cùng bộ kho | Cộng cột Cuối kỳ Tổng hợp tồn kho theo hàng đó (hàng Tổng) | **Điều chuyển nhận thiếu** giữa hai kho cùng chọn: nhập xuất tồn cao hơn đúng phần xử lý bổ sung. Số tài liệu: 669,68 so với 668,68 (+1,00) cho nhóm 12 hàng T1, tháng 11 |
| 4 | **Cuối kỳ** nhập xuất tồn = **Đầu kỳ + Nhập - Xuất** (cùng dòng) | Luôn đúng | Tự cộng trừ trên dòng | Làm tròn 4 chữ số lẻ khi tính, hiện 2 |
| 5 | **Tổng cộng** của Tổng hợp tồn kho theo thời gian = Cuối kỳ cùng ngày (kho chọn như nhau) | Đến ngày = ngày cuối kỳ | So cột Tổng cộng với Cuối kỳ | Phiếu điều chuyển chưa xử lý xong mà cả hai kho cùng chọn bị bỏ khỏi phép tính (công tắc `TimeBasedInventoryRules.cs:40`) |
| 6 | **Ô** (hàng, kho) của bảng chéo = Cuối kỳ cùng kho/hàng của Tổng hợp tồn kho (tính đến ngày cuối kỳ) | Cùng kỳ | So ô với Cuối kỳ | Ô trống = có sổ nhưng bằng 0; "-" = chưa từng có sổ |
| 7 | Tổng các **lô** của một (kho, hàng) trong Tổng hợp theo lô = dòng của (kho, hàng) trong Tổng hợp tồn kho | Cùng kỳ, kho | Cộng cột Cuối kỳ các dòng lô | Dòng cuối kỳ bằng 0 vẫn hiện để xem số ngày quá hạn |
| 8 | Tổng hợp theo **mã quy cách** (hoặc nhiều tiêu chí) = Tổng hợp tồn kho theo từng quy cách | Số gốc tính theo đơn vị trên phiếu | So cột "theo ĐVT chính" | Cột gốc cộng thẳng Gói và Thùng (khớp MISA); chỉ cột quy đổi mới so được với báo cáo khác |
| 9 | **Điều chuyển chưa nhập kho** (cột) = **Chênh lệch** của dòng chưa xử lý ở Đối chiếu chênh lệch điều chuyển, ở kho nhận | Ngày điều chuyển trong kỳ | Mở Đối chiếu, lọc các dòng "Chưa xử lý" ở kho nhận, cộng theo hàng | Phiếu nhận 0 chưa có tình trạng "Chưa xử lý" nhưng vẫn tính vào cột (xem `baocao-lech.md`) |
| 10 | **Thẻ 1/2 Tổng quan** (SL tồn của hàng × kho) = **Cuối kỳ** Tổng hợp tồn kho kỳ "đến hôm nay" cùng kho/hàng | Cùng ngày | Mở Tổng hợp tồn kho kỳ Tùy chọn đến hôm nay | Tổng quan đọc số dư, báo cáo đọc sổ: hai nơi lưu khác nhau; phiếu ghi ngày sau hôm nay hoặc số dư lệch sổ gây khác biệt [SUY RA] |
| 11 | **Số lượng phiếu xuất (7)** trong Theo dõi xuất kho = số dòng mở được trong hộp danh sách phiếu xuất của cùng ô | Cùng loại chứng từ chọn | Bấm số (7) đếm | - |
| 12 | **Tổng đơn, Thực giao, Chưa giao** ở Tổng hợp lệnh giao hàng = số dòng cùng lệnh ở Chi tiết lệnh giao hàng và đếm theo trạng thái | Cùng lệnh | Chọn lệnh trong Chi tiết, đếm | Báo cáo Chi tiết phân trang theo dòng |
| 13 | **Tiền COD, Thực thu, Còn thiếu** của lệnh ở Tổng hợp = tổng các đơn của lệnh ở Chi tiết | Cùng lệnh | Cộng cột trong Chi tiết | Còn thiếu từng đơn = max(0, COD - thực thu); cộng các đơn ra "còn thiếu" của lệnh (ví dụ 180.000) |
| 14 | **Phân loại tồn tần suất**: số bán = Bán hàng - Bán trả lại; so với cột "SL bán hàng" - "SL bán trả lại" của Tổng hợp tồn kho cùng khoảng ngày | Từ ngày tính tự động | Chạy Tổng hợp tồn kho cho đúng khoảng Từ-Đến | Chỉ so được cột bán; "Tồn cuối kỳ" của Phân loại bỏ tồn đầu và xuất sản xuất nên **không** so được |
| 15 | **Bảng kê chứng từ nhập xuất** tổng SL nhập/xuất của kho = cột Nhập/Xuất tương ứng của Thẻ kho/Tổng hợp trong kỳ | Cùng kho | Cộng các dòng chứng từ | Bảng kê tính theo chứng từ, có phiếu chỉ tồn tại ở MISA |

Cách đối chiếu nhanh khi lệch (từ trái sang phải): (1) cùng kỳ? (2) cùng bộ kho? (3) có phiếu điều chuyển nhận thiếu giữa các kho đã chọn? (4) phiếu Tồn đầu kỳ ngày 01 đầu kỳ (lỗi biên chỉ ở MISA)? (5) hàng có quy cách nên cột gốc khác đơn vị? (6) báo cáo dùng "tồn kiểu MISA" (Phân loại tồn, Theo dõi xuất kho cột Tồn đầu kỳ)?

---

## 4. Bấm từ báo cáo mở màn nào

| Từ báo cáo | Bấm | Mở |
|---|---|---|
| Thẻ kho, Chi tiết tồn kho, Bảng kê | Số chứng từ (trừ phiếu Tồn đầu kỳ) | Phiếu nhập, xuất, điều chuyển ở tab mới |
| Đối chiếu điều chuyển | Số phiếu điều chuyển; Tham chiếu | Phiếu điều chuyển; phiếu nhập xử lý chênh lệch |
| Lệnh giao hàng | Số lệnh; số phiếu xuất kho; các số đếm | Lệnh giao hàng; phiếu xuất; hộp liệt kê đơn |
| Theo dõi xuất kho | Số (7) | Hộp danh sách phiếu xuất |
| Tổng quan | Bấm dòng | Chỉ làm sáng dòng, không mở gì |
| Bàn làm việc | "Cần thực hiện" | Chưa có tác dụng |

