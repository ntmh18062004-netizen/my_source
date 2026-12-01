# Công thức và quy tắc tính

File này trả lời: con số nào được tính ra, theo công thức nào, ví dụ tính tay, nằm ở đâu trong code.


---

<!-- Nhóm: Danh mục -->
# Danh mục và dữ liệu gốc: công thức và quy tắc tính

**File này trả lời câu hỏi:** những con số, mã và so sánh nào trong nhóm Danh mục do phần mềm tự tính, tính bằng cách nào, làm tròn ra sao, khi nào bị loại trừ, và người dùng nhập tay chỗ nào.
Mỗi mục có: nơi hiển thị, công thức bằng lời và ký hiệu, đơn vị, làm tròn, điều kiện loại trừ, ví dụ tính tay từng bước, ít nhất một trường hợp biên, nguồn `file:dòng`.
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Đường dẫn tính từ `kho-backend/` hoặc `kho-portal/`. Phiên bản: BE `7415193`, FE `869846a`, 09/11/2026.

Mục lục: C1 Mã hàng tự sinh · C2 Mã nhà cung cấp/khách hàng tự sinh · C3 Quy đổi đơn vị tính · C4 Số lượng tồn · C5 Hết hàng và Sắp hết hàng (cùng số đếm) · C6 Định mức tồn kho tối thiểu/tối đa · C7 Công thức tính số lượng (kiểm tra) · C8 Khóa so trùng (mã, tên, biển số) · C9 Ghép địa chỉ · C10 Độ sâu cây nhóm · C11 Trọng tải ra kg · C12 Mã số thuế · C13 Kết quả đồng bộ · C14 Đồng bộ nhân viên (đối chiếu tổng) · C15 Phân trang cây nhóm · C16 Số lượng dòng định mức, combo.

---

## C1. Mã hàng tự sinh (Vật tư hàng hóa)
- **Hiển thị ở:** ô **Mã hàng** khi bấm **Thêm** (điền sẵn); sửa tay được.
- **Công thức:** mã kế tiếp = `HH` + (số lớn nhất trong các mã đang có có dạng `HH` + số, cộng 1), đệm số 0 bên trái cho đủ **5 chữ số**. Mã không theo dạng `HH<số>` bị **bỏ qua** (không làm lệch số). Dạng so khớp không phân biệt hoa thường (`hh12` vẫn tính là 12). Một kiểu mã chung cho **cả 5 tính chất**.
- **Đơn vị / làm tròn:** số nguyên; vượt 5 chữ số thì dài ra (`HH100000`).
- **Loại trừ:** mã nhập tay kiểu khác (ví dụ `NVL-001`) không ảnh hưởng. Hàng đã xóa mềm: `[SUY RA]` không tính (mã lấy qua `_repository.GetAllAsync`), đúng với seed ghi "các mã cũ cùng số đã xóa mềm nên không trùng".
- **Ví dụ:** kho có `HH00001`, `HH00007`, `NVL-001`, `hh12` → số lớn nhất = 12 → mã mới **HH00013**.
- **Biên:** kho chưa có hàng nào → **HH00001**. Kho chỉ có mã `ABC` → vẫn **HH00001**. Người dùng sửa tay ô mã thành `HH00500` rồi lưu → lần Thêm sau cho `HH00501`.
- **Nguồn:** `Services/Items/ItemCodeGenerator.cs:14-29` (`Prefix`, `Digits`, mẫu `^HH(\d{1,15})$`, `Next`); gọi ở `Services/Items/ItemService.cs:161,187`. [ĐÃ XÁC MINH]
- **Do ai nhập:** mã tự điền, người dùng có thể ghi đè (bắt buộc, tối đa 50, không trùng).
- **Lệch tài liệu:** Docs mục 6 quyết định 1 của Vat-tu-hang-hoa.md ban đầu ghi tiền tố theo tính chất; đã **thay** bằng một kiểu `HH`+5 số (cùng file, mục "Quyết định cho Nguyên vật liệu"). Code theo kiểu mới.

## C2. Mã nhà cung cấp / khách hàng tự sinh
- **Hiển thị ở:** ô **Mã nhà cung cấp** (`NCC`) hoặc **Mã khách hàng** (`KH`) khi Thêm.
- **Công thức:** `tiền tố` + (số lớn nhất trong các mã dạng `tiền tố<số>` + 1) định dạng `D5` (tối thiểu 5 chữ số). Mã đã xóa không tính; mã không theo dạng bị bỏ qua; so khớp không phân biệt hoa thường.
- **Ví dụ:** NCC hiện có `NCC00001`, `NCC00003`, `NCC000005`, `ABC` → số lớn nhất = 5 → mã mới `NCC00006` (không phải `NCC000006`, vì chỉ đệm đến 5 chữ số).
- **Biên:** chưa có NCC → `NCC00001`. Mã đồng bộ giữ **nguyên như BaseIndex** (không chuẩn hóa) nên có thể có độ dài khác `D5`.
- **Nguồn:** `Services/Parties/PartyRules.cs:168-182`; tiền tố `Services/Parties/PartyKind.cs:77,89`; nguồn danh sách mã chưa xóa `Infrastructure/MongoDb/Repositories/PartyRepository.cs:49-53`. [ĐÃ XÁC MINH]

## C3. Quy đổi đơn vị tính về đơn vị tính chính
- **Hiển thị ở:** mục **Đơn vị chuyển đổi** (cột Mô tả tự sinh) của form hàng hóa; số lượng "theo đơn vị tính chính" trên phiếu tồn đầu kỳ và các chứng từ.
- **Công thức bằng lời:** số lượng theo đơn vị chính = số lượng nhập **nhân** với tỷ lệ (nếu **Phép nhân**) hoặc **chia** cho tỷ lệ (nếu **Phép chia**).
- **Ký hiệu:** `SL_chính = SL × T` (nhân) hoặc `SL_chính = SL ÷ T` (chia); `T` là **Tỷ lệ chuyển đổi** > 0, tối đa 4 chữ số lẻ.
- **Đơn vị:** đơn vị tính chính của hàng. **Làm tròn:** 4 chữ số lẻ, làm tròn ra xa số 0 khi đúng một nửa (`MidpointRounding.AwayFromZero`).
- **Loại trừ:** đơn vị chính luôn có tỷ lệ 1 và Phép nhân. Đơn vị chuyển đổi không được trùng đơn vị chính hay trùng nhau; chỉ khai báo được khi hàng **đã có đơn vị chính**. Combo không có đơn vị chuyển đổi.
- **Mô tả tự sinh (không lưu):** nhân → `1 <ĐV chuyển đổi> = <T> <ĐV chính>` (ví dụ "1 Thùng = 24,00 Gói"); chia → `1 <ĐV chuyển đổi> = 1/<T> <ĐV chính>` (ví dụ "1 Bát = 1/1,00 Gói"). [THEO TÀI LIỆU] (Vat-tu-hang-hoa.md mục 6 câu 9).
- **Ví dụ 1 (nhân)** hàng HH00002 *Máy in Canon*: chính = Chiếc, chuyển đổi Thùng, T = 4, Phép nhân. Nhập tồn đầu kỳ 5 Thùng → 5 × 4 = **20 Chiếc**.
- **Ví dụ 2 (chia)** hàng HH00001 *Mì tôm*: chính = Thùng, chuyển đổi Gói, T = 30, Phép chia ("1 Gói = 1/30 Thùng"). Nhập 90 Gói → 90 ÷ 30 = **3 Thùng**.
- **Biên (làm tròn):** nhập 10 Gói → 10 ÷ 30 = 0,33333… → **0,3333 Thùng**; nhập 20 Gói → 0,66666… → **0,6667 Thùng**. Nhập lẻ từng Gói: 1 ÷ 30 = 0,03333… → **0,0333 Thùng**; nếu nhập 30 phiếu, mỗi phiếu 1 Gói, tổng = 30 × 0,0333 = **0,9990 Thùng**, không phải đúng 1 Thùng (sai số do làm tròn từng dòng). Nên nhập một lần 30 Gói (= 1,0000 Thùng).
- **Điểm người dùng nhập tay:** trên phiếu tồn đầu kỳ, tỷ lệ có thể được gửi kèm (`requestedRate`); nếu để trống thì dùng tỷ lệ khai báo ở hàng. Phép tính (nhân/chia) luôn theo khai báo ở hàng.
- **Nguồn:** `Services/OpeningStocks/OpeningStockRules.cs:51` (`Decimals = 4`), `:63-65` (`ComputeMainQuantity`), `:116-122` (`ResolveConversion`); kiểm tỷ lệ `Services/Items/ItemRules.cs:158-160`; enum `Share/Enums/Kho/ItemEnums.cs:45-52`. [ĐÃ XÁC MINH]
- **FE/BE:** BE tính con số lưu; FE hiển thị mô tả tự sinh (`[THEO TÀI LIỆU]`, không đọc từng dòng).

## C4. Số lượng tồn (cột "Số lượng tồn" của bảng hàng hóa)
- **Công thức:** tồn của hàng = **tổng** số lượng theo đơn vị tính chính ở **mọi kho, mọi lô, mọi quy cách**, lấy từ bảng số dư.
- **Ký hiệu:** `Tồn(h) = Σ SL_chính(kho, lô, quy cách)` của hàng `h`.
- **Làm tròn:** theo số đã lưu (4 chữ số lẻ). Hiển thị theo kiểu Việt Nam ("1.862,00") `[THEO TÀI LIỆU]`.
- **Loại trừ:** hàng mới tạo chưa có chứng từ → tồn 0,00. Tồn của **Combo**: `[CHƯA XÁC MINH]` — Docs ghi "tạm 0, bàn khi làm phiếu"; code lấy tổng trong bảng số dư cho mọi hàng, chưa thấy logic riêng cho Combo.
- **Ví dụ:** hàng HH00001 có tồn đầu kỳ 3 Thùng ở Kho A, nhập thêm 2 Thùng ở Kho B → cột Số lượng tồn = 3 + 2 = **5,00**.
- **Biên:** hàng có phiếu bị **xóa** thì phần ghi sổ được hoàn tác nên tồn quay lại số trước đó (qua sổ tác động).
- **Nguồn:** `Services/Stock/StockLedger.cs:231-240` (`StockBalanceItemStockProvider` dùng `SumByItemAsync`); đăng ký `Extensions/ServiceRegistrationExtensions.cs:97`. [ĐÃ XÁC MINH]
- **Lệch tài liệu:** Vat-tu-hang-hoa.md mục 4 câu 4 và `ItemUsageGuard.cs` (chú thích) vẫn mô tả bản "luôn trả 0"; code thật đã nối tồn thật.

## C5. "Hết hàng" và "Sắp hết hàng" (ba nút Tất cả / Sắp hết hàng / Hết hàng và số đếm)
- **Hiển thị ở:** ba nút đầu trang Vật tư hàng hóa (huy hiệu xanh / cam / đỏ).
- **Công thức:**
  - **Hết hàng:** `Tồn ≤ 0` (tồn âm cũng tính).
  - **Sắp hết hàng:** `Tồn > 0` **và** `Tồn kho tối thiểu > 0` **và** `Tồn < Tồn kho tối thiểu`.
  - Hàng hết hàng **không** đồng thời tính là sắp hết hàng.
- **Số đếm:** đếm trên **toàn bộ hàng** của công ty, **không bị** ô tìm kiếm, nhóm, trạng thái, tab ảnh hưởng. (Tab được chọn thì bảng mới lọc.)
- **Ví dụ** (tối thiểu = 8): tồn 1 → **Sắp hết**; tồn 0 → **Hết**; tồn −2 → **Hết**; tồn 8 → **không** sắp hết (bằng, không nhỏ hơn); tồn 20 → bình thường.
- **Biên:** hàng có Tồn kho tối thiểu = 0 hoặc trống thì **không bao giờ** là "Sắp hết hàng", dù tồn 1. Combo không có tồn kho tối thiểu nên không bao giờ "Sắp hết".
- **Ví dụ số đếm** (bản Docs minh họa): 5 hàng, một hàng tồn 1 với tối thiểu 8, bốn hàng tồn 0 → Tất cả 5, Sắp hết 1, Hết 4.
- **Nguồn:** `Services/Items/ItemQueryEngine.cs:75` (`IsOutOfStock`), `:78` (`IsLowStock`), `:149-150` (đếm), `:217-218` (lọc tab). [ĐÃ XÁC MINH]

## C6. Định mức tồn kho tối thiểu / tối đa (tab "Định mức tồn kho")
- **Nhập tay:** hai ô số, cho để trống. **Quy tắc:** mỗi giá trị `≥ 0`, tối đa 4 chữ số lẻ, không quá 999.999.999.999; nếu **cả hai > 0** thì `Tối đa ≥ Tối thiểu`.
- **Ví dụ:** tối thiểu 10, tối đa 200 → hợp lệ. Tối thiểu 10, tối đa 5 → lỗi `Tồn kho tối đa phải lớn hơn hoặc bằng tồn kho tối thiểu (và các giá trị không âm, tối đa 4 chữ số lẻ)`.
- **Biên:** tối đa = 0 và tối thiểu = 10 → **hợp lệ** (0 được coi là chưa đặt tối đa). Tối thiểu = tối đa = 10 → hợp lệ.
- **Nguồn:** `Services/Items/ItemRules.cs:44,193-198`. [ĐÃ XÁC MINH]. Hệ thống **chỉ dùng** Tồn kho tối thiểu để tính "Sắp hết hàng"; Tồn kho tối đa chỉ lưu và hiện ở cột (và báo cáo tồn vượt `[CHƯA XÁC MINH]` ở nhóm báo cáo).

## C7. Công thức tính số lượng (mục "Công thức tính số lượng" của hàng)
- **Hiển thị ở:** mục thu/mở trong tab Thông tin chung; không có cột ngoài bảng.
- **Là gì:** người dùng chọn mẫu (hoặc Khác) và gõ biểu thức với các biến `[Chiều dài]`, `[Chiều rộng]`, `[Chiều cao]`, `[Bán kính]`, `[Lượng]`, toán tử `+ - * /`, ngoặc `( )`, số dùng **dấu chấm** (3.14).
- **Mẫu có sẵn** (`kho-portal/features/vat-tu-hang-hoa/constants/item.constants.ts:93-99`):

| Dựa trên cách tính | Công thức điền sẵn |
|---|---|
| Chu vi hình chữ nhật | `2*([Chiều dài]+[Chiều rộng])*[Lượng]` |
| Diện tích hình chữ nhật | `[Chiều dài]*[Chiều rộng]*[Lượng]` |
| Thể tích hình hộp chữ nhật | `[Chiều dài]*[Chiều rộng]*[Chiều cao]*[Lượng]` |
| Chu vi hình tròn | `2*3.14*[Bán kính]*[Lượng]` |
| Diện tích hình tròn | `3.14*[Bán kính]*[Bán kính]*[Lượng]` |
| Thể tích hình trụ | `3.14*[Bán kính]*[Bán kính]*[Chiều cao]*[Lượng]` |
| Khác | tự nhập |

- **Điều hệ thống THẬT SỰ làm:** chỉ **kiểm tra cú pháp** (nút **Kiểm tra công thức** và khi **Lưu**). Khi kiểm tra, mỗi biến được thay bằng số mẫu **2**; tối đa **500** ký tự; công thức trống = không dùng (hợp lệ).
- **Ví dụ tính tay** (minh họa ý nghĩa, không do phần mềm tính): Diện tích hình tròn, bán kính 2, lượng 1 → 3,14 × 2 × 2 × 1 = **12,56**. Kiểm tra thử với mẫu 2: 3.14×2×2×2 = 25,12 → "Công thức hợp lệ".
- **Biên 1:** `[Chiều dài]/([Chiều rộng]-2)` → thử với mẫu 2 cho 2/(2−2) = chia 0 → bị báo `Công thức chia cho 0` **dù về nghĩa là công thức đúng**. Phải đổi cách viết.
- **Biên 2:** viết `3,14` (dấu phẩy) → báo `Ký tự không hợp lệ: ","`; biến sai chính tả `[Bán kinh]` → `Biến không hợp lệ: [Bán kinh]`; thiếu ngoặc → `Thiếu dấu ngoặc đóng`.
- **Tự đổi "Dựa trên cách tính":** nếu người dùng sửa công thức khác mẫu thì ô tự chuyển thành **Khác** `[THEO TÀI LIỆU]`.
- **Nguồn:** `Services/Items/ItemFormula.cs:17,20,23-34,92-170`; gọi ở `Services/Items/ItemRules.cs:185-190` và `Services/Items/ItemService.cs:346`. [ĐÃ XÁC MINH]
- **Chưa dùng để tính:** tìm `.Formula`/`ItemFormula` trong toàn bộ `*.cs` chỉ thấy lưu (`ItemRepository.cs:62`), kiểm tra, trả về form; **không có chứng từ nào tính số lượng từ công thức**. [ĐÃ XÁC MINH bằng Grep]
- **FE/BE tính khác nhau?** Tên mẫu lệch nhỏ: FE ghi "Thể tích hình hộp chữ nhật", chú thích enum BE và Docs ghi "Thể tích hộp chữ nhật".

## C8. Khóa so trùng (mã, tên, biển số)
Mọi so trùng đều qua một "khóa chuẩn hóa". Loại bỏ dấu và hạ chữ thường **trừ** Đơn vị tính (giữ dấu).

| Đối tượng | Khóa chuẩn hóa | Ví dụ coi là **trùng** | Ví dụ **không** trùng | Nguồn |
|---|---|---|---|---|
| Mã hàng, mã nhóm, mã kho, mã NCC/KH, mã phương tiện | Cắt khoảng trắng đầu cuối, bỏ dấu (đ→d), hạ chữ thường | `HH00001` và `hh00001`; `Kho Đội Cấn` = `kho doi can` | `HH00001` và `HH00002` | `Share/Utilities/TextNormalizer.cs:9-22`; `Services/Vehicles/VehicleRules.cs:44` |
| Tên đơn vị tính | Cắt, gộp nhiều khoảng trắng thành một, hạ chữ thường, **giữ dấu** | `Kg` và `kg` | `Bó` và `Bộ` | `Services/Units/UnitRules.cs:25-26` |
| Biển kiểm soát | Như mã, rồi **bỏ khoảng trắng, `-`, `.`** | `29C2-12931` = `29c2 12931` = `29C2.129.31` | `29C2-12931` và `29C2-12932` | `Services/Vehicles/VehicleRules.cs:47-48` |
| Tên nhóm, tên kho | **Không kiểm trùng** (được trùng) | | | `ItemGroupRules.cs`, `WarehouseRules.cs` |
| Mã số thuế NCC/KH | **Không bắt duy nhất** | hai NCC cùng mã số thuế | | Nha-cung-cap.md mục 4.2 |

- **Biên:** tên hoặc mã của bản ghi **đã xóa** dùng lại được (chỉ mục duy nhất "từng phần" bỏ qua bản ghi đã xóa). `[THEO TÀI LIỆU]`.
- **Vì sao đơn vị tính giữ dấu:** "Bó" (bó rau) và "Bộ" (bộ dụng cụ) là hai đơn vị khác nhau. [ĐÃ XÁC MINH] chú thích `UnitRules.cs:21-24`.

## C9. Ghép địa chỉ (Khách hàng, Kho)
- **Hiển thị ở:** ô **Địa chỉ** nhiều dòng khi người dùng điền khối **Vị trí địa lý**.
- **Công thức:** `Địa chỉ = Số nhà, tên đường` + `, ` + `Xã/Phường` + `, ` + `Tỉnh/Thành phố`; ô nào trống thì **bỏ qua** (không để dấu phẩy thừa).
- **Ví dụ:** Số nhà "Số 2 đường 1", Xã "Phường Hà Đông", Tỉnh "Hà Nội" → **Số 2 đường 1, Phường Hà Đông, Hà Nội**. Chỉ điền Xã và Tỉnh → "Phường Hà Đông, Hà Nội".
- **Biên:** kho/khách hàng **đồng bộ** thì ô Địa chỉ là dữ liệu nguồn (chỉ đọc) nên **không tự ghép** để không ghi đè. Mở form Sửa không ghi đè địa chỉ đã có; chỉ khi đổi một trong ba ô thì ghép lại (kể cả đè lên bản sửa tay).
- **Nguồn:** `kho-portal/features/party/utils/partyForm.ts:84` (`[street, ward, province]` bỏ rỗng, nối ", "); `features/party/components/PartyFormDialog.tsx:104-109`. Kho dùng chính hàm này: `features/kho/utils/warehouseForm.ts:1,23`, `features/kho/components/WarehouseFormDialog.tsx:122` (kho đồng bộ thì không ghép). Chỉ giao diện ghép; máy chủ chỉ lưu chuỗi ≤ 500 ký tự (`WarehouseRules.cs:60`). [ĐÃ XÁC MINH]

## C10. Độ sâu cây nhóm và cây tổ chức
- **Quy tắc:** cây nhóm vật tư tối đa **10 cấp** (nhóm gốc là cấp 1). Gắn nhóm vào cha sao cho nhánh dài nhất sau gắn vượt 10 → từ chối `Cây nhóm vượt quá 10 cấp`. Không chọn chính nó hoặc con cháu làm cha (chống vòng lặp).
- **Ví dụ:** chuỗi A→B→C…→J (10 cấp). Thêm nhóm con vào J (cấp 11) → lỗi. Chuyển nhóm X (có 2 cấp con cháu, tức chiều cao 3) làm con của nhóm ở cấp 8 → X sẽ ở cấp 9, nhánh sâu nhất cấp 11 → lỗi.
- **Biên:** đúng cấp 10 → được.
- **Cây tổ chức:** độ sâu hiển thị **tự tính từ cấu trúc cây**, không dùng `level` của BaseIndex.
- **Nguồn:** `Services/ItemGroups/ItemGroupTree.cs:13` (`MaxDepth = 10`), `ItemGroupRules.cs:43-68`. [ĐÃ XÁC MINH]

## C11. Trọng tải phương tiện quy ra kg (hạn mức chở)
- **Hiển thị ở:** cột **Trọng tải** (kèm ĐVT, "20,00 tấn"); và làm **hạn mức chở** khi lập lệnh giao hàng (nhóm Giao hàng).
- **Công thức:** `kg = Trọng tải × 1000` nếu ĐVT là **Tấn**; `kg = Trọng tải` nếu **Kg**; làm tròn **2 chữ số lẻ**. Trọng tải trống hoặc 0 → coi là chưa khai báo → dùng mặc định: **xe máy 55 kg**, **ô tô 2000 kg**.
- **Ví dụ:** 20 Tấn → 20.000,00 kg. 70 Kg → 70,00 kg. 0,5 Tấn → 500,00 kg.
- **Biên:** Trọng tải 0 hoặc để trống, loại **Ô tô** → hạn mức **2000 kg**; loại **Xe máy** → **55 kg**.
- **Giới hạn nhập:** Trọng tải ≥ 0, tối đa 2 chữ số lẻ, không quá 1 tỷ.
- **Nguồn:** `Services/DeliveryOrders/DeliveryOrderRules.cs:77,80,176-181`; `Services/Vehicles/VehicleRules.cs:34`. [ĐÃ XÁC MINH]
- Vượt hạn mức chỉ **cảnh báo**, máy chủ không chặn (`DeliveryOrderRules.cs:186` chú thích).

## C12. Mã số thuế (hai bộ quy tắc khác nhau)

| Nơi | Hợp lệ | Hành vi khi sai | Nguồn |
|---|---|---|---|
| Cơ cấu tổ chức (hộp Chi tiết) | Trống, hoặc `^\d{10}(-\d{3})?$` (10 chữ số, hoặc 10 số - 3 số) | **Chặn lưu**: `Mã số thuế không hợp lệ (10 chữ số hoặc dạng XXXXXXXXXX-XXX)` | `Validators/OrgUnits/TaxCodeRules.cs:9,24-28` |
| NCC / Khách hàng, giao diện | Trống, 10 số, `10-3`, hoặc **12 số** | **Chỉ cảnh báo** viền cam, vẫn lưu được | `kho-portal/features/party/utils/partyForm.ts:137,143-147` |
| NCC / Khách hàng, máy chủ | Chỉ gồm số và `-`, tối đa 14 ký tự | Ngoài mức này: `Thông tin nhà cung cấp/khách hàng không hợp lệ` | `Services/Parties/PartyRules.cs:25,35,64` |

- **Ví dụ:** `0123456789` hợp lệ ở cả ba nơi; `0123456789-001` hợp lệ; `089942342` (9 số) NCC: cảnh báo, vẫn lưu; Cơ cấu tổ chức: từ chối.
- **Biên:** 12 số: NCC/KH không cảnh báo; Cơ cấu tổ chức từ chối. Chữ cái `ABC123`: NCC/KH bị máy chủ từ chối.
- **Không kiểm tra** chữ số cuối (chưa có công thức chính thức). [THEO TÀI LIỆU]

## C13. Kết quả đồng bộ "Thêm N, cập nhật N, ngừng N"
- **Hiển thị ở:** thông báo sau khi bấm **Đồng bộ với BaseIndex**.
- **Công thức:** `Thêm` = số nút nguồn chưa có trong kho; `Cập nhật` = số nút có mà **khác** về mã/tên/trạng thái/thứ tự/cha hoặc đang bị đánh dấu "không còn ở nguồn" nay xuất hiện lại; `Ngừng` = số nút trước đây còn ở nguồn nay **không còn trong dữ liệu nguồn**; `Tổng` = số nút đang có trước + số thêm (nút ngừng **không** bị bớt khỏi tổng).
- **Ví dụ** (Cơ cấu tổ chức): kho đang có 12 nút; BaseIndex trả 14 nút trong đó 2 nút mới, 1 nút đổi tên, và 1 nút cũ không còn → Thêm **2**, Cập nhật **1**, Ngừng **1**, Tổng = 12 + 2 = **14**.
- **Biên:** BaseIndex lỗi hoặc không lấy đủ → báo lỗi, **không ghi gì**, các số trên không xuất hiện. Đồng bộ lần hai ngay sau đó không đổi gì: Thêm 0, Cập nhật 0, Ngừng 0.
- **Quy tắc ghi:** trường **riêng của kho** (mã số thuế, địa chỉ, đăng ký kinh doanh của Cơ cấu tổ chức; mã kho kế toán của Kho...) **không bị ghi đè**.
- **Nguồn:** `Services/OrgUnits/OrgUnitService.cs:96-105`, `OrgUnitSyncPlanner.cs:93-121`; FE thông báo `features/co-cau-to-chuc/pages/CoCauToChucPage.tsx:77`. Với NCC/KH hiển thị "thêm N, cập nhật N, không còn ở nguồn N" (`features/party/components/PartySyncButton.tsx:28`). [ĐÃ XÁC MINH]

## C14. Đồng bộ nhân viên: đối chiếu tổng
- **Công thức:** đọc từng trang cho tới khi nguồn báo hết (theo `hasNext`, **không** dựa vào số dòng đã xin); số bản ghi thu được phải **bằng** `total` do nguồn báo. Làm 3 lượt (không kèm trạng thái, trạng thái 1, trạng thái 0), gộp theo mã nguồn, giữ bản gặp đầu tiên. Trần **1000 trang** mỗi lượt.
- **Ví dụ:** nguồn báo tổng 250; thu đủ 250 → ghi. Thu 249 → báo `Không lấy đủ dữ liệu nhân viên từ BaseIndex, dữ liệu cũ được giữ nguyên`, **không ghi**.
- **Biên:** nhân viên trùng mã giữa các trang → giữ bản đầu. Đồng bộ chạy giữa chừng mất mạng → không ghi gì.
- **Nguồn:** `Services/Employees/EmployeeSync.cs:21,29-73`; `Services/Integration/PagedSourceReader.cs:172-195`, `SourceSync.cs:12`. [ĐÃ XÁC MINH]

## C15. Phân trang cây nhóm
- **Công thức:** mỗi trang lấy `pageSize` **nhóm gốc** (mặc định 20) kèm mọi con cháu; ô "Tổng số" = tổng số nhóm **mọi cấp**.
- **Ví dụ:** 45 nhóm gốc, tổng 130 nhóm mọi cấp, 20 gốc/trang → 3 trang; "Tổng số: 130"; trang 3 có 5 nhóm gốc.
- **Biên:** khi tìm kiếm hoặc lọc, chia trang trên các nhóm gốc còn lại sau lọc, mỗi nhóm khớp kèm nhóm cha của nó. `[THEO TÀI LIỆU]` Nhom-vat-tu-hang-hoa.md mục 4 câu 1 (đã code theo `ItemGroupTree`, chưa đọc từng dòng).

## C16. Giới hạn số dòng
| Nơi | Giới hạn | Nguồn |
|---|---|---|
| Mã quy cách của một hàng | tối đa **5 dòng** cố định | `Services/Items/ItemRules.cs:35,168` |
| Chọn hàng loạt | 1-100 dòng | `MessageResources.Kho.cs:35,48,82` |
| Chi nhánh của một kho | 1-50 | `Services/Warehouses/WarehouseRules.cs:28,52-54` |
| Người phụ trách của xe | tối đa 50 | `Services/Vehicles/VehicleRules.cs:31` |
| Dòng quy cách của một phiếu tồn đầu kỳ | tối đa 1.000 | `Services/OpeningStocks/OpeningStockRules.cs:42` |
| Số lượng/tỷ lệ | tối đa 999.999.999, 4 chữ số lẻ | `ItemRules.cs:41` |
| Nhóm cha → con | 10 cấp | `ItemGroupTree.cs:13` |

[ĐÃ XÁC MINH] tất cả các dòng trên.

---

**Ghi chú cuối:** nhóm Danh mục **không có** công thức tiền (giá, thuế, chiết khấu). Hàng hóa **không có giá** trong danh mục (Docs: phiếu tồn đầu kỳ cũng không lưu đơn giá, thành tiền). Số tiền nếu có nằm ở nhóm nghiệp vụ khác.


---

<!-- Nhóm: Nhập kho, tồn đầu kỳ, đơn mua hàng (Kafka) -->
# Nhập kho, Tồn đầu kỳ, đơn mua hàng: công thức và quy tắc tính

**File này trả lời câu hỏi gì?** Mỗi con số mà phần mềm tính hoặc sinh tự động trong nhóm Nhập kho (số chứng từ, đánh dấu đủ, chênh lệch, số lượng theo đơn vị chính, tồn, ba tình trạng của đơn mua, số phiên bản của tin Kafka) được tính ra sao, làm tròn thế nào, khi nào bị loại trừ, có ví dụ tính tay để tự kiểm.

Nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Nguồn dạng `file:dòng`, đường dẫn BE tính từ `kho-backend/KhoApi/`, FE từ `kho-portal/features/`. Mốc: BE 7415193, FE 869846a, 09/11/2026.

**Quy ước làm tròn chung.** Số lượng nhập tối đa **4 chữ số lẻ** (nhập 5 chữ số lẻ bị báo lỗi, không tự làm tròn); số lượng và tỷ lệ chuyển đổi tối đa **999.999.999**; số lượng theo đơn vị chính tối đa **999.999.999.999**. `[ĐÃ XÁC MINH]` `Services/Items/ItemRules.cs:41,44,57`. Số làm tròn **ra xa số 0** ở nửa (0,00005 → 0,0001) vì dùng `MidpointRounding.AwayFromZero` (`OpeningStockRules.cs:65`). Trên màn hình, số hiển thị tối thiểu 2 và tối đa 4 chữ số lẻ (3 hiện `3,00`; 0,3333 hiện đủ 4 số) — theo tài liệu `Ton-dau-ky.md` quyết định 22; `[CHƯA XÁC MINH]` ở FE.

---

## 1. Số lệnh nhập kho và số phiếu nhập kho gợi ý

- **Nơi hiển thị.** Ô "Số lệnh nhập kho" (form lệnh), "Số phiếu nhập kho" (form phiếu), "Số phiếu nhập" (tồn đầu kỳ, khác: xem dưới).
- **Công thức bằng lời.** Lệnh: `LNK` + (số lớn nhất trong các số lệnh đang có dạng `LNK` + chữ số) cộng 1, đệm số 0 cho đủ 5 chữ số. Phiếu: tương tự với `PNK`. Ký hiệu: `Số kế = tiền tố + PadLeft(max + 1, 5, '0')`.
- **Điều kiện loại trừ.** Số không đúng dạng "tiền tố + toàn chữ số" (ví dụ `LNK-T1-01`, `PNK-T1-03`, `LNK12A`) **bị bỏ qua khi tìm số lớn nhất**. Lệnh/phiếu đã xóa **không tính** (lấy từ danh sách chưa xóa) nên số của lệnh xóa ở cuối dãy có thể được dùng lại `[SUY RA]` từ `InboundOrderRepository.cs:50-53` (`Live(domainId)`).
- **Đơn vị.** Không có.
- **Ví dụ tính tay.** Đang có `LNK00007`, `LNK00009`, `LNK-T1-02` → số lớn nhất là 9 → gợi ý **LNK00010**. Chưa có số đúng dạng nào → **LNK00001**.
- **Trường hợp biên.** Có `LNK99999` → 99.999 + 1 = 100.000 → `LNK100000` (6 chữ số, không cắt). `[ĐÃ XÁC MINH]` `PadLeft` không cắt bớt.
- **Nguồn.** `Services/InboundOrders/InboundOrderRules.cs:57-67`; phiếu `Services/InboundReceipts/InboundReceiptRules.cs:97-107`. `[ĐÃ XÁC MINH]`
- **FE/BE khác nhau?** Gợi ý do BE tính (API `GET next-code`). Người dùng **sửa tay được**; khi lưu, BE chỉ kiểm tra không trùng (số lệnh trùng: "Số lệnh nhập kho đã tồn tại").
- **Tồn đầu kỳ.** "Số phiếu nhập" là chữ nhập tay, mặc định `OPN`, **không tự sinh số và cho phép trùng** (`OpeningStockRules.cs:30,187`).
- **Lưu ý khi hai người cùng Hoàn thành.** Số phiếu được lấy lúc bấm Hoàn thành (`InboundOrderService.cs:242`); hai lệnh Hoàn thành gần như đồng thời có thể lấy cùng số, người sau có thể gặp "Số phiếu nhập kho đã tồn tại" `[SUY RA]` từ việc kiểm trùng ở `InboundReceiptService.cs:271`.

---

## 2. Đánh dấu đủ và Chênh lệch của dòng lệnh

- **Nơi hiển thị.** Cột "Đánh dấu đủ" (ô tích) trong bảng hàng hóa của lệnh; "Chênh lệch" chỉ xuất hiện trong mô tả Nhật ký truy cập.
- **Công thức.**
  - `Đánh dấu đủ = (SL thực nhập ≥ SL yêu cầu)`. Bằng nhau thì tích; lớn hơn thì tích; nhỏ hơn thì bỏ tích.
  - `Chênh lệch = SL thực nhập − SL yêu cầu` (âm = thiếu, dương = thừa).
- **Đơn vị.** Đơn vị tính của dòng (không quy đổi về đơn vị chính).
- **Làm tròn.** Không làm tròn; hai số đều đã tối đa 4 chữ số lẻ.
- **Điều kiện loại trừ.** Dòng ghi chú không tính. Hàng **có mã quy cách**: SL thực nhập chỉ đọc (= tổng quy cách, xem mục 4), ô Đánh dấu đủ tự tính, **người dùng không tích tay**. Nút "Nhập đủ tất cả VTHH" chỉ đặt SL thực nhập = SL yêu cầu cho hàng **không** có quy cách. Bỏ tích ô Đánh dấu đủ của hàng không quy cách đưa SL thực nhập về 0 (theo tài liệu `Lenh-nhap-kho.md` mục 14).
- **Ví dụ.** HH00002 Máy in: yêu cầu 3, thực nhập 2 → không tích, chênh lệch **−1,00**. HH00008 Máy khoan: yêu cầu 4, thực nhập 5 → tích, chênh lệch **+1,00**. HH00001 Mì tôm: yêu cầu 12, thực nhập 12 → tích, chênh lệch 0,00.
- **Trường hợp biên.** Yêu cầu 0,0001, thực nhập 0,0001 → tích. Thực nhập 0 và yêu cầu 3 → không tích (và dòng này **không vào phiếu**).
- **Nguồn.** BE `Services/InboundOrders/InboundOrderRules.cs:284` (`FullyMarked = l.ActualQuantity >= l.RequestedQuantity`), chênh lệch `InboundOrderAudit.cs:104,108`. FE tính để hiển thị tức thời (`nhap-kho/utils/inboundOrderForm.ts`, `OrderLinesSection.tsx:185`); **BE tính lại khi lưu**, nên giá trị cuối cùng là của BE. `[ĐÃ XÁC MINH]`

---

## 3. Số lượng theo đơn vị chính (SL theo ĐVT chính) và tỷ lệ chuyển đổi

- **Nơi hiển thị.** Cột "SL theo ĐVT chính" (Tồn đầu kỳ; cột ẩn ở phiếu), ô "SL tồn theo ĐVTC" ở form tồn đầu kỳ. Mọi dòng sổ tồn dùng con số này.
- **Công thức bằng lời.** Hàng có 1 đơn vị chính (ví dụ Thùng) và các đơn vị chuyển đổi (ví dụ Gói) khai báo ở Vật tư hàng hóa, mỗi đơn vị có **tỷ lệ** và **phép tính** (Phép nhân hoặc Phép chia).
  - Phép nhân: `SL chính = SL × tỷ lệ`.
  - Phép chia: `SL chính = SL ÷ tỷ lệ`.
  - Đơn vị chính: tỷ lệ luôn **1**, phép nhân.
  - Ký hiệu: `M = round₄(Q × r)` hoặc `M = round₄(Q ÷ r)`, `round₄` = làm tròn 4 chữ số lẻ, nửa ra xa 0.
- **Đơn vị.** Đơn vị chính của hàng.
- **Điều kiện loại trừ.** Combo không nhập được. Tỷ lệ phải > 0 và ≤ 999.999.999, tối đa 4 chữ số lẻ; **sửa được tỷ lệ từng dòng**, nhưng **phép tính luôn theo khai báo của hàng** (không sửa được). Hàng chưa khai báo đơn vị chính: không lập được phiếu (`KHO_OPENING_STOCK_UNIT_INVALID`).
- **Ví dụ tính tay.**
  1. Máy in: 5 Thùng, 1 Thùng = 4 Chiếc (Phép nhân, tỷ lệ 4) → 5 × 4 = **20 Chiếc**.
  2. Mì tôm: đơn vị chính Thùng, 1 Thùng = 30 Gói (Phép chia, tỷ lệ 30). Nhập 12 Gói → 12 ÷ 30 = **0,4 Thùng**.
  3. Máy khoan: đơn vị chính Thùng, 1 Thùng = 6 Chiếc (Phép chia, tỷ lệ 6). Nhập 5 Chiếc → 5 ÷ 6 = 0,83333… → làm tròn 4 số lẻ = **0,8333 Thùng**.
  4. Bộ tua vít: 4 Thùng, 1 Thùng = 24 Bộ → 4 × 24 = **96 Bộ**.
- **Trường hợp biên.** 1 Chiếc ÷ 6 = 0,16666… → **0,1667** (làm tròn lên). 0,00005 × 1 = 0,00005 → **0,0001** (ra xa 0). Số lượng sau quy đổi vượt 999.999.999.999 → báo lỗi số lượng.
- **Nguồn.** `Services/OpeningStocks/OpeningStockRules.cs:64-65` (công thức), `:117-122` (đơn vị chính tỷ lệ 1; đơn vị khác lấy tỷ lệ gửi lên hoặc khai báo), `:107-111` (giới hạn). Phiếu và lệnh dùng cùng hàm (`InboundReceiptRules`/`InboundOrderRules.cs:158`). `[ĐÃ XÁC MINH]`
- **FE/BE.** FE tính hiển thị tức thời (`ton-dau-ky/utils/openingStockForm.ts` hàm `computeMainQuantity`, được nhiều màn dùng lại); **BE tính lại và lưu sẵn** (`MainQuantity`), nên số trong sổ là số của BE. Tỷ lệ do người dùng nhập tay (sửa được); số lượng nhập tay.

---

## 4. Số lượng thực nhập = tổng các dòng mã quy cách; phân bổ lên dòng sổ

### 4.1 SL thực nhập của hàng có mã quy cách
- **Công thức.** `SL thực nhập (hoặc SL nhập, hoặc SL tồn) = Σ số lượng các dòng quy cách`, so sánh sau khi làm tròn 4 chữ số lẻ. Lệch → lỗi nêu **tất cả** mã hàng lệch.
- **Hàng serial.** Mỗi dòng quy cách số lượng **đúng 1**, nên số dòng = số lượng, số lượng phải là **số nguyên**.
- **Ví dụ.** Mì tôm quy cách Hương vị: Tôm chua cay 7 + Thịt bằm 5 = **12** (khớp SL 12). Nếu nhập SL 12 mà quy cách chỉ 7 + 4 = 11 → lỗi "Số lượng mã quy cách của mã hàng <HH00001> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại."
- **Biên.** Hàng quy cách không serial, quy cách tổng 12,5 với SL 12,5 → khớp (cho số lẻ); hàng serial SL 2,5 → lỗi "Số lượng thực nhập không hợp lệ (không âm, tối đa 4 chữ số lẻ; hàng có serial là số nguyên)".
- **Nguồn.** Lệnh `InboundOrderRules.cs:174,198-199`; phiếu `InboundReceiptRules.cs:322`; tồn đầu kỳ `OpeningStockRules.cs:146-147`. `[ĐÃ XÁC MINH]` Ở lệnh, **không** có quy cách mà SL thực nhập > 0 thì ô SL thực nhập nhập tay.

### 4.2 Chia SL theo đơn vị chính cho từng dòng quy cách khi ghi sổ
- **Nơi hiển thị.** Không hiển thị; quyết định số dư từng khóa tồn (từng lô/quy cách/serial).
- **Công thức.** Mỗi dòng quy cách i (không phải dòng cuối): `Mᵢ = round₄(Qᵢ quy đổi theo tỷ lệ)`. **Dòng cuối** nhận **phần dư**: `M_cuối = M_dòng_hàng − Σ M các dòng trước`, để tổng đúng bằng số đã lưu ở dòng hàng.
- **Ví dụ.** Máy khoan nhập 3 Chiếc, đơn vị chính Thùng, Phép chia 6, quy cách 3 dòng, mỗi dòng 1 Chiếc. M của dòng hàng = 3 ÷ 6 = **0,5000**. Dòng 1: 1 ÷ 6 = 0,1667. Dòng 2: 0,1667. Dòng cuối (phần dư): 0,5000 − 0,1667 − 0,1667 = **0,1666**. Tổng ba dòng = 0,5000 đúng bằng số ở dòng hàng. Điểm cần nhớ: **dòng cuối có thể lệch 0,0001 so với tính riêng**, tổng luôn đúng.
- **Nguồn.** `Services/InboundReceipts/InboundReceiptPostings.cs:26-45`. `[ĐÃ XÁC MINH]` (Tồn đầu kỳ dùng cùng ý, qua `OpeningStockPostings`; `[CHƯA XÁC MINH]` từng dòng.)

---

## 5. Ba tình trạng của đơn mua hàng (Nhận hàng / Nhập kho / Lập lệnh)

- **Nơi hiển thị.** Tab Đơn mua hàng (ba cột huy hiệu) và tin gửi sang Mua hàng.
- **Công thức (hiện tại).** Là **hàm tính ra**, xét từ trên xuống:

| Điều kiện | Nhận hàng | Nhập kho | Lập lệnh |
|---|---|---|---|
| Đơn đã Từ chối | Từ chối (`tu-choi`) | Từ chối nhập kho (`tu-choi`) | Chưa lập (`chua-lap`) |
| Đơn đã Hoàn thành thủ công | Hoàn thành (`hoan-thanh`) | Chưa thực hiện (`chua-thuc-hien`) | Đã lập đủ (`lap-du`) |
| Còn lại | Chưa giao (`chua-giao`) | Chưa thực hiện (`chua-thuc-hien`) | Chưa lập (`chua-lap`) |

- **Đơn vị / làm tròn.** Không có (nhãn).
- **Điều kiện loại trừ.** Từ chối thắng Hoàn thành (không thể có cả hai vì hai thao tác loại trừ nhau). Chỉ đơn Mua hàng `da-duyet` bấm được. **Số lượng "SL đã lập lệnh" và "SL đã nhận" luôn 0** vì chưa có lệnh/phiếu gắn với đơn.
- **Ví dụ.** DMH00111 vừa nhận → (Chưa giao, Chưa thực hiện, Chưa lập). Bấm Hoàn thành → (Hoàn thành, Chưa thực hiện, Đã lập đủ). Bấm Từ chối ở đơn khác → (Từ chối, Từ chối nhập kho, Chưa lập).
- **Nguồn.** `Services/Kafka/PurchaseOrderProgress.cs:19-34`. `[ĐÃ XÁC MINH]`
- **Thiết kế dự kiến (chưa code).** Khi có lệnh/phiếu gắn với đơn: có phiếu và nhận đủ mọi dòng → Hoàn thành/Hoàn thành; có phiếu chưa đủ → Đang giao/Hoàn thành; chỉ có lệnh Đang thực hiện → Chưa giao/Đang thực hiện; Lập lệnh: không lệnh = Chưa lập, Σ SL yêu cầu các lệnh ≥ SL đơn ở **mọi** dòng (so theo ĐVT chính, dòng khuyến mại riêng) = Đã lập đủ, còn lại = Đang lập. Nguồn: `Docs/Kafka/Don-mua-hang-nhap-kho.md` mục 5.1; **đây là thiết kế, không phải hành vi hiện tại**.
- **Người dùng nhập tay?** Không; chỉ bấm nút.

---

## 6. Dòng Tổng và tồn tổng hợp

| Số | Nơi hiển thị | Công thức | Ghi chú / nguồn |
|---|---|---|---|
| Tổng SL yêu cầu, Tổng SL thực nhập | Khung Chi tiết hàng hóa của Lệnh nhập kho | Cộng cột trên các dòng **hàng** của lệnh đang chọn (không tính dòng ghi chú) | Ví dụ: 3 + 12 = 15 và 3 + 12 = 15; lệnh LNK00005 mẫu 1,00 / 0,00 (`Lenh-nhap-kho.md` mục 2.3). Cộng lẫn đơn vị khác nhau |
| Tổng SL nhập | Khung chi tiết Phiếu nhập kho | Cộng cột SL nhập, **không tính dòng ghi chú** | `Phieu-nhap-kho.md` mục 2 |
| Tổng cộng Số lượng, SL theo ĐVT chính | Dòng cuối trang Tồn đầu kỳ | Cộng trên **toàn bộ kết quả đã lọc** (mọi trang), cộng lẫn đơn vị | `Services/OpeningStocks/OpeningStockQueryEngine.cs:243` `[ĐÃ XÁC MINH]`. Ví dụ ảnh MISA: 3 + 3 + 4 = 10 |
| Tồn của hàng (cột Số lượng tồn ở Vật tư hàng hóa) | Danh mục hàng hóa, báo cáo | Tổng SL theo ĐVT chính của các dòng sổ **chưa hoàn tác**, theo khóa (hàng + kho + lô + hạn + giá trị quy cách) | `Services/Stock/StockLedger.cs`, `OpeningStockItemStockProvider` `[ĐÃ XÁC MINH]` mức đọc |
| Ví dụ tồn | Mì tôm | 5 Thùng + 12 Gói ÷ 30 = 5 + 0,4 = **5,4 Thùng** | `Docs/Seed-ton-dau-ky.md` mục 3 (số mẫu) |

---

## 7. Quy tắc tồn không âm theo ngày chứng từ (điều kiện chặn xóa/sửa phiếu nhập)

- **Nơi hiển thị.** Không hiển thị công thức; hiện thành thông báo lỗi khi xóa/sửa phiếu nhập hoặc tồn đầu kỳ.
- **Quy tắc bằng lời.** Với mỗi khóa tồn (hàng + kho + lô + hạn sử dụng + giá trị quy cách/serial), xếp mọi biến động theo `(ngày chứng từ, số thứ tự ghi sổ Seq)`; cộng dồn từ đầu; **không được có thời điểm nào số dư < 0**. Khi xóa phiếu nhập, hệ thống bỏ các dòng của phiếu và kiểm lại; có điểm âm → chặn.
- **Ngày chứng từ.** Chỉ lấy **phần ngày** (`.Date`) của Ngày nhập kho (giờ không ảnh hưởng tồn); cùng một ngày thì theo thứ tự ghi sổ: **nhập trước xuất sau mới hợp lệ**, xuất trước nhập cùng ngày vẫn báo âm. Ngày tương lai không bị chặn.
- **Ví dụ.** Ngày 10/11 nhập 3 Máy in (serial A,B,C); ngày 12/11 xuất serial A. Xóa phiếu nhập ngày 10/11 → khóa serial A âm từ 12/11 → chặn: "Không thể hoàn tác vì hàng hóa HH00002 tại kho KH-0001 của chứng từ này đã được chứng từ PXK… sử dụng. Hãy xóa hoặc sửa chứng từ đó trước". Nếu hàng không serial, cùng lô, và có phiếu nhập khác bù đủ thì xóa được.
- **Biên.** Nhập 10/11 lúc 09:00, xuất 10/11 lúc 08:00: sổ vẫn coi theo thứ tự ghi sổ trong ngày, không theo giờ; nếu xuất được ghi **trước** khi nhập thì báo âm.
- **Nguồn.** `Services/Stock/StockLogic.cs:44-52` (`FirstNegative`), `:64-126` (`StockPlan`), `Services/Stock/StockLedger.cs:113-131,148-160`. Quy tắc ngày: `Docs/Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 1; `InboundReceiptPostings.cs:46-47`. `[ĐÃ XÁC MINH]`

---

## 8. Ngày nhập kho của phiếu sinh từ lệnh

- **Công thức.** `Ngày nhập kho của phiếu = Ngày lập lệnh của lệnh` (cả ngày và giờ chép sang; sổ chỉ dùng phần ngày).
- **Điều kiện.** Hoàn thành hàng loạt: mỗi lệnh dùng Ngày lập lệnh của chính nó. Muốn phiếu nằm ngày khác phải **sửa Ngày lập lệnh trước khi Hoàn thành** (lệnh Hoàn thành thì khóa).
- **Ví dụ.** Lệnh LNK00010 lập 10/11/2026 09:00, bấm Hoàn thành ngày 12/11 → phiếu ngày **10/11/2026 09:00**.
- **Biên.** Ngày lập lệnh trong tương lai → phiếu cũng ngày tương lai, không bị chặn.
- **Nguồn.** `InboundOrderService.cs:243` (truyền `order.OrderDate`), `InboundOrderRules.cs:337`. `[ĐÃ XÁC MINH]` Lệch MISA (MISA lấy giờ hoàn thành); người dùng chốt 04/11/2026.
- **Chú ý.** `Docs/Seed-lenh-nhap-kho.md` mục 1 và 4 vẫn ghi "ngày nhập = lúc hoàn thành / hôm nay" — **cũ**, code đã đổi.

---

## 9. Phiên bản tin gửi Mua hàng (`phienBan`) và thời gian thử lại

- **Nơi hiển thị.** Trong nội dung tin Kafka (trường `phienBan`), không có trên màn hình.
- **Công thức.** `phienBan_mới = max(giờ UTC hiện tại, phienBan_trước + 1 mili giây)`, đổi sang chuỗi ISO 8601 UTC 7 chữ số lẻ giây. Nghĩa là mỗi đơn có phiên bản **tăng nghiêm ngặt** dù hai thay đổi trong cùng một mili giây.
- **Nhận tin.** So phiên bản bằng **tick UTC** (1 tick = 100 nanô giây), **không so chuỗi và không so `timestamp`**. Tin có phiên bản **cũ hơn** bị bỏ; **bằng** thì xử lý lại cùng kết quả; **mới hơn** thì áp dụng.
- **Thử lại.** Nhận tin lỗi hạ tầng: chờ 1s, 2s, 4s… tối đa 30s. Gửi tin: chờ 1s nhân đôi đến tối đa 60s.
- **Ví dụ.** Phiên bản trước 10:00:00,0000000; bấm lại lúc 10:00:00,0000000 (trùng) → mới = 10:00:00,0010000 (+1 ms).
- **Nguồn.** `Services/Kafka/InwardInfoMessageBuilder.cs:22-29`; `PurchaseOrderIngestService.cs:55-62`; `Infrastructure/Kafka/PurchaseOrderConsumerBackground.cs:17,119-150`; `InwardInfoOutboxBackground.cs:15-16,101`. `[ĐÃ XÁC MINH]`

---

## 10. Chi nhánh tự điền theo kho (chi nhánh "to nhất")

- **Nơi hiển thị.** Ô Chi nhánh của phiếu (tự điền khi chọn Kho nhập ngầm định); phiếu sinh từ lệnh cũng tự điền.
- **Công thức.** Trong các chi nhánh gắn với kho, lấy chi nhánh có **độ sâu nhỏ nhất** trong cây cơ cấu tổ chức (gốc = 0); cùng độ sâu thì lấy cái đứng **trước** trong danh sách chi nhánh của kho. Kho thuộc chi nhánh X khi X nằm **đúng** trong danh sách chi nhánh của kho (không tính cha/con).
- **Ví dụ.** Kho KH-0004 Thanh Xuân thuộc "Chi Nhánh Hà Nội" (độ sâu 1) và "Chi nhánh Hà Đông" (độ sâu 1) → lấy cái đứng trước trong danh sách. Kho không có chi nhánh → phiếu không có chi nhánh và không kiểm kho nào.
- **Nguồn.** `Services/InboundReceipts/KhoBranchRules.cs:15-18,45-54`; áp cho phiếu từ lệnh `InboundOrderRules.cs:329-331`. `[ĐÃ XÁC MINH]`

---

## 11. Công thức chưa có trong phần mềm (đừng hứa với khách)

- Tình trạng lập lệnh / nhập kho / nhận hàng của đơn mua theo lệnh và phiếu thật (mục 5, phần thiết kế).
- Giá trị tồn, đơn giá, thành tiền: **thuộc kế toán**, kho chỉ có số lượng.
- Công thức tính số lượng theo Chiều dài/Rộng/Cao/Bán kính/Lượng (tab Yêu cầu nhập kho): chưa làm; Tồn đầu kỳ nhập số lượng bằng tay, không dùng công thức.
- Tồn của hàng **Combo**: tạm hiện 0 (`Ton-dau-ky.md` quyết định 32).


---

<!-- Nhóm: Xuất kho và giao hàng -->
# Xuất kho và giao hàng: công thức và quy tắc tính

File này trả lời: "Các con số ở màn Xuất kho và Giao hàng được tính thế nào, làm tròn ra sao, trường hợp nào được loại, và tự tính tay thế nào?".
Mỗi mục có: tên số và nơi thấy, công thức bằng lời và ký hiệu, đơn vị, làm tròn, điều kiện loại trừ, ví dụ tính tay từng bước, trường hợp biên, nguồn `file:dòng`, và ghi rõ nếu giao diện (FE) và máy chủ (BE) tính khác nhau hoặc do người dùng gõ tay.
Nhãn: `[ĐÃ XÁC MINH]` (đã đọc code), `[SUY RA]`, `[CHƯA XÁC MINH]`. Tên người và số trong ví dụ là minh họa.

Mục lục: A. Số lượng và đơn vị; B. Tồn và kiểm tra tồn; C. Combo, Đánh dấu đủ, dòng Tổng; D. Số chứng từ và ngày; E. Giao hàng (khối lượng, COD, còn thiếu); F. Trạng thái tính lúc đọc.

---

## A. Số lượng và đơn vị

### A1. Số lượng theo đơn vị chính (SL chính)
- **Hiện ở đâu**: không hiện trực tiếp; là số dùng để ghi sổ tồn (cột "SL xuất" ở phiếu gõ theo ĐVT của dòng, sổ ghi theo ĐVT chính của hàng).
- **Công thức**: `SL chính = làm tròn 4 chữ số (SL × tỷ lệ)` nếu phép tính là Nhân; `= làm tròn 4 chữ số (SL ÷ tỷ lệ)` nếu phép tính là Chia. ĐVT chính luôn có tỷ lệ 1 và phép Nhân. Làm tròn "ra xa số 0" (0,5 → 1).
- **Đơn vị**: ĐVT chính của hàng. **Điều kiện loại trừ**: dòng ghi chú và dòng combo không có SL chính (không ghi sổ).
- **Nguồn**: `Services/OpeningStocks/OpeningStockRules.cs:64-65` (làm tròn `Decimals = 4`, dòng 51); chọn tỷ lệ `:117-122`; áp cho phiếu xuất `Services/OutboundReceipts/OutboundReceiptRules.cs:451`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: Hàng HH00001 Mì tôm, ĐVT chính "Gói", đơn vị chuyển đổi "Thùng" = 30 gói (phép Nhân). Xuất 3 thùng → SL chính = 3 × 30 = 90 gói; sổ trừ 90.
- **Phép Chia**: với đơn vị chuyển đổi khai báo phép Chia (ví dụ tỷ lệ 4 nghĩa là 4 đơn vị chuyển đổi = 1 đơn vị chính), 8 đơn vị chuyển đổi → SL chính = 8 ÷ 4 = 2. Công thức luôn đọc từ khai báo của hàng. `[SUY RA]` từ `OpeningStockRules.cs:64-65`.
- **Biên**: 0,00005 làm tròn thành 0,0001 (ra xa số 0) và 0,00004 thành 0 → phiếu bị báo SL phải lớn hơn 0. FE dùng sai số `EPS = 0,00005` khi so sánh (`features/xuat-kho/utils/outboundStock.ts:10`).
- **FE/BE**: FE tính lại bằng `toMain`/`fromMain` (`outboundStock.ts:31-37`) để nhắc tồn; BE tính lại khi lưu và là bên quyết định.

### A2. Chia SL chính cho từng dòng mã quy cách
- **Hiện ở đâu**: không hiện; nằm ở sổ tồn kho (mỗi dòng quy cách một dòng sổ).
- **Công thức**: với hàng có mã quy cách, mỗi dòng quy cách i (trừ dòng cuối) nhận `làm tròn 4(SL quy cách i, theo tỷ lệ)`; **dòng cuối nhận phần dư** = `SL chính cả dòng hàng − tổng đã phân bổ` để tổng đúng bằng số lưu trong dòng hàng.
- **Nguồn**: `Services/OutboundReceipts/OutboundReceiptStock.cs:18-42` (hàm `OutboundReceiptPostings.From`). `[ĐÃ XÁC MINH]`
- **Ví dụ**: Mì tôm 3 thùng, tỷ lệ 30, hai quy cách "Tôm chua cay 2" và "Thịt bằm 1". Dòng 1: 2 × 30 = 60. Dòng cuối: tổng 90 − 60 = 30 (cũng bằng 1 × 30). Tổng sổ trừ 90.
- **Biên**: tỷ lệ lẻ (ví dụ 1/3) làm dòng cuối bù chênh lệch làm tròn để không lệch tổng.

### A3. SL thực xuất của hàng có mã quy cách
- **Công thức**: `SL thực xuất (hoặc SL xuất) = tổng Số lượng xuất của các dòng quy cách đã chọn`. Ô này **chỉ đọc** ở loại 2, 3, 4 của lệnh và ở phiếu khi hàng có quy cách; hàng không có quy cách thì gõ tay.
- **Kiểm tra BE**: nếu lệch → lệnh: "Số lượng thực xuất của mã hàng <{0}> phải bằng tổng số lượng các mã quy cách. Vui lòng kiểm tra lại." (`OutboundOrderRules.cs:226-237`, `MessageResources.Kho.cs:276`); phiếu: "Số lượng mã quy cách của mã hàng <{0}> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." (`OutboundReceiptRules.cs:368`, `MessageResources.Kho.cs:219`). `[ĐÃ XÁC MINH]`
- **Ví dụ**: Bộ tua vít HH00007: Đầu dẹt 10 + Đầu chữ thập 6 → SL thực xuất 16. Nếu gửi 15 và quy cách cộng 16 → bị chặn.
- **Giới hạn**: một dòng tối đa 1.000 dòng quy cách, một lệnh tối đa 5.000 (`MessageResources.Kho.cs:274-275`).

---

## B. Tồn và kiểm tra tồn

### B1. Tồn khả dụng khi lưu phiếu (BE)
- **Công thức**: `Tồn khả dụng(khóa) = Tồn trong sổ(khóa) + SL chính chính phiếu này đã xuất(khóa)` — chỉ có phần cộng khi **sửa** phiếu (phiếu cũ đã trừ rồi nên phải cộng lại). Khóa = (hàng, kho, lô, hạn sử dụng, giá trị quy cách).
- **Nguồn**: `Services/OutboundReceipts/OutboundReceiptStock.cs:75-90` (`BuildAvailable`). `[ĐÃ XÁC MINH]`
- **Ví dụ**: lô LO-MI-A tồn sổ 6 (sau khi phiếu cũ trừ 4, tức trước phiếu là 10). Sửa phiếu từ 4 lên 9: khả dụng = 6 + 4 = 10; cần 9 ≤ 10 → được. Nếu không cộng trả, 6 < 9 sẽ báo thiếu oan.

### B2. Ba tầng kiểm tra vượt tồn (BE)
- **Quy tắc**: lấy các dòng xuất (SL chính âm). **Tầng 1 (kho)**: với mỗi (hàng, kho), `cần = −Σ SL chính` so với `có = Σ tồn khả dụng mọi lô, mọi quy cách`; nếu có chỗ `cần > có` thì **chỉ báo tầng này**, liệt kê tất cả chỗ vi phạm. Nếu tầng 1 đủ mới xét **Tầng 2 (lô+hạn)**, rồi **Tầng 3 (quy cách đầy đủ)**.
- **Nguồn**: `OutboundReceiptStock.cs:100-141` (`FindShortages`); gọi từ `OutboundReceiptService.cs:185-232`. Mã lỗi `KHO_ISSUE_STOCK_NOT_ALLOWED`, `KHO_ISSUE_LOT_STOCK_NOT_ALLOWED`, `KHO_ISSUE_SPEC_STOCK_NOT_ALLOWED` (HTTP 409). `[ĐÃ XÁC MINH]`
- **Điều kiện loại trừ**: dòng ghi chú, dòng combo không xét. Nhiều dòng cùng khóa được **cộng lại** rồi so với tồn.
- **Ví dụ 1 (tầng 1)**: HH00003 trong kho KH-0002 có lô A 5 tấn, lô B 2 tấn (tổng 7). Phiếu xuất 8 tấn → `cần 8 > có 7` → "- HH00003 Số lượng tồn khả dụng trong kho KH-0002 là 7,00 Tấn; Số lượng trên chứng từ 8,00 Tấn".
- **Ví dụ 2 (tầng 2)**: cùng kho, phiếu có hai dòng: 6 tấn lô A, 1 tấn lô B. Tổng 7 ≤ 7 qua tầng 1. Tầng 2: lô A cần 6 > có 5 → báo "<HH00003> với số lô <A> và hạn sử dụng <…> trong kho <KH-0002> còn tồn: 5,00".
- **Ví dụ 3 (cộng dồn)**: hai dòng cùng lô A, mỗi dòng 3 tấn → cần 6 > 5 → lỗi (dù mỗi dòng đơn lẻ ≤ 5).
- **Biên**: cần đúng bằng có thì **được** (so sánh `>`). Lô để trống = khóa "không lô": chỉ xuất được phần tồn không lô (báo `số lô <trống> … còn tồn: 0,00` nếu không có).
- **FE/BE khác nhau**: FE nhắc theo tồn "còn lại" (B3) nhưng không chặn; BE chặn thật. Sổ còn kiểm lại một lần nữa theo dòng thời gian (B4).

### B3. Tồn còn lại hiển thị trên form (FE)
- **Hiện ở đâu**: bảng chọn Số lô (cột "Số lượng tồn"), cảnh báo "Tồn còn lại X" ở ô SL xuất.
- **Công thức**: `Còn lại(lô) = Tồn sổ của lô trong kho của dòng − Σ SL chính của các dòng KHÁC trong chính phiếu/lệnh đang nhập cùng (hàng, kho, lô, hạn)`; chỉ hiện lô còn lại > 0 (so với `EPS 0,00005`); sau đó đổi ngược về ĐVT của dòng. Khi sửa phiếu, phần chính phiếu đã xuất được cộng trả (như B1).
- **Nguồn**: `features/xuat-kho/utils/outboundStock.ts:94-114` (`lotChoices`); dữ liệu từ `GET api/kho/v1/outbound-receipts/stock-options`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: lô có 10; dòng 1 xuất 3 → dòng 2 thấy còn 7; dòng 2 nhập 8 → báo đỏ "Tồn còn lại 7".

### B4. Kiểm tra tồn không âm theo ngày chứng từ (sổ)
- **Quy tắc**: tồn được tính theo dòng thời gian (ngày chứng từ, rồi thứ tự ghi sổ trong ngày). Phiếu xuất ngày D bị chặn nếu tại **bất kỳ ngày nào từ D trở đi** tồn tính theo dòng thời gian bị âm. **Chỉ phần ngày** của "Ngày xuất kho" được dùng; giờ không ảnh hưởng.
- **Nguồn**: `OutboundReceiptStock.cs:45-46` (`RefOf` dùng `IssueDate.Date`); `Services/Stock/StockLedger.cs:127` (lỗi `KHO_STOCK_NEGATIVE_NOT_ALLOWED`); Docs `Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 1. `[ĐÃ XÁC MINH]` phần `RefOf`; phần so sánh theo từng ngày `[SUY RA]` từ tài liệu và tên lỗi.
- **Ví dụ biên**: lô nhập ngày 05/11 (50 hộp). Xuất ngày 04/11 → tồn ngày 04/11 = 0 − 20 < 0 → bị chặn "Không thể thực hiện vì làm tồn kho của hàng hóa HH… tại kho … bị âm". Xuất ngày 05/11 (cùng ngày, nhập ghi sổ trước) → được. Cùng ngày mà **xuất ghi trước nhập** vẫn báo âm.

### B5. Gợi ý lô FEFO và "Tự phân bổ" (FE, chỉ là gợi ý)
- **Công thức sắp lô**: hạn gần nhất trước; lô không có hạn sau cùng; cùng hạn thì theo tên lô. **Tự phân bổ**: duyệt lô đã sắp, mỗi lô lấy `min(còn lại, số còn cần)` (làm tròn 4) tới khi đủ.
- **Nguồn**: `features/xuat-kho/utils/outboundStock.ts:82-92, 116-128`. `[ĐÃ XÁC MINH]` BE không áp quy tắc này.
- **Ví dụ**: cần 10 thùng; lô A (hạn 31/12/2026) còn 6, lô B (hạn 15/01/2027) còn 20, lô C không hạn còn 50. Thứ tự A, B, C. Phân bổ: A 6, B 4, C 0.
- **Biên**: nếu tổng các lô được chọn khác SL đang có của dòng thì lấy **tổng các lô** làm SL mới của dòng (Docs `Phieu-xuat-kho.md` mục 3.6).
- **Do người dùng**: được sửa lại số phân bổ.

---

## C. Combo, Đánh dấu đủ, dòng Tổng

### C1. Đánh dấu đủ
- **Hiện ở đâu**: cột "Đánh dấu đủ" của bảng hàng lệnh xuất (ô tích, người dùng không tích tay).
- **Công thức**: dòng thường: `đủ = (SL thực xuất ≥ SL yêu cầu)`. Dòng combo: `đủ = có ít nhất 1 hàng con VÀ mọi hàng con đều đủ`.
- **Nguồn**: `Services/OutboundOrders/OutboundOrderRules.cs:344, 367-370`; FE `features/xuat-kho/utils/outboundOrderForm.ts:295`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: HH_A yêu cầu 4, thực xuất 4 → đủ. HH_B yêu cầu 2, thực xuất 1 → chưa đủ. Combo có con HH_A (đủ) và HH_B (chưa đủ) → combo chưa đủ.
- **Biên**: thực xuất bằng yêu cầu thì **đủ**; thực xuất lớn hơn → cũng đủ nhưng FE hỏi "Số lượng thực xuất vượt quá yêu cầu".
- **Nút "Xuất đủ tất cả VTHH"**: gán `SL thực xuất = SL yêu cầu` cho dòng thường và hàng con combo; **bỏ qua** dòng combo và (loại 2, 3, 4) hàng có quy cách (`OutboundOrderLinesSection.tsx:270`). Ghi chú: ở loại 1 nút áp cho mọi hàng không quy cách.

### C2. SL các hàng con của combo
- **Công thức**: `SL hàng con = SL combo × SL của hàng đó trong định mức`, làm tròn 4. Khi **đổi SL combo**: tính lại **chỉ các hàng con thuộc định mức** (ghi đè số sửa tay, có hộp xác nhận nếu đã sửa tay); hàng thêm ngoài định mức bằng dấu "+" giữ nguyên.
- **Nguồn**: `features/xuat-kho/utils/outboundCombo.ts:35-52, 95-115`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: combo HH00019 định mức: 1 HH00014 + 2 HH00015. SL combo 4 → HH00014 = 4, HH00015 = 8. Đổi SL combo xuống 2 → 2 và 4. Nếu có thêm hàng ngoài định mức "HH00020 = 5" thì vẫn 5.
- **Mặc định**: dòng combo mới có SL = 1. Ở phiếu lập tay, SL combo chỉ dùng tính hàng con, không ghi sổ.

### C3. Dòng Tổng của lệnh xuất
- **Công thức**: `Tổng SL yêu cầu = Σ SL yêu cầu của dòng thường + dòng combo` (**bỏ hàng con**); `Tổng SL thực xuất = Σ SL thực xuất của dòng thường` (dòng combo không có SL thực xuất; hàng con không tính). Ghi chú không tính.
- **Nguồn**: `features/xuat-kho/utils/outboundOrderForm.ts:305-314`. `[ĐÃ XÁC MINH]` (đúng với Docs `Lenh-xuat-kho.md` mục 11-12).
- **Ví dụ**: dòng thường HH_A 2/1, HH_B 2/1; combo SL 1 (con 2/2). Tổng yêu cầu = 2 + 2 + 1 = 5; Tổng thực xuất = 1 + 1 = 2.
- **Biên**: nếu không có combo thì tổng là cộng thẳng.

### C4. Dòng Tổng của phiếu xuất
- **Công thức**: `Tổng SL xuất = Σ SL xuất các dòng thường ở cấp cao nhất` (**bỏ dòng combo, hàng con, ghi chú**).
- **Nguồn**: `features/xuat-kho/utils/outboundCombo.ts:126-128` (`detailTotal`). `[ĐÃ XÁC MINH]`
- **Ví dụ**: dòng 1 xuất 1, dòng 2 xuất 3, combo SL 2 (con 4 và 2) → Tổng = 1 + 3 = 4 (không +2, +6). **Lưu ý**: hàng con vẫn trừ tồn (6 đơn vị) dù không có trong Tổng. Bảng Tổng vì vậy **không phải** số tồn đã trừ khi có combo; muốn đối chiếu tồn phải cộng cả hàng con. `[SUY RA]` từ `OutboundReceiptPostings.From` (ghi sổ mọi dòng hàng không phải combo, `OutboundReceiptStock.cs:21-22`).

---

## D. Số chứng từ và ngày

### D1. Số lệnh/phiếu kế tiếp
- **Công thức**: `số kế tiếp = tiền tố + (số lớn nhất hiện có + 1), đệm số 0 cho đủ 5 chữ số`. Tiền tố: lệnh xuất **LXK**, phiếu xuất **PXK**, lệnh giao hàng **GHTVC**. Chỉ tính các mã bắt đầu bằng đúng tiền tố và phần sau là số; mã có chữ như `PXK-T1-01` bị bỏ qua. Người dùng sửa được; trùng thì bị chặn.
- **Nguồn**: `OutboundOrderRules.cs:20-23, 64-73`; `OutboundReceiptRules.cs:19, 101-104`; `DeliveryOrderRules.cs:95-106`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: đã có LXK00007 và LXK00010 (cách quãng) → số mới LXK00011 (không lấp số 8-9). Có sẵn `PXK-T1-06` → bị bỏ qua, nếu chỉ có mã dạng đó thì số mới là PXK00001.
- **Biên**: số lớn hơn 99999 vẫn tăng (6 chữ số trở lên), vì chỉ đệm tối thiểu 5.
- **Ghi chú**: danh sách số hiện có chỉ đọc chứng từ chưa xóa (`Live(domainId)`, `Infrastructure/MongoDb/Repositories/OutboundOrderRepository.cs:52`, `OutboundReceiptRepository.cs:61`), nên nếu xóa chứng từ mang số lớn nhất thì số đó có thể được cấp lại cho chứng từ mới. `[SUY RA]`; `[ĐÃ XÁC MINH]` `Live` lọc `IsDeleted == false` (`OutboundOrderRepository.cs:36-39`).

### D2. Ngày của phiếu xuất sinh từ lệnh
- **Quy tắc**: `Ngày xuất kho của phiếu = Ngày lập lệnh của lệnh` (không phải giờ bấm Hoàn thành). Sổ tồn lấy phần ngày.
- **Nguồn**: `OutboundOrderService.cs:266` (truyền `order.OrderDate`); `OutboundOrderRules.cs:398`. `[ĐÃ XÁC MINH]` **Lệch MISA có chủ đích** (Docs `Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 4).
- **Ví dụ**: lệnh lập ngày 05/11 10:00, hoàn thành ngày 08/11 → phiếu mang ngày 05/11. Muốn phiếu mang ngày khác, sửa Ngày lập lệnh trước khi Hoàn thành. Form lệnh có chú thích "Phiếu xuất kho sinh ra khi Hoàn thành sẽ lấy ngày này." (`OutboundOrderForm.tsx:600`).
- **Biên**: ngày tương lai không bị chặn. `[ĐÃ XÁC MINH]` theo Docs.

### D3. Hạn sử dụng của dòng
- **Quy tắc**: Hạn sử dụng chỉ lưu khi có Số lô (`ExpiryDate = lô có ? hạn : null`). Trên phiếu xuất, ô Hạn sử dụng **chỉ đọc** và tự điền theo lô; xóa lô thì xóa hạn. `OutboundOrderRules.cs:348`; `features/xuat-kho/components/LotSelect.tsx`. `[ĐÃ XÁC MINH]`

---

## E. Giao hàng

### E1. Hạn mức chở (kg)
- **Hiện ở đâu**: dòng cảnh báo đỏ ở form Điều phối.
- **Công thức**: `Hạn mức = Trọng tải khai báo quy ra kg` nếu trọng tải > 0 (`Tấn × 1000`, `Kg × 1`, làm tròn 2 chữ số); **không khai báo (trống hoặc 0)** thì mặc định **xe máy 55 kg, ô tô 2000 kg**. Lệnh **chụp** hạn mức lúc lập/sửa/điều phối lại; lệnh cũ chưa chụp (giá trị 0) dùng mặc định theo loại xe.
- **Vượt khi**: `Tổng khối lượng > Hạn mức` (lớn hơn; bằng thì không vượt). **Chỉ cảnh báo, BE không chặn.**
- **Nguồn**: `DeliveryOrderRules.cs:174-187` (`DefaultCapacityKg`, `DeclaredCapacityKg`, `CapacityKg`, `CapacityKgOf`, `IsOverCapacity`); hằng `55`/`2000` ở dòng 77, 80. `[ĐÃ XÁC MINH]`
- **Ví dụ**: xe OT-3 trọng tải 5 Tấn → hạn mức 5.000 kg. Xe XM-2 không khai báo → 55 kg. Hai phiếu 25 + 31 = 56 > 55 → cảnh báo; 25 + 30 = 55 → không cảnh báo.
- **Biên**: trọng tải 0,001 Tấn → 1 kg; trọng tải 0 → xem như chưa khai báo.
- **FE/BE**: FE lấy hạn mức từ xe đang chọn (`capacityOf`, `features/giao-hang/utils/deliveryOrderForm.ts:157`), nếu xe đã ngừng thì dùng hạn mức đã lưu trên lệnh; BE trả `capacityKg` và `overCapacity` khi xem chi tiết. Màn **xem** lệnh không hiện cảnh báo này (Docs mục 3.12).
- **Do người dùng**: Khối lượng từng phiếu gõ tay (mặc định 0,00; tối đa 2 chữ số thập phân; 0 ≤ KL ≤ 10.000.000) — phần mềm **không tự tính** khối lượng từ hàng hóa. `[ĐÃ XÁC MINH]` `DeliveryOrderRules.cs:74, 247`.

### E2. Tổng khối lượng và Tổng tiền COD của lệnh
- **Công thức**: `Tổng khối lượng = Σ khối lượng của mọi đơn trong lệnh`; `Tổng tiền COD = Σ số tiền COD của các đơn có bật Thu tiền COD` — **gồm cả đơn đã hủy và chưa giao**.
- **Nguồn**: `DeliveryOrderRules.cs:358-373` (`Recompute`). `[ĐÃ XÁC MINH]`
- **Ví dụ**: PXK00020 25 kg COD 1.000.000; PXK00022 30 kg COD 500.000; PXK00024 10 kg không COD → Tổng KL 65 kg; Tổng COD 1.500.000.
- **Đơn vị**: kg (2 số thập phân); đồng (2 số thập phân, tối đa 9.999.999.999.999).
- **Do người dùng**: số tiền COD gõ tay (bắt buộc > 0 khi bật công tắc); phiếu xuất chưa có giá nên không điền sẵn.

### E3. Tiền thực thu, tiền mặt, chuyển khoản
- **Công thức**: chỉ cộng các đơn **Giao hàng thành công có bật COD**: `Thực thu = Σ thực thu`; `Tiền mặt = Σ thực thu của đơn thanh toán Tiền mặt`; `Chuyển khoản = Σ thực thu của đơn Chuyển khoản`. Khi hoàn thành đơn có COD: hình thức mặc định Tiền mặt, thực thu mặc định = COD, điều kiện `0 ≤ thực thu ≤ COD`, tối đa 2 chữ số thập phân.
- **Hiển thị**: chưa có đơn COD nào thành công thì "Số tiền thực thu", "Tiền mặt", "Chuyển khoản" hiện "-" (API trả null).
- **Nguồn**: `DeliveryOrderRules.cs:361-370, 489-516`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: PXK00020 thu 1.000.000 tiền mặt; PXK00022 thu 300.000 chuyển khoản → Thực thu 1.300.000; Tiền mặt 1.000.000; Chuyển khoản 300.000.
- **Biên**: thực thu = 0 là hợp lệ (đơn thành công nhưng chưa thu); thực thu = COD + 1 bị chặn.

### E4. Còn thiếu
- **Hiện ở đâu**: cột "Còn thiếu" (ẩn mặc định), hàng Tổng cộng, màn xem lệnh, báo cáo Tổng hợp lệnh giao hàng.
- **Công thức (cả lệnh)**: `Còn thiếu = max(0, Tổng tiền COD − Tổng tiền thực thu)`. Đơn chưa thu coi như thiếu hết, **kể cả đơn chưa giao, đang giao, thất bại và đã hủy**; lệnh Đã hủy cũng tính (COD chưa thu). Giao diện chỉ hiện khi > 0, không thì "-".
- **Nguồn**: `DeliveryOrderRules.cs:380-386` (tính lúc đọc nên lệnh cũ có `TotalShort` lưu theo quy tắc cũ vẫn tự đúng). `[ĐÃ XÁC MINH]`
- **Ví dụ**: Tổng COD 1.500.000, thực thu 1.300.000 → còn thiếu 200.000. Nếu PXK00022 bị hủy: Tổng COD vẫn 1.500.000, thực thu 1.000.000 → còn thiếu **500.000** (không phải 0).
- **Không đổi**: "Số tiền còn thiếu" của **từng đơn** trong hộp Xác nhận hoàn thành chỉ là `COD của đơn − thực thu nhập` và chỉ hiện ở đơn Giao hàng thành công thu thiếu.
- **Docs cũ lệch**: `Giao-hang.md` mục 3.7 câu 8 và mục 3.8 A (chỉ tính đơn thành công) đã bị mục "Đổi quy tắc Còn thiếu (04/11/2026)" thay; code theo quy tắc mới.

### E5. Đơn đã hoàn tất / Tổng đơn
- **Công thức**: `Đã hoàn tất = số đơn ở trạng thái cuối (Giao hàng thành công + Đã hủy)`; `Tổng đơn = tổng số đơn của lệnh`. Hiện dạng "a/b".
- **Nguồn**: `DeliveryOrderRules.cs:159, 363-364`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: lệnh 3 đơn: 1 thành công, 1 đã hủy, 1 thất bại → "2/3"; đơn thất bại chưa tính vì chưa là trạng thái cuối.

### E6. Số lệnh thực hiện và Số đơn đang thực hiện của phương tiện
- **Công thức**: `Số lệnh thực hiện = số lệnh của xe ở trạng thái Đang vận chuyển + Hoàn thành + Đã hủy` (không đếm lệnh chưa chạy); `Số đơn đang thực hiện = Σ (Tổng đơn − Đã hoàn tất)` của các lệnh Đang vận chuyển; có lệnh đang chạy → xe **Chưa sẵn sàng**, không → **Sẵn sàng**.
- **Nguồn**: `DeliveryOrderRules.cs:564-570`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: xe OT-1 có 3 lệnh Hoàn thành → Số lệnh thực hiện = 3, Sẵn sàng. Xe OT-3 đang chạy GHTVC00003 (3 đơn, 2 xong) và đã có 0 lệnh khác → Số lệnh thực hiện = 1, đơn đang thực hiện = 1, Chưa sẵn sàng.

### E7. Hàng Tổng cộng của danh sách lệnh giao hàng
- **Công thức**: cộng 5 cột tiền (Thu tiền COD, Số tiền thực thu, Tiền mặt, Chuyển khoản, Còn thiếu) trên **toàn bộ kết quả sau lọc** (không chỉ trang đang xem). Còn thiếu cộng `max(0, COD − thực thu)` của từng lệnh.
- **Nguồn**: API `POST delivery-orders/query` trả `totals` (Docs `Giao-hang.md` mục 4.2; `Services/DeliveryOrders/DeliveryOrderQueryEngine.cs`). `[ĐÃ XÁC MINH]` mô tả API, `[CHƯA XÁC MINH]` từng dòng cộng trong `DeliveryOrderQueryEngine.cs` (chưa đọc hết 372 dòng).
- **Ví dụ**: 2 lệnh: A (COD 100.000, thực thu 0), B (COD 500.000, thực thu 320.000) → Còn thiếu tổng = 100.000 + 180.000 = 280.000.

### E8. Lộ trình Google Maps (nút hỗ trợ xem đường)
- **Quy tắc**: điểm đi = địa chỉ kho xuất; điểm giao theo thứ tự đang hiển thị, bỏ đơn **Đã hủy**; hai điểm liền nhau cùng địa chỉ (không phân biệt hoa thường, bỏ khoảng trắng thừa) gộp một; **tối đa 10 điểm giao** (nhiều hơn lấy 10 đầu); xe máy `two-wheeler`, còn lại `driving`. **Không tính quãng đường, không lưu gì.**
- **Nguồn**: `features/giao-hang/utils/deliveryRoute.ts:9-10, 54`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: 12 đơn không hủy → chỉ 10 đơn đầu vào lộ trình và báo "Google Maps chỉ nhận tối đa 10 điểm giao".
- **Quãng đường và tối ưu lộ trình**: **chưa làm** (hiện "-" hoặc "CXĐ"), `[ĐÃ XÁC MINH]` BE luôn trả null.

---

## F. Số liệu tính lúc đọc (không lưu)

### F1. Tình trạng vận chuyển của lệnh xuất kho
- **Công thức**: `Tình trạng vận chuyển(lệnh) = Tình trạng vận chuyển của phiếu xuất sinh ra (tra theo ReceiptId)`; lệnh chưa có phiếu hoặc phiếu không tìm thấy → **Chưa giao hàng**. Lọc theo cột này lọc trên giá trị đã tính.
- **Nguồn**: `OutboundOrderRules.cs:479-486`; `OutboundOrderService.cs:149`. `[ĐÃ XÁC MINH]`
- **Ví dụ**: lệnh LXK00010 → phiếu PXK00020 đang "Đang giao hàng" → cột của lệnh "Đang giao hàng". Xóa PXK00020 → "Chưa giao hàng". Trường `ShippingStatus` cũ lưu trong dữ liệu lệnh không còn được đọc.

### F2. Hàng Tổng khi lọc phiếu/lệnh xuất kho
`[CHƯA XÁC MINH]`: danh sách lệnh và phiếu xuất có hay không có hàng cộng ở cuối bảng chính. Đã tìm trong `OutboundOrderTable.tsx`, `OutboundReceiptTable.tsx` (chưa thấy hàng Tổng cho bảng chính; chỉ khung Chi tiết hàng hóa có dòng Tổng).

---

## Bảng tóm tắt công thức

| # | Tên số | Công thức (ký hiệu) | Làm tròn | Nguồn |
|---|---|---|---|---|
| A1 | SL chính | SL × tỷ lệ (hoặc ÷) | 4 chữ số, ra xa 0 | `OpeningStockRules.cs:64` |
| A2 | SL chính từng dòng quy cách | dòng cuối = tổng − đã phân bổ | 4 | `OutboundReceiptStock.cs:18-42` |
| A3 | SL thực xuất hàng quy cách | Σ SL quy cách | 4 | `OutboundOrderRules.cs:226-237` |
| B1 | Tồn khả dụng khi lưu | tồn sổ + phần chính phiếu đã xuất | 4 | `OutboundReceiptStock.cs:75-90` |
| B2 | Vượt tồn | cần > có (3 tầng) | 4 | `OutboundReceiptStock.cs:100-141` |
| B3 | Còn lại của lô (FE) | tồn − Σ dòng khác cùng khóa | 4 | `outboundStock.ts:94-114` |
| C1 | Đánh dấu đủ | thực xuất ≥ yêu cầu; combo = mọi con đủ | — | `OutboundOrderRules.cs:344, 369` |
| C2 | SL con combo | SL combo × SL định mức | 4 | `outboundCombo.ts:35-52` |
| C3 | Tổng lệnh | bỏ hàng con, tính combo ở SL yêu cầu | 4 | `outboundOrderForm.ts:305-314` |
| C4 | Tổng phiếu | bỏ combo, con, ghi chú | — | `outboundCombo.ts:126-128` |
| D1 | Số chứng từ kế tiếp | max + 1, đệm 5 chữ số | — | `OutboundOrderRules.cs:64-73` |
| D2 | Ngày phiếu từ lệnh | = Ngày lập lệnh | phần ngày | `OutboundOrderService.cs:266` |
| E1 | Hạn mức chở | trọng tải (Tấn×1000/Kg) hoặc 55/2000 | 2 | `DeliveryOrderRules.cs:174-187` |
| E2 | Tổng KL, Tổng COD | Σ đơn (COD gồm cả đơn hủy) | 2 | `DeliveryOrderRules.cs:358-373` |
| E3 | Thực thu/Tiền mặt/CK | Σ đơn thành công có COD | 2 | `DeliveryOrderRules.cs:361-370` |
| E4 | Còn thiếu | max(0, COD − thực thu) cả lệnh | 2 | `DeliveryOrderRules.cs:380-386` |
| E5 | Đã hoàn tất/Tổng | đơn cuối / tổng đơn | — | `DeliveryOrderRules.cs:364` |
| E6 | Số lệnh thực hiện | #lệnh (Đang VC + HT + Hủy) | — | `DeliveryOrderRules.cs:564-570` |
| F1 | Tình trạng VC của lệnh | = của phiếu sinh ra | — | `OutboundOrderRules.cs:479` |

*Chưa kiểm render Mermaid (file này không có sơ đồ).*


---

<!-- Nhóm: Điều chuyển, kiểm kê, lắp ráp, sổ tồn kho -->
# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: công thức và quy tắc tính

**File này trả lời câu hỏi**: mỗi con số trên các màn của nhóm được tính ra sao (quy đổi đơn vị, chênh lệch, tình trạng, tồn, số sổ sách kiểm kê, số đã xuất/đã nhập của lệnh), làm tròn thế nào, khi nào bị loại trừ, và tự tính tay thế nào.
Mỗi công thức có: nơi hiển thị, công thức bằng lời và ký hiệu, đơn vị, làm tròn, điều kiện loại trừ, ví dụ tính tay từng bước, một trường hợp biên, nguồn `file:dòng`, và ghi rõ giao diện hay phần mềm máy chủ tính (hoặc người dùng nhập tay).
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]`. Đường dẫn BE tính từ `kho-backend/`, FE từ `kho-portal/`.

**Quy ước ký hiệu**: SL = số lượng; ĐVT = đơn vị tính; "ĐVT chính" = đơn vị tính gốc của hàng, mọi phép tính tồn đều quy về đơn vị này; `r` = tỷ lệ chuyển đổi; `Q` = số lượng theo ĐVT của dòng; `M` = số lượng theo ĐVT chính.

| Mã | Công thức | Hiển thị ở |
|---|---|---|
| F1 | Quy đổi SL sang ĐVT chính | mọi phiếu/lệnh, cột "theo ĐVT chính" |
| F2 | Cách phiếu điều chuyển ghi tồn hai kho | Tồn kho kho xuất, kho nhập |
| F3 | Chênh lệch điều chuyển | khung Chi tiết hàng hóa, form, hộp Xử lý chênh lệch |
| F4 | Tình trạng thực hiện của phiếu điều chuyển | thẻ tình trạng, cột Tình trạng thực hiện |
| F5 | Chia SL cho các dòng mã quy cách | ghi sổ hàng quy cách |
| F6 | Tồn của hàng hóa / "tồn còn lại của lô" | Vật tư hàng hóa, chọn lô |
| F7 | Kiểm tra không âm theo dòng thời gian | thông báo chặn xuất/xóa/sửa |
| F8 | Kiểm kê: số sổ sách, chênh lệch, xử lý, quy đổi | phiếu kiểm kê |
| F9 | Kiểm kê: "Đã xử lý" | cột Đã xử lý |
| F10 | Lắp ráp/tháo dỡ: SL linh kiện (thành phẩm) theo định mức | bảng Linh kiện / Thành phẩm tháo dỡ |
| F11 | Lệnh: số đã xuất/đã nhập, đủ/thiếu/thừa theo từng dòng | cột Số lượng đã xuất/đã nhập |
| F12 | Phiếu Nhập kho xử lý chênh lệch (điều chuyển) | SL nhập của phiếu nhập |
| F13 | Phiếu Nhập khác/Xuất khác lập từ kiểm kê | dòng hàng của phiếu |
| F14 | Hạn mức làm tròn tổng hợp (bảng tóm tắt làm tròn) | toàn nhóm |

---

## F1. Quy đổi số lượng sang đơn vị chính

- **Hiển thị ở**: cột "SL điều chuyển theo ĐVT chính", "SL thực nhận theo ĐVT chính", "Số lượng yêu cầu theo ĐVT chính", các cột quy đổi của kiểm kê.
- **Công thức**: nếu phép quy đổi của đơn vị là **Nhân**: `M = Q × r`. Nếu là **Chia**: `M = Q ÷ r`. Đơn vị: ĐVT chính của hàng. **Làm tròn 4 chữ số lẻ**, nửa lên (cách làm tròn "ra xa số 0").
- **Loại trừ**: dòng ĐVT chính thì `r = 1`. Tỷ lệ chuyển đổi luôn do máy chủ tính từ khai báo của hàng, **bỏ qua** tỷ lệ client gửi lên (Docs `Phieu-dieu-chuyen.md` mục 11.7).
- **Ví dụ**: nước suối, ĐVT chính là Chai, 1 Thùng = 24 Chai (Nhân). Chuyển 3 Thùng: `M = 3 × 24 = 72` Chai. Ví dụ Chia: ĐVT chính Thùng, đơn vị Chai với `r = 24` (Chia): 30 Chai → `30 ÷ 24 = 1,25` Thùng.
- **Biên**: `r = 3` (Chia), 1 đơn vị: `1 ÷ 3 = 0,3333…` → làm tròn 0,3333; 2 đơn vị: `2 ÷ 3 = 0,6666…` → 0,6667. Cộng 3 dòng 1 đơn vị lẻ = 0,9999 chứ không phải 1 nên khi chia cho dòng quy cách có bước dồn phần dư (F5).
- **Nguồn**: `KhoApi/Services/OpeningStocks/OpeningStockRules.cs:51` (`Decimals = 4`), `:64-65` (công thức) `[ĐÃ XÁC MINH]`. Giao diện cũng có hàm cùng tên `computeMainQuantity` (dùng ở `kho-portal/features/lap-rap-thao-do/utils/assemblyOrderForm.ts:80-86`): **FE tính để hiển thị tức thì, BE tính lại và là số chính thức** khi lưu `[ĐÃ XÁC MINH]` cho lệnh lắp ráp (Docs `Lap-rap-thao-do.md` mục 11.2); với phiếu điều chuyển BE bỏ qua tỷ lệ client (Docs mục 11.7).
- **Riêng kiểm kê** dùng làm tròn **2 chữ số lẻ** (xem F8), không phải 4 `[ĐÃ XÁC MINH]` `KhoApi/Services/Stocktakes/StocktakeRules.cs:69`.

---

## F2. Phiếu điều chuyển ghi tồn hai kho

- **Hiển thị ở**: tồn kho xuất giảm, tồn kho nhập tăng (cột Số lượng tồn, báo cáo tồn, Thẻ kho).
- **Công thức** (mỗi dòng hàng thường hoặc hàng con combo; theo ĐVT chính): 
  - Kho xuất: **ghi âm** `−M_điều_chuyển` (cùng lô, hạn, quy cách của dòng).
  - Kho nhập: **ghi dương** `+M_thực_nhận`, **chỉ khi SL thực nhận lớn hơn 0**.
  - Cả hai ghi theo **Ngày điều chuyển** của phiếu (phần ngày, bỏ giờ).
  - Phần chênh lệch `M_điều_chuyển − M_thực_nhận` **không nằm ở kho nào** cho đến khi "Xử lý chênh lệch" (F12).
- **Loại trừ**: dòng combo và dòng ghi chú **không ghi sổ**. Dòng nhập có SL thực nhận bằng 0 không ghi.
- **Ví dụ**: phiếu PDC00005, ngày 05/11/2026, từ Kho A sang Kho B, hàng "Bàn" chuyển 10 cái. Lúc lập: thực nhận 0. Kho A: 40 − 10 = 30; Kho B: giữ nguyên (ví dụ 5). Hàng tới, thủ kho Sửa phiếu nhập thực nhận 8: sổ chỉ áp **biến động ròng**: Kho A không đổi (vẫn −10), Kho B +8 → 13. Hai cái còn thiếu nằm "trên đường", không thuộc kho nào.
- **Biên**: sửa phiếu từ thực nhận 8 xuống 3: Kho B bị trừ 5. Nếu Kho B đã xuất bớt hàng khiến tồn kho B thành âm tại một ngày nào đó thì bị chặn `KHO_STOCK_REVERSE_NOT_ALLOWED` (F7).
- **Nguồn**: `KhoApi/Services/TransferReceipts/TransferReceiptPostings.cs:34-52` (Issues, âm), `:54-76` (Receipts, dương; điều kiện `ReceivedQuantity > 0`), `:79-80` (ngày chứng từ), `:16` (cộng 1.000.000.000 vào khóa dòng nhập để không trùng dòng xuất) `[ĐÃ XÁC MINH]`. Gọi ghi sổ: `TransferReceiptService.cs:278` (thêm), `:343` (sửa), `:372` (xóa) `[ĐÃ XÁC MINH]`.
- **Ai tính**: máy chủ.

---

## F3. Chênh lệch điều chuyển

- **Hiển thị ở**: cột "Chênh lệch", hộp Xử lý chênh lệch ("SL chênh lệch").
- **Công thức**: `Chênh lệch = M_điều_chuyển − M_thực_nhận` (theo ĐVT chính). Dòng combo và ghi chú luôn bằng 0. Dương: hiện chữ đen; âm (khi người dùng đang gõ nhập vượt): chữ đỏ trong ngoặc, ví dụ `(3,00)`. Sau khi lưu, chênh lệch luôn ≥ 0 vì thực nhận không được vượt điều chuyển.
- **Làm tròn**: theo F1 (4 chữ số) vì cả hai vế là số ĐVT chính đã làm tròn.
- **Ví dụ**: điều chuyển 12 Thùng (mỗi Thùng = 24 Chai) = 288 Chai; thực nhận 11 Thùng = 264 Chai → chênh lệch 24 Chai (hiện 24,00).
- **Biên**: thực nhận bằng đúng điều chuyển → chênh lệch 0, "Đánh dấu đủ" được tích. Thực nhận lớn hơn điều chuyển → bị chặn ở bước Lưu.
- **Nguồn**: `TransferReceiptRules.cs:516-517` (tính), `:303` (chặn vượt) `[ĐÃ XÁC MINH]`. Tô đỏ ngoặc: do giao diện (`kho-portal/features/dieu-chuyen/utils/transferReceiptForm.ts`) `[SUY RA]` từ Docs `Phieu-dieu-chuyen.md` mục 11.4 (chưa đọc đúng dòng FE).
- **Ai tính**: giao diện tính ngay khi gõ để hiển thị; máy chủ tính lại và lưu khi bấm Lưu.

---

## F4. Tình trạng thực hiện của phiếu điều chuyển

- **Hiển thị ở**: thẻ "Theo dõi tình trạng", cột "Tình trạng thực hiện", bộ lọc.
- **Công thức** (cộng theo ĐVT chính, các dòng hàng thường và hàng con combo; **bỏ** dòng combo và ghi chú):
  - `Tổng_nhận = Σ M_thực_nhận`; `Tổng_chuyển = Σ M_điều_chuyển`.
  - `Tổng_nhận = 0` → **Chờ nhập kho**.
  - `0 < Tổng_nhận < Tổng_chuyển` → **Nhập một phần**.
  - `Tổng_nhận ≥ Tổng_chuyển` → **Đã nhập đủ**.
- **Ví dụ**: phiếu 3 dòng: chuyển 10, 20, 5 (tổng 35); thực nhận 10, 15, 0 (tổng 25) → 25 < 35 → **Nhập một phần**. Điền thực nhận 10, 20, 5 → 35 ≥ 35 → **Đã nhập đủ**.
- **Biên**: dòng "Điều chuyển đủ tất cả VTHH" làm thực nhận = điều chuyển cho mọi dòng → Đã nhập đủ ngay. Xử lý chênh lệch **không** đổi tình trạng (vẫn Nhập một phần vì SL thực nhận không đổi).
- **Lưu ý**: tình trạng tính trên **tổng**, không theo từng dòng. Vì từng dòng không được nhận vượt, "Đã nhập đủ" thực tế chỉ xảy ra khi mọi dòng đều đủ.
- **Nguồn**: `TransferReceiptRules.cs:506-513` `[ĐÃ XÁC MINH]`; giá trị enum `Enums/Kho/TransferReceiptEnums.cs:27-37`.
- **Đánh dấu đủ** (ô tích chỉ xem): dòng thường: `M_thực_nhận ≥ M_điều_chuyển`; dòng combo: đủ khi có ít nhất một hàng con và mọi hàng con đủ; ghi chú: không. `TransferReceiptRules.cs:520-526` `[ĐÃ XÁC MINH]`.
- **Ai tính**: máy chủ (lưu sẵn để lọc); giao diện cũng tính để hiện thẻ tình trạng khi đang gõ.

---

## F5. Chia số lượng cho các dòng mã quy cách

- **Hiển thị ở**: không hiện trực tiếp; ảnh hưởng số ghi vào sổ cho hàng có quy cách/serial.
- **Công thức**: mỗi dòng quy cách có `Q_i` (xuất hoặc nhập). `M_i = Q_i × r` (hoặc `÷ r`), làm tròn 4 chữ số, **chỉ cho dòng có `Q_i > 0`** (dòng 0 luôn 0). Sau đó **phần dư làm tròn** `Tổng_M_của_dòng_hàng − Σ M_i` được cộng vào **dòng quy cách cuối cùng có `Q > 0`** để tổng các dòng đúng bằng số đã lưu ở dòng hàng.
- **Ví dụ**: hàng X, ĐVT chính là Thùng, đơn vị Chai, `r = 3` (Chia). Ba quy cách cùng xuất 1 Chai. Tổng dòng hàng `3 ÷ 3 = 1,0000`. `M_1 = 0,3333`, `M_2 = 0,3333`, `M_3 = 0,3333`; tổng 0,9999; dư `1,0000 − 0,9999 = 0,0001` cộng vào dòng cuối → `M_3 = 0,3334`. Tổng ghi sổ = 1,0000.
- **Biên**: nếu quy cách cuối cùng có SL nhập 0 thì phần dư dồn vào quy cách có SL > 0 đứng cuối, không dồn vào dòng 0.
- **Nguồn**: `TransferReceiptPostings.cs:21-31` `[ĐÃ XÁC MINH]`; cách làm tương tự với Tồn đầu kỳ: `Services/Stock/StockLogic.cs:140-157`.
- **Ai tính**: máy chủ.

---

## F6. Tồn của hàng hóa, tồn theo kho/lô/quy cách

- **Hiển thị ở**: cột **Số lượng tồn** trang Vật tư hàng hóa, nút Sắp hết hàng/Hết hàng, "tồn còn lại của lô", cột Số lượng tồn của hộp Chọn mã quy cách, báo cáo tồn.
- **Công thức**: 
  - Số dư một **khóa** = `Σ M` của các dòng sổ đang **Hiệu lực** có cùng khóa. Khóa gồm: hàng + kho + số lô + hạn sử dụng + **toàn bộ giá trị quy cách** (kể cả serial). So sánh **không phân biệt hoa thường** và **bỏ khoảng trắng hai đầu**.
  - Tồn của hàng (trang Vật tư hàng hóa) = tổng số dư của hàng đó trên **mọi kho, mọi lô, mọi quy cách**, theo ĐVT chính.
- **Loại trừ**: dòng sổ "Đã hoàn tác" không tính. Combo không có tồn riêng (tồn nằm ở hàng con).
- **Ví dụ**: hàng Bàn có số dư: Kho A lô L1 = 30; Kho A lô L2 = 5; Kho B không lô = 13. Tồn trên trang Vật tư hàng hóa = 30 + 5 + 13 = 48. "Tồn còn lại của lô L1 tại Kho A" = 30.
- **Biên**: "Lô1" và " lô1 " cho cùng một khóa (chuẩn hóa chữ thường, bỏ khoảng trắng) nên cộng chung số dư; hạn sử dụng khác nhau thì là khóa khác.
- **Nguồn**: `StockLogic.cs:29` (chuẩn hóa), `:32-34` (khóa), `StockRepositories.cs:766` (tổng theo hàng, `SumByItemAsync`), `StockLedger.cs:238-240` (`StockBalanceItemStockProvider` cấp tồn cho trang Vật tư hàng hóa) `[ĐÃ XÁC MINH]`. Nơi hiển thị cột tồn ở giao diện: `kho-portal/features/vat-tu-hang-hoa` (có chuỗi "Số lượng tồn", `[SUY RA]`).
- **Ai tính**: máy chủ (số dư tính sẵn, cộng/trừ mỗi lần ghi sổ).

---

## F7. Kiểm tra "không âm tại mọi ngày chứng từ"

- **Hiển thị ở**: thông báo chặn khi lưu/sửa/xóa chứng từ làm đổi tồn.
- **Công thức**: với mỗi khóa bị đụng tới, máy chủ xếp các dòng sổ **đang hiệu lực** (đã bỏ dòng của chứng từ đang sửa/xóa) theo `(ngày chứng từ, Seq)` rồi thêm biến động mới vào **cuối ngày chứng từ** của nó (`Seq = lớn nhất`). Cộng dồn từ đầu: nếu số dư chạy **xuống dưới 0** ở bất kỳ điểm nào thì chặn.
  - Nếu vi phạm do **dòng xuất mới** → `KHO_STOCK_NEGATIVE_NOT_ALLOWED`.
  - Nếu vi phạm do **gỡ/giảm/dời một dòng nhập** → `KHO_STOCK_REVERSE_NOT_ALLOWED`, kèm số chứng từ xuất đầu tiên làm số dư âm (không xác định được thì ghi "khác").
- **Ví dụ** (hàng H, kho A): 
  - (a) 01/11 Nhập 10 (Seq 1); 05/11 Xuất 6 (Seq 2). Số dư lần lượt 10, 4.
  - (b) Xóa phiếu nhập: dòng thời gian còn −6 ở 05/11 → âm → chặn, thông báo nêu số phiếu xuất.
  - (c) Sửa phiếu nhập giảm 10 → 5: 5, rồi 5 − 6 = −1 ở 05/11 → chặn.
  - (d) Tạo phiếu xuất mới ngày 30/10 (lùi ngày) số 1: điểm đầu tiên là −1 ngày 30/10 → chặn `NEGATIVE` dù hôm nay tồn đủ.
  - (e) Sửa phiếu nhập 10 → 6: 6, rồi 0 → hợp lệ.
- **Biên**: hai chứng từ **cùng ngày**: thứ tự theo `Seq` (ghi trước tính trước), không áp quy tắc "nhập trước xuất sau". Sửa một phiếu chỉ đổi **ngày** (biến động ròng bằng 0) vẫn bị kiểm vì khóa vẫn bị đụng tới. Dời ngày nhập ra sau ngày xuất → âm → chặn.
- **Đồng thời**: ngoài kiểm dòng thời gian, bước trừ số dư dùng cập nhật có điều kiện ("chỉ trừ khi số dư ≥ số trừ"); hai yêu cầu cùng xuất 3 khi còn 4 → đúng một yêu cầu thành công (đã thử Mongo thật theo Docs `So-tac-dong-ton-kho.md` mục 8).
- **Nguồn**: `StockLogic.cs:44-53` (xếp và cộng dồn), `:85-109` (kế hoạch, biến động ròng), `:115-130` (kiểm tra), `StockLedger.cs:159-163` (gọi kiểm tra; `dryRun` chỉ kiểm không ghi), `:116-130` (chọn mã lỗi và tham số), `:182-195` (trừ có điều kiện, quay lui) `[ĐÃ XÁC MINH]`.
- **Ai tính**: máy chủ.

---

## F8. Kiểm kê: số sổ sách, số kiểm kê, chênh lệch, Xử lý

### F8.1 Theo sổ sách (cột "Theo sổ sách")
- **Công thức**: `Sổ_sách = Σ M` của các dòng sổ **đang Hiệu lực**, thuộc **các kho của phiếu**, có `ngày chứng từ ≤ Kiểm kê đến ngày`, gộp theo khóa của "Chi tiết theo" (loại 0: theo hàng; loại 1: hàng + lô + hạn; loại 2: hàng + bộ quy cách; loại 3: cả hai). Làm tròn 2 chữ số. Đơn vị: ĐVT chính.
- **Lọc hàng vào phiếu** (chụp một lần lúc lưu): "Tất cả VTHH" và "Theo nhóm VTHH": hàng còn sử dụng, không combo, tổng tồn đến ngày **> 0** và (loại 1 đến 3) dòng chi tiết **> 0**; "Vật tư hàng hóa" (chọn cụ thể): **giữ cả dòng tồn 0**. Nhóm không lấy nhóm con.
- **Ví dụ**: hàng H ở Kho A: 01/11 nhập 20, 02/11 nhập 5. Phiếu "Kiểm kê đến ngày 01/11" → Sổ_sách = 20. Phiếu đến 02/11 → 25. Hôm sau có phiếu xuất 03/11 trừ 10 không ảnh hưởng phiếu đến 02/11. Bấm **Lấy lại số tồn** chỉ tính lại **đến đúng ngày đó**, không tính đến hôm nay.
- **Biên**: nếu sau khi tạo phiếu, chứng từ cũ bị sửa/xóa thì "Lấy lại số tồn" cho số khác (vì chỉ tính các dòng đang hiệu lực hiện tại). Hàng tồn 0 tại thời điểm tạo không vào phiếu ("Tất cả") dù sau này có tồn.
- **Nguồn**: `KhoApi/Services/Stocktakes/StocktakeBook.cs:126` (loại trừ tồn 0), `:155` (dòng chi tiết > 0); `Infrastructure/MongoDb/Repositories/StockRepositories.cs:105` (`SumBookAsync`) `[ĐÃ XÁC MINH]`; làm tròn `StocktakeRules.cs:69,570`.

### F8.2 Theo kiểm kê quy ra ĐVT chính (`CountedMain`)
- **Công thức**: dòng thường: `Kiểm_kê_chính = Q_nhập × r` (hoặc `÷ r`), làm tròn 2 chữ số. Dòng **serial** (loại 2, 3): người dùng nhập 0 hoặc 1 (có hay không có serial đó): nhập 0 → 0; nhập 1 → bằng **Theo sổ sách của serial đó** (nếu sổ sách có), nếu sổ sách bằng 0 (serial thừa) thì quy theo ĐVT đang chọn.
- **Ví dụ**: nước suối 1 Thùng = 12 Chai. Sổ sách 40 Chai. Đếm được 3 Thùng → `3 × 12 = 36` Chai. Serial: thép tấm TT5-0101 nhập tồn 50 kg (ĐVT chính kg, 1 Bao = 50 kg). Đếm "1" → 50 kg → chênh lệch 0. Đếm "0" → 0 → chênh −50. Serial thừa (sổ 0), chọn ĐVT Bao, nhập 1 → `1 × 50 = 50`.
- **Biên**: hàng chưa khai báo ĐVT chính: ĐVT trống, không đổi được. Loại 0, 1 đổi được ĐVT; loại 2, 3 chỉ ĐVT chính (nhưng dòng serial thừa được chọn ĐVT quy đổi).
- **Nguồn**: `StocktakeRules.cs:128-136` (`ToMain`), `:181-186` (`CountedMainOf`) `[ĐÃ XÁC MINH]`. Giao diện cũng tính tại chỗ khi gõ để hiện chênh lệch tức thì (Docs `Kiem-ke.md` mục 8.3); BE tính lại khi lưu.

### F8.3 Chênh lệch và Xử lý
- **Công thức**: `Chênh_lệch = Kiểm_kê_chính − Sổ_sách` (làm tròn 2 chữ số). `> 0` → Xử lý = **Nhập kho** (thừa); `< 0` → **Xuất kho** (thiếu); `= 0` → **Không xử lý**. Âm hiển thị đỏ có dấu âm; dương chữ đen.
- **Ví dụ**: sổ 25, đếm 22 → −3 → "Xuất kho" 3. Sổ 25, đếm 27 → +2 → "Nhập kho" 2. Sổ 0 (hàng chọn tay), đếm 0 → 0 → "Không xử lý".
- **Biên**: dòng chưa nhập số đếm: mặc định 0, chênh lệch = −Sổ_sách (lập phiếu xuất ngay vẫn được). Khi Hoàn thành, mọi dòng chưa nhập lấy 0 và thành "Đã kiểm kê".
- **Phẩm chất**: `Còn tốt 100% + Kém phẩm chất + Mất phẩm chất` **nên bằng** Theo kiểm kê; lệch chỉ cảnh báo trên giao diện, máy chủ không chặn, **không ảnh hưởng phiếu xử lý** (phiếu chỉ dựa trên Sổ sách và Kiểm kê).
- **Nguồn**: `StocktakeRules.cs:123` (chênh lệch), `:126-127` (Xử lý), `:198-199` (cờ cần nhập/xuất) `[ĐÃ XÁC MINH]`.
- **Ai tính**: giao diện tính tức thì khi gõ; máy chủ tính lại và lưu khi bấm Lưu/Hoàn thành.

---

## F9. Kiểm kê: "Đã xử lý"

- **Hiển thị ở**: cột/ô "Đã xử lý".
- **Công thức**: `NeedInbound` = có ít nhất một dòng chênh lệch > 0; `NeedOutbound` = có ít nhất một dòng chênh lệch < 0. "Đã xử lý" = **có ít nhất một phiếu xử lý** VÀ (không cần nhập **hoặc** đã có phiếu nhập) VÀ (không cần xuất **hoặc** đã có phiếu xuất).
- **Loại trừ**: nếu **chưa có phiếu xử lý nào**, ô này do người dùng **tích tay**; từ khi có phiếu, hệ thống tự tính lại ở mọi lần ghi và không cho tích tay.
- **Ví dụ**: phiếu có dòng thiếu (−3) và dòng thừa (+2): cần cả nhập và xuất. Chỉ lập phiếu xuất → chưa tích; lập thêm phiếu nhập → tích. Xóa phiếu nhập → bỏ tích. Phiếu chỉ có dòng thiếu: lập phiếu xuất là đủ.
- **Biên**: phiếu không có dòng lệch nào mà người dùng tích tay → giữ giá trị tích tay; nếu sau đó lập phiếu thì tự tính.
- **Nguồn**: `StocktakeRules.cs:198-201` (cờ và tự tính), `:208-213` (công thức) `[ĐÃ XÁC MINH]`.
- **Ai tính**: máy chủ.

---

## F10. Lắp ráp / Tháo dỡ: số lượng theo định mức

- **Hiển thị ở**: cột "Số lượng yêu cầu" của bảng Linh kiện (lắp ráp) hoặc Thành phẩm tháo dỡ (tháo dỡ).
- **Công thức**: `SL_linh_kiện = M_thành_phẩm × SL_định_mức`, làm tròn 4 chữ số; `M_thành_phẩm` là SL thành phẩm (hoặc hàng hóa bị tháo) **theo ĐVT chính**. ĐVT của linh kiện lấy theo đơn vị khai báo trong định mức.
- **Loại trừ**: hàng trong định mức đã ngừng sử dụng hoặc không có trong danh sách linh kiện bị bỏ (giao diện báo số hàng bị bỏ); Combo không được chọn làm linh kiện.
- **Ví dụ** (số trong ảnh MISA ghi ở Docs): thành phẩm HH00012 yêu cầu 3, định mức 0,20 của HH00008 và 0,10 của HH00002 → 0,60 và 0,30. Thành phẩm HH00009 yêu cầu 1 → linh kiện HH00005 12,00; HH00007 2,50 (định mức 12 và 2,5). Đổi ĐVT thành phẩm sang Thùng (1 Thùng = 6 cái): 2 Thùng → `M = 12` cái; linh kiện HH00008 = `12 × 0,20 = 2,40`.
- **Biên**: định mức 0,15, `M = 0,3333` → `0,3333 × 0,15 = 0,049995` → làm tròn 4 chữ số = **0,0500**.
- **Cập nhật tự động hay tay**: sửa SL/ĐVT thành phẩm thì các dòng linh kiện **sinh từ định mức** tính lại (hỏi xác nhận nếu bạn đã sửa tay); dòng thêm tay giữ nguyên. Khi lệnh đã có phiếu thì thành phẩm bị khóa và **không tự tính lại** nữa. Máy chủ **không ép bằng định mức**: lưu đúng số giao diện gửi lên (SL linh kiện có thể nhập tay khác định mức).
- **Nguồn**: FE `kho-portal/features/lap-rap-thao-do/utils/assemblyOrderForm.ts:98-119` (`buildComponentsFromBom`), `:121-132` (`applyProductItem`), `:134` (`hasEditedBom`) `[ĐÃ XÁC MINH]`; BE chỉ lưu và tính `mainQuantity` từ ĐVT: Docs `Lap-rap-thao-do.md` mục 11.2; điều kiện quy đổi `AssemblyOrderRules.cs` `[SUY RA]`.
- **Ai tính**: **giao diện** tính SL linh kiện từ định mức; BE không tính lại định mức, chỉ kiểm hợp lệ (SL > 0, tối đa 4 chữ số lẻ).

---

## F11. Lệnh lắp ráp/tháo dỡ: số đã xuất/đã nhập theo từng dòng; đủ, thiếu, thừa

- **Hiển thị ở**: cột "Số lượng đã nhập" (thành phẩm) / "Số lượng đã xuất" (linh kiện), luôn theo ĐVT chính; các nút Lập phiếu; cảnh báo thừa.
- **Công thức**: **không lưu cứng**, tính lúc đọc từ các phiếu Xuất khác/Nhập khác chưa xóa có tham chiếu tới lệnh. Với mỗi dòng phiếu (bỏ combo, ghi chú), dùng `SL theo ĐVT chính đã lưu của dòng phiếu`:
  1. Dòng phiếu có **mã dòng nguồn** (`sourceLineNo`) trùng số dòng một dòng lệnh **và cùng mã hàng** → cộng thẳng vào dòng lệnh đó (kể cả khi người dùng tách một dòng thành nhiều dòng khác lô/kho).
  2. Dòng còn lại (tự thêm, mã nguồn không còn, hoặc đã đổi mã hàng) → cộng theo **mã hàng** vào dòng lệnh cùng mã còn **thiếu** đầu tiên theo thứ tự trong lệnh; hết chỗ thiếu thì cộng hết vào **dòng cuối cùng** cùng mã (thành thừa). Mã hàng không có trong lệnh thì không tính vào dòng nào.
  - Đủ/thừa: `đã ≥ yêu cầu`; thiếu: `đã < yêu cầu`. Còn thiếu để lập phiếu mới: `yêu cầu − đã` (chỉ dòng còn thiếu).
- **Ví dụ**: lệnh lắp ráp LLR00001 có hai dòng linh kiện cùng mã HH2: dòng 4 yêu cầu 4, dòng 5 yêu cầu 3. Phiếu xuất 1 có dòng nguồn 4 xuất 5 và dòng nguồn 5 xuất 1 → dòng 4 đã xuất 5 (thừa 1), dòng 5 đã xuất 1 (thiếu 2). Lập phiếu xuất mới: chỉ còn dòng 5 với SL 2. Cảnh báo thừa lúc lưu phiếu 1 liệt kê HH2, dòng 4, thừa 1.
- **Biên**: người dùng thêm tay dòng HH2 số lượng 3 (không mã nguồn): dòng 4 không thiếu nên lấy 0; dòng 5 là dòng cuối nên nhận hết 3 → dòng 5 = 1 + 3 = 4 (thừa 1). Gỡ chip tham chiếu lệnh khỏi phiếu, hoặc xóa phiếu → phiếu đó không còn được tính. Phiếu cũ (không có mã nguồn) rơi vào bước 2 nên kết quả như cách tính cộng theo mã hàng trước đây.
- **Nhân bản phiếu** không chép mã dòng nguồn (tránh cộng đôi).
- **Cảnh báo thừa khi Lưu phiếu**: cờ `confirmAssemblyOver`. Dòng lệnh nào có (các phiếu khác + phiếu đang lưu) lớn hơn SL yêu cầu của chính nó **và** phiếu đang lưu có góp vào dòng đó thì mã hàng bị liệt kê (kèm số dòng, thừa bao nhiêu). Mã hàng ngoài lệnh coi yêu cầu bằng 0 (mọi SL > 0 đều thừa). Thứ tự kiểm: dữ liệu → tham chiếu lệnh → **kiểm tồn không âm (không bỏ qua được kể cả khi đã xác nhận)** → cảnh báo thừa.
- **Nguồn**: `AssemblyOrderRules.cs:335-360` (`AllocateByLine`), `:371-380` (`ComputeProgress`), `:401-406` (còn thiếu), `:419-428` (chặn lập phiếu), `:434-446` (cảnh báo thừa) `[ĐÃ XÁC MINH]`. Với tháo dỡ: bảng trái là **Hàng hóa** (đối chiếu phiếu xuất), bảng phải là **Thành phẩm tháo dỡ** (đối chiếu phiếu nhập) (`AssemblyOrderRules.cs:408-410`).
- **Ai tính**: máy chủ.

---

## F12. Phiếu "Nhập kho xử lý chênh lệch" (từ phiếu điều chuyển)

- **Hiển thị ở**: dòng hàng của phiếu nhập loại "Nhập kho xử lý chênh lệch" (số `PNK…`).
- **Công thức**: mỗi dòng đã chọn: `SL nhập = chênh lệch theo ĐVT chính` (ĐVT chính, tỷ lệ 1). Hàng có quy cách: chỉ các dòng quy cách có `xuất − nhập > 0`, `SL = xuất − nhập` của từng quy cách, giữ lô và hạn. Phiếu ghi sổ **dương vào kho đã chọn** (kho nhập hoặc kho xuất của phiếu điều chuyển; phiếu nhiều kho: kho của chính dòng) theo **Ngày điều chuyển** của phiếu gốc.
- **Ví dụ**: điều chuyển 10 cái, thực nhận 7 → chênh lệch 3. Chọn "Nhập tại kho xuất": phiếu PNK nhập 3 cái vào Kho A (trả hàng thiếu về nơi đi). Chọn "Nhập tại kho nhập": nhập 3 cái vào Kho B (coi như đã tới nhưng chưa ghi).
- **Biên**: chênh lệch bằng 0 hoặc đã xử lý thì dòng không xuất hiện trong hộp. Xóa phiếu PNK → trả tồn, dòng về "Chưa xử lý".
- **Nguồn**: `TransferReceiptRules.cs:537-538` (điều kiện chọn), `TransferReceiptService.cs:451` (ngày = `doc.TransferDate`) `[ĐÃ XÁC MINH]`. Chi tiết dựng dòng: `TransferDiscrepancy.cs` `[SUY RA]` từ Docs `Phieu-dieu-chuyen.md` mục 11.5.
- **Ai tính**: máy chủ.
- **Lưu ý lệch Docs**: mục 9.1 của Docs ghi "Ngày nhập kho = bây giờ"; mục 11.5 ghi đã sửa (04/11/2026) thành Ngày điều chuyển; code khớp mục 11.5.

---

## F13. Phiếu Nhập khác / Xuất khác lập từ kiểm kê

- **Hiển thị ở**: dòng hàng của phiếu mới mở từ nút Lập phiếu nhập/xuất ở phiếu kiểm kê.
- **Công thức**: gộp các dòng kiểm kê **cùng mã hàng** thành một dòng; `SL = Σ |chênh lệch|` của các dòng cùng hướng (nhập: chênh > 0; xuất: chênh < 0), làm tròn 2 chữ số, ĐVT chính. Kho **không điền sẵn**; lô và quy cách điền sẵn chỉ khi hàng có đúng một nguồn duy nhất trong kiểm kê.
- **Ví dụ**: phiếu kiểm kê loại 1, hàng H: lô L1 sổ 10 đếm 7 (−3); lô L2 sổ 4 đếm 9 (+5). Phiếu xuất: H, 3. Phiếu nhập: H, 5 (hai phiếu riêng, mỗi hướng một phiếu).
- **Biên**: phiếu kiểm kê loại 3 cũng gộp theo mã hàng (người dùng tự tách lô/quy cách khi xuất). Không có dòng lệch → báo "Phiếu kiểm kê không có dòng chênh lệch cần nhập hoặc xuất kho".
- **Nguồn**: `StocktakeBook.cs:192-195` (diễn giải "Kiểm kê phát hiện thừa"/"Kiểm kê phát hiện thiếu"), `:219` (`Quantity = Round2(group.Sum(Math.Abs(Difference)))`), `StocktakeService.cs:415` (chặn khi rỗng) `[ĐÃ XÁC MINH]`.
- **Ai tính**: máy chủ dựng bản nháp; người dùng sửa được số, kho, lô trước khi lưu (phiếu chỉ là đề xuất).

---

## F14. Bảng tóm tắt làm tròn và đơn vị

| Phép tính | Chữ số lẻ | Cách làm tròn | Nguồn |
|---|---|---|---|
| Quy đổi sang ĐVT chính (điều chuyển, lệnh, tồn) | 4 | nửa lên (ra xa 0) | `OpeningStockRules.cs:51,64-65` |
| Kiểm kê: sổ sách, đếm, chênh lệch, tổng | 2 | nửa lên (ra xa 0) | `StocktakeRules.cs:69` |
| Số lượng nhập trên phiếu (điều chuyển, lệnh) | tối đa 4 chữ số lẻ (nhập quá thì lỗi) | không làm tròn, chặn | `MessageResources.Kho.cs:298,332` |

Lưu ý có thể gây lệch nhỏ: kiểm kê làm tròn 2 chữ số, sổ tồn 4 chữ số. Chênh lệch kiểm kê nhỏ hơn 0,005 sẽ thành 0 và không sinh phiếu xử lý `[SUY RA]` từ hai quy tắc làm tròn.

*Chưa kiểm render Mermaid: file này không chứa sơ đồ.*


---

<!-- Nhóm: Báo cáo, Tổng quan, Bàn làm việc -->
# Công thức và quy tắc tính của Báo cáo và Tổng quan

File này trả lời các câu hỏi: mỗi con số trên Tổng quan và trên các báo cáo kho được tính từ đâu, bằng công thức gì, làm tròn ra sao, trường hợp nào bị loại, và có ví dụ tính tay để tự kiểm.
Nguồn: code `kho-backend/KhoApi/Services/Dashboard/*` và `Services/Reports/*Rules.cs` (đường dẫn dưới đây tương đối từ `kho-backend/KhoApi`), đối chiếu tài liệu `Docs/Bao-cao/*`. Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[THEO TÀI LIỆU]` chỉ có trong Docs, chưa đối chiếu từng dòng code; `[SUY RA]`.

Quy ước chung: số lượng cộng theo đơn vị tính chính (ĐVT chính) của hàng, trừ khi ghi khác. Khi tính, số lượng làm tròn 4 chữ số lẻ (`Math.Round(..., 4)`, ví dụ `Services/Reports/InventoryFlowRules.cs:28, 93`); khi hiện làm tròn 2 chữ số lẻ, số 0 hiện "-", số âm đỏ trong ngoặc. Ngày tính theo giờ máy chủ.

---

## 1. Trang Tổng quan: 4 thẻ

Nguồn dữ liệu: số dư tồn kho theo (hàng, kho, số lô, hạn dùng, quy cách). Số lượng của số dư luôn theo đơn vị chính (`Infrastructure/MongoDb/Documents/StockDocuments.cs:114-116`). [ĐÃ XÁC MINH]

### 1.1 Thẻ "Tồn kho dưới mức tối thiểu"
- **Hiển thị ở**: thẻ 1 trang Tổng quan, cột "SL tồn".
- **Công thức**: với mỗi cặp (hàng, kho) đã có số dư: `Tồn = Σ số lượng mọi lô/hạn/quy cách của cặp đó`. Hiện khi `Tồn < Tối thiểu của hàng`. Số thiếu `= Tối thiểu - Tồn`; dòng thiếu nhiều nhất lên đầu, bằng nhau thì theo tên hàng rồi tên kho.
- **Đơn vị**: ĐVT chính. **Làm tròn**: không làm tròn khi tính; hiện 2 chữ số lẻ.
- **Loại trừ**: hàng ngừng sử dụng; hàng Combo; hàng chưa khai Tối thiểu (trống); hàng đã xóa; Tồn đúng bằng Tối thiểu. Tối đa 100 dòng.
- **Ví dụ**: Hạt nhựa PP nguyên sinh, Tối thiểu = 100 kg. Kho Cầu Giấy có hai lô: lô A 40 kg, lô B 35 kg. Bước 1: Tồn = 40 + 35 = 75. Bước 2: 75 < 100 nên hiện, thiếu 25. Kho Hà Đông còn 100 kg: 100 < 100 sai nên không hiện (ca biên). Kho Thanh Xuân có đủ 120 kg: không hiện.
- **Nguồn**: `Services/Dashboard/DashboardRules.cs:32` (hàng được tính), `:41-42` (điều kiện), `:49-52` (sắp xếp, cắt 100); gộp theo (hàng, kho) ở `Infrastructure/MongoDb/Repositories/StockRepositories.cs:777-785`. [ĐÃ XÁC MINH]
- **Lưu ý**: tổng cộng cả lô có số lượng âm (nếu có) nên tồn âm một lô làm giảm tổng; không loại lô âm ở thẻ này (khác thẻ 3, 4 chỉ lấy số lượng dương). [SUY RA từ `SumByItemWarehouseAsync` cộng mọi dòng, không lọc dấu]
- FE/BE: BE tính hết; FE chỉ định dạng `1.234,00`. Tối thiểu/Tối đa do người dùng nhập tay ở danh mục Hàng hóa.

### 1.2 Thẻ "Tồn kho vượt mức tối đa"
- **Công thức**: hiện khi `Tồn > Tối đa của hàng`; số vượt `= Tồn - Tối đa`; vượt nhiều nhất lên đầu.
- **Loại trừ**: như thẻ 1 (Tối đa trống thì bỏ; bằng Tối đa không hiện).
- **Ví dụ**: Tối đa 200; kho Cầu Giấy Tồn 250: vượt 50, hiện. Tồn đúng 200: không hiện (biên).
- **Nguồn**: `DashboardRules.cs:62-63, 70-73`. [ĐÃ XÁC MINH]

### 1.3 Thẻ "Hàng hóa sắp hết hạn trong N ngày"
- **Công thức**: lấy dòng số dư có hạn dùng và số lượng > 0. Hiện khi `Hôm nay <= Hạn dùng <= Hôm nay + N`. Gộp các dòng cùng (hàng, kho, số lô, hạn dùng) (cộng số lượng các quy cách). Sắp xếp hạn gần nhất lên đầu.
- **N**: 5, 10, 15, 20, 25 hoặc 30 (mặc định 5); người dùng chọn qua bánh răng; lưu trong trình duyệt theo từng người.
- **Loại trừ**: Combo; số lượng <= 0. Không loại hàng ngừng sử dụng (khác thẻ 1, 2). "Hôm nay" là giờ máy chủ, chỉ lấy phần ngày.
- **Ví dụ**: hôm nay 09/11/2026, N = 5: khoảng 09/11 đến 14/11/2026. Hạn 14/11: hiện (biên). Hạn 15/11: không. Hạn 09/11: hiện. Sữa lô L01 hạn 12/11, kho Cầu Giấy có hai dòng quy cách: 3 và 2: gộp thành 1 dòng số lượng 5.
- **Nguồn**: `DashboardRules.cs:77-83` (khoảng), `:94-121` (gộp, sắp xếp); `Services/Dashboard/DashboardService.cs:72-82` (BE chỉ đọc các dòng trong khoảng, cận trên không gồm `Hôm nay + N + 1`); `StockRepositories.cs:788-797`. [ĐÃ XÁC MINH]

### 1.4 Thẻ "Hàng hóa quá hạn sử dụng"
- **Công thức**: dòng số dư SL > 0, `Hạn dùng < Hôm nay`. Sắp xếp quá hạn lâu nhất lên đầu (hạn nhỏ nhất trước).
- **Ví dụ**: hôm nay 09/11/2026: hạn 08/10 xếp trước hạn 29/10; hạn 09/11 (đúng hôm nay) không phải quá hạn mà thuộc thẻ 3.
- **Nguồn**: `DashboardRules.cs:86-91`. [ĐÃ XÁC MINH]

---

## 2. Tổng hợp tồn kho (và nhóm cùng cách tính)

### 2.1 Cuối kỳ = Đầu kỳ + Nhập - Xuất
- **Hiển thị ở**: cột "Cuối kỳ" của Tổng hợp tồn kho, theo lô, theo mã quy cách, nhiều tiêu chí; cột "Cuối kỳ" của Tổng hợp nhập xuất tồn nhiều kho.
- **Các thành phần** (sổ tác động tồn kho, trạng thái còn hiệu lực):
  - `Đầu kỳ` = tổng mọi dòng sổ có ngày chứng từ **trước** ngày bắt đầu kỳ (cả phiếu Tồn đầu kỳ). Đây là **số dư thật**: `InventorySummaryOpeningRule.Default = Real` (`Services/Reports/InventorySummaryRules.cs:42-46`). [ĐÃ XÁC MINH]
  - `Nhập` = tổng dòng dương trong kỳ, chia theo loại chứng từ (cột SL mua hàng, SL bán trả lại, SL nhập kho thành phẩm, SL nhập xử lý chênh lệch, SL nhập khác). Phiếu Tồn đầu kỳ ghi ngày trong kỳ và số thực nhận của phiếu điều chuyển cộng vào "SL nhập khác". [THEO TÀI LIỆU `Tong-hop-ton-kho.md` mục 4]
  - `Xuất` = tổng |dòng âm| trong kỳ, chia theo loại (SL mua trả lại, SL bán hàng, SL sản xuất, SL xuất khác); điều chuyển đi (đủ số điều chuyển) cộng vào "SL xuất khác". [THEO TÀI LIỆU]
- **Ví dụ** (minh họa): hàng A kho Cầu Giấy, tháng 11. Đầu kỳ 10. Trong tháng: nhập mua 20, nhận điều chuyển 2 (vào SL nhập khác), xuất bán 8, điều chuyển đi 4 (vào SL xuất khác). Nhập = 20 + 2 = 22; Xuất = 8 + 4 = 12; Cuối kỳ = 10 + 22 - 12 = 20.
- **Số thật có trong tài liệu**: nhóm 12 hàng "T1" tháng 11, ba kho: Đầu 468,40; Nhập 355,28; Xuất 154,00; Cuối = 468,40 + 355,28 - 154,00 = 669,68 (`Tong-hop-nhap-xuat-ton-tren-nhieu-kho.md` mục 5). Cuối kỳ tháng 11 = Đầu kỳ tháng 12 (liên tiếp).
- **Ca biên**: phiếu Tồn đầu kỳ ghi sau các chứng từ khác cùng (kho, hàng): Giấy in A4 Cầu Giấy tháng 12 hiện Đầu kỳ 19 (số dư thật), không phải 12 như cách "đặt lại theo phiếu Tồn đầu kỳ" (`Tong-hop-ton-kho.md` mục 4.1).
- Dòng chỉ hiện khi Đầu kỳ, Nhập, Xuất hoặc Điều chuyển chưa nhập kho khác 0.

### 2.2 Điều chuyển chưa nhập kho
- **Hiển thị ở**: cột "Điều chuyển chưa nhập kho" (Tổng hợp tồn kho, theo lô, quy cách, nhiều tiêu chí, theo thời gian, nhập xuất tồn, chi tiết tồn kho).
- **Công thức**: với mỗi dòng hàng của phiếu điều chuyển có **Ngày điều chuyển trong kỳ**, **chưa có phiếu nhập xử lý chênh lệch**: `Chưa nhập = Số lượng điều chuyển (ĐVT chính) - Số lượng thực nhận (ĐVT chính)`, chỉ tính khi > 0, và ghi vào **kho nhập** của dòng (phiếu nhiều kho: kho nhập của từng dòng), chỉ khi kho nhập thuộc kho đã chọn. Làm tròn 4 chữ số lẻ.
- **Nguồn**: `Services/Reports/InventorySummaryRules.cs:174-197` (hàm `PendingTransfers`). [ĐÃ XÁC MINH]
- **Ví dụ**: phiếu điều chuyển Hà Đông → Cầu Giấy, Dây đồng, chuyển 3, thực nhận 2, chưa xử lý, ngày 05/11. Tháng 11: dòng Cầu Giấy hiện cột này = 3 - 2 = 1,00; dòng Hà Đông "-". Tháng 12: "-" (ngày điều chuyển ngoài kỳ), dù hàng vẫn chưa nhập đủ (`Tong-hop-ton-kho.md` mục 11).
- **Phần chưa nhập không nằm trong Cuối kỳ của kho nào**: hàng đang "trên đường".
- **Khác nhau theo báo cáo**: Tổng hợp nhập xuất tồn nhiều kho chỉ tính khi kho xuất **không** thuộc kho đã chọn (`Services/Reports/InventoryFlowRules.cs:50-52`, hàm `InventoryFlowPendingRule.Counts`). Báo cáo Tổng hợp tồn kho theo thời gian **không đưa** cột này vào Tổng cộng và các khoảng tuổi. [ĐÃ XÁC MINH]

---

## 3. Tổng hợp tồn kho theo thời gian (nhập trước xuất trước)
- **Hiển thị ở**: cột "Tổng cộng" và các cột khoảng tuổi.
- **Công thức**: gộp mọi kho đã chọn, đến hết ngày "Đến ngày".
  1. Mỗi dòng sổ dương (nhập, tồn đầu kỳ, điều chuyển nhận) là một "lớp" có ngày chứng từ.
  2. Mỗi dòng sổ âm (xuất, điều chuyển đi) trừ vào lớp cũ nhất trước (nhập trước xuất trước). Cùng một ngày: nhập xử lý trước xuất.
  3. Lớp còn lại xếp vào cột theo tuổi: **tuổi theo ngày = Đến ngày - ngày chứng từ + 1** (ngày nhập là ngày thứ 1); **tuổi theo tháng = số tháng tròn theo lịch**.
  `Tổng cộng = tổng các lớp còn lại = tồn đến cuối ngày Đến ngày`.
- **Khoảng mặc định**: theo tháng 0-3, 3-6, 6-12, 12-24, 24-36, 36 trở lên; theo ngày 1-30, 31-60, 61-90, 91-120, 121-150, 151 trở lên. Người dùng sửa được ở hộp "Tùy chọn khoảng thời gian lưu kho" (số nhập tay).
- **Ví dụ** (minh họa, chế độ theo ngày, Đến ngày 20/12/2026): nhập 20/11 số 10, nhập 25/11 số 4, xuất 28/11 số 6. Bước 1: xuất 6 trừ lớp 20/11: còn 4. Bước 2: lớp 25/11 còn 4. Bước 3: tuổi lớp 20/11 = 20/12 - 20/11 + 1 = 30 + 1 = 31 ngày, vào cột "31 - 60"; tuổi lớp 25/11 = 25 + 1 = 26 ngày, vào cột "1 - 30". Tổng cộng = 4 + 4 = 8.
- **Ca biên**: nhập 20/11, Đến ngày 20/12: theo ngày là 31 (cột 31-60); theo tháng là 1 tháng tròn. Đến ngày 19/12: theo tháng là 0 (vì 19 < 20, trừ 1 tháng).
- **Điều chuyển**: phiếu điều chuyển chưa xử lý xong mà cả kho đi và kho nhận đều thuộc kho đã chọn thì bị bỏ khỏi phép tính (theo cách MISA, công tắc `IgnorePendingTransferWithinSelection = true`).
- **Nguồn**: `Services/Reports/TimeBasedInventoryRules.cs:40` (công tắc), `:132-141` (`WholeMonths`, `Age`), `:185`. [ĐÃ XÁC MINH] Quy tắc FIFO chi tiết [THEO TÀI LIỆU `Tong-hop-ton-kho-theo-thoi-gian.md` mục 4].

---

## 4. Tổng hợp tồn trên nhiều kho dạng bảng chéo
- **Ô (hàng, kho)** = tồn cuối kỳ của cặp đó, tức tổng mọi dòng sổ có ngày chứng từ **đến hết ngày cuối kỳ** (gồm cả tồn đầu kỳ). Không cộng điều chuyển chưa nhập kho.
- **Hiển thị ô**: chưa từng có dòng sổ nào: "-". Có sổ nhưng tổng 0: **ô trống**. Khác 0: số.
- **Cột Tổng** = cộng các cột kho; bằng 0 thì trống. Hàng Tổng ở đáy cộng từng cột.
- **Ví dụ** (tài liệu, tháng 11): HH00041 có Cầu Giấy 18 và Hà Đông 21, Tổng 39. HH00033 Cầu Giấy có 6 dòng sổ tổng 0: ô trống (không phải "-").
- **Nguồn**: `Services/Reports/InventoryMatrixRules.cs:19-20`. [ĐÃ XÁC MINH]

---

## 5. Tổng hợp theo số lô, hạn dùng: Số ngày còn hạn, Số ngày quá hạn, Số ngày lưu kho
- **Công thức**: `Số ngày còn hạn = Hạn - Đến ngày` nếu `Hạn > Đến ngày`; `Số ngày quá hạn = Đến ngày - Hạn` nếu `Hạn < Đến ngày`; lô không có hạn hoặc `Hạn = Đến ngày`: cả hai "-". Đơn vị: ngày (số nguyên).
- **Quan trọng**: mốc là **Đến ngày của kỳ**, không phải hôm nay. Ví dụ tháng 10 (đến 31/10): lô hạn 01/11/2026 còn 1 ngày; hạn 24/10/2026 quá 7 ngày; hạn 31/10 hiện "-" (ca biên).
- **Cột ẩn "Số ngày lưu kho"** tính theo **hôm nay**: `Hôm nay - Ngày nhập` (khác mốc trên). Xem `baocao-lech.md`.
- **Nguồn**: `Services/Reports/InventorySummaryByLotRules.cs:141-142, 144`. [ĐÃ XÁC MINH]

---

## 6. Tổng hợp nhập xuất tồn trên nhiều kho
- **Công thức**: gộp theo hàng, cộng các kho đã chọn. `Đầu kỳ = Σ dòng sổ trước kỳ`; `Nhập = Σ dòng dương trong kỳ`; `Xuất = Σ |dòng âm trong kỳ|`; `Cuối kỳ = Đầu + Nhập - Xuất` (làm tròn 4).
- **Loại trừ (quan trọng)**: dòng sổ của phiếu **điều chuyển nội bộ** (kho đối ứng cũng thuộc kho đã chọn) bị bỏ khỏi Đầu kỳ, Nhập và Xuất. Điều chuyển với kho ngoài danh sách chọn vẫn tính như nhập/xuất thường. Chọn một kho thì mọi điều chuyển đều tính.
- **Ví dụ** (minh họa): chọn Cầu Giấy + Hà Đông. Phiếu điều chuyển Cầu Giấy → Hà Đông, chuyển 3, nhận đủ 3. Dòng -3 (Cầu Giấy) và +3 (Hà Đông) đều bị bỏ: Nhập, Xuất không đổi; tổng Cuối kỳ hai kho không đổi. Đúng vì hàng chỉ chuyển nội bộ.
- **Ca nhận thiếu** (minh họa): chuyển 3, nhận 2, thiếu 1 được xử lý bằng phiếu nhập xử lý chênh lệch +1 tại Cầu Giấy. Dòng -3 và +2 bị bỏ, nhưng phiếu nhập xử lý +1 (không phải loại điều chuyển) vẫn tính vào Nhập, nên Cuối kỳ của báo cáo này cao hơn tồn thật 1 đơn vị. Tài liệu ghi nhận hệ quả này ("lệch với tồn thật của các báo cáo khác": `Tong-hop-nhap-xuat-ton-tren-nhieu-kho.md` mục 4). [SUY RA phép tính]
- **Hiển thị "Phát sinh nhập xuất"**: chỉ hàng có Nhập hoặc Xuất khác 0; "Có nhập xuất tồn": Đầu, Nhập, Xuất hoặc Điều chuyển chưa nhập khác 0.
- **Nguồn**: `Services/Reports/InventoryFlowRules.cs:28` (Cuối kỳ), `:35-62` (điều chuyển nội bộ), `:120-148` (gộp, hiển thị). [ĐÃ XÁC MINH]

---

## 7. Thẻ kho và Chi tiết tồn kho: tồn chạy
- **Hiển thị ở**: cột "Tồn" của Thẻ kho (theo hàng), Thẻ kho số lô (theo lô), cột "Số lượng tồn" của Chi tiết tồn kho (theo kho + hàng).
- **Công thức**: `Tồn tại dòng = Tồn đầu kỳ + Σ Nhập đến dòng - Σ Xuất đến dòng` (cộng dồn). Dòng "Cộng cuối kỳ": Nhập = Σ, Xuất = Σ, Tồn = tồn cuối kỳ.
- **Hàng Tổng**: Nhập = Σ Cộng cuối kỳ, Xuất = Σ, Tồn = Σ tồn cuối kỳ các hàng (Thẻ kho không có Tồn đầu kỳ riêng ở hàng Tổng).
- **Mỗi dòng** là **một phiếu của một hàng** (cộng mọi dòng sổ của phiếu, kể cả nhiều lô/nhiều kho với Thẻ kho). Cùng ngày xếp theo thứ tự ghi sổ.
- **Điều chuyển**: Thẻ kho gom thành MỘT dòng cả hai bên (Nhập = số thực nhận, Xuất = số chuyển); Chi tiết tồn kho mỗi kho một phía (kho xuất chỉ cột Xuất; kho nhập chỉ cột Nhập).
- **Dòng đầu**: Thẻ kho có dòng "Số tồn đầu kỳ" chỉ khi tồn đầu khác 0; Chi tiết tồn kho có "Số dư đầu kỳ" khi (kho, hàng) **từng có sổ** trước kỳ, kể cả tồn đầu bằng 0.
- **Ví dụ** (tài liệu `The-kho.md` mục 5): Hạt nhựa HH00033 tháng 11: Tồn đầu 375; Nhập 120; Xuất 104; Tồn cuối = 375 + 120 - 104 = 391. Tháng 12: Tồn đầu 391; Nhập 10; Xuất 0; Tồn cuối = 401.
- **Nguồn**: `Services/Reports/StockCardRules.cs:33` (Cuối kỳ), `:131`; `StockDetailRules.cs:28`. [ĐÃ XÁC MINH phần cấu trúc; số ví dụ THEO TÀI LIỆU]

---

## 8. Báo cáo theo mã quy cách và nhiều tiêu chí: số lượng gốc và số quy đổi
- **Số lượng gốc** (cột SL tồn đầu kỳ, Nhập, Xuất, Cuối kỳ): theo **đơn vị ghi trên phiếu** (Gói, Thùng...), các dòng Gói và Thùng của cùng (kho, hàng, quy cách) **cộng thẳng** nhau để khớp MISA; cột ĐVT ghi đơn vị chính.
- **Số quy đổi** (các cột "theo ĐVT chính"): quy về đơn vị chính bằng hệ số thật (người dùng chốt 07/11/2026, khác MISA).
- **Ví dụ**: tồn đầu Mì tôm Hà Đông gồm phiếu 7 Gói + 5 Gói; 1 Thùng = 30 Gói (suy từ tài liệu ghi 7 Gói = 0,2333 Thùng). Cột gốc hiện 7,00 và 5,00 (hai dòng cạnh chữ "Thùng"); cột quy đổi 0,2333 và 0,1667 Thùng. Tôm chua cay Hà Đông tháng 11: 7 Gói + 4 Thùng + 14 Gói cộng thẳng = 25.
- **Cuối kỳ** vẫn `= Đầu + Nhập - Xuất`.
- **Nguồn**: [THEO TÀI LIỆU `Tong-hop-ton-kho-theo-ma-quy-cach.md` mục 4, `Tong-ket-bao-cao.md` mục 4]; Chưa đối chiếu dòng code riêng. [CHƯA XÁC MINH dòng code; đã tìm ở `Services/Reports/InventorySummaryBySpecRules.cs`]

---

## 9. Phân loại hàng tồn kho theo tần suất bán ra

### 9.1 Từ ngày
- Nhập tay: Đến ngày và số tháng N (mặc định 13, tối đa 120). Từ ngày **tự tính**: `Từ = Đến - N tháng`; riêng khi Đến ngày là **ngày cuối tháng** thì `Từ = ngày đầu của tháng (Đến - (N-1) tháng)`. Cả hai đầu đều tính vào.
- **Ví dụ** (N = 13): Đến 15/12/2026: Từ 15/11/2025. Đến 31/12/2026 (cuối tháng): lùi 12 tháng được 31/12/2025, lấy ngày đầu tháng: 01/12/2025. Đến 31/10/2026: Từ 01/10/2025.
- **Nguồn**: `Services/Reports/InventoryFrequencyRules.cs:123-130`. [ĐÃ XÁC MINH] Chưa kiểm chứng với dữ liệu cũ hơn 10/2026.

### 9.2 Số lượng bán
- `Số lượng bán = Σ(xuất kho loại "Xuất kho bán hàng") - Σ(nhập kho loại "Hàng bán bị trả lại")` trong khoảng Từ-Đến, theo kho đã chọn. Không tính: xuất sản xuất, trả lại hàng mua, xuất khác, điều chuyển, nhập khác, tồn đầu kỳ.
- **Ví dụ** (tài liệu): HH00030 bán 3, khách trả lại 0,2 → Số lượng bán = 3 - 0,2 = 2,8.
- **Nguồn**: `InventoryFrequencyRules.cs:220-233`. [ĐÃ XÁC MINH]

### 9.3 Phân loại
- Dòng đầu tiên thỏa `Từ <= Số bán < Đến` (Đến trống = không giới hạn). Số bán âm hoặc không khớp dòng nào: "-". Bảng mặc định: 0-1 F Chậm; 1-3 E Chậm; 3-5 D Trung bình; 5-11 C Trung bình; 11-20 B Nhanh; từ 20 A Nhanh. Bảng này người dùng sửa được.
- **Ví dụ**: 2,8 → E (1 <= 2,8 < 3). 3 → D (biên: bán đúng 3 thuộc dòng sau). 0,5 → F. -4 → "-".
- **Nguồn**: `InventoryFrequencyRules.cs:185-189`. [ĐÃ XÁC MINH]

### 9.4 Số lượng tồn cuối kỳ (của riêng báo cáo này)
- Cách MISA: **bỏ** phiếu Tồn đầu kỳ, phiếu Xuất sản xuất, điều chuyển nhiều kho và phiếu nhập xử lý chênh lệch sinh từ nó; cộng phần còn lại đến Đến ngày. Hệ quả: hàng có tồn đầu kỳ hiện tồn **thấp hơn tồn thật, thậm chí âm** (HH00033 đến 04/11: -8 so với 387 thật). Đổi sang tồn thật chỉ cần đổi hằng (`InventoryFrequencyRules.cs:74`).
- **Không dùng để đối chiếu với Thẻ kho.** [ĐÃ XÁC MINH comment; ví dụ THEO TÀI LIỆU]

---

## 10. Theo dõi tình hình xuất kho: các cột (1) đến (13)
- Với mỗi dòng (kho + hàng, hoặc hàng khi gộp kho):
  - (1) Tồn đầu kỳ: theo cách MISA, cộng các dòng sổ trước kỳ có ngày **không trước** phiếu Tồn đầu kỳ gần nhất trước kỳ ("đặt lại"); (kho, hàng) chưa có phiếu Tồn đầu kỳ thì cộng hết. Có thể khác số dư thật. (`StockIssueTrackingRules.cs:31-70`)
  - (2) Nhập = Σ dòng dương trong kỳ; (3) Xuất = Σ |dòng âm|; (4) Tồn cuối = (1) + (2) - (3).
  - (5) SL nhập theo loại = Σ phiếu nhập loại đã chọn (mua hàng, thành phẩm, bán trả lại, nhập khác); (6) SL xuất theo loại = Σ phiếu xuất loại đã chọn (bán hàng, sản xuất, trả lại mua, xuất khác).
  - (7) Số phiếu xuất khác nhau; (8) Số ngày khác nhau có phiếu xuất; (10) Tổng số ngày trong kỳ (cả hai đầu).
  - (9) = (10) - (8); (11) = ngày cuối kỳ - ngày xuất gần nhất; (12) = (7) / (10); (13) = (6) / (10); (12), (13) trống khi không có phiếu xuất.
- **Hàng Tổng**: cộng (1) đến (7); (12) = Tổng (7) / (10), (13) = Tổng (6) / (10) (không phải cộng các tỷ lệ).
- **Ví dụ** (tài liệu): tháng 11 (30 ngày), HH00033 gộp kho: (7) = 5 phiếu, (8) = 5 ngày, (6) = 104. (9) = 30 - 5 = 25; (12) = 5/30 = 0,17; (13) = 104/30 = 3,47. HH00030 xuất cuối cùng 26/11: (11) = 30/11 - 26/11 = 4. Tổng tháng 11: (7) = 22, (12) = 22/30 = 0,73, (13) = 154/30 = 5,13.
- **Biên**: tháng 11 có 30 ngày (tính cả ngày cuối kỳ dù sau hôm nay); quý 4 = 92 ngày.
- **Nguồn**: `StockIssueTrackingRules.cs:168-175, 246-250, 285-300`. [ĐÃ XÁC MINH]

---

## 11. Lệnh giao hàng
- **Tổng đơn hàng** = số đơn trong lệnh (kể cả đã hủy). **Thực giao** = số đơn "Giao hàng thành công". **Chưa giao = Tổng - Thực giao** (đơn hủy tính vào).
- **Tỷ lệ giao hàng thành công (%) = Thực giao / Tổng x 100**, làm tròn 2 chữ số lẻ (làm tròn lên khi ở giữa); bằng 0 hoặc không có đơn: "-". Ví dụ: lệnh 4 đơn, thực giao 3: 75,00. Lệnh 3 đơn thực giao 1: 33,33.
- **Còn thiếu của một đơn = max(0, Tiền COD - Số tiền thực thu)**; thực thu chỉ có ở đơn "Giao hàng thành công"; đơn không bật COD thì thiếu = 0. Ví dụ: COD 150.000, thu 100.000: thiếu 50.000. Đơn Đã hủy COD 100.000: thiếu 100.000. Đơn thu đủ: để trống.
- **Hàng Tổng** (Chi tiết lệnh giao hàng): Tiền COD 500.000, Thực thu 320.000, Còn thiếu 180.000 trên toàn bộ kết quả (số trong tài liệu). Báo cáo Tổng hợp lấy "Còn thiếu" của cả lệnh `= COD - thực thu của cả lệnh, không âm` (số tính sẵn trên lệnh).
- **Nguồn**: `Services/Reports/DeliveryOrderSummaryRules.cs:49-50, 72-100`; `DeliveryOrderDetailRules.cs:87`. [ĐÃ XÁC MINH]

---

## 12. Đối chiếu chênh lệch điều chuyển nội bộ
- **Chênh lệch = Số lượng điều chuyển - Số lượng thực nhận** (làm tròn 4, theo đơn vị của dòng phiếu).
- **Tình trạng xử lý**: có phiếu nhập xử lý: "Đã xử lý"; ngược lại nếu Chênh lệch > 0 và Thực nhận > 0: "Chưa xử lý"; còn lại "-".
- **Ví dụ**: chuyển 2, nhận 1, đã xử lý: chênh 1, "Đã xử lý", Tham chiếu là số phiếu nhập. Chuyển 2 nhận 2: chênh "-". Chuyển 1 nhận 0: chênh 1, tình trạng "-" (ca biên: chờ nhập kho). Hàng Tổng: 7,00 / 5,00 / 2,00 (số trong tài liệu).
- **Nguồn**: `Services/Reports/TransferDiscrepancyRules.cs:68-72, 141`. [ĐÃ XÁC MINH]

---

## 13. Công thức do người dùng nhập tay (không tự tính)
| Tham số | Ở đâu | Ghi chú |
|---|---|---|
| Số ngày trước hạn N | Tổng quan thẻ 3 | chỉ 5-30, bước 5 |
| Số tháng N và bảng ngưỡng phân loại | Phân loại tồn theo tần suất bán ra | N 1..120; dòng không chồng nhau |
| Khoảng thời gian lưu kho | Tổng hợp tồn kho theo thời gian | dòng cuối bỏ trống "Đến" = trở lên |
| Tồn tối thiểu / tối đa của hàng | Hàng hóa (danh mục) | dùng cho Tổng quan thẻ 1, 2 và cột SL tồn tối thiểu/tối đa |

---

## 14. Mã hóa số chứng từ khi sắp xếp (Bảng kê chứng từ)
Khi sắp số chứng từ, "PNK00001" coi như "PNK-00001" để khớp thứ tự MISA; chỉ ảnh hưởng thứ tự dòng, không đổi số hiệu hiển thị. Nguồn: `Services/Reports/DocumentCodeOrder.cs:14-24`. [ĐÃ XÁC MINH]

