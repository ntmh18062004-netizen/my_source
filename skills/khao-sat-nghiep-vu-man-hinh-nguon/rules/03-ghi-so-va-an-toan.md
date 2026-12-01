# Rule 03 — Thao tác nghiệp vụ có ghi dữ liệu thật

Chỉ bắt đầu sau khi rule 02 xong. Mỗi thao tác ghi đều phải có sổ ghi.

## Nội dung nhập phải sát thực tế

- Lấy dữ liệu có sẵn trong danh mục của tenant (nhà cung cấp, mặt hàng, kho, đơn vị...) thay vì tự bịa.
- Số liệu hợp lý (SL, đơn giá, tỷ lệ CK, thuế theo mặt hàng), ngày trong khoảng hợp lý, diễn giải có nghĩa nghiệp vụ.
- Mã số/chứng từ để hệ thống tự sinh khi màn cho phép; ghi lại mã vừa sinh.
- Cấm: "test", "thử", "abc", "xxx", số giả chuỗi `123`.

## Sổ ghi (bắt buộc)

Trước khi ghi: thêm dòng vào `ghi-so.md` với trạng thái `dự kiến`. Sau khi thành công: đổi thành `đã tạo`, ghi:
`thời điểm | màn | thao tác | số chứng từ/id | nội dung chính | kết quả (thông báo/hộp hiện)`.
Nếu thất bại: ghi nguyên văn thông báo lỗi.

## Được phép xóa không?

- Chỉ xóa bản ghi có trong `ghi-so.md` với trạng thái `đã tạo` **do chính mình tạo**.
- Xóa xong: đổi trạng thái thành `đã xóa`, ghi thời điểm.
- Không xóa/sửa dữ liệu do người khác tạo, kể cả khi thấy dễ dàng.

## Hành động không hoàn tác: hỏi trước

Mặc định dừng và hỏi người dùng (AskUserQuestion) trước khi bấm: gửi thông báo/email, thanh toán, xuất bản,
chuyển trạng thái không quay lại được. Chỉ bấm khi người dùng đã đồng ý cho đúng hành động đó.

**Đã được chủ dự án cấp quyền thường trực (chốt 28/10/2026) — thao tác thật, KHÔNG cần hỏi lại:**
gửi duyệt, hạch toán/ghi sổ, duyệt/từ chối/hủy chứng từ, chuyển trạng thái, và các hành động không hoàn tác tương tự
— vì không thao tác thật thì không hiểu được luồng và nghiệp vụ. Điều kiện: chỉ trên bản ghi do chính mình tạo
(đã ghi `ghi-so.md`), người thực hiện/người nhận là chính tài khoản đang đăng nhập, ghi lại kết quả từng bước
(trạng thái trước/sau, ID quy trình, thông báo).

**Vẫn PHẢI hỏi / KHÔNG bấm:** mọi thao tác gửi **email** ra ngoài (bấm "Gửi" ở form gửi email NCC...). Khảo sát đến
hết form (mở, đọc bố cục, soạn thử) rồi dừng, ghi "chưa kiểm chứng: gửi email thật" vào báo cáo.

## Trình tự nghiệp vụ tối thiểu nên thử (theo màn)

1. Tạo mới (điền đủ bắt buộc, để trống bắt buộc để xem validate → ghi thông báo).
2. Lưu, rồi mở xem; kiểm tra số liệu tự tính (thành tiền, CK, thuế, tổng).
3. Sửa một trường → lưu → kiểm tra danh sách cập nhật.
4. Nhân bản; kiểm tra số chứng từ kế tiếp.
5. Các chuyển trạng thái (đã ghi sổ, không tự quay lại) → chỉ sau khi được đồng ý.
6. Xóa bản ghi do mình tạo → xác nhận hộp thoại → kiểm tra biến mất.
7. Xem thông tin in (không gửi) → ghi bố cục.

## Cổng sang bước 5

- Mọi kịch bản đã thử có dòng trong `ghi-so.md`.
- Không còn bản ghi `dự kiến` bị bỏ lửng (hoặc đã xác nhận kết quả thật).
