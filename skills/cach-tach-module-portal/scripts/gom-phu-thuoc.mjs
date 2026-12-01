#!/usr/bin/env node
// gom-phu-thuoc.mjs — Gom phụ thuộc ngoài module vào repo portal độc lập + đổi import sang alias `@/`.
// Dry-run mặc định (chỉ báo cáo); thêm --apply để ghi file. CHỈ chạy --apply 1 lần trên bản copy mới (git sạch) —
// import đã đổi sang `@/` không còn khớp hệ tọa độ gốc nếu chạy lại.
//
// Hệ tọa độ gốc: <src-root>/modules/<Module>/<rel> (module) và <src-root>/<x> (shared, components, ...).
// Hệ tọa độ đích: <dest>/<rel> (module nằm ở gốc repo), <dest>/<x> (shared, components...), <dest>/modules/<Khác>/...
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d = '') => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const multi = (k) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
if (args.includes('--help') || args.includes('-h') || !opt('--src-root') || !opt('--module') || !opt('--dest')) {
  console.log(`Cách dùng:
  node gom-phu-thuoc.mjs --src-root <portal-goc>/src --module <TenModule> --dest <thu-muc-portal-doc-lap> [--apply]
        [--ignore-top shared,docs] [--skip "file-dich|specifier"] [--entry App.tsx] [--only-entry]
  --ignore-top : thư mục cấp 1 của --dest KHÔNG làm điểm xuất phát (mặc định: .git,node_modules,docs,.docs,scripts,build)
                 (VD 'shared' khi repo module có bản shared cũ — sẽ được thay bằng bản từ --src-root)
  --skip       : bỏ qua 1 import khi gom (dùng khi barrel kéo cả module khác; tự vá tay sau)
  --only-entry : pass bổ sung sau khi đã --apply: chỉ duyệt các --entry, bỏ qua mọi file đã có (không nhiễu)
  --entry      : file mới viết ở --dest (App.tsx...) cũng làm điểm xuất phát; spec '@/modules/..' tìm ở --src-root`);
  process.exit(0);
}
const norm = (p) => p.replace(/\\/g, '/');
const S = norm(path.resolve(opt('--src-root')));
const MODULE = opt('--module');
const D = norm(path.resolve(opt('--dest')));
const APPLY = args.includes('--apply');
const IGNORE = new Set((opt('--ignore-top', '') ? opt('--ignore-top').split(',') : []).concat(['.git', 'node_modules', 'docs', '.docs', 'scripts', 'build']));
const SKIP = new Set(multi('--skip'));
const ENTRIES = multi('--entry');
const ONLY_ENTRY = args.includes('--only-entry'); // pass bổ sung: chỉ duyệt các --entry (tránh nhiễu từ file đã đổi import)
const MOD = `${S}/modules/${MODULE}/`;
if (!fs.existsSync(D) || !fs.existsSync(MOD)) {
  console.error(`[ERROR] Không thấy --dest (${D}) hoặc module nguồn (${MOD})`);
  process.exit(1);
}

const EXTS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.css', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const resolveFile = (b) => { for (const x of EXTS) if (isFile(b + x)) return norm(b + x); return null; };
const RE = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\(\s*|@import\s+(?:url\()?\s*)(['"])([^'"\n]+)\2/g;
const VERSION_RE = /(@[^/@]+\/[^/@]+|^[^/@][^/@]*?)@\d+\.\d+\.\d+(?=\/|$)/; // 'lucide-react@0.487.0' -> 'lucide-react'
const CODE = /\.(tsx?|jsx?|mjs|css)$/;
const virt = (rel) => `${MOD}${rel}`;
const dest = (v) => (v.startsWith(MOD) ? v.slice(MOD.length) : v.startsWith(S + '/') ? v.slice(S.length + 1) : v.startsWith(D + '/') ? v.slice(D.length + 1) : null);

function resolveSpec(spec, fromV, inDest) {
  if (spec.startsWith('.')) {
    const cand = norm(path.resolve(path.dirname(fromV), spec));
    const hit = resolveFile(cand);
    if (hit || !inDest || !cand.startsWith(D + '/')) return hit;
    // file mới ở đích trỏ tới thư mục chưa được gom (vd ./shared/...) → tìm ở src-root, rồi ở module
    const rel = cand.slice(D.length);
    return resolveFile(S + rel) || resolveFile(MOD.slice(0, -1) + rel);
  }
  if (spec.startsWith('@/')) return inDest ? resolveFile(`${D}/${spec.slice(2)}`) || resolveFile(`${S}/${spec.slice(2)}`) : resolveFile(`${S}/${spec.slice(2)}`);
  return null;
}

const items = new Map(); const queue = []; const missing = []; const pkgs = new Map();
const addSeed = (rel, src, v, inDest) => { items.set(rel, { src, virt: v, seed: true, inDest }); if (CODE.test(rel)) queue.push(rel); };
if (!ONLY_ENTRY) (function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = norm(path.join(d, e.name)); const rel = p.slice(D.length + 1);
    if (d === D && IGNORE.has(e.name)) continue;
    if (e.isDirectory()) walk(p); else if (!ENTRIES.includes(rel)) addSeed(rel, p, virt(rel), false);
  }
})(D);
for (const e of ENTRIES) addSeed(e, `${D}/${e}`, `${D}/${e}`, true);

while (queue.length) {
  const rel = queue.pop(); const it = items.get(rel);
  const text = fs.readFileSync(it.src, 'utf8'); let m; RE.lastIndex = 0;
  while ((m = RE.exec(text))) {
    const spec = m[3]; if (SKIP.has(`${rel}|${spec}`)) continue;
    if (!spec.startsWith('.') && !spec.startsWith('@/')) continue;
    const tv = resolveSpec(spec, it.virt, it.inDest);
    if (!tv) { missing.push(`${rel} => ${spec}`); continue; }
    const d = dest(tv); if (!d) { missing.push(`${rel} => NGOÀI ${spec}`); continue; }
    if (!items.has(d) && !isFile(`${D}/${d}`)) { items.set(d, { src: tv, virt: tv }); if (CODE.test(d)) queue.push(d); }
  }
}

let rewritten = 0, stripped = 0;
for (const [rel, it] of items) {
  if (it.inDest) continue;
  const out = path.join(D, rel);
  if (!CODE.test(rel)) { if (!it.seed && APPLY) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(it.src, out); } continue; }
  const isCss = rel.endsWith('.css'); let changed = false;
  const text = fs.readFileSync(it.src, 'utf8').replace(RE, (all, pre, q, spec) => {
    if (SKIP.has(`${rel}|${spec}`)) return all;
    if (!spec.startsWith('.') && !spec.startsWith('@/')) {
      if (isCss) return all;
      const ns = spec.replace(VERSION_RE, '$1');
      const base = ns.startsWith('@') ? ns.split('/').slice(0, 2).join('/') : ns.split('/')[0];
      if (!base.startsWith('node:')) pkgs.set(base, (pkgs.get(base) || 0) + 1);
      if (ns !== spec) { stripped++; changed = true; return pre + q + ns + q; }
      return all;
    }
    const tv = resolveSpec(spec, it.virt, false); if (!tv) return all;
    const d = dest(tv); if (!d) return all;
    const cur = spec.startsWith('.') ? resolveFile(path.resolve(path.dirname(path.join(D, rel)), spec)) : resolveFile(path.join(D, spec.slice(2)));
    if (cur && norm(cur) === norm(path.join(D, d))) return all; // đã trỏ đúng đích
    let t = d; const hadExt = /\.(tsx?|jsx?|mjs|json|css)$/.test(spec);
    if (!hadExt) { t = t.replace(/\.(tsx?|jsx?|mjs)$/, ''); if (/\/index$/.test(t) && !/\/index$/.test(spec)) t = t.replace(/\/index$/, ''); }
    rewritten++; changed = true; return `${pre}${q}@/${t}${q}`;
  });
  if (APPLY && (!it.seed || changed)) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text, 'utf8'); }
}

const added = [...items.values()].filter((x) => !x.seed).length;
const top = {}; for (const [k, v] of items) if (!v.seed) { const t = k.split('/').slice(0, 2).join('/'); top[t] = (top[t] || 0) + 1; }
console.log(`${APPLY ? 'ĐÃ GHI' : 'DRY-RUN'}: file thêm ${added}, import đổi sang @/ ${rewritten}, bỏ version ${stripped}`);
console.log('Thêm theo thư mục:', JSON.stringify(top));
console.log(`Import không resolve được (${missing.length}) — thường là lỗi có sẵn trong mã gốc:`);
missing.slice(0, 40).forEach((x) => console.log('  ' + x));
if (missing.length > 40) console.log(`  ... còn ${missing.length - 40}`);
console.log('Packages cần khai báo:', [...pkgs.keys()].sort().join(' '));
