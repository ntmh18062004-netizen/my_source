# Khung tài liệu

Mẫu chuẩn đầy đủ: `sasuco-taisan/Docs/tai-lieu-ban-hang/`. Khi viết bộ mới, mở file tương ứng của bộ Tài sản làm mẫu, giữ khung, thay nội dung.

## Header và lịch sử (mọi tài liệu)

```markdown
# <Mã>. <Tên tài liệu>: Phân hệ <Tên phân hệ>

| | |
|---|---|
| **Sản phẩm** | <Tên phân hệ>, thuộc hệ sinh thái Sasuco |
| **Phiên bản tài liệu** | 1.0 |
| **Ngày ban hành** | dd/MM/yyyy |
| **Người đọc** | ... |
| **Mục đích** | ... |
| **Tài liệu đi kèm** | [PRD v1.0](...) · [A1 v1.0](...) |
...
---
| Phiên bản | Ngày | Nội dung |
|---|---|---|
| 1.0 | dd/MM/yyyy | ... |
```
Bản kỹ thuật thêm dòng "Bản Sale/BOD: [link]" và bảng "Mức sẵn sàng của tài liệu này".

## Nhãn thực trạng (A1 kỹ thuật và mọi bản kỹ thuật)

| Nhãn | Nghĩa với Sale | Nghĩa kỹ thuật |
|---|---|---|
| ✅ Có sẵn | Bán và demo được | FE nối API thật |
| ⚠️ Có hạn chế | Bán được, nói rõ hạn chế | Luồng chính chạy, thao tác phụ khóa/thiếu |
| 🔧 Đang hoàn thiện | Không demo | BE có FE chưa, hoặc FE khung/mock, hoặc luồng lỗi |
| 🗺️ Lộ trình | Chỉ nhắc như kế hoạch | Mới có thiết kế/enum |

Cột "Kiểm trên app": ⬜ chưa kiểm, ✔️ đúng, ✖️ lỗi.

## §A1-kỹ-thuật (`A-noi-bo/A1-ma-tran-tinh-nang.md`)
0. Nhãn · 1. Tóm tắt cho Sale (bán được ngay; bảng "khách hỏi – trả lời đúng hiện nay") · 2. Ma trận theo nhóm (# | Tính năng | Nhãn | Hạn chế | Bằng chứng | Kiểm trên app), có bảng mức sẵn sàng mẫu báo cáo (đếm khớp tổng) · 3. Lỗi chặn L1…Ln (Mã | Lỗi | Ảnh hưởng | Vị trí | Mức) + mục con cho khoảng trống của điểm nhấn (ví dụ GS-1…GS-7) + hạ tầng · 4. Độ ổn định (phần chưa chạy dữ liệu thật) · 5. Nhật ký (ghi HEAD repo đã rà).

## §PRD-nháp (`P0-PRD-<ten>.md`, nội bộ)
Tóm tắt · Bối cảnh & vấn đề · Khách hàng mục tiêu (phân khúc, người mua – người dùng) · Mục tiêu & chỉ số (kinh doanh, kết quả khách hàng, sản phẩm) · Giải pháp (vòng đời, khối chức năng MoSCoW + tham chiếu URD, cấu hình theo đơn vị) · **Phạm vi theo phiên bản**: 6.1 hiện trạng, 6.2 phân pha v1.0/v1.1/v1.2/v2.0, 6.3 phương án A/B/C cho lãnh đạo · Phi chức năng (cột hiện trạng) · Tích hợp · Cạnh tranh · Đóng gói & giá · Lộ trình · Rủi ro · Câu hỏi mở · Tham chiếu · Nhật ký.

## §PRD-v1.0 (`P0-PRD-<ten>-v1.0.md`, Sale/BOD)
1 Tóm tắt điều hành · 2 Vấn đề khách hàng · 3 Khách hàng mục tiêu (phân khúc + ai mua/ai dùng) · 4 Giá trị (theo vai trò + mục tiêu thiết kế) · 5 Phạm vi 1.0 (vòng đời, nhóm chức năng, điểm nhấn ⭐, một sản phẩm cho mọi quy mô) · 6 Vì sao chọn · 7 Nền tảng, bảo mật, tích hợp · 8 Lộ trình 1.x/2.0 (không ngày) · 9 Đóng gói & phương án giá · 10 Mô hình triển khai · 11 Chỉ số theo dõi · 12 Rủi ro & hướng xử lý · 13 **Đề nghị BOD phê duyệt** · 14 Tài liệu liên quan.

## §A1-v1.0 (`A-noi-bo/A1-ma-tran-tinh-nang-v1.0.md`, Sale/BOD)
1 Cách đọc (1.0/1.x/2.0, ⭐, 🔘 tùy chọn; quy tắc chỉ cam kết 1.0) · 2 Tổng quan theo nhóm (số tính năng đếm đúng) · 3 Ma trận chi tiết (Tính năng | Mô tả lợi ích | Người dùng chính | Phiên bản) · 4 Danh sách mẫu báo cáo **đúng tên trong sản phẩm** · 5 Ma trận vai trò (● thao tác, ○ xem) · 6 Trả lời nhanh câu hỏi khách.

## §README
Bảng thông tin (sản phẩm, ngày, trạng thái, skill tạo lại, hub projectCode + group) · Hai phiên bản (bảng quy ước tên file) · Danh mục (Mã | Tài liệu | Bản Sale/BOD | Bản kỹ thuật) · Thứ tự đọc theo BOD/Sale/PO-Dev · Quy tắc cập nhật.

## Cấu trúc thư mục đầu ra
```
<repo BE>/Docs/tai-lieu-ban-hang/
├── README.md
├── 00-ke-hoach-xay-dung-bo-tai-lieu-ban-hang.md
├── P0-PRD-<ten>.md                 (kỹ thuật)
├── P0-PRD-<ten>-v1.0.md            (Sale/BOD)
├── hub-doc-registry.json
├── A-noi-bo/      A1 (2 bản), A2, A3 (.md + .ky-thuat.md)
├── B-khach-hang/  B1…B6 (.md + .ky-thuat.md)
├── C-cong-cu-sale/ C1…C4 (.md + .ky-thuat.md)
└── D-trien-khai/  D1, D2 (.md + .ky-thuat.md)
```
