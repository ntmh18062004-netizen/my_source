#!/usr/bin/env node

/**
 * ============================================================================
 * scaffold-skill.mjs — Sinh khung thư mục skill mới đúng chuẩn create-optimize-skill-rule
 * ============================================================================
 *
 * Cách dùng:
 *   node scaffold-skill.mjs --name <ten-skill> [--with-scripts] [--force]
 *
 *   --name          Tên skill (khớp tên thư mục sẽ tạo, VD: check-my-rule)
 *   --with-scripts  Tạo thêm scripts/check-skill-<ten-skill>.mjs mẫu + scripts/README.md
 *   --force         Ghi đè nếu thư mục đã tồn tại (mặc định: từ chối nếu đã có)
 *
 * Output: đường dẫn các file đã tạo, hoặc lỗi nếu thư mục đã tồn tại (không --force).
 * ============================================================================
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { exit } from 'node:process';

const SKILLS_ROOT = resolve(import.meta.dirname, '..', '..'); // .claude/skills/

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = { name: null, withScripts: false, force: false };
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--name': opts.name = args[++i]; break;
      case '--with-scripts': opts.withScripts = true; break;
      case '--force': opts.force = true; break;
      case '--help': case '-h':
        console.log(`scaffold-skill.mjs — Sinh khung thư mục skill mới

Cách dùng:
  node scaffold-skill.mjs --name <ten-skill> [--with-scripts] [--force]`);
        exit(0);
    }
  }
  return opts;
}

function skillMdTemplate(name) {
  return `---
name: ${name}
description: "TODO: mô tả 1-2 câu skill làm gì. Dùng khi: TODO trigger keyword 1, TODO trigger keyword 2."
---

# TODO: Tiêu đề skill

> TODO: 1-2 câu tóm tắt mục đích.
> **Bản rút gọn tham chiếu** — chi tiết nằm trong \`.claude/skills/${name}/rules/*.rule.md\`, chỉ nạp file đúng bước đang cần.
> Toàn skill chạy **1 agent duy nhất trong phiên chính** — không gọi subagent riêng cho review/kiểm tra.

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [\`rules/00-nguyen-tac.rule.md\`](rules/00-nguyen-tac.rule.md) | TODO | Luôn — đầu phiên |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp \`00-nguyen-tac.rule.md\`.
2. TODO các bước tiếp theo.

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Kiểm tra tuân thủ code | \`node .claude/skills/${name}/scripts/check-skill-${name}.mjs --dir <path>\` |
`;
}

function ruleTemplate(name) {
  return `# Rule 00 - Nguyên tắc bắt buộc

TODO: điền nguyên tắc/pipeline/nội dung chi tiết của skill "${name}" ở đây.
`;
}

function checkScriptTemplate(name) {
  return `#!/usr/bin/env node

/**
 * check-skill-${name}.mjs — Kiểm tra tuân thủ skill ${name}
 *
 * Cách dùng:
 *   node check-skill-${name}.mjs --file <path>
 *   node check-skill-${name}.mjs --dir <directory>
 *   node check-skill-${name}.mjs --all --dir <project-root>
 *
 * Output: 1 dòng/vi phạm theo format "[LEVEL] path:line — RULE_CODE: message",
 *         tổng kết cuối, exit code 1 nếu có ERROR. Xem rules/03-viet-check-script.rule.md
 *         của skill create-optimize-skill-rule để biết chi tiết chuẩn output.
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { exit } from 'node:process';

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');
const SKIP_DIRS = ['obj', 'bin', 'node_modules', '.git'];
const MAX_PRINT = 50;

function collectFiles(dir, ext) {
  const result = [];
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return result;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) { if (!SKIP_DIRS.includes(entry)) result.push(...collectFiles(full, ext)); }
    else if (entry.endsWith(ext)) result.push(full);
  }
  return result;
}

/** TODO: điền quy tắc kiểm tra thật của skill "${name}" ở đây.
 * Trả về mảng { level: 'ERROR'|'WARN', rule: 'XX-01', message, line }
 * ⚠️ Ngay khi thêm rule code / vấn đề kiểm tra THỨ 2 trở lên → tách logic ra
 * scripts/libs/NNN-{ten-van-de}.mjs (mỗi file export 1 hàm check(filePath, code)),
 * KHÔNG dồn hết vào file này — xem rules/03-viet-check-script.rule.md. */
function checkFile(filePath, code) {
  const issues = [];
  // TODO: ví dụ mẫu — xoá khi điền quy tắc thật
  // if (/TODO_PATTERN/.test(code)) {
  //   issues.push({ level: 'ERROR', rule: 'XX-01', message: 'TODO mô tả vi phạm + hướng fix', line: null });
  // }
  return issues;
}

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = { files: [], dirs: [], all: false };
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--file': opts.files.push(resolve(args[++i])); break;
      case '--dir': opts.dirs.push(resolve(args[++i])); break;
      case '--all': opts.all = true; break;
      case '--help': case '-h':
        console.log('check-skill-${name}.mjs — xem --file / --dir / --all');
        exit(0);
    }
  }
  return opts;
}

function main() {
  const opts = parseArgs();
  let files = [...opts.files];
  for (const dir of opts.dirs) files.push(...collectFiles(dir, '.cs')); // TODO: đổi extension phù hợp
  files = [...new Set(files)];

  if (files.length === 0) {
    console.log('⚠️  Không có file nào để kiểm tra. Dùng --file/--dir/--all. Xem --help.');
    exit(0);
  }

  let totalErrors = 0, totalWarns = 0, printed = 0;
  const ruleSet = new Set();

  for (const f of files) {
    const rel = relative(WORKSPACE_ROOT, f).replace(/\\\\/g, '/');
    let code;
    try { code = readFileSync(f, 'utf-8'); }
    catch { console.log(\`[ERROR] \${rel} — FILE: Không đọc được file\`); totalErrors++; continue; }

    for (const issue of checkFile(f, code)) {
      ruleSet.add(issue.rule);
      if (issue.level === 'ERROR') totalErrors++; else totalWarns++;
      if (printed < MAX_PRINT) {
        console.log(\`[\${issue.level}] \${rel}\${issue.line ? \`:\${issue.line}\` : ''} — \${issue.rule}: \${issue.message}\`);
        printed++;
      }
    }
  }

  if (totalErrors + totalWarns === 0) {
    console.log('✅ Tất cả file đều đạt quy tắc skill ${name}!');
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(\`... còn \${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa \${printed} lỗi đầu\`);
  }
  console.log('\\n──────────────────────────────────────────');
  console.log(\`📊 Tổng kết: \${files.length} file đã kiểm tra\`);
  console.log(\`   ❌ ERROR: \${totalErrors}  |  ⚠️ WARN: \${totalWarns}  |  Quy tắc vi phạm: \${ruleSet.size}\`);
  console.log('──────────────────────────────────────────');
  exit(totalErrors > 0 ? 1 : 0);
}

main();
`;
}

function scriptsReadmeTemplate(name) {
  return `# Scripts — skill ${name}

| Script | Mục đích | Cách dùng |
|--------|---------|-----------|
| \`check-skill-${name}.mjs\` | Kiểm tra tuân thủ quy tắc skill \`${name}\` trên code | \`node check-skill-${name}.mjs --dir <path>\` |

## Bảng mã quy tắc (RULE_CODE)

| Mã | Mô tả ngắn | Chi tiết |
|----|-----------|----------|
| \`XX-01\` | TODO | TODO trỏ tới \`rules/NN-....rule.md\` |
`;
}

function main() {
  const opts = parseArgs();
  if (!opts.name) {
    console.log('❌ Thiếu --name <ten-skill>. Xem --help.');
    exit(1);
  }

  const skillDir = join(SKILLS_ROOT, opts.name);
  if (existsSync(skillDir) && !opts.force) {
    console.log(`❌ Thư mục đã tồn tại: ${skillDir}. Dùng --force nếu muốn ghi đè các file mẫu (không xoá file khác đã có).`);
    exit(1);
  }

  const rulesDir = join(skillDir, 'rules');
  mkdirSync(rulesDir, { recursive: true });
  const created = [];

  const skillMdPath = join(skillDir, 'SKILL.md');
  writeFileSync(skillMdPath, skillMdTemplate(opts.name), 'utf-8');
  created.push(skillMdPath);

  const rule00Path = join(rulesDir, '00-nguyen-tac.rule.md');
  writeFileSync(rule00Path, ruleTemplate(opts.name), 'utf-8');
  created.push(rule00Path);

  if (opts.withScripts) {
    const scriptsDir = join(skillDir, 'scripts');
    mkdirSync(scriptsDir, { recursive: true });

    const checkScriptPath = join(scriptsDir, `check-skill-${opts.name}.mjs`);
    writeFileSync(checkScriptPath, checkScriptTemplate(opts.name), 'utf-8');
    created.push(checkScriptPath);

    const readmePath = join(scriptsDir, 'README.md');
    writeFileSync(readmePath, scriptsReadmeTemplate(opts.name), 'utf-8');
    created.push(readmePath);
  }

  console.log(`✅ Đã tạo khung skill "${opts.name}":`);
  for (const f of created) console.log(`   ${relativeToSkillsRoot(f)}`);
  console.log(`\nBước tiếp theo: điền nội dung TODO trong các file trên, đọc .claude/skills/create-optimize-skill-rule/rules/*.rule.md để tuân thủ đúng chuẩn.`);
}

function relativeToSkillsRoot(p) {
  return p.replace(resolve(SKILLS_ROOT, '..', '..'), '').replace(/\\/g, '/').replace(/^\/?/, '');
}

main();
