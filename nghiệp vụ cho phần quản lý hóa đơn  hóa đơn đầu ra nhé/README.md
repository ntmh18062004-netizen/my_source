# Hướng dẫn nghiệp vụ: Hóa đơn đầu ra (SASUCO Kế toán)

> File này là mục lục: thứ tự nên đọc, cách đọc nhãn độ tin cậy, cách xem sơ đồ.

- **Phạm vi:** Quản lý hóa đơn → Hóa đơn đầu ra (tab Danh sách, Tự động xử lý, Đối soát), Quy tắc hạch toán, Bảng ghép mã, Đồng bộ hóa đơn (menu đang ẩn). Bán hàng → Hóa đơn chỉ nêu ở mức so sánh.
- **Ngày phân tích:** 09/11/2026.
- **Mã commit source:** accounting-fe `02063a3d`, accounting-be `66b37e57` (lấy bằng `git rev-parse` đầu phiên). Tên nhánh chưa ghi lại. Thư mục workspace gốc không phải git repo; mỗi repo con có thể còn thay đổi chưa commit.
- **Cách làm:** 4 agent đọc code song song theo từng phần, sau đó tôi ghép lại. Chỉ đọc code, không chạy app hay DB. Tôi **chưa tự đọc lại từng công thức** trong các phần agent viết, nên nên nhờ người giữ source xác nhận các điểm lệch quan trọng.

## Thứ tự nên đọc

1. `01-tong-quan-bai-toan.md`
2. `02-so-do-tong-quan-he-thong.md`
3. `03-luong-nghiep-vu-end-to-end.md`
4. `04-man-hinh-*.md` (4 file: danh sách, bảng ghép mã, quy tắc hạch toán, đối soát và đồng bộ)
5. `05-lien-ket-giua-cac-man-hinh.md`, `06-cong-thuc-va-quy-tac-tinh.md`, `07-truong-hop-dac-biet-va-loi.md`
6. `09-thuat-ngu.md` (tra khi gặp từ lạ)
7. `99-diem-lech-chua-lam-va-cau-hoi-mo.md`

Không có `08-bao-cao-va-so-lieu.md` vì phạm vi này không có báo cáo riêng. Thư mục `_phan-module/` giữ bản gốc từng agent (và `_BRIEF.md`). Các file 03, 05, 06, 07, 09, 99 được ghép tự động từ các phần đó, nên chia theo "Phần: <tên>"; thuật ngữ có thể lặp giữa các phần, và tham chiếu mục (vd "F.3", "D.1") trỏ tới mục trong đúng phần đó.

## Nhãn độ tin cậy

| Nhãn | Nghĩa |
|---|---|
| `[ĐÃ XÁC MINH]` | Đã đọc đúng đoạn code |
| `[SUY RA]` | Suy ra từ nhiều đoạn, chưa chạy kiểm chứng |
| `[CHƯA XÁC MINH]` | Không tìm thấy hoặc không chắc |

Nguồn dẫn dạng `file:dòng`; số dòng có thể lệch nếu code đổi sau commit trên.

## Xem sơ đồ Mermaid

- VS Code: mở Markdown Preview (cần tiện ích hỗ trợ Mermaid).
- GitHub: tự hiển thị.
- Hoặc dán mã vào mermaid.live.

**Chưa kiểm render:** không có mermaid-cli, chưa xuất `.svg` vào `hinh/`. Nếu sơ đồ nào lỗi, dùng bảng bước ngay dưới nó.

## Độ phủ và hạn chế

- Không tìm thấy test nào cho Hóa đơn đầu ra (theo agent phần danh sách). Các mục `[SUY RA]` chưa được chạy thử.
- Chưa đọc kỹ: phân quyền, mã nguồn InvoiceApi (hệ thống hóa đơn điện tử), `CreateCoreAsync`, bộ phân loại hàng hóa/dịch vụ tự động, e2e. Danh sách đầy đủ trong `99-diem-lech-chua-lam-va-cau-hoi-mo.md`.
- Không ghi mật khẩu, khóa API hay dữ liệu cá nhân thật (chưa quét lại tự động toàn bộ file).
