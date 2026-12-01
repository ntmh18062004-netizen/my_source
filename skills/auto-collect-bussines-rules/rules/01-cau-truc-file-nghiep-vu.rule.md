# Rule 01 - Cấu trúc chuẩn file `<ten-luong-nghiep-vu>.new.md` / `.modified.md`

Đúng 5 mục theo thứ tự sau — script `check-skill-auto-collect-bussines-rules.mjs` kiểm tra sự tồn tại của từng mục (mã `BR-01`…`BR-05`) bằng cách dò heading, không kiểm tra nội dung chất lượng bên trong.

````markdown
# <Tên luồng nghiệp vụ> (Mới|Thay đổi)

## Phạm vi
{Luồng này ảnh hưởng module/service nào, tình huống nào được/không được tính vào luồng này.}

## Mô tả tóm tắt nghiệp vụ
{2-5 câu: mục đích nghiệp vụ, ai/hệ thống nào khởi tạo, kết quả cuối cùng là gì.}

## Sơ đồ sequence
```mermaid
sequenceDiagram
    actor U as ...
    participant A as ...
    U->>A: ...
    A-->>U: ...
```

## Mô tả từng bước
- Bước 1: {Ai/thành phần nào làm gì, dùng class/method nào (chỉ nêu tên, KHÔNG dán code), tác động bảng/collection nào, field nào được đọc/ghi với giá trị/điều kiện gì.}
- Bước 2: {...}
- Bước N: {...}

## Luồng nghiệp vụ liên quan
- {Tên luồng liên quan 1} — {quan hệ: gọi tới / bị gọi bởi / dùng chung dữ liệu...}
- (Nếu không có luồng nào liên quan, ghi rõ "Không có" — không bỏ trống mục này.)
````

## Nguyên tắc viết mục "Mô tả từng bước"

- **Chỉ diễn tả bằng ngôn ngữ tự nhiên** — tuyệt đối không dán code mẫu (C#, TS, JSON...). Script báo `WARN BR-06` nếu phát hiện code block không phải `mermaid`.
- Được phép nêu **tên riêng** cụ thể để tránh mơ hồ cho agent đọc sau này: tên class/method/service, tên collection/bảng, tên field, giá trị enum/hằng số, điều kiện rẽ nhánh — miễn là viết dưới dạng câu văn, không phải cú pháp code.
  - Đúng: "Bước 2: `PaymentOrderService.CreateAsync` ghi bản ghi mới vào collection `PaymentOrder` với `Status = Pending` và `DomainId` lấy từ token JWT."
  - Sai: dán nguyên khối code `await _repo.InsertAsync(...)`.
- Số bước trong mục này phải khớp đúng số lượng mũi tên/thông điệp chính trong sơ đồ sequence phía trên — tránh lệch giữa 2 mục.

## Sơ đồ sequence

- Dùng cú pháp `mermaid` `sequenceDiagram` (nhất quán với các file `.rule.md` đã có trong `business-rules/`, xem ví dụ `tao-don-qr-mb/tao-don-qr-mb.rule.md`).
- Đủ các actor/participant chính tham gia luồng (người dùng/đối tác, service BE, collection/bảng dữ liệu, hệ thống ngoài nếu có).

## Đặt tên file & vị trí

- Nghiệp vụ **mới** (chưa từng có tài liệu) → `<business-rules-dir>/.NeedApproval/<ten-luong-nghiep-vu>.new.md`.
- Nghiệp vụ **thay đổi** (đã có `<ten-luong-nghiep-vu>.rule.md` hoặc tương đương, nay khác) → `<business-rules-dir>/.NeedApproval/<ten-luong-nghiep-vu>.modified.md` — nêu rõ trong mục "Phạm vi" phần nào khác so với tài liệu cũ.
