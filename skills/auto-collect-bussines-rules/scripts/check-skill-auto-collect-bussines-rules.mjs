#!/usr/bin/env node

/**
 * check-skill-auto-collect-bussines-rules.mjs — Kiểm tra tuân thủ skill auto-collect-bussines-rules
 *
 * Kiểm tra cấu trúc file nghiệp vụ chờ duyệt (*.new.md / *.modified.md) trong
 * thư mục business-rules/.NeedApproval/ của 1 project — đúng 5 mục bắt buộc,
 * không nhúng code mẫu, đúng quy ước đặt tên. Script chỉ orchestrate — logic
 * kiểm tra thật nằm trong scripts/libs/ (xem rules/03-viet-check-script.rule.md
 * của skill create-optimize-skill-rule).
 *
 * Cách dùng:
 *   node check-skill-auto-collect-bussines-rules.mjs --file <path/to/ten-luong.new.md>
 *   node check-skill-auto-collect-bussines-rules.mjs --dir <path/to/business-rules/.NeedApproval>
 *   node check-skill-auto-collect-bussines-rules.mjs --all --dir <workspace-root>
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { exit } from 'node:process';
import { check as checkCauTrucMuc } from './libs/001-cau-truc-muc.mjs';
import { check as checkKhongCodeMau } from './libs/002-khong-code-mau.mjs';
import { check as checkQuyUocTenViTri } from './libs/003-quy-uoc-ten-vi-tri.mjs';

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');
const SKIP_DIRS = ['obj', 'bin', 'node_modules', '.git'];
const MAX_PRINT = 50;
const NAME_RE = /\.(new|modified)\.md$/i;

function collectFiles(dir) {
  const result = [];
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return result;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) { if (!SKIP_DIRS.includes(entry)) result.push(...collectFiles(full)); }
    else if (NAME_RE.test(entry)) result.push(full);
  }
  return result;
}

function checkFile(filePath, code) {
  return [
    ...checkCauTrucMuc(filePath, code),
    ...checkKhongCodeMau(filePath, code),
    ...checkQuyUocTenViTri(filePath, code),
  ];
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
        console.log('check-skill-auto-collect-bussines-rules.mjs — kiểm tra cấu trúc file *.new.md/*.modified.md\n\nCách dùng:\n  node check-skill-auto-collect-bussines-rules.mjs --file <path>\n  node check-skill-auto-collect-bussines-rules.mjs --dir <business-rules/.NeedApproval>\n  node check-skill-auto-collect-bussines-rules.mjs --all --dir <workspace-root>');
        exit(0);
    }
  }
  return opts;
}

function main() {
  const opts = parseArgs();
  let files = [...opts.files];
  for (const dir of opts.dirs) files.push(...collectFiles(dir));
  files = [...new Set(files)];

  if (files.length === 0) {
    console.log('⚠️  Không có file *.new.md/*.modified.md nào để kiểm tra. Dùng --file/--dir. Xem --help.');
    exit(0);
  }

  let totalErrors = 0, totalWarns = 0, printed = 0;
  const ruleSet = new Set();

  for (const f of files) {
    const rel = relative(WORKSPACE_ROOT, f).replace(/\\/g, '/');
    let code;
    try { code = readFileSync(f, 'utf-8'); }
    catch { console.log(`[ERROR] ${rel} — FILE: Không đọc được file`); totalErrors++; continue; }

    for (const issue of checkFile(f, code)) {
      ruleSet.add(issue.rule);
      if (issue.level === 'ERROR') totalErrors++; else totalWarns++;
      if (printed < MAX_PRINT) {
        console.log(`[${issue.level}] ${rel}${issue.line ? `:${issue.line}` : ''} — ${issue.rule}: ${issue.message}`);
        printed++;
      }
    }
  }

  if (totalErrors + totalWarns === 0) {
    console.log('✅ Tất cả file đều đạt quy tắc skill auto-collect-bussines-rules!');
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(`... còn ${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa ${printed} lỗi đầu`);
  }
  console.log('\n──────────────────────────────────────────');
  console.log(`📊 Tổng kết: ${files.length} file đã kiểm tra`);
  console.log(`   ❌ ERROR: ${totalErrors}  |  ⚠️ WARN: ${totalWarns}  |  Quy tắc vi phạm: ${ruleSet.size}`);
  console.log('──────────────────────────────────────────');
  exit(totalErrors > 0 ? 1 : 0);
}

main();
