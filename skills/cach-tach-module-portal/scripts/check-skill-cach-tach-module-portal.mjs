#!/usr/bin/env node
// check-skill-cach-tach-module-portal.mjs — Kiểm tra repo portal độc lập đã đúng chuẩn route/import/khung website chưa.
// Chỉ là detector, KHÔNG sửa file. Exit 0 = không có ERROR; 1 = có ERROR.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { exit } from 'node:process';
import { check as checkRouting } from './libs/001-routing-hash.mjs';
import { check as checkImports } from './libs/002-import-doc-lap.mjs';
import { checkRepo } from './libs/003-khung-website.mjs';

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'build', 'dist', 'docs', '.docs', 'scripts']);
const MAX_PRINT = 50;

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : ''; };
if (args.includes('--help') || args.includes('-h') || !opt('--dir')) {
  console.log(`check-skill-cach-tach-module-portal.mjs — Kiểm tra portal độc lập (route sạch, import trong repo, khung website)

Cách dùng:
  node check-skill-cach-tach-module-portal.mjs --dir <thu-muc-portal> [--prefix <tien-to-module>] [--no-repo-check]
  --prefix  : tiền tố URL cũ của module (vd admin) — cấm xuất hiện trong route nội bộ ('/admin/...')
  --no-repo-check : bỏ qua kiểm tra khung (App/main/vite/index.html...)`);
  exit(0);
}

const root = resolve(opt('--dir'));
if (!existsSync(root) || !statSync(root).isDirectory()) { console.log(`[ERROR] ${opt('--dir')} — DIR: không tồn tại`); exit(1); }
const ctx = { root, prefix: opt('--prefix'), read: (rel) => { try { return readFileSync(join(root, rel), 'utf8'); } catch { return null; } } };

function collect(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const full = join(dir, e); const st = statSync(full);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(e)) collect(full, out); }
    else if (/\.(tsx?|jsx?)$/.test(e) && !e.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

const rel = (f) => relative(WORKSPACE_ROOT, f).replace(/\\/g, '/');
const files = collect(root);
const all = [];
for (const f of files) {
  let code;
  try { code = readFileSync(f, 'utf8'); } catch { all.push({ file: rel(f), level: 'ERROR', rule: 'FILE', message: 'Không đọc được file', line: 0 }); continue; }
  for (const i of [...checkRouting(f, code, ctx), ...checkImports(f, code, ctx)]) all.push({ file: rel(f), ...i });
}
if (!args.includes('--no-repo-check')) for (const i of checkRepo(ctx)) all.push({ file: rel(root) + '/', ...i });

const errors = all.filter((i) => i.level === 'ERROR').length;
const warns = all.length - errors;
if (all.length === 0) { console.log('✅ Tất cả file đều đạt quy tắc skill cach-tach-module-portal!'); exit(0); }

all.sort((a, b) => (a.level === b.level ? 0 : a.level === 'ERROR' ? -1 : 1));
all.slice(0, MAX_PRINT).forEach((i) => console.log(`[${i.level}] ${i.file}${i.line ? `:${i.line}` : ''} — ${i.rule}: ${i.message}`));
if (all.length > MAX_PRINT) console.log(`... còn ${all.length - MAX_PRINT} vi phạm khác, xem lại sau khi sửa ${MAX_PRINT} lỗi đầu`);
console.log('\n──────────────────────────────────────────');
console.log(`📊 Tổng kết: ${files.length} file đã kiểm tra`);
console.log(`   ❌ ERROR: ${errors}  |  ⚠️ WARN: ${warns}  |  Quy tắc vi phạm: ${new Set(all.map((i) => i.rule)).size}`);
console.log('──────────────────────────────────────────');
exit(errors > 0 ? 1 : 0);
