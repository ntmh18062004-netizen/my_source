# Báo cáo và số liệu: mỗi báo cáo trả lời gì, số tính ra sao, đối chiếu thế nào

Nội dung này dành cho tài liệu "08 - Báo cáo và số liệu". File trả lời các câu hỏi: mỗi báo cáo của phần mềm Kho cho biết điều gì; con số chính được tính ra sao; báo cáo nào phải khớp báo cáo nào; khi lệch thì tự kiểm theo thứ tự nào. Người đọc không cần biết code.
Nguồn: `KhoApi/Docs/Bao-cao/*`, `Tong-quan.md`, và code ở `kho-backend/KhoApi/Services/Reports`, `Services/Dashboard` (đã xác minh các công thức chính, xem `baocao-cong-thuc.md`). Nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, 09/11/2026.
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng code; `[THEO TÀI LIỆU]`; `[SUY RA]`.

---

## 1. Ba quy tắc nền để đọc mọi báo cáo kho

1. **Mọi con số kho đều đến từ sổ.** Mỗi lần nhập kho, xuất kho, điều chuyển, khai tồn đầu kỳ, phần mềm ghi một hoặc nhiều dòng cộng/trừ vào "sổ tác động tồn kho". Báo cáo chỉ cộng lại các dòng còn hiệu lực theo cách khác nhau. Báo cáo không sửa dữ liệu. (Riêng trang Tổng quan đọc "số dư tồn" lưu sẵn.)
2. **Cuối kỳ = Đầu kỳ + Nhập - Xuất.** Cuối kỳ của kỳ trước chính là Đầu kỳ của kỳ sau.
3. **Hai báo cáo chỉ so được khi cùng kỳ, cùng bộ kho, cùng đơn vị tính chính.** Chọn khác bộ kho là nguyên nhân lệch số 1.

---

## 2. Từng báo cáo: câu hỏi, số chính, cách tính

Cột "Số chính" là con số bạn thường đọc. Cách tính chi tiết có ví dụ ở `baocao-cong-thuc.md`.

### 2.1 Trang Tổng quan (4 thẻ)

| Thẻ | Trả lời câu hỏi | Số chính và cách tính | Tình trạng |
|---|---|---|---|
| Tồn kho dưới mức tối thiểu | "Hàng nào ở kho nào đang thiếu so với mức tối thiểu?" | SL tồn = cộng mọi lô của hàng ở kho; hiện khi nhỏ hơn mức tối thiểu của hàng | Chạy thật |
| Tồn kho vượt mức tối đa | "Hàng nào đang tồn quá nhiều?" | Hiện khi SL tồn lớn hơn mức tối đa | Chạy thật |
| Hàng hóa sắp hết hạn trong N ngày | "Lô nào sắp hết hạn?" | Hôm nay <= Hạn dùng <= Hôm nay + N (N: 5-30, mặc định 5); gộp quy cách | Chạy thật |
| Hàng hóa quá hạn sử dụng | "Lô nào đã quá hạn mà vẫn còn hàng?" | Hạn dùng < Hôm nay, số lượng > 0 | Chạy thật |

Điểm cần nhớ: bằng ngưỡng thì không hiện; hạn đúng hôm nay là "sắp hết hạn"; mỗi thẻ tối đa 100 dòng; số liệu tính lúc bạn mở/ bấm "Tải lại".

### 2.2 Báo cáo quản trị: tổng hợp tồn kho

| Báo cáo | Trả lời câu hỏi | Số chính | Cách tính (tóm tắt) | Tình trạng |
|---|---|---|---|---|
| Tổng hợp tồn kho | "Mỗi kho, mỗi hàng: đầu kỳ, nhập, xuất, cuối kỳ bao nhiêu?" | Đầu kỳ, Nhập (theo loại phiếu), Xuất (theo loại), Cuối kỳ | Cuối kỳ = Đầu + Nhập - Xuất; điều chuyển nằm trong "nhập khác" / "xuất khác" | Chạy thật |
| Tổng hợp tồn trên nhiều kho (dạng bảng chéo) | "Hàng này đang ở những kho nào?" | Tồn cuối kỳ từng kho và cột Tổng | Ô = tồn đến hết ngày cuối kỳ; "-" chưa từng có sổ; ô trống tồn 0 | Chạy thật |
| Tổng hợp tồn kho theo thời gian | "Hàng tồn đã nằm kho bao lâu?" | Tổng cộng và các cột tuổi (0-3 tháng...) | Nhập trước xuất trước; tuổi theo ngày = Đến ngày - ngày nhập + 1 | Chạy thật |
| Tổng hợp tồn kho theo số lô, hạn dùng | "Lô nào còn bao nhiêu, còn hạn/quá hạn mấy ngày?" | Cuối kỳ theo lô; Số ngày còn hạn, Số ngày quá hạn | Hạn - Đến ngày hoặc Đến ngày - Hạn | Chạy thật |
| Tổng hợp tồn kho theo mã quy cách | "Tồn theo từng màu/cỡ?" | SL tồn cuối kỳ theo tổ hợp quy cách | Số gốc theo đơn vị trên phiếu; cột "theo ĐVT chính" là số quy đổi | Chạy thật |
| Tổng hợp tồn kho theo nhiều tiêu chí | "Tồn theo cách chia tôi chọn (quy cách, lô-hạn, hoặc cả hai)?" | Như hai báo cáo trên, gộp theo ô tích | Khóa gộp = hàng + kho + (quy cách) + (lô và hạn) | Chạy thật |
| Tổng hợp nhập xuất tồn trên nhiều kho | "Cả công ty, hàng này nhập, xuất, tồn bao nhiêu?" | Tồn đầu kỳ, Nhập kho, Xuất kho, Cuối kỳ | Cộng các kho; bỏ điều chuyển nội bộ giữa các kho đã chọn | Chạy thật |
| Tổng hợp tồn kho theo công trình | "Tồn theo công trình" | - | - | **Chưa làm** (chưa lưu công trình trên phiếu) |
| Tổng hợp tồn kho theo trạng thái lưu kho | "Tồn theo trạng thái lưu kho" | - | - | **Chưa làm** (chưa có trường) |

### 2.3 Báo cáo quản trị: chi tiết kho

| Báo cáo | Trả lời câu hỏi | Số chính | Cách tính (tóm tắt) | Tình trạng |
|---|---|---|---|---|
| Thẻ kho | "Một hàng đã nhập xuất những phiếu nào, tồn đến đâu?" | Nhập, Xuất, Tồn (cộng dồn) | Tồn = đầu kỳ + nhập lũy kế - xuất lũy kế; mỗi phiếu một dòng | Chạy thật |
| Thẻ kho (số lô, hạn sử dụng) | "Như Thẻ kho nhưng theo từng lô" | Tồn riêng từng lô | Mỗi lô như một thẻ nhỏ, tồn về 0 khi sang lô khác | Chạy thật |
| Chi tiết tồn kho | "Ở từng kho, từng hàng, tồn thay đổi qua phiếu nào?" | Số lượng nhập, xuất, tồn | Thẻ kho gom theo kho rồi hàng; điều chuyển mỗi kho một phía | Chạy thật |
| Chi tiết tồn kho theo số lô, hạn dùng | "Như trên, theo lô" | Tồn riêng từng lô | Tầng nhóm thêm Số lô | Chạy thật |
| Chi tiết tồn kho theo mã quy cách | "Như trên, theo quy cách" | Số gốc + 3 cột quy đổi | Chỉ dòng sổ có mã quy cách | Chạy thật |
| Chi tiết tồn kho theo nhiều tiêu chí | "Như trên, theo ô tích" | Bảng phẳng | Cụm theo hai ô tích | Chạy thật |
| Chi tiết tồn kho theo công trình | "Chi tiết theo công trình" | - | - | **Chưa làm** |
| Bảng kê chứng từ nhập xuất | "Kho này có những chứng từ nào trong kỳ?" | SL thực nhập, SL thực xuất từng chứng từ | Một dòng mỗi chứng từ của một kho, cộng theo kho | Chạy thật |
| Bảng kê chứng từ nhập xuất (chi tiết theo hàng hóa) | "Chứng từ gồm những hàng nào?" | Số lượng từng dòng hàng | Một dòng mỗi dòng hàng của chứng từ | Chạy thật |

### 2.4 Báo cáo đối chiếu

| Báo cáo | Trả lời câu hỏi | Số chính | Cách tính | Tình trạng |
|---|---|---|---|---|
| Đối chiếu chênh lệch điều chuyển nội bộ | "Phiếu điều chuyển nào nhận thiếu, đã xử lý chưa?" | Số lượng điều chuyển, thực nhận, Chênh lệch, Tình trạng xử lý | Chênh lệch = điều chuyển - thực nhận | Chạy thật |

### 2.5 Báo cáo phân tích

| Báo cáo | Trả lời câu hỏi | Số chính | Cách tính | Tình trạng |
|---|---|---|---|---|
| Phân loại hàng tồn kho theo tần suất bán ra | "Hàng nào bán nhanh, hàng nào bán chậm?" | Số lượng bán và nhóm A-F | Bán = xuất bán hàng - hàng bán bị trả lại trong N tháng; nhóm theo bảng ngưỡng (Từ <= x < Đến) | Chạy thật |
| Theo dõi tình hình xuất kho | "Hàng xuất đều không? bao nhiêu ngày chưa xuất?" | (1)-(13) | Xem `baocao-cong-thuc.md` mục 10 | Chạy thật |

### 2.6 Theo dõi thực hiện

| Báo cáo | Trạng thái |
|---|---|
| Tình hình thực hiện đơn mua hàng | **Chưa làm** (chưa có dữ liệu nguồn) |
| Tình hình thực hiện đơn đặt hàng | **Chưa làm** |
| Tình hình thực hiện yêu cầu xuất kho | **Chưa làm** |

### 2.7 Giao hàng

| Báo cáo | Trả lời câu hỏi | Số chính | Cách tính | Tình trạng |
|---|---|---|---|---|
| Tổng hợp lệnh giao hàng | "Mỗi lệnh giao thành công bao nhiêu đơn, thu đủ chưa?" | Tổng đơn, Thực giao, Chưa giao, Tỷ lệ %, COD, Thực thu, Còn thiếu | Tỷ lệ = thực giao / tổng x 100; còn thiếu = COD - thực thu | Chạy thật |
| Chi tiết lệnh giao hàng | "Từng đơn giao thế nào, thiếu tiền bao nhiêu?" | Trạng thái, lý do thất bại, COD, thực thu, Còn thiếu | Còn thiếu từng đơn = max(0, COD - thực thu) | Chạy thật |

**Đếm**: 26 mẫu = 20 chạy thật + 6 chưa làm (2 theo công trình, 1 theo trạng thái lưu kho, 3 theo dõi thực hiện).

---

## 3. Điều chuyển kho ảnh hưởng thế nào đến từng báo cáo (mục dễ nhầm nhất)

Ví dụ minh họa dựa trên ca thật trong tài liệu (Giấy in A4, kho Cầu Giấy chuyển sang Hà Đông): **chuyển 2, kho Hà Đông nhận 1, phần thiếu 1 được xử lý bằng phiếu nhập +1 vào Cầu Giấy**. Dòng sổ ghi: Cầu Giấy -2 (xuất điều chuyển), Hà Đông +1 (nhận), Cầu Giấy +1 (phiếu nhập xử lý chênh lệch). Tổng thực tế 0 (thất thoát bù lại).

| Báo cáo (cùng kỳ) | Cầu Giấy | Hà Đông | Tổng | Ghi chú |
|---|---|---|---|---|
| Tổng hợp tồn kho (chọn 2 kho) | xuất khác 2; nhập xử lý chênh lệch 1; ròng -1 | nhập khác 1; ròng +1 | 0 | Giữ cả ba dòng |
| Thẻ kho (chọn 2 kho) | điều chuyển: xuất 2, nhập 1 trên **một** dòng; thêm dòng phiếu nhập xử lý +1 | - | tồn ròng 0 | Một dòng điều chuyển hai bên |
| Chi tiết tồn kho | xuất 2 (kho xuất), nhập xử lý 1 | nhập 1 (kho nhập) | 0 | Mỗi kho một phía |
| Tổng hợp nhập xuất tồn (chọn **cả hai kho**) | (gộp theo hàng, không tách kho) | | **+1** | Bỏ dòng -2 và +1 (nội bộ), giữ phiếu nhập +1: Cuối kỳ cao hơn thực tế 1 |
| Tổng hợp nhập xuất tồn (chọn **chỉ Cầu Giấy**) | Xuất 2, Nhập 1 | - | -1 | Không còn "nội bộ", khớp Tổng hợp tồn kho của Cầu Giấy |

Giải thích [SUY RA từ phép tính, code ở `Services/Reports/InventoryFlowRules.cs:35-62, 120-148`]: báo cáo nhập xuất tồn bỏ các dòng của phiếu điều chuyển khi kho đối ứng cũng được chọn, nhưng phiếu nhập xử lý chênh lệch không phải loại điều chuyển nên vẫn được cộng vào Nhập.

Số thật trong tài liệu: nhóm 12 hàng "T1", Tháng 11/2026, ba kho Cầu Giấy, Hà Đông, Thanh Xuân:
- Nhập xuất tồn nhiều kho: Đầu 468,40; Nhập 355,28; Xuất 154,00; Cuối = 468,40 + 355,28 - 154,00 = **669,68**.
- Tổng hợp tồn kho: Cuối kỳ **668,68**.
- Chênh **1,00**, đúng bằng ca Giấy in A4 ở trên.

**Điều chuyển chưa nhập kho** (cột riêng): phần đã xuất khỏi kho đi mà kho nhận chưa nhận và chưa xử lý (ví dụ chuyển 3, nhận 2 → 1,00 ở kho nhận). Cột này chỉ tính phiếu có Ngày điều chuyển trong kỳ; sang kỳ sau cột về "-" dù hàng vẫn chưa nhập đủ. Phần này không nằm trong Cuối kỳ của kho nào.

---

## 4. Các cặp báo cáo phải khớp và cách tự đối chiếu

| Cặp số phải khớp | Cách làm (từng bước) | Nếu lệch, nghĩ đến |
|---|---|---|
| **Tổng hợp nhập xuất tồn** (Cuối kỳ) ↔ **Tổng hợp tồn kho** (tổng Cuối kỳ các kho) | 1) Chạy cả hai với cùng kỳ, cùng kho. 2) Ở Tổng hợp tồn kho, xem hàng Tổng cột Cuối kỳ. 3) So với hàng Tổng Cuối kỳ của nhập xuất tồn. | Điều chuyển nhận thiếu giữa các kho đã chọn (mục 3); khác bộ kho |
| **Tổng hợp tồn kho** (Cuối kỳ của một kho, một hàng) ↔ **Thẻ kho** (dòng Cộng cuối kỳ) ↔ **Chi tiết tồn kho** (Số lượng tồn dòng Cộng) | 1) Chọn đúng **một kho** và **một hàng**. 2) Chạy ba báo cáo cùng kỳ. 3) So số cuối. | Chọn nhiều kho trong Thẻ kho (gộp kho); phiếu Tồn đầu kỳ ngày sau |
| **Cuối kỳ** kỳ này ↔ **Đầu kỳ** kỳ sau | Chạy Tháng 11 rồi Tháng 12 | Phiếu Tồn đầu kỳ ghi ngày mùng 1: phần mềm tính đúng vào kỳ chứa ngày đó |
| **Bảng chéo** (ô hàng x kho) ↔ **Tổng hợp tồn kho** (Cuối kỳ cùng kho/hàng) | So ô với dòng | Ô trống = tồn 0; "-" chưa từng có sổ |
| **Tổng hợp theo lô** (cộng các lô) ↔ **Tổng hợp tồn kho** | Cộng cột Cuối kỳ các lô của cùng kho, hàng | - |
| **Tổng hợp tồn kho theo thời gian** (Tổng cộng) ↔ Cuối kỳ cùng ngày | Đặt Đến ngày = ngày cuối kỳ | Điều chuyển chưa xử lý xong giữa hai kho cùng chọn bị bỏ |
| **Điều chuyển chưa nhập kho** (cột) ↔ **Đối chiếu chênh lệch điều chuyển** | Ở Đối chiếu, cộng Chênh lệch của dòng chưa xử lý, ở kho nhận | Ngày điều chuyển phải nằm trong kỳ |
| **Phân loại tồn** (số bán) ↔ **Tổng hợp tồn kho** (SL bán hàng - SL bán trả lại) | Chạy Tổng hợp tồn kho cho đúng khoảng Từ-Đến | Cột Tồn của Phân loại **không** so được (kiểu MISA) |
| **Tổng hợp lệnh giao hàng** ↔ **Chi tiết lệnh giao hàng** | Cộng đơn, COD, thực thu, còn thiếu của các đơn trong một lệnh | Cùng lệnh, cùng kỳ |
| **Tổng quan** (SL tồn thẻ 1, 2) ↔ **Tổng hợp tồn kho** (kỳ đến hôm nay) | So cùng kho, hàng | Hai nơi lưu khác nhau (số dư và sổ); phiếu ghi ngày tương lai [SUY RA] |

---

## 5. Quy trình đối chiếu cuối tháng (gợi ý)

1. **Chốt bộ kho và kỳ** (ví dụ cả 3 kho, Tháng 11). Ghi lại để dùng cho mọi báo cáo.
2. Chạy **Tổng hợp tồn kho**. Ghi hàng Tổng: Đầu, Nhập, Xuất, Cuối.
3. Chạy **Tổng hợp nhập xuất tồn nhiều kho** cùng tham số. So hàng Tổng. Lệch: xem **Đối chiếu chênh lệch điều chuyển nội bộ** và cột **Điều chuyển chưa nhập kho**.
4. Với hàng có số lạ, chạy **Thẻ kho** (một kho, một hàng): đọc từng phiếu, mở phiếu từ số chứng từ.
5. Với hàng có hạn dùng, chạy **Tổng hợp theo lô** hoặc Thẻ kho (số lô) để xem lô nào tạo ra số.
6. Với hàng có quy cách, chạy **theo mã quy cách**; so bằng cột "theo ĐVT chính".
7. Mở **Tổng quan** để xem hàng thiếu, thừa, sắp hết hạn, quá hạn sau khi số đã khớp.
8. Nếu so với MISA: nhớ các khác biệt có chủ đích (mục 6).

---

## 6. Khác biệt đã biết so với MISA (không phải lỗi phần mềm)

| Chuyện | Mô tả |
|---|---|
| Phiếu Tồn đầu kỳ ngày 01/11 | MISA tính cả vào tháng 10 (ở Tổng hợp nhập xuất tồn và theo mã quy cách); phần mềm này tính đúng vào tháng 11 |
| Hàng và phiếu chỉ có ở MISA | Số dòng và tổng MISA nhiều hơn (ví dụ 5 dòng hàng không phải "T1" với tổng -7,00) |
| Thứ tự cùng ngày, cùng phiếu | MISA không ổn định; phần mềm theo thứ tự ghi sổ |
| Mã phiếu | Số phiếu MISA (PNK-00001) khác mã trong DB (PNK00001); ngày và số lượng khớp |
| Số theo đơn vị | Cột gốc cộng thẳng Gói và Thùng (giống MISA); cột "theo ĐVT chính" là số quy đổi thật (khác MISA, đã chốt 07/11/2026) |
| Phân loại tồn, Theo dõi xuất kho | Tồn tính kiểu MISA (có thể thấp hơn tồn thật, thậm chí âm) |
| Dòng nghiêng | Phần mềm luôn ghi đủ kho/tiêu chí đã chọn; MISA bỏ bớt |

Nguồn mục 6: `Tong-ket-bao-cao.md` mục 6 và tài liệu từng báo cáo [THEO TÀI LIỆU].

---

## 7. Bàn làm việc và Lịch gửi báo cáo

Hai mục này **chưa có số liệu thật**: Bàn làm việc chỉ là khung số 0; Lịch gửi báo cáo định kỳ chưa làm. Không dùng để đối chiếu.
