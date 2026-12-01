# Rule 00 - Nguyên tắc bắt buộc

## Kết quả đích

```
sasuco-<x>/
├── <x>-backend/        # repo backend (nếu có) — .git nằm trong đây
├── <x>-portal/         # repo website độc lập (git riêng, remote riêng)
│   ├── App.tsx main.tsx index.html index.css vite.config.ts tsconfig.json package.json(+lock)
│   ├── .env.development .env.production .env.devlocal.example  .gitignore .dockerignore
│   ├── public/ (config.js, img/, logo)   styles/
│   ├── layout/ routes/ contexts/ features/   # mã module (đặt thẳng ở gốc, KHÔNG có src/)
│   ├── shared/                               # trích từ src/shared của portal gốc, chỉ phần cần
│   └── modules/<Khác>App/                    # tối thiểu các file module khác còn phụ thuộc (SsoApp login...)
└── .codebase-<x>, .jdx-skills  # nằm ngoài các repo con (theo yêu cầu user)
```

- Alias `@` = **thư mục gốc repo** (`path.resolve(__dirname, '.')`), tsconfig `paths: {"@/*": ["./*"]}`.
- Website độc lập: **không import vượt ra ngoài repo**, **không phụ thuộc workspace portal gốc** lúc build.

## Quyết định bắt buộc (hỏi user nếu chưa rõ — không tự đoán)

| Quyết định | Mặc định theo mẫu |
|------------|-------------------|
| Tiền tố URL cũ của module (`/admin`, `/jpay`) | Trở thành **basename** (= Vite `BASE_URL`, Docker `VITE_BASE_PATH=/<x>/`); route nội bộ BỎ tiền tố |
| Router | `BrowserRouter` (URL sạch). KHÔNG giữ HashRouter |
| Đăng nhập | Dùng lại trang SSO (`SsoApp/trang-public`) hoặc LoginPage riêng như jpay-portal; guard phiên ở `App.tsx` |
| Link sang portal gốc (Business, Kế toán...) | URL tuyệt đối qua `PORTAL_ROOT_URL` (web gốc vẫn HashRouter: `${root}/#/business/...`); rỗng → ẩn/bỏ qua |
| Port dev | jpay 3010, admin 3020, kế tiếp +10 |

## Bẫy đã gặp (đọc trước khi làm)

1. **Repo module có bản `shared/` cũ** (snapshot) — KHÔNG tin; bản đúng là `src/shared` của portal gốc. Nhưng một số file (vd `ApiConfig.ts`) bản trong repo module có thể **mới hơn** (có hàm do module tự thêm) → so sánh theo `git log` từng file, giữ bản mới, vá tay phần còn thiếu. Dùng `--ignore-top shared` khi gom.
2. **Barrel `index.ts` kéo cả module khác** (vd `@/modules/KetoanApp/components` kéo 3000 file) → dùng `--skip "file|spec"` rồi vá tay (khai báo type tại chỗ).
3. **Specifier có version** (`lucide-react@0.487.0`) — chỉ chạy được nhờ alias của vite portal gốc; tsc không resolve. Script gom tự bỏ `@x.y.z`.
4. **Regex trong file sửa bằng script** dễ mất `\` (`\s`, `\b`, `\/`) khi truyền qua heredoc/template string → sửa bằng công cụ Edit/Write, rồi chạy `tsc`/script kiểm tra để phát hiện.
5. **Import tự chèn vào giữa khối `import {` nhiều dòng** khi thêm bằng regex "sau import đầu tiên" → chèn **trước** dòng import đầu tiên.
6. File CRLF: pattern nhiều dòng phải chấp nhận `\r?\n`.
7. `tsc --noEmit` của mã module gốc có thể đã có sẵn hàng trăm lỗi (build dùng `vite build`, không type-check) → ghi nhận con số trước/sau, không coi là lỗi do tách.
8. Không tự xóa/ghi đè bản gốc ở portal gốc; backup bundle git trước khi di chuyển thư mục có `.git`.
