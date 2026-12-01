---
name: tao-tai-lieu-ban-hang
description: "Xây dựng trọn bộ tài liệu bán hàng chuẩn cho một phân hệ/sản phẩm Sasuco (PRD, ma trận tính năng, định vị, đối thủ, brochure, slide, tài liệu giải pháp, kịch bản ngành, bảng giá, bảo mật & FAQ, kịch bản demo, playbook, khảo sát, ảnh/video, lộ trình triển khai, đào tạo Sale). Mỗi tài liệu có 2 bản: bản Sale/BOD (phạm vi cam kết) và bản kỹ thuật (đối chiếu thực trạng code). Lưu vào <repo BE>/Docs/tai-lieu-ban-hang và đẩy lên hub-doc. Dùng khi: làm tài liệu bán hàng, tài liệu cho Sale, sales kit, tài liệu sản phẩm cho BOD, PRD cho Sale, battlecard, brochure, kịch bản demo, cập nhật bộ tài liệu bán hàng sau bản phát hành."
---

# Tạo bộ tài liệu bán hàng cho một phân hệ

> Quy trình rút ra từ phiên thí điểm phân hệ **Quản lý tài sản** (13/10/2026).
> Bộ kết quả chuẩn để đối chiếu: `sasuco-taisan/Docs/tai-lieu-ban-hang/` (bắt đầu từ `README.md`).

## 0. Đầu vào

| Tham số | Ví dụ (Tài sản) | Bắt buộc |
|---|---|---|
| Tên phân hệ | Quản lý tài sản | ✅ |
| Repo BE + thư mục API | `sasuco-taisan/TaiSanApi` | ✅ |
| Thư mục FE | `Sasuco-web/src/modules/TaiSanApp` (là **repo git riêng**) | ✅ |
| Tài liệu nghiệp vụ có sẵn | URD, BA, quy trình gốc của khách | nên có |
| projectCode hub-doc | `TAI_SAN` (xem memory; lấy danh sách bằng `doc-get-project-codes`) | ✅ để đẩy hub |
| Thư mục đầu ra | `<repo BE>/Docs/tai-lieu-ban-hang/` | mặc định |

Thiếu tham số bắt buộc → hỏi user, không đoán. Chế độ **cập nhật** (bộ tài liệu đã tồn tại): bỏ qua bước tạo mới, đi thẳng mục 7.

## 1. Checklist tiến trình (đồng bộ vào todo list đầu phiên)

| # | Bước | Điểm dừng |
|---|---|---|
| 1 | Chuẩn bị: pull mọi repo, ghi HEAD, kiểm repo lồng nhau | |
| 2 | Ghi kế hoạch `00-ke-hoach-...md` | |
| 3 | Khảo sát code → **A1 hiện trạng code** (bản kỹ thuật) + tự kiểm 5 điểm then chốt | |
| 4 | **PRD nháp nội bộ** (bản kỹ thuật) | 🔴 G1: user chốt phạm vi cam kết |
| 5 | **PRD v1.0** và **A1 v1.0** (bản Sale/BOD) | 🔴 G2: user duyệt |
| 6 | Fan-out 6 agent viết A2…D2, mỗi tài liệu 2 bản | |
| 7 | Hợp nhất: tự kiểm phát hiện mới, cập nhật A1 kỹ thuật, quét rò rỉ, cập nhật kế hoạch, README | |
| 8 | Đẩy hub-doc theo registry (Draft) | 🔴 G3: báo cáo kết quả |

## 2. Nguyên tắc cốt lõi (bài học từ phiên thí điểm)

1. **Hai bản cho mỗi tài liệu.**
   - Bản Sale/BOD `<mã>-<tên>.md`: trình bày **phạm vi cam kết** của phiên bản. Phần thiết yếu (dashboard, báo cáo, in/xuất…) là phần chắc chắn làm thì viết như tính năng của phiên bản; tính năng để sau ghi là Lộ trình. **Không** đường dẫn code, tên API/endpoint/enum, "mock", "placeholder", "lỗi", "[CẦN BỔ SUNG]".
   - Bản kỹ thuật `<mã>-<tên>.ky-thuat.md`: cùng khung, mỗi khẳng định gắn nhãn ✅ Có sẵn / ⚠️ Có hạn chế / 🔧 Đang hoàn thiện / 🗺️ Lộ trình theo A1 hiện trạng code, kèm bằng chứng và việc cần làm. Đầu file có bảng "mức sẵn sàng". Bản kỹ thuật link sang bản Sale/BOD; **chiều ngược lại không link**.
   - PRD và A1: bản Sale/BOD dùng hậu tố `-v1.0`, bản kỹ thuật không hậu tố.
2. **Phạm vi do user/BOD quyết, không do code quyết.** Ở G1 hỏi rõ: phần nào chắc chắn làm ở 1.0, phần nào sang 1.x (ví dụ chưa test kỹ), phần nào 2.0, điểm khác biệt nào cần nhấn mạnh. Ghi lại quyết định vào kế hoạch và hướng dẫn chung.
3. **Kiểm đúng bản code.**
   - FE có thể là repo git riêng bị gitignore trong repo cha (TaiSanApp → `jdx-portal-taisan`). Chạy `git -C <thư mục FE> log/pull` trong chính thư mục đó; ghi HEAD đã rà vào A1.
   - Trước khi kết luận "chưa có", tìm ở mọi thư mục feature (ví dụ `features/bao-cao` và `features/tai-san/bao-cao`) và mọi nhánh.
4. **Tự kiểm khẳng định then chốt.** Kết luận của agent khảo sát (đặc biệt "không có / mock / lỗi") phải được mở code kiểm lại ít nhất 5 điểm quan trọng nhất trước khi ghi vào A1. Lỗi mức Cao agent viết báo về cũng phải tự kiểm trước khi thêm vào A1 §3.
5. **Không bịa.** Giá, số khách hàng, kết quả đo, trích dẫn khách, logo, thông tin đối thủ không có nguồn. Thay bằng mục tiêu thiết kế có trong URD/PRD hoặc "đề nghị BOD quyết định". Thông tin đối thủ: bản kỹ thuật có URL nguồn; điều chưa chắc bỏ khỏi bản Sale/BOD.
6. **Đếm khớp.** Số mẫu báo cáo, số tính năng, số bước… phải cộng đúng tổng ở mọi tài liệu.
7. **Không ghi đè thay đổi của user.** File có thể đã bị user di chuyển hoặc sửa; trước khi đẩy hub phải kiểm link tương đối và nội dung hiện tại.

## 3. Bước 1–2: Chuẩn bị và kế hoạch

- Pull BE, FE (kể cả repo lồng nhau), ghi HEAD + nhánh.
- Tạo `00-ke-hoach-xay-dung-bo-tai-lieu-ban-hang.md` theo khung: nguyên tắc, hiện trạng đầu vào (tài liệu tái sử dụng), cấu trúc tầng (P0 → A → B/C/D), bảng 15 tài liệu (mã, nội dung, người đọc, định dạng, phụ thuộc), giai đoạn 0–5 có bảng trạng thái, cấu trúc thư mục, quy tắc bảo trì, quyết định đang chờ (Q1…), nhật ký thay đổi. Mẫu: kế hoạch của bộ Tài sản.

## 4. Bước 3–4: Khảo sát code → A1 kỹ thuật → PRD nháp

1. Gọi agent `Explore` (very thorough) với prompt mẫu `references/prompt-mau.md` §1 (kiểm kê tính năng) và §2 (ma trận trạng thái có bằng chứng). Chạy nền §2 trong khi viết kế hoạch.
2. Tự kiểm 5 điểm then chốt (nguyên tắc 4).
3. Viết `A-noi-bo/A1-ma-tran-tinh-nang.md` theo `references/khuon-tai-lieu.md` §A1-kỹ-thuật: nhãn, tóm tắt cho Sale ("khách hỏi gì – trả lời đúng hiện nay"), ma trận theo nhóm (cột: #, tính năng, nhãn, hạn chế, bằng chứng, kiểm trên app), lỗi chặn L1…Ln, độ ổn định, nhật ký.
4. Viết `P0-PRD-<ten>.md` (nháp nội bộ) theo §PRD-nháp: tóm tắt, vấn đề, khách hàng, mục tiêu & chỉ số, giải pháp, **phạm vi theo phiên bản + phương án A/B/C**, phi chức năng, tích hợp, cạnh tranh, đóng gói, lộ trình, rủi ro.
5. 🔴 **G1**: trình user hiện trạng + đề xuất phân pha; hỏi các quyết định phạm vi (nguyên tắc 2). Không sang bước 5 khi chưa có câu trả lời.

## 5. Bước 5: PRD v1.0 và A1 v1.0 (Sale/BOD)

- `P0-PRD-<ten>-v1.0.md` theo §PRD-v1.0: tóm tắt điều hành, vấn đề, khách hàng & người mua, giá trị theo vai trò, phạm vi 1.0 theo nhóm chức năng (điểm khác biệt có ⭐ và mục riêng), linh hoạt theo quy mô, vì sao chọn, nền tảng–bảo mật–tích hợp, lộ trình 1.x/2.0 (không ghi ngày), đóng gói & phương án giá, mô hình triển khai, chỉ số theo dõi, rủi ro, **đề nghị BOD phê duyệt**.
- `A-noi-bo/A1-ma-tran-tinh-nang-v1.0.md` theo §A1-v1.0: cách đọc (1.0/1.x/2.0, ⭐, 🔘), tổng quan theo nhóm (đếm đúng), ma trận chi tiết (tính năng, mô tả lợi ích, người dùng chính, phiên bản), danh sách mẫu báo cáo lấy **đúng tên trong sản phẩm**, ma trận vai trò, FAQ trả lời nhanh.
- Đánh dấu PRD nháp và A1 kỹ thuật là nội bộ, link sang bản v1.0.
- 🔴 **G2**: user duyệt/chỉnh (ví dụ chuyển nhóm sang 1.x, thêm điểm nhấn). Áp chỉnh vào cả PRD v1.0, A1 v1.0 và ghi vào kế hoạch.

## 6. Bước 6: Fan-out viết A2…D2

1. Ghi hướng dẫn chung vào scratchpad từ `references/huong-dan-viet.md`, điền: thư mục, nguồn, **phạm vi đã chốt ở G1/G2**, thực trạng chính.
2. Gọi **6 agent `general-purpose` chạy nền song song**, prompt mẫu `references/prompt-mau.md` §3:

| Agent | Tài liệu | Thư mục |
|---|---|---|
| 1 | A2 Định vị & thông điệp, A3 Đối thủ & battlecard (nghiên cứu web) | `A-noi-bo/` |
| 2 | B1 Brochure, B2 Slide 12–15 trang | `B-khach-hang/` |
| 3 | B3 Tài liệu giải pháp, B4 Kịch bản ngành | `B-khach-hang/` |
| 4 | B5 Bảng giá & gói (khung, không giá), B6 Bảo mật–hạ tầng–FAQ | `B-khach-hang/` |
| 5 | C1 Kịch bản demo, C2 Playbook, C3 Khảo sát & đề xuất | `C-cong-cu-sale/` |
| 6 | C4 Ảnh & video (danh sách + kịch bản), D1 Lộ trình triển khai, D2 Đào tạo Sale | `C-cong-cu-sale/`, `D-trien-khai/` |

3. Agent không sửa kế hoạch, A1 hay file ngoài phần được giao; trả về danh sách file, giả định, điểm cần xác nhận, **phát hiện mới so với A1**.

## 7. Bước 7: Hợp nhất

1. Với mỗi phát hiện mới mức Cao từ agent: mở code tự kiểm → thêm vào A1 kỹ thuật §3 (L…), sửa nhãn sai, ghi nhật ký phiên bản A1.
2. Quét rò rỉ bản Sale/BOD: `python .claude/skills/tao-tai-lieu-ban-hang/scripts/quet-ro-ri.py <thư mục>`. Sửa mọi dòng bị báo (trừ từ ngữ nghiệp vụ hợp lệ, ví dụ "API" khi nói về tính năng đối thủ).
3. Kiểm link tương đối (file có bị di chuyển không) và số đếm khớp.
4. Cập nhật kế hoạch: bảng trạng thái A2…D2 kèm mức sẵn sàng theo bản kỹ thuật, cấu trúc thư mục, quyết định mới (Q…), nhật ký.
5. Viết/cập nhật `README.md` (mục lục 2 cột Sale/BOD – kỹ thuật, thứ tự đọc theo vai trò, quy tắc) theo §README.

## 8. Bước 8: Đẩy hub-doc

1. Kiểm docCode đã dùng: `doc-article-list(projectCode)`. Chọn dải trống `ddMMyyyy` + 2 số (ví dụ 40–73).
2. Sinh registry: `python .claude/skills/tao-tai-lieu-ban-hang/scripts/tao-registry.py <thư mục> <projectCode> <ddMMyyyy> <số bắt đầu>` → `hub-doc-registry.json` (group `tai-lieu-ban-hang` cho bản Sale/BOD, `tai-lieu-ban-hang-ky-thuat` cho bản kỹ thuật; slug `{docCode}-ban-hang-{tên}`; docType 1; status Draft). Viết lại `summary` 1–2 câu cho từng bài (script chỉ điền tạm).
   - Chế độ cập nhật: **giữ nguyên docCode/slug** đã có trong registry; chỉ thêm mã mới cho file mới.
3. Gọi agent `general-purpose` chạy nền, prompt mẫu `references/prompt-mau.md` §4: đọc nguyên văn file → `doc-article-submit` (upsert theo slug).
   - **Mỗi agent 1–2 bài** (khoảng 6 agent song song cho bộ 34 bài). Giao 11–12 bài/agent ở phiên thí điểm khiến agent chạy 35–40 phút và hỏng giữa chừng.
   - **Bài trên khoảng 20 KB: không truyền `chunks`**. Truyền chunks thì nội dung bị chép hai lần, lệnh gọi lên tới khoảng 75 KB, dễ hỏng JSON (`InputValidationError`) hoặc bị dừng.
   - Tài liệu có nội dung rà soát bảo mật: ghi rõ trong prompt rằng đây là tài liệu nội bộ phục vụ sửa lỗi sản phẩm của công ty.
4. Cập nhật `submitted: true` + `articleId` vào registry theo kết quả. Bài lỗi → thử lại, báo user.
5. Không tự chuyển Published.

## 9. Báo cáo cuối (🔴 G3)

Gửi user: danh sách tài liệu (2 bản), mức sẵn sàng tổng hợp, các lỗi/khoảng trống mức Cao mới phát hiện (đặc biệt bảo mật), quyết định đang chờ BOD, kết quả đẩy hub (số bài OK/lỗi, group). Không lặp lại nội dung tài liệu.

## 10. Tài nguyên

- `references/huong-dan-viet.md`: hướng dẫn chung cho agent viết (điền biến).
- `references/khuon-tai-lieu.md`: khung từng loại tài liệu, bảng nhãn, header/nhật ký.
- `references/prompt-mau.md`: prompt cho agent khảo sát, 6 agent viết, 3 agent đẩy hub.
- `scripts/tao-registry.py`: sinh `hub-doc-registry.json`.
- `scripts/quet-ro-ri.py`: quét thuật ngữ kỹ thuật lọt vào bản Sale/BOD.
