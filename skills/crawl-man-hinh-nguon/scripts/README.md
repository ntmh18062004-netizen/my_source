# Script crawl màn hình hệ thống nguồn

## Yêu cầu

Playwright **không** được cài cạnh skill. Script tự tìm `@playwright/test` theo thứ tự:
1. `--playwright-root <đường-dẫn>`
2. Thư mục đang chạy (cwd)
3. Cây thư mục cha của cwd (tối đa 6 cấp)

→ **Chạy script với cwd là project đã cài Playwright.** Trong Sasuco: `Sasuco-web`.

Chưa có: `npm i -D @playwright/test && npx playwright install chromium`

---

## `crawl-man-hinh.mjs`

Crawl đủ 3 lớp 1 màn hình + bắt network API.

```bash
cd Sasuco-web
node ../Sasuco/.claude/skills/crawl-man-hinh-nguon/scripts/crawl-man-hinh.mjs \
  --url "https://amisapp.misa.vn/ams/material-asset" \
  --auth exports/clone-results/ams-asset/auth.json \
  --out exports/crawl/danh-sach-vat-tu \
  --nut-them "Thêm vật tư" \
  --nut-them-dong "Thêm dòng"
```

### Tham số

| Tham số | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `--url` | ✓ | | URL màn danh sách |
| `--auth` | ✓ | | File session (tạo bởi `luu-phien-dang-nhap.mjs` của skill khảo sát) |
| `--out` | ✓ | | Thư mục kết quả |
| `--nut-them` | | tự dò | Text nút mở form thêm mới |
| `--url-form` | | | URL form nếu là trang riêng (thay cho `--nut-them`) |
| `--nut-them-dong` | | `Thêm dòng,Thêm mới dòng,Thêm nội dung,Add row` | Nút thêm dòng trong bảng con |
| `--tabs` | | | Tab trên màn danh sách, cách nhau bằng dấu phẩy |
| `--nut-cot-an` | | `Thiết lập` | Nút hiện cột ẩn |
| `--loc-api` | | mọi JSON cùng origin | Regex lọc URL API ghi log |
| `--cho` | | `6000` | ms chờ SPA render |
| `--headed` | | | Hiện trình duyệt để debug |
| `--playwright-root` | | | Project chứa `node_modules/@playwright/test` |

### Output

| File | Nội dung |
|---|---|
| `doi-chieu.md` | **Đọc trước.** Báo cáo đối chiếu 3 chiều: lưới ↔ form ↔ API, kèm checklist việc phải làm |
| `ket-qua.json` | Toàn bộ dữ liệu thu được, có cấu trúc |
| `network.json` | Mọi response JSON bắt được — nguồn tra field-key và danh sách option enum |
| `anh/*.png` | Ảnh từng bước. **Bắt buộc mở xem**, DOM heuristic luôn sót bố cục |

### Mã thoát

| Mã | Nghĩa |
|---|---|
| 0 | Xong (kể cả khi không mở được form — xem `doi-chieu.md` để biết thiếu gì) |
| 1 | Thiếu `--url` hoặc `--auth` |
| 3 | Không tìm thấy `@playwright/test` |

### Khi script không mở được form

1. Chạy lại với `--headed` để nhìn trực tiếp.
2. Thường do: text nút khác dự đoán · nút nằm trong dropdown · phải chọn 1 dòng trước · form là
   trang riêng (dùng `--url-form`).
3. Session hết hạn → bị đá về trang login, chạy lại `luu-phien-dang-nhap.mjs`.

**Đừng bỏ qua lớp 2 (form).** Đó là nơi chứa nhóm field hay bị sót nhất.
