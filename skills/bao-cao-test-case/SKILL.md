---
name: bao-cao-test-case
description: Test toàn diện một luồng nghiệp vụ TaiSanApp (CRUD + nghiệp vụ chuyên sâu + liên màn hình + phân quyền) rồi lập báo cáo test case dạng .xlsx (1 sheet Tổng hợp + 1 sheet cho mỗi màn hình/luồng) và lưu vào docs/hoantm-bao-cao-test-case. Dùng khi: user yêu cầu "test luồng ...", "test nghiệp vụ ...", "làm test case ...", "báo cáo test case xlsx". KHÁC skill bao-cao-test (docx ngắn 2–4 trang) — skill này là bảng test case chi tiết, có số liệu tự tính.
---

# Báo cáo test case (xlsx) — test toàn diện một luồng nghiệp vụ

Mẫu tham chiếu **chỉ để học cách trình bày và ý tưởng tổng hợp** (không sao chép nội dung):
`C:\Users\jdx-dev06\Source\env.e2e\TestCase_Quan_ly_tai_san_v2.xlsx`

## 0. Nguyên tắc cốt lõi (đọc trước, không thương lượng)

1. **Test thật, ghi thật.** Mỗi dòng test case chỉ được chuyển sang `Pass`/`Fail` khi đã thao tác trên môi trường chạy thật và quan sát được kết quả. Không suy đoán từ đọc code, không điền `Pass` cho "chắc là đúng".
2. **Đầy đủ, không bỏ sót.** Không dừng ở CRUD. Mỗi luồng phải phủ đủ 6 tầng ở mục 3 (màn hình → dialog → validate → nghiệp vụ chuyên sâu → liên màn hình → phân quyền). Thiếu tầng nào phải ghi lý do vào "Điểm cần xác nhận", không im lặng bỏ.
3. **Chính xác hơn nhanh.** Case `Fail` phải tái hiện lại ≥ 2 lần (và loại trừ lỗi do script/dữ liệu test) trước khi ghi. Số liệu tổng hợp phải khớp từng dòng.
4. **Kết quả mong muốn lấy từ nguồn rõ ràng**: tài liệu nghiệp vụ / ADR / MISA reference / hành vi BE đã xác nhận → case đánh dấu **`Có căn cứ`** ở cột N.
   Chỗ nào đã tra đủ các nguồn trên mà vẫn không có quy tắc → áp dụng **cơ chế "Giả định"** (mục 2.5): tự quyết `Pass`/`Fail` *tạm thời* theo lẽ thường nghiệp vụ, đánh dấu **`Giả định`** ở cột N, nêu lý do lẽ thường trong Kết quả mong muốn, đếm riêng ở sheet Tổng hợp và đưa câu hỏi vào "Điểm cần xác nhận". Không bao giờ để một kết quả giả định trông như đã có căn cứ.
5. **Không sửa code sản phẩm để test xanh.** Bug tìm thấy → ghi vào báo cáo + báo user. Thiếu `data-qa` → báo user, không tự thêm trong lúc test.
6. **Dữ liệu test tự tạo qua UI, mã có tiền tố `E2E-`** (hoặc `run.code()` của `e2e/data/run-context.ts`), dọn sạch cuối đợt test. Không sửa/xóa dữ liệu thật của người khác.
7. Không chạy 2 tiến trình Playwright cùng lúc trên cùng một tài khoản (setup đăng nhập lại làm mất phiên của tiến trình kia).

## 1. Nơi lưu — bắt buộc

```
C:\Users\jdx-dev06\Source\Sasuco-web\src\modules\TaiSanApp\docs\hoantm-bao-cao-test-case\{ten-luong}\TestCase_{Ten_luong}.xlsx
```

- `{ten-luong}`: kebab-case không dấu theo luồng được yêu cầu (vd `cap-phat-thu-hoi`, `dieu-chuyen-tai-san`, `kiem-ke`). `{Ten_luong}`: không dấu, nối `_` (vd `TestCase_Cap_phat_thu_hoi.xlsx`).
- Chưa có thư mục thì **tạo mới**. Đã có file cùng tên → lưu bản mới với hậu tố ngày `_YYYYMMDD`, **không ghi đè** báo cáo cũ (để so sánh các đợt test).
- Script sinh xlsx, ảnh chụp, log nháp đặt ở **scratchpad**, không để trong repo. Ảnh bằng chứng quan trọng (lỗi) lưu cạnh file xlsx trong thư mục `evidence/` và trích đường dẫn ở cột Bằng chứng.

## 2. Cách trình bày của file mẫu (học để làm theo)

### 2.1. Cấu trúc workbook
| Sheet | Nội dung |
|---|---|
| `Tổng hợp` | Tiêu đề, dòng ghi chú cách dùng, bảng thống kê mỗi màn hình 1 dòng + dòng Tổng cộng, mục "ĐIỂM CẦN XÁC NHẬN VỚI BA/DEV" |
| `1 {Màn hình}`, `2 {Màn hình}`, … | Mỗi màn hình/luồng một sheet, đánh số thứ tự, tên sheet ≤ 31 ký tự |
| (tuỳ luồng) `Luồng nghiệp vụ` | Kịch bản xuyên nhiều màn hình (mục 3.5) |
| (tuỳ luồng) `Dữ liệu kiểm thử` | Bộ dữ liệu dùng chung: dữ liệu nền, dữ liệu âm (chuỗi quá dài, ký tự đặc biệt, số âm, ngày sai…) để các case chỉ cần trỏ tới |
| (tuỳ luồng) `Lỗi phát hiện` | Danh sách bug gộp (mục 6) |

### 2.2. Sheet test case — 10 cột cố định (A→J), giữ nguyên thứ tự
| Cột | Tên | Quy ước |
|---|---|---|
| A | Module | Tên màn hình, giống nhau mọi dòng của sheet |
| B | ID | `{VIẾT TẮT}-{nn}` (vd `LTS-01`, `NTS-03`, `CCTC-07`); viết tắt 2–5 chữ in hoa, số 2 chữ số, **không trùng ID** toàn workbook, không đánh lại số khi xóa case |
| C | Tiêu đề | Một ý, ngắn, nêu hành vi kiểm (vd "Trùng mã", "Xóa loại đã có tài sản") |
| D | Điều kiện tiên quyết | Tài khoản/quyền, màn hình, dữ liệu nền phải có. Có thể dùng chung một câu cho cả sheet |
| E | Các bước thực hiện | Đánh số `1. … 2. … 3. …`, mỗi bước một dòng (xuống dòng trong ô), mỗi bước một thao tác |
| F | Dữ liệu test | Giá trị cụ thể, **không viết chung chung** ("Mã: COC_NHUA (đã có)", "Tên: 256 ký tự 'T'") — người khác chạy lại phải ra cùng kết quả |
| G | Kết quả mong muốn | Quan sát được, kiểm chứng được (thông báo, dòng xuất hiện, cột số đổi giá trị gì). Nghiệp vụ chưa chốt ghi "Theo nghiệp vụ: chặn hoặc cho phép, có thông báo rõ" và đưa vào Điểm cần xác nhận |
| H | Độ ưu tiên | Danh sách chọn: `Cao` / `Trung bình` / `Thấp` |
| I | Kết quả thực tế | **Để trống khi chưa test**; sau test ghi đúng những gì thấy (thông báo nguyên văn, giá trị thực tế). Pass vẫn ghi ngắn "Đúng như mong muốn" + chi tiết đáng chú ý |
| J | Trạng thái | Danh sách chọn: `Chưa test` / `Pass` / `Fail` / `Blocked`. Mặc định `Chưa test` |

**Cột mở rộng (K→N) — bổ sung so với mẫu để báo cáo đã chạy có thể truy vết**, đặt sau J để công thức tổng hợp (dùng cột B và J) không đổi:
| Cột | Tên | Quy ước |
|---|---|---|
| K | Bằng chứng | Đường dẫn ảnh `evidence/{ID}.png` (bắt buộc với `Fail`/`Blocked`, tuỳ chọn với `Pass` quan trọng) |
| L | Mã lỗi | `BUG-{nn}` trỏ sang sheet `Lỗi phát hiện` (bắt buộc với `Fail`) |
| M | Ngày test / Người test | `dd/MM/yyyy – tên` |
| N | Căn cứ | Danh sách chọn: `Có căn cứ` / `Giả định`. Mặc định `Có căn cứ`; `Giả định` khi kết quả mong muốn là suy luận theo lẽ thường (mục 2.5) |

### 2.3. Định dạng
- Font **Arial 10**; tiêu đề sheet Tổng hợp Arial 14 đậm.
- Hàng tiêu đề: nền xanh lá **`#4E7F0A`**, chữ trắng đậm, căn giữa cả hai chiều, wrap text, viền mảnh.
- Thân bảng: viền mảnh mọi ô, căn trên (`vertical: top`), wrap text cột C–G, I; cột B, H, J căn giữa.
- Độ rộng cột gợi ý: A 18 · B 10 · C 36 · D 34 · E 46 · F 46 · G 50 · H 13 · I 28 · J 13 · K 24 · L 12 · M 20 · N 14.
- **Đóng băng** `xSplit=2, ySplit=1` (cố định cột A–B và hàng tiêu đề), **autoFilter** toàn bảng.
- **Data validation** cột H, J và N (danh sách như bảng trên) — có `showErrorMessage: true` để chặn gõ sai nhãn (sai nhãn làm công thức đếm lệch).
- **Conditional formatting** cột J: `Pass` nền `#C6EFCE`, `Fail` nền `#FFC7CE`, `Blocked` nền vàng/cam nhạt `#FFEB9C`, `Chưa test` để trắng. (Áp dụng cho `J2:J500` để thêm dòng sau vẫn có màu.)
- Hàng tiêu đề riêng cho phần "ĐIỂM CẦN XÁC NHẬN" (đậm Arial 11); mỗi điểm một dòng đánh số `1.`, `2.`, … dạng câu hỏi cụ thể gửi BA/Dev.

### 2.4. Sheet Tổng hợp — ý tưởng tổng hợp
- Hàng 1: `TỔNG HỢP TEST CASE - {LUỒNG / MODULE}`. Hàng 2: ghi chú 1 câu ("Cập nhật Trạng thái ở từng sheet, bảng này tự tính lại" + cảnh báo case giả định nếu có). Hàng 3 trống.
- Hàng 4 (tiêu đề, cùng kiểu xanh lá): `Màn hình | Tổng số TC | Pass | Fail | Blocked | Chưa test | % Pass`.
- Mỗi màn hình một dòng, **công thức** (không gõ số cứng), `'{Tên sheet}'` đặt trong nháy đơn:
  - Tổng: `=COUNTA('1 Loại tài sản'!B2:B500)`
  - Pass/Fail/Blocked/Chưa test: `=COUNTIF('1 Loại tài sản'!J2:J500,"Pass")` (tương tự các trạng thái khác)
  - % Pass: `=IF(B5=0,0,C5/B5)`, định dạng `0.0%`
- Dòng **Tổng cộng** đậm: `=SUM(B5:B12)` … và `=IF(B13=0,0,C13/B13)`.
- Thêm (so với mẫu): cột **Giả định** = số case có `Giả định` ở cột N, và hai cột **Pass giả định**, **Fail giả định** (`=COUNTIFS('{sheet}'!J2:J500,"Pass",'{sheet}'!N2:N500,"Giả định")`, tương tự cho Fail). Dòng Tổng cộng ghi dạng "Fail: 3 (trong đó 2 giả định)". Kết quả chắc chắn = trừ phần giả định.
- Thêm (so với mẫu): cột **% đã test** `=IF(B=0,0,(C+D+E)/B)` và cột **Độ phủ tầng** (ghi tay: có đủ 6 tầng hay còn thiếu tầng nào) để người đọc thấy ngay báo cáo có bỏ sót không.
- Cuối sheet: **"ĐIỂM CẦN XÁC NHẬN VỚI BA/DEV"** — các chỗ không đủ căn cứ để định đúng/sai (nhãn không thống nhất, ràng buộc xóa/ngừng chưa chốt, cột trống không rõ do dữ liệu hay lỗi, màn viết theo field giả định…). Mỗi điểm là một câu hỏi rõ ràng, nêu màn hình/field cụ thể.
- Kết luận 1 dòng ở đầu ("Đạt / Đạt có điều kiện / Không đạt") chỉ viết **sau khi** đã chạy xong; tiêu chí: còn `Fail` mức Cao → Không đạt; còn `Chưa test`/`Blocked` → không được kết luận Đạt.

### 2.5. Cơ chế "Giả định" — khi kết quả mong muốn chưa có căn cứ
Áp dụng **chỉ sau khi** đã tra tài liệu, ADR, MISA reference, code FE và BE (B1) mà không có quy tắc. Ví dụ: đổi Cách quản lý khi loại đã có tài sản; trùng tên cùng cấp cha; ngừng nhóm cha có kéo theo nhóm con không.
1. **Quyết theo lẽ thường nghiệp vụ**, ưu tiên hướng bảo toàn dữ liệu (chặn hành động có thể làm lệch số lượng/tài sản; cho phép hành động không ảnh hưởng dữ liệu đã phát sinh). Ghi lý do 1 câu vào cột G, bắt đầu bằng "[Giả định]" (vd "[Giả định] Phải chặn hoặc cảnh báo, vì đổi sẽ làm lệch số lượng 16 tài sản đã có").
2. **Chạy thật, ghi hành vi thật** ở cột I, rồi gán `Pass` nếu khớp giả định, `Fail` nếu không khớp. Cột N = `Giả định`.
3. Với `Fail` giả định: vẫn lập mã lỗi, nhưng ở sheet `Lỗi phát hiện` ghi mức độ kèm "(giả định)" và trạng thái "Chờ BA xác nhận". Không đẩy dev sửa trước khi BA chốt.
4. **Bắt buộc** thêm một câu hỏi cụ thể vào "ĐIỂM CẦN XÁC NHẬN" (nêu màn hình, thao tác, hai phương án), kèm ID case liên quan.
5. Có kiểm chứng phụ: dù giả định, vẫn phải kiểm các hậu quả đo được (số lượng, trạng thái tài sản có lệch không). Hậu quả đo được là sai (mất/lệch dữ liệu, lỗi 500) thì **không còn là giả định** — đó là `Fail` có căn cứ, đổi cột N về `Có căn cứ`.
6. Khi BA trả lời: cập nhật G, đổi N về `Có căn cứ`, sửa `Pass`/`Fail` theo đáp án (case giả định sai thì bỏ bug), ghi lịch sử vào cột I.
7. Không dùng cơ chế này để né việc tra nguồn: nếu tìm được quy tắc ở tài liệu/BE thì phải dùng quy tắc đó, case là `Có căn cứ`.
8. Kết luận chung của báo cáo (Đạt / Không đạt) chỉ dựa trên kết quả `Có căn cứ`; phần giả định nêu riêng thành một dòng ("còn X case giả định chờ BA").

## 3. Phạm vi test — 6 tầng phải phủ cho MỖI luồng

Trước khi viết case, lập **ma trận phủ** (màn hình × tầng). Ô trống = chưa phủ = phải giải thích.

### 3.1. Tầng 1 — Màn danh sách (master page)
Hiển thị đủ cột + dữ liệu đúng · dữ liệu rỗng (trạng thái rỗng) · phân trang (đổi pageSize, sang trang, giữ trang khi quay lại) · sắp xếp · tìm kiếm (mã/tên/một phần/có dấu–không dấu/hoa–thường/không có kết quả/ký tự đặc biệt) · lọc theo cột kiểu MISA (từng loại điều kiện, nhiều bộ lọc, xóa lọc) · nút Làm mới · ẩn/hiện + kéo giãn cột (giữ sau khi tải lại) · chọn nhiều dòng + `BulkActionBar` · chọn tất cả vượt trang · xuất Excel (đúng cột đang hiển thị, đúng bộ lọc) · nhập Excel (nếu có: file đúng/sai mẫu/trùng/dòng lỗi) · phím tắt danh sách, Enter=Tab trên toolbar · hành động dòng (hover) · cây cha–con nếu có (mở/thu).

### 3.2. Tầng 2 — Dialog Thêm/Sửa/Xem/Nhân bản
Mở dialog (mặc định, tự sinh mã) · thêm hợp lệ (từng biến thể: mọi giá trị enum/loại quản lý/điều kiện hiển thị field) · "Lưu & Thêm" · sửa rồi **mở lại so sánh từng field** (bắt lỗi mất field) · nhân bản · hủy/đóng khi đã nhập dở (có hỏi xác nhận không) · phím tắt/Enter/Esc · combobox FK (lọc đúng, chỉ bản ghi hợp lệ, thêm nhanh FK) · upload ảnh/tệp · bảng con trong dialog (thêm/sửa/xóa dòng, tổng tiền, xóa hết dòng).

### 3.3. Tầng 3 — Validate dữ liệu
Bỏ trống từng trường bắt buộc (lỗi đúng chỗ, đúng câu chữ) · trùng mã/tên (cùng cấp cha nếu cây) · độ dài tối đa (đúng ngưỡng, ngưỡng+1) · ký tự đặc biệt/khoảng trắng đầu–cuối/tiếng Việt có dấu/HTML–script · số (âm, 0, thập phân, quá lớn, chữ) · ngày (sai định dạng, quá khứ/tương lai, từ > đến, năm tài chính/khóa sổ) · tiền/số lượng (làm tròn, tổng chi tiết = tổng chứng từ) · lỗi server hiển thị đúng (dialog "Lỗi từ máy chủ"), dialog không đóng khi BE trả lỗi.

### 3.4. Tầng 4 — Nghiệp vụ chuyên sâu (không chỉ CRUD)
Với mỗi luồng, lập **sơ đồ trạng thái** của chứng từ và của tài sản (`AssetStatus`: IN_STOCK, IN_USE, RESERVED, LOANED, UNDER_REPAIR, PENDING_DISPOSAL, DISPOSED, LOST — xem `docs/Phan-tich-luong-nghiep-vu-tai-san.md`, skill `so-do-quan-tri-tai-san`) rồi test:
- **Mọi chuyển trạng thái hợp lệ** (Nháp → Chờ duyệt → Đã duyệt → Hoàn thành/Hủy…) **và mọi chuyển không hợp lệ** (phải bị chặn, có thông báo).
- **Tác động lên tài sản** sau mỗi bước: trạng thái, người giữ, kho/vị trí, số lượng (tài sản quản lý theo mã **và** theo số lượng — hai nhánh khác nhau), nguyên giá/giá trị còn lại nếu có.
- **Loại trừ lẫn nhau**: tài sản đang ở luồng này không xuất hiện/không chọn được ở luồng khác (điều chuyển, cho mượn, cấp phát, thanh lý, sửa chữa, kiểm kê…).
- **Phê duyệt/workflow**: người gửi, người duyệt, từ chối kèm lý do, duyệt nhiều cấp, tự duyệt, sửa/xóa sau khi duyệt, thu hồi yêu cầu.
- **Hủy/hoàn tác/xóa chứng từ**: tài sản và số lượng có trả về đúng trạng thái trước đó; xóa chứng từ đã có chứng từ phát sinh sau.
- **Ràng buộc xóa/ngừng khi đã phát sinh dữ liệu** (danh mục đã được tài sản/chứng từ tham chiếu) và hiệu ứng dây chuyền (ngừng nhóm cha → nhóm con, loại).
- **Biên & số liệu**: số lượng = tồn / > tồn / 0 / âm; ngày bắt đầu = ngày kết thúc; tài sản vừa tạo; tài sản nhiều lô; hàng loạt (bulk) 1 / nhiều / vượt giới hạn; làm tròn tiền.
- **Đồng thời**: hai người thao tác cùng bản ghi (mở 2 tab/2 tài khoản trong pool), thao tác lặp (bấm Lưu 2 lần, F5 giữa chừng) không tạo bản ghi trùng.
- **Sinh mã tự động**: mã tiếp theo đúng, không trùng khi tạo liên tiếp, FE truyền/không truyền mã.

### 3.5. Tầng 5 — Liên màn hình & tính nhất quán dữ liệu
Sheet `Luồng nghiệp vụ`: mỗi kịch bản là một chuỗi bước xuyên màn hình từ đầu đến cuối (vd: Mua sắm → Thêm tài sản → Cấp phát → Điều chuyển → Sửa chữa → Thu hồi → Thanh lý), cột bổ sung **"Màn hình kiểm đối chiếu"**. Sau mỗi bước phải đối chiếu các nơi sau cùng phản ánh đúng, **bằng cùng một dữ liệu**:
- Danh sách tài sản (cột trạng thái/người giữ/vị trí) · Chi tiết tài sản (tab Quá trình sử dụng/lịch sử) · Dashboard/Tổng quan (số liệu) · Báo cáo liên quan (số lượng, tổng tiền khớp tổng chi tiết) · Biến động/Tình trạng tài sản · Thẻ KPI · Danh mục (cột số lượng Chưa sử dụng/Đang sử dụng/Sửa chữa/Mất–hủy–thanh lý của Loại tài sản đổi đúng).
- Tổng số trên các màn hình khác nhau phải **cộng khớp nhau** (kiểm bằng phép cộng thật, ghi số vào cột Kết quả thực tế).

### 3.6. Tầng 6 — Phân quyền & hệ thống
Tài khoản có/không có quyền xem–thêm–sửa–xóa–duyệt–xuất (nút ẩn/khóa, truy cập thẳng URL khi không có quyền) · phân quyền dữ liệu theo đơn vị/phòng ban · phiên hết hạn giữa chừng · nhật ký truy cập/ghi vết (nếu có) · tải lại trang (F5) giữ đúng trang/bộ lọc theo thiết kế · không lỗi console, không request 4xx/5xx ngoài ý muốn (dùng guard của `e2e/fixtures/guards.ts`) · giao diện: dark/light theme, nội dung dài bị cắt/tooltip, dropdown không bị clip trong dialog.

### 3.7. Số lượng case tối thiểu (để kiểm tra độ đầy đủ)
- Danh mục đơn giản: ≥ 15–25 case/màn.
- Màn nghiệp vụ (chứng từ có trạng thái/duyệt): ≥ 30–50 case/màn, trong đó ≥ 40% là tầng 4–5.
- Mỗi luồng: ≥ 5 kịch bản xuyên màn hình ở sheet `Luồng nghiệp vụ` (1 luồng chính trọn vẹn, ≥ 2 luồng rẽ nhánh/hủy, ≥ 1 luồng bị chặn do loại trừ lẫn nhau, ≥ 1 luồng phân quyền).
Con số chỉ là ngưỡng cảnh báo — đạt ngưỡng nhưng thiếu tầng vẫn là chưa đủ.

## 4. Quy trình thực hiện (làm tuần tự, không nhảy bước)

### B0 — Chốt phạm vi
Từ yêu cầu của user xác định: tên luồng, danh sách màn hình thuộc luồng (đối chiếu `pham-vi-trien-khai` và `features/*` trong `src/modules/TaiSanApp`), route/pageId (`routes/routeConfig.tsx`). Mơ hồ về phạm vi → hỏi user **một lần** rồi mới làm. Báo user danh sách màn hình dự kiến trước khi test.

### B1 — Khảo sát (đọc, không đoán)
- Tài liệu: `docs/` của TaiSanApp (`Phan-tich-luong-nghiep-vu-tai-san.md`, `Tài liệu đặc tả người dùng`, `adr/`, `misa-reference/`), skill đặc tả màn (vd `man-hinh-loai-tai-san`), báo cáo test cũ trong `Hoantm-tong-hop-bao-cao-test` (tránh lặp lỗi đã biết, xem lỗi nào đã sửa).
- Code FE: `constants/*.constants.ts` (cột, `PAGE_ID`), `hooks/use*.dlg.form.ts` (luật validate + thông báo chính xác), `services/*ApiService.ts` (endpoint), `dialogs/`, `pages/` (data-qa, nút).
- BE (`C:\Users\jdx-dev06\Source\Sasuco-BE`, TaiSanApi): rule nghiệp vụ, ràng buộc xóa, chuyển trạng thái, enum — dùng để viết **kết quả mong muốn** đúng. Khi FE và BE mâu thuẫn, ghi vào "Điểm cần xác nhận", không tự chọn bên đúng.
- Ra **bảng sự thật nghiệp vụ**: sơ đồ trạng thái, quan hệ phụ thuộc giữa các màn, quy tắc loại trừ, công thức số liệu (tổng, số lượng).

### B2 — Lập danh sách test case (chưa chạy)
1. Lập ma trận phủ (màn × 6 tầng) ở mục 3.
2. Viết case theo cột A–J (mục 2.2), mỗi case **một mục tiêu kiểm duy nhất**; ID liên tục; Kết quả thực tế để trống; Trạng thái = `Chưa test`.
3. Case phụ thuộc case khác → ghi rõ "Sau LTS-02" ở điều kiện tiên quyết; dữ liệu nền gom vào sheet `Dữ liệu kiểm thử`.
4. Tự rà: mỗi quy tắc nghiệp vụ ở B1 có ít nhất một case khẳng định **và** một case phủ định (chặn).

### B3 — Chuẩn bị môi trường
- Môi trường Development thật (`E2E_BASE_URL`), BE `TaiSanApi` (`VITE_TAISAN_API_BASE_URL`) đang chạy; đăng nhập theo pool tài khoản `.env.e2e.local` (không in mật khẩu ra báo cáo/log).
- Ghi lại: URL FE/BE, nhánh + commit FE (`git rev-parse --short HEAD`), tài khoản/quyền dùng, ngày giờ — đưa vào sheet Tổng hợp.
- Tạo dữ liệu nền qua UI (tiền tố `E2E-`), ghi danh sách vào sheet `Dữ liệu kiểm thử`. Chụp "số liệu trước" (số lượng ở danh mục/dashboard) để so sánh sau.

### B4 — Thực thi test
- Công cụ: Playwright (tham khảo `tao-e2e-portal`, `kiem-thu`, `playwright-rules-test-logic-ui`; helper ở `e2e/taisanapp/helpers/`, spec mẫu `e2e/taisanapp/specs/danh-muc/*.spec.ts`). Script chạy nháp đặt ở scratchpad hoặc `e2e/taisanapp/specs/…` nếu user muốn giữ lại làm spec.
- Quy tắc thao tác: mọi thao tác **và** kiểm chứng đi qua UI; không `waitForTimeout`; chờ bằng `expect(...)`/`waitForResponse`; locator ưu tiên `data-qa` (`getByTestId`); đọc đúng "bẫy đã gặp thật" trong `tao-e2e-portal` (toast Sonner, row filter hasText, combobox race, nút hover, alertdialog "Xóa", dialog "Lỗi từ máy chủ").
- Với **mỗi case**, theo thứ tự: chạy → ghi **kết quả thực tế nguyên văn** (thông báo, số liệu) → chụp ảnh nếu Fail/Blocked → gán trạng thái. Ghi ngay sau khi chạy, không dồn cuối rồi nhớ lại.
- Case phụ thuộc: nếu case tiền đề `Fail` làm không thể chạy case sau → case sau là `Blocked` kèm lý do "Chặn bởi {ID}", không đánh `Fail`.
- Thu console error + request lỗi trong lúc chạy; lỗi bất thường dù case "Pass" vẫn ghi vào cột Kết quả thực tế và sheet lỗi.
- Gặp hiện tượng khác kỳ vọng nhưng **kỳ vọng chưa có căn cứ** → làm theo cơ chế "Giả định" (mục 2.5): gán `Pass`/`Fail` tạm theo lẽ thường, cột N = `Giả định`, thêm câu hỏi vào "Điểm cần xác nhận". Không để trống trạng thái, không gán `Blocked` chỉ vì thiếu căn cứ (`Blocked` chỉ dành cho case không chạy được).

### B5 — Kiểm chứng độ chính xác (bắt buộc trước khi lập file)
1. **Mỗi `Fail`**: chạy lại thủ công ≥ 1 lần + lần chạy tự động thứ 2. Phân loại: (a) lỗi sản phẩm FE, (b) lỗi BE, (c) dữ liệu test sai, (d) script/locator sai, (e) kỳ vọng sai. Chỉ (a)(b) là `Fail`; (c)(d) sửa rồi chạy lại; (e) sửa lại kết quả mong muốn và giải thích trong "Điểm cần xác nhận".
2. **Mỗi `Pass` về số liệu/tác động tài sản**: đối chiếu thật ít nhất 2 nơi (vd danh sách + chi tiết, hoặc danh mục + báo cáo).
3. Chạy lại các case `Cao` còn lại 1 lần nữa để loại trừ flaky (kết quả khác nhau giữa 2 lần → điều tra, không chọn lần đẹp).
4. Quét lại ma trận phủ: không còn ô trống chưa giải thích.
5. **Dọn dữ liệu test**: xóa dữ liệu `E2E-` đã tạo (qua UI, theo thứ tự ngược phụ thuộc); dữ liệu không dọn được ghi vào Điểm cần xác nhận.

### B6 — Sinh file xlsx
- Sinh bằng **Node + exceljs** (đã có trong `node_modules` của repo; môi trường máy này **không có Python** — đừng dùng openpyxl). Hoặc load skill `anthropic-skills:xlsx` để lấy hướng dẫn thao tác. Viết script bằng tool Write vào scratchpad (không dùng heredoc), chạy bằng `node`.
- Tạo thư mục đích (mục 1) rồi `wb.xlsx.writeFile(...)`.
- Khung script (rút gọn):

```js
const ExcelJS = require('C:/Users/jdx-dev06/Source/Sasuco-web/node_modules/exceljs');
const GREEN = 'FF4E7F0A', FONT = { name: 'Arial', size: 10 };
const thin = { style: 'thin', color: { argb: 'FFBFBFBF' } };
const border = { top: thin, left: thin, bottom: thin, right: thin };
const HEAD = ['Module','ID','Tiêu đề','Điều kiện tiên quyết','Các bước thực hiện','Dữ liệu test','Kết quả mong muốn','Độ ưu tiên','Kết quả thực tế','Trạng thái','Bằng chứng','Mã lỗi','Ngày test / Người test','Căn cứ'];
const WIDTHS = [18,10,36,34,46,46,50,13,28,13,24,12,20,14];

const wb = new ExcelJS.Workbook();
wb.calcProperties.fullCalcOnLoad = true;          // Excel tự tính lại công thức khi mở
const sum = wb.addWorksheet('Tổng hợp');
// ... tạo sum trước để nó đứng đầu, rồi mỗi màn hình:
function addCaseSheet(name, cases) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
  ws.columns = WIDTHS.map(width => ({ width }));
  const h = ws.addRow(HEAD);
  h.eachCell(c => { c.font = { ...FONT, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = border; });
  cases.forEach(tc => ws.addRow([tc.module, tc.id, tc.title, tc.pre, tc.steps, tc.data, tc.expected,
                                 tc.priority, tc.actual ?? null, tc.status ?? 'Chưa test', tc.evidence, tc.bug, tc.by, tc.basis ?? 'Có căn cứ']));
  // định dạng thân bảng, validation H/J, conditional formatting J, autoFilter
  for (let r = 2; r <= 500; r++) {
    ws.getCell(`H${r}`).dataValidation = { type: 'list', allowBlank: false, showErrorMessage: true, formulae: ['"Cao,Trung bình,Thấp"'] };
    ws.getCell(`J${r}`).dataValidation = { type: 'list', allowBlank: false, showErrorMessage: true, formulae: ['"Chưa test,Pass,Fail,Blocked"'] };
    ws.getCell(`N${r}`).dataValidation = { type: 'list', allowBlank: false, showErrorMessage: true, formulae: ['"Có căn cứ,Giả định"'] };
  }
  ws.addConditionalFormatting({ ref: 'J2:J500', rules: [
    { type: 'cellIs', operator: 'equal', formulae: ['"Pass"'],    style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFC6EFCE' } } } },
    { type: 'cellIs', operator: 'equal', formulae: ['"Fail"'],    style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFFC7CE' } } } },
    { type: 'cellIs', operator: 'equal', formulae: ['"Blocked"'], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFFEB9C' } } } },
  ]});
  ws.autoFilter = `A1:N${cases.length + 1}`;
}
// Sheet Tổng hợp: công thức + result để viewer không tính lại vẫn thấy số
// ws.getCell('B5').value = { formula: `COUNTA('1 Loại tài sản'!B2:B500)`, result: cases.length };
```

- Công thức phải kèm `result` tính sẵn trong script (một số trình xem không tự tính lại).
- Văn bản nhiều dòng trong ô dùng `\n` + `alignment.wrapText = true`; chiều cao hàng để Excel tự co giãn (không đặt cứng).

### B7 — Kiểm tra file sau khi sinh (đọc lại bằng exceljs)
- [ ] Tên sheet đúng, thứ tự: Tổng hợp trước, các màn sau; công thức trỏ đúng tên sheet (có nháy đơn).
- [ ] Số dòng mỗi sheet = số case; ID không trùng; không còn ô J rỗng; mọi giá trị H, J nằm trong danh sách hợp lệ.
- [ ] Tự đếm lại từng trạng thái từ dữ liệu và **so với `result` ở sheet Tổng hợp**; Tổng cộng = tổng các dòng; `Pass + Fail + Blocked + Chưa test = Tổng`.
- [ ] Mọi `Fail` có Kết quả thực tế + Bằng chứng + Mã lỗi; mọi `Blocked` có lý do; mọi `Pass` có Kết quả thực tế (không để trống); không còn `Chưa test` nào không có lý do trong Điểm cần xác nhận.
- [ ] Ảnh bằng chứng trong `evidence/` tồn tại đúng tên đã trích dẫn.
- [ ] Không có mật khẩu/token/dữ liệu nhạy cảm trong file.
- [ ] Cột N có giá trị cho mọi case; mọi case `Giả định` có "[Giả định]" ở cột G và có câu hỏi tương ứng trong Điểm cần xác nhận; số Giả định ở Tổng hợp khớp đếm tay.
- [ ] Khung trình bày đúng mục 2.3 (freeze, filter, validation, màu).

### B8 — Báo cáo cho user (trong chat)
Ngắn gọn, theo thứ tự: đường dẫn file xlsx · bảng số liệu (tổng/Pass/Fail/Blocked/Chưa test/%Pass) · **danh sách lỗi** (mã, mức độ, mô tả 1 dòng, FE/BE) · các điểm cần xác nhận · phần chưa phủ + lý do · dữ liệu test còn tồn (nếu có). Nói thẳng case nào chưa chắc chắn; không làm đẹp số liệu.

## 5. Sheet `Lỗi phát hiện` (bắt buộc khi có `Fail`)
Cột: `Mã lỗi | Mức độ (Nghiêm trọng / Trung bình / Nhẹ) | Màn hình | Case liên quan | Mô tả | Bước tái hiện | Kết quả thực tế | Kết quả mong muốn | Nghi vấn (FE/BE/Dữ liệu) | Bằng chứng | Trạng thái (Mới / Đã báo / Đã sửa / Retest)`.
- Mức độ: **Nghiêm trọng** = mất/sai dữ liệu, sai số liệu tài sản, chặn luồng chính, lọt qua phân quyền; **Trung bình** = sai quy tắc nghiệp vụ phụ, thông báo sai/thiếu, không chặn luồng; **Nhẹ** = giao diện, câu chữ, tiện dụng.
- Mỗi bug một dòng; nhiều case cùng nguyên nhân gộp một bug và liệt kê các case.

## 6. Test lại (retest) sau khi dev sửa
Cập nhật **cùng file** (hoặc bản `_YYYYMMDD` mới nếu user muốn giữ lịch sử): chỉ chạy lại case Fail/Blocked và các case lân cận (cùng màn, cùng luồng); cập nhật Kết quả thực tế, Trạng thái, cột M (ngày test), Trạng thái bug, cột N nếu BA đã chốt các case giả định (chạy lại cả các case `Giả định` đó); sheet Tổng hợp tự tính lại. Ghi lịch sử retest vào Kết quả thực tế ("Lần 1 Fail: …; Lần 2 (dd/MM) Pass").

## 7. Những điều CẤM
- Điền `Pass` cho case chưa chạy; để Kết quả thực tế trống ở case đã có trạng thái ≠ `Chưa test`.
- Gõ số cứng vào sheet Tổng hợp; đổi nhãn trạng thái ngoài 4 giá trị chuẩn.
- Bịa quy tắc nghiệp vụ rồi trình bày như có căn cứ (suy luận theo lẽ thường phải đánh dấu `Giả định`); tự quyết FE hay BE đúng khi hai bên mâu thuẫn (ghi vào Điểm cần xác nhận, cột N = `Giả định`).
- Dùng "Giả định" khi chưa tra đủ nguồn ở B1, hoặc để che kết quả sai có hậu quả đo được.
- Gộp nhiều mục tiêu vào một case ("kiểm tra tất cả validate"); viết dữ liệu test mơ hồ ("nhập dữ liệu hợp lệ").
- Bỏ qua tầng 4–6 vì "đã test CRUD rồi".
- Sửa code sản phẩm/BE trong lúc test để case xanh; để lại dữ liệu `E2E-` mồ côi; commit file tạm hoặc script nháp vào repo.
- Đưa tài khoản/mật khẩu thật vào báo cáo.

## 8. Checklist trước khi báo xong
- [ ] Ma trận phủ 6 tầng không còn ô trống chưa giải thích.
- [ ] Mọi case đã chạy; `Chưa test`/`Blocked` còn lại đều có lý do.
- [ ] Mọi `Fail` đã tái hiện ≥ 2 lần, đã phân loại nguyên nhân, có ảnh + mã lỗi.
- [ ] Số liệu Tổng hợp khớp từng sheet (B7).
- [ ] File lưu đúng `docs/hoantm-bao-cao-test-case/{ten-luong}/`, không ghi đè bản cũ.
- [ ] Đã dọn dữ liệu test, không còn file tạm trong repo.
- [ ] Đã báo user: đường dẫn, số liệu, lỗi, điểm cần xác nhận, phần chưa phủ.
