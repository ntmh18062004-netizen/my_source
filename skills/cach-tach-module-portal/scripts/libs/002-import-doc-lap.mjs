// IM-01..IM-03: import không được vượt ra ngoài repo, phải resolve được, không còn specifier có version (pkg@x.y.z).
// Lib không đọc file (chỉ dùng existsSync/statSync để resolve), không console.log, không exit().
import { existsSync, statSync } from 'node:fs';
import { dirname, resolve, relative, sep } from 'node:path';

const EXTS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.css', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
const isFile = (f) => { try { return statSync(f).isFile(); } catch { return false; } };
const resolveFile = (b) => EXTS.some((x) => isFile(b + x));
const RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\(\s*)(['"])([^'"\n]+)\1/g;

export function check(filePath, code, ctx) {
  const issues = [];
  if (!/\.(tsx?|jsx?)$/.test(filePath)) return issues;
  const lines = code.split(/\r?\n/);
  lines.forEach((ln, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(ln)) return;
    RE.lastIndex = 0; let m;
    while ((m = RE.exec(ln))) {
      const spec = m[2]; const n = i + 1;
      if (spec.startsWith('.')) {
        const target = resolve(dirname(filePath), spec);
        const rel = relative(ctx.root, target);
        if (rel.startsWith('..') || rel.includes(`..${sep}`)) {
          issues.push({ level: 'ERROR', rule: 'IM-01', line: n, message: `Import vượt ra ngoài repo ('${spec}') — gom file vào repo và dùng alias '@/...'` });
        } else if (!resolveFile(target)) {
          issues.push({ level: 'WARN', rule: 'IM-02', line: n, message: `Import không resolve được ('${spec}') — file thiếu hoặc lỗi có sẵn từ mã gốc` });
        }
      } else if (spec.startsWith('@/')) {
        if (!resolveFile(resolve(ctx.root, spec.slice(2)))) {
          issues.push({ level: 'WARN', rule: 'IM-02', line: n, message: `Alias không resolve được ('${spec}') — thiếu file trong repo` });
        }
      } else if (/^(@[^/@]+\/[^/@]+|[^/@.][^/@]*)@\d+\.\d+\.\d+/.test(spec)) {
        issues.push({ level: 'ERROR', rule: 'IM-03', line: n, message: `Specifier có version ('${spec}') — bỏ '@x.y.z' (tsc không resolve được)` });
      }
    }
  });
  return issues;
}
