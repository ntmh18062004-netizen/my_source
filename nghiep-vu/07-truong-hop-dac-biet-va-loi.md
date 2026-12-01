# Trường hợp đặc biệt và lỗi

File này trả lời: khi nào bị chặn, thông báo gì, hủy/xóa/hoàn tác ra sao, dữ liệu cũ, hai người cùng thao tác, phân quyền.


---

<!-- Nhóm: Danh mục -->
# Danh mục và dữ liệu gốc: trường hợp đặc biệt và thông báo lỗi

**File này trả lời câu hỏi:** khi làm việc với danh mục mà gặp tình huống không bình thường (làm dở, bị chặn, xóa, dữ liệu cũ, hai người cùng làm, khác quyền) thì phần mềm xử lý thế nào, và câu thông báo người dùng sẽ thấy là gì (nguyên văn).
Phần 1 là danh sách thông báo nguyên văn theo từng danh mục. Phần 2 là các trường hợp đặc biệt của từng nghiệp vụ chính. Phần 3 là các tình huống chung.
Nhãn: `[ĐÃ XÁC MINH]` đã đọc code; `[THEO TÀI LIỆU]` chỉ có trong Docs; `[SUY RA]`; `[CHƯA XÁC MINH]`. BE `7415193`, FE `869846a`, 09/11/2026. Thông báo lấy từ `kho-backend/KhoApi/Share/Resources/MessageResources/MessageResources.Kho.cs` (số dòng ghi kèm); có thêm bản tiếng Anh ở nửa sau cùng file.

---

## 1. Thông báo lỗi nguyên văn

### 1.1 Quy ước mã lỗi và mã HTTP
Mã lỗi `KHO_...` kết thúc bằng hậu tố nào thì máy chủ trả mã HTTP tương ứng (`Share/Utilities/ApiResponseHttpMapper.cs:48-86`): `_NOT_FOUND` = 404; `_NOT_ALLOWED`, `_DUPLICATED`, `_IN_USE`, `SYNC_IN_PROGRESS` = 409; `_REQUIRED`, `_INVALID` = 400; `SYNC_SOURCE_FAILED` (BaseIndex lỗi) = 502; mã không khớp hậu tố nào = 500. [ĐÃ XÁC MINH]
Người dùng chỉ thấy **câu thông báo** (hiện dạng thông báo đỏ góc màn hình hoặc tô đỏ đúng ô có lỗi nhờ trường `field` đi kèm), không thấy mã.

### 1.2 Cơ cấu tổ chức (dòng 13-17)
| Mã | Thông báo |
|---|---|
| `KHO_ORG_UNIT_NOT_FOUND` | Không tìm thấy đơn vị trong cơ cấu tổ chức |
| `KHO_ORG_UNIT_TAX_CODE_INVALID` | Mã số thuế không hợp lệ (10 chữ số hoặc dạng XXXXXXXXXX-XXX) |
| `KHO_ORG_UNIT_SYNC_IN_PROGRESS` | Đang đồng bộ cơ cấu tổ chức, vui lòng thử lại sau |
| `KHO_ORG_UNIT_SYNC_SOURCE_FAILED` | Không lấy được dữ liệu cơ cấu tổ chức từ BaseIndex |
| `KHO_ORG_UNIT_SYNC_SUCCESS` | Đồng bộ cơ cấu tổ chức thành công |

### 1.3 Nhân viên (dòng 18-22)
`Đang đồng bộ nhân viên, vui lòng thử lại sau` · `Không lấy đủ dữ liệu nhân viên từ BaseIndex, dữ liệu cũ được giữ nguyên` · `Đồng bộ nhân viên thành công` · `Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100)` · `Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ`.

### 1.4 Nhà cung cấp (dòng 38-55) và Khách hàng (dòng 56-73)
Hai danh mục có bộ thông báo giống nhau, chỉ đổi chữ "nhà cung cấp" / "khách hàng".

| Tình huống | Thông báo (Nhà cung cấp) | Bản Khách hàng |
|---|---|---|
| Không thấy | Không tìm thấy nhà cung cấp | Không tìm thấy khách hàng |
| Thiếu mã | Mã nhà cung cấp không được để trống | Mã khách hàng không được để trống |
| Thiếu tên | Tên nhà cung cấp không được để trống | Tên khách hàng không được để trống |
| Trùng mã | Mã nhà cung cấp đã tồn tại | Mã khách hàng đã tồn tại |
| Sai dữ liệu | Thông tin nhà cung cấp không hợp lệ | Thông tin khách hàng không hợp lệ |
| Xóa bị chặn | Không thể xóa vì nhà cung cấp đã phát sinh nghiệp vụ | Không thể xóa vì khách hàng đã phát sinh nghiệp vụ |
| Sửa bị chặn | Không thể sửa nhà cung cấp này | Không thể sửa khách hàng này |
| Đổi loại bị chặn | Không thể đổi loại (tổ chức / cá nhân) của nhà cung cấp này | ... của khách hàng này |
| Ngừng bị chặn | Không thể ngừng sử dụng nhà cung cấp này | ... khách hàng này |
| Sử dụng lại bị chặn | Không thể sử dụng lại nhà cung cấp này | ... khách hàng này |
| Hàng loạt sai | Yêu cầu xóa hàng loạt không hợp lệ (chọn từ 1 đến 100 nhà cung cấp) | ... 100 khách hàng |
| Xóa bản đồng bộ | Không thể xóa nhà cung cấp đồng bộ từ BaseIndex (chỉ có thể ngừng sử dụng) | ... khách hàng đồng bộ ... |
| Trạng thái nguồn lạ | Trạng thái của nhà cung cấp từ BaseIndex chưa xác định được ý nghĩa nên chưa thể đổi trong kho | ... của khách hàng ... |
| Đang đồng bộ | Đang đồng bộ nhà cung cấp, vui lòng thử lại sau | ... khách hàng ... |
| BaseIndex lỗi | Không lấy đủ dữ liệu nhà cung cấp từ BaseIndex, dữ liệu cũ được giữ nguyên | ... khách hàng ... |
| Thành công | Đồng bộ nhà cung cấp thành công | Đồng bộ khách hàng thành công |

Thêm hai thông báo chung: `Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100)` và `Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ`.
Cảnh báo ở giao diện (không phải lỗi, vẫn lưu được): `Mã số thuế không đúng định dạng (10 chữ số, hoặc 10 chữ số - 3 chữ số). Vẫn có thể lưu.` (`kho-portal/features/party/utils/partyForm.ts:146`).

### 1.5 Phương tiện vận chuyển (dòng 23-37)
Không tìm thấy phương tiện vận chuyển · Mã phương tiện không được để trống · Tên phương tiện không được để trống · Biển kiểm soát không được để trống · Mã phương tiện đã tồn tại · Biển kiểm soát đã tồn tại · Thông tin phương tiện không hợp lệ · Người phụ trách không hợp lệ · Không thể xóa vì phương tiện đã phát sinh nghiệp vụ · Không thể sửa phương tiện này · Không thể ngừng sử dụng phương tiện này · Không thể sử dụng lại phương tiện này · Yêu cầu thao tác hàng loạt không hợp lệ (chọn từ 1 đến 100 phương tiện) · Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100) · Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ.

### 1.6 Đơn vị tính (dòng 74-89)
Không tìm thấy đơn vị tính · Đơn vị tính không được để trống · Đơn vị tính đã tồn tại · Thông tin đơn vị tính không hợp lệ · Không thể xóa vì đơn vị tính đã phát sinh nghiệp vụ · Không thể sửa đơn vị tính này · Không thể ngừng sử dụng đơn vị tính này · Không thể sử dụng lại đơn vị tính này · Yêu cầu thao tác hàng loạt không hợp lệ (chọn từ 1 đến 100 đơn vị tính) · Không thể xóa đơn vị tính đồng bộ từ BaseIndex (chỉ có thể ngừng sử dụng) · Trạng thái của đơn vị tính từ BaseIndex chưa xác định được ý nghĩa nên chưa thể đổi trong kho · Đang đồng bộ đơn vị tính, vui lòng thử lại sau · Không lấy đủ dữ liệu đơn vị tính từ BaseIndex, dữ liệu cũ được giữ nguyên · Đồng bộ đơn vị tính thành công.

### 1.7 Kho (dòng 90-108, 376)
Không tìm thấy kho · Mã kho không được để trống · Tên kho không được để trống · Mã kho đã tồn tại · Thông tin kho không hợp lệ · Chi nhánh không được để trống · Chi nhánh không hợp lệ (không tồn tại, không phải công ty/chi nhánh hoặc đã ngừng hoạt động) · Không thể xóa vì kho đã phát sinh nghiệp vụ · Không thể sửa kho này · Không thể ngừng hoạt động kho này · Không thể hoạt động lại kho này · Yêu cầu xóa hàng loạt không hợp lệ (chọn từ 1 đến 100 kho) · Không thể xóa kho đồng bộ từ BaseIndex (chỉ có thể ngừng hoạt động) · Trạng thái của kho từ BaseIndex chưa xác định được ý nghĩa nên chưa thể đổi trong kho · Đang đồng bộ kho, vui lòng thử lại sau · Không lấy đủ dữ liệu kho từ BaseIndex, dữ liệu cũ được giữ nguyên · Đồng bộ kho thành công · **Kho đã phát sinh nghiệp vụ với chi nhánh <{0}>, không thể bỏ chi nhánh này** (`<{0}>` được thay bằng tên chi nhánh).
Kho chỉ có **Xóa** hàng loạt, không có "ngừng hoạt động hàng loạt".

### 1.8 Nhóm vật tư hàng hóa (dòng 109-123, 130)
Không tìm thấy nhóm vật tư, hàng hóa · Mã nhóm không được để trống · Tên nhóm không được để trống · Mã nhóm đã tồn tại · Thông tin nhóm không hợp lệ · Nhóm cha không hợp lệ (không tồn tại, là chính nhóm này hoặc nhóm con cháu của nó, hoặc đang ngừng sử dụng) · Cây nhóm vượt quá 10 cấp · Không thể xóa vì nhóm đã phát sinh nghiệp vụ · Nhóm còn nhóm con, hãy xóa hoặc chuyển nhóm con trước · Nhóm cha đang ngừng sử dụng, hãy sử dụng lại nhóm cha trước · Không thể sửa nhóm này · Không thể ngừng sử dụng nhóm này · Không thể sử dụng lại nhóm này · Số dòng/trang không hợp lệ... · Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ · (dùng trong form hàng hóa) Nhóm vật tư, hàng hóa không hợp lệ (không tồn tại, đã ngừng sử dụng hoặc bị lặp).

### 1.9 Vật tư hàng hóa (dòng 124-154)
| Tình huống | Thông báo nguyên văn |
|---|---|
| Không thấy | Không tìm thấy vật tư, hàng hóa |
| Thiếu mã / tên | Mã hàng không được để trống · Tên hàng không được để trống |
| Trùng mã | Mã hàng đã tồn tại |
| Dữ liệu sai | Thông tin vật tư, hàng hóa không hợp lệ (độ dài, giá trị hoặc tính chất) |
| Đơn vị chính | Đơn vị tính chính không hợp lệ (không tồn tại hoặc đã ngừng sử dụng) |
| Đơn vị chuyển đổi | Đơn vị chuyển đổi không hợp lệ (chưa chọn đơn vị, trùng đơn vị, tỷ lệ phải lớn hơn 0 và tối đa 4 chữ số lẻ) |
| Thiếu đơn vị chính | Phải chọn đơn vị tính chính trước khi khai báo đơn vị chuyển đổi |
| Quy cách sai | Mã quy cách không hợp lệ (thiếu hoặc trùng tên, không được vừa cho phép trùng vừa là serial) |
| Quy cách chưa chọn loại | Quy cách đã sử dụng phải chọn Cho phép trùng hoặc Là serial |
| Công thức sai | Công thức tính số lượng không hợp lệ |
| Tồn kho | Tồn kho tối đa phải lớn hơn hoặc bằng tồn kho tối thiểu (và các giá trị không âm, tối đa 4 chữ số lẻ) |
| Nhà cung cấp | Nhà cung cấp không hợp lệ (chưa chọn, không tồn tại hoặc đã ngừng sử dụng) · Nhà cung cấp trùng mã hàng của nhà cung cấp |
| Định mức | Nguyên vật liệu không hợp lệ (chưa chọn, không tồn tại, đã ngừng, là combo, đơn vị hoặc số lượng sai) · Mỗi nguyên vật liệu chỉ được khai báo một dòng · Định mức bị vòng lặp (nguyên vật liệu lại dùng chính thành phẩm này) |
| Combo | Hàng hóa chi tiết trong combo không hợp lệ (chưa chọn, không tồn tại, đã ngừng, là combo, đơn vị hoặc số lượng sai) · Mỗi hàng hóa chỉ được khai báo một dòng trong combo · Combo phải có ít nhất một hàng hóa chi tiết |
| Xóa bị chặn | Không thể xóa vì vật tư, hàng hóa đã có phát sinh |
| Đổi tính chất | Vật tư hàng hóa đã có phát sinh. Bạn phải xóa các phát sinh liên quan trước khi chọn lại tính chất. |
| Đổi đơn vị chính (hỏi) | Bạn vừa sửa lại thông tin Đơn vị tính chính của vật tư. Nếu đã tồn tại chứng từ có chứa Đơn vị tính chính cũ, bạn có muốn phần mềm tự động cập nhật lại Đơn vị tính chính mới cho tất cả các chứng từ đó không? |
| Bỏ/đổi đơn vị đang dùng | Đơn vị đang được dùng trong định mức hoặc combo, không thể bỏ hoặc đổi |
| Đổi quy cách đã phát sinh | Vật tư hàng hóa đã có phát sinh. Không thể thêm, bớt, đổi tên quy cách hoặc đổi Cho phép trùng / Là serial. |
| Ngừng / sử dụng lại | Không thể ngừng sử dụng vật tư, hàng hóa này · Không thể sử dụng lại vật tư, hàng hóa này |
| Hàng loạt | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 vật tư, hàng hóa) |
| Trang / lọc | Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100) · Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ |

Hộp thoại giao diện đi kèm: **Cảnh báo** (nút **Đóng**, **Xem phát sinh**) và **Sửa đơn vị tính** (**Hủy / Không cập nhật / Cập nhật**). `[ĐÃ XÁC MINH]` `ItemFormDialog.tsx:281,615`; `ItemReferencesDialog.tsx:140-145`.
Thông báo của **Kiểm tra công thức** (do `ItemFormula.Check` trả, hiện ngay dưới ô công thức): Công thức không được để trống · Công thức quá dài (tối đa 500 ký tự) · Thừa dấu ngoặc đóng · Thiếu toán tử giữa hai giá trị · Thiếu dấu ngoặc đóng · Thiếu dấu ] đóng biến · Biến không hợp lệ: [tên] · Công thức chia cho 0 · Công thức chưa đầy đủ · Toán tử đặt sai vị trí · Ký tự không hợp lệ: "x" · Số thiếu phần thập phân sau dấu "." · Công thức cho kết quả không hợp lệ · Công thức hợp lệ. (`Services/Items/ItemFormula.cs:28-158`) [ĐÃ XÁC MINH]

### 1.10 Thông báo của giao diện (không đi qua máy chủ)
- `Chức năng xuất Excel đang được phát triển` (Nhân viên, Kho, Đơn vị tính, Phương tiện, Nhà cung cấp, Khách hàng), `Chức năng xuất file đang được phát triển` (Cơ cấu tổ chức), `Chức năng nhập từ Excel đang được phát triển`, `Chức năng in mã vạch/mã QR đang được phát triển` (Vật tư hàng hóa). [ĐÃ XÁC MINH] ví dụ `features/vat-tu-hang-hoa/pages/VatTuHangHoaPage.tsx:330`.
- Nút tải ảnh của hàng: nhãn nổi `Đang được phát triển` (`ItemFormDialog.tsx:420`).
- Xóa: **Xác nhận xóa**; đóng form dở: **Thoát và không lưu?** (`ConfirmDialogs.tsx`). Đồng bộ xong: `Đồng bộ thành công: thêm N, cập nhật N, ngừng N` (Cơ cấu tổ chức, Nhân viên), `Đồng bộ thành công: thêm N, cập nhật N, không còn ở nguồn N` (NCC, KH, ĐVT, Kho).
- Lỗi đồng bộ không có thông báo riêng từ máy chủ: `Đồng bộ <đối tượng> thất bại` (`CoCauToChucPage.tsx:80`, `NhanVienPage.tsx:88`, `PartySyncButton.tsx:48`).

---

## 2. Trường hợp đặc biệt theo từng nghiệp vụ

Mỗi bảng có 6 hàng: bình thường / làm một phần; bị chặn; hủy-xóa-hoàn tác; dữ liệu cũ; hai người cùng thao tác; phân quyền khác nhau.

### 2.1 Đồng bộ từ BaseIndex (Cơ cấu tổ chức, Nhân viên, NCC, KH, Đơn vị tính, Kho)
| Khía cạnh | Mô tả |
|---|---|
| Bình thường / một phần | Cơ cấu tổ chức, Nhân viên: **tất cả hoặc không** (thiếu bản ghi so với `total` thì không ghi gì). NCC, KH, ĐVT, Kho: **từng dòng**: dòng thiếu mã/tên/chi nhánh bị bỏ qua và báo, dòng tốt vẫn ghi (`Services/Integration/SourceSync.cs:147,166,188,195`). Ví dụ Kho: `KHO8872: thiếu chi nhánh`; thông báo liệt kê tối đa 5 rồi "và N kho khác". |
| Bị chặn | Đang có đồng bộ khác chạy: "Đang đồng bộ ..., vui lòng thử lại sau" (409). BaseIndex lỗi hoặc token hết hạn: "Không lấy ... từ BaseIndex ..., dữ liệu cũ được giữ nguyên" (502). Chưa đồng bộ Cơ cấu tổ chức mà đồng bộ Kho: các kho không tìm được chi nhánh bị bỏ qua. |
| Hủy / xóa / hoàn tác | Không có nút "hoàn tác đồng bộ". Bản ghi biến mất ở nguồn **không bị xóa**, chỉ đánh dấu ngừng / "Không còn ở nguồn" (để chứng từ cũ vẫn tham chiếu được). Bản ghi quay lại ở nguồn thì tự được kích hoạt lại ở lần đồng bộ sau (`OrgUnitSyncPlanner.cs:112`). |
| Dữ liệu cũ | Tên đơn vị tính nguồn có khoảng trắng cuối ("THÙNG ") được cắt. Mã khách hàng đồng bộ giữ nguyên như nguồn (không đổi về `KH00001`). Ngày sinh bất thường của nhân viên (`1000-10-10...`) không hiển thị, không ảnh hưởng. Trạng thái nguồn lạ (khác 0 và 1) hiển thị nguyên số, **không** đổi trạng thái được trong kho. |
| Hai người | Khóa theo công ty **trong bộ nhớ một máy chủ** (`OrgUnitService.cs:34`, `EmployeeService.cs:26`): người thứ hai nhận "Đang đồng bộ...". Nếu chạy nhiều bản máy chủ cùng lúc thì khóa không chặn chéo `[SUY RA]`. |
| Phân quyền | Ai đăng nhập cũng bấm đồng bộ được (`useKhoPermission.ts`, `KhoPermissionAttribute.cs:25`). BaseIndex nhận **JWT của người bấm**: người đó phải có quyền xem dữ liệu ở BaseIndex, nếu không đồng bộ thất bại `[THEO TÀI LIỆU]`. |

### 2.2 Cơ cấu tổ chức: sửa Mã số thuế
| Khía cạnh | Mô tả |
|---|---|
| Bình thường | Nhập `0123456789` hoặc `0123456789-001`; lưu ghi người và thời điểm sửa. |
| Bị chặn | Sai định dạng: "Mã số thuế không hợp lệ (10 chữ số hoặc dạng XXXXXXXXXX-XXX)". Không có nút thêm/sửa các trường khác. |
| Hủy / xóa | Xóa mã (để trống) được phép nhưng giao diện hỏi xác nhận trước. Không có xóa nút. |
| Dữ liệu cũ | Đồng bộ sau **không ghi đè** mã số thuế đã sửa; nếu nguồn sau này có mã số thuế thì giá trị sửa ở kho thắng, nguồn chỉ điền khi kho đang trống `[THEO TÀI LIỆU]`. |
| Hai người | Người lưu sau thắng. |
| Phân quyền | Như chung. |

### 2.3 Đơn vị tính
| Khía cạnh | Mô tả |
|---|---|
| Bình thường / một phần | Thêm "Thùng"; đồng bộ thêm "Cốc", "Đũa". Đồng bộ trùng tên với đơn vị tự tạo ("Cái", "THÙNG"): bỏ qua và báo, phần còn lại vẫn ghi. |
| Bị chặn | "Đơn vị tính không được để trống"; "Đơn vị tính đã tồn tại" (so không phân biệt hoa thường, giữ dấu: "kg" trùng "Kg", "Bó" khác "Bộ"). Bản ghi đồng bộ: "Không thể sửa đơn vị tính này". |
| Hủy / xóa | Xóa chỉ khi không hàng nào dùng: "Không thể xóa vì đơn vị tính đã phát sinh nghiệp vụ". Ngừng sử dụng luôn được. Xóa mềm: tên dùng lại được. |
| Dữ liệu cũ | Hàng đã dùng đơn vị bị ngừng vẫn giữ đơn vị đó (hiện mờ); chỉ không chọn được cho hàng mới. |
| Hai người | Cùng thêm "Cái": chỉ mục duy nhất chặn bản thứ hai → "Đơn vị tính đã tồn tại" (`UnitService.cs:125`). |
| Phân quyền | Như chung. |

### 2.4 Nhóm vật tư hàng hóa
| Khía cạnh | Mô tả |
|---|---|
| Bình thường | Thêm nhóm gốc rồi nhóm con. Sao chép bỏ trống mã (phải nhập mã mới). |
| Bị chặn | Mã trùng; nhóm cha không hợp lệ; vượt 10 cấp; xóa nhóm còn con; xóa nhóm còn hàng; sử dụng lại khi cha đang ngừng (xem 1.8). |
| Hủy / xóa | Xóa mềm. Ngừng sử dụng nhóm cha **ngừng cả cây con**. Sử dụng lại chỉ riêng nhóm đó. |
| Dữ liệu cũ | Hàng đã gắn một nhóm nay ngừng vẫn giữ nhóm; ô chọn nhóm trong form Sửa hiện nhóm đó mờ, không chọn lại được nếu bỏ ra. Nhóm "HH - Hàng hóa" trong dữ liệu MISA là một nhóm bình thường. |
| Hai người | A chuyển nhóm X vào nhóm Y, B đồng thời chuyển Y vào X: hai thao tác đều kiểm tra độc lập ở thời điểm của mình; khả năng tạo vòng lặp khi hai yêu cầu cùng lúc: `[CHƯA XÁC MINH]` (không thấy khóa giao dịch trong `ItemGroupService`). |
| Phân quyền | Như chung. |

### 2.5 Vật tư hàng hóa
| Khía cạnh | Mô tả |
|---|---|
| Bình thường / một phần | Tạo hàng chỉ với Mã, Tên (các ô khác tùy chọn). Combo phải có ít nhất 1 hàng chi tiết. Thành phẩm có hoặc không có định mức. Hàng tạo xong có tồn 0,00 và hiện ở nút **Hết hàng**. |
| Bị chặn | Danh sách ở 1.9. Đặc biệt: đã có phát sinh thì **không đổi tính chất**, **không đổi cấu hình quy cách**, **không bỏ/đổi đơn vị đang dùng**, **không xóa**. Mã hàng vẫn **sửa được** khi đã phát sinh (chứng từ lưu mã nội bộ nên không đứt) `[THEO TÀI LIỆU]`. |
| Hủy / xóa / hoàn tác | Xóa mềm. Đổi đơn vị chính: **Hủy** (không lưu gì) / **Không cập nhật** (phiếu cũ giữ đơn vị cũ, đơn vị cũ phải còn trong danh sách đơn vị chuyển đổi) / **Cập nhật** (đổi đơn vị trên mọi phiếu, **giữ nguyên số lượng, không quy đổi**). Đổi tính chất khi chưa phát sinh sẽ **xóa** phần không còn áp dụng (định mức nếu rời Thành phẩm; hàng chi tiết nếu rời Combo...) sau khi hỏi xác nhận. |
| Dữ liệu cũ | Hàng có quy cách dùng nhưng chưa chọn "Cho phép trùng" hay "Là serial" (cấu hình trước khi siết luật ngày 28/10) sẽ **bị từ chối khi lưu lại** với "Quy cách đã sử dụng phải chọn Cho phép trùng hoặc Là serial" cho tới khi chọn `[SUY RA]` từ `ItemRules.cs:180`. Cột Phương pháp xuất kho, Kho ngầm định, Vị trí ngầm định luôn trống. Hình ảnh chưa có. |
| Hai người | Cùng thêm mã `HH00003`: chỉ mục duy nhất giữ bản đầu, bản sau "Mã hàng đã tồn tại" (`ItemService.cs:203-206`). Hai người cùng sửa một hàng: **người lưu sau ghi đè toàn bộ** các trường (không có khóa phiên bản) (`ItemRepository.cs:55-66`). |
| Phân quyền | Như chung. |
| Lô / hạn dùng | Không khai ở hàng; nhập ở chứng từ (Số lô tối đa 100 ký tự; hạn dùng là ngày, tùy chọn) (`OpeningStockRules.cs:36,82,84`). Hàng "có serial": mỗi serial số lượng **1**, tổng các dòng quy cách phải bằng số lượng mã hàng: "Số lượng mã quy cách của mã hàng <{0}> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." `[ĐÃ XÁC MINH]` `MessageResources.Kho.cs:163-164`. |
| Quy đổi đơn vị | Sai số làm tròn 4 chữ số lẻ khi nhập nhiều lần lẻ (xem công thức C3). Ví dụ 30 phiếu × 1 Gói quy đổi 1/30 Thùng cộng lại 0,9990 Thùng, không phải 1. |

### 2.6 Kho
| Khía cạnh | Mô tả |
|---|---|
| Bình thường / một phần | Kho gắn 1-50 chi nhánh. Kho đồng bộ chỉ sửa được Mã kho kế toán và Vị trí địa lý. |
| Bị chặn | Mã trùng; thiếu chi nhánh; chi nhánh mới chọn đã ngừng; xóa kho có chứng từ; **bỏ chi nhánh đã có phiếu**: "Kho đã phát sinh nghiệp vụ với chi nhánh <Chi nhánh Hà Đông>, không thể bỏ chi nhánh này". |
| Hủy / xóa | Xóa mềm; ngừng hoạt động luôn được (trừ trạng thái nguồn lạ). |
| Dữ liệu cũ | Chi nhánh đã gán từ trước mà nút nay ngừng hoạt động vẫn giữ, bỏ ra được (trừ khi đã phát sinh). |
| Hai người | Cùng thêm mã kho: chỉ mục duy nhất (`WarehouseService.cs:119`). |
| Phân quyền | Như chung. |

### 2.7 Nhà cung cấp / Khách hàng
| Khía cạnh | Mô tả |
|---|---|
| Bình thường / một phần | Tổ chức hoặc Cá nhân. Kho lưu NCC và KH **tách đôi** nếu một đối tác vừa mua vừa bán (hai bản ghi, không liên kết). |
| Bị chặn | Mã trùng; xóa bản ghi đã có phiếu hoặc (với NCC) đang gắn vào hàng; xóa/đổi loại bản ghi đồng bộ. Mã số thuế sai chỉ cảnh báo. |
| Hủy / xóa | Xóa mềm; ngừng sử dụng luôn được. Sao chép bản ghi đồng bộ tạo bản **tự tạo** mới. |
| Dữ liệu cũ | Khách đồng bộ loại **Cá nhân** có số điện thoại nguồn lưu ở cột Điện thoại nhưng form Cá nhân không có ô đó, chỉ thấy ở bảng. Mã số thuế nguồn 12 chữ số vẫn lấy. Loại nguồn thiếu hoặc lạ → Tổ chức (`CustomerSync.cs:15`). |
| Hai người | Cùng thêm mã: bị chặn trùng. |
| Phân quyền | Như chung. |

### 2.8 Phương tiện vận chuyển
| Khía cạnh | Mô tả |
|---|---|
| Bình thường | Xe mới: Sẵn sàng, 0 lệnh. Người phụ trách tùy chọn. |
| Bị chặn | Mã/biển trùng (biển so sau khi bỏ khoảng trắng, `-`, `.`); người phụ trách không phải nhân viên đang làm việc; xóa xe đã có phiếu điều chuyển hoặc lệnh giao hàng. |
| Hủy / xóa | **Ngừng sử dụng không bị chặn** dù xe đang trong lệnh chạy (ý tưởng chặn trong Docs mục 8 **chưa làm**). |
| Dữ liệu cũ | Người phụ trách đã nghỉ việc vẫn hiện, gỡ được. Xe không khai trọng tải dùng hạn mức mặc định (xe máy 55 kg, ô tô 2000 kg). |
| Hai người | Chỉ mục duy nhất theo mã. |
| Phân quyền | Như chung. |

---

## 3. Tình huống chung

### 3.1 Phân quyền khác nhau
- **Không có phân quyền chức năng.** Người xem, người nhập, người quản trị đều thêm/sửa/xóa/đồng bộ như nhau: `useKhoPermission` luôn trả `true` (`kho-portal/shared/hooks/useKhoPermission.ts`), `KhoPermissionAttribute` không kiểm gì (`Middlewares/KhoPermissionAttribute.cs:25`). [ĐÃ XÁC MINH]
- **Chỉ có quyền vào trang** theo `pageId` (SSO): người không có quyền trang không thấy menu và không vào được (`layout/KhoPortal.tsx:46-51`). Chủ sở hữu (`isOwner`) luôn vào được. [ĐÃ XÁC MINH]

### 3.2 Dữ liệu tách theo công ty
Mọi truy vấn lọc theo `DomainId` lấy từ đăng nhập; không nhận từ giao diện. Công ty A không thấy danh mục công ty B. `[THEO TÀI LIỆU]` (Co-cau-to-chuc.md mục 9); khóa đồng bộ cũng theo `DomainId`.

### 3.3 Thiết lập bảng dữ liệu và bộ lọc
Thiết lập bảng (ẩn/hiện, độ rộng, ghim, tên hiển thị) **lưu trong trình duyệt theo từng người dùng**, không ở máy chủ: đổi máy hoặc xóa dữ liệu trình duyệt thì quay về mặc định. Bộ lọc cột **không lưu** khi tải lại trang. `[THEO TÀI LIỆU]`.

### 3.4 Dữ liệu mẫu (Seed hàng hóa)
Bộ 15 hàng `T1 - ...` (HH00001-HH00015) là dữ liệu thử đã nạp vào DB dev ngày 03/11/2026 (Seed-hang-hoa.md). Nếu thấy hàng mang tiền tố `T1 - ` trong môi trường thật thì đó là dữ liệu thử, xóa được khi chưa có phát sinh; nếu đã có phiếu thì phải xóa phát sinh trước (hoặc ngừng sử dụng). Phần mềm không tự nạp lại. `[THEO TÀI LIỆU]`.


---

<!-- Nhóm: Nhập kho, tồn đầu kỳ, đơn mua hàng (Kafka) -->
# Nhập kho, Tồn đầu kỳ, đơn mua hàng: trường hợp đặc biệt và thông báo lỗi

**File này trả lời câu hỏi gì?** Khi làm không theo đường thẳng thì chuyện gì xảy ra: làm một phần, bị chặn (thông báo nguyên văn), hủy/xóa/hoàn tác, dữ liệu cũ, hai người cùng thao tác, phân quyền khác nhau. Mỗi nghiệp vụ chính có một mục; cuối file là bảng tra mọi thông báo lỗi.

Nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Thông báo lấy nguyên văn từ `kho-backend/KhoApi/Share/Resources/MessageResources/MessageResources.Kho.cs` (viết tắt **MR.Kho**) và hộp thoại ở `kho-portal/features/...`. Chỗ có `{…}` hoặc `<…>` là phần phần mềm tự điền (mã hàng, mã kho, số chứng từ).

---

## 1. Lệnh nhập kho

| Tình huống | Chuyện gì xảy ra | Thông báo nguyên văn | Nguồn |
|---|---|---|---|
| **Bình thường** | Lưu tạm → Đang thực hiện; Hoàn thành → sinh phiếu, tồn tăng | Toast "Lưu tạm lệnh nhập kho" / "Sửa lệnh nhập kho" / "Hoàn thành lệnh nhập kho" | FE `InboundOrderForm.tsx:240` |
| **Làm một phần** | SL thực nhập < SL yêu cầu: Lưu tạm không nhắc; Hoàn thành hiện hộp Hủy/Tiếp tục; Tiếp tục thì phiếu theo số thực nhập | Tiêu đề "Số lượng thực nhập chưa đủ so với yêu cầu"; nội dung "Số lượng thực nhập của mặt hàng <mã; mã> đang chưa đủ so với số lượng yêu cầu trên lệnh. Việc nhập kho có thể dẫn đến sai lệch dữ liệu so với chứng từ nguồn, gây khó khăn cho việc kiểm soát dữ liệu sau này. Vui lòng kiểm tra lại trước khi tiếp tục!" | FE `InboundOrderForm.tsx:555-585` |
| **Thừa** | Hộp tiêu đề "Số lượng thực nhập vượt quá yêu cầu", nội dung tương tự "…đang vượt quá số lượng yêu cầu trên lệnh." | — | cùng chỗ |
| **Vừa thừa vừa thiếu** | Một hộp gộp, tiêu đề "Số lượng thực nhập khác với yêu cầu" | — | cùng chỗ |
| **Hoàn thành khi không dòng nào thực nhập > 0** | Chặn, lệnh không đổi | "Chưa có dòng hàng nào có số lượng thực nhập lớn hơn 0 để lập phiếu nhập kho" | `InboundOrderService.cs:244`; MR.Kho:198 |
| **Hàng có quy cách mà tổng ≠ SL** | Chặn Lưu tạm và Hoàn thành | "Số lượng mã quy cách của mã hàng <HH00005; HH00013> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." (liệt kê mọi mã hàng lệch) | `InboundOrderRules.cs:198-199`; MR.Kho:193 |
| **Sửa lệnh đã Hoàn thành** | Chặn, hiện hộp "Cảnh báo!" (nút Đóng); không mở form sửa | "Lệnh nhập kho đã phát sinh phiếu nhập kho. Bạn phải xóa phiếu nhập kho đã phát sinh trước khi sửa." | `InboundOrderIntegration.cs:41-42`; FE `InboundOrderTab.tsx:199`; MR.Kho:195 |
| **Xóa lệnh đã Hoàn thành** | Chặn, hộp "Xóa không thành công" | "Lệnh nhập kho đã sinh phiếu nhập <PNK00023>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này." | `InboundOrderIntegration.cs:45-46`; MR.Kho:196 |
| **Hoàn thành lệnh đã Hoàn thành** | Chặn | "Lệnh nhập kho đã hoàn thành" | `InboundOrderService.cs:315`; MR.Kho:197 |
| **Phiếu sinh ra bị lỗi** (serial trùng, kho/hàng ngừng, kho không thuộc chi nhánh, tồn âm, kho bị đóng băng kiểm kê…) | Lệnh **không** hoàn thành, giữ Đang thực hiện; hiện **đúng lỗi của phiếu**, người dùng sửa lệnh rồi Hoàn thành lại | Xem mục 2 (lỗi phiếu) | `InboundOrderService.cs:246-247` |
| **Lưu lệnh lỗi sau khi phiếu đã tạo** | Hệ thống xóa phiếu vừa tạo (hoàn tác tồn) rồi báo lỗi | "Lệnh nhập kho vừa được người khác thay đổi" hoặc "Số lệnh nhập kho đã tồn tại" | `InboundOrderService.cs:262-273` |
| **Hủy / xóa lệnh chưa Hoàn thành** | Xóa mềm, ghi nhật ký, không ảnh hưởng tồn (lệnh không đổi tồn) | "Xóa thành công" (thông báo chung) | `InboundOrderService.cs:322-336` |
| **Xóa phiếu sinh từ lệnh (hoàn tác)** | Lệnh tự về **Đang thực hiện**, bỏ số phiếu; nhật ký lệnh: "- Phiếu nhập kho <số> đã bị xóa, lệnh trở về Đang thực hiện." | — | `InboundOrderIntegration.cs:168-185` |
| **Hàng loạt** | Chọn 1–100 lệnh; lệnh lỗi bị bỏ qua kèm lý do, còn lại chạy tiếp | "Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh nhập kho)" nếu ngoài khoảng, trùng id | `InboundOrderService.cs:67,338-342`; MR.Kho:199 |
| **Hai người cùng sửa/hoàn thành** | Người lưu sau bị từ chối; hộp "Cảnh báo!" với nút **Đóng form** / **Tải lại lệnh** | "Lệnh nhập kho vừa được người khác thay đổi. Hãy tải lại lệnh để lấy dữ liệu mới nhất." | `InboundOrderService.cs:193-194`; FE `InboundOrderForm.tsx:620-630`; MR.Kho:194 |
| **Hai người cùng Hoàn thành một lệnh** | Phiếu thứ hai bị chặn hoặc lệnh bị từ chối do phiên bản; nếu lưu lệnh thất bại thì phiếu vừa tạo bị xóa | như dòng trên | `InboundOrderService.cs:269-273` |
| **Dữ liệu cũ** | Lệnh tạo trước khi đổi ngày chứng từ (04/11/2026) đã Hoàn thành thì phiếu mang ngày lúc hoàn thành đó, không tự sửa lại `[SUY RA]` | — | `Ngay-chung-tu-phieu-sinh-tu-lenh.md` |
| **Phân quyền** | Chưa kiểm quyền: ai đăng nhập cũng thêm/sửa/hoàn thành/xóa được | — | `Middlewares/KhoPermissionAttribute.cs:22-25` |

**Lỗi dữ liệu khi lưu lệnh** (MR.Kho:173-201): "Số lệnh nhập kho không được để trống"; "Số lệnh nhập kho đã tồn tại"; "Thông tin lệnh nhập kho không hợp lệ"; "Loại lệnh không hợp lệ"; "Đối tượng giao hàng không hợp lệ (không tồn tại, đã ngừng hoặc không thuộc danh sách của loại lệnh)"; "Kho nhập không hợp lệ (bắt buộc, phải đang hoạt động)"; "Người thực hiện không hợp lệ (không tồn tại hoặc đã ngừng hoạt động)"; "Bộ phận yêu cầu không hợp lệ (không tồn tại hoặc đã ngừng hoạt động)"; "Lệnh nhập kho phải có ít nhất một dòng hàng hóa"; "Lệnh nhập kho tối đa 500 dòng chi tiết"; "Mã hàng không hợp lệ (phải đang sử dụng, không phải Combo)"; "Đơn vị tính không thuộc hàng hóa"; "Số lượng yêu cầu phải lớn hơn 0 (tối đa 4 chữ số lẻ)"; "Số lượng thực nhập không hợp lệ (không âm, tối đa 4 chữ số lẻ; hàng có serial là số nguyên)"; "Tỷ lệ chuyển đổi phải lớn hơn 0 (tối đa 4 chữ số lẻ)"; "Mã quy cách không hợp lệ"; "Một dòng hàng tối đa 1.000 dòng mã quy cách"; "Một lệnh tối đa 5.000 dòng mã quy cách"; "Serial bị trùng trong lệnh"; "Số dòng/trang không hợp lệ"; "Điều kiện lọc lệnh nhập kho không hợp lệ". Quy tắc kiểm: `InboundOrderRules.cs:81-202`.

---

## 2. Phiếu nhập kho

| Tình huống | Chuyện gì xảy ra | Thông báo nguyên văn | Nguồn |
|---|---|---|---|
| **Bình thường** | Lưu là ghi sổ ngay, tồn tăng ngay | Toast thành công chung | `InboundReceiptService.cs:252-319` |
| **Số phiếu trùng** | Chặn | "Số phiếu nhập kho đã tồn tại" | MR.Kho:204 |
| **Thiếu số phiếu / thiếu dòng hàng** | Chặn | "Số phiếu nhập kho không được để trống"; "Phiếu phải có ít nhất một dòng hàng hóa" | MR.Kho:203,211 |
| **Kho không thuộc chi nhánh** | Chặn; ở form đổi chi nhánh thì trả chi nhánh về giá trị cũ | "Kho <Cơ sở Thanh Xuân> không thuộc Chi nhánh <CÔNG TY TNHH JDI VIETNAM>. Vui lòng kiểm tra lại!" | `InboundReceiptRules.cs:213,244`; MR.Kho:210 |
| **Loại phiếu/đối tượng sai** | Chặn | "Loại phiếu không hợp lệ"; "Đối tượng giao hàng không hợp lệ (không tồn tại, đã ngừng hoặc không thuộc danh sách của loại phiếu)" | MR.Kho:206-207 |
| **Số lượng/tỷ lệ sai** | Chặn | "Số lượng nhập phải lớn hơn 0 và tối đa 4 chữ số thập phân"; "Tỷ lệ chuyển đổi phải lớn hơn 0 và tối đa 4 chữ số thập phân" | MR.Kho:215-216 |
| **Hàng quy cách thiếu mã** | Chặn | "Hàng hóa có mã quy cách: phải nhập mã quy cách" | MR.Kho:217 |
| **Tổng quy cách lệch** | Chặn | "Số lượng mã quy cách của mã hàng <{0}> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." | MR.Kho:219 |
| **Serial trùng** | Chặn, hộp liệt kê `<tên quy cách>: <giá trị>` và số phiếu đang giữ; không để lại gì | "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại." | `InboundReceiptService.cs:182-226`; MR.Kho:222 |
| **Quá giới hạn dòng** | Chặn | "Một phiếu tối đa 500 dòng chi tiết"; "Một dòng hàng tối đa 1.000 dòng mã quy cách, vui lòng chia thành nhiều dòng hàng"; "Một phiếu tối đa 5.000 dòng mã quy cách, vui lòng chia thành nhiều phiếu" | MR.Kho:212,220,221 |
| **Sửa làm tồn âm** | Chặn, nội dung phiếu giữ nguyên | "Không thể thực hiện vì làm tồn kho của hàng hóa {mã hàng} tại kho {mã kho} bị âm" | `StockLedger.cs:127`; MR.Kho:171 |
| **Xóa/sửa giảm phiếu mà chứng từ sau đã dùng** | Chặn | "Không thể hoàn tác vì hàng hóa {mã hàng} tại kho {mã kho} của chứng từ này đã được chứng từ {số chứng từ} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước" | `StockLedger.cs:128-130`; MR.Kho:172 |
| **Kho/hàng đang bị đóng băng kiểm kê** | Chặn nhập/xuất/chuyển cặp (hàng, kho) đó | "Vật tư hàng hóa {…} tại kho {…} đang bị đóng băng do phiếu kiểm kê {…}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng." | `StockLedger.cs:152-156`; MR.Kho:471 |
| **Hủy/xóa** | Hoàn tác tồn bằng cách đánh dấu dòng sổ "đã hoàn tác" (giữ lịch sử); giải phóng serial; phiếu sinh từ lệnh thì lệnh về Đang thực hiện; nhật ký giữ lại | "Xóa thành công"; hoặc lỗi hoàn tác ở dòng trên | `InboundReceiptService.cs:422-442` |
| **Xóa phiếu đang được phiếu khác tham chiếu** | Vẫn cho xóa (số cũ vẫn hiện) | — | `Phieu-nhap-kho.md` mục 6 điểm 9 |
| **Xóa hàng loạt** | Kiểm tra trước (`dryRun`), phiếu vi phạm được liệt kê, phiếu còn lại xóa | "Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 phiếu nhập kho)" nếu sai số lượng | `InboundReceiptService.cs:445-479`; MR.Kho:225 |
| **Nhân bản** | Số phiếu và ngày mới; **không chép serial** (dòng quy cách của hàng serial để trống) và không chép tham chiếu; phiếu loại 5 không nhân bản được | — | FE `InboundReceiptForm`/`InboundReceiptTab` |
| **Đổi loại phiếu** | Hộp "Cảnh báo!" nếu một trong Mã đối tượng / Tên đối tượng giao hàng / Người giao có dữ liệu | "Nếu chọn lại loại phiếu sẽ tự động xóa các trường thông tin Mã đối tượng, Tên đối tượng giao hàng, Người giao. Bạn có chắc chắn muốn thực hiện không?" (Hủy / Đổi loại phiếu) | `Phieu-nhap-kho.md` quyết định 24, 30 |
| **Phiếu loại 5 (xử lý chênh lệch)** | Không tạo tay được; sửa chỉ thông tin chung | "Loại phiếu không hợp lệ" nếu gọi API tạo thường | `InboundReceiptService.cs:232-236`; `InboundReceiptRules.cs:431` |
| **Hai người cùng sửa** | Người sau bị từ chối; FE hộp "Tải lại phiếu / Đóng form" | "Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại" | `InboundReceiptService.cs:337-338`; MR.Kho:223 |
| **Hai người cùng giữ một serial** | Chỉ mục duy nhất: một người lưu được, người kia báo trùng | "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại." | `Ton-dau-ky.md` quyết định 26; `Phieu-nhap-kho.md` mục 15 |
| **Dữ liệu cũ** | Kho/hàng/đối tượng đã gán từ trước vẫn giữ khi sửa dù đã ngừng; chọn mới thì phải đang hoạt động | "Kho không hợp lệ (phải đang hoạt động)"; "Hàng hóa không hợp lệ (phải đang sử dụng và không phải Combo)" | `InboundReceiptRules.cs:174-325` |
| **Dữ liệu cũ (phiếu sửa bị chặn)** | Một phiếu sửa bị chặn vẫn tăng số phiên bản 2 bậc; sau lỗi nên tải lại phiếu | — | `Phieu-nhap-kho.md` mục 15 |
| **Phân quyền** | Chưa kiểm quyền | — | như trên |

**Chưa kiểm chứng ở môi trường thật:** đồng bộ kho từ BaseIndex (giữ lại chi nhánh đã phát sinh) và gọi qua HTTP/JWT thật (`Phieu-nhap-kho.md` mục 15); FE mới qua `tsc`/`vite build`, chưa ai ghi nhận thử trên trình duyệt.

---

## 3. Tồn đầu kỳ

| Tình huống | Chuyện gì xảy ra | Thông báo nguyên văn | Nguồn |
|---|---|---|---|
| **Bình thường** | Lưu là ghi sổ ngay | Toast thành công chung | `OpeningStockService.cs:183-215` |
| **Số lượng sai** | Chặn | "Số lượng tồn phải lớn hơn 0 và tối đa 4 chữ số thập phân" | MR.Kho:160 |
| **Tổng quy cách ≠ số lượng** | Hộp "Cảnh báo!" (nút Đóng) | "Số lượng mã quy cách của mã hàng <HH00001> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." | `OpeningStockRules.cs:146-147`; MR.Kho:164 |
| **Serial trùng** (trong phiếu hoặc với phiếu khác, không phân biệt hoa thường/khoảng trắng) | Chặn; hộp liệt kê "Danh sách các mã quy cách bị trùng: <Số lô thép>: <1>" | "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại." | `OpeningStockRules.cs:149-151`; MR.Kho:166 |
| **Hàng quy cách mà không nhập quy cách** | Chặn | "Hàng hóa có mã quy cách: phải nhập mã quy cách" | MR.Kho:162 |
| **Hàng Combo / ngừng sử dụng** | Chặn khi chọn mới | "Hàng hóa không hợp lệ (phải đang sử dụng và không phải Combo)" | MR.Kho:157 |
| **Hàng chưa có ĐVT chính** | Không lập được | "Đơn vị tính không hợp lệ (phải là đơn vị chính hoặc đơn vị chuyển đổi của hàng hóa)" | `OpeningStockRules.cs:97`; MR.Kho:159 |
| **Quá 1.000 dòng quy cách** | Chặn | "Một phiếu tối đa 1.000 dòng mã quy cách, vui lòng chia thành nhiều phiếu" | MR.Kho:165 |
| **Sửa mà đổi hàng hóa** | Hộp "Cảnh báo!": "Tất cả mã quy cách phát sinh của dòng mã hàng sẽ bị xóa nếu bạn thay đổi giá trị của ô này. Bạn có muốn tiếp tục không?" (Không / Đồng ý). Đồng ý: phiếu cũ xóa mềm (hoàn tác tồn, gỡ serial), tạo phiếu mới Id mới | — | `OpeningStockService.cs:219-300`; FE `OpeningStockFormDialog.tsx:446` |
| **Xóa hoặc sửa giảm khi chứng từ sau đã dùng tồn** | Chặn | "Không thể hoàn tác vì hàng hóa {…} tại kho {…} của chứng từ này đã được chứng từ {…} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước" | `OpeningStockService.cs:313-330`; MR.Kho:172 |
| **Không tìm thấy** | — | "Không tìm thấy tồn kho đầu kỳ" | MR.Kho:155 |
| **Xóa hàng loạt** | 1–100 phiếu | "Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 tồn kho đầu kỳ)" | MR.Kho:168 |
| **Số dòng/trang, bộ lọc sai** | — | "Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100)"; "Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ" | MR.Kho:169-170 |
| **Xóa kho đã có tồn đầu kỳ/phiếu nhập** | Chặn ở màn Kho | "Không thể xóa vì kho đã phát sinh nghiệp vụ" | MR.Kho:97 |
| **Đổi cấu hình quy cách của hàng đã có phiếu** | Chặn ở form Vật tư hàng hóa | "Vật tư hàng hóa đã có phát sinh. Không thể thêm, bớt, đổi tên quy cách hoặc đổi Cho phép trùng / Là serial." | MR.Kho:154 |
| **Quy cách đã Sử dụng mà không chọn Cho phép trùng/Là serial** | Chặn lưu hàng; riêng ở Tồn đầu kỳ vẫn coi dòng đó là **serial** (an toàn cho dữ liệu cũ) | "Quy cách đã sử dụng phải chọn Cho phép trùng hoặc Là serial" | MR.Kho:153; `Ton-dau-ky.md` quyết định 19 |
| **Ngày nhập kho tương lai / thứ tự ngày** | Không kiểm | — | `OpeningStockRules.cs:79-114` (không có kiểm ngày tương lai) `[ĐÃ XÁC MINH]` |
| **Hai người cùng sửa một phiếu** | `[ĐÃ XÁC MINH]` Tồn đầu kỳ **không có số phiên bản** (tìm "Version" trong `DTOs/OpeningStocks/OpeningStockDtos.cs` và `Infrastructure/MongoDb/Documents/OpeningStockDocument.cs`: không có). Hai người sửa cùng phiếu thì **người lưu sau ghi đè** người lưu trước, không có thông báo xung đột; riêng serial trùng vẫn bị chặn bằng chỉ mục duy nhất | — | — |
| **Đóng băng kiểm kê** | Tồn đầu kỳ **được miễn** | — | `StockLedger.cs:107` |
| **Dữ liệu mẫu** | 24 phiếu `TDK-T1-<mã hàng>-A|B` đã nạp ngày 03/11/2026 theo tài liệu; 15/24 phiếu có ngày nhập sau 03/11/2026 nên báo cáo "đến ngày hôm nay" chưa thấy | — | `Seed-ton-dau-ky.md` mục 2b |
| **Phân quyền** | Chưa kiểm quyền (`quan-ly-kho-ton-dau-ky`) | — | `KhoPermissionAttribute.cs` |

---

## 4. Đơn mua hàng (Kafka) và đề nghị trả lại hàng mua

### 4.1 Thao tác trên màn hình

| Tình huống | Chuyện gì xảy ra | Thông báo nguyên văn | Nguồn |
|---|---|---|---|
| **Bình thường** | Hoàn thành / Từ chối / Bỏ đánh dấu → lưu, ghi hộp thư đi, gửi tin | Toast "Hoàn thành đơn mua hàng" / "Từ chối đơn mua hàng" / "Bỏ đánh dấu hoàn thành đơn mua hàng" | FE `PurchaseOrderTab.tsx:160-171` |
| **Đơn chưa duyệt (đã lập, chờ duyệt) hoặc đã Hoàn thành/Từ chối rồi bấm tiếp** | Chặn | "Đơn mua hàng không ở trạng thái cho phép thực hiện thao tác này" | `PurchaseOrderActionService.cs:103-104`; MR.Kho:250 |
| **Đơn đã bị Mua hàng thu hồi** | Chặn | "Không tìm thấy đơn mua hàng hoặc đơn đã được thu hồi" | MR.Kho:249 |
| **Từ chối thiếu lý do** | Chặn | "Lý do từ chối không được để trống" | MR.Kho:251; FE ô báo đỏ cùng chữ |
| **Hai người cùng bấm** | Người sau bị từ chối | "Đơn mua hàng vừa được thay đổi. Vui lòng làm mới danh sách rồi thử lại" | MR.Kho:255 |
| **Không ghi được hộp thư đi (hiếm)** | Trạng thái đã đổi nhưng Mua hàng chưa biết; log "[Kafka] Đơn … đã đổi tình trạng nhưng KHÔNG ghi được hộp thư đi: Mua hàng chưa được báo"; lỗi trả cho người dùng | — | `PurchaseOrderActionService.cs:120-138` |
| **Hủy/hoàn tác** | Hoàn thành → Bỏ đánh dấu (chạy ngay, không hỏi). Từ chối **không có hoàn tác** | — | `Tu-choi-va-hoan-thanh-don-mua-hang.md` mục 1.2 |
| **Dữ liệu cũ (đơn nhận trước khi có Hoàn thành/Từ chối)** | Từng báo nhầm "Đơn mua hàng vừa được thay đổi" vì trường cờ vắng mặt trong DB; **đã sửa 06/11/2026** bằng điều kiện "khác true" và khớp trường vắng | — | `Tu-choi-va-hoan-thanh-don-mua-hang.md` lịch sử 06/11 |
| **Dữ liệu cũ (tin trước hợp đồng 1.3)** | Người tạo để trống; Ngày tạo = lúc Kho nhận lần đầu | — | `PurchaseOrderService.cs:48-51` |
| **Thu hồi rồi Đẩy lại** | Lý do từ chối/hoàn thành thủ công bị xóa, đơn về mặc định | — | `PurchaseOrderRepository.cs:78-95` |
| **Phân quyền** | Chưa kiểm quyền (`hoat-dong-kho-nhap-kho`) | — | như trên |
| **Đề nghị trả lại hàng mua: không đủ điều kiện** | Chặn | "Yêu cầu xuất kho không ở trạng thái cho phép thực hiện thao tác này" | MR.Kho:253 |
| **Đề nghị: hai người cùng bấm** | Chặn | "Yêu cầu xuất kho vừa được thay đổi. Vui lòng làm mới danh sách rồi thử lại" | MR.Kho:254 |
| **Đề nghị đã thu hồi** | Chặn | "Không tìm thấy yêu cầu xuất kho hoặc yêu cầu đã được thu hồi" | MR.Kho:252 |
| **Hoàn thành đề nghị** | Hộp "Cảnh báo!" | "Hành động này sẽ tự động cập nhật Trạng thái lập lệnh thành Đã lập đủ và trạng thái xuất kho thành Đã xuất đủ. Bạn có chắc chắn muốn thực hiện?" (Hủy / Đồng ý) | `De-nghi-tra-lai-hang-chieu-kho-ve-mua-hang.md` mục 9.1 |

### 4.2 Tin Kafka bị loại hoặc xử lý khác nhau (người dùng không thấy thông báo; chỉ có log)

Thứ tự kiểm tra trong `Services/Kafka/PurchaseMessageParser.cs:93-118` `[ĐÃ XÁC MINH]`:

| Điều kiện | Kết quả | Có xác nhận (commit) tin? | Hệ quả với người dùng |
|---|---|---|---|
| Tin rỗng, không phải JSON, thiếu `payload`/`id`/`dongBo`, `phienBan` sai, `domainId` không phải ObjectId | `Invalid`, log cảnh báo | Có | Đơn không xuất hiện; nhờ Mua hàng Đẩy lại sau khi sửa |
| `schemaVersion` không bắt đầu `1.` hoặc `eventType` ≠ `status_changed` | `IgnoredUnsupported` | Có | Bỏ qua |
| `domainId` không nằm trong `Kafka:AllowedDomainIds` (danh sách rỗng = bỏ mọi tin) | `IgnoredDomain` | Có | **Lý do hay gặp nhất khiến tab trống** |
| `loaiChungTu` khác `don-mua-hang` / `de-nghi-tra-lai-hang` (thiếu = đơn mua) | `IgnoredUnsupported` | Có | Bỏ qua |
| `phienBan` cũ hơn bản đã lưu | `IgnoredOld` | Có | Đơn không bị ghi đè bởi tin cũ |
| Lỗi hạ tầng (mất DB…) | Ném lỗi | **Không**: chờ 1s, 2s, 4s… tối đa 30s rồi thử lại đúng tin đó | Tin đến chậm, giữ nguyên thứ tự |
| Topic chưa tồn tại / mất broker | Cảnh báo, thử lại sau 5s | — | Ứng dụng không sập |

Các tình huống khác: **tin trùng** (cùng nội dung `messageId` khác): không sinh dòng trùng (khóa duy nhất `ux_domain_external`); **Thu hồi tới trước Đẩy cũ**: giữ bia mộ nên đơn không sống lại; **Đẩy lại không qua Thu hồi**: ghi đè nội dung, giữ hai cờ Hoàn thành/Từ chối. Nguồn `PurchaseOrderIngestService.cs:55-84`; `Nhan-don-mua-hang-giai-doan-1.md` mục 2, 3.

**Điều kiện chặn Thu hồi khi đã có lệnh/phiếu:** quy định trong hợp đồng (Mua hàng chặn Thu hồi khi Kho báo `dang-thuc-hien` hoặc `hoan-thanh`; thông báo bên Mua hàng "Đơn mua hàng {số đơn} đã có phát sinh trên AMIS Kho. Bạn không được phép thu hồi"), nhưng Kho **hiện chỉ báo `chua-thuc-hien`** cho mọi đơn nên Mua hàng luôn thu hồi được. `[ĐÃ XÁC MINH]` `PurchaseOrderProgress.cs:19-34`.

---

## 5. Bảng tra nhanh: cách gỡ khi gặp lỗi

| Gặp | Nguyên nhân thường | Gỡ thế nào |
|---|---|---|
| Tab Đơn mua hàng trống | Kafka tắt; `AllowedDomainIds` rỗng/không có tenant; ô Thời gian chỉ Quý này | Nhờ kỹ thuật bật `Kafka:Enabled` và thêm mã tenant; đổi ô Thời gian |
| Không bấm được Hoàn thành/Từ chối | Đơn chưa duyệt bên Mua hàng | Chờ duyệt; hoặc đơn đã hoàn thành/từ chối rồi |
| Sửa/xóa lệnh bị chặn | Lệnh đã Hoàn thành | Xóa phiếu đã sinh (lệnh về Đang thực hiện) rồi sửa |
| Hoàn thành lệnh báo lỗi phiếu | Serial trùng, kho/hàng ngừng, kho không thuộc chi nhánh | Sửa lệnh theo lỗi rồi Hoàn thành lại (lệnh không bị đổi, phiếu không được tạo) |
| Xóa phiếu báo "Không thể hoàn tác…" | Hàng của phiếu đã được phiếu xuất/điều chuyển sau dùng | Xóa hoặc sửa chứng từ nêu trong thông báo trước |
| Số lượng quy cách lệch | Tổng các dòng quy cách ≠ số lượng | Mở hộp Nhập mã quy cách, sửa cho khớp |
| "Số lệnh … đã tồn tại" | Hai lệnh cùng số | Đổi số lệnh |
| Hai người cùng sửa | Đã có người lưu trước | Tải lại rồi làm lại |


---

<!-- Nhóm: Xuất kho và giao hàng -->
# Xuất kho và giao hàng: trường hợp đặc biệt và thông báo lỗi

File này trả lời: "Khi việc xuất kho/giao hàng không đi đường thẳng (làm một phần, bị chặn, hủy, xóa, dữ liệu cũ, hai người cùng làm, người dùng khác quyền) thì chuyện gì xảy ra và màn hình báo gì?".
Chia theo 4 nghiệp vụ: (1) Lệnh xuất kho; (2) Phiếu xuất kho; (3) Lệnh giao hàng; (4) Đơn trong lệnh giao hàng. Mỗi nghiệp vụ có 6 nhóm: bình thường/làm một phần; bị chặn; hủy/xóa/hoàn tác; dữ liệu cũ; hai người cùng thao tác; phân quyền. Cuối file là bảng tra thông báo lỗi nguyên văn.
Thông báo lấy từ `Share/Resources/MessageResources/MessageResources.Kho.cs` (số dòng ghi trong ngoặc, bản tiếng Việt). Dấu `{0}`, `{1}`, `<…>` là chỗ phần mềm điền tên/mã. Nhãn: `[ĐÃ XÁC MINH]`, `[SUY RA]`, `[CHƯA XÁC MINH]`.

**Phân quyền chung**: phần mềm **chưa phân quyền**; BE `Middlewares/KhoPermissionAttribute.cs:11-26` và FE `shared/hooks/useKhoPermission.ts` luôn cho phép. Mã quyền trang là `hoat-dong-kho-xuat-kho` (lệnh, phiếu, yêu cầu xuất) và `giao-hang-tu-van-chuyen` (lệnh giao hàng) nhưng chưa được kiểm. `[ĐÃ XÁC MINH]` Vì vậy ở mỗi nghiệp vụ dưới đây, dòng "Phân quyền" ghi rõ chỗ nào *đáng lẽ* khác nhau theo vai trò.

---

## 1. Lệnh xuất kho

### 1.1 Bình thường / làm một phần
| Tình huống | Điều xảy ra | Nguồn |
|---|---|---|
| Lưu tạm đủ dữ liệu | Lệnh = Đang thực hiện, **không đổi tồn**, không kiểm tồn | `Services/OutboundOrders/OutboundOrderService.cs:187, 238` |
| Hoàn thành khi SL thực xuất = SL yêu cầu | Sinh phiếu, trừ tồn, lệnh = Hoàn thành | `OutboundOrderService.cs:258-300` |
| **SL thực xuất < SL yêu cầu** (xuất một phần) | Vẫn Hoàn thành; phiếu ghi đúng SL thực xuất; **không cảnh báo thiếu**; phần chưa xuất không còn trên lệnh (lệnh khóa) | `OutboundOrderRules.cs:383-390` không so sánh; `[ĐÃ XÁC MINH]` |
| SL thực xuất > SL yêu cầu | Giao diện hỏi "Số lượng thực xuất vượt quá yêu cầu" (Hủy/Tiếp tục); BE **không chặn** | Docs `Lenh-xuat-kho.md` mục 2; `features/xuat-kho/utils/outboundOrderForm.ts:317-325` |
| Dòng có SL thực xuất 0 | Bỏ khỏi phiếu | `OutboundOrderRules.cs:400` |
| Dòng ghi chú | Chuyển nguyên sang phiếu (không có số thứ tự) | `OutboundOrderRules.cs:407-411` |
| Combo | Phiếu nhận dòng combo (để hiển thị) chỉ khi có ít nhất 1 hàng con được xuất | `OutboundOrderRules.cs:402, 413-421` |
| Thông tin liên hệ ở lệnh trống | Lấy từ hồ sơ khách hàng/nhà cung cấp/nhân viên (người nhận, SĐT, địa chỉ); vẫn trống thì để trống | `OutboundOrderRules.cs:443-446, 459-462` |
| Chi nhánh của phiếu | Lấy chi nhánh cao nhất của kho xuất | `OutboundOrderRules.cs:448-451` |

### 1.2 Bị chặn (thông báo nguyên văn)
| Khi nào | Thông báo | Mã | Dòng |
|---|---|---|---|
| Không nhập số lệnh | Số lệnh xuất kho không được để trống | `KHO_OUTORDER_CODE_REQUIRED` | 246 |
| Số lệnh đã có | Số lệnh xuất kho đã tồn tại | `KHO_OUTORDER_CODE_DUPLICATED` | 247 |
| Dữ liệu đầu lệnh quá dài/sai | Thông tin lệnh xuất kho không hợp lệ | `KHO_OUTORDER_FIELD_INVALID` | 248 |
| Loại lệnh sai | Loại lệnh không hợp lệ | `KHO_OUTORDER_TYPE_INVALID` | 256 |
| Đối tượng không thuộc danh sách của loại | Đối tượng nhận hàng không hợp lệ (không tồn tại, đã ngừng hoặc không thuộc danh sách của loại lệnh) | `KHO_OUTORDER_OBJECT_INVALID` | 257 |
| Kho xuất trống/ngừng | Kho xuất không hợp lệ (bắt buộc và phải đang hoạt động) | `KHO_OUTORDER_WAREHOUSE_INVALID` | 258 |
| Người thực hiện đã nghỉ | Người thực hiện không hợp lệ (không tồn tại hoặc đã nghỉ việc) | `KHO_OUTORDER_EXECUTOR_INVALID` | 259 |
| Người liên quan trùng người thực hiện | Người liên quan không hợp lệ (không tồn tại, đã nghỉ việc hoặc trùng người thực hiện) | `KHO_OUTORDER_RELATED_INVALID` | 260 |
| Không có dòng hàng | Lệnh phải có ít nhất một dòng hàng hóa | `KHO_OUTORDER_LINE_REQUIRED` | 264 |
| Hơn 500 dòng | Một lệnh tối đa 500 dòng chi tiết | `KHO_OUTORDER_LINE_COUNT_INVALID` | 265 |
| Hàng ngừng/Combo ở dòng thường | Hàng hóa không hợp lệ (phải đang sử dụng; Combo chỉ chọn ở dòng combo) | `KHO_OUTORDER_ITEM_INVALID` | 266 |
| ĐVT sai | Đơn vị tính không hợp lệ (phải là đơn vị chính hoặc đơn vị chuyển đổi của hàng hóa) | `KHO_OUTORDER_UNIT_INVALID` | 267 |
| SL yêu cầu ≤ 0 | SL yêu cầu phải lớn hơn 0 và tối đa 4 chữ số thập phân | `KHO_OUTORDER_QUANTITY_INVALID` | 268 |
| SL thực xuất âm | SL thực xuất phải từ 0 và tối đa 4 chữ số thập phân (hàng có serial là số nguyên) | `KHO_OUTORDER_ACTUAL_INVALID` | 269 |
| Số đo sai (loại 1) | Chiều dài, chiều rộng, chiều cao, bán kính, lượng phải từ 0 và tối đa 4 chữ số thập phân | `KHO_OUTORDER_DIMENSION_INVALID` | 271 |
| Mã sản phẩm không phải Thành phẩm | Mã sản phẩm không hợp lệ (phải là hàng hóa có tính chất Thành phẩm và đang sử dụng) | `KHO_OUTORDER_PRODUCT_INVALID` | 272 |
| Tổng quy cách lệch SL thực xuất (loại 2-4) | Số lượng thực xuất của mã hàng <{0}> phải bằng tổng số lượng các mã quy cách. Vui lòng kiểm tra lại. | `KHO_OUTORDER_SPEC_QUANTITY_INVALID` | 276 |
| Hoàn thành mà hàng quy cách chưa chọn (loại 1: mọi dòng quy cách) | Mã hàng <{0}> chưa chọn mã quy cách. Bạn vui lòng chọn mã quy cách trước khi hoàn thành. | `KHO_OUTORDER_SPEC_REQUIRED_NOT_ALLOWED` | 277 |
| Combo không còn hàng con | Có combo chưa có hàng hóa chi tiết. Vui lòng thêm hàng hóa vào combo hoặc xóa combo | `KHO_OUTORDER_COMBO_EMPTY_INVALID` | 233 |
| Hoàn thành mà mọi dòng thực xuất = 0 | Chưa có dòng hàng nào có số lượng thực xuất lớn hơn 0 để lập phiếu xuất kho | `KHO_OUTORDER_NOTHING_TO_ISSUE_INVALID` | 278 |
| Hoàn thành lệnh đã hoàn thành | Lệnh xuất kho đã hoàn thành | `KHO_OUTORDER_COMPLETE_NOT_ALLOWED` | 281 |
| Sửa lệnh đã sinh phiếu | Lệnh xuất kho đã sinh phiếu xuất <{0}>, bạn phải xóa các phát sinh liên quan trước khi sửa lệnh này. | `KHO_OUTORDER_EDIT_NOT_ALLOWED` | 279 |
| Xóa lệnh đã sinh phiếu | Lệnh xuất kho đã sinh phiếu xuất <{0}>, bạn phải xóa các phát sinh liên quan trước khi xóa lệnh này. | `KHO_OUTORDER_DELETE_NOT_ALLOWED` | 280 |
| Chọn 0 hoặc hơn 100 lệnh, hoặc trùng | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh xuất kho) | `KHO_OUTORDER_BULK_INVALID` | 319 |
| Không tìm thấy | Không tìm thấy lệnh xuất kho | `KHO_OUTORDER_NOT_FOUND` | 245 |
| Phiếu sinh ra thiếu tồn | thông báo của phiếu (mục 2.2): lệnh **không** Hoàn thành, không tạo phiếu | `KHO_ISSUE_*_STOCK_NOT_ALLOWED` | 242-244 |

Lỗi "đối tượng": danh sách đối tượng cho phép theo loại lệnh: loại 1 khách hàng; loại 2 khách hàng + nhà cung cấp + nhân viên; loại 3 khách hàng + nhà cung cấp; loại 4 khách hàng + nhân viên (`OutboundOrderRules.cs:55-62`). `[ĐÃ XÁC MINH]`

### 1.3 Hủy / xóa / hoàn tác
- **Xóa lệnh Đang thực hiện**: xóa mềm + ghi Nhật ký "Xóa" (`OutboundOrderService.cs:345-362`). Không ảnh hưởng tồn (lệnh chưa trừ tồn).
- **Xóa lệnh Hoàn thành**: bị chặn; xóa phiếu xuất tham chiếu trước, rồi lệnh về Đang thực hiện và mới xóa được (luồng L3 trong `xuatkho-luong.md`).
- **Hoàn tác khi lưu lệnh lỗi sau khi đã sinh phiếu**: phần mềm tự **xóa phiếu vừa tạo** (trả tồn) rồi báo lỗi (`OutboundOrderService.cs:286-297`). `[ĐÃ XÁC MINH]` Nếu việc xóa phiếu này cũng lỗi, chỉ có `LogError`; phiếu có thể còn lại mà lệnh chưa Hoàn thành. `[SUY RA]`
- **Xóa hàng loạt**: có chế độ chạy thử (`dryRun`) hiện danh sách lệnh không xóa được kèm lý do (`OutboundOrderService.cs:365-382`).
- **Lập phiếu xuất kho hàng loạt** (Hoàn thành nhiều lệnh): mỗi lệnh chạy riêng; lệnh nào lỗi vào danh sách "không thực hiện được" kèm thông báo, các lệnh còn lại vẫn xong (`OutboundOrderService.cs:385-407`).
- **Nhân bản**: tạo lệnh mới Đang thực hiện, không mang số phiếu cũ.

### 1.4 Dữ liệu cũ
- Trường `ShippingStatus` lưu sẵn trong lệnh cũ **không còn được đọc**; cột hiện theo phiếu (`OutboundOrderRules.cs:476-486`). Không cần di chuyển dữ liệu. `[ĐÃ XÁC MINH]`
- Lệnh cũ chưa có `ReceiptId`: coi như chưa có phiếu → Chưa giao hàng. `[SUY RA]`
- Phiếu sinh từ lệnh **trước 04/11/2026** mang ngày giờ lúc bấm Hoàn thành (không phải Ngày lập lệnh); phiếu sinh sau mang Ngày lập lệnh. Không có di chuyển dữ liệu. `[SUY RA]` từ Docs `Ngay-chung-tu-phieu-sinh-tu-lenh.md`.
- Các lệnh loại 1 cũ có hàng có quy cách có thể bị chặn Hoàn thành theo luật mới "mọi dòng quy cách bị chặn" (sửa 30/10/2026). `[SUY RA]`

### 1.5 Hai người cùng thao tác
- Mỗi lệnh có số phiên bản (`Version`). Hai người cùng mở rồi lưu: người lưu sau gặp "Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại" (282; `OutboundOrderService.cs:210-212, 239-242`). `[ĐÃ XÁC MINH]`
- Hai người cùng bấm Hoàn thành một lệnh: người sau gặp "Lệnh xuất kho đã hoàn thành" hoặc báo phiên bản đổi. Hai lệnh khác nhau cùng xuất một lô: phiếu của người đến sau thiếu tồn → lệnh của họ không Hoàn thành.
- Xóa phiếu trong lúc người khác sửa lệnh: xem L3 ghi chú rủi ro (lệnh có thể còn "Hoàn thành" với số phiếu đã xóa). `[SUY RA]`

### 1.6 Phân quyền
- Hiện ai cũng làm được mọi thao tác. Theo mô tả nghiệp vụ, **Người giao việc** (tự điền) là người lập lệnh còn **Người thực hiện** soạn hàng; phần mềm **không** ép chỉ Người thực hiện mới bấm Hoàn thành. `[ĐÃ XÁC MINH]` (không có kiểm tra người trong `OutboundOrderService.cs`).

---

## 2. Phiếu xuất kho

### 2.1 Bình thường / làm một phần
| Tình huống | Điều xảy ra | Nguồn |
|---|---|---|
| Lưu phiếu đủ tồn | Ghi sổ **trừ tồn** ngay; tình trạng vận chuyển = Chưa giao hàng | `Services/OutboundReceipts/OutboundReceiptService.cs:262-272` |
| Một hàng xuất nhiều lô | Mỗi dòng một lô; nhiều dòng cùng hàng (hộp Chọn nhiều lô tự sinh dòng) | Docs `Phieu-xuat-kho.md` mục 3.6 |
| Lô để trống | Xuất phần tồn "không lô"; không đủ thì báo `số lô <trống> … còn tồn: 0,00` | Docs mục 6 câu 1; `OutboundReceiptService.cs:211` |
| Sửa phiếu | Hoàn tác bản cũ + ghi bản mới (chỉ áp biến động ròng); tồn khả dụng cộng trả phần phiếu này đã xuất | `OutboundReceiptService.cs:292-370`; `OutboundReceiptStock.cs:75-90` |
| Hàng serial | Mỗi serial 1; xuất lần hai cùng serial bị chặn (số dư serial = 0) | Docs mục 10 |
| Dòng combo | Hiển thị, SL của combo không ghi sổ, không vào Tổng; chỉ hàng con trừ tồn | `OutboundReceiptStock.cs:21-22` |

### 2.2 Bị chặn
| Khi nào | Thông báo | Mã | Dòng |
|---|---|---|---|
| Không nhập số phiếu | Số phiếu xuất kho không được để trống | `KHO_ISSUE_CODE_REQUIRED` | 229 |
| Số phiếu trùng | Số phiếu xuất kho đã tồn tại | `KHO_ISSUE_CODE_DUPLICATED` | 230 |
| Dữ liệu sai | Thông tin phiếu xuất kho không hợp lệ | `KHO_ISSUE_FIELD_INVALID` | 231 |
| Loại phiếu sai | Loại phiếu xuất kho không hợp lệ | `KHO_ISSUE_TYPE_INVALID` | 234 |
| Đối tượng sai | Đối tượng nhận hàng không hợp lệ (không tồn tại, đã ngừng hoặc không thuộc danh sách của loại phiếu) | `KHO_ISSUE_OBJECT_INVALID` | 235 |
| Nhân viên bán hàng nghỉ việc | Nhân viên bán hàng không hợp lệ (không tồn tại hoặc đã nghỉ việc) | `KHO_ISSUE_EMPLOYEE_INVALID` | 236 |
| Đơn vị ngừng | Đơn vị không hợp lệ (không tồn tại hoặc đã ngừng hoạt động) | `KHO_ISSUE_ORG_UNIT_INVALID` | 237 |
| SL ≤ 0 | Số lượng xuất phải lớn hơn 0 và tối đa 4 chữ số thập phân | `KHO_ISSUE_QUANTITY_INVALID` | 238 |
| Mã sản phẩm không phải Thành phẩm | Mã sản phẩm không hợp lệ (phải là hàng hóa có tính chất Thành phẩm và đang sử dụng) | `KHO_ISSUE_PRODUCT_INVALID` | 239 |
| Combo trống | Có combo chưa có hàng hóa chi tiết. Vui lòng thêm hàng hóa vào combo hoặc xóa combo | `KHO_ISSUE_COMBO_EMPTY_INVALID` | 232 |
| Quy cách lệch SL | Số lượng mã quy cách của mã hàng <{0}> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại. | `KHO_RECEIPT_SPEC_QUANTITY_INVALID` | 219 |
| Vượt tồn kho (tầng 1) | Số lượng xuất kho vượt quá số lượng tồn khả dụng trong kho. Bạn vui lòng kiểm tra lại số lượng xuất kho, đơn vị tính, kho xuất: (rồi từng dòng "- HH00021 Số lượng tồn khả dụng trong kho CS-CG là 20,00 Cái; Số lượng trên chứng từ 26,00 Cái") | `KHO_ISSUE_STOCK_NOT_ALLOWED` (409) | 242 |
| Vượt tồn lô/hạn (tầng 2) | Số lượng xuất kho của các lô và hạn sử dụng vượt quá số lượng tồn trong kho. (rồi "- <mã> với số lô <…> và hạn sử dụng <…> trong kho <…> còn tồn: …") Vui lòng kiểm tra lại. | `KHO_ISSUE_LOT_STOCK_NOT_ALLOWED` (409) | 243 |
| Vượt tồn quy cách (tầng 3) | Số lượng xuất kho của các mã quy cách vượt quá số lượng tồn trong kho. (rồi từng dòng) Vui lòng kiểm tra lại. | `KHO_ISSUE_SPEC_STOCK_NOT_ALLOWED` (409) | 244 |
| Tồn âm trong dòng thời gian / hai người xuất cùng lô | Không thể thực hiện vì làm tồn kho của hàng hóa {0} tại kho {1} bị âm | `KHO_STOCK_NEGATIVE_NOT_ALLOWED` | 171 |
| Kho đang đóng băng vì kiểm kê | Vật tư hàng hóa {0} tại kho {1} đang bị đóng băng do phiếu kiểm kê {2}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng. | `KHO_STOCK_FROZEN_NOT_ALLOWED` | 471 |
| Phiên bản cũ | Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại | `KHO_RECEIPT_CHANGED_NOT_ALLOWED` | 223 |
| Phiếu thuộc lệnh giao hàng, sửa loại/kho/dòng hàng | Phiếu xuất kho đang nằm trong lệnh giao hàng {0}, chỉ được sửa thông tin chung (không sửa loại phiếu, kho xuất và dòng hàng). | `KHO_ISSUE_DELIVERY_LOCKED_NOT_ALLOWED` | 414 |
| Xóa phiếu thuộc lệnh giao hàng | Phiếu xuất kho đã được lệnh giao hàng {0} tham chiếu. Vui lòng xóa lệnh giao hàng trước khi xóa phiếu. | `KHO_ISSUE_DELIVERY_IN_USE` | 413 |
| Xóa hàng loạt sai | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 phiếu xuất kho) | `KHO_ISSUE_BULK_INVALID` | 241 |
| Không tìm thấy | Không tìm thấy phiếu xuất kho | `KHO_ISSUE_NOT_FOUND` | 228 |

Lưu ý hộp thoại: các lỗi vượt tồn hiện ở hộp "Cảnh báo!" chỉ có nút **Đóng**, liệt kê **tất cả** dòng vi phạm của tầng đầu tiên có vi phạm (nếu tầng kho sai thì không báo tầng lô). `[ĐÃ XÁC MINH]` `OutboundReceiptStock.cs:100-141`.

### 2.3 Hủy / xóa / hoàn tác
- **Xóa phiếu** = hoàn tác sổ (trả tồn, đánh dấu "Đã hoàn tác", giữ lịch sử) + xóa mềm + Nhật ký; nếu phiếu sinh từ lệnh thì lệnh về Đang thực hiện (`OutboundReceiptService.cs:377-396`; `OutboundOrderIntegration.cs:154-170`). `[ĐÃ XÁC MINH]`
- **Xóa phiếu bị chặn** khi: phiếu có lệnh giao hàng tham chiếu; kho đang đóng băng.
- **Chiều ngược**: xóa/sửa giảm phiếu nhập hoặc tồn đầu kỳ đã bị phiếu xuất dùng → "Không thể hoàn tác vì hàng hóa {0} tại kho {1} của chứng từ này đã được chứng từ {2} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước" (172, `KHO_STOCK_REVERSE_NOT_ALLOWED`).
- **Xóa hàng loạt**: tối đa 100; phiếu nào hoàn tác lỗi chuyển sang danh sách không xóa được (`OutboundReceiptService.cs:399-433`).
- **Phiếu giao hàng thành công vẫn khóa**: một phiếu thuộc lệnh giao hàng **Hoàn thành** không thể xóa (vì lệnh Hoàn thành không xóa được và phiếu mang số lệnh) trừ khi bỏ khỏi lệnh. `[SUY RA]` từ `DeliveryOrderRules.cs:142-146` và Docs `Giao-hang.md` mục 4.4; đưa vào câu hỏi mở ở `xuatkho-lech.md`.

### 2.4 Dữ liệu cũ
- Phiếu tạo trước khi có lệnh giao hàng không có `DeliveryOrderId` → xóa/sửa tự do. `[SUY RA]`
- Phiếu nhập tồn đầu kỳ/phiếu nhập cũ tạo trước ngày xuất: được xét theo ngày chứng từ; nếu ngày nhập thật sau ngày xuất thì phiếu xuất báo tồn âm (đã gặp với HH00003, lô LO-TT-2611C, Docs `Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 2).
- Hàng đã có "Phương pháp xuất kho" khai báo: **không ảnh hưởng** việc gợi ý lô (luôn FEFO). `[ĐÃ XÁC MINH]`

### 2.5 Hai người cùng thao tác
- Hai người cùng xuất một lô còn 5 mỗi người 4: sổ chốt lại nên người lưu sau báo thiếu tồn (Docs `Phieu-xuat-kho.md` mục 10: "hai yêu cầu song song cùng xuất chỉ một thành công", thử trên MongoDB thật). `[ĐÃ XÁC MINH]` theo tài liệu thử nghiệm, code `KHO_STOCK_NEGATIVE_NOT_ALLOWED` ở `StockLedger.cs:127`.
- Hai người cùng sửa một phiếu: người sau gặp `KHO_RECEIPT_CHANGED_NOT_ALLOWED` (`OutboundReceiptService.cs:301, 349`). Lệnh giao hàng "giữ chỗ" một phiếu cũng tăng phiên bản phiếu để người đang mở form sửa bị từ chối thay vì ghi đè (Docs `Giao-hang.md` mục 4.4).

### 2.6 Phân quyền
- Chưa phân quyền. Sổ sách: ai cũng xóa được phiếu (nếu không bị các chặn trên). `[ĐÃ XÁC MINH]`
- Sửa phiếu sinh từ lệnh: `CanEditAsync` luôn cho phép (`OutboundReceiptIntegration.cs:36`) nên phiếu có thể bị sửa SL mà lệnh nguồn không đổi → lệnh và phiếu có thể lệch số. `[ĐÃ XÁC MINH]`

---

## 3. Lệnh giao hàng

### 3.1 Bình thường / làm một phần
| Tình huống | Điều xảy ra | Nguồn |
|---|---|---|
| Tạo lệnh hợp lệ | Chờ xác nhận; phiếu được giữ chỗ | `DeliveryOrderRules.cs:295-330` |
| Lệnh có 3 phiếu, 2 giao xong 1 thất bại chưa giao lại | Lệnh vẫn Đang vận chuyển (đơn thất bại chưa là trạng thái cuối) | `DeliveryOrderRules.cs:159, 480` |
| Tất cả đơn bị hủy | Lệnh vẫn **Hoàn thành** (không phải Thất bại) | `DeliveryOrderRules.cs:480-481`; Docs `Giao-hang.md` mục 3.7 câu 5 |
| Vượt hạn mức chở | Chỉ cảnh báo; lưu được | `DeliveryOrderRules.cs:187` |
| Chọn phiếu xuất của 4 loại | Được (từ 04/11/2026) | `DeliveryReceiptSources.cs:50-62` |
| Phiếu có thiếu khách hàng/địa chỉ | Chọn được, thẻ hiện "<Trống thông tin>" | Docs mục 3.17 điểm C |
| Phương tiện đang chạy | Vẫn chọn được, chỉ nhắc "Phương tiện đang thực hiện N đơn hàng" | Docs mục 3.7 câu 9 |
| Sửa lệnh Chờ vận chuyển | Quay về Chờ xác nhận (người giao hàng xác nhận lại) | `DeliveryOrderRules.cs:328` |

### 3.2 Bị chặn
| Khi nào | Thông báo | Mã | Dòng |
|---|---|---|---|
| Số lệnh trống | <Số lệnh giao hàng> không được để trống. | `KHO_DELIVERY_CODE_REQUIRED` | 378 |
| Số lệnh trùng | Số lệnh giao hàng đã tồn tại | `KHO_DELIVERY_CODE_DUPLICATED` | 379 |
| Không chọn xe | <Mã phương tiện> không được để trống. | `KHO_DELIVERY_VEHICLE_REQUIRED` | 382 |
| Xe ngừng/không có | Phương tiện không tồn tại hoặc đã ngừng sử dụng | `KHO_DELIVERY_VEHICLE_INVALID` | 383 |
| Không chọn người giao | <Người giao hàng> không được để trống. | `KHO_DELIVERY_DELIVERER_REQUIRED` | 384 |
| Người giao đã nghỉ | Người giao hàng không tồn tại hoặc không còn làm việc | `KHO_DELIVERY_DELIVERER_INVALID` | 385 |
| Người liên quan sai/trùng | Người liên quan không hợp lệ (không tồn tại, không còn làm việc hoặc bị trùng) | `KHO_DELIVERY_RELATED_INVALID` | 386 |
| Không chọn kho | <Kho xuất> không được để trống. | `KHO_DELIVERY_WAREHOUSE_REQUIRED` | 387 |
| Kho ngừng | Kho xuất không tồn tại hoặc đã ngừng hoạt động | `KHO_DELIVERY_WAREHOUSE_INVALID` | 388 |
| Bỏ trống thời gian kết thúc | <Thời gian kết thúc> không được để trống. | `KHO_DELIVERY_END_REQUIRED` | 389 |
| Bắt đầu sớm hơn ngày lập lệnh | <Thời gian bắt đầu> phải lớn hơn hoặc bằng <Ngày lập lệnh>. | `KHO_DELIVERY_START_BEFORE_DATE_INVALID` | 390 |
| Kết thúc không sau bắt đầu | <Thời gian kết thúc> phải lớn hơn <Thời gian bắt đầu>. | `KHO_DELIVERY_TIME_INVALID` | 391 |
| Không chọn phiếu | Vui lòng chọn ít nhất một đơn hàng để giao | `KHO_DELIVERY_ORDERS_REQUIRED` | 392 |
| Khối lượng âm/quá 2 số thập phân | Khối lượng phải lớn hơn hoặc bằng 0, tối đa 2 chữ số thập phân | `KHO_DELIVERY_WEIGHT_INVALID` | 393 |
| COD bật mà ≤ 0 | <Số tiền (VNĐ)> thu COD phải lớn hơn 0. | `KHO_DELIVERY_COD_INVALID` | 394 |
| Thực thu sai | <Số tiền thực thu> phải lớn hơn hoặc bằng 0 và không vượt quá số tiền COD | `KHO_DELIVERY_COLLECTED_INVALID` | 395 |
| Phiếu không hợp lệ | Phiếu xuất kho <{0}> không hợp lệ để giao hàng (không tồn tại, không phải Xuất kho bán hàng, sai kho xuất hoặc tình trạng vận chuyển không cho phép) | `KHO_DELIVERY_RECEIPT_INVALID` | 396 |
| Phiếu đã ở lệnh khác | Phiếu {0} đã nằm trong lệnh giao hàng {1} | `KHO_DELIVERY_RECEIPT_IN_USE` (409) | 397 |
| Thiếu lý do | <Lý do> không được để trống. | `KHO_DELIVERY_REASON_REQUIRED` | 398 |
| Không thấy đơn trong lệnh | Không tìm thấy đơn hàng trong lệnh giao hàng | `KHO_DELIVERY_LINE_NOT_FOUND` | 399 |
| Sửa sai trạng thái | Chỉ sửa được lệnh giao hàng ở trạng thái Chờ xác nhận, Chờ vận chuyển hoặc Chờ điều phối lại | `KHO_DELIVERY_EDIT_NOT_ALLOWED` | 400 |
| Xóa sai trạng thái | Chỉ xóa được lệnh giao hàng ở trạng thái Chờ xác nhận, Chờ vận chuyển hoặc Chờ điều phối lại | `KHO_DELIVERY_DELETE_NOT_ALLOWED` | 401 |
| Hủy lệnh đã có đơn giao thành công | Lệnh giao hàng đã có đơn hàng được giao. Bạn không thể hủy lệnh giao hàng này. | `KHO_DELIVERY_CANCEL_NOT_ALLOWED` | 402 |
| Trạng thái đã đổi | Trạng thái đã thay đổi, vui lòng tải lại. | `KHO_DELIVERY_STATE_CHANGED_NOT_ALLOWED` | 403 |
| Phiên bản cũ | Lệnh giao hàng đã bị người khác thay đổi, vui lòng tải lại và thử lại. | `KHO_DELIVERY_CHANGED_NOT_ALLOWED` | 404 |
| Không phải người giao hàng | Chỉ Người giao hàng của lệnh mới thực hiện được thao tác này | `KHO_DELIVERY_ACTOR_NOT_ALLOWED` | 405 (**hiện không bao giờ xảy ra**) |
| Hàng loạt sai | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh giao hàng) | `KHO_DELIVERY_BULK_INVALID` | 406 |
| Không tìm thấy | Không tìm thấy lệnh giao hàng | `KHO_DELIVERY_NOT_FOUND` | 377 |
| Loại lập lệnh sai | Loại lập lệnh giao hàng không hợp lệ | `KHO_DELIVERY_TYPE_INVALID` | 381 |
| Cảnh báo khung đỏ (không chặn) | Vượt định mức tối đa cho phép — Tổng khối lượng các đơn hàng đã chọn vượt quá trọng tải cho phép. Vui lòng bỏ bớt hoặc chọn đơn hàng khác. | (FE, `DeliveryOrderForm.tsx:359-360`) | — |
| Tab 2 chưa có nguồn / kho rỗng | Không tìm thấy <đơn đặt hàng / lệnh xuất kho / phiếu xuất kho>. Vui lòng kiểm tra lại. | (FE) | — |

### 3.3 Hủy / xóa / hoàn tác
- **Xóa lệnh** (Chờ xác nhận, Chờ vận chuyển, Chờ điều phối lại): xóa mềm; phiếu được nhả và về Chưa giao hàng (`DeliveryOrderService.cs:317-323`). Hàng loạt có `dryRun`.
- **Hủy cả lệnh** (Đang vận chuyển): chặn nếu đã có đơn Giao hàng thành công; không thì Đã hủy, đơn chưa xong → Chưa giao hàng + nhả phiếu (`DeliveryOrderRules.cs:442-460`).
- **Bỏ phiếu ra khi sửa lệnh**: phiếu bị bỏ được nhả về Chưa giao hàng (`DeliveryOrderService.cs:306`).
- **Không hoàn tác được**: Hoàn thành hoặc Đã hủy là trạng thái cuối; không có nút mở lại. `[ĐÃ XÁC MINH]` `AllowedActions` trả rỗng cho hai trạng thái này (`DeliveryOrderRules.cs:149-157`).

### 3.4 Dữ liệu cũ
- Lệnh lập trước 03/11/2026 chưa có hạn mức chụp (`CapacityKg = 0`): dùng 2000 kg (ô tô) hoặc 55 (xe máy) theo loại xe đã ghi, đến khi sửa lại lệnh (`DeliveryOrderRules.cs:184`).
- `TotalShort` lưu theo quy tắc cũ: tính lại lúc đọc, tự đúng (`DeliveryOrderRules.cs:386`).
- Xe cũ có "Số lệnh thực hiện" sai nghĩa cũ: đã tính lại một lần trên dữ liệu dev; **môi trường khác phải chạy lại bước tính lại** (Docs `Giao-hang.md` mục 3.14). `[CHƯA XÁC MINH]` đã chạy ở môi trường nào ngoài dev.
- Phiếu sản xuất/trả hàng mua/xuất khác chọn vào lệnh giao hàng chỉ có từ 04/11/2026; lệnh cũ chỉ có phiếu bán hàng.

### 3.5 Hai người cùng thao tác
- Mọi bước đổi trạng thái: đọc lại lệnh, kiểm tra trạng thái hiện tại, ghi có chiếm phiên bản; người đến sau gặp "Trạng thái đã thay đổi, vui lòng tải lại." (`DeliveryOrderRules.cs:404-420, 466-473`; `DeliveryOrderService.cs`). FE gửi kèm `expectedStatus`/`expectedLineStatus`.
- Hai điều phối cùng chọn một phiếu: phiếu được "giữ chỗ" bằng cập nhật có điều kiện; người thua gặp "Phiếu {0} đã nằm trong lệnh giao hàng {1}" và các phiếu đã giữ được hoàn lại (`DeliveryOrderService.cs:168-205`).
- Nhả phiếu và đổi tình trạng phiếu không nằm trong giao dịch (MongoDB không dùng transaction): lỗi giữa chừng chỉ ghi log, lệnh là nguồn đúng (Docs `Giao-hang.md` mục 4.5). `[ĐÃ XÁC MINH]` theo `DeliveryOrderService.cs:372-377`.

### 3.6 Phân quyền
- Đáng lẽ: Xác nhận, Từ chối, Bắt đầu, Hủy lệnh, thao tác từng đơn chỉ **Người giao hàng**; người khác chỉ xem/Sửa/Xóa. **Thực tế**: `CanActAsDeliverer` luôn `true` (`DeliveryOrderRules.cs:135`); ghi chú trong code: chờ liên kết tài khoản–nhân viên. `[ĐÃ XÁC MINH]`
- Ai cũng xóa được lệnh đúng trạng thái.

---

## 4. Đơn trong lệnh giao hàng (thao tác từng đơn)

### 4.1 Bình thường / làm một phần
| Tình huống | Điều xảy ra | Nguồn |
|---|---|---|
| Hoàn thành đơn không COD | Chỉ ghi chú; thực thu = 0; Giao hàng thành công | `DeliveryOrderRules.cs:505-509` |
| Hoàn thành đơn COD để trống ô | Hình thức = Tiền mặt, Thực thu = COD | `:498-500` |
| Thu thiếu (thực thu < COD) | Cho lưu; ô "Số tiền còn thiếu" hiện số; không hộp cảnh báo | Docs `Giao-hang.md` mục 3.7 câu 7 |
| Giao hàng thất bại rồi Giao lại | "Giao lại lần N", không giới hạn | `:534-542` |
| Giao một phần (tình trạng phiếu 2) | Có trong danh sách và được chọn vào lệnh, nhưng **lệnh giao tự vận chuyển không tạo ra** giá trị này | `DeliveryOrderRules.cs:83-86`; không có chỗ nào trong `Services` gán `ShippingStatus.PartiallyDelivered` cho phiếu (chỉ nhãn ở `OutboundReceiptRules.cs:74` và danh sách được chọn ở `DeliveryOrderRules.cs:85`) `[ĐÃ XÁC MINH]` (grep) |

### 4.2 Bị chặn
- Thao tác khi lệnh không Đang vận chuyển, hoặc nút không hợp lệ cho tình trạng đơn: "Trạng thái đã thay đổi, vui lòng tải lại." (`DeliveryOrderRules.cs:466-473`).
- Thiếu lý do khi Thất bại/Hủy: "<Lý do> không được để trống.".
- Thực thu sai: "<Số tiền thực thu> phải lớn hơn hoặc bằng 0 và không vượt quá số tiền COD".
- Ghi chú/lý do quá dài: "Dữ liệu lệnh giao hàng không hợp lệ" (380) khi vượt 1.000 ký tự (`DeliveryOrderRules.cs:56`).

### 4.3 Hủy / xóa / hoàn tác
- **Hủy đơn**: Đã hủy (cuối), phiếu **được nhả** và hiện "Đã hủy" nhưng chọn lại được vào lệnh mới; về Chưa giao hàng khi vào lệnh mới (`DeliveryOrderRules.cs:546-557`; Docs mục 3.11).
- **Không hoàn tác** đơn Giao hàng thành công: không có nút; phiếu không chọn lại được.
- **Giao hàng thành công rồi muốn hủy cả lệnh**: bị chặn.

### 4.4 Dữ liệu cũ
- Đơn nhúng trong lệnh giữ bản chụp mã/tên phiếu, đối tượng, địa chỉ lúc lập (`DeliveryOrderRules.cs:295-345`); đổi địa chỉ ở phiếu sau đó không đổi trên lệnh đã tạo. `[SUY RA]` `[CHƯA XÁC MINH]` ghi chú đổi phiếu nhưng không đồng bộ vào đơn của lệnh; đã tìm `RelabelAsync` chỉ đổi số lệnh.

### 4.5 Hai người cùng thao tác
- Người giao hàng và điều phối cùng bấm lên một đơn: người sau bị `STATE_CHANGED`. Phiếu chỉ đổi tình trạng được khi vẫn do lệnh đó giữ (`SetStatusAsync` trả false nếu không còn giữ).

### 4.6 Phân quyền
- Như 3.6.

---

## 5. Yêu cầu xuất kho (Hoàn thành / Bỏ đánh dấu)

| Tình huống | Điều xảy ra |
|---|---|
| Bấm **Hoàn thành** | Hộp "Cảnh báo!" xác nhận; sau đó Trạng thái lập lệnh = Đã lập đủ, Trạng thái xuất kho = Đã xuất đủ; **Kho báo sang Mua hàng** |
| **Bỏ đánh dấu hoàn thành** | Về Chưa lập / Chưa xuất, chạy ngay |
| Bấm **Lập lệnh xuất kho** | Báo "đang phát triển" |
| `?demo=1` | Mọi thao tác báo "Đang xem dữ liệu mẫu, thao tác không được thực hiện" |

Nguồn: Docs `Xuat-kho.md` mục 2b, `Kafka/Tai-lieu/De-nghi-tra-lai-hang-chieu-kho-ve-mua-hang.md` mục 9; `ExportRequestTab.tsx:152-178`. Hộp "Cảnh báo!" nguyên văn: "Hành động này sẽ tự động cập nhật Trạng thái lập lệnh thành Đã lập đủ và trạng thái xuất kho thành Đã xuất đủ. Bạn có chắc chắn muốn thực hiện?" với nút Hủy / Đồng ý (`features/xuat-kho/components/ExportRequestCompleteDialog.tsx:22-34`). `[ĐÃ XÁC MINH]`

---

## 6. Tra nhanh theo màn hình: lỗi hay gặp nhất

| Việc bạn đang làm | Lỗi hay gặp | Cách xử lý |
|---|---|---|
| Hoàn thành lệnh loại 1 | "Mã hàng <…> chưa chọn mã quy cách…" | Loại 1 không có cột quy cách: dùng loại khác hoặc bỏ hàng có quy cách khỏi lệnh |
| Hoàn thành lệnh | "Số lượng xuất kho của các lô và hạn sử dụng vượt quá số lượng tồn…" | Kiểm tra Số lô/Hạn trên dòng; đổi lô còn tồn; kiểm tra ngày lập lệnh có trước ngày nhập lô không |
| Hoàn thành lệnh | "Không thể thực hiện vì làm tồn kho … bị âm" | Ngày lập lệnh sớm hơn ngày nhập hàng; sửa Ngày lập lệnh |
| Xóa phiếu | "Phiếu xuất kho đã được lệnh giao hàng … tham chiếu…" | Xóa lệnh giao hàng trước (nếu lệnh còn ở trạng thái xóa được) |
| Xóa phiếu nhập | "Không thể hoàn tác vì hàng hóa … đã được chứng từ … sử dụng…" | Xóa phiếu xuất dùng hàng đó trước |
| Tạo lệnh giao hàng | "Phiếu … đã nằm trong lệnh giao hàng …" | Người khác đã chọn trước; xóa/hủy lệnh kia hoặc chọn phiếu khác |
| Tạo lệnh giao hàng | "<Thời gian kết thúc> không được để trống." | Điền thời gian kết thúc dự kiến |
| Hủy lệnh giao hàng | "Lệnh giao hàng đã có đơn hàng được giao…" | Không hủy cả lệnh được; hủy từng đơn chưa xong |

*Chưa kiểm render Mermaid (file này không có sơ đồ).*


---

<!-- Nhóm: Điều chuyển, kiểm kê, lắp ráp, sổ tồn kho -->
# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: trường hợp đặc biệt và thông báo lỗi nguyên văn

**File này trả lời câu hỏi**: khi làm khác thường (làm một phần, bị chặn, hủy/xóa/hoàn tác, dữ liệu cũ, hai người cùng làm, phân quyền) thì phần mềm xử lý ra sao và hiện đúng câu thông báo nào.
Thông báo lấy **nguyên văn** từ `KhoApi/Share/Resources/MessageResources/MessageResources.Kho.cs` (bản tiếng Việt, dòng ghi ở cột Nguồn). Chỗ có `{0}`, `{1}`, `{2}` hoặc `<{0}>` là chỗ phần mềm điền mã hàng, mã kho, số chứng từ...
Mã lỗi giúp người hỗ trợ tra cứu; HTTP theo hậu tố: `_NOT_FOUND` 404, `_NOT_ALLOWED` 409, `_DUPLICATED` 409, `_REQUIRED`/`_INVALID` 400, `_IN_USE` 409 (Docs `Phieu-dieu-chuyen.md` mục 11.2).
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`.

---

## A. Bảng 6 loại trường hợp cho từng nghiệp vụ chính

### A1. Phiếu điều chuyển (một kho và nhiều kho)

| Loại | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| Bình thường / làm một phần | Lập với thực nhận 0 → Chờ nhập kho; Sửa nhập thực nhận → Nhập một phần/Đã nhập đủ. Sổ chỉ áp phần chênh mỗi lần sửa. Phần chênh lệch ở "đường đi" cho tới khi Xử lý chênh lệch. | `TransferReceiptRules.cs:506-513`; `StockLogic.cs:85-109` |
| Bị chặn | Kho trùng; thực nhận > điều chuyển; vượt tồn kho xuất; kho/hàng/nhân viên/phương tiện không hợp lệ; phiếu đã có PNK xử lý bị chặn sửa/xóa; kho đang đóng băng kiểm kê; xóa/sửa làm kho nhập âm. | bảng B1 |
| Hủy / xóa / hoàn tác | Xóa = hoàn tác cả hai kho (đánh dấu dòng sổ Đã hoàn tác, giữ lịch sử). Xóa phiếu PNK xử lý chênh lệch → dòng về "Chưa xử lý", sửa/xóa lại được phiếu điều chuyển. Xóa hàng loạt: chạy thử, phiếu nào không xóa được liệt kê kèm lý do. | `TransferReceiptService.cs:372,395` |
| Dữ liệu cũ | Phiếu tạo trước khi có sổ: không áp dụng (tính năng này ra sau sổ). Tồn đầu kỳ cũ đã bổ sung sổ một lần. | Docs `So-tac-dong-ton-kho.md` mục 8 |
| Hai người cùng thao tác | Trừ tồn có điều kiện nguyên tử → chỉ một người thành công khi tồn chỉ đủ một. Sửa cùng phiếu: kiểm số phiên bản. Hết 5 lần thử thì hook xóa PNK dừng. | `StockRepositories.cs:732-737`; `TransferReceiptService.cs:331` |
| Phân quyền | Mã `hoat-dong-kho-dieu-chuyen` khai báo nhưng chưa kiểm tra: ai đăng nhập cũng làm được tất cả. | `KhoPermissionAttribute.cs:22-25` |

### A2. Yêu cầu kiểm kê

| Loại | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| Bình thường / làm một phần | Sửa chỉ khi Chưa thực hiện; Hoàn thành tay được khi chưa có phiếu hoặc phiếu còn Chưa thực hiện. | `StocktakeRequestRules.cs:172-186` |
| Bị chặn | Sửa/xóa khi không còn Chưa thực hiện; Kiểm kê khi không còn Chưa thực hiện hoặc không có hàng đủ điều kiện; Hoàn thành tay khi phiếu đang kiểm kê. | bảng B3 |
| Hủy / xóa | Xóa chỉ Chưa thực hiện. Phiếu kiểm kê bị xóa → yêu cầu tự về Chưa thực hiện, bỏ tham chiếu. | `StocktakeRequestRules.cs:176,205-211` |
| Dữ liệu cũ | Chưa có dữ liệu thật. Nhóm/hàng đã xóa hoặc ngừng sau khi lưu yêu cầu thì bị bỏ qua khi lập phiếu. | Docs `Yeu-cau-kiem-ke.md` mục 5c, 7 |
| Hai người cùng thao tác | Chiếm phiên bản; thua thì phiếu vừa sinh bị xóa và báo "Yêu cầu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại". | `StocktakeRequestService.cs:240` |
| Phân quyền | `kiem-ke` dùng chung, chưa kiểm tra thật. | `StocktakeRequestsController.cs:17` |

### A3. Phiếu kiểm kê

| Loại | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| Bình thường / làm một phần | Lưu kết quả nhiều lần khi Đang kiểm kê; Hoàn thành với dòng chưa nhập → lấy 0. Xử lý chênh lệch là tùy chọn và có thể làm một chiều (chỉ nhập hoặc chỉ xuất) nếu phiếu chỉ cần một chiều. | `StocktakeRules.cs:281-296` |
| Bị chặn | Sai tình trạng (bắt đầu/hoàn thành/nhập kết quả/lấy lại tồn/đóng băng); xóa hoặc lùi khi đã có phiếu xử lý; hàng ngoài danh sách sai; số đếm sai; trùng mã hàng. | bảng B2 |
| Hủy / xóa / hoàn tác | Xóa mọi tình trạng nếu chưa có phiếu xử lý; xóa tự mở đóng băng. Xóa phiếu Nhập/Xuất xử lý → bỏ tích Đã xử lý. Lùi trạng thái giữ kết quả. | `StocktakeRules.cs:302-333` |
| Dữ liệu cũ | Danh sách hàng chụp lúc lưu; "Lấy lại số tồn" tính lại đến đúng ngày. Chưa thử Mongo thật. | Docs `Kiem-ke.md` mục 7.6 |
| Hai người cùng thao tác | Phiên bản: "Phiếu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại phiếu". Nhiều phiếu cùng khóa một cặp hàng + kho: mở khi mọi phiếu đã nhả. | `StocktakeIntegration.cs`; Docs `Kiem-ke.md` mục 6 |
| Phân quyền | `kiem-ke`, chưa kiểm tra thật. | `StocktakesController.cs:17` |

### A4. Lệnh lắp ráp / tháo dỡ

| Loại | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| Bình thường / làm một phần | Xuất/nhập thiếu, đủ, thừa đều được (thừa có cảnh báo, vẫn lưu); lập phiếu bổ sung cho phần thiếu. Phải có phiếu xuất trước khi lập phiếu nhập. | `AssemblyOrderRules.cs:419-428` |
| Bị chặn | Lập nhập khi chưa có xuất; đã đủ; không có linh kiện; xóa lệnh có phiếu; sửa thành phẩm khi có phiếu; thiếu thành phẩm tháo dỡ. | bảng B4 |
| Hủy / xóa / hoàn tác | Xóa phiếu → lệnh tự tính lại (tính lúc đọc). Xóa lệnh chỉ khi đã xóa hết phiếu liên quan. Gỡ chip tham chiếu lệnh khỏi phiếu → phiếu không còn được tính. | Docs `Lap-rap-thao-do.md` mục 11.2 |
| Dữ liệu cũ | Lệnh không có `Kind` = lắp ráp. Phiếu cũ không có `sourceLineNo` cộng theo mã hàng. Bộ đếm số lệnh riêng: `LLR`/`LTD`. | Docs mục 14.1, 17.2 |
| Hai người cùng thao tác | "Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại"; phiếu xuất vẫn kiểm tồn có điều kiện. | `MessageResources.Kho.cs:337` |
| Phân quyền | `hoat-dong-kho-lap-rap-thao-do`, chưa kiểm tra thật; phiếu sinh ra dùng quyền Nhập/Xuất kho (cũng chưa kiểm tra). | `AssemblyOrdersController.cs:17` |

### A5. Sổ tác động tồn kho

| Loại | Chuyện gì xảy ra | Nguồn |
|---|---|---|
| Bình thường | Ghi, sửa (hoàn tác + ghi, chỉ phần ròng), xóa (hoàn tác). | `StockLedger.cs:89-102` |
| Bị chặn | Âm tồn tại bất kỳ ngày nào; gỡ nhập mà xuất sau đã dùng; đóng băng kiểm kê. | bảng B5 |
| Hủy / xóa / hoàn tác | Đánh dấu Đã hoàn tác, giữ lịch sử, trả số dư. | `StockLedger.cs:218` |
| Dữ liệu cũ | 24 phiếu Tồn đầu kỳ bổ sung sổ một lần (43 dòng sổ, 43 dòng số dư, đối chiếu lệch 0). | Docs mục 8 |
| Hai người cùng thao tác | Cập nhật có điều kiện + quay lui; 2 yêu cầu song song cùng xuất 3 khi còn 4: 1 thành công. | `StockLedger.cs:171-193` |
| Phân quyền | Không có API riêng cho sổ. | — |

---

## B. Thông báo lỗi nguyên văn

### B1. Điều chuyển

| Mã lỗi | Thông báo nguyên văn | Khi nào | Nguồn (`MessageResources.Kho.cs`) |
|---|---|---|---|
| `KHO_TRANSFER_NOT_FOUND` | Không tìm thấy phiếu điều chuyển | Phiếu không có hoặc thuộc tab kia | :283 |
| `KHO_TRANSFER_CODE_REQUIRED` | Số phiếu điều chuyển không được để trống | Bỏ trống số phiếu | :284 |
| `KHO_TRANSFER_CODE_DUPLICATED` | Số phiếu điều chuyển đã tồn tại | Trùng số (giao diện hỏi tự tăng) | :285 |
| `KHO_TRANSFER_FIELD_INVALID` | Thông tin phiếu điều chuyển không hợp lệ | Trường sai (xem `errorDetails.field`) | :286 |
| `KHO_TRANSFER_TYPE_INVALID` | Loại chứng từ không hợp lệ (tab Điều chuyển chỉ lập Điều chuyển giữa các kho) | Gửi loại khác | :287 |
| `KHO_TRANSFER_EMPLOYEE_INVALID` | Nhân viên không hợp lệ (không tồn tại hoặc đã nghỉ việc) | Người yêu cầu/người vận chuyển | :288 |
| `KHO_TRANSFER_DEPARTMENT_INVALID` | Bộ phận yêu cầu không hợp lệ (không tồn tại hoặc đã ngừng hoạt động) | | :289 |
| `KHO_TRANSFER_VEHICLE_INVALID` | Phương tiện không hợp lệ (không tồn tại hoặc đã ngừng sử dụng) | | :290 |
| `KHO_TRANSFER_WAREHOUSE_REQUIRED` | Kho xuất và kho nhập không được để trống | | :291 |
| `KHO_TRANSFER_WAREHOUSE_INVALID` | Kho không hợp lệ (không tồn tại hoặc đã ngừng sử dụng) | Kho gán từ trước vẫn giữ khi sửa | :292 |
| `KHO_TRANSFER_WAREHOUSE_SAME_INVALID` | Kho xuất và kho nhập không được trùng nhau. Xin vui lòng chọn lại | Cùng một kho | :293 |
| `KHO_TRANSFER_LINE_REQUIRED` | Phiếu phải có ít nhất một dòng hàng hóa | | :294 |
| `KHO_TRANSFER_LINE_COUNT_INVALID` | Một phiếu tối đa 500 dòng chi tiết | | :295 |
| `KHO_TRANSFER_ITEM_INVALID` | Hàng hóa không hợp lệ (phải đang sử dụng; Combo chỉ chọn ở dòng combo) | | :296 |
| `KHO_TRANSFER_UNIT_INVALID` | Đơn vị tính không hợp lệ (phải là đơn vị chính hoặc đơn vị chuyển đổi của hàng hóa) | | :297 |
| `KHO_TRANSFER_QUANTITY_INVALID` | SL điều chuyển phải lớn hơn 0 và tối đa 4 chữ số thập phân (hàng có serial là số nguyên) | | :298 |
| `KHO_TRANSFER_RECEIVED_INVALID` | SL thực nhận phải từ 0 và tối đa 4 chữ số thập phân (hàng có serial là số nguyên) | | :299 |
| `KHO_TRANSFER_RECEIVED_EXCEEDS_INVALID` | SL thực nhận của mã hàng <{0}> đang vượt quá SL điều chuyển. Vui lòng kiểm tra lại. | Thực nhận > điều chuyển | :300 |
| `KHO_TRANSFER_RATE_INVALID` | Tỷ lệ chuyển đổi không hợp lệ | | :301 |
| `KHO_TRANSFER_COMBO_EMPTY_INVALID` | Có combo chưa có hàng hóa chi tiết. Vui lòng thêm hàng hóa vào combo hoặc xóa combo | | :302 |
| `KHO_TRANSFER_SPEC_RECEIVED_INVALID` | Số lượng nhập của mã quy cách phải từ 0 và không vượt quá số lượng xuất (hàng có serial: 0 hoặc 1) | | :303 |
| `KHO_TRANSFER_SPEC_RECEIVED_QUANTITY_INVALID` | SL thực nhận của mã hàng <{0}> phải bằng tổng số lượng nhập các mã quy cách. Vui lòng kiểm tra lại. | | :304 |
| `KHO_TRANSFER_STOCK_NOT_ALLOWED` | Số lượng điều chuyển vượt quá số lượng tồn khả dụng trong kho xuất. Bạn vui lòng kiểm tra lại số lượng, đơn vị tính, kho xuất:\n{0} | Vượt tồn theo hàng-kho (tầng 1) | :305 |
| `KHO_TRANSFER_LOT_STOCK_NOT_ALLOWED` | Số lượng điều chuyển của các lô và hạn sử dụng vượt quá số lượng tồn trong kho xuất.\n{0}\nVui lòng kiểm tra lại. | Vượt tồn theo lô + hạn (tầng 2) | :306 |
| `KHO_TRANSFER_SPEC_STOCK_NOT_ALLOWED` | Số lượng mã quy cách không được vượt quá số lượng tồn.\n{0}\nVui lòng kiểm tra lại. | Vượt tồn theo quy cách (tầng 3) | :307 |
| `KHO_TRANSFER_EDIT_NOT_ALLOWED` | Phiếu điều chuyển đã có phiếu nhập xử lý chênh lệch <{0}>, bạn phải xóa phiếu nhập này trước khi sửa phiếu điều chuyển. | Sửa phiếu đã có PNK | :308 |
| `KHO_TRANSFER_DELETE_NOT_ALLOWED` | Phiếu điều chuyển đã có phiếu nhập xử lý chênh lệch <{0}>, bạn phải xóa phiếu nhập này trước khi xóa phiếu điều chuyển. | Xóa phiếu đã có PNK (đơn lẻ, hàng loạt) | :309 |
| `KHO_TRANSFER_BULK_INVALID` | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 phiếu điều chuyển) | | :310 |
| `KHO_TRANSFER_PAGE_SIZE_INVALID` | Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100) | | :311 |
| `KHO_TRANSFER_FILTER_INVALID` | Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ | | :312 |
| `KHO_TRANSFER_CHANGED_NOT_ALLOWED` | Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại | Phiên bản cũ | :313 |
| `KHO_TRANSFER_DISCREPANCY_REASON_REQUIRED` | Nguyên nhân chênh lệch không được để trống | Xử lý chênh lệch | :314 |
| `KHO_TRANSFER_DISCREPANCY_TARGET_INVALID` | Nơi nhập chênh lệch không hợp lệ | | :315 |
| `KHO_TRANSFER_DISCREPANCY_LINE_REQUIRED` | Vui lòng chọn ít nhất một hàng hóa cần xử lý chênh lệch | | :316 |
| `KHO_TRANSFER_DISCREPANCY_LINE_INVALID` | Hàng hóa <{0}> không xử lý chênh lệch được (không có chênh lệch, đã xử lý, là combo hoặc hàng con của combo) | | :317 |
| `KHO_TRANSFER_DISCREPANCY_NOT_ALLOWED` | Phiếu điều chuyển không còn hàng hóa nào cần xử lý chênh lệch | | :318 |

Lưu ý: câu `LINE_INVALID` nói "hàng con của combo" nhưng Docs mục 13 đã đổi quy tắc cho phép xử lý hàng con qua ô "Chọn tất cả" — thông báo chưa cập nhật theo `[ĐÃ XÁC MINH]` so `TransferReceiptRules.cs:537-538` (không loại hàng con) với dòng :317. Xem `dckklr-lech.md`.

Ngoài ra, lỗi dùng chung khi lập phiếu điều chuyển: `KHO_RECEIPT_WAREHOUSE_BRANCH_INVALID`, `KHO_RECEIPT_BRANCH_INVALID` (kho không thuộc chi nhánh), `KHO_RECEIPT_SPEC_*` (mã quy cách sai/thiếu/không khớp tổng) và phiếu nhập loại 5 `KHO_RECEIPT_TYPE_INVALID` `[CHƯA XÁC MINH]` nguyên văn (dòng thông báo thuộc nhóm Nhập kho, ngoài phạm vi đọc kỹ của file này).

Khi tồn kho gây chặn, `errorDetails.shortages[]` liệt kê từng chỗ: `level`, `itemCode`, `warehouseCode`, `lotNo`, `expiryDate`, `specValues`, `available` (tồn có), `requested` (đã yêu cầu) (Docs `Phieu-dieu-chuyen.md` mục 11.7).

### B2. Kiểm kê

| Mã lỗi | Thông báo nguyên văn | Khi nào | Nguồn |
|---|---|---|---|
| `KHO_STOCKTAKE_NOT_FOUND` | Không tìm thấy phiếu kiểm kê | | :416 |
| `KHO_STOCKTAKE_CODE_REQUIRED` | <Số phiếu kiểm kê> không được để trống. | | :417 |
| `KHO_STOCKTAKE_CODE_DUPLICATED` | Số phiếu kiểm kê đã tồn tại | Sửa số trùng | :418 |
| `KHO_STOCKTAKE_FIELD_INVALID` | Dữ liệu phiếu kiểm kê không hợp lệ | | :419 |
| `KHO_STOCKTAKE_UNTIL_DATE_REQUIRED` | <Kiểm kê đến ngày> không được để trống. | | :420 |
| `KHO_STOCKTAKE_BRANCH_REQUIRED` | <Chi nhánh> không được để trống. | | :421 |
| `KHO_STOCKTAKE_BRANCH_INVALID` | Chi nhánh không tồn tại hoặc đã ngừng hoạt động | | :422 |
| `KHO_STOCKTAKE_WAREHOUSE_REQUIRED` | <Kho kiểm kê> không được để trống. | | :423 |
| `KHO_STOCKTAKE_WAREHOUSE_INVALID` | Kho không tồn tại hoặc đã ngừng hoạt động | | :424 |
| `KHO_STOCKTAKE_WAREHOUSE_BRANCH_INVALID` | Kho <{0}> không thuộc Chi nhánh <{1}>. Vui lòng kiểm tra lại! | Kho khác chi nhánh | :425 |
| `KHO_STOCKTAKE_SCOPE_INVALID` | Giá trị Kiểm kê theo không hợp lệ | | :426 |
| `KHO_STOCKTAKE_DETAIL_BY_INVALID` | Giá trị Chi tiết theo không hợp lệ | | :427 |
| `KHO_STOCKTAKE_GROUP_REQUIRED` | <Nhóm VTHH> không được để trống. | | :428 |
| `KHO_STOCKTAKE_GROUP_INVALID` | Nhóm vật tư hàng hóa không tồn tại | | :429 |
| `KHO_STOCKTAKE_ITEM_REQUIRED` | <Vật tư hàng hóa> không được để trống. | | :430 |
| `KHO_STOCKTAKE_ITEM_INVALID` | Vật tư hàng hóa {0} không hợp lệ (đã ngừng sử dụng, là combo hoặc không tồn tại). | | :431 |
| `KHO_STOCKTAKE_START_NOT_ALLOWED` | Chỉ bắt đầu kiểm kê được phiếu ở tình trạng Chưa thực hiện | | :432 |
| `KHO_STOCKTAKE_COMPLETE_NOT_ALLOWED` | Chỉ hoàn thành kiểm kê được phiếu ở tình trạng Đang kiểm kê | | :433 |
| `KHO_STOCKTAKE_EDIT_NOT_ALLOWED` | Chỉ nhập kết quả được khi phiếu ở tình trạng Đang kiểm kê | | :434 |
| `KHO_STOCKTAKE_REFRESH_NOT_ALLOWED` | Chỉ lấy lại số tồn được khi phiếu ở tình trạng Đang kiểm kê | | :435 |
| `KHO_STOCKTAKE_REVERT_NOT_ALLOWED` | Chỉ cập nhật tình trạng được phiếu ở tình trạng Hoàn thành kiểm kê | | :436 |
| `KHO_STOCKTAKE_REVERT_REFERENCED_NOT_ALLOWED` | Phiếu kiểm kê đã phát sinh xử lý chênh lệch {0}. Bạn phải xóa các phiếu nhập/xuất trước khi cập nhật tình trạng. | Lùi trạng thái khi đã có phiếu xử lý | :437 |
| `KHO_STOCKTAKE_FREEZE_NOT_ALLOWED` | Phiếu đã hoàn thành kiểm kê nên không đóng băng hoặc hủy đóng băng được | | :438 |
| `KHO_STOCKTAKE_DELETE_REFERENCED_NOT_ALLOWED` | Phiếu kiểm kê đã phát sinh xử lý chênh lệch {0}. Bạn phải xóa các phiếu nhập/xuất trước khi xóa phiếu kiểm kê. | Xóa khi đã có phiếu xử lý | :439 |
| `KHO_STOCKTAKE_STATE_CHANGED_NOT_ALLOWED` | Phiếu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại phiếu | Phiên bản cũ | :440 |
| `KHO_STOCKTAKE_LINE_NOT_FOUND` | Không tìm thấy dòng kiểm kê | | :441 |
| `KHO_STOCKTAKE_UNIT_INVALID` | Đơn vị tính của vật tư hàng hóa {0} không hợp lệ. | | :442 |
| `KHO_STOCKTAKE_QUANTITY_INVALID` | Số lượng của vật tư hàng hóa {0} không hợp lệ (phải là số không âm). | | :443 |
| `KHO_STOCKTAKE_SERIAL_QUANTITY_INVALID` | Vật tư hàng hóa {0} theo dõi theo mã quy cách không được phép trùng. Bạn chỉ được nhập số lượng theo kiểm kê bằng 1. | Serial nhập khác 0 hoặc 1 | :444 |
| `KHO_STOCKTAKE_OUT_OF_LIST_NOT_ALLOWED` | Phiếu kiểm kê theo vật tư hàng hóa chỉ định không có vật tư hàng hóa ngoài danh sách | | :445 |
| `KHO_STOCKTAKE_OUT_OF_LIST_ITEM_INVALID` | Vật tư hàng hóa {0} không hợp lệ (phải còn sử dụng và không phải combo). | | :446 |
| `KHO_STOCKTAKE_OUT_OF_LIST_STOCK_INVALID` | Vật tư hàng hóa {0} chưa nhập Số lô (kiểm kê theo lô) hoặc mã quy cách (kiểm kê theo quy cách). Vui lòng kiểm tra lại. | | :447 |
| `KHO_STOCKTAKE_ITEM_DUPLICATED` | Đã tồn tại Mã hàng {0}. Vui lòng kiểm tra lại. | Trùng bảng chính (kiểm khi Lưu) | :448 |
| `KHO_STOCKTAKE_MEMBER_INVALID` | Thành viên tham gia không có trong danh mục nhân viên | | :449 |
| `KHO_STOCKTAKE_ADJUSTMENT_DIRECTION_INVALID` | Hướng lập phiếu không hợp lệ (chỉ nhận in hoặc out) | | :450 |
| `KHO_STOCKTAKE_ADJUSTMENT_EMPTY_NOT_ALLOWED` | Phiếu kiểm kê không có dòng chênh lệch cần nhập hoặc xuất kho | | :451 |
| `KHO_STOCKTAKE_PAGE_SIZE_INVALID` | Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100) | | :452 |
| `KHO_STOCKTAKE_FILTER_INVALID` | Điều kiện lọc phiếu kiểm kê không hợp lệ | | :453 |
| `KHO_STOCKTAKE_BULK_INVALID` | Yêu cầu xử lý hàng loạt không hợp lệ (1 đến 100 phiếu, không trùng) | | :454 |
| `KHO_RECEIPT_STOCKTAKE_REFERENCE_INVALID` | Phiếu kiểm kê tham chiếu không hợp lệ (chỉ phiếu Nhập khác được tham chiếu phiếu kiểm kê có trong hệ thống) | | :472 |
| `KHO_ISSUE_STOCKTAKE_REFERENCE_INVALID` | Phiếu kiểm kê tham chiếu không hợp lệ (chỉ phiếu Xuất khác được tham chiếu phiếu kiểm kê có trong hệ thống) | | :473 |

Hộp thoại do giao diện tự viết (không phải mã lỗi): hộp "Cảnh báo!" đóng băng, hộp xác nhận hoàn thành, hộp "Không thể cập nhật tình trạng" (nút Đã hiểu), hộp "Xóa không thành công", hộp cảnh báo phẩm chất "…đang không khớp… Bạn có muốn Lưu không?". Câu đầy đủ hộp "Bắt đầu kiểm kê" do giao diện viết vì Docs chỉ có đoạn đầu (Docs `Kiem-ke.md` mục 8.3).

### B3. Yêu cầu kiểm kê

| Mã lỗi | Thông báo nguyên văn | Nguồn |
|---|---|---|
| `KHO_STOCKTAKE_REQUEST_NOT_FOUND` | Không tìm thấy yêu cầu kiểm kê | :455 |
| `KHO_STOCKTAKE_REQUEST_CODE_REQUIRED` | Số yêu cầu kiểm kê không được để trống | :456 |
| `KHO_STOCKTAKE_REQUEST_CODE_DUPLICATED` | Số yêu cầu kiểm kê đã tồn tại. Vui lòng kiểm tra lại | :457 |
| `KHO_STOCKTAKE_REQUEST_FIELD_INVALID` | Dữ liệu yêu cầu kiểm kê không hợp lệ | :458 |
| `KHO_STOCKTAKE_REQUEST_DATE_REQUIRED` | Ngày yêu cầu không được để trống | :459 |
| `KHO_STOCKTAKE_REQUEST_DUE_DATE_INVALID` | Hạn kiểm kê không được trước ngày yêu cầu | :460 |
| `KHO_STOCKTAKE_REQUEST_EDIT_NOT_ALLOWED` | Chỉ sửa được yêu cầu kiểm kê ở trạng thái Chưa thực hiện | :461 |
| `KHO_STOCKTAKE_REQUEST_STOCKTAKE_NOT_ALLOWED` | Chỉ yêu cầu kiểm kê ở trạng thái Chưa thực hiện mới lập được phiếu kiểm kê | :462 |
| `KHO_STOCKTAKE_REQUEST_STOCKTAKE_EMPTY_NOT_ALLOWED` | Không có vật tư hàng hóa nào đủ điều kiện để lập phiếu kiểm kê theo yêu cầu này | :463 |
| `KHO_STOCKTAKE_REQUEST_COMPLETE_NOT_ALLOWED` | Yêu cầu kiểm kê đã hoàn thành | :464 |
| `KHO_STOCKTAKE_REQUEST_COMPLETE_STOCKTAKE_STARTED_NOT_ALLOWED` | Phiếu kiểm kê {0} đang kiểm kê nên không hoàn thành yêu cầu bằng tay được. Hãy hoàn thành phiếu kiểm kê | :465 |
| `KHO_STOCKTAKE_REQUEST_DELETE_NOT_ALLOWED` | Không xóa được yêu cầu kiểm kê ở trạng thái {0} | :466 |
| `KHO_STOCKTAKE_REQUEST_STATE_CHANGED_NOT_ALLOWED` | Yêu cầu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại | :467 |
| `KHO_STOCKTAKE_REQUEST_PAGE_SIZE_INVALID` | Số dòng mỗi trang không hợp lệ | :468 |
| `KHO_STOCKTAKE_REQUEST_FILTER_INVALID` | Điều kiện lọc yêu cầu kiểm kê không hợp lệ | :469 |
| `KHO_STOCKTAKE_REQUEST_BULK_INVALID` | Yêu cầu xử lý hàng loạt không hợp lệ (1 đến 100 yêu cầu, không trùng) | :470 |

### B4. Lệnh lắp ráp

| Mã lỗi | Thông báo nguyên văn | Nguồn |
|---|---|---|
| `KHO_ASSEMBLY_NOT_FOUND` | Không tìm thấy lệnh lắp ráp | :322 |
| `KHO_ASSEMBLY_CODE_REQUIRED` | Số lệnh lắp ráp không được để trống | :323 |
| `KHO_ASSEMBLY_CODE_DUPLICATED` | Số lệnh lắp ráp đã tồn tại | :324 |
| `KHO_ASSEMBLY_FIELD_INVALID` | Thông tin lệnh lắp ráp không hợp lệ | :325 |
| `KHO_ASSEMBLY_WAREHOUSE_INVALID` | Kho xuất hoặc kho nhập không hợp lệ (phải còn hoạt động) | :326 |
| `KHO_ASSEMBLY_PRODUCT_REQUIRED` | Lệnh lắp ráp phải có ít nhất một thành phẩm | :327 |
| `KHO_ASSEMBLY_LINE_COUNT_INVALID` | Một lệnh tối đa 500 dòng thành phẩm, mỗi thành phẩm tối đa 500 dòng linh kiện | :328 |
| `KHO_ASSEMBLY_PRODUCT_INVALID` | Thành phẩm không hợp lệ (phải là hàng hóa có tính chất Thành phẩm và đang sử dụng) | :329 |
| `KHO_ASSEMBLY_COMPONENT_INVALID` | Linh kiện không hợp lệ (phải là hàng hóa đang sử dụng, không phải Combo) | :330 |
| `KHO_ASSEMBLY_UNIT_INVALID` | Đơn vị tính không hợp lệ (phải là đơn vị chính hoặc đơn vị chuyển đổi của hàng) | :331 |
| `KHO_ASSEMBLY_QUANTITY_INVALID` | Số lượng yêu cầu phải lớn hơn 0 và tối đa 4 chữ số lẻ | :332 |
| `KHO_ASSEMBLY_PRODUCT_LOCKED_NOT_ALLOWED` | Lệnh lắp ráp đã phát sinh phiếu nhập hoặc phiếu xuất nên không sửa được các thông tin về thành phẩm | :333 |
| `KHO_ASSEMBLY_COMPONENT_ISSUED_NOT_ALLOWED` | Linh kiện <{0}> đã có phiếu xuất nên không được xóa hoặc đổi hàng của dòng này | :334 |
| `KHO_ASSEMBLY_COMPONENT_QUANTITY_NOT_ALLOWED` | Số lượng yêu cầu của linh kiện <{0}> không được thấp hơn số lượng đã xuất | :335 |
| `KHO_ASSEMBLY_DELETE_NOT_ALLOWED` | Lệnh lắp ráp đã phát sinh phiếu nhập <{0}>, phiếu xuất <{1}>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này. | :336 |
| `KHO_ASSEMBLY_CHANGED_NOT_ALLOWED` | Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại | :337 |
| `KHO_ASSEMBLY_BULK_INVALID` | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh lắp ráp) | :338 |
| `KHO_ASSEMBLY_NO_ISSUE_NOT_ALLOWED` | Bạn phải lập chứng từ phiếu xuất kho hàng hóa để lắp ráp trước. Xin vui lòng chọn lại. | :341 |
| `KHO_ASSEMBLY_NO_COMPONENT_NOT_ALLOWED` | Lệnh lắp ráp chưa có linh kiện nào để lập phiếu xuất kho | :342 |
| `KHO_ASSEMBLY_ISSUE_DONE_NOT_ALLOWED` | Các hàng hóa đã xuất đủ, không còn hàng cần lập phiếu xuất | :343 |
| `KHO_ASSEMBLY_RECEIPT_DONE_NOT_ALLOWED` | Các hàng hóa đã nhập đủ, không còn hàng cần lập phiếu nhập | :344 |
| `KHO_ISSUE_ASSEMBLY_REFERENCE_INVALID` | Tham chiếu lệnh lắp ráp không hợp lệ (chỉ phiếu Xuất khác được tham chiếu một lệnh lắp ráp đã có) | :345 |
| `KHO_RECEIPT_ASSEMBLY_REFERENCE_INVALID` | Tham chiếu lệnh lắp ráp không hợp lệ (chỉ phiếu Nhập khác được tham chiếu một lệnh lắp ráp đã có) | :346 |
| `KHO_ISSUE_ASSEMBLY_OVER_CONFIRM_REQUIRED` | Số lượng xuất vượt quá yêu cầu của lệnh lắp ráp | :347 |
| `KHO_RECEIPT_ASSEMBLY_OVER_CONFIRM_REQUIRED` | Số lượng nhập vượt quá yêu cầu của lệnh lắp ráp | :348 |

### B5. Lệnh tháo dỡ

| Mã lỗi | Thông báo nguyên văn | Nguồn |
|---|---|---|
| `KHO_DISASSEMBLY_OUTPUT_REQUIRED` | Hàng hóa <{0}> chưa có thành phẩm tháo dỡ. Vui lòng nhập. | :349 |
| `KHO_DISASSEMBLY_NOT_FOUND` | Không tìm thấy lệnh tháo dỡ | :350 |
| `KHO_DISASSEMBLY_CODE_REQUIRED` | Số lệnh tháo dỡ không được để trống | :351 |
| `KHO_DISASSEMBLY_CODE_DUPLICATED` | Số lệnh tháo dỡ đã tồn tại | :352 |
| `KHO_DISASSEMBLY_FIELD_INVALID` | Thông tin lệnh tháo dỡ không hợp lệ | :353 |
| `KHO_DISASSEMBLY_WAREHOUSE_INVALID` | Kho xuất hoặc kho nhập không hợp lệ (phải còn hoạt động) | :354 |
| `KHO_DISASSEMBLY_GOODS_REQUIRED` | Lệnh tháo dỡ phải có ít nhất một hàng hóa | :355 |
| `KHO_DISASSEMBLY_LINE_COUNT_INVALID` | Một lệnh tối đa 500 dòng hàng hóa, mỗi hàng hóa tối đa 500 dòng thành phẩm tháo dỡ | :356 |
| `KHO_DISASSEMBLY_GOODS_INVALID` | Hàng hóa không hợp lệ (phải là hàng đang sử dụng có tính chất Hàng hóa hoặc Thành phẩm) | :357 |
| `KHO_DISASSEMBLY_OUTPUT_INVALID` | Thành phẩm tháo dỡ không hợp lệ (phải là hàng hóa đang sử dụng, không phải Combo) | :358 |
| `KHO_DISASSEMBLY_UNIT_INVALID` | Đơn vị tính không hợp lệ (phải là đơn vị chính hoặc đơn vị chuyển đổi của hàng) | :359 |
| `KHO_DISASSEMBLY_QUANTITY_INVALID` | Số lượng yêu cầu phải lớn hơn 0 và tối đa 4 chữ số lẻ | :360 |
| `KHO_DISASSEMBLY_GOODS_LOCKED_NOT_ALLOWED` | Lệnh tháo dỡ đã phát sinh phiếu nhập hoặc phiếu xuất nên không sửa được các thông tin về hàng hóa | :361 |
| `KHO_DISASSEMBLY_OUTPUT_RECEIVED_NOT_ALLOWED` | Thành phẩm tháo dỡ <{0}> đã có phiếu nhập nên không được xóa hoặc đổi hàng của dòng này | :362 |
| `KHO_DISASSEMBLY_OUTPUT_QUANTITY_NOT_ALLOWED` | Số lượng yêu cầu của thành phẩm tháo dỡ <{0}> không được thấp hơn số lượng đã nhập | :363 |
| `KHO_DISASSEMBLY_DELETE_NOT_ALLOWED` | Lệnh tháo dỡ đã phát sinh phiếu nhập <{0}>, phiếu xuất <{1}>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này. | :364 |
| `KHO_DISASSEMBLY_CHANGED_NOT_ALLOWED` | Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại | :365 |
| `KHO_DISASSEMBLY_BULK_INVALID` | Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh tháo dỡ) | :366 |
| `KHO_DISASSEMBLY_NO_ISSUE_NOT_ALLOWED` | Bạn phải lập chứng từ phiếu xuất kho hàng hóa để tháo dỡ trước. Xin vui lòng chọn lại. | :369 |
| `KHO_DISASSEMBLY_ISSUE_DONE_NOT_ALLOWED` | Các hàng hóa đã xuất đủ, không còn hàng cần lập phiếu xuất | :370 |
| `KHO_DISASSEMBLY_RECEIPT_DONE_NOT_ALLOWED` | Các thành phẩm tháo dỡ đã nhập đủ, không còn hàng cần lập phiếu nhập | :371 |
| `KHO_ISSUE_DISASSEMBLY_REFERENCE_INVALID` | Tham chiếu lệnh tháo dỡ không hợp lệ (chỉ phiếu Xuất khác được tham chiếu một lệnh tháo dỡ đã có) | :372 |
| `KHO_RECEIPT_DISASSEMBLY_REFERENCE_INVALID` | Tham chiếu lệnh tháo dỡ không hợp lệ (chỉ phiếu Nhập khác được tham chiếu một lệnh tháo dỡ đã có) | :373 |
| `KHO_ISSUE_DISASSEMBLY_OVER_CONFIRM_REQUIRED` | Số lượng xuất vượt quá yêu cầu của lệnh tháo dỡ | :374 |
| `KHO_RECEIPT_DISASSEMBLY_OVER_CONFIRM_REQUIRED` | Số lượng nhập vượt quá yêu cầu của lệnh tháo dỡ | :375 |

Ghi chú về `OVER_CONFIRM_REQUIRED`: đây không phải lỗi dừng hẳn mà là "hỏi xác nhận". Giao diện hiện hộp (liệt kê mã hàng, số dòng, SL yêu cầu, tổng, thừa bao nhiêu) với nút Hủy/Tiếp tục; Tiếp tục thì gửi lại cùng nội dung kèm cờ `confirmAssemblyOver = true` (Docs `Lap-rap-thao-do.md` mục 11.5, 17.3).

### B6. Sổ tồn kho (dùng chung mọi chứng từ)

| Mã lỗi | Thông báo nguyên văn | Khi nào | Nguồn |
|---|---|---|---|
| `KHO_STOCK_NEGATIVE_NOT_ALLOWED` | Không thể thực hiện vì làm tồn kho của hàng hóa {0} tại kho {1} bị âm | Một dòng xuất mới làm số dư âm tại một ngày nào đó (chi tiết `errorDetails`: `itemId`, `warehouseId`, `date` của vị trí âm đầu tiên, `blockedBy`) | :171 |
| `KHO_STOCK_REVERSE_NOT_ALLOWED` | Không thể hoàn tác vì hàng hóa {0} tại kho {1} của chứng từ này đã được chứng từ {2} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước | Xóa/giảm/dời ngày dòng nhập mà chứng từ sau đã dùng; {2} là số chứng từ xuất đầu tiên làm âm, hoặc chữ "khác" nếu không xác định | :172 |
| `KHO_STOCK_FROZEN_NOT_ALLOWED` | Vật tư hàng hóa {0} tại kho {1} đang bị đóng băng do phiếu kiểm kê {2}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng. | Cặp hàng-kho nằm trong phiếu kiểm kê đang đóng băng (`errorDetails`: `itemId`, `warehouseId`, `stocktakeCodes`) | :471 |

`[ĐÃ XÁC MINH]` tham số của hai lỗi đầu: `KhoApi/Services/Stock/StockLedger.cs:116-130`; của lỗi đóng băng: `KhoApi/Services/Stocktakes/StocktakeIntegration.cs:119-121`.

---

## C. Những điều dễ hiểu nhầm

1. **Hoàn thành kiểm kê không làm tồn kho thay đổi.** Chỉ khi lập và **lưu** phiếu Nhập khác/Xuất khác thì tồn mới đổi.
2. **Lệnh lắp ráp/tháo dỡ cũng không làm tồn thay đổi**; chỉ các phiếu sinh từ lệnh mới đổi tồn.
3. **Tình trạng "Đã nhập đủ" của điều chuyển** tính trên tổng; xử lý chênh lệch không đổi tình trạng.
4. **Xóa phiếu không xóa lịch sử**: dòng sổ chuyển sang "Đã hoàn tác".
5. **Thông báo "đã được chứng từ {số} sử dụng"** chỉ là chứng từ đầu tiên làm âm; có thể còn các chứng từ khác sau nó phải xử lý.
6. **Đóng băng không chặn Giao hàng** và không chặn Tồn đầu kỳ (Tồn đầu kỳ được miễn trong code).

*Chưa kiểm render Mermaid: file này không chứa sơ đồ.*


---

<!-- Nhóm: Báo cáo, Tổng quan, Bàn làm việc -->
# Trường hợp đặc biệt và thông báo lỗi: Báo cáo, Tổng quan, Bàn làm việc

File này trả lời các câu hỏi: khi xem báo cáo hoặc Tổng quan, những tình huống nào hay gặp ngoài đường bình thường (làm một phần, bị chặn, chứng từ nguồn bị hủy, dữ liệu cũ, hai người cùng làm, phân quyền) và phần mềm báo gì nguyên văn.
Nhóm này chỉ **đọc** dữ liệu (trừ yêu thích và tham số đã chọn), nên không có "hủy/xóa/hoàn tác" của riêng báo cáo; mục đó mô tả chuyện gì xảy ra với báo cáo khi chứng từ nguồn bị xóa hoặc hoàn tác.
Nguồn: code BE `kho-backend/KhoApi`, FE `kho-portal/features`; tài liệu `Docs/Bao-cao/*`, `Tong-quan.md`. Nhãn `[ĐÃ XÁC MINH]`, `[THEO TÀI LIỆU]`, `[SUY RA]`, `[CHƯA XÁC MINH]`.

---

## 1. Bảng thông báo nguyên văn

### 1.1 Do máy chủ (BE) trả về

| Mã lỗi | Mã HTTP | Thông báo tiếng Việt nguyên văn | Khi nào | Nguồn |
|---|---|---|---|---|
| `KHO_DASHBOARD_DAYS_INVALID` | 400 | "Số ngày trước hạn không hợp lệ (chỉ nhận 5, 10, 15, 20, 25, 30)" | Gọi thẻ "sắp hết hạn" với số ngày khác 5, 10, 15, 20, 25, 30 | `Share/Resources/MessageResources/MessageResources.Kho.cs:409`; kiểm ở `Services/Dashboard/DashboardService.cs:74` [ĐÃ XÁC MINH] |
| `KHO_REPORT_CODE_INVALID` | 400 | "Mã báo cáo không hợp lệ" | Mã báo cáo không có trong danh mục 26 mẫu, hoặc người dùng không có quyền xem báo cáo đó (yêu thích, tham số đã chọn) | `MessageResources.Kho.cs:410` [ĐÃ XÁC MINH] |
| `KHO_REPORT_PARAM_INVALID` | 400 | "Tham số báo cáo không hợp lệ (kiểm tra kỳ báo cáo và các lựa chọn)" | Mọi lỗi tham số khi chạy báo cáo: thiếu hoặc sai kỳ, kỳ đảo ngược hoặc dài hơn 3660 ngày (10 năm), chưa chọn kho, quá 500 kho hoặc 500 nhóm, đơn vị tính khác "chính", số dòng/trang không thuộc 10/20/30/50/100, chưa chọn hàng/lệnh, chưa tích tiêu chí. Cũng dùng khi lưu tham số: nội dung trống, không đọc được, không phải đối tượng JSON, quá 8 KB (UTF-8) hoặc phiên bản ngoài 1 đến 1000 | `MessageResources.Kho.cs:411`; `Services/Reports/InventoryFlowRules.cs:85-110`; `InventorySummaryByCriteriaRules.cs:34`; `SavedReportParamsService.cs:17-30` [ĐÃ XÁC MINH] |
| `KHO_REPORT_USER_REQUIRED` | 400 | "Không xác định được người dùng" | Phiên đăng nhập thiếu mã người dùng khi thích/bỏ thích báo cáo | `MessageResources.Kho.cs:412` [ĐÃ XÁC MINH] |
| (không có mã riêng) | 403 | Không quyền xem báo cáo | Mô tả trong chú thích API: "không có quyền xem báo cáo trả 403". Hiện không xảy ra vì ai cũng được xem | `ReportsController.cs:74`; `ReportPermissionChecker.cs:17-18` [ĐÃ XÁC MINH chú thích; ĐƯỜNG 403 chưa chạy thử] |

Bản tiếng Anh của các mã trên có cùng ý (ví dụ DAYS: "Invalid number of days before expiry (only 5, 10, 15, 20, 25, 30 are accepted)": `MessageResources.Kho.cs:865`).

Lưu ý: BE dùng **một** mã `KHO_REPORT_PARAM_INVALID` cho mọi lỗi tham số; câu cụ thể ("Bạn phải chọn ít nhất một kho"...) do giao diện (FE) kiểm trước khi gửi. [ĐÃ XÁC MINH: ví dụ các `Validate` đều trả `MessageCodes.KhoReportParamInvalid`]

### 1.2 Do giao diện (FE) hiện

| Thông báo nguyên văn | Khi nào | Nguồn |
|---|---|---|
| "Bạn phải chọn ít nhất một kho" | Bấm Xem báo cáo khi chưa tích kho (Tổng hợp tồn kho, nhập xuất tồn, đối chiếu điều chuyển, tổng hợp lệnh giao hàng...) | `components/InventorySummaryParamDialog.tsx:161`; `DeliveryOrderSummaryParamDialog.tsx:122`; `TransferDiscrepancyParamDialog.tsx:143` |
| "Bạn phải chọn ít nhất một lệnh giao hàng" | Chi tiết lệnh giao hàng: không tích lệnh nào | `DeliveryOrderDetailParamDialog.tsx:156` |
| "Bạn chưa chọn vật tư, hàng hóa. Xin vui lòng chọn lại" | Báo cáo cần chọn hàng (Thẻ kho, Chi tiết tồn kho...) mà chưa tích hàng | `constants/stockCard.constants.tsx:24` |
| "Bạn chưa chọn tiêu chí. Xin vui lòng chọn lại!" | Báo cáo nhiều tiêu chí: không tích "Mã quy cách" lẫn "Số lô, hạn sử dụng" | `constants/stockCard.constants.tsx:23`; `inventorySummaryByCriteria.constants.tsx:16` |
| "Bạn chưa chọn kho. Xin vui lòng chọn lại!" | Bảng chéo: chưa chọn kho | `constants/inventoryMatrix.constants.tsx:16` |
| "Phải chọn ít nhất một hàng" | Phân loại tồn theo tần suất bán ra: chưa chọn hàng | `constants/inventoryFrequency.constants.tsx:15` |
| "Vui lòng chọn "Đến ngày"" | Phân loại tồn, Tổng hợp tồn theo thời gian: bỏ trống Đến ngày | `InventoryFrequencyParamDialog.tsx:182`; `TimeBasedInventoryParamDialog.tsx:89` |
| "Vui lòng nhập "Đến" của dòng trên trước khi thêm dòng" | Hộp khoảng thời gian lưu kho: thêm dòng khi dòng trên chưa có "Đến" | `components/TimeBasedRangesDialog.tsx:62` |
| "Phải có ít nhất một khoảng thời gian" | Xóa hết dòng rồi bấm Lưu | `TimeBasedRangesDialog.tsx:74` |
| "Vui lòng chọn tham số trước khi xem báo cáo" | Bấm "Làm mới" khi chưa có tham số | `pages/TongHopTonKhoPage.tsx:159` (và các trang khác) |
| "Các kho đã chọn trước đó không còn. Vui lòng chọn lại tham số" | Mở lại báo cáo mà mọi kho đã lưu đã bị xóa; không tự chạy | `pages/TongHopTonKhoPage.tsx:103` |
| "Các hàng hóa đã chọn trước đó không còn. Vui lòng chọn lại tham số" | Tương tự với hàng | `constants/stockCard.constants.tsx:26` |
| "Các lệnh đã chọn trước đó không còn trong kỳ. Vui lòng chọn lại tham số" | Chi tiết lệnh giao hàng: các lệnh đã lưu không còn trong kỳ | `pages/ChiTietLenhGiaoHangPage.tsx:102` |
| "Báo cáo này đang được phát triển" | Bấm mẫu báo cáo chưa làm (6 mẫu) | `constants/report.constants.ts:21` |
| "Chức năng thêm mẫu mới đang được phát triển" (tương tự "quản lý mẫu") | Bấm "Thêm mẫu mới" / "Quản lý mẫu" ở bánh răng | `pages/TongHopTonKhoPage.tsx:160, 193` |
| "Không tải được báo cáo", "Không tải được danh sách hàng hóa", "Không tải được danh sách phiếu xuất kho", "Không kết nối được máy chủ" | Lỗi tải/mạng | `components/*.tsx`, `pages/*.tsx` (nhiều chỗ) |
| "Không cập nhật được báo cáo yêu thích" | Lỗi khi bấm sao (sao trả về như cũ) | `hooks/useReportCatalog.ts:58` |
| "Không có dữ liệu" + "Vui lòng kiểm tra lại điều kiện lọc hoặc thử với tiêu chí khác để tìm dữ liệu phù hợp." | Kết quả 0 dòng hoặc chưa chọn tham số | `components/ReportTable.tsx:327-328`; thẻ Tổng quan `DashboardCard.tsx:61` |

---

## 2. Nghiệp vụ A: Xem một báo cáo kho (chung)

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Chọn tham số, bấm "Xem báo cáo", bảng hiện, hàng Tổng cộng trên toàn kết quả. |
| **Làm một phần** | Chọn một số kho thì dòng nghiêng ghi "Kho: A; B, Kỳ..."; chọn hết kho thì chỉ ghi kỳ. Hàng không phát sinh và tồn 0 thì không có dòng (trừ vài báo cáo cố ý hiện dòng toàn "-": theo mã quy cách; chế độ gộp kho của Theo dõi xuất kho; bảng chéo). |
| **Bị chặn** | Xem mục 1.2: chưa chọn kho/hàng/tiêu chí/Đến ngày. BE: 400 `KHO_REPORT_PARAM_INVALID` nếu bỏ qua kiểm tra FE. |
| **Chứng từ nguồn bị xóa/hoàn tác** | Báo cáo chỉ cộng dòng sổ **còn hiệu lực**. Xóa một phiếu nhập/xuất thì tồn được trả lại theo quy tắc hoàn tác của phần Kho, báo cáo lần chạy sau phản ánh số mới; báo cáo đã mở trên màn không tự đổi cho đến khi "Làm mới". [SUY RA từ `Docs/So-tac-dong-ton-kho.md` và việc báo cáo đọc sổ còn hiệu lực] |
| **Dữ liệu cũ** | Tham số đã lưu ở phiên bản định dạng cũ hoặc JSON hỏng thì coi như chưa lưu (không báo lỗi). Kho/hàng đã xóa bị bỏ khỏi tham số. Số liệu MISA cũ có thể có phiếu không có trong DB: số dòng và tổng có thể chênh. |
| **Hai người cùng thao tác** | Mỗi người có tham số, yêu thích, thiết lập cột riêng. Cùng người mở hai tab: lần lưu sau ghi đè. Báo cáo không khóa dữ liệu; hai người chạy ngay lúc có phiếu mới thì số hai người khác nhau. |
| **Phân quyền** | Hiện mọi người xem mọi báo cáo (`ReportPermissionChecker.cs:17-18`). Thiết kế: quyền theo từng báo cáo, báo cáo không có quyền bị ẩn khỏi danh sách và API trả 403. Chưa chạy thật. |
| **Kỳ rất lớn / chậm** | Kỳ tối đa 10 năm. Chi tiết lệnh giao hàng phân trang trong bộ nhớ, kỳ rất lớn có thể chậm (`Tong-ket-bao-cao.md` mục 6). |

---

## 3. Nghiệp vụ B: Trang Tổng quan

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | 4 thẻ tải song song, mỗi thẻ có "Số liệu tính đến" riêng. |
| **Một phần** | Một thẻ lỗi: thông báo ngắn trong thẻ + "Tải lại"; thẻ khác bình thường. Thẻ trống: "Không có dữ liệu". |
| **Bị chặn** | Chỉ khi gọi API với số ngày ngoài {5,10,15,20,25,30}: 400 "Số ngày trước hạn không hợp lệ (chỉ nhận 5, 10, 15, 20, 25, 30)". Giao diện không cho chọn số khác. |
| **Hủy/xóa/hoàn tác** | Hoàn tác phiếu nhập làm tồn giảm → hàng có thể xuất hiện ở thẻ 1; xóa phiếu nhập hàng có hạn → dòng hạn biến mất khỏi thẻ 3, 4 khi tải lại. |
| **Dữ liệu cũ** | Hạn dùng thiếu → dòng không vào thẻ 3, 4. Hàng/kho xóa mềm → hàng bỏ dòng; kho để trống tên (`DashboardRules.cs:28-29`; `DashboardService.cs` đoạn tra cứu). Lô số lượng âm làm giảm tổng tồn ở thẻ 1, 2. |
| **Hai người cùng thao tác** | Số ngày của thẻ 3 lưu theo từng người ở trình duyệt, không ảnh hưởng người khác. Số liệu tính trực tiếp, không cache. |
| **Phân quyền** | `KhoPermission("tong-quan")` có gắn nhưng chưa kiểm tra (TODO ở `Middlewares/KhoPermissionAttribute.cs:25`). |
| **Biên** | Tồn = Tối thiểu: không hiện. Tồn = Tối đa: không hiện. Hạn = hôm nay: thẻ 3 (không phải thẻ 4). Hạn = hôm nay + N: thẻ 3. Số lượng = 0: bỏ khỏi thẻ 3, 4. >100 dòng: cắt, `total` ghi số thực nhưng giao diện chưa hiển thị. |

---

## 4. Nghiệp vụ C: Danh sách báo cáo, Yêu thích, Tìm kiếm

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Bấm sao thích/bỏ thích; bấm dòng mở báo cáo; tìm theo tên chờ 1 giây. |
| **Một phần** | Chưa thích gì: thẻ Yêu thích trống chỉ có tiêu đề, không hình, không dòng gợi ý. |
| **Bị chặn** | Bấm 1 trong 6 mẫu chưa làm: toast "Báo cáo này đang được phát triển". Mã sai: 400 "Mã báo cáo không hợp lệ". |
| **Hủy/xóa** | Bỏ thích = xóa hẳn dòng yêu thích; thích lại thì thời điểm thích tính lại. Mẫu bị gỡ khỏi danh mục: yêu thích tương ứng bị bỏ qua, không báo lỗi. |
| **Dữ liệu cũ** | Menu đã nhớ không còn tồn tại: dùng Báo cáo quản trị. Trạng thái đóng/mở thẻ không nhớ. |
| **Hai người cùng thao tác** | Sao riêng từng người. Thích hai lần song song: chỉ mục duy nhất `ux_domain_user_report`, coi như đã thích (`Trang-bao-cao.md` mục 7.1). |
| **Phân quyền** | Báo cáo không có quyền: ẩn khỏi menu, Yêu thích, tìm kiếm; dữ liệu yêu thích giữ nguyên, có quyền lại thì hiện lại. Hiện chưa có quy tắc. |

---

## 5. Nghiệp vụ D: Tổng hợp nhập xuất tồn nhiều kho và Tổng hợp tồn kho (đối chiếu)

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Cuối kỳ = Đầu + Nhập - Xuất, Cuối kỳ tháng trước = Đầu kỳ tháng sau. |
| **Làm một phần** | Chỉ chọn 1 kho: điều chuyển đều tính. Chọn 2 kho trở lên: điều chuyển giữa các kho đã chọn bị bỏ (nội bộ). "Phát sinh nhập xuất" bỏ hàng chỉ có tồn. |
| **Điều chuyển nhận thiếu** | Cuối kỳ nhập xuất tồn cao hơn Tổng hợp tồn kho đúng bằng phần xử lý bổ sung (ví dụ +1,00 trong số của tài liệu). Cột "Điều chuyển chưa nhập kho" cho thấy phần đang trên đường; chỉ tính phiếu có Ngày điều chuyển trong kỳ. |
| **Phiếu Tồn đầu kỳ ghi sau** | Tổng hợp tồn kho dùng số dư thật; Theo dõi tình hình xuất kho dùng cách "đặt lại" của MISA nên Đầu kỳ có thể khác. |
| **Lỗi biên của MISA** | Phiếu Tồn đầu kỳ ngày 01/11 MISA tính cả vào tháng 10; ta không bắt chước. |
| **Hủy/hoàn tác** | Hủy phiếu nhập xử lý chênh lệch thì dòng điều chuyển quay về trạng thái chưa xử lý (cột "Điều chuyển chưa nhập kho" lại hiện số thiếu). [SUY RA từ điều kiện `DiscrepancyReceiptId` trống ở `InventorySummaryRules.cs:186`] |
| **Bị chặn** | "Bạn phải chọn ít nhất một kho"; kỳ vượt 10 năm hoặc đảo ngược: 400 tham số. |
| **Phân quyền** | Như mục 2. |

---

## 6. Nghiệp vụ E: Thẻ kho và Chi tiết tồn kho

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Mỗi phiếu một dòng, tồn chạy cộng dồn, dòng "Cộng cuối kỳ". |
| **Một phần** | Hàng có tồn đầu nhưng không phát sinh: nhóm chỉ có "Số tồn đầu kỳ" và "Cộng cuối kỳ". Hàng tồn đầu 0 và không phát sinh: không hiện (Thẻ kho). Chi tiết tồn kho có thêm dòng "Số dư đầu kỳ" cả khi tồn đầu = 0 nếu từng có sổ. |
| **Bị chặn** | Chưa chọn hàng: "Bạn chưa chọn vật tư, hàng hóa. Xin vui lòng chọn lại". |
| **Điều chuyển** | Thẻ kho: một dòng cả hai bên. Chi tiết tồn kho: mỗi kho một phía. Phiếu nhận 0 (chờ nhập): hiện dòng ở kho nhận với Nhập "-" và cột chưa nhập = số còn thiếu. |
| **Phiếu Tồn đầu kỳ** | Chữ đen, không bấm được (các phiếu khác là liên kết mở tab mới). |
| **Thứ tự cùng ngày** | Theo thứ tự ghi sổ, không theo số phiếu. Số phiếu MISA (PNK-00001) khác mã DB (PNK00001); số lượng và ngày khớp, mã không khớp. |
| **Dữ liệu cũ** | Lô tồn đầu 0 và không phát sinh: không hiện (Thẻ kho số lô). |
| **Hai người / phân quyền** | Như mục 2. |

---

## 7. Nghiệp vụ F: Phân loại tồn theo tần suất bán ra, Theo dõi tình hình xuất kho

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Số bán 2,8 → E; số bán 6 → C. |
| **Biên** | Bán đúng 3 → D; đúng 5 → C; đúng 11 → B; đúng 20 → A (Từ <= x < Đến). Bán âm (trả nhiều hơn bán) → Phân loại "-", số hiện đỏ trong ngoặc. Bảng quy tắc có khe → "-". |
| **Bị chặn** | "Phải chọn ít nhất một hàng"; "Vui lòng chọn "Đến ngày""; N tháng ngoài 1..120 → 400 tham số. |
| **Tồn có thể âm** | "Số lượng tồn cuối kỳ" của Phân loại bỏ Tồn đầu kỳ và xuất sản xuất → tồn thấp hơn thật, có thể âm (HH00033 đến 04/11: -8 so với 387 thật). Đây là cách MISA, đổi bằng một hằng. |
| **Dữ liệu cũ** | Khoảng 13 tháng chưa kiểm chứng với dữ liệu trước 10/2026. |
| **Theo dõi xuất kho** | Chế độ gộp kho hiện mọi hàng đã chọn kể cả dòng toàn 0; chế độ theo kho chỉ hiện (kho, hàng) có tồn đầu hoặc phát sinh. Lọc loại chứng từ chỉ ảnh hưởng (5)-(13). MISA có dòng trống CS-TX · HH00040 tháng 10-11 mà ta không hiện. |
| **Hai người / phân quyền** | Như mục 2. |

---

## 8. Nghiệp vụ G: Báo cáo lệnh giao hàng

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Tổng hợp: mỗi lệnh một dòng. Chi tiết: mỗi đơn một dòng, lệnh mới nhất lên đầu. |
| **Làm một phần** | Lệnh 4 đơn, 3 thành công: Chưa giao 1, Tỷ lệ 75,00. Lệnh không có đơn: Chi tiết không có dòng; Tổng hợp tỷ lệ "-". |
| **Bị chặn** | "Bạn phải chọn ít nhất một kho" (Tổng hợp); "Bạn phải chọn ít nhất một lệnh giao hàng" (Chi tiết). |
| **Hủy** | Đơn "Đã hủy" vẫn nằm trong "Tổng số đơn" và "Chưa giao"; còn thiếu = toàn bộ COD (ví dụ 100.000). Lệnh "Đã hủy": hiện lý do hủy ở Tổng hợp. |
| **Dữ liệu cũ** | Lệnh đã lưu trong tham số nhưng nay ngoài kỳ: cảnh báo "Các lệnh đã chọn trước đó không còn trong kỳ. Vui lòng chọn lại tham số". |
| **Cột chưa có nguồn** | "Số lệnh xuất kho", "Tổng quãng đường", "Ngày đặt hàng", "Tổng tiền đơn hàng" luôn trống hoặc "-". |
| **Hai người / phân quyền** | Báo cáo toàn miền, chưa lọc theo người (tài khoản chưa liên kết nhân viên). |

---

## 9. Nghiệp vụ H: Đối chiếu chênh lệch điều chuyển nội bộ

| Tình huống | Điều gì xảy ra |
|---|---|
| **Bình thường** | Mọi dòng hàng của mọi phiếu điều chuyển trong kỳ, kể cả dòng không chênh lệch (Chênh lệch "-"). |
| **Làm một phần** | Chuyển 3, nhận 2, chưa xử lý: Chênh 1, "Chưa xử lý". Đã xử lý: "Đã xử lý" + Tham chiếu là phiếu nhập. |
| **Chờ nhập** | Nhận 0: Chênh bằng cả số chuyển, tình trạng "-" (`TransferDiscrepancyRules.cs:68-72`). |
| **Bị chặn** | "Bạn phải chọn ít nhất một kho". |
| **Lọc kho** | Chọn Cầu Giấy ra mọi dòng mà kho xuất hoặc kho nhập là Cầu Giấy. |
| **Hủy** | Xóa phiếu nhập xử lý thì dòng quay về "Chưa xử lý". [SUY RA] |
| **Dữ liệu cũ** | Chi nhánh xuất/nhận của phiếu nhiều kho có thể trống (DB để null) hiện "-". Vị trí đi/đến luôn "-". |

---

## 10. Nghiệp vụ I: Bàn làm việc

Chưa có nghiệp vụ chạy. Trang chỉ hiện khung 9 thẻ số 0. Bấm "Cần thực hiện" không làm gì. Không có thông báo lỗi. Chưa phân quyền, chưa tính số. Tài liệu `Ban-lam-viec.md` ghi rõ "TẠM HOÃN" (30/10/2026).

