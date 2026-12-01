# 01. Tổng quan bài toán

File này trả lời: phần mềm Kho giải quyết bài toán gì, cho ai dùng, quản lý những thứ gì, có những màn nào, và phải thiết lập gì trước khi dùng.
Đọc file này đầu tiên. Chi tiết từng màn nằm ở các file 04, từng luồng ở file 03.

## 1. Phần mềm giải quyết bài toán gì

Kho (KhoApi + kho-portal) là module **quản lý kho hàng hóa, vật tư** của hệ thống Sasuco. Nó trả lời bốn câu hỏi hằng ngày của người làm kho:

1. **Trong kho đang có gì?** Hàng nào, bao nhiêu, lô nào, hạn dùng khi nào, ở kho nào.
2. **Hàng vào, ra, chuyển đi đâu?** Nhập kho, xuất kho, điều chuyển giữa các kho, lắp ráp hoặc tháo dỡ, kiểm kê.
3. **Giao hàng đến đâu rồi?** Lệnh giao hàng, phương tiện, tiền thu hộ (COD).
4. **Số liệu nói gì?** Báo cáo nhập xuất tồn, thẻ kho, tuổi tồn, cảnh báo tồn tối thiểu và hết hạn.

**Dành cho:** thủ kho, nhân viên kho, người điều phối giao hàng, quản lý kho xem báo cáo. `[ĐÃ XÁC MINH]` Kho quản lý sâu hơn kế toán (lô, hạn dùng, quy cách). Dữ liệu sau khi chốt dự kiến chuyển sang kế toán nhưng việc này **chưa làm** (`kho-backend/CLAUDE.md`).

## 2. Khái niệm chính (kèm ví dụ đời thường)

| Khái niệm | Nghĩa | Ví dụ |
|---|---|---|
| Hàng hóa (vật tư hàng hóa) | Thứ được cất trong kho | Laptop Dell, sữa hộp 1 lít |
| Kho | Nơi cất hàng, thuộc một chi nhánh | Kho Hà Nội |
| Đơn vị tính (ĐVT) | Đơn vị đếm hàng; hàng có ĐVT chính và ĐVT quy đổi | Chính: Hộp. Quy đổi: 1 Thùng = 24 Hộp |
| Lô, hạn dùng | Mẻ hàng và ngày hết hạn, nhập ở chứng từ | Lô L01, hạn 31/12/2026 |
| Quy cách | Mã phân biệt cùng một hàng (serial, mã riêng) | Serial SN001 |
| Lệnh | Kế hoạch việc cần làm, **chưa đổi tồn** | Lệnh nhập kho 100 hộp |
| Phiếu | Chứng từ thực tế, **đổi tồn ngay khi lưu** | Phiếu nhập kho thực nhận 98 hộp |
| Sổ tác động tồn kho | Cuốn sổ ghi mọi lần tồn tăng, giảm | Nhập +98, xuất −10 |
| Số dư tồn | Tồn hiện tại theo hàng × kho × lô × hạn × quy cách | Sữa, Kho Hà Nội, L01: 88 |
| Combo | Hàng ghép từ nhiều hàng khác, không có tồn riêng | Bộ quà tặng |

Ví dụ đời thường: **lệnh** giống tờ giấy "mai nhập 100 hộp sữa"; **phiếu** là biên bản thủ kho ký khi hàng thật sự nằm trong kho; **sổ tác động tồn kho** là cuốn sổ cái ghi mọi biên bản đó. Tồn không bao giờ sửa trực tiếp; muốn đổi phải lập hoặc xóa phiếu.

## 3. Bản đồ menu

Nguồn: `kho-portal/layout/navConfig.ts:36-96`, `kho-portal/routes/routeConfig.tsx:54-88`. `[ĐÃ XÁC MINH]`

| Nhóm menu | Màn | Đường dẫn | Tình trạng | File mô tả |
|---|---|---|---|---|
| Tổng quan | Dashboard (4 thẻ cảnh báo) | /dashboard | Chạy thật (chưa thử trình duyệt) | 04-man-hinh-bao-cao-tong-quan |
| Tổng quan | Bàn làm việc | /ban-lam-viec | Chỉ khung, 9 thẻ số 0 cứng | 04-man-hinh-bao-cao-tong-quan |
| Quản lý kho | Danh mục kho | /quan-ly-kho/danh-muc-kho | Dùng lại màn Kho | 04-man-hinh-danh-muc |
| Quản lý kho | Tồn đầu kỳ | /quan-ly-kho/ton-dau-ky | Chạy thật | 04-man-hinh-nhap-kho |
| Hoạt động kho | Nhập kho | /hoat-dong-kho/nhap-kho | Chạy thật; một số tab chỉ là khung | 04-man-hinh-nhap-kho |
| Hoạt động kho | Xuất kho | /hoat-dong-kho/xuat-kho | Chạy thật; tab Đơn đặt hàng là dữ liệu mẫu | 04-man-hinh-xuat-kho-giao-hang |
| Hoạt động kho | Điều chuyển | /hoat-dong-kho/dieu-chuyen | Chạy thật; tab Yêu cầu điều chuyển chưa nối | 04-man-hinh-dieu-chuyen-kiem-ke-lap-rap |
| Hoạt động kho | Lắp ráp - Tháo dỡ | /hoat-dong-kho/lap-rap-thao-do | Chạy thật | 04-man-hinh-dieu-chuyen-kiem-ke-lap-rap |
| Hoạt động kho | Kiểm kê | /hoat-dong-kho/kiem-ke | Chạy thật (chưa thử Mongo thật) | 04-man-hinh-dieu-chuyen-kiem-ke-lap-rap |
| Giao hàng | Giao hàng tự vận chuyển | /giao-hang/tu-van-chuyen | Chạy thật | 04-man-hinh-xuat-kho-giao-hang |
| Giao hàng | Giao hàng qua đơn vị vận chuyển | /giao-hang/don-vi-van-chuyen | Chưa làm (giao qua đơn vị vận chuyển chưa có; xem 99) | 04-man-hinh-xuat-kho-giao-hang |
| Giao hàng | Phương tiện vận chuyển | /giao-hang/phuong-tien-van-chuyen | Chạy thật | 04-man-hinh-danh-muc |
| Báo cáo | Báo cáo (26 mẫu) | /bao-cao/bao-cao | 20 mẫu chạy thật, 6 chưa làm | 04-man-hinh-bao-cao-tong-quan |
| Báo cáo | Lịch gửi báo cáo định kỳ | /bao-cao/lich-gui-bao-cao-dinh-ky | Chỉ có tiêu đề | 04-man-hinh-bao-cao-tong-quan |
| Danh mục | Vật tư hàng hóa, Nhóm vật tư hàng hóa, Đơn vị tính, Kho | /danh-muc/... | Chạy thật | 04-man-hinh-danh-muc |
| Danh mục | Khách hàng, Nhà cung cấp, Nhân viên | /danh-muc/... | Chạy thật (Nhân viên chỉ xem) | 04-man-hinh-danh-muc |
| Danh mục | Cơ cấu tổ chức, Phương tiện vận chuyển | /danh-muc/... | Cơ cấu chỉ xem; Phương tiện chạy thật | 04-man-hinh-danh-muc |

Chi tiết các điểm "khung / chưa làm" nằm ở [99](99-diem-lech-chua-lam-va-cau-hoi-mo.md).

## 4. Dữ liệu đến từ đâu

| Loại | Gồm | Ghi chú |
|---|---|---|
| Lấy từ BaseIndex, chỉ xem | Cơ cấu tổ chức, Nhân viên | Không tự tạo trong Kho |
| Vừa tự tạo vừa đồng bộ | Khách hàng, Nhà cung cấp, Đơn vị tính, Kho | Bản ghi biến mất ở nguồn chỉ bị đánh dấu "Không còn ở nguồn", không xóa |
| Chỉ tự tạo trong Kho | Nhóm vật tư hàng hóa, Vật tư hàng hóa, Phương tiện vận chuyển | |
| Từ Mua hàng qua Kafka | Đơn mua hàng (hiện ở tab Đơn đặt hàng nhập kho) | Mặc định **tắt** (`Enabled=false`) |

## 5. Vòng đời của đối tượng chính

Hàng hóa đi vào, nằm trong và đi ra khỏi kho như sau:

```mermaid
flowchart LR
  subgraph NK["Thủ kho"]
    A1(["(1) Lập lệnh nhập kho"])
    A2["(2) Bấm Hoàn thành"]
    A3["(5) Lập lệnh xuất kho, bấm Hoàn thành"]
  end
  subgraph HT["Hệ thống"]
    B1["(3) Sinh phiếu nhập, ghi sổ, tồn tăng"]
    B2["(4) Số dư tồn theo hàng, kho, lô, hạn"]
    B3["(6) Sinh phiếu xuất, ghi sổ, tồn giảm"]
  end
  subgraph GH["Điều phối giao hàng"]
    C1["(7) Lập lệnh giao hàng, giao, hoàn thành"]
  end
  A1 --> A2 --> B1 --> B2 --> A3 --> B3 --> C1
```

Chú thích: chữ nhật là bước, hình tròn là bắt đầu. Bảng bước đầy đủ và các nhánh nằm ở [03](03-luong-nghiep-vu-end-to-end.md), mục luồng Nhập kho và Xuất kho.

## 6. Thứ tự thiết lập ban đầu

Dựa trên khóa ngoại và ô bắt buộc thật `[ĐÃ XÁC MINH]` (chi tiết ở [05](05-lien-ket-giua-cac-man-hinh.md)):

1. **Cơ cấu tổ chức** (đồng bộ từ BaseIndex) trước, vì **Kho bắt buộc có chi nhánh**.
2. **Kho.**
3. **Đơn vị tính**, **Nhóm vật tư hàng hóa**, **Nhà cung cấp** (không bắt buộc cứng, nhưng cần có trước khi khai hàng).
4. **Vật tư hàng hóa.**
5. **Khách hàng**, **Nhân viên** (đồng bộ), rồi **Phương tiện vận chuyển** (cần nhân viên nếu gán tài xế).
6. **Tồn đầu kỳ** để có số dư ban đầu, sau đó mới nhập, xuất và điều chuyển.

## 7. Điểm cần biết ngay

- **Phân quyền chức năng chưa có hiệu lực**: phía máy chủ và giao diện luôn cho phép; chỉ có quyền vào trang theo SSO.
- **Đơn mua hàng và lệnh nhập kho chưa nối với nhau**: Kafka hiện chỉ nhận, hiển thị, ghi nhận trạng thái và gửi tin về Mua hàng; chưa tự tạo lệnh hay phiếu.
- **Kiểm kê, lắp ráp, tháo dỡ không tự đổi tồn**: chúng sinh ra phiếu Nhập khác hoặc Xuất khác, chính các phiếu đó mới ghi sổ.
- Mọi tồn không được âm ở bất kỳ ngày chứng từ nào.
- Phần giao diện (portal) **chưa được thử trên trình duyệt** theo các tài liệu thảo luận.
