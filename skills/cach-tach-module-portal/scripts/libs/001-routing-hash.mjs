// RT-01..RT-03: website độc lập phải dùng BrowserRouter + URL sạch — không còn HashRouter / location.hash / '#/...' / tiền tố module.
// Lib không đọc file, không console.log, không exit().
const COMMENT = /^\s*(\/\/|\*|\/\*)/;
// Dòng cho phép nhắc '#/': liên kết sang web gốc (HashRouter) qua PORTAL_ROOT_URL, và comment tài liệu
const ALLOW_HASH = /PORTAL_ROOT|getPortalRootRouteUrl|normalizeLegacyHashUrl|legacy|cũ/i;
const LEGACY_FN = /function\s+normalizeLegacyHashUrl\b/;

export function check(filePath, code, ctx) {
  const issues = [];
  if (!/\.(tsx?|jsx?)$/.test(filePath)) return issues;
  const lines = code.split(/\r?\n/);
  const prefix = ctx.prefix; // vd 'admin' → cấm '/admin/...' trong route nội bộ
  const prefixRe = prefix ? new RegExp("['\"`]/" + prefix + "(?=[/'\"`?])", 'g') : null;
  let inLegacyFn = false; // thân hàm normalizeLegacyHashUrl() (main.tsx) cần đọc hash cũ → được miễn
  lines.forEach((ln, i) => {
    if (LEGACY_FN.test(ln)) inLegacyFn = true;
    if (inLegacyFn) { if (/^}/.test(ln)) inLegacyFn = false; return; }
    if (COMMENT.test(ln)) return;
    // Cho phép có chủ đích (vd fallback link cũ): ghi `route-check:allow` cùng dòng hoặc dòng trên
    if (ln.includes('route-check:allow') || (i > 0 && lines[i - 1].includes('route-check:allow'))) return;
    const n = i + 1;
    if (/\bHashRouter\b/.test(ln) && !ALLOW_HASH.test(ln)) {
      issues.push({ level: 'ERROR', rule: 'RT-01', line: n, message: 'Dùng HashRouter — đổi sang BrowserRouter basename = import.meta.env.BASE_URL (bỏ "/" cuối)' });
    }
    if (/\blocation\.hash\b/.test(ln) && !ALLOW_HASH.test(ln)) {
      issues.push({ level: 'ERROR', rule: 'RT-02', line: n, message: 'Đọc/ghi location.hash — dùng navigate()/useLocation() hoặc getPortalPathname()/buildPortalUrl()' });
    }
    if (/((['"`])\/?|\})#\//.test(ln) && !ALLOW_HASH.test(ln)) {
      issues.push({ level: 'ERROR', rule: 'RT-02', line: n, message: "Link dạng '#/...' hoặc '/#/...' — dùng <Link to>, navigate() hoặc buildPortalUrl('path')" });
    }
    if (prefix && ln.includes('replace(/^\\/' + prefix)) {
      issues.push({ level: 'WARN', rule: 'RT-04', line: n, message: `Cắt tiền tố '/${prefix}' khỏi pathname — route nội bộ không còn tiền tố, kiểm tra các startsWith/split phía sau (nên dùng replace(/^\\/+/, '') rồi so sánh nhất quán có/không có "/" đầu)` });
    }
    if (prefixRe && (ln.match(prefixRe) || []).length) {
      issues.push({ level: 'ERROR', rule: 'RT-03', line: n, message: `Route nội bộ còn tiền tố '/${prefix}' — tiền tố là basename (BASE_URL), route nội bộ bỏ tiền tố` });
    }
  });
  return issues;
}
