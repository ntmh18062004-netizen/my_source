# Brief chung cho các agent (đọc kỹ)

Mục tiêu: viết tài liệu nghiệp vụ tiếng Việt cho người MỚI, chưa biết phần mềm, không đọc được code. Phạm vi tổng: **Hóa đơn đầu ra** của phần mềm kế toán SASUCO (menu Hóa đơn → Hóa đơn đầu ra, Quy tắc hạch toán, Bảng ghép mã, Đồng bộ hóa đơn; liên quan Bán hàng → Hóa đơn).

Workspace gốc: `C:\Users\jdx-dev02\SASUCO\sasuco-accounting` (FE: `accounting-fe`, BE: `accounting-be/KetoanApi`). CHỈ ĐỌC code, không sửa, không chạy lệnh ghi DB/migration, không chép bí mật (mật khẩu, khóa, chuỗi kết nối, dữ liệu cá nhân thật). Chỉ được ghi file vào `huong-dan-nghiep-vu/_phan-module/`.

Quy tắc bắt buộc (trích từ `Yeu-cau-AI-doc-source-viet-huong-dan-nghiep-vu.md` — đọc file đó mục 3, 6, 7 nếu cần):
- Code là nguồn sự thật; mọi quy tắc, công thức, thông báo lỗi phải kèm `đường/dẫn/file:số dòng`.
- Gắn nhãn `[ĐÃ XÁC MINH]` (đã đọc đúng đoạn code), `[SUY RA]`, `[CHƯA XÁC MINH]` (ghi rõ đã tìm ở đâu). Không bịa.
- Ghi rõ phần chưa làm: màn giả/dữ liệu mẫu (có thư mục `mock`), nút "đang phát triển", API chưa nối, cờ tắt, route còn nhưng không có trong menu (vd menu "Đồng bộ hóa đơn" đang bị comment trong `layout/NavMenuKetoan.tsx`).
- Dùng đúng nhãn nút/tab/trường người dùng thấy (lấy từ code giao diện); tên kỹ thuật để trong ngoặc.
- Thông báo lỗi chép nguyên văn.
- Văn phong: tiếng Việt, câu ngắn, giải nghĩa thuật ngữ lần đầu, ưu tiên bảng/danh sách, ví dụ số liệu cụ thể, không dán code dài.
- Mỗi màn hình mô tả đúng 8 mục: 1 Mục đích; 2 Ai dùng, khi nào; 3 Thao tác từng bước; 4 Trường dữ liệu quan trọng; 5 Trạng thái, quy tắc, điều kiện chặn (kèm lỗi nguyên văn); 6 Công thức/cách tính; 7 Các trường hợp (phổ biến, ngoại lệ, lỗi); 8 Liên kết với màn khác. Cuối mỗi màn: dòng **"Tình trạng triển khai"** (chạy thật / dữ liệu mẫu / chưa làm).
- Công thức: tên số + nơi hiển thị, công thức lời + ký hiệu, đơn vị/làm tròn, điều kiện loại trừ, ví dụ tính tay + 1 trường hợp biên, `file:dòng`, nói rõ nếu FE và BE tính khác nhau hoặc là số nhập tay.
- Sơ đồ swimlane Mermaid (`flowchart LR`, mỗi làn là một `subgraph` theo vai trò; làn riêng "Hệ thống"; id nút không dấu; nhãn có dấu đặt trong ngoặc kép; nhánh `-->|Có|`; bước chưa có/làm ngoài phần mềm vẽ nét đứt `-.->` + class `ngoai`). Mỗi sơ đồ ≤ ~15 nút, đánh số bước (1),(2)…; dưới sơ đồ có bảng bước: STT | Làn | Hành động/màn hình | Kết quả | Nguồn (`file:dòng`). Có chú thích ngắn.
- Chỉ ghi các trường hợp ngoại lệ: bị chặn, hủy/xóa/hoàn tác, dữ liệu cũ, hai người cùng thao tác, phân quyền.

Cách đọc: đi từ route/menu → page FE → hook → ApiService → Controller BE → Service/Validator/Rules → Document (Mongo) → job nền/Kafka. Đọc cả test ở `accounting-be/KetoanApi.IntegrationTests`, `accounting-fe/e2e` và docs sẵn có (`accounting-fe/Docs`, `accounting-be/KetoanApi/Docs`) để đối chiếu, nhưng code là chuẩn; chỗ lệch ghi vào mục "Điểm lệch / câu hỏi mở".

ĐẦU RA của mỗi agent: MỘT file Markdown duy nhất tên được giao trong `huong-dan-nghiep-vu/_phan-module/`, gồm các phần đánh số cố định để người tổng hợp ghép:
- `## A. Tổng quan phần này` (3–5 dòng + khái niệm chính, ví dụ đời thường)
- `## B. Mô tả màn hình/chức năng` (theo mẫu 8 mục)
- `## C. Luồng nghiệp vụ` (kịch bản có tên người + số liệu; sơ đồ swimlane + bảng bước)
- `## D. Công thức và quy tắc tính`
- `## E. Trường hợp đặc biệt và thông báo lỗi`
- `## F. Liên kết với màn/module khác` (bảng: tạo/đổi gì → ai dùng lại)
- `## G. Thuật ngữ` (bảng)
- `## H. Điểm lệch, chưa làm, câu hỏi mở`
Cuối file: danh sách thư mục/file đã đọc và phần chưa đọc. Báo lại cuối cùng bằng ≤150 từ: file đã ghi, độ phủ, 3 điểm lệch quan trọng nhất.
