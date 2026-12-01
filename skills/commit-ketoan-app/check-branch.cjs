#!/usr/bin/env node
/**
 * check-branch.cjs — Kiểm tra branch của KetoanApp trước khi commit.
 *
 * Dùng trong skill commit-ketoan-app (bước B0, B2):
 *   node .claude/skills/commit-ketoan-app/check-branch.cjs
 *
 * - exit 0: đang ở nhánh development-quyen → cho phép commit
 * - exit 1: sai branch (vd dev-tuan, master, feat/*, detached HEAD) → CHẶN commit
 */
const { execSync } = require('child_process');
const path = require('path');

const ALLOWED_BRANCH = 'development-quyen';
const KETOAN_DIR = path.resolve(__dirname, '../../../src/modules/KetoanApp');

function run(cmd) {
  try {
    return execSync(cmd, { cwd: KETOAN_DIR, encoding: 'utf8' }).trim();
  } catch (err) {
    console.error(`❌ Lỗi khi chạy lệnh: ${cmd}`);
    console.error(String(err.stderr || err.message));
    process.exit(1);
  }
}

const branch = run('git branch --show-current');
const headRef = run('git rev-parse --abbrev-ref HEAD');

if (branch === ALLOWED_BRANCH && headRef === ALLOWED_BRANCH) {
  console.log(`✅ OK — KetoanApp đang ở nhánh "${branch}" (đúng yêu cầu). Được phép commit.`);
  process.exit(0);
}

console.error(`🚫 DỪNG — KetoanApp đang ở nhánh "${branch}" (HEAD: ${headRef}).`);
console.error(`   Skill commit-ketoan-app CHỈ áp dụng trên nhánh "${ALLOWED_BRANCH}".`);
console.error(`   KHÔNG được commit / add. Vui lòng tự chuyển về "${ALLOWED_BRANCH}" rồi yêu cầu lại.`);
process.exit(1);
