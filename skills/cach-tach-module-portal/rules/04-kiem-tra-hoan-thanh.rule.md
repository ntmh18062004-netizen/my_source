# Rule 04 - Kiểm tra & hoàn thành

## Checklist (tất cả phải xanh hoặc ghi rõ lý do)

- [ ] `.env.devlocal` đã tồn tại (copy từ `.env.devlocal.example`) và có `VITE_SSO_BASE_URL` — thiếu thì dev local không đăng nhập được; script báo `FR-07`.
- [ ] `npm install` + `npx vite build` thành công (cả `--mode production` nếu có `.env.production`).
- [ ] `npx tsc --noEmit`: ghi con số lỗi; so với trước khi sửa route — **không tăng**. Lỗi `TS2307` mới = thiếu file/đổi import sai.
- [ ] `check-skill-cach-tach-module-portal.mjs --dir <x-portal> --prefix <x>`: 0 `ERROR`.
- [ ] `grep` thủ công: không còn `'/<x>/` trong `navigate/Link/Navigate`; không còn `#/` ngoài `portal-links`/`normalizeLegacyHashUrl`/link gửi sang web gốc.
- [ ] Test trình duyệt thật (Edge headless qua playwright-core của portal gốc, `channel: 'msedge'`) — xem mẫu dưới.
- [ ] Dev server dừng hẳn sau khi test (không để process node chạy nền; chỉ kill process của đúng portal).
- [ ] `git status` repo portal: file đổi đúng phạm vi; `.env.devlocal`, `node_modules`, `build/` bị ignore.
- [ ] README portal cập nhật; (nếu có) BuildDocker kiểm tra theo rule 03.

## Test trình duyệt tối thiểu (3 ca × 2 base path)

Chạy dev server base `/` rồi base `/<x>/` (`VITE_BASE_PATH=/<x>/` đặt TRƯỚC `npx vite`, đặt lại biến sau khi khởi chạy):

| Ca | Kỳ vọng |
|----|---------|
| Chưa đăng nhập, mở `/<base>dashboard` | về `/<base>auth/login` |
| Mở link cũ `/<base>#/<x>/<route>` hoặc `#/auth/login` | URL đổi thành sạch (không còn `#`), chưa login → `/<base>auth/login` |
| Có phiên giả (set token + quyền owner trong localStorage) mở `/<base>` | không lỗi trang (`pageerror` rỗng); URL không có `#` và không có tiền tố trùng (`/<x>/<x>/`) |

Phiên giả không gọi được API thật nên layout có thể tự chuyển về trang mặc định (vd `/profile`) do quyền — đó **không** phải lỗi route; chỉ kiểm tra URL sạch.

```js
const { chromium } = require('<portal-goc>/node_modules/playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage();
await p.goto(base + '/dashboard', { waitUntil: 'networkidle' }); console.log(p.url());
```

## Báo cáo & commit

- Báo user: số file thêm/đổi, kết quả build/tsc/script (nêu số lỗi `tsc` có sẵn), phần chưa kiểm chứng (Docker build, đăng nhập thật), việc user cần làm (stack Portainer, push).
- Commit theo skill `commit-local-push-server`: 1 commit cho repo portal (`refactor(<x>-portal): ...`); BuildDocker/skill là repo khác → commit riêng. **Không push** khi chưa được yêu cầu. Nếu thay đổi >500 file do đổi import, nói rõ nguyên nhân trong thông điệp commit.
