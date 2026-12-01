# Hướng dẫn chung cho agent viết tài liệu bán hàng (mẫu)

> Sao chép file này vào scratchpad, thay các biến `{{...}}`, rồi trỏ mọi agent viết tới bản đã điền.
> Bản đã dùng thực tế cho phân hệ Tài sản: xem phần "Phạm vi đã chốt" trong `sasuco-taisan/Docs/tai-lieu-ban-hang/00-ke-hoach-...md`.

## 1. Thư mục và nguồn bắt buộc đọc
Thư mục bộ tài liệu: `{{THU_MUC_DAU_RA}}`

Đọc trước khi viết (bắt buộc):
- `00-ke-hoach-xay-dung-bo-tai-lieu-ban-hang.md`: mục đích từng tài liệu.
- `P0-PRD-{{ten}}-v1.0.md`: **nguồn sự thật về phạm vi cam kết**.
- `A-noi-bo/A1-ma-tran-tinh-nang-v1.0.md`: tính năng theo phiên bản (Sale/BOD).
- `A-noi-bo/A1-ma-tran-tinh-nang.md`: **hiện trạng code** (✅/⚠️/🔧/🗺️, lỗi chặn L…). Nguồn cho bản kỹ thuật.
- `P0-PRD-{{ten}}.md`: PRD nháp nội bộ.

Nguồn nghiệp vụ: {{URD}}, {{BA}}, {{QUY_TRINH_GOC}}, {{TICH_HOP}}, {{CHIEN_LUOC}}, {{HA_TANG}}.
Code (chỉ cho bản kỹ thuật): BE `{{BE}}`; FE `{{FE}}` {{GHI_CHU_REPO_FE}}.

## 2. Hai phiên bản cho mỗi tài liệu
| | Bản Sale/BOD | Bản kỹ thuật |
|---|---|---|
| Tên file | `<Mã>-<ten-khong-dau>.md` | `<Mã>-<ten-khong-dau>.ky-thuat.md` |
| Người đọc | BOD, Sale (nhóm B gửi được cho khách) | PO, đội phát triển, đội triển khai |
| Nội dung | Phạm vi **cam kết** theo PRD v1.0. Phần thiết yếu viết như tính năng của phiên bản 1.0; 1.x, 2.0 ghi là lộ trình | Cùng khung + **đối chiếu thực trạng**: mỗi khẳng định/bước gắn nhãn theo A1 hiện trạng code; việc phải làm để bản Sale/BOD thành đúng (tham chiếu L…); điểm cần xác minh trên app |
| Cấm | Đường dẫn code, tên API/endpoint/enum, "mock", "placeholder", "lỗi", "chưa có" với tính năng 1.0; "[CẦN BỔ SUNG]" (đổi thành "đề nghị BOD quyết định" hoặc bỏ) | Không giới hạn; dùng đường dẫn code làm bằng chứng |

Bản kỹ thuật có bảng đầu "Mức sẵn sàng của tài liệu này" (% khẳng định đúng với code, điểm vênh chính).

## 3. Phạm vi đã chốt (điền từ G1/G2, agent không được đổi)
- **1.0:** {{PHAM_VI_1_0}}
- **Điểm khác biệt phải nhấn mạnh:** {{DIEM_NHAN}}
- **1.x:** {{PHAM_VI_1_X}}
- **2.0:** {{PHAM_VI_2_0}}
- **Ghi chú diễn đạt:** {{GHI_CHU}} (ví dụ: thông báo 1.0 chỉ ghi "trong phần mềm")
- **Thực trạng chính (cho bản kỹ thuật):** {{THUC_TRANG}}

## 4. Quy tắc nội dung
- Tiếng Việt có dấu, ưu tiên bảng; ngôn ngữ người mua: vấn đề → giải pháp → lợi ích.
- **Không bịa số liệu** (giá, số khách, kết quả đo, trích dẫn, logo). Dùng mục tiêu thiết kế trong PRD; ô trống "điền sau khi có số liệu thí điểm" chỉ trong bản kỹ thuật hoặc tài liệu dạng mẫu (B5, C3).
- **Không bịa thông tin đối thủ**: bản kỹ thuật có URL nguồn; điều chưa chắc ghi "cần kiểm chứng" ở bản kỹ thuật và bỏ khỏi bản Sale/BOD.
- Không mạo danh, không dùng logo/thương hiệu đối thủ ngoài việc nêu tên để so sánh.
- Đầu file: bảng thông tin (Sản phẩm, Phiên bản tài liệu, Ngày, Người đọc, Mục đích, Tài liệu đi kèm). Cuối file: bảng lịch sử phiên bản.
- Bản kỹ thuật ghi "Bản Sale/BOD: [link]"; bản Sale/BOD **không** link sang bản kỹ thuật.
- Tham chiếu chéo PRD v1.0 / A1 v1.0 thay vì chép dài (riêng tài liệu gửi khách như B3 được chép danh sách báo cáo, ma trận vai trò vì khách đọc trực tiếp).
- Slide (B2): markdown từng slide (tiêu đề, ≤ 6 dòng, gợi ý hình, lời thoại).
- Ảnh/video (C4): danh sách cảnh, kịch bản, dữ liệu mẫu; không tạo ảnh, không dựng cảnh giả.

## 5. Đầu ra mỗi agent
Danh sách file đã tạo (1–2 dòng mỗi file); giả định tự quyết; điểm cần user/BOD xác nhận; **phát hiện mới so với A1 hiện trạng code** (kèm file:dòng). Không sửa file ngoài phần được giao, không sửa kế hoạch và A1.
