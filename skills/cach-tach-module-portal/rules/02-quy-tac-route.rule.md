# Rule 02 - Quy tắc route chuẩn cho website độc lập

## Nguyên tắc

URL cuối cùng: `https://<domain>/<x>/<đường-dẫn-nội-bộ>` (vd `https://vtax.id.vn/admin/accounts/customers`). Dev local: `http://localhost:<port>/<đường-dẫn-nội-bộ>`.

| Thành phần | Quy định |
|------------|----------|
| Router | `BrowserRouter` với `basename = import.meta.env.BASE_URL.replace(/\/+$/, '')` (Docker `/admin/` → `/admin`; dev `/` → rỗng) |
| Route nội bộ | **Không** có tiền tố module: `/dashboard`, `/accounts/customers`, `/auth/login`. Tiền tố chỉ tồn tại ở basename |
| Mount portal | `<Route path="/*">` (không phải `/<x>/*`); route con của layout giữ **tương đối** |
| Guard phiên | `App.tsx`: còn phiên (`TokenManager.isAuthenticated() \|\| getRefreshToken()`) → portal; không → `<Navigate to="/auth/login" replace />` |
| Trang mặc định | Layout tự `<Navigate to={`/${defaultRoute}`}>` (không `/<x>/...`) |
| Fallback | Không dùng `*` → `/` vòng lặp; route lạ do layout xử lý |

## Việc phải làm (theo thứ tự)

1. **Bỏ tiền tố trong chuỗi route**: mọi `'/<x>/...'`, `` `/<x>/...` ``, `'/<x>'` trong `navigate()`, `<Link to>`, `<Navigate>`, bảng `pageIdToPath`, hằng `LIST_PATH`/`basePath`, `sessionStorage` return url... → bỏ `/<x>`. Dùng script thay có kiểm soát: chỉ khi **liền sau dấu nháy** (`['"`]/<x>(?=/|['"`?])`) và chỉ trong `features layout contexts routes` + hook điều hướng — KHÔNG đụng URL API (`/api/<x>/...`, `${BASE}/<x>/...`). Xong `grep` lại phần còn sót.
2. **Thay mọi chỗ dùng hash** (script kiểm tra báo `RT-02`):
   - `window.location.hash = '#/...'` → `navigate(path)`; ngoài component → `window.location.assign(buildPortalUrl(path))`.
   - `window.open('/#/<x>/...')` / `href='#/...'` → `buildPortalUrl('...')` hoặc `<Link to>` (link trong app).
   - `window.location.href = '#/auth/login'` và `${origin}${pathname}#/auth/login` (TokenRefreshService, mọi bản copy trong `shared/`, `modules/*/shared/`) → `` `${window.location.origin}${import.meta.env.BASE_URL}auth/login` `` hoặc `buildPortalUrl('auth/login')`.
   - Đọc query từ hash (`hash.split('?')[1]`) → `window.location.search`.
   - Lấy "route hiện tại" (hướng dẫn sử dụng, return url) → `getPortalPathname()`; nếu dữ liệu backend lưu theo route cũ `/<x>/...` thì ghép lại tiền tố khi gọi API để khớp dữ liệu.
3. **Helper chuẩn** (đặt ở `shared/utils/portalUrl.ts`): `getPortalBasePath()` (BASE_URL kết thúc `/`), `buildPortalUrl(path)`, `getPortalPathname()` (pathname bỏ basename, bắt đầu `/`). Mẫu: `admin-portal/shared/utils/portalUrl.ts`.
4. **`normalizeLegacyHashUrl()` trong `main.tsx`**, chạy TRƯỚC khi render: hash `^#\/(?:<x>\/)?(.*)$` → `history.replaceState(null,'',BASE_URL + $1)`. Giữ hàm tên đúng `normalizeLegacyHashUrl` (script kiểm tra miễn trừ thân hàm này). Dòng đọc hash có chủ đích khác → ghi `// route-check:allow` cùng dòng hoặc dòng trên.
5. **Link sang portal gốc** (AppSwitcher, `useSwitchApp` sau login, nút "về trang chủ"): `shared/constants/portal-links.ts` → `getPortalRootUrl()` (window.ENV.PORTAL_ROOT_URL → VITE_PORTAL_ROOT_URL), `getPortalRootRouteUrl('/business/dashboard')` = `${root}/#/business/dashboard` (web gốc là HashRouter). Rỗng → ẩn mục / ở lại `/`. Website độc lập khác (vd JPay) → URL tuyệt đối sạch (`getJpayWebUrl()`), không qua router.
6. **Handoff/SSO**: nếu có luồng nhận `code` qua fragment (`#/auth/handoff?code=`) → đọc cả `location.search` lẫn fragment cũ; xóa mã khỏi URL bằng `replaceState(pathname)`. Link **gửi đi** website gốc giữ dạng hash (vì web gốc vẫn HashRouter).
7. **Nginx/Docker**: fallback `try_files $uri $uri/ ${BASE_PATH}index.html` dưới base path; `config.js` và `index.html` không cache; assets cache dài (mẫu trong `BuildDocker/projects/jpayportal/Dockerfile`).

## Kiểm tra (bắt buộc)

`node .claude/skills/cach-tach-module-portal/scripts/check-skill-cach-tach-module-portal.mjs --dir <x-portal> --prefix <x>` → 0 `ERROR`.

| Mã | Ý nghĩa |
|----|---------|
| RT-01 | Còn `HashRouter` |
| RT-02 | Còn `location.hash` / `'#/..'` / `'/#/..'` |
| RT-03 | Route nội bộ còn tiền tố `/<x>` |
| RT-04 | (WARN) Cắt tiền tố khỏi pathname — rà lại logic startsWith/split |
| IM-01 | Import vượt ra ngoài repo |
| IM-02 | Import/alias không resolve (WARN — thường lỗi có sẵn) |
| IM-03 | Specifier còn version `pkg@x.y.z` |
| FR-01..06 | Thiếu khung website (App/main/vite/index.html/config.js/package) |
| FR-07 | Thiếu `.env.devlocal` / thiếu `VITE_SSO_BASE_URL` (dev local không đăng nhập được) |

## Điểm hay sót (đã gặp ở admin/partner)

- Menu tài khoản gọi `navigate('/sso/profile/info')` — route SSO không tồn tại ở website độc lập → đổi `navigate('/profile')` (ProfilePage đã có trong `routeConfig`).
- Đăng xuất: `location.hash='#/auth/login'; location.reload()` → `window.location.assign(buildPortalUrl('auth/login'))`.
- Template string `${pathname}#/auth/login` (TokenRefreshService ở `shared/`, `modules/SsoApp/shared`, `modules/InvoiceApp/shared`) — script kiểm tra bắt qua mẫu `}#/`.
- `useSwitchApp`: nhánh portal của chính website → `navigate('/')`; mọi portal khác → `goExternal('/<route>')` qua `PORTAL_ROOT_URL`. Copy bản đã chỉnh từ admin-portal và đổi `Portal.Admin` ↔ `Portal.<Của-mình>`.

## Logic cắt tiền tố trên pathname (lỗi menu luôn sáng "Dashboard" ở partner-portal)

Sau khi bỏ tiền tố module, mọi hàm suy ra "mục menu / page đang active" từ `location.pathname` phải được **đọc lại từng dòng**:
- `path.replace(/^\/<x>\/?/, '')` rồi `startsWith('customer')` (không có `/` đầu) từng đúng vì tiền tố nuốt luôn dấu `/`; giờ pathname là `/customer/...` → không khớp → rơi về mặc định (menu luôn là Dashboard, sidebar sai). Sửa: `path.replace(/^\/+/, '')`, hoặc so sánh nhất quán dạng có `/` đầu như `routeConfig.getMainMenuFromPath`.
- Tìm nhanh: `grep -rnE "replace\(/\^\\/<x>|startsWith\('[a-z]" contexts layout routes` — script kiểm tra báo `RT-04` (WARN) cho dòng cắt tiền tố.
- Test bắt buộc: với phiên giả quyền owner (rule 04), vào lần lượt 4–5 route thuộc các nhóm menu khác nhau và đọc mục top menu đang sáng (class `bg-white/20` ở TopMenu) — phải đổi theo route.
