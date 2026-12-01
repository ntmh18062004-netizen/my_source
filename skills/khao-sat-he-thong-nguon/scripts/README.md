# Script khảo sát hệ thống nguồn

## Yêu cầu

Playwright **không** được cài cạnh skill. Script tự tìm `@playwright/test` theo thứ tự:
`--playwright-root` → cwd → cây thư mục cha của cwd.

→ **Chạy script với cwd là project đã cài Playwright.** Trong Sasuco: `Sasuco-web`.

---

## `luu-phien-dang-nhap.mjs`

Mở trình duyệt **có giao diện** để người dùng tự đăng nhập, rồi lưu session ra file.
Agent không cần và không lưu mật khẩu.

```bash
cd Sasuco-web
node ../Sasuco/.claude/skills/khao-sat-he-thong-nguon/scripts/luu-phien-dang-nhap.mjs \
  --url "https://amisapp.misa.vn/ams" \
  --out exports/khao-sat/auth.json
```

| Tham số | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `--url` | ✓ | | Trang đăng nhập / trang chủ |
| `--out` | | `auth.json` | File session |
| `--cho-selector` | | | CSS xuất hiện khi đăng nhập xong — chắc chắn nhất, nên truyền nếu biết |
| `--cho-url` | | | Regex URL sau khi đăng nhập |
| `--timeout` | | `300000` | Thời gian chờ người dùng đăng nhập (ms) |

Cách phát hiện đăng nhập xong (theo thứ tự ưu tiên): `--cho-selector` → `--cho-url` → URL không còn
chứa `login/signin/dang-nhap` và đứng yên 5 giây.

> **Báo người dùng trước khi chạy** — script cần họ thao tác trên cửa sổ trình duyệt.

---

## `quet-menu.mjs`

Quét toàn bộ menu SPA bằng click-traverse + DOM-diff (menu SPA thường không có thẻ `<a href>`).

```bash
cd Sasuco-web
node ../Sasuco/.claude/skills/khao-sat-he-thong-nguon/scripts/quet-menu.mjs \
  --url "https://amisapp.misa.vn/ams" \
  --auth exports/khao-sat/auth.json \
  --out exports/khao-sat/
```

| Tham số | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `--url` | ✓ | | URL sau khi đăng nhập |
| `--auth` | ✓ | | File session |
| `--out` | | `ket-qua-quet-menu` | Thư mục kết quả |
| `--menu-selector` | | tự dò | CSS khối menu — truyền khi tự dò sai |
| `--cho` | | `4000` | ms chờ SPA render sau mỗi click |
| `--headed` | | | Hiện trình duyệt |

### Output

| File | Nội dung |
|---|---|
| `menu.json` | `{ nhom, ten, url, coMenuCon }` cho từng màn hình |
| `menu-raw.html` | HTML gốc khối menu — dùng khi cần bổ sung thủ công |
| `menu-screenshot.png` | Ảnh menu — **bắt buộc mở đối chiếu bằng mắt** |

### Mã thoát

| Mã | Nghĩa |
|---|---|
| 0 | Xong |
| 1 | Thiếu `--url` hoặc `--auth` |
| 2 | Không tự dò được khối menu → xem `menu-raw.html`, chạy lại với `--menu-selector` |
| 3 | Không tìm thấy `@playwright/test` |

> Script là công cụ hỗ trợ, **không phải chân lý**. Menu ẩn sau nút `...`, menu cuộn ngang, menu
> mở bằng hover, menu chỉ hiện với quyền đặc biệt — đều có thể bị sót. Luôn đối chiếu ảnh.
