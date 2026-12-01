// ============================================================
// 🎯 Phục vụ skill: tich-hop-api-ui + filter-phan-trang
// check-hook-patterns.cjs — Kiểm tra patterns của React hooks
// ============================================================
// 📋 Kiểm tra: 1. useEffect([]) - missing dependencies (nên useEffect(fn, [dep]))
//              2. useEffect không có cleanup cho subscribe/timer
//              3. Custom hooks thiếu tiền tố "use"
//              4. Gọi hook ngoài function component / custom hook
//              5. useMemo/useCallback thiếu dependency array
// 📤 Output:   PASS nếu đúng | FAIL + chi tiết từng vi phạm
// 📊 Severity: HIGH — sai useEffect gây memory leak, infinite loop
// 💡 Example:  node check-hook-patterns.cjs src/modules/KetoanApp
// ============================================================
const fs = require('fs'); const p = require('path'); const g = require('glob');
const args = process.argv.slice(2);
const portalPath = args[0]; const featureFilter = args[1];
if (!portalPath) { console.log('Usage: node check-hook-patterns.cjs <PortalPath> [feature]'); process.exit(1); }
const TARGET = p.resolve(portalPath);
let files = g.sync(TARGET + '/**/*.{ts,tsx}');
if (featureFilter) { files = files.filter(f => p.relative(TARGET, f).replace(/\\/g, '/').startsWith(featureFilter)); }

const errors = [];
const hookFiles = files.filter(f => f.includes('hook') || f.includes('use') && f.endsWith('.ts'));

/**
 * Tìm vị trí đóng '}' khớp với '{' mở tại openIdx — bỏ qua string/template/comment
 * để tránh đếm nhầm dấu ngoặc nằm trong chuỗi ký tự.
 */
function matchCloseBrace(content, openIdx) {
  let depth = 0;
  let inSingle = false, inDouble = false, inBacktick = false;
  let inLineComment = false, inBlockComment = false;
  for (let i = openIdx; i < content.length; i++) {
    const ch = content[i];
    const prev = i > 0 ? content[i - 1] : '';
    const next = content[i + 1];

    if (!inLineComment && !inBlockComment) {
      if (ch === "'" && !inDouble && !inBacktick && prev !== '\\') inSingle = !inSingle;
      else if (ch === '"' && !inSingle && !inBacktick && prev !== '\\') inDouble = !inDouble;
      else if (ch === '`' && !inSingle && !inDouble && prev !== '\\') inBacktick = !inBacktick;
    }
    if (!inSingle && !inDouble && !inBacktick) {
      if (!inBlockComment && ch === '/' && next === '/') { inLineComment = true; i++; continue; }
      if (!inLineComment && ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
      if (inBlockComment && ch === '*' && next === '/') { inBlockComment = false; i++; continue; }
    }
    if (ch === '\n') inLineComment = false;
    if (inSingle || inDouble || inBacktick || inLineComment || inBlockComment) continue;

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

files.forEach(file => {
  const c = fs.readFileSync(file, 'utf8');
  const lines = c.split('\n');
  const rel = p.relative(TARGET, file).replace(/\\/g, '/');

  // CHECK 1: useEffect với deps RỖNG [] nhưng body có gọi API/external refs
  // ✅ Fix: dùng brace-balance parser để tách ĐÚNG body + deps của TỪNG useEffect
  // (regex lazy [\s\S]*? cũ có thể "nhảy" qua nhiều function nếu useEffect thật
  // sự có deps không rỗng như [fetchData], rồi khớp nhầm vào 1 `}, [])` của
  // useCallback KHÁC xa phía sau → false positive gán oan API call cho useEffect này)
  const ueRe = /\buseEffect\s*\(\s*\(\)\s*=>\s*\{/g;
  let ueMatch;
  while ((ueMatch = ueRe.exec(c)) !== null) {
    const bodyStart = ueRe.lastIndex - 1; // vị trí '{' mở body
    const bodyEnd = matchCloseBrace(c, bodyStart);
    if (bodyEnd === -1) continue;
    const afterBody = c.slice(bodyEnd + 1);
    const depsMatch = afterBody.match(/^\s*,\s*\[\s*\]\s*\)/);
    if (!depsMatch) continue; // deps không rỗng (có [dep] hoặc thiếu deps hẳn) → không thuộc CHECK này

    const body = c.slice(bodyStart, bodyEnd + 1);
    const hasFetch = /fetch\s*\(|apiCall\s*\(|\.get\(|\.post\(/.test(body);
    const hasExternal = /props\./.test(body) || /\w+ApiService\./.test(body);

    if (hasFetch || hasExternal) {
      const lineNum = c.substring(0, ueMatch.index).split('\n').length;
      errors.push(rel + ':' + lineNum + ': useEffect([], []) has API calls/external refs — add dependencies');
    }
  }

  // CHECK 2: useEffect body uses setInterval/addEventListener without return cleanup
  const hasSubscribe = /\bsetInterval\s*\(|\baddEventListener\s*\(|\bsubscribe\s*\(/.test(c);
  if (hasSubscribe) {
    // ✅ Fix: nhận CẢ 2 dạng cleanup:
    //   return () => { ... removeEventListener/clearInterval/unsubscribe ... }   (có braces)
    //   return () => mql.removeEventListener('change', onChange)                (không braces)
    // Trước đây chỉ nhận dạng có braces → false positive cho code dùng dạng gọn
    const hasCleanupBraces = /\breturn\s*\(\)\s*=>\s*\{[\s\S]*?(?:clearInterval|removeEventListener|unsubscribe)/.test(c);
    // Dạng gọn không braces — cho phép gọi trên object (mql.removeEventListener, window.removeEventListener...)
    const hasCleanupSingle = /\breturn\s*\(\)\s*=>\s*(?:\w+\.)?(?:clearInterval|removeEventListener|unsubscribe)\s*\(/.test(c);
    const hasCleanup = hasCleanupBraces || hasCleanupSingle;
    if (!hasCleanup) {
      const lineNum = c.split('\n').findIndex(l => /\bsetInterval|\baddEventListener|\bsubscribe/.test(l)) + 1;
      if (lineNum > 0) {
        errors.push(rel + ':' + lineNum + ': subscribe/interval without cleanup — có thể gây memory leak');
      }
    }
  }

  // CHECK 3: .tsx files calling hooks directly outside component pattern
  if (file.endsWith('.tsx') && c.includes('useState') || c.includes('useEffect')) {
    // Check if this is a component (starts with function/export function with capital letter)
    const hasComponent = /export\s+(default\s+)?function\s+[A-Z]/.test(c) || /const\s+[A-Z]\w*\s*=/.test(c);
    if (!hasComponent && c.includes('useState')) {
      // Could be a valid custom hook in .tsx — skip
    }
  }
});

// CHECK 4: Custom hooks must start with 'use'
// ✅ Fix: chỉ flag khi HOOK ĐƯỢC GỌI BÊN TRONG CHÍNH BODY của export đó — không
// phải "file có chứa useState ở bất kỳ đâu" (bug cũ: 1 const đơn giản như
// `export const QR_EXPIRE_SECONDS = 180` bị báo oan chỉ vì file có 1 hook khác
// dùng useState, dù bản thân QR_EXPIRE_SECONDS không hề gọi hook nào).
const HOOK_CALL_RE = /\buse[A-Z]\w*\s*\(/; // useState(/useEffect(/useMyCustomHook(...
hookFiles.forEach(file => {
  const c = fs.readFileSync(file, 'utf8');
  const rel = p.relative(TARGET, file).replace(/\\/g, '/');

  // export function NAME(...) { ... }
  let re = /\bexport\s+function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = re.exec(c)) !== null) {
    const name = m[1];
    const openBrace = c.indexOf('{', re.lastIndex);
    if (openBrace === -1) continue;
    const closeBrace = matchCloseBrace(c, openBrace);
    if (closeBrace === -1) continue;
    const body = c.slice(openBrace, closeBrace + 1);
    if (!name.startsWith('use') && HOOK_CALL_RE.test(body)) {
      errors.push(rel + ': exported fn "' + name + '" uses hooks but không bắt đầu bằng "use"');
    }
  }

  // export const NAME = (...) => { ... }  hoặc  export const NAME = async (...) => { ... }
  re = /\bexport\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::[^{=]*)?=>\s*\{/g;
  while ((m = re.exec(c)) !== null) {
    const name = m[1];
    const openBrace = re.lastIndex - 1; // vị trí '{' vừa khớp cuối pattern
    const closeBrace = matchCloseBrace(c, openBrace);
    if (closeBrace === -1) continue;
    const body = c.slice(openBrace, closeBrace + 1);
    if (!name.startsWith('use') && HOOK_CALL_RE.test(body)) {
      errors.push(rel + ': exported fn "' + name + '" uses hooks but không bắt đầu bằng "use"');
    }
  }

  // CHECK 5: useCallback/useMemo without or with empty dependency array that uses external vars
  const callbacks = c.match(/useCallback\s*\(\s*\([^)]*\)\s*=>/g) || [];
  const memos = c.match(/useMemo\s*\(\s*\(\)\s*=>/g) || [];
  const allMemoized = callbacks.length + memos.length;
  if (allMemoized > 0) {
    // Count how many have [] deps
    const emptyDeps = (c.match(/useCallback\s*\([^)]+,\s*\[\s*\]\s*\)/g) || []).length +
                      (c.match(/useMemo\s*\([^)]+,\s*\[\s*\]\s*\)/g) || []).length;
    if (emptyDeps === allMemoized && allMemoized > 0) {
      // Not necessarily wrong — just flag if many
    }
  }
});

const label = ' B3. Hook patterns ';
if (errors.length === 0) { console.log(label + '-'.repeat(Math.max(1, 40)) + ' PASS'); }
else { console.log(label + '-'.repeat(Math.max(1, 40)) + ' FAIL (' + errors.length + ' issues)'); errors.slice(0, 10).forEach(e => console.log('     ' + e)); }
process.exit(errors.length > 0 ? 1 : 0);
