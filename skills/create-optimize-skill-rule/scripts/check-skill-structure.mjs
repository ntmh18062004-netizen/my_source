#!/usr/bin/env node

/**
 * ============================================================================
 * check-skill-structure.mjs — Kiểm tra 1 skill có tuân thủ cấu trúc chuẩn
 *  (SKILL.md tối giản, rules/ đúng tên, scripts/ đúng format) hay không.
 * ============================================================================
 *
 * Cách dùng:
 *   node check-skill-structure.mjs --skill <ten-skill>
 *   node check-skill-structure.mjs --dir <path-tuyet-doi-toi-thu-muc-skill>
 *   node check-skill-structure.mjs --all          (quét toàn bộ .claude/skills/*)
 *
 * Output: 1 dòng/vi phạm "[LEVEL] ten-skill — RULE_CODE: message", tổng kết cuối,
 *         exit code 1 nếu có ERROR.
 *
 * Đây là script TỰ KIỂM TRA của chính skill create-optimize-skill-rule — áp dụng
 * đúng nguyên tắc "dùng script thay vì đọc lại code" cho chính mình.
 * ============================================================================
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { exit } from 'node:process';

const SKILLS_ROOT = resolve(import.meta.dirname, '..', '..'); // .claude/skills/
const MAX_PRINT = 50;
const SKILL_MD_MAX_LINES = 80; // khớp ngưỡng "≤ 80 dòng" ở rules/01-skill-md-toi-gian.rule.md và rules/05-checklist-hoan-thanh.rule.md
const SCRIPT_MAIN_MAX_LINES = 120; // script chính check-skill-*.mjs vượt ngưỡng này mà chưa tách libs/ -> cảnh báo phình to (xem rules/03-viet-check-script.rule.md)
const RULE_NAME_PATTERN = /^\d{2}-[a-z0-9-]+\.rule\.md$/;
const LIB_NAME_PATTERN = /^\d{3}-[a-z0-9-]+\.mjs$/;

function listSkillDirs() {
  if (!existsSync(SKILLS_ROOT)) return [];
  return readdirSync(SKILLS_ROOT).filter(entry => {
    const full = join(SKILLS_ROOT, entry);
    return statSync(full).isDirectory() && existsSync(join(full, 'SKILL.md'));
  });
}

function parseFrontmatter(content) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return fm;
}

/** Kiểm tra 1 skill, trả về mảng { level, rule, message } */
function checkSkill(skillName) {
  const issues = [];
  const skillDir = join(SKILLS_ROOT, skillName);
  const skillMdPath = join(skillDir, 'SKILL.md');

  if (!existsSync(skillMdPath)) {
    return [{ level: 'ERROR', rule: 'STRUCT-00', message: 'Thiếu SKILL.md' }];
  }

  const content = readFileSync(skillMdPath, 'utf-8');
  const lineCount = content.split(/\r?\n/).length;
  const fm = parseFrontmatter(content);

  // STRUCT-01: frontmatter tồn tại
  if (!fm) {
    issues.push({ level: 'ERROR', rule: 'STRUCT-01', message: 'SKILL.md thiếu frontmatter --- name/description ---' });
  } else {
    // STRUCT-02: name khớp tên thư mục
    if (fm.name !== skillName) {
      issues.push({ level: 'ERROR', rule: 'STRUCT-02', message: `frontmatter name="${fm.name}" không khớp tên thư mục "${skillName}"` });
    }
    // STRUCT-03: description có "Dùng khi:"
    if (!fm.description || !/Dùng khi:/i.test(fm.description)) {
      issues.push({ level: 'WARN', rule: 'STRUCT-03', message: 'description thiếu cụm "Dùng khi: ..." liệt kê trigger keyword' });
    }
  }

  const rulesDir = join(skillDir, 'rules');
  const hasRulesDir = existsSync(rulesDir) && statSync(rulesDir).isDirectory();

  // STRUCT-04: SKILL.md quá dài mà chưa tách rules/
  if (lineCount > SKILL_MD_MAX_LINES && !hasRulesDir) {
    issues.push({ level: 'WARN', rule: 'STRUCT-04', message: `SKILL.md dài ${lineCount} dòng nhưng chưa có rules/ — nên tách theo bước/phase` });
  }

  // STRUCT-05: tên file rule đúng pattern NN-slug.rule.md
  if (hasRulesDir) {
    for (const entry of readdirSync(rulesDir)) {
      const full = join(rulesDir, entry);
      if (statSync(full).isFile() && !RULE_NAME_PATTERN.test(entry)) {
        issues.push({ level: 'WARN', rule: 'STRUCT-05', message: `File rule "${entry}" không đúng pattern NN-slug.rule.md` });
      }
    }
  }

  const scriptsDir = join(skillDir, 'scripts');
  const hasScriptsDir = existsSync(scriptsDir) && statSync(scriptsDir).isDirectory();
  const libsDir = join(scriptsDir, 'libs');
  const hasLibsDir = existsSync(libsDir) && statSync(libsDir).isDirectory();

  if (hasScriptsDir) {
    const scriptFiles = readdirSync(scriptsDir).filter(e => e.endsWith('.mjs') || e.endsWith('.cjs'));

    // STRUCT-06: thiếu scripts/README.md
    if (!existsSync(join(scriptsDir, 'README.md'))) {
      issues.push({ level: 'WARN', rule: 'STRUCT-06', message: 'scripts/ thiếu README.md mô tả cách dùng các script' });
    }

    for (const sf of scriptFiles) {
      const full = join(scriptsDir, sf);
      const code = readFileSync(full, 'utf-8');

      // STRUCT-07: thiếu shebang
      if (!code.startsWith('#!/usr/bin/env node')) {
        issues.push({ level: 'WARN', rule: 'STRUCT-07', message: `${sf} thiếu shebang #!/usr/bin/env node` });
      }
      // STRUCT-08: thiếu xử lý --help
      if (!/--help/.test(code)) {
        issues.push({ level: 'WARN', rule: 'STRUCT-08', message: `${sf} không xử lý cờ --help` });
      }
      // STRUCT-09: thiếu exit code phân biệt lỗi
      if (!/exit\(\s*(totalErrors|1)\b/.test(code) && !/process\.exitCode/.test(code)) {
        issues.push({ level: 'WARN', rule: 'STRUCT-09', message: `${sf} có vẻ không set exit code khác 0 khi có lỗi — kiểm tra lại` });
      }
      // STRUCT-10: đặt tên check-skill-*.mjs cho script kiểm tra tuân thủ chính
      if (/^check-/.test(sf) && !/^check-skill-/.test(sf)) {
        issues.push({ level: 'WARN', rule: 'STRUCT-10', message: `${sf} nên đặt tên theo mẫu check-skill-${skillName}.mjs nếu là script kiểm tra tuân thủ chính` });
      }

      // STRUCT-11: script chính check-skill-*.mjs quá dài mà chưa tách libs/ — dễ phình to, khó bảo trì
      const lineCount = code.split(/\r?\n/).length;
      if (/^check-skill-/.test(sf) && lineCount > SCRIPT_MAIN_MAX_LINES && !hasLibsDir) {
        issues.push({ level: 'WARN', rule: 'STRUCT-11', message: `${sf} dài ${lineCount} dòng nhưng chưa có scripts/libs/ — tách mỗi vấn đề kiểm tra thành 1 file libs/NNN-{ten-van-de}.mjs (xem rules/03-viet-check-script.rule.md)` });
      }
    }

    // STRUCT-12: tên file trong libs/ đúng pattern NNN-slug.mjs
    if (hasLibsDir) {
      for (const entry of readdirSync(libsDir)) {
        const full = join(libsDir, entry);
        if (statSync(full).isFile() && entry.endsWith('.mjs') && !LIB_NAME_PATTERN.test(entry)) {
          issues.push({ level: 'WARN', rule: 'STRUCT-12', message: `File libs/${entry} không đúng pattern NNN-slug.mjs` });
        }
      }
    }
  }

  return issues;
}

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = { skills: [], all: false, dirs: [] };
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--skill': opts.skills.push(args[++i]); break;
      case '--dir': opts.dirs.push(resolve(args[++i])); break;
      case '--all': opts.all = true; break;
      case '--help': case '-h':
        console.log(`check-skill-structure.mjs — Kiểm tra cấu trúc chuẩn 1 skill

Cách dùng:
  node check-skill-structure.mjs --skill <ten-skill>
  node check-skill-structure.mjs --dir <path-den-thu-muc-skill>
  node check-skill-structure.mjs --all`);
        exit(0);
    }
  }
  return opts;
}

function main() {
  const opts = parseArgs();
  let names = [...opts.skills];
  for (const d of opts.dirs) names.push(basename(d));
  if (opts.all) names = listSkillDirs();
  names = [...new Set(names)];

  if (names.length === 0) {
    console.log('⚠️  Không có skill nào để kiểm tra. Dùng --skill/--dir/--all. Xem --help.');
    exit(0);
  }

  let totalErrors = 0, totalWarns = 0, printed = 0;
  const ruleSet = new Set();

  for (const name of names) {
    if (!existsSync(join(SKILLS_ROOT, name))) {
      console.log(`[ERROR] ${name} — STRUCT-00: Không tìm thấy thư mục skill`);
      totalErrors++;
      continue;
    }
    for (const issue of checkSkill(name)) {
      ruleSet.add(issue.rule);
      if (issue.level === 'ERROR') totalErrors++; else totalWarns++;
      if (printed < MAX_PRINT) {
        console.log(`[${issue.level}] ${name} — ${issue.rule}: ${issue.message}`);
        printed++;
      }
    }
  }

  if (totalErrors + totalWarns === 0) {
    console.log(`✅ ${names.length} skill đều đạt cấu trúc chuẩn create-optimize-skill-rule!`);
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(`... còn ${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa ${printed} lỗi đầu`);
  }
  console.log('\n──────────────────────────────────────────');
  console.log(`📊 Tổng kết: ${names.length} skill đã kiểm tra`);
  console.log(`   ❌ ERROR: ${totalErrors}  |  ⚠️ WARN: ${totalWarns}  |  Quy tắc vi phạm: ${ruleSet.size}`);
  console.log('──────────────────────────────────────────');
  exit(totalErrors > 0 ? 1 : 0);
}

main();
