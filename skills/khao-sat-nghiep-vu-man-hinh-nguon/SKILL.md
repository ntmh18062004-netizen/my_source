---
name: khao-sat-nghiep-vu-man-hinh-nguon
description: "Khảo sát SÂU nghiệp vụ một màn hình (hoặc một luồng) của hệ thống nguồn (MISA AMIS…) bằng thao tác THẬT trên trình duyệt đang đăng nhập: mọi tab, bảng (cuộn ngang/dọc), dropdown, tìm kiếm, nút, drawer/dialog, icon, CRUD dữ liệu thật với nội dung sát nghiệp vụ, rồi đối chiếu với FE của mình và tự sửa đến khi khớp. Dùng khi: khảo sát hành vi/luồng nghiệp vụ, clone giao diện, đối chiếu MISA ↔ FE, lập ca kiểm thử theo nghiệp vụ thật. Không dùng để quét menu (khao-sat-he-thong-nguon) hay chỉ lấy field (crawl-man-hinh-nguon)."
argument-hint: "URL màn nguồn + tên module FE đích (vd: https://amisapp.misa.vn/purchase/process/suggestpurchase → MuaHang-Portal)"
---

# Khảo sát nghiệp vụ màn hình nguồn → hoàn thiện FE

Skill này là **trung tâm** của chuỗi (xem mục 1). Mục tiêu: hiểu đúng, sâu, chính xác nghiệp vụ và giao diện của hệ thống
nguồn, rồi dựng FE tương đồng và kiểm chứng lại đến khi không còn sai lệch.

## 0. Nguyên tắc bắt buộc (đọc trước mọi bước)

1. **Làm chậm, không đoán.** Mỗi màn: khảo sát → lên kế hoạch chi tiết → thực hiện → **tự đối chiếu** → tự tìm lỗi
   → sửa → đối chiếu lại. Chỉ khi bước hiện tại **không còn thiếu sót và không còn lỗi** mới sang bước kế tiếp.
   Không được đánh dấu xong khi còn mục chưa verify.
2. **Thao tác thật, kiểm chứng bằng số liệu thật.** Cuộn ngang/dọc đến hết, mở mọi dropdown, bấm mọi tab/icon/nút,
   mở mọi drawer/dialog, ghi lại từng con số, từng thông báo, từng hộp xác nhận.
3. **Dữ liệu thật, nghiệp vụ thật.** Được phép CRUD trên tenant đã được chủ dự án cho phép. Nội dung nhập phải sát
   thực tế (tên nhà cung cấp, mặt hàng, số lượng, đơn giá, kho... có nghĩa), **không** dùng "test", "thử nghiệm", "abc".
4. **Sổ ghi bản ghi đã tạo** (xem `rules/03-ghi-so-va-an-toan.md`). Chỉ xóa bản ghi do chính mình tạo, sau khi đã ghi sổ.
5. **Hành động không hoàn tác**: gửi duyệt, hạch toán, duyệt/hủy chứng từ, chuyển trạng thái → đã được cấp quyền, thao tác
   thật trên bản ghi do mình tạo (xem `rules/03`). **Riêng gửi email/thông báo ra ngoài, thanh toán, xuất bản → phải hỏi
   trước** (`AskUserQuestion`), mặc định KHÔNG bấm.
6. **Không đụng tab/phiên không phải của mình.** Chỉ mở tab riêng qua CDP, đóng khi xong. Không bấm "Lưu"/"Đồng ý" ở
   tab có sẵn dữ liệu của người dùng.
7. **Không lưu mật khẩu, token vào file.** Phiên lấy từ trình duyệt đang đăng nhập qua cổng debug.

8. **Mở từng dialog, chọn từng menu / tab / option — mỗi lần chọn, trường nhập liệu và trường hiển thị sẽ khác.**
   Không chỉ nhìn trạng thái mặc định. Với MỌI dialog, dropdown "loại/nguồn/chế độ", tab, radio, checkbox, menu ▾:
   chọn lần lượt từng giá trị, và sau mỗi lần chọn ghi lại: (a) ô nào hiện/ẩn/khóa/đổi nhãn/đổi bắt buộc, (b) cột bảng
   nào đổi, (c) giá trị mặc định/điền sẵn, (d) nút nào đổi (hiện/mờ/đổi tên). Xem mục 2b.
9. **Chậm, kỹ, chắc — test hết mọi trường hợp rồi mới đi tiếp.** Mỗi thao tác phải theo dõi dữ liệu đi đâu: dữ liệu nhập
   xong nằm ở màn nào, trạng thái nào, tham chiếu 2 chiều ra sao, chứng từ nguồn đổi thế nào, hủy/xóa thì trả lại gì.
   Thử nhiều trường hợp: hợp lệ, bỏ trống bắt buộc, vượt độ dài/biên, trùng mã, nhiều dòng, 1 dòng, đổi lựa chọn giữa
   chừng (đã nhập dữ liệu rồi mới đổi nguồn/loại), sửa sau khi lưu, hủy/xóa/đóng khi chưa lưu.
10. **Chia giai đoạn, mỗi giai đoạn khép kín.** Không làm nhiều việc cùng lúc (dễ sót). Mỗi giai đoạn phải có lộ trình
    chi tiết + kết quả phải đạt TRƯỚC khi làm, và checklist đối chiếu SAU khi làm; chưa đạt đủ thì KHÔNG sang giai đoạn
    sau. Xem mục 2c.

## 1. Chuỗi skill (nạp đúng thứ tự, đừng nạp cả chuỗi cùng lúc)

```
Lớp 0  Chuc-vu-cho-AI                    nạp 1 lần đầu phiên: tiêu chuẩn đủ, đúng, tự verify, báo trung thực
Pha 1  khao-sat-he-thong-nguon           bản đồ menu, số màn, cách mở form (ra danh sách màn)
Pha 2  crawl-man-hinh-nguon              cấu trúc field, network API, popup dòng con (ra tài liệu thiết kế)
Pha 3  khao-sat-nghiep-vu-man-hinh-nguon ← SKILL NÀY: thao tác thật, luồng, công thức, số liệu, đối chiếu FE
Pha 4  dựng FE                           theo BẢNG ÁNH XẠ MODULE (mục 4) + skill dựng giao diện
Pha 5  tao-e2e-portal                    E2E từ ca kiểm thử của Pha 3
```

Đầu ra của Pha 3 (file trong `exports/khao-sat-<hệ-thống>/man-hinh/<màn>/`):
- `giai-doan.md`: kế hoạch chia giai đoạn + checklist + bằng chứng đạt (mục 2c).
- `nghiep-vu.md`: luồng, quy tắc, công thức, trạng thái, validate (số liệu thật), kèm ma trận lựa chọn (mục 2b).
- `khac-biet.md`: bảng MISA ↔ FE của mình (có/không/lệch, việc cần làm).
- `ca-kiem-thu.md`: danh sách ca theo nghiệp vụ, kèm dữ liệu đầu vào và kết quả mong đợi.
- `ghi-so.md`: mọi bản ghi đã tạo/sửa trên hệ thống nguồn.
- `anh/`: ảnh các bước quan trọng.

## 2. Quy trình (làm lần lượt, mỗi bước có cổng kiểm tra)

| # | Bước | Cổng để sang bước sau |
|---|---|---|
| 1 | Pre-flight: có cổng debug, phiên đăng nhập, module FE đích | đủ 3 điều kiện |
| 2 | Lập kế hoạch khảo sát: liệt kê tab/bảng/nút/dropdown/dialog/drawer của màn (theo `rules/01`) | kế hoạch có đủ mọi phần tử đã thấy |
| 3 | Khảo sát chỉ đọc: mọi tab, bảng (cuộn hết), dropdown, tìm kiếm, icon (`rules/02`) | ghi đủ số liệu, không còn mục ⬜ |
| 4 | Khảo sát nghiệp vụ: tạo dữ liệu thật theo kịch bản sát thực tế, đọc kết quả, thử sửa/xóa/hủy (`rules/03`) | mọi kịch bản có kết quả đã ghi sổ |
| 5 | Viết `nghiep-vu.md`, `ca-kiem-thu.md` | đối chiếu lại với số liệu bước 3–4 |
| 6 | Đối chiếu FE của mình: `khac-biet.md` (`rules/04`) | không còn dòng "chưa đối chiếu" |
| 7 | Sửa FE theo `khac-biet.md`, chạy lint/tsc/test | tsc 0 lỗi, test đúng |
| 8 | **Tự rà soát vòng lặp** (`rules/04`): đối chiếu lại từng mục, tìm lỗi, sửa, đối chiếu lại | vòng lặp không còn phát hiện gì mới |
| 9 | Báo cáo trung thực: đã xong + đã verify / chưa làm / còn lỗi | — |

## 2b. Ma trận lựa chọn (bắt buộc cho mọi dialog/form có lựa chọn làm đổi giao diện)

Với mỗi dialog/form: lập bảng, mỗi dòng là MỘT lựa chọn (giá trị dropdown, tab, radio, menu ▾, checkbox), mỗi cột là
một quan sát. Chọn thật từng giá trị trên MISA, chụp ảnh, điền bảng:

| Lựa chọn | Ô hiện thêm / ẩn / khóa | Nhãn & bắt buộc đổi | Cột bảng đổi | Mặc định điền sẵn | Nút đổi | Dữ liệu sau Lưu đi đâu |
|---|---|---|---|---|---|---|

Quy tắc:
- Đi hết mọi giá trị, kể cả giá trị ít dùng; không suy ra giá trị này giống giá trị kia.
- Tổ hợp: khi 2 lựa chọn tác động lẫn nhau (Loại × Điều kiện × Ưu đãi...), thử các tổ hợp đại diện và ghi rõ tổ hợp nào chưa thử.
- Đổi lựa chọn SAU khi đã nhập dữ liệu: ghi lại dữ liệu bị giữ, xóa hay hỏi xác nhận.
- Theo dõi dữ liệu sau thao tác: mở màn đích, đọc lại bản ghi, đối chiếu trạng thái/tham chiếu/số đếm của chứng từ nguồn;
  rồi hủy/xóa/sửa và đọc lại để thấy chiều ngược.
- Đưa bảng vào `nghiep-vu.md`; mỗi dòng bảng sinh ít nhất 1 ca trong `ca-kiem-thu.md`.
- FE của mình phải chạy lại đúng bảng này (cùng từng lựa chọn) khi đối chiếu ở bước 6–8.

## 2c. Chia giai đoạn (mỗi giai đoạn khép kín, xong mới sang giai đoạn sau)

Trước khi bắt đầu, lập `giai-doan.md` trong thư mục màn, chia việc thành các giai đoạn nhỏ (gợi ý: G1 chỉ-đọc danh sách &
bảng; G2 từng dialog/form + ma trận lựa chọn; G3 CRUD & trạng thái; G4 luồng liên màn hình & hành động hàng loạt;
G5 sửa FE; G6 tự rà soát & test). Mỗi giai đoạn ghi đủ 4 mục:

1. **Phạm vi**: đúng những phần tử nào của màn thuộc giai đoạn này (không lấn sang giai đoạn khác).
2. **Lộ trình chi tiết**: danh sách đầu việc theo thứ tự, mỗi việc ghi cách làm và cách kiểm chứng.
3. **Kết quả phải đạt**: cái gì tồn tại sau giai đoạn (tài liệu/bảng/ca kiểm thử/code) và tiêu chí "đạt" đo được.
4. **Checklist hoàn thành**: tick từng đầu việc; chưa tick hết hoặc còn lỗi thì ở lại giai đoạn.

Cổng chuyển giai đoạn: (a) mọi đầu việc đã tick, (b) đối chiếu lại với nguồn không còn thiếu/sai (mục 3), (c) ghi 1 dòng
"Giai đoạn N: đạt" kèm bằng chứng (ảnh/số liệu/kết quả test) vào `giai-doan.md`. Phát hiện việc mới giữa chừng → ghi vào giai
đoạn phù hợp, KHÔNG làm chen. Báo cáo cuối nêu rõ giai đoạn nào đạt, giai đoạn nào chưa.

## 3. Vòng tự rà soát (bắt buộc sau MỖI bước làm việc)

```
làm xong bước → đối chiếu lại với nguồn (MISA, số liệu đã ghi)
   → còn thiếu? → bổ sung → quay lại đối chiếu
   → sai?       → sửa → quay lại đối chiếu
   → không thiếu, không sai → (có lỗi kỹ thuật?) sửa → chạy lại
   → sạch hoàn toàn → mới sang bước tiếp theo
```

Mỗi vòng ghi lại 1 dòng vào `khac-biet.md` mục "Nhật ký rà soát": vòng thứ mấy, phát hiện gì, sửa gì.

## 4. Bảng ánh xạ module (đọc CLAUDE.md của module TRƯỚC, skill sau)

Khi dựng FE, **`CLAUDE.md` của module đích thắng** mọi quy ước chung. Ánh xạ mẫu:

| Module FE | Prefix component | Feature mẫu chuẩn | Đường dẫn import | CLAUDE.md |
|---|---|---|---|---|
| `MuaHang-Portal` | `Mh*` | `features/ke-hoach-mua-hang` (`MhDocScreenPage`, `MhDocumentFormDialog`) | `@/…` trong `src/` | `src/modules/MuaHang-Portal/CLAUDE.md` |
| `TaiSanApp` | `Ts*` | `features/nghiep-vu/tai-san/ghi-tang` (đọc `CLAUDE.md` mục 2–5) | alias `@/modules/TaiSanApp/…` | `src/modules/TaiSanApp/CLAUDE.md` |
| `KetoanApp` | `Dm*` | `features/danh-muc/*` (`tao-master-page`) | `@/modules/KetoanApp/…` | `src/modules/KetoanApp/CLAUDE.md` |

Module mới: thêm 1 dòng vào bảng này trước khi làm, và lập `CLAUDE.md` riêng cho module đó.

## 5. Chỗ dễ sai (đã trả giá khi làm MuaHang)

- Lần đầu khảo sát bằng DOM heuristic cho ra **nhãn sai/thiếu** → luôn xác nhận bằng ảnh + thao tác thật.
- `Escape` có thể **đóng luôn cả form** → không dùng Escape để đóng dropdown trong form; bấm ra vùng trống hoặc chọn mục.
- Form chính và hộp con đều là `.vfm__content` → chọn phần tử **trên cùng** (`.last()`), không chọn chung.
- Lưới có thể cuộn ngang: cột ẩn ngoài khung nhìn. Phải cuộn từng bước và gộp đủ tiêu đề.
- Điều hướng URL trực tiếp có thể bị SPA chuyển về trang mặc định → điều hướng nội bộ qua `history.pushState` + `popstate`, thử lại tới khi URL ổn định.
- Ảnh có thể là bản cũ → luôn chụp lại sau thao tác, không tái dùng ảnh cũ.
- Dropdown phẳng và dropdown cây khác nhau (cây có cột Mã | Tên, cha in đậm, nút chân dropdown) — ghi đúng kiểu.
- Số liệu phải lấy **sau khi** server trả về (chờ network/spinner tắt), không đọc ngay sau thao tác.

## 6. Công cụ đi kèm

- `scripts/cdp-raw.cjs`: CDP THÔ (không dùng Playwright). Mở TAB MỚI do script tạo, bấm bằng chuột thật, chụp ảnh, đóng đúng tab đó.
  Lý do: `chromium.connectOverCDP` của Playwright attach mọi tab, nên bị treo khi có 1 tab kẹt (ví dụ tab đang có hộp thoại chờ).
  Khi gặp treo: KHÔNG đóng tab của người dùng; báo người dùng xử lý tab kẹt, hoặc mở tab mới.
- `scripts/doc-tab.cjs`: đọc từng tab theo chiều ngang (tiêu đề cột cuộn ngang, nút, tổng số, dòng đầu).
- `scripts/doc-layout.cjs`: đọc bố cục master–detail: lưới CHÍNH và lưới CHI TIẾT tách riêng, chip trạng thái kèm số đếm.
- `rules/01-lap-ke-hoach.md`, `rules/02-khao-sat-chi-doc.md`, `rules/03-ghi-so-va-an-toan.md`, `rules/04-doi-chieu-va-tu-kiem.md`.

Chạy script: `node <tên>.cjs <url> <thư-mục-ra> "<tab1>|<tab2>"`. Đặt `MSYS_NO_PATHCONV=1` khi gọi từ Git Bash (tránh đổi đường dẫn bắt đầu bằng `/`).
