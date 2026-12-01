# Rule 04 — Đối chiếu với FE và vòng tự rà soát

Đây là phần quyết định chất lượng. Không đánh dấu hoàn thành khi vòng rà soát còn phát hiện lỗi.

## A. Đối chiếu MISA ↔ FE (`khac-biet.md`)

Lập bảng với các cột: `Hạng mục | MISA (số liệu thật) | FE hiện tại (file:dòng) | Kết quả | Việc cần làm`.

`Kết quả`: `khớp` / `thiếu` / `thừa` / `lệch giá trị` / `lệch hành vi` / `lệch định dạng`.

Hạng mục phải đối chiếu đủ:
- Tab (số lượng, tên, thứ tự, tab mặc định).
- Cột lưới (tên, thứ tự, độ rộng gần đúng, định dạng số).
- Field form (nhãn, bắt buộc, kiểu nhập, mặc định, thứ tự).
- Dropdown (mục, cây/phẳng, số cột, chân liên kết).
- Nút và icon (có/không, vị trí, hành vi).
- Validate (thông báo nguyên văn, kiểu hiển thị: hộp thoại/toast/viền đỏ).
- Công thức tính (thành tiền, CK, thuế, tổng) — kiểm bằng cùng dữ liệu đầu vào.
- Luồng (tạo → lưu → xem → sửa → nhân bản → xóa; chuyển trạng thái).
- Hộp xác nhận và thông báo thành công/thất bại (nguyên văn).

## B. Vòng tự rà soát (sau mỗi bước)

```
V1  Đối chiếu lại từng dòng khac-biet.md với nguồn (ảnh + số liệu đã ghi)  → tìm thiếu/sai
V2  Sửa FE; chạy tsc --noEmit; chạy lint của module                        → tìm lỗi kỹ thuật
V3  Chạy test UI/logic liên quan trên mock; đối chiếu số liệu với MISA     → tìm lệch số
V4  Tự hỏi: "còn cái gì chưa thấy?" (cột ẩn, tab ẩn, dropdown chưa mở, trạng thái khác, lỗi mạng)
V5  Nếu V1–V4 không còn phát hiện gì mới → sang bước kế tiếp; ngược lại quay lại V1
```

Mỗi vòng ghi một dòng vào mục "Nhật ký rà soát" của `khac-biet.md`:
`Vòng n | phát hiện | sửa gì | còn lại gì`.

## C. Ca kiểm thử (`ca-kiem-thu.md`)

Mỗi ca: `Mã | Màn | Tiền đề | Thao tác | Dữ liệu (sát thực tế) | Kết quả MISA | Kết quả FE mong đợi | Trạng thái`.
Ca nào FE chưa đạt → ghi rõ, không xóa khỏi danh sách.

## D. Cái không được làm

- Không sửa test cho xanh bằng cách nới điều kiện.
- Không đóng "đã đối chiếu" khi chỉ đối chiếu ảnh mà chưa đối chiếu số liệu.
- Không gộp nhiều màn vào một bảng để bớt công; mỗi màn một bộ file.
- Không tự nhận "không có lỗi" khi chưa chạy đủ V2–V4.

## E. Báo cáo cuối (bước 9)

Ba phần, nói rõ từng mục đã verify bằng gì:
1. **Đã xong và đã verify** (kèm lệnh/test đã chạy, số kết quả).
2. **Chưa làm** (kèm lý do, ví dụ thiếu dữ liệu, thiếu BE, cần quyết định).
3. **Còn lỗi/nghi ngờ** (kèm bằng chứng).
