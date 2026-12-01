// FR-01..FR-07: kiểm tra khung website độc lập ở cấp repo (chạy 1 lần cho cả --dir, không theo từng file).
// Lib không console.log, không exit(); nhận file tồn tại/đọc qua ctx.read(rel).
export function checkRepo(ctx) {
  const issues = [];
  const add = (rule, message, level = 'ERROR') => issues.push({ level, rule, message, line: 0 });
  const app = ctx.read('App.tsx');
  const main = ctx.read('main.tsx');
  const vite = ctx.read('vite.config.ts');
  const html = ctx.read('index.html');
  const pkg = ctx.read('package.json');

  if (app === null) add('FR-01', 'Thiếu App.tsx ở gốc repo');
  else {
    if (!/BrowserRouter/.test(app)) add('FR-01', 'App.tsx chưa dùng BrowserRouter');
    else if (!/basename\s*=\s*\{?\s*ROUTER_BASENAME|basename\s*=\s*\{[^}]*BASE_URL/.test(app) && !/BASE_URL/.test(app)) add('FR-01', 'BrowserRouter thiếu basename = import.meta.env.BASE_URL (bỏ "/" cuối)');
    if (!/path=['"]\/auth|authRoutes|\/auth\/login/.test(app)) add('FR-01', 'App.tsx chưa có route đăng nhập /auth/login', 'WARN');
  }
  if (main === null) add('FR-02', 'Thiếu main.tsx');
  else if (!/normalizeLegacyHashUrl/.test(main)) add('FR-02', 'main.tsx thiếu normalizeLegacyHashUrl() — link cũ #/... không được đổi về URL sạch');
  if (vite === null) add('FR-03', 'Thiếu vite.config.ts');
  else {
    if (!/VITE_BASE_PATH/.test(vite)) add('FR-03', 'vite.config.ts thiếu base: env.VITE_BASE_PATH || "/" (chạy sau reverse proxy)');
    if (!/'@'\s*:\s*path\.resolve\(__dirname,\s*'\.'\)/.test(vite)) add('FR-03', "vite.config.ts alias '@' phải trỏ thư mục gốc repo (path.resolve(__dirname, '.'))");
  }
  if (html === null) add('FR-04', 'Thiếu index.html');
  else {
    if (!/%BASE_URL%config\.js/.test(html)) add('FR-04', 'index.html phải nạp %BASE_URL%config.js (runtime config) trước bundle');
    if (!/src="\/main\.tsx"/.test(html)) add('FR-04', 'index.html phải trỏ /main.tsx (không còn src/)');
  }
  if (ctx.read('public/config.js') === null) add('FR-05', 'Thiếu public/config.js (template runtime config cho Docker entrypoint)');
  if (pkg === null) add('FR-06', 'Thiếu package.json');
  else if (ctx.read('package-lock.json') === null) add('FR-06', 'Thiếu package-lock.json (Dockerfile dùng npm ci)');
  // FR-07: .env.devlocal bị .gitignore nên KHÔNG đi theo git/clone — thiếu thì `npm run dev` (mode devlocal) mất VITE_SSO_BASE_URL → không đăng nhập được.
  const devlocal = ctx.read('.env.devlocal');
  if (devlocal === null) add('FR-07', 'Thiếu .env.devlocal (cp .env.devlocal.example .env.devlocal) — dev local không có VITE_SSO_BASE_URL nên không đăng nhập được', 'WARN');
  else if (!/^VITE_SSO_BASE_URL=\S+/m.test(devlocal)) add('FR-07', '.env.devlocal thiếu VITE_SSO_BASE_URL (đăng nhập SSO sẽ lỗi)');
  if (ctx.read('.env.devlocal.example') === null) add('FR-07', 'Thiếu .env.devlocal.example (mẫu cho .env.devlocal)', 'WARN');
  if (ctx.read('.gitignore') === null) add('FR-06', 'Thiếu .gitignore', 'WARN');
  return issues;
}
