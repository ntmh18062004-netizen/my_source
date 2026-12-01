# Tổng quan bài toán: Hóa đơn đầu ra

> File này trả lời: phần "Hóa đơn đầu ra" của phần mềm kế toán SASUCO giải quyết bài toán gì, cho ai, có những khái niệm và màn hình nào, cần thiết lập gì trước. Đọc file này đầu tiên.

## 1. Bài toán

Công ty bán hàng và xuất **hóa đơn điện tử** cho khách. Hóa đơn được phát hành và ký ở một hệ thống khác (trong code gọi là `InvoiceApi`). Kế toán vẫn phải ghi nhận doanh thu, thuế GTGT và công nợ phải thu vào sổ. Gõ lại từng hóa đơn thành chứng từ bán hàng thì mất công và dễ sai.

Phần "Hóa đơn đầu ra" làm ba việc:

1. **Nhận hóa đơn** từ hệ thống hóa đơn điện tử, tự động hoặc bằng đối soát (so khớp hai bên và bù hóa đơn thiếu).
2. **Ghép mã**: hóa đơn chỉ có tên khách và tên hàng, kế toán cần mã trong danh mục.
3. **Lập chứng từ bán hàng** (và ghi sổ) từ hóa đơn, theo **quy tắc hạch toán** đã khai báo sẵn.

Người dùng chính là **kế toán**. Hệ thống tự chạy phần lớn việc nền. Người dùng xử lý các hóa đơn bị lỗi hoặc cần xác nhận.

## 2. Khái niệm chính

| Khái niệm | Ví dụ đời thường |
|---|---|
| Hóa đơn đầu ra | Hóa đơn bán ra, ví dụ số 0000125 cho Công ty Minh Phát, tổng 10.800.000đ (tiền hàng 10.000.000đ + thuế 8% = 800.000đ). |
| Ghép mã | Tên "Cty TNHH ABC" trên hóa đơn được gắn với mã khách `KH0007`, giống danh bạ điện thoại. |
| Quy tắc hạch toán | Một "khuôn" khai báo một lần, ví dụ "bán hàng ghi Nợ 131, Có 5111, thuế Có 33311". |
| Chế độ Xác nhận / Tự động | Thiếu mã thì dừng chờ người (Xác nhận), hoặc tự tạo mã và ghi sổ luôn (Tự động). |
| Đối soát | Cuối ngày đối chiếu "sổ bên hóa đơn điện tử" với "sổ bên kế toán", thiếu thì bù. |
| Chứng từ bán hàng | Phiếu kế toán sinh ra từ hóa đơn, nơi thực sự ghi sổ. |

Chi tiết xem `09-thuat-ngu.md`.

## 3. Bản đồ menu (Hóa đơn → Hóa đơn đầu ra)

| Màn hình | Đường dẫn | Tình trạng | Mô tả chi tiết |
|---|---|---|---|
| Hóa đơn đầu ra, tab "Danh sách hóa đơn" | `hoa-don/hoa-don-dau-ra` | Chạy thật | `04-man-hinh-danh-sach-hoa-don-dau-ra.md` |
| Hóa đơn đầu ra, tab "Tự động xử lý hóa đơn" | cùng trang | Chạy thật | `04-man-hinh-quy-tac-hach-toan.md` |
| Hóa đơn đầu ra, tab "Đối soát hóa đơn" | cùng trang | Chạy thật (lịch tự động mặc định tắt) | `04-man-hinh-doi-soat-dong-bo.md` |
| Quy tắc hạch toán | `hoa-don/quy-tac-hach-toan` | Chạy thật | `04-man-hinh-quy-tac-hach-toan.md` |
| Bảng ghép mã (tab Vật tư hàng hóa, Khách hàng) | `hoa-don/bang-ghep-ma` | Chạy thật | `04-man-hinh-bang-ghep-ma.md` |
| Đồng bộ hóa đơn | `hoa-don/dong-bo-hoa-don` | Menu bị ẩn (comment), route còn | `04-man-hinh-doi-soat-dong-bo.md` |

Nguồn: `accounting-fe/layout/NavMenuKetoan.tsx:272-282`, `accounting-fe/routes/routeConfig.tsx:1640-1652` (do các agent đọc, theo báo cáo của họ).

Lưu ý: "Hóa đơn đầu ra" khác **Hóa đơn bán hàng** (menu Bán hàng, loại chứng từ SAInvoice). Xem `05-lien-ket-giua-cac-man-hinh.md`, mục F.3.

## 4. Vòng đời một hóa đơn đầu ra

```mermaid
flowchart LR
  N["Chưa mapping"] --> X["Đang xử lý"]
  X -->|"Đủ mã, lập được"| D["Đã lập chứng từ"]
  X -->|"Thiếu mã hoặc lỗi"| F["Thất bại"]
  F -->|"Đặt lại ghép mã"| N
```

Bốn trạng thái ghép mã/lập chứng từ: Chưa mapping, Đang xử lý, Đã lập chứng từ, Thất bại. Cột "TT hạch toán" (đã ghi sổ hay chưa) là khái niệm khác, dễ nhầm; xem `07-truong-hop-dac-biet-va-loi.md`. Xóa chứng từ để lại trạng thái Mapped nên job nền không lập lại (theo agent phần danh sách, `[SUY RA]`). Sơ đồ chưa kiểm render.

## 5. Thứ tự thiết lập ban đầu

| Bước | Việc | Vì sao |
|---|---|---|
| 1 | Hệ thống hóa đơn điện tử đã kết nối và gửi hóa đơn sang | Không có hóa đơn thì không có gì để xử lý. |
| 2 | Có danh mục Khách hàng và Vật tư hàng hóa | Ghép mã trỏ tới các danh mục này. Chế độ Tự động có thể tự tạo mã thiếu. |
| 3 | Khai báo **Quy tắc hạch toán** (tài khoản Nợ/Có, thanh toán, kho) | Không có quy tắc thì không tự lập chứng từ (có chốt chặn mềm báo thiếu). |
| 4 | Chọn chế độ Xác nhận hay Tự động, đặt mốc "Áp dụng cho hóa đơn từ ngày" | Hóa đơn trước mốc bị bỏ qua. |
| 5 | Xem Bảng ghép mã, sửa dòng sai | Ghép mã chỉ ảnh hưởng chứng từ lập sau. |

Nguồn chi tiết ở các file 04 và 06.
