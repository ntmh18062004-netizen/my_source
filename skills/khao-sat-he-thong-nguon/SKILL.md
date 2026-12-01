---
name: khao-sat-he-thong-nguon
description: "Khảo sát toàn bộ hệ thống nguồn cần tham khảo (MISA AMIS, Odoo, phần mềm đối thủ...) bằng Playwright để lập kế hoạch tổng thể: quét hết menu, nhóm theo menu root, đếm số màn hình, xác định URL màn danh sách + cách mở form chi tiết của từng màn. Dùng khi: khảo sát hệ thống nguồn, lên kế hoạch clone tính năng, quét menu hệ thống tham khảo, đếm khối lượng công việc theo màn hình, lập danh sách màn hình cần crawl. Đây là Phase 1 — chỉ lập kế hoạch, KHÔNG crawl chi tiết field (dùng skill crawl-man-hinh-nguon cho Phase 2)."
---

# Khảo sát hệ thống nguồn & lập kế hoạch tổng thể

> Phase 1 của quy trình 2 phase. Kết quả là **1 tài liệu kế hoạch duy nhất** liệt kê mọi màn hình
> cần làm, để Phase 2 ([`crawl-man-hinh-nguon`](../crawl-man-hinh-nguon/SKILL.md)) chia việc cho
> nhiều agent chạy song song, mỗi agent crawl xong tự cập nhật ngược lại tài liệu này.
>
> **Người dùng tự đăng nhập** hệ thống nguồn — agent không bao giờ cần tài khoản/mật khẩu.

---

## 📋 Checklist tiến trình (đánh dấu `[x]` theo thời gian thực)

| # | Bước | Trạng thái |
|---|------|------------|
| 1 | Pre-flight: đủ URL + môi trường Playwright | ⬜ |
| 2 | Bước 1: Lưu phiên đăng nhập (người dùng tự đăng nhập) | ⬜ |
| 3 | Bước 2: Quét menu tự động | ⬜ |
| 4 | Bước 3: **Đối chiếu thủ công** ảnh + HTML để bắt mục bị sót | ⬜ |
| 5 | Bước 4: Xác định cách mở form chi tiết của từng màn | ⬜ |
| 6 | Bước 5: Sinh tài liệu kế hoạch | ⬜ |
| 7 | Bước 6: Báo cáo → 🔴 DỪNG chờ chủ dự án duyệt phạm vi | ⬜ |

> **🚨 KẾT THÚC PHIÊN:** còn ⬜ → phiên CHƯA HOÀN THÀNH. Bước không áp dụng → ghi `[x] N/A` kèm lý do.
> Đầu phiên đồng bộ checklist này vào todo list để không mất khi context bị compact.

---

## Input

Lấy từ `$ARGUMENTS`:
- **URL hệ thống nguồn** (bắt buộc) — vd `https://amisapp.misa.vn/ams`
- **Thư mục lưu kết quả** (tùy chọn) — mặc định `exports/khao-sat-<tên-hệ-thống>/`

Thiếu URL → hỏi lại, không tự suy đoán.

---

## Pre-flight

1. Xác định thư mục có cài Playwright (`node_modules/@playwright/test`). Trong Sasuco thường là
   `Sasuco-web`. **Mọi script phải chạy với cwd là thư mục đó**, hoặc truyền `--playwright-root`.
2. Nếu chưa có Playwright: `npm i -D @playwright/test && npx playwright install chromium`.

---

## Bước 1 — Lưu phiên đăng nhập

Script mở trình duyệt **có giao diện**, người dùng tự đăng nhập, script tự phát hiện và lưu session.

```bash
node <skill>/scripts/luu-phien-dang-nhap.mjs \
  --url "https://he-thong-nguon.vn" \
  --out exports/khao-sat-x/auth.json
```

**Báo người dùng trước khi chạy**: "Tôi sẽ mở trình duyệt, bạn đăng nhập giúp — script tự lưu session,
tôi không cần và không lưu mật khẩu."

| Tham số | Mô tả |
|---|---|
| `--url` | URL trang đăng nhập / trang chủ hệ thống nguồn |
| `--out` | File session (dùng lại cho mọi script sau) |
| `--cho-selector` | CSS xuất hiện khi đăng nhập xong — truyền nếu biết, chắc chắn nhất |
| `--cho-url` | Regex URL sau khi đăng nhập thành công |
| `--timeout` | Mặc định 300000 (5 phút) |

Session hết hạn sau vài giờ/vài ngày tùy hệ thống → chạy lại bước này khi script báo bị đá về trang login.

---

## Bước 2 — Quét menu tự động

```bash
node <skill>/scripts/quet-menu.mjs \
  --url "https://he-thong-nguon.vn/app" \
  --auth exports/khao-sat-x/auth.json \
  --out exports/khao-sat-x/
```

Script click-traverse từng mục menu, dùng DOM-diff để phát hiện menu con, ghi URL sau mỗi lần click.

Output:
- `menu.json` — `{ nhom, ten, url, coMenuCon }`
- `menu-raw.html` — HTML gốc khối menu
- `menu-screenshot.png` — ảnh menu

| Tham số | Mô tả |
|---|---|
| `--menu-selector` | CSS khối menu, truyền khi script tự dò sai (xem `menu-raw.html` để lấy) |
| `--tham-truoc` | URL ghé trước khi quét (cách nhau bằng dấu phẩy) — kích hoạt mục menu chỉ hiện sau khi hệ thống kiểm tra quyền |
| `--cho` | ms chờ SPA render sau mỗi click (mặc định 4000, tăng nếu hệ thống chậm) |
| `--headed` | Hiện trình duyệt để xem script đang làm gì |

Script click theo **tên + vị trí** chứ không chỉ theo tên, vì menu con có thể trùng tên menu gốc
(vd `Kiểm kê` vừa là menu gốc vừa là menu con) — click theo tên sẽ vào nhầm màn và ghi URL sai.

---

## Bước 3 — Đối chiếu thủ công (KHÔNG được bỏ qua)

Script chỉ là công cụ hỗ trợ, **không phải chân lý**. Menu SPA có nhiều kiểu script không bắt được:
menu ẩn sau nút `...`, menu cuộn ngang, menu chỉ hiện với quyền đặc biệt, menu mở bằng hover.

Bắt buộc:
1. **Mở `menu-screenshot.png` và nhìn bằng mắt** — đếm số mục trên ảnh so với `menu.json`.
2. Nếu lệch → đọc `menu-raw.html`, bổ sung thủ công vào danh sách.
3. Kiểm tra trường `canKiemTraTay` trong `menu.json`: script đánh dấu các mục click không đổi URL,
   hoặc URL trùng màn khác (dấu hiệu click chưa kịp điều hướng / click nhầm mục trùng tên).
4. Hỏi người dùng nếu nghi ngờ có phân hệ bị ẩn do phân quyền:
   "Tài khoản đang dùng có thấy hết các phân hệ không, hay còn menu nào chỉ admin mới thấy?"

### ⚠️ Có màn hình KHÔNG nằm trong menu

Kinh nghiệm thật, kiểm chứng lại bằng chính script này: một màn hình (`Kiểm kê linh kiện`) **không
hề xuất hiện trong HTML sidebar** dù tồn tại và có route riêng — nó chỉ vào được từ bên trong màn
hình khác. Vì vậy nó vắng mặt khỏi tài liệu tham chiếu suốt nhiều tuần.

Hệ quả cho quy trình:
- Danh sách menu **không bao giờ là danh sách đầy đủ** màn hình. Ghi nhận điều này ngay trong tài liệu kế hoạch.
- Thử `--tham-truoc "<url màn liên quan>"` để kích hoạt menu chỉ hiện sau khi hệ thống kiểm tra quyền.
- Quan trọng hơn: Phase 2 khi crawl mỗi màn sẽ liệt kê **nút chức năng**. Nút nào dẫn sang màn chưa có
  trong kế hoạch → **thêm dòng mới vào bảng kế hoạch**. Kế hoạch là tài liệu sống, không phải chốt một lần.

---

## Bước 4 — Xác định cách mở form chi tiết

Với **mỗi** màn hình trong danh sách, cần biết form thêm/sửa mở kiểu gì — Phase 2 cần thông tin này
để truyền đúng tham số. Có 3 kiểu thường gặp:

| Kiểu | Dấu hiệu | Ghi vào cột "Cách mở form" |
|---|---|---|
| Modal/popup | Click nút → hộp thoại nổi lên, URL không đổi | `nút: "<text nút>"` |
| Trang riêng | Click nút → URL đổi sang route khác | `url: <route>` |
| Tab/panel | Click dòng → panel trượt ra bên phải | `nút: "<text>"` + ghi chú tab |

Cách làm nhanh: mở vài màn đại diện của mỗi nhóm, quan sát nút "Thêm..." (text thường khác nhau
theo nghiệp vụ: "Thêm vật tư", "Thêm linh kiện", "Thêm mới"...). Ghi nhận text chính xác — Phase 2
truyền vào `--nut-them`.

Màn hình **không có nút thêm** (báo cáo, dashboard, danh sách chỉ đọc) → ghi `không có form` và
đánh dấu độ ưu tiên thấp.

---

## Bước 5 — Sinh tài liệu kế hoạch

Tạo **1 file duy nhất** tại nơi người dùng chỉ định (mặc định: thư mục tài liệu của project đích),
theo đúng cấu trúc sau. Đây là file mà Phase 2 sẽ cập nhật ngược lại sau mỗi màn hình.

```markdown
# Kế hoạch khảo sát theo hệ thống nguồn: <tên hệ thống>

**Hệ thống nguồn:** <url>
**Ngày quét:** <dd/mm/yyyy>
**Tổng số màn hình:** <N> — chia <M> nhóm
**Phiên đăng nhập:** `<đường dẫn auth.json>` (hết hạn thì chạy lại `luu-phien-dang-nhap.mjs`)

## 0. Tổng quan khối lượng

| Nhóm (menu root) | Số màn | Đã crawl | Đã có tài liệu thiết kế |
|---|---|---|---|
| ... | | 0 | 0 |
| **Tổng** | **N** | **0** | **0** |

## 1. Danh sách màn hình

| # | Nhóm | Màn hình | URL danh sách | Cách mở form | Trạng thái | Tài liệu | Ghi chú |
|---|---|---|---|---|---|---|---|
| 1 | ... | ... | `/route` | `nút: "Thêm X"` | ❌ Chưa crawl | — | |

**Quy ước trạng thái:** `❌ Chưa crawl` → `🟡 Đang crawl` → `✅ Đã crawl đủ 3 lớp` → `✅✅ Đã sinh tài liệu thiết kế`

## 2. Ghi chú khảo sát
- Mục bổ sung thủ công (script quét sót): ...
- Màn hình nghi ngờ bị ẩn do phân quyền: ...

## 3. Điểm cần chủ dự án quyết định
- [ ] Phạm vi: làm hết N màn hay chỉ nhóm nào?
- [ ] Thứ tự ưu tiên?
```

**Quy tắc điền:**
- Cột "Màn hình", "Nhóm" giữ **nguyên văn tiếng Việt như hệ thống nguồn hiển thị** — không tự dịch,
  không tự gộp nhóm. Gộp nhóm sớm là nguyên nhân từng làm cả nhóm màn hình bị coi là "đã xong"
  trong khi mới kiểm tra 2/9 màn.
- Mỗi màn 1 dòng, kể cả màn nghi là trùng lặp — để chủ dự án quyết định loại bỏ, không tự loại.

---

## Bước 6 — Báo cáo & dừng

Báo cáo ngắn gọn cho chủ dự án:
1. Tổng số màn hình + phân bố theo nhóm
2. Số màn phải bổ sung thủ công do script quét sót (nếu có)
3. Ước lượng khối lượng Phase 2
4. **Các câu hỏi phạm vi cần quyết định**

🔴 **DỪNG** — không tự chuyển sang Phase 2 khi chưa được duyệt phạm vi. Phase 2 tốn nhiều thời gian
và có thể chạy nhiều agent song song, duyệt nhầm phạm vi là lãng phí lớn.

---

## Phụ lục theo hệ thống cụ thể

- MISA AMIS AMS (Tài sản): [`references/misa-ams.md`](./references/misa-ams.md) — route, cấu trúc menu,
  danh sách 42 màn đã quét sẵn. Đọc file này TRƯỚC khi quét lại nếu hệ thống nguồn là MISA AMS.

Hệ thống nguồn mới → tạo thêm `references/<tên>.md` ghi lại đặc thù đã học được, để lần sau không mò lại.
