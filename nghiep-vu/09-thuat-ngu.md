# Thuật ngữ

File này trả lời: từ chuyên môn trong phần mềm nghĩa là gì, giải thích bằng lời thường.


---

<!-- Nhóm: Danh mục -->
# Danh mục và dữ liệu gốc: bảng thuật ngữ

**File này trả lời câu hỏi:** những từ khó hoặc từ chuyên môn xuất hiện trong nhóm Danh mục nghĩa là gì, nói bằng lời thường. Từ nào hiện trên màn hình thì ghi đúng chữ trên màn hình; tên kỹ thuật đặt trong ngoặc.
Xếp theo nhóm nội dung để dễ tra. Nhãn nguồn: màn hình/menu lấy từ `kho-portal/layout/navConfig.ts` và các `*.constants.ts`; quy tắc lấy từ code BE và Docs. BE `7415193`, FE `869846a`, 09/11/2026.

## A. Dữ liệu gốc và đồng bộ

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Danh mục | Các "danh sách nền" dùng đi dùng lại: đơn vị tính, nhóm hàng, hàng hóa, kho, khách hàng, nhà cung cấp, nhân viên, cơ cấu tổ chức, phương tiện. Phải có trước khi lập phiếu nhập/xuất. |
| BaseIndex | Hệ thống nguồn của công ty, giữ dữ liệu gốc dùng chung (tổ chức, nhân viên, khách hàng, nhà cung cấp, đơn vị tính, kho). Phần mềm KHO lấy bản sao về, không sửa dữ liệu ở BaseIndex. |
| Đồng bộ với BaseIndex | Nút kéo dữ liệu mới từ BaseIndex về KHO. Bản ghi đã có thì cập nhật, chưa có thì thêm, biến mất ở nguồn thì đánh dấu ngừng chứ không xóa. |
| Tự tạo | Bản ghi do người dùng nhập trực tiếp trong KHO. Cột **Nguồn dữ liệu** hiện "Tự tạo". |
| Đồng bộ BaseIndex (nguồn dữ liệu) | Bản ghi do nút đồng bộ lấy về. Các trường thuộc nguồn chỉ đọc; chỉ sửa được vài trường riêng của kho. |
| Không còn ở nguồn | Bản ghi trước đây có ở BaseIndex nay không còn. Không bị xóa vì chứng từ cũ có thể đang dùng; hiển thị như đã ngừng. Từ lúc này mới xóa được (trừ Nhân viên, Cơ cấu tổ chức không có nút xóa). |
| Trường thuộc nguồn / Trường riêng của kho | Thuộc nguồn: do BaseIndex quyết định, đồng bộ lần sau sẽ ghi đè. Riêng của kho: chỉ có ở KHO (ví dụ Mã số thuế của đơn vị, Mã kho kế toán), đồng bộ không đụng tới. |
| JWT | "Vé đăng nhập" của bạn. Khi bấm Đồng bộ, KHO đưa vé của chính bạn cho BaseIndex nên bạn phải có quyền xem dữ liệu ở đó. |
| Khóa đồng bộ | Cơ chế chặn hai người cùng đồng bộ một lúc: người sau nhận "Đang đồng bộ ..., vui lòng thử lại sau". |
| Công ty (domain, `DomainId`) | Mỗi công ty dùng phần mềm có dữ liệu riêng; người công ty này không thấy dữ liệu công ty khác. |

## B. Trạng thái và thao tác

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Đang sử dụng / Ngừng sử dụng | Trạng thái của hàng, nhóm, đơn vị tính, nhà cung cấp, khách hàng, phương tiện. Ngừng = không chọn được cho việc mới, nhưng chỗ đã dùng vẫn giữ nguyên. |
| Đang hoạt động / Ngừng hoạt động | Cũng là trạng thái, nhưng dùng cho **Kho** và **Cơ cấu tổ chức** (khác chữ "sử dụng"). |
| Đang làm việc / Đã nghỉ việc | Trạng thái lao động của nhân viên (theo BaseIndex). |
| Xóa (xóa mềm) | Bản ghi biến khỏi danh sách nhưng dữ liệu vẫn còn trong hệ thống để chứng từ cũ không bị hỏng. Mã hay tên của bản ghi đã xóa dùng lại được. |
| Sao chép | Mở form Thêm đã điền sẵn dữ liệu của dòng đang chọn để tạo bản mới; mã thường phải nhập lại. Sao chép bản đồng bộ tạo ra bản **tự tạo**. |
| Thao tác hàng loạt | Tích nhiều dòng rồi Sử dụng, Ngừng sử dụng hoặc Xóa một lần. Hệ thống kiểm từng dòng và chỉ làm dòng đủ điều kiện. |
| Phát sinh / Đã có phát sinh | Danh mục này đã được chứng từ hoặc danh mục khác dùng tới (ví dụ hàng đã nằm trong phiếu nhập). Đã phát sinh thì bị khóa xóa và khóa một số thay đổi. |
| Xem phát sinh | Nút mở danh sách các chứng từ/danh mục đang dùng hàng này, để bạn biết phải xử lý chỗ nào. |
| Quy tắc khóa ngoại | Cách nói của người làm phần mềm: nếu một mục còn được chỗ khác tham chiếu thì không cho xóa (giống như không thể rút tên khỏi danh sách khi còn phiếu mang tên đó). |
| Hoàn tác | Xóa chứng từ thì phần mềm trả số liệu về như trước khi có chứng từ (qua sổ ghi lại tác động của từng phiếu). |

## C. Hàng hóa

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Vật tư hàng hóa (VTHH) | Mọi thứ kho quản lý: hàng bán, nguyên liệu, thành phẩm, dụng cụ, combo. Trên menu ghi "Vật tư, hàng hóa". |
| Tính chất | Loại của hàng: **Hàng hóa**, **Nguyên vật liệu**, **Thành phẩm**, **Công cụ, dụng cụ**, **Combo sản phẩm**. Quyết định form có những tab nào. |
| Hàng hóa | Hàng mua về bán lại hoặc dùng nguyên trạng (tính chất mặc định). |
| Nguyên vật liệu (NVL) | Hàng dùng để làm ra thành phẩm. |
| Thành phẩm | Hàng do mình làm ra từ nguyên vật liệu. Có thêm tab **Định mức nguyên vật liệu**. |
| Định mức nguyên vật liệu | Danh sách "để làm 1 thành phẩm cần bao nhiêu nguyên vật liệu nào". Mỗi nguyên liệu một dòng; không được lặp vòng (A cần B, B cần A). |
| Công cụ dụng cụ (CCDC) | Đồ dùng lâu bền như máy khoan, tua vít. |
| Combo sản phẩm | Một gói bán gồm nhiều hàng khác (ví dụ "Combo văn phòng" = bàn + máy in). Không có định mức tồn, nhà cung cấp, đơn vị chuyển đổi, quy cách, công thức. Combo không chứa combo. |
| Hàng hóa chi tiết trong combo | Danh sách các hàng thành phần của combo, kèm đơn vị và số lượng. |
| Mã hàng | Mã định danh của hàng. Mặc định `HH` + 5 chữ số (`HH00001`); sửa tay được, không được trùng. |
| Nhóm vật tư hàng hóa (Nhóm VTHH) | "Ngăn" để phân loại hàng, có cha - con (ví dụ HH chứa HH-1). Một hàng gắn được nhiều nhóm. |
| Thuộc nhóm VTHH | Ô chọn nhóm cha khi tạo nhóm con. Để trống = nhóm gốc. |
| Đơn vị tính chính (ĐVT chính) | Đơn vị mà kho **đếm tồn** của hàng (Thùng, Chiếc, kg). Mọi số tồn đều quy về đơn vị này. |
| Đơn vị chuyển đổi / ĐVT quy đổi | Đơn vị phụ của cùng hàng kèm cách đổi sang đơn vị chính (1 Thùng = 24 Gói). Nhập phiếu bằng đơn vị nào cũng được, phần mềm tự đổi về đơn vị chính. |
| Tỷ lệ chuyển đổi | Con số trong phép đổi (24 trong "1 Thùng = 24 Gói"). Lớn hơn 0, tối đa 4 chữ số lẻ. |
| Phép nhân / Phép chia | Cách đổi: **nhân** = số lượng × tỷ lệ; **chia** = số lượng ÷ tỷ lệ. Ví dụ đơn vị chính Thùng, đơn vị phụ Gói, tỷ lệ 30, **Phép chia**: 90 Gói ÷ 30 = 3 Thùng. |
| Mã quy cách | Đặc điểm để phân biệt các món cùng một mã hàng (màu sắc, kích cỡ, số seri...). Tối đa 5 dòng, mỗi dòng tích **Sử dụng**. |
| Cho phép trùng | Quy cách mà nhiều món có thể cùng giá trị (hai chiếc cùng "Màu vàng"). |
| Là serial / Số seri | Quy cách mà **mỗi món một giá trị riêng, không được trùng** (số seri của máy). Mỗi serial tính số lượng 1. |
| Lô (số lô) | Mẻ hàng nhập cùng đợt. **Không khai ở hàng hóa**, nhập ở chứng từ (phiếu tồn đầu kỳ, phiếu nhập). |
| Hạn dùng | Ngày hết hạn của một lô; cũng nhập ở chứng từ, không phải ở danh mục hàng. |
| Công thức tính số lượng | Biểu thức (diện tích, thể tích...) dùng biến Chiều dài, Chiều rộng, Chiều cao, Bán kính, Lượng. Hiện **chỉ lưu và kiểm cú pháp**, chưa chứng từ nào tính từ đó. |
| Tồn kho tối thiểu / Tồn kho tối đa | Ngưỡng tồn do bạn đặt để cảnh báo: dưới tối thiểu thì "Sắp hết hàng". Tối đa dùng để tham khảo. |
| Số lượng tồn | Tổng số lượng của hàng ở mọi kho, quy về đơn vị chính. |
| Hết hàng | Tồn bằng 0 hoặc âm. |
| Sắp hết hàng | Tồn lớn hơn 0 nhưng nhỏ hơn Tồn kho tối thiểu (và tối thiểu phải lớn hơn 0). |
| Thời hạn bảo hành | Số + Ngày/Tháng/Năm (ví dụ "12 Tháng"). Chỉ thông tin, không tự tính. |
| Nhà cung cấp của hàng | Danh sách nơi có thể mua hàng này, kèm mã/tên hàng theo cách gọi của nhà cung cấp và mã vạch/QR. |
| Nguồn gốc | Xuất xứ của hàng (chữ tự do, ví dụ "Việt Nam"). |
| Seed hàng hóa | Bộ 15 hàng mẫu dùng để thử và so báo cáo với MISA (tên có tiền tố `T1 - `). Không phải dữ liệu thật. |

## D. Đối tượng và tổ chức

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Đối tượng | Nhóm menu gồm Khách hàng, Nhà cung cấp, Nhân viên. |
| Tổ chức / Cá nhân | Hai loại khách hàng và nhà cung cấp. Tổ chức có thêm người liên hệ; Cá nhân có Xưng hô + Họ và tên. |
| Xưng hô | Anh, Bà, Bạn, Chị, Miss, Mr, Mrs, Ông. |
| NLH | "Người liên hệ" (cột ĐTDĐ NLH, Email NLH...). |
| Người đại diện PL / Đại diện theo pháp luật | Người đứng tên pháp lý của tổ chức. |
| Kênh liên hệ | Facebook, Skype hoặc Zalo, kèm Tên kênh. |
| Mã số thuế | 10 chữ số hoặc 10 số - 3 số (`XXXXXXXXXX-XXX`) cho đơn vị phụ thuộc; cá nhân có thể dùng 12 chữ số. Khách/NCC sai định dạng chỉ bị nhắc; Cơ cấu tổ chức thì chặn. |
| Cơ cấu tổ chức | Cây công ty, chi nhánh, phòng ban, cửa hàng của doanh nghiệp. |
| Cấp tổ chức | Loại của nút: Công ty, Chi nhánh, Phòng ban, Cửa hàng. |
| Cơ sở | Cách gọi trong thực tế (ví dụ "Cơ sở Hà Đông"); trong hệ thống là nút loại **Phòng ban**. |
| Nút mồ côi | Nút tổ chức không rõ nút cha; hiện ở cấp trên cùng. |
| Chi nhánh (của kho) | Nơi kho thuộc về; chọn từ cây tổ chức; một kho có thể thuộc nhiều chi nhánh; chọn được mọi loại nút. |
| Đơn vị công tác | Phòng ban/chi nhánh mà nhân viên làm việc (tra từ cơ cấu tổ chức). |
| Người phụ trách (của xe) | Nhân viên đang làm việc phụ trách xe; chọn nhiều người. |

## E. Kho và phương tiện

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Kho | Nơi chứa hàng hóa/vật tư của công ty. Khác với "kho tài sản" của phần mềm tài sản. |
| Mã kho kế toán | Mã kho theo bên kế toán, tự do, không bắt buộc, không kiểm trùng. |
| Vị trí địa lý | Ba ô Tỉnh/Thành phố, Xã/Phường, Số nhà tên đường (hiện là ô gõ chữ, chưa có danh mục hành chính). |
| Phương tiện vận chuyển | Xe dùng giao hàng: ô tô hoặc xe máy. |
| Biển kiểm soát | Biển số xe. Khi so trùng bỏ khoảng trắng, dấu gạch, dấu chấm. |
| Trọng tải | Khối lượng xe chở được, tính bằng Tấn hoặc Kg; dùng làm **hạn mức chở** khi lập lệnh giao hàng. |
| Hạn mức chở | Số kg tối đa nên chở: bằng trọng tải khai báo; không khai thì xe máy 55 kg, ô tô 2000 kg. Vượt chỉ bị cảnh báo. |
| Trạng thái chờ lệnh | **Sẵn sàng** hoặc **Không sẵn sàng**; do nghiệp vụ giao hàng tự cập nhật, người dùng không sửa. |
| Số lệnh thực hiện | Số lệnh giao hàng xe đã chạy. |

## F. Giao diện

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Phễu (biểu tượng lọc) | Biểu tượng ở tiêu đề cột để lọc theo cột. Sáng lên khi cột đang lọc. |
| Lọc văn bản / ngày / số / chọn một | Bốn kiểu lọc theo loại cột (chữ, ngày, số, chọn từ danh sách). |
| Chứa, Bằng, Bắt đầu với... | Các kiểu so sánh trong lọc chữ; không phân biệt hoa thường và dấu tiếng Việt. |
| Thiết lập bảng dữ liệu (bánh răng) | Tùy chỉnh bảng: ẩn/hiện cột, đổi thứ tự, độ rộng, ghim cột, tên hiển thị. Lưu **trong trình duyệt** của bạn. |
| Ghim cột | Giữ cột cố định bên trái khi cuộn ngang. |
| Chip / thẻ chọn | Những "thẻ" nhỏ hiện tên mục đã chọn trong ô chọn nhiều, bấm × để bỏ. |
| Toast (thông báo nổi) | Dòng thông báo xuất hiện ở góc màn hình sau khi thao tác (xanh = thành công, đỏ = lỗi). |
| Trang giữ chỗ | Màn đã có trong menu nhưng chỉ hiện khung, chưa làm chức năng. |


---

<!-- Nhóm: Nhập kho, tồn đầu kỳ, đơn mua hàng (Kafka) -->
# Nhập kho, Tồn đầu kỳ, đơn mua hàng: bảng thuật ngữ

**File này trả lời câu hỏi gì?** Những từ khách sẽ gặp khi dùng phần Nhập kho, Tồn đầu kỳ và đồng bộ đơn mua hàng, giải nghĩa bằng lời thường. Từ viết đúng như nhãn trên màn hình; tên kỹ thuật đặt trong ngoặc.

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **Đơn mua hàng** (Mua hàng gọi "đơn mua"; Kho cũng gọi "đơn đặt hàng") | Giấy đặt hàng với nhà cung cấp do phòng Mua hàng lập ở phần mềm Mua hàng. Kho chỉ nhận về để xem và báo lại đã xong/không nhận, **không sửa nội dung** |
| **Lệnh nhập kho** | Phiếu "dặn dò" của kho: sắp nhập hàng gì, bao nhiêu, vào kho nào, ai làm. Lệnh **không làm tăng tồn**. Khi xong, bấm Hoàn thành để phần mềm tự lập Phiếu nhập kho |
| **Phiếu nhập kho** | Chứng từ hàng **đã thật sự vào kho**. Lưu phiếu là tồn tăng ngay |
| **Tồn đầu kỳ** (Tồn kho đầu kỳ) | Số hàng đang có sẵn trong kho vào lúc bắt đầu dùng phần mềm. Nhập một lần, sau đó nhập/xuất cộng trừ tiếp |
| **Tồn / Số lượng tồn** | Số hàng còn trong kho, tính từ tồn đầu kỳ cộng các lần nhập trừ các lần xuất |
| **Ghi sổ** | Phần mềm ghi lại mỗi lần hàng vào/ra vào "sổ" để tính tồn. Phiếu nhập và tồn đầu kỳ ghi sổ ngay khi Lưu |
| **Hoàn tác** | Gỡ ảnh hưởng của một chứng từ lên tồn khi xóa hoặc sửa. Dòng cũ được đánh dấu "đã hoàn tác" và giữ lại làm lịch sử, không bị xóa mất |
| **Loại lệnh** | Nhập kho mua hàng · Nhập kho thành phẩm · Nhập khác. Quyết định đối tượng nào chọn được, diễn giải mặc định, và loại phiếu được sinh ra |
| **Loại phiếu** | Nhập kho mua hàng · Nhập kho thành phẩm · Hàng bán bị trả lại · Nhập khác; còn "Nhập kho xử lý chênh lệch" là loại do phần mềm tự sinh từ Phiếu điều chuyển |
| **Nhập kho thành phẩm** | Nhập hàng do chính công ty sản xuất ra |
| **Hàng bán bị trả lại** | Khách trả hàng đã mua, hàng quay về kho |
| **Nhập khác** | Nhập không thuộc các loại còn lại; đối tượng có thể là nhân viên, nhà cung cấp hoặc khách hàng |
| **Tình trạng thực hiện** (của lệnh) | Chưa thực hiện · Đang thực hiện · Hoàn thành. Hiện chỉ gặp Đang thực hiện và Hoàn thành |
| **Lưu tạm** | Lưu lệnh để làm tiếp sau; lệnh sang "Đang thực hiện", **chưa tạo phiếu, chưa đổi tồn**, sửa thoải mái |
| **Hoàn thành** (lệnh) | Chốt lệnh: phần mềm lập Phiếu nhập kho theo số thực nhập, tồn tăng, lệnh khóa. (Với đơn mua hàng, "Hoàn thành" là việc khác: chỉ **đánh dấu** đơn xong, không tạo phiếu) |
| **SL yêu cầu** | Số lượng cần nhập theo kế hoạch ghi trên lệnh |
| **SL thực nhập** | Số lượng thực tế đã nhập. Phiếu sinh ra lấy số này |
| **Đánh dấu đủ** | Ô tích tự bật khi SL thực nhập ≥ SL yêu cầu; hàng có mã quy cách thì tự tính, không tích tay |
| **Chênh lệch** (trong nhật ký lệnh) | SL thực nhập trừ SL yêu cầu: âm là thiếu, dương là thừa |
| **Nhập đủ tất cả VTHH** | Nút đặt SL thực nhập bằng SL yêu cầu cho mọi dòng hàng không có mã quy cách. (VTHH = vật tư hàng hóa) |
| **Vật tư hàng hóa (VTHH)** | Danh mục hàng của công ty |
| **Combo** | Hàng ghép từ nhiều hàng; không có tồn riêng nên **không nhập kho được** |
| **Đơn vị tính chính (ĐVT chính / ĐVTC)** | Đơn vị gốc của hàng (ví dụ Thùng); tồn luôn được tính theo đơn vị này |
| **Tỷ lệ chuyển đổi, Phép tính** | Cách đổi đơn vị phụ về đơn vị chính, ví dụ 1 Thùng = 30 Gói. Phép nhân hoặc Phép chia |
| **SL theo ĐVT chính** | Số lượng đã quy đổi về đơn vị chính (12 Gói = 0,4 Thùng) |
| **Số lô** | Mã đợt sản xuất/đợt nhập của một mẻ hàng |
| **Hạn sử dụng** | Ngày hết hạn của hàng |
| **Mã quy cách** | Đặc điểm riêng từng lô/từng chiếc (màu, hương vị, số khung…) do từng hàng khai báo; mỗi dòng mã quy cách kèm một số lượng |
| **Serial** | Mã duy nhất của từng chiếc hàng (như số máy, số khung). Mỗi serial chỉ được có **một lần** cho mỗi hàng, số lượng của dòng serial luôn là 1 |
| **Cho phép trùng** (quy cách) | Quy cách mà nhiều dòng có thể giống nhau (ví dụ màu Trắng) |
| **Kho nhập / Kho nhập ngầm định** | Kho nhận hàng. "Ngầm định" là kho mặc định, từng dòng có thể chọn kho khác |
| **Chi nhánh** | Đơn vị trong Cơ cấu tổ chức mà kho thuộc về. Nếu phiếu chọn chi nhánh thì mọi kho trong phiếu phải thuộc đúng chi nhánh đó |
| **Đối tượng giao hàng / Mã đối tượng** | Bên giao hàng: nhà cung cấp, khách hàng hoặc nhân viên (tùy loại) |
| **Người giao** | Người trực tiếp giao hàng; tự điền theo người liên hệ (tổ chức) hoặc chính tên nhân viên |
| **Tham chiếu** | Ghi chú số chứng từ liên quan (ví dụ phiếu ghi số lệnh đã sinh ra nó) |
| **Nhân bản** | Tạo chứng từ mới sao chép từ chứng từ cũ, số và ngày mới, không chép serial |
| **Nhật ký truy cập** | Danh sách ai đã Thêm / Sửa / Hoàn thành / Xóa chứng từ và đổi gì |
| **Xem phát sinh** | Màn liệt kê các chứng từ đang dùng một danh mục (hàng, kho…), giải thích vì sao không xóa được |
| **Đóng băng kiểm kê** | Khi kiểm kê một hàng ở một kho, hàng đó tạm không nhập/xuất/chuyển cho tới khi xong kiểm kê |
| **Tình trạng nhận hàng** (của đơn mua) | Chưa giao · Đang giao · Hoàn thành · Từ chối (hiện chỉ gặp Chưa giao, Hoàn thành, Từ chối) |
| **Tình trạng nhập kho** (của đơn mua) | Chưa thực hiện · Từ chối nhập kho (các giá trị Đang thực hiện/Hoàn thành chưa dùng) |
| **Tình trạng lập lệnh** (của đơn mua) | Chưa lập · Đang lập · Đã lập đủ (hiện chỉ gặp Chưa lập và Đã lập đủ) |
| **Từ chối** (đơn mua) | Kho không nhận đơn, kèm lý do; không hoàn tác được |
| **Bỏ đánh dấu hoàn thành** | Gỡ dấu "Hoàn thành" của đơn mua/đề nghị, về trạng thái ban đầu |
| **Thu hồi** | Phía Mua hàng rút đơn đã đẩy sang; Kho đánh dấu xóa đơn |
| **Đẩy / Đồng bộ** | Phía Mua hàng gửi đơn sang Kho |
| **Đề nghị trả lại hàng mua (DNTL)** | Phía Mua hàng đề nghị kho trả hàng lại cho nhà cung cấp; Kho hiện ở tab Yêu cầu xuất kho |
| **Yêu cầu xuất kho** | Tên tab ở trang Xuất kho nơi hiện các đề nghị trả lại hàng mua |
| **Kafka** | Hệ thống "bưu điện" trung gian để hai phần mềm gửi tin cho nhau, không gọi trực tiếp nhau |
| **Topic** | Một "hòm thư" riêng trong Kafka cho từng loại tin |
| **Tenant / domainId** | Mã của công ty khách hàng trong hệ thống; Kho chỉ nhận tin đúng mã đã khai báo |
| **Phiên bản (`phienBan`)** | Mốc thời gian của tin, dùng để biết tin nào mới hơn, tránh tin cũ ghi đè tin mới |
| **Bia mộ** | Dòng giữ lại trong hộp thư nhận sau khi Thu hồi để tin đẩy cũ đến muộn không làm đơn "sống lại" |
| **Hộp thư nhận / Hộp thư đi** | Nơi Kho lưu tạm tin nhận về và tin chờ gửi đi (bảng `kho_kafka_inbox`, `kho_kafka_outbox`) |
| **Ảnh chụp** | Tin Kho gửi Mua hàng chứa toàn bộ tình trạng hiện tại của đơn (không phải phần thay đổi) |
| **Xóa mềm** | Chứng từ bị ẩn khỏi danh sách nhưng dữ liệu vẫn còn trong cơ sở dữ liệu |
| **Dữ liệu mẫu (`?demo=1`)** | Số liệu giả để xem giao diện; chỉ hiện khi địa chỉ có `?demo=1`, chữ có "mock" |
| **Seed** | Nạp dữ liệu mẫu vào cơ sở dữ liệu; chỉ làm khi chủ dự án yêu cầu |


---

<!-- Nhóm: Xuất kho và giao hàng -->
# Xuất kho và giao hàng: bảng thuật ngữ

File này trả lời: "Các từ trong phần Xuất kho và Giao hàng nghĩa là gì, nói bằng lời thường?".
Sắp theo nhóm: chứng từ; trạng thái; hàng hóa và tồn; tiền và giao hàng; từ kỹ thuật thỉnh thoảng gặp. Tên hiển thị trên màn hình viết đúng như giao diện; tên kỹ thuật để trong ngoặc.

## 1. Chứng từ và bước nghiệp vụ

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **Đơn đặt hàng** | Giấy khách đặt mua hàng, do bên Bán hàng tạo. Kho chỉ xem, không sửa. (Kho gọi "đơn đặt hàng"; bên Mua hàng gọi "đơn mua".) Hiện chưa nối nên trống. |
| **Yêu cầu xuất kho** | Lời nhờ kho xuất hàng do ứng dụng khác gửi sang. Hiện có nguồn thật là "đề nghị trả lại hàng mua". |
| **Lệnh xuất kho** (mã LXK00001...) | Bản kế hoạch: "xuất những hàng này, từ kho này, cho người này". Lập lệnh **chưa làm giảm tồn**. |
| **Phiếu xuất kho** (mã PXK00001...) | Giấy xuất hàng thật. Lưu phiếu là **tồn kho giảm ngay**. |
| **Lệnh giao hàng** (mã GHTVC00001...) | Quyết định "xe nào, ai lái, giao những phiếu nào, theo thứ tự nào". Mỗi phiếu trong lệnh gọi là một **đơn**. |
| **Điều phối** | Việc lập lệnh giao hàng (nút **Điều phối**). **Điều phối lại** là lập lại lệnh sau khi người giao hàng từ chối. |
| **Giao hàng tự vận chuyển** | Công ty tự giao bằng xe của mình. Khác với **Giao hàng qua đơn vị vận chuyển** là gửi hãng bên ngoài (chưa làm). |
| **Tham chiếu** | Ô ghi số chứng từ liên quan. Lệnh ↔ phiếu tự ghi hai chiều. Ô nhập tay hiện chỉ là giao diện. |
| **Nhân bản** | Sao chép chứng từ thành bản mới để sửa nhanh. Phiếu nhân bản từ phiếu sinh từ lệnh không còn gắn lệnh. |
| **Nhật ký truy cập / Lịch sử hoạt động** | Danh sách ai làm gì, lúc nào với một chứng từ. |
| **Lập phiếu xuất kho** (nút chọn nhiều lệnh) | Hoàn thành hàng loạt: mỗi lệnh sinh một phiếu; lệnh không đủ điều kiện bị bỏ qua kèm lý do. |
| **Quy trình** (tab) | Tab dự kiến hiện sơ đồ quy trình; hiện trống. |

## 2. Loại lệnh và loại phiếu

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **Xuất kho bán hàng** | Xuất hàng bán cho khách. Đối tượng là khách hàng. |
| **Xuất kho sản xuất** | Xuất nguyên vật liệu cho sản xuất. Đối tượng có thể là khách hàng, nhà cung cấp, nhân viên. Có thêm Mã sản phẩm, Số lệnh sản xuất. |
| **Xuất trả lại hàng mua** (phiếu: **Trả lại hàng mua**) | Trả hàng đã mua về cho nhà cung cấp. |
| **Xuất khác** | Mọi trường hợp xuất còn lại (biếu tặng, hủy, điều chỉnh...). |
| **Mã đối tượng / Tên đối tượng nhận hàng** | Người hoặc nơi nhận hàng, chọn từ khách hàng, nhà cung cấp hoặc nhân viên tùy loại. |
| **Người giao việc** | Người lập lệnh (tự điền bằng tên người đăng nhập). |
| **Người thực hiện / Người liên quan** | Người soạn hàng cho lệnh / những người khác cần biết về lệnh. |
| **Nhân viên bán hàng** | Nhân viên phụ trách đơn bán; chọn xong có thể tự điền Đơn vị. |
| **Hạn xuất kho** | Ngày muộn nhất nên xuất xong. Chỉ để nhắc, không dùng tính tồn. |
| **Ngày lập lệnh / Ngày xuất kho** | Ngày ghi trên chứng từ. **Tồn kho tính theo ngày này**, không theo giờ bấm nút. Phiếu sinh từ lệnh mang Ngày lập lệnh. |

## 3. Trạng thái

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **Tình trạng thực hiện** (lệnh xuất) | **Chưa thực hiện** (chỉ có trong bộ lọc), **Đang thực hiện** (đã Lưu tạm), **Hoàn thành** (đã sinh phiếu). |
| **Lưu tạm** | Lưu lệnh để làm tiếp, chưa kiểm tồn, chưa trừ tồn. |
| **Hoàn thành** (lệnh) | Bấm để sinh phiếu và trừ tồn; sau đó khóa lệnh. |
| **Tình trạng vận chuyển** | Hàng đã đến đâu: Chưa giao hàng, Đang giao hàng, Giao một phần, Giao lại, Giao hàng thành công, Giao hàng thất bại, Đã hủy, Chờ lấy hàng, Đang lấy hàng, Đã bàn giao cho ĐVVC, Đang chuyển hoàn, Đã hoàn hàng. Lệnh xuất lấy theo phiếu. |
| **ĐVVC** | Đơn vị vận chuyển (hãng giao hàng bên ngoài). |
| **Tình trạng thực hiện** (lệnh giao) | 7 giá trị: **Chờ xác nhận** (mới tạo), **Chờ điều phối lại** (người giao từ chối), **Chờ vận chuyển** (đã xác nhận), **Đang vận chuyển** (đã bắt đầu giao), **Hoàn thành** (mọi đơn xong), **Thất bại** (có trong bộ lọc nhưng phần mềm không tạo ra), **Đã hủy**. |
| **Xác nhận / Từ chối** | Người giao hàng đồng ý nhận lệnh / không nhận (phải ghi lý do). |
| **Bắt đầu giao hàng** | Xe xuất phát; các đơn chuyển sang Đang giao hàng. |
| **Trạng thái cuối** (của một đơn) | Giao hàng thành công hoặc Đã hủy: không đổi nữa. Giao hàng thất bại **chưa** là cuối vì còn có thể Giao lại. |
| **Giao lại** | Giao lại đơn thất bại; đếm "Giao lại lần N", không giới hạn. |
| **Sẵn sàng / Chưa sẵn sàng** (phương tiện) | Xe rảnh / xe đang chạy một lệnh Đang vận chuyển. |
| **Tình trạng xuất kho, Tình trạng lập lệnh, Giữ hàng** (tab Đơn đặt hàng) | Đơn đã xuất tới đâu (Chưa xuất, Đang xuất, Đã xuất đủ); đã lập lệnh tới đâu (Chưa lập, Đang lập, Đã lập đủ); có giữ chỗ tồn cho đơn không (Không giữ hàng, Đang giữ hàng). |

## 4. Hàng hóa, lô, tồn

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **Tồn kho** | Số hàng đang có trong kho, ghi trong **sổ tác động tồn kho** (cuốn sổ ghi mỗi lần tăng giảm). |
| **Tồn khả dụng** | Số có thể xuất ngay: tồn trong sổ (khi sửa phiếu thì cộng trả phần phiếu này đã xuất). |
| **Lô / Số lô** | Một mẻ hàng cùng số lô. Mỗi dòng phiếu chỉ một lô. |
| **Hạn sử dụng** | Ngày hết hạn của lô; tự điền khi chọn lô, không sửa tay ở phiếu xuất. |
| **FEFO** | "Hết hạn trước, xuất trước": gợi ý lấy lô sắp hết hạn trước. Phần mềm chỉ **gợi ý**, không ép. |
| **Tự phân bổ / Chọn nhiều lô** | Nút tự chia số cần xuất vào nhiều lô theo FEFO. |
| **Mã quy cách** | Biến thể của một hàng (màu, kích cỡ, serial). Hàng có quy cách thì SL xuất = tổng SL các quy cách chọn. |
| **Serial** | Mã riêng của từng chiếc, mỗi serial chỉ có 1. Xuất rồi thì hết. |
| **ĐVT / ĐVT chính** | Đơn vị tính. Tồn luôn ghi theo đơn vị chính; đơn vị khác được quy đổi (xem công thức). |
| **Combo** | Một "bộ" gồm nhiều hàng. Chọn combo thì phần mềm tự thêm hàng con; chỉ hàng con trừ tồn. |
| **Hàng con / Dấu "+"** | Hàng thuộc combo; dấu "+" thêm hàng ngoài định mức vào combo. |
| **SL yêu cầu / SL thực xuất** | Số cần xuất theo kế hoạch / số thật sự xuất. |
| **Đánh dấu đủ** | Ô tự tích khi SL thực xuất ≥ SL yêu cầu (combo: mọi hàng con đủ). |
| **Xuất đủ tất cả VTHH** | Nút điền SL thực xuất bằng SL yêu cầu cho mọi dòng hàng. VTHH = vật tư hàng hóa. |
| **Mã sản phẩm / Số lệnh sản xuất** (loại sản xuất) | Thành phẩm sẽ làm ra từ nguyên liệu xuất / số lệnh sản xuất do người dùng tự gõ. Không ảnh hưởng tồn. |
| **Đối tượng THCP, Mã công trình, Đơn mua hàng** | Các ô lấy từ nghiệp vụ khác; hiện chỉ giao diện, không lưu. THCP = tính giá thành. |
| **Năm số đo** (Chiều dài, Chiều rộng, Chiều cao, Bán kính, Lượng) | Chỉ ở lệnh loại bán hàng; gõ tay; không ảnh hưởng tồn. |
| **Hoàn tác** | Xóa phiếu thì sổ trả lại tồn và đánh dấu "Đã hoàn tác", lịch sử vẫn giữ. |
| **Đóng băng** | Kho/hàng đang kiểm kê nên không nhập, xuất, chuyển được. |

## 5. Tiền và giao hàng

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **COD** (Thu tiền COD) | Thu hộ tiền hàng khi giao. Bật công tắc **Thu tiền COD** ở từng phiếu rồi nhập **Số tiền (VNĐ)**. |
| **Số tiền thực thu** | Số tiền thật thu được khi giao (tối đa bằng COD). |
| **Tiền mặt / Chuyển khoản** | Hai hình thức thanh toán; mỗi đơn chọn một. |
| **Còn thiếu** | Tiền COD chưa thu được của cả lệnh = COD − thực thu (không âm), tính cả đơn chưa giao hay đã hủy. |
| **Đơn đã hoàn tất/Tổng đơn** | Số đơn đã xong (thành công hoặc hủy) trên tổng số đơn, ví dụ 1/2. |
| **Khối lượng (kg)** | Cân nặng mỗi phiếu, người dùng tự gõ. |
| **Hạn mức chở / Trọng tải** | Tối đa xe chở được; lấy từ ô Trọng tải của xe, nếu không khai báo thì xe máy 55 kg, ô tô 2000 kg. Vượt chỉ cảnh báo. |
| **Thời gian bắt đầu / Thời gian kết thúc** | Giờ dự kiến bắt đầu và kết thúc chuyến giao. **Thời gian kết thúc dự kiến bắt buộc nhập**; lớn hơn bắt đầu. Đây là giờ dự kiến, không phải giờ thực tế. |
| **Giữ chỗ phiếu** | Khi một phiếu đã vào lệnh giao hàng, phiếu mang số lệnh và không chọn vào lệnh khác được. |
| **Nhả phiếu** | Phiếu ra khỏi lệnh (lệnh bị xóa, đơn bị hủy, bị bỏ khỏi lệnh khi sửa) để chọn lại. |
| **Xem lộ trình trên Google Maps** | Nút mở bản đồ bên ngoài hiện đường đi; không lưu gì, không tính quãng đường. |
| **CXĐ** | "Chưa xác định": quãng đường giữa hai điểm chưa tính. |

## 6. Từ kỹ thuật thỉnh thoảng gặp

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| **Kafka** | Kênh nhắn tin giữa các ứng dụng. Tab Yêu cầu xuất kho nhận tin qua Kafka. |
| **MISA** | Phần mềm kế toán tham chiếu; tài liệu hay ghi "theo MISA" hoặc "lệch MISA". |
| **Phiên bản (Version)** | Số đếm lần sửa của chứng từ; hai người cùng sửa thì người sau bị báo. |
| **Xóa mềm** | Chứng từ ẩn khỏi danh sách nhưng dữ liệu còn trong hệ thống. |
| **`?demo=1`** | Thêm vào địa chỉ trang để xem dữ liệu mẫu (chữ có "mock"). |
| **dryRun** (chạy thử) | Xem trước những dòng nào xóa được, chưa xóa thật. |
| **Domain (miền)** | Mỗi công ty dùng phần mềm là một miền riêng; không thấy dữ liệu của nhau. |


---

<!-- Nhóm: Điều chuyển, kiểm kê, lắp ráp, sổ tồn kho -->
# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: bảng thuật ngữ

**File này trả lời câu hỏi**: các từ khó hoặc từ dễ hiểu nhầm trong nhóm này nghĩa là gì, nói bằng lời thường.
Thuật ngữ sắp xếp theo thứ tự chữ cái tiếng Việt gần đúng, nhóm theo chủ đề để dễ tra. Tên hiển thị trên màn hình viết như người dùng thấy; tên kỹ thuật (nếu cần cho người hỗ trợ) để trong ngoặc.
Đối chiếu nguồn: tên cột/nút lấy từ giao diện `kho-portal/features/{dieu-chuyen, kiem-ke, lap-rap-thao-do}` và Docs; quy tắc lấy từ code `kho-backend/KhoApi` (xem các file `dckklr-*.md` cùng thư mục).

## 1. Chung cho cả nhóm (tồn kho)

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Tồn kho / Số lượng tồn | Số hàng đang có trong kho theo sổ phần mềm. Trên trang Vật tư hàng hóa là tổng mọi kho, mọi lô. |
| Sổ tác động tồn kho (`kho_stock_movements`) | Cuốn "sổ cái" của kho: mỗi lần chứng từ làm hàng tăng hay giảm, phần mềm ghi thêm một dòng. Dòng đã ghi không bị sửa số; muốn hủy thì đánh dấu "Đã hoàn tác". |
| Dòng tác động | Một dòng trong sổ: ngày nào, chứng từ nào, hàng nào, kho nào, lô/hạn/quy cách nào, tăng/giảm bao nhiêu. |
| Số dư (`kho_stock_balances`) | Con số "hiện còn bao nhiêu" tính sẵn cho từng tổ hợp hàng + kho + lô + hạn + quy cách để tra nhanh và chống xuất quá. |
| Khóa tồn | Bộ năm thứ xác định một số dư: hàng, kho, số lô, hạn sử dụng, các giá trị quy cách. Không phân biệt hoa thường, bỏ khoảng trắng hai đầu. |
| Hiệu lực / Đã hoàn tác | Hai trạng thái của dòng sổ. Hiệu lực = đang tính vào tồn. Đã hoàn tác = chứng từ đã bị xóa hoặc đã được sửa; giữ lại làm lịch sử, không tính vào tồn. |
| Hoàn tác | Đưa tồn về đúng như trước khi chứng từ xảy ra. Làm khi xóa hoặc sửa chứng từ. |
| Biến động ròng | Phần thay đổi thực sự khi sửa chứng từ = số mới trừ số cũ. Chỉ phần này được cộng/trừ vào tồn. |
| Không âm tại mọi ngày chứng từ | Quy tắc tồn không bao giờ được xuống dưới 0 ở bất kỳ ngày nào trong quá khứ, không chỉ hôm nay. |
| Dòng thời gian (ngày chứng từ, `Seq`) | Cách xếp các dòng sổ: trước theo ngày chứng từ, cùng ngày thì theo thứ tự đã ghi. |
| `Seq` | Số thứ tự ghi sổ tăng dần của công ty, dùng để xếp chứng từ cùng ngày. |
| ĐVT / ĐVT chính | Đơn vị tính. ĐVT chính là đơn vị gốc của hàng; mọi phép tính tồn đều quy về đơn vị này. |
| Tỷ lệ chuyển đổi | Hệ số đổi từ đơn vị khác sang ĐVT chính. Ví dụ 1 Thùng = 24 Chai (Nhân) hoặc 24 Chai = 1 Thùng (Chia). |
| SL theo ĐVT chính | Số lượng đã đổi sang đơn vị chính. Làm tròn 4 chữ số lẻ (kiểm kê làm tròn 2). |
| Lô, Hạn sử dụng (HSD) | Lô là mẻ hàng cùng ngày sản xuất; hạn sử dụng là ngày hết hạn của lô. Cùng hàng nhưng khác lô/hạn là hai khóa tồn khác nhau. |
| Mã quy cách | Thuộc tính phân biệt cùng một mặt hàng, ví dụ màu, kích thước, số khung. Mỗi hàng có tối đa 5 cột quy cách. |
| Serial | Quy cách có thể định danh từng chiếc (mỗi serial chỉ có 1 cái). Số lượng của serial chỉ là 0 hoặc 1. |
| Combo | Hàng "bó" gồm nhiều hàng con. Dòng combo chỉ dùng để tính ra các hàng con, không có tồn riêng và không ghi sổ. |
| Đóng băng hàng hóa | Tạm khóa nhập, xuất, chuyển kho của các cặp (hàng, kho) đang kiểm kê để số liệu đứng yên. Không chặn Giao hàng và Tồn đầu kỳ. |
| Chứng từ | Phiếu hay lệnh ghi lại một việc (phiếu điều chuyển, phiếu kiểm kê, lệnh lắp ráp...). |
| Chứng từ lùi ngày | Chứng từ có ngày trước ngày nhập liệu. Nhập lùi ngày thường không gây vấn đề; xuất hoặc xóa nhập lùi ngày có thể làm tồn âm ở một ngày. |
| Phiên bản (`version`) | Con số tăng mỗi lần sửa, dùng để phát hiện hai người cùng sửa một phiếu. |
| Nhật ký truy cập | Lịch sử ai làm gì, lúc nào trên chứng từ (thêm, sửa, xóa, xử lý chênh lệch...). |
| Tham chiếu | Liên kết giữa các chứng từ, ví dụ phiếu Nhập khác tham chiếu phiếu kiểm kê. Phiếu có tham chiếu thường khóa việc xóa chứng từ gốc. |
| Phân quyền | Quyền được làm gì. **Hiện chưa có hiệu lực**: mọi tài khoản đăng nhập làm được mọi việc. |

## 2. Điều chuyển

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Điều chuyển | Chuyển hàng từ kho này sang kho khác. |
| Phiếu điều chuyển (`PDC…`) | Chứng từ chuyển hàng giữa **hai kho** (một kho xuất, một kho nhập). |
| Phiếu điều chuyển nhiều kho (`PDCNK…`) | Một chứng từ trong đó **mỗi dòng** có cặp kho xuất/nhập riêng. |
| Yêu cầu điều chuyển | Yêu cầu do ứng dụng khác gửi về, chưa có nguồn nên bảng trống. |
| Kho xuất / Kho nhập | Kho hàng đi / kho hàng đến. |
| SL điều chuyển | Số lượng đưa đi khỏi kho xuất. Bị trừ ngay khi lưu phiếu. |
| SL thực nhận | Số lượng thật sự nhận ở kho nhập. Chỉ khi điền số này (lúc lập hoặc sửa phiếu) thì kho nhập mới được cộng. |
| Chênh lệch | SL điều chuyển trừ SL thực nhận. Phần "đang ở đường đi", chưa nằm ở kho nào. |
| Tình trạng thực hiện (phiếu điều chuyển) | Chờ nhập kho (chưa nhận gì), Nhập một phần (nhận chưa đủ), Đã nhập đủ (nhận ≥ điều chuyển). Tự tính, không có nút đổi tay. |
| Đánh dấu đủ | Ô tích tự động khi dòng nhận đủ; chỉ để xem. |
| Điều chuyển đủ tất cả VTHH | Nút đặt SL thực nhận bằng SL điều chuyển cho mọi dòng. |
| Xử lý chênh lệch | Đưa phần chênh lệch trở lại một kho bằng một phiếu nhập, kèm nguyên nhân. |
| Nhập kho xử lý chênh lệch (`PNK…`, loại phiếu thứ 5) | Phiếu nhập do hệ thống sinh khi xử lý chênh lệch. Không có trong danh sách loại khi bấm Thêm ở Nhập kho. |
| Nhập tại kho nhập / Nhập tại kho xuất | Hai lựa chọn nơi đưa phần chênh lệch về: kho nhận hoặc trả về kho đi. |
| Lệnh điều động số / Ngày điều động | Mã và ngày lệnh điều động nội bộ, nhập tay, không cần duy nhất. |
| Nhân bản | Sao chép phiếu thành phiếu mới (số và ngày mới, thực nhận về 0). |
| Điều chuyển nội bộ vị trí trong kho | Loại chứng từ có trong bộ lọc nhưng **chưa làm** (vị trí trong kho chưa có). |

## 3. Kiểm kê

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Kiểm kê | Đếm hàng thực tế rồi so với số trong sổ. |
| Yêu cầu kiểm kê (`YCKK…`) | Giấy đề nghị kiểm kê một kho. Từ đây sinh ra phiếu kiểm kê. |
| Phiếu kiểm kê (`PKK…`) | Chứng từ ghi số sổ sách, số đếm, chênh lệch của đợt kiểm kê. |
| Kiểm kê đến ngày | Ngày chốt số sổ sách (tính đến hết ngày đó). Không sửa được sau khi tạo. |
| Theo sổ sách | Số hàng theo phần mềm đến ngày chốt. |
| Theo kiểm kê | Số đếm thực tế người dùng nhập. |
| Chênh lệch (kiểm kê) | Theo kiểm kê trừ Theo sổ sách. Dương = thừa, âm = thiếu. |
| Xử lý (cột) | Nhập kho (thừa), Xuất kho (thiếu), Không xử lý (khớp). |
| Đã xử lý | Ô cho biết đã lập đủ phiếu nhập/xuất để điều chỉnh tồn. |
| Kiểm kê theo | Cách chọn hàng vào phiếu: Tất cả VTHH, Theo nhóm VTHH, hoặc Vật tư hàng hóa chọn tay. |
| Chi tiết theo | Mức chi tiết: không tích (theo hàng), Số lô/HSD, Mã quy cách, hoặc cả hai. Quyết định **loại phiếu** 0, 1, 2, 3. |
| Loại phiếu 0, 1, 2, 3 | Loại 0 chỉ theo hàng; 1 theo lô + hạn; 2 theo mã quy cách; 3 theo lô + quy cách. |
| Vật tư, hàng hóa ngoài danh sách | Hàng không có trong danh sách chụp lúc tạo nhưng thực tế đếm thấy; thêm tay trong tab này. |
| Thành viên tham gia | Danh sách nhân viên cùng kiểm kê. |
| Phẩm chất (Còn tốt 100%, Kém phẩm chất, Mất phẩm chất) | Phân loại chất lượng số đếm; chỉ ghi nhận, không làm đổi phiếu xử lý. |
| Bắt đầu kiểm kê | Chuyển phiếu từ Chưa thực hiện sang Đang kiểm kê (không tự đóng băng). |
| Nhập kết quả | Chế độ điền số đếm. |
| Lấy lại số tồn | Tính lại cột Theo sổ sách đến đúng ngày chốt, giữ số đã nhập. |
| Hoàn thành kiểm kê | Chốt kết quả. Dòng chưa nhập lấy 0; tự mở đóng băng. |
| Cập nhật tình trạng | Lùi phiếu đã hoàn thành về Chưa thực hiện hoặc Đang kiểm kê (chỉ khi chưa có phiếu xử lý). |
| Trạng thái khóa kiểm kê | Khóa (đang đóng băng) hoặc Không khóa. |
| Phiếu xử lý chênh lệch | Phiếu Nhập khác / Xuất khác lập từ phiếu kiểm kê để làm sổ khớp thực tế. |
| Nhập khác / Xuất khác | Loại phiếu nhập/xuất không thuộc mua hàng hay bán hàng, dùng cho điều chỉnh, lắp ráp, tháo dỡ, kiểm kê. |

## 4. Lắp ráp - Tháo dỡ

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Lệnh lắp ráp (`LLR…`) | Lệnh lắp thành phẩm từ linh kiện; theo dõi đã xuất/đã nhập. Không tự đổi tồn. |
| Lệnh tháo dỡ (`LTD…`) | Lệnh tháo hàng ra thành phần; ngược với lắp ráp. |
| Thành phẩm | Hàng có "tính chất Thành phẩm", là kết quả lắp ráp. |
| Linh kiện | Nguyên vật liệu cần để lắp một thành phẩm. |
| Định mức nguyên vật liệu | Danh sách linh kiện và số lượng cho một đơn vị thành phẩm, khai báo ở hàng hóa. |
| Hàng hóa (trong lệnh tháo dỡ) | Thứ bị tháo (bảng bên trái). |
| Thành phẩm tháo dỡ | Thứ thu được sau khi tháo (bảng bên phải). |
| Số lượng yêu cầu | Số lượng kế hoạch của dòng trong lệnh. |
| Số lượng đã xuất / đã nhập | Số thật đã ra/vào kho theo các phiếu tham chiếu lệnh; không sửa tay. |
| Lập phiếu xuất / Lập phiếu nhập | Nút sinh bản nháp phiếu Xuất khác / Nhập khác từ lệnh. |
| Mã dòng nguồn (`sourceLineNo`) | Số dòng của lệnh mà một dòng phiếu thuộc về, để tính đã xuất/đã nhập từng dòng. |
| Cảnh báo thừa | Hộp hỏi khi xuất/nhập quá yêu cầu; được phép tiếp tục. |
| Khóa thành phẩm | Khi lệnh đã có phiếu, bảng Thành phẩm (hoặc Hàng hóa ở tháo dỡ) bị chỉ đọc. |

## 5. Từ dễ hiểu nhầm

| Từ | Hiểu đúng |
|---|---|
| "Hoàn thành kiểm kê" | Chốt số liệu kiểm kê, **chưa** làm tồn kho đổi. Tồn chỉ đổi khi lưu phiếu Nhập khác/Xuất khác. |
| "Đã nhập đủ" của điều chuyển | Tổng thực nhận ≥ tổng điều chuyển. Không tự xử lý chênh lệch. |
| "Xóa phiếu" | Hoàn tác trong sổ (giữ lịch sử), không phải xóa vĩnh viễn dòng sổ. |
| "Đóng băng" | Khóa theo cặp hàng + kho trong phiếu, không khóa cả kho. |
| "Quy trình" (tab) | Tab để trống, chưa làm. |


---

<!-- Nhóm: Báo cáo, Tổng quan, Bàn làm việc -->
# Thuật ngữ: Báo cáo, Tổng quan, Bàn làm việc

File này trả lời câu hỏi: các từ khó thấy trên màn hình và trong tài liệu của nhóm Báo cáo, Tổng quan, Bàn làm việc nghĩa là gì bằng lời thường. Từ nào có tên kỹ thuật thì ghi trong ngoặc.

| Thuật ngữ | Giải nghĩa lời thường |
|---|---|
| Báo cáo | Bảng số liệu phần mềm tính sẵn từ dữ liệu kho để xem, không sửa được dữ liệu gốc. |
| Mẫu báo cáo (mẫu gốc, mẫu chuẩn) | Một loại báo cáo có sẵn trong phần mềm. Có 26 mẫu gốc, 20 đã làm xong. "Mẫu chuẩn" là cách hiển thị mặc định (cột, tên) của một báo cáo. |
| Mẫu biến thể | Bản sao của mẫu gốc do người dùng tự tạo với tên riêng. Dự kiến, chưa làm. |
| Mã báo cáo (`reportCode`) | Tên viết liền không dấu của một báo cáo, ví dụ `the-kho`. Không đổi nên yêu thích không bị mất. |
| Yêu thích (ngôi sao) | Đánh dấu báo cáo hay dùng; mỗi người một bộ riêng. |
| Chọn tham số | Hộp để chọn điều kiện xem báo cáo: kỳ, kho, hàng, nhóm... |
| Tham số đã lưu | Điều kiện lần xem trước của chính bạn. Mở lại báo cáo là tự chạy theo điều kiện đó. |
| Kỳ báo cáo | Khoảng thời gian cần xem, chọn theo mốc như "Tháng này", "Quý 4", "Năm nay" hoặc "Tùy chọn" (tự chọn từ ngày đến ngày). |
| Mốc kỳ (kỳ lưu theo mốc) | Nếu bạn chọn "Tháng này" thì lần sau mở lại ra "tháng này" của lúc đó, không cứng vào tháng cũ. |
| Thiết lập mẫu | Hộp để đổi tên báo cáo, thứ tự, ẩn/hiện, tên cột, độ rộng, ghim cột. Lưu riêng trên trình duyệt của bạn. |
| Ghim cột | Giữ một cột đứng yên bên trái khi kéo bảng sang ngang. |
| Hàng Tổng (Tổng cộng) | Dòng cuối bảng cộng toàn bộ kết quả, không chỉ trang đang xem. |
| Dòng nghiêng | Dòng chữ nghiêng dưới tên báo cáo, ghi kỳ, kho hoặc tiêu chí đã chọn. |
| Sổ tác động tồn kho (`kho_stock_movements`) | Cuốn "sổ cái" của kho: mỗi lần nhập, xuất, điều chuyển, tồn đầu kỳ ghi thêm dòng cộng hoặc trừ. Báo cáo tính từ sổ này. |
| Số dư tồn (`kho_stock_balances`) | Số tồn hiện tại theo hàng, kho, lô, hạn. Trang Tổng quan đọc số này. |
| Tồn đầu kỳ (Đầu kỳ) | Số còn trước ngày bắt đầu kỳ. Trong báo cáo Tổng hợp là số dư thật cộng mọi thứ trước kỳ. |
| Nhập kho, Xuất kho (trong báo cáo) | Tổng hàng vào, hàng ra trong kỳ. |
| Cuối kỳ (Tồn cuối kỳ) | Tồn đầu kỳ cộng nhập trừ xuất. |
| Tồn chạy (Tồn cộng dồn) | Số tồn sau từng dòng phiếu, cộng dồn từ trên xuống, ở Thẻ kho và Chi tiết tồn kho. |
| Thẻ kho | Sổ chi tiết một mặt hàng: từng phiếu, tồn đến đâu. |
| Số dư đầu kỳ / Số tồn đầu kỳ | Dòng đầu mỗi nhóm trong Thẻ kho/Chi tiết tồn kho ghi số còn trước kỳ. |
| Cộng cuối kỳ | Dòng cuối mỗi nhóm cộng nhập, xuất và ghi tồn cuối. |
| Hiển thị "Có nhập xuất tồn" / "Phát sinh nhập xuất" | Hai cách xem: hiện cả hàng chỉ có tồn, hoặc chỉ hàng có nhập hoặc xuất trong kỳ. |
| Điều chuyển chưa nhập kho | Hàng đã xuất khỏi kho đi nhưng kho nhận chưa nhận đủ (số chuyển trừ số thực nhận) và chưa xử lý chênh lệch. Hàng này đang "trên đường", chưa nằm trong tồn của kho nào. |
| Điều chuyển nội bộ | Chuyển hàng giữa hai kho cùng nằm trong danh sách kho bạn chọn xem. |
| Chênh lệch (điều chuyển) | Số chuyển trừ số thực nhận. |
| Xử lý chênh lệch | Thao tác ở màn Điều chuyển, sinh phiếu nhập cho phần thiếu, để đóng chênh lệch. |
| Đã xử lý / Chưa xử lý | Tình trạng của dòng điều chuyển có chênh lệch. Dòng không chênh lệch hoặc chưa nhận gì hiện "-". |
| Phiếu Tồn đầu kỳ | Phiếu khai số tồn ban đầu khi bắt đầu dùng phần mềm. |
| Lô, hạn sử dụng (hạn dùng) | Số lô sản xuất của hàng và ngày hết hạn. Một lô là một cặp (số lô, hạn dùng). |
| Số ngày còn hạn / quá hạn | Chênh lệch giữa hạn dùng và ngày cuối kỳ báo cáo (ở báo cáo theo lô), hoặc so với hôm nay (ở Tổng quan). |
| Mã quy cách | Đặc điểm phân biệt cùng một hàng, như màu, cỡ; tối đa 5 mã. |
| Nhập trước xuất trước (FIFO) | Khi xuất, coi như lấy hàng nhập cũ nhất ra trước; dùng để biết hàng còn lại nằm kho bao lâu. |
| Khoảng thời gian lưu kho / tuổi tồn | Nhóm hàng theo thời gian đã nằm kho (ví dụ 0-3 tháng, 3-6 tháng). |
| Bảng chéo | Bảng có hàng ở các dòng và kho ở các cột, ô giao nhau là số tồn. |
| Phân loại tồn theo tần suất bán ra | Xếp hàng vào nhóm A, B, C, D, E, F (Nhanh, Trung bình, Chậm) theo lượng bán trong N tháng. |
| Số lượng bán | Hàng xuất loại "Xuất kho bán hàng" trừ hàng nhập loại "Hàng bán bị trả lại". |
| Lệnh giao hàng | Lệnh điều xe/người đi giao nhiều đơn trong một chuyến. Mỗi đơn là một phiếu xuất kho. |
| COD | Tiền thu hộ khi giao hàng. |
| Số tiền thực thu | Tiền thực tế người giao đã thu. |
| Còn thiếu (giao hàng) | COD trừ tiền thực thu, không âm. |
| Tỷ lệ giao hàng thành công | Số đơn giao thành công chia tổng số đơn, nhân 100. |
| Tổng quan (Dashboard) | Trang chủ có 4 thẻ cảnh báo tồn kho. |
| Thẻ (card) | Một ô chữ nhật trên trang Tổng quan hoặc Bàn làm việc, có bảng hoặc số riêng, làm mới độc lập. |
| Tồn tối thiểu / tối đa | Mức tồn hàng hóa muốn giữ thấp nhất / cao nhất, khai trong danh mục Hàng hóa. |
| Combo | Hàng ghép từ nhiều hàng khác, không có tồn riêng; bị bỏ khỏi báo cáo và Tổng quan. |
| Hàng đang sử dụng / ngừng sử dụng | Trạng thái của hàng trong danh mục. |
| Số liệu tính đến | Giờ máy chủ lúc phần mềm tính số trên thẻ. |
| Bàn làm việc | Trang dự kiến gom các việc cần làm (lệnh, đơn, kiểm kê, điều chuyển, giao hàng). Hiện chỉ là khung số 0. |
| Cần thực hiện | Con số trên mỗi thẻ Bàn làm việc, dự kiến là Chưa thực hiện cộng Đang thực hiện (không cộng Quá hạn). Chưa chạy. |
| Huy hiệu (badge) | Con số nhỏ cạnh tên menu. Dự kiến ở "Bàn làm việc". Chưa làm. |
| Lịch gửi báo cáo định kỳ | Tính năng dự kiến tự gửi báo cáo theo lịch. Chưa làm. |
| ĐVT chính | Đơn vị tính chính của hàng; mọi số lượng quy về đơn vị này. |
| T1 (hàng "T1 -") | Nhóm 12 hàng thử có tên bắt đầu "T1 -" dùng để đối chiếu số với MISA trong tài liệu. |
| MISA | Phần mềm kế toán/kho tham chiếu; số báo cáo được đối chiếu với MISA ở các tài liệu riêng. |
| Miền (domain) | Một công ty/tổ chức dùng phần mềm; dữ liệu mỗi miền tách biệt. |
| Toast | Thông báo nhỏ hiện vài giây ở góc màn hình. |

