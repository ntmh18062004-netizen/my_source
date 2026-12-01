# Hướng dẫn nghiệp vụ phần mềm Kho (Sasuco)

Bộ tài liệu này giúp người chưa biết gì về phần mềm Kho tự đọc và tự hiểu, không cần mở code.

- **Phần mềm:** KhoApi (.NET 8 + MongoDB) và kho-portal (React)
- **Nhánh phân tích:** `feature/20261104_longhh_bao-cao`
- **Mã commit:** kho-backend `7415193`, kho-portal `869846a`
- **Ngày phân tích:** 09/11/2026
- **Nguồn:** tài liệu thảo luận trong `KhoApi/Docs` (đối chiếu với code) và code hai repo. Chỉ đọc, không sửa code, không chạy seed hay ghi DB.

## Thứ tự nên đọc

| Thứ tự | File | Trả lời câu hỏi |
|---|---|---|
| 1 | [01-tong-quan-bai-toan.md](01-tong-quan-bai-toan.md) | Phần mềm làm gì, cho ai, khái niệm chính, menu, thứ tự thiết lập |
| 2 | [02-so-do-tong-quan-he-thong.md](02-so-do-tong-quan-he-thong.md) | Toàn cảnh swimlane: ai làm gì, hệ thống ngoài, việc tự động |
| 3 | [03-luong-nghiep-vu-end-to-end.md](03-luong-nghiep-vu-end-to-end.md) | Từng luồng từ đầu đến cuối, có sơ đồ và bảng bước |
| 4 | 04-man-hinh-*.md (5 file, bên dưới) | Từng màn hình dùng để làm gì, thao tác ra sao |
| 5 | [05-lien-ket-giua-cac-man-hinh.md](05-lien-ket-giua-cac-man-hinh.md) | Màn nào sinh dữ liệu, màn nào dùng lại; số liệu nào phải khớp |
| 6 | [06-cong-thuc-va-quy-tac-tinh.md](06-cong-thuc-va-quy-tac-tinh.md) | Công thức, ví dụ tính tay |
| 7 | [07-truong-hop-dac-biet-va-loi.md](07-truong-hop-dac-biet-va-loi.md) | Bị chặn, hủy/xóa/hoàn tác, thông báo lỗi |
| 8 | [08-bao-cao-va-so-lieu.md](08-bao-cao-va-so-lieu.md) | Mỗi báo cáo trả lời gì, báo cáo nào phải khớp nhau |
| 9 | [09-thuat-ngu.md](09-thuat-ngu.md) | Giải nghĩa từ chuyên môn |
| 10 | [99-diem-lech-chua-lam-va-cau-hoi-mo.md](99-diem-lech-chua-lam-va-cau-hoi-mo.md) | Chỗ lệch, chức năng chưa làm, câu hỏi cho người giữ source |

File 04 theo module:

- [04-man-hinh-danh-muc.md](04-man-hinh-danh-muc.md): Cơ cấu tổ chức, Nhân viên, Khách hàng, Nhà cung cấp, Đơn vị tính, Nhóm, Vật tư hàng hóa, Kho, Phương tiện, Bộ lọc cột
- [04-man-hinh-nhap-kho.md](04-man-hinh-nhap-kho.md): Lệnh nhập, Phiếu nhập, Tồn đầu kỳ, đơn mua hàng (Kafka)
- [04-man-hinh-xuat-kho-giao-hang.md](04-man-hinh-xuat-kho-giao-hang.md): Lệnh xuất, Phiếu xuất, Giao hàng
- [04-man-hinh-dieu-chuyen-kiem-ke-lap-rap.md](04-man-hinh-dieu-chuyen-kiem-ke-lap-rap.md): Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ, sổ tồn kho
- [04-man-hinh-bao-cao-tong-quan.md](04-man-hinh-bao-cao-tong-quan.md): Dashboard, Bàn làm việc, Báo cáo

Người mới chỉ cần đọc 01, 02, rồi luồng bạn quan tâm ở 03. Các file còn lại để tra cứu.

## Nhãn độ tin cậy

| Nhãn | Nghĩa |
|---|---|
| `[ĐÃ XÁC MINH]` | Đã đọc đúng đoạn code thực hiện việc đó |
| `[SUY RA]` | Suy ra từ nhiều đoạn code, chưa chạy thử |
| `[CHƯA XÁC MINH]` | Không tìm thấy hoặc không chắc; có ghi đã tìm ở đâu |
| `[THEO TÀI LIỆU]` | Chỉ có trong Docs thảo luận, chưa đối chiếu code |

Trong Docs thảo luận còn các ký hiệu 🆕 (đề xuất), ✅ (đã chốt), ❓ (còn hỏi); bộ này giữ đúng ý nghĩa đó.

## Cách xem sơ đồ Mermaid

- **VS Code:** cài tiện ích "Markdown Preview Mermaid Support", rồi mở xem trước Markdown (Ctrl+Shift+V).
- **GitHub / GitLab:** hiển thị trực tiếp.
- **mermaid.live:** dán nội dung trong khối ```mermaid vào trang này.

**Chưa kiểm render:** các sơ đồ được viết từ code nhưng chưa chạy mermaid-cli, nên chưa có file `.svg` (thư mục `hinh/` không dùng). Khi không vẽ được sơ đồ, đọc bảng bước ngay dưới mỗi sơ đồ.

## Mức độ phủ

- Mọi màn trong menu đều có mặt trong tài liệu, kể cả màn chưa làm. Số mục đã mô tả theo 8 mục của từng nhóm: Danh mục 12/12, Nhập kho 21/21, Xuất kho và giao hàng 17/17, Điều chuyển/Kiểm kê/Lắp ráp 16/16, Báo cáo và Tổng quan 31/31 (có thể lặp nhẹ giữa các nhóm, vd Phương tiện vận chuyển).
- Chưa đọc từng dòng: form giao diện của hầu hết màn, công thức một số báo cáo (Thẻ kho theo lô, Chi tiết tồn kho theo quy cách/nhiều tiêu chí), `ColumnFilterEvaluator`, `DeliveryOrderQueryEngine`. Mỗi chỗ có nhãn trong file tương ứng.
- Chưa thử trên trình duyệt và trên Mongo thật.
- Không có mật khẩu, khóa API hay dữ liệu cá nhân thật trong bộ file này (đã quét từ khóa).

## Việc cần người giữ source trả lời

Xem [99](99-diem-lech-chua-lam-va-cau-hoi-mo.md). Các điểm nổi bật: phân quyền chưa có hiệu lực; đơn mua hàng chưa nối với lệnh nhập; Docs sổ tồn nói Kiểm kê/Lắp ráp ghi sổ trực tiếp nhưng code đi qua phiếu Nhập khác/Xuất khác; thông báo lỗi giao hàng còn nhắc "Xuất kho bán hàng" trong khi code cho cả 4 loại phiếu.
