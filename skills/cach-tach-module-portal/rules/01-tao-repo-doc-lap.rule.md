# Rule 01 - Dựng repo website độc lập

## Bước 1 — Di chuyển / clone

- Backend cùng thư mục (nếu có): tạo `<x>-backend`, di chuyển **toàn bộ** (kể cả `.git`) vào đó; chỉ để ngoài các thư mục user nêu (`.codebase-<x>`, `.jdx-skills`). Trước đó: `git bundle create` vào `_backup-<x>-backend-move/`. Kiểm tra csproj/`nuget.config` có đường dẫn `..` ra ngoài repo không (thường không cần sửa vì cùng di chuyển).
- Portal: copy `src/modules/<X>App` (kèm `.git`, bỏ `node_modules`) sang `<x>-portal`. Repo module có git riêng → giữ nguyên remote/branch.

## Bước 2 — Gom phụ thuộc ngoài module

1. Viết `App.tsx` trước (bước 3) nếu cần kéo thêm `authRoutes`... rồi chạy **dry-run**:
   `node .claude/skills/cach-tach-module-portal/scripts/gom-phu-thuoc.mjs --src-root <portal>/src --module <XApp> --dest <x-portal> --ignore-top shared [--skip "file|spec"]`
2. Đọc tóm tắt: số file thêm theo thư mục. Bất thường (hàng nghìn file từ 1 module khác) → tìm barrel gây ra, thêm `--skip`, vá tay.
3. `--apply` **đúng 1 lần** (git sạch để diff). Với file mới viết thêm ở đích (App.tsx...) chạy lần 2 với `--entry App.tsx` để kéo tiếp phần còn thiếu (script không ghi đè file đã có).
4. Ghi nhận danh sách `Packages cần khai báo` và `Import không resolve được` (lỗi có sẵn).
5. Nếu bản `shared/` cũ của repo module bị thay: so sánh file có nội dung khác (bỏ qua dòng import) — giữ bản của repo module cho file nó tự phát triển thêm (xem bẫy 1 ở rule 00).

## Bước 3 — Khung website (mẫu: `jpay-portal`, `admin-portal`)

| File | Nội dung chính |
|------|----------------|
| `index.html` | `%BASE_URL%img/...`, FOUC theme script, `<script src="%BASE_URL%config.js">`, `<script type="module" src="/main.tsx">` |
| `main.tsx` | `normalizeLegacyHashUrl()` (rule 02) + `createRoot(<App/>)` |
| `App.tsx` | `ThemeProvider` + `BrowserRouter basename` + `Routes` (auth + `/*` → portal có guard phiên) + `Toaster` + `TokenRefreshService.start()` khi đã đăng nhập |
| `vite.config.ts` | `base: env.VITE_BASE_PATH \|\| '/'`, alias `@` → `.`, `outDir: 'build'`, `define process.env.DRAGGABLE_DEBUG` nếu dùng react-grid-layout, proxy `/api` → SSO |
| `tsconfig.json` | strict, `paths @/* → ./*`, `include **/*.ts(x)`, exclude `node_modules build docs .docs scripts` |
| `index.css` + `styles/` | copy từ portal gốc; `@source "./**/*.{ts,tsx,js,jsx}"` + `@source not` cho docs; `@plugin tailwindcss-animate / typography` |
| `public/` | `config.js` (template rỗng `window.ENV`), `img/`, logo — copy từ portal gốc |
| `.env.development/.production/.devlocal.example` | URL backend cần dùng + `VITE_PORTAL_ROOT_URL` + `VITE_DEV_SERVER_PORT`; `.env.devlocal` bị ignore |
| `vite-env.d.ts` | khai báo các `VITE_*` đã dùng |
| `.gitignore`, `.dockerignore` | chuẩn React/Vite (loại `node_modules build .env.devlocal *.log`); dockerignore giữ `.env.development/.production` |
| `package.json` + lock | dependencies = packages thực sự import (version lấy từ `package.json`/`node_modules` portal gốc); devDeps: vite 6.3.5, @vitejs/plugin-react, tailwindcss 4 + @tailwindcss/vite, tailwindcss-animate, @tailwindcss/typography, typescript, `@types/*` (khớp portal gốc); scripts `dev` (`vite --mode devlocal`) / `build` / `build:development` / `build:production` / `type-check` |
| `README.md` | cách chạy, cấu trúc, cấu hình runtime |

Runtime config: thứ tự `window.ENV` (config.js, Docker ghi đè) → `import.meta.env.VITE_*` → fallback (đã nằm trong `shared/services/api/ApiConfig.ts`). Mọi biến mới phải thêm đủ 4 nơi: `.env.*`, `public/config.js`, `vite-env.d.ts`, entrypoint Dockerfile.

## Bước 3b — Tạo `.env.devlocal` (BẮT BUỘC, dễ quên)

`.env.devlocal` bị `.gitignore` nên **không có trong git/clone** — máy nào chạy `npm run dev` (mode `devlocal`) cũng phải tự tạo, nếu không `VITE_SSO_BASE_URL` rỗng → **không đăng nhập được**.
- Sau khi dựng khung: `cp .env.devlocal.example .env.devlocal` (ngay trong phiên, trên máy đang làm) và báo user.
- `.env.devlocal.example` phải có đủ `VITE_SSO_BASE_URL`, `VITE_API_BASE_URL`, `VITE_PORTAL_ROOT_URL`, `VITE_DEV_SERVER_PORT`.
- README portal phải ghi bước `cp .env.devlocal.example .env.devlocal` (đã có trong mẫu).
- Script kiểm tra báo `FR-07` nếu thiếu.

## Bước 4 — Cài và build thử

`npm install` → `npx vite build`. Lỗi "Could not resolve" = thiếu file/package → bổ sung rồi lặp. Chưa đụng route ở bước này nếu build chưa xanh.

## Bổ sung từ lần áp dụng thứ 3 (partner-portal)

- Pass bổ sung sau `--apply`: chạy lại với `--entry App.tsx --entry main.tsx --only-entry --apply` — chỉ duyệt file mới viết, tìm `./shared/...` ở `--src-root` rồi kéo vào; KHÔNG chạy lại không có `--only-entry` (ra hàng trăm "không resolve" nhiễu vì import đã đổi sang `@/`).
- Thư mục quản trị tài liệu của repo backend (`.codebase-<x>`, `.jdx-skills`, **`.github` chỉ chứa ADR/business-rules/system-rules**) ở NGOÀI repo con như admin; riêng `.github` có workflow Actions thì phải ở lại trong repo (gốc `.git`). Kiểm tra nội dung trước khi chuyển: các file hướng dẫn workspace (`.github/instructions/*.md`) tham chiếu đường dẫn `sasuco-<x>/.github/...`.
- `ApiConfig.ts`: bản đã chỉnh của admin-portal (có `buildJpay*`, `buildHrm*`, `buildKho*`) là superset → có thể copy thẳng cho portal mới thay vì so sánh lại; `TokenManager/TokenRefreshService/ApiClient` luôn lấy bản của `src/shared` (bản trong repo module là fork cũ, API khác).
- Sau gom: `package.json` dependencies chỉ lấy package thực import; **bỏ** `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite` khỏi `dependencies` (thuộc `devDependencies`); `@types/react` khớp portal gốc (`^19`).
- Portal gốc **không còn** `src/modules/<X>App` (đã xóa sau khi tách) hoặc `SsoApp` ở đó cũ hơn: `gom-phu-thuoc.mjs` báo "Không thấy module nguồn". Dựng src-root tạm ở scratchpad: `shared` + `SsoApp` mới nhất (lấy từ portal độc lập gần nhất, vd `kiemthu-portal/modules/SsoApp`, có `portalAccess.ts` — đổi `PORTAL_APP_TYPE`) + `modules/<X>App` copy từ repo module; trỏ `--src-root` vào đó. Không sửa portal gốc.
- `TokenManager.ts` bản chuẩn của portal độc lập kéo theo ~26 file `InvoiceApp` (xóa cache hóa đơn). Nếu module không cần: giữ bản fork của repo module, chỉ sửa dòng redirect `#/auth/login` ở `TokenRefreshService` → `${origin}${BASE_URL}auth/login`.
- Chạy dev bằng Git Bash: đặt `MSYS_NO_PATHCONV=1` trước `VITE_BASE_PATH=/x/`, nếu không `/x/` bị đổi thành `C:/Program Files/Git/x/`.
