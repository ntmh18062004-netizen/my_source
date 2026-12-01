/**
 * Script kiểm tra tuân thủ quy tắc Tạo Dialog Mới — SASUCO InvoiceEasy (KetoanApp)
 * Hỗ trợ 2 pattern: Full-Screen Nghiệp Vụ + Dialog Danh Mục CRUD
 *
 * Cách dùng:
 *   node .github/clone-ui-flow/tao-dialog-new/check-dialog-new.cjs <file-or-glob> [...]
 *
 * Ví dụ:
 *   node .github/clone-ui-flow/tao-dialog-new/check-dialog-new.cjs src/modules/KetoanApp/features/danh-muc/khach-hang/dialogs/KHFormDialog.tsx
 *   node .github/clone-ui-flow/tao-dialog-new/check-dialog-new.cjs "src/modules/KetoanApp/**\/dialogs/*.tsx"
 */

const fs = require('fs');
const path = require('path');

const CHECKS = {
  // 1. BAT BUOC: Import DialogContent từ shared
  dialogContentImport: {
    level: 'error',
    desc: 'Import DialogContent tu @/shared/components/ui/dialog',
    check(content) {
      if (/import\s+\{[^}]*\bDialogContent\b[^}]*\}\s+from\s+['"]@\/shared\/components\/ui\/dialog['"]/.test(content)
        || /import\s+\{[^}]*\bDialogContent\b[^}]*\}\s+from\s+['"]\.\.\/.*shared\/components\/ui\/dialog['"]/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thiếu import DialogContent' };
    }
  },

  // 2. BAT BUOC: maxWidth hoặc className kiểm soát chiều rộng
  maxWidth: {
    level: 'error',
    desc: 'Co maxWidth prop hoac max-w-[Xpx]/max-w-[Xvw]/max-h-[Xvh]',
    check(content) {
      if (/maxWidth\s*[=:]/.test(content) || /max-w-\[?\d/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thiếu maxWidth hoặc max-w-[X]' };
    }
  },

  // 3. BAT BUOC: Nút X đóng dialog (custom, không dùng Radix mặc định)
  closeButton: {
    level: 'error',
    desc: 'Co nut X dong dialog (icon X + data-qa btn_dong_dialog hoac btn_dong)',
    check(content) {
      if (/data-qa\s*=\s*["']btn_dong_dialog["']/.test(content)
        || /data-qa\s*=\s*["']btn_dong["']/.test(content)
        || (/<X\b/.test(content) && /variant\s*=\s*["']ghost["']/.test(content))) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thiếu nút X đóng dialog' };
    }
  },

  // 4. KHUYEN NGHI: 3 mode (View/Create/Edit) — có isReadonly flag
  threeModes: {
    level: 'warning',
    desc: 'Co logic 3 mode (View/Create/Edit) va isReadonly flag',
    check(content) {
      if (/isReadonly|isReadOnly|isView|viewOnly/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/mode\s*===?\s*['"]view/.test(content) || /mode\s*===?\s*['"]create/.test(content)) {
        return { pass: true, detail: 'OK (mode-based)' };
      }
      return { pass: false, detail: 'Nen co isReadonly flag cho view mode' };
    }
  },

  // 5. BAT BUOC: View mode hiển thị div/DmFieldValue (không input disabled)
  viewModeDisplay: {
    level: 'warning',
    desc: 'View mode hien thi DmFieldValue / DmTabFieldValue / <div> (khong input disabled)',
    check(content) {
      if (/DmFieldValue/.test(content) || /DmTabFieldValue/.test(content)) {
        return { pass: true, detail: 'OK (DmFormField pattern)' };
      }
      if (/isReadOnly|isReadonly|isView/.test(content)) {
        // PTDialog style: <div> thay <Input>
        if (/\{[^}]*\?\s*\(?\s*<div/.test(content) || /\{[^}]*\?\s*\(?\s*<span/.test(content)) {
          return { pass: true, detail: 'OK (div/span view mode)' };
        }
        return { pass: false, detail: 'Co the dung input disabled thay vi div view mode' };
      }
      return { pass: true, detail: 'N/A' };
    }
  },

  // 6. BAT BUOC: ValidationErrorDialog cho lỗi server
  validationErrorDialog: {
    level: 'error',
    desc: 'Dung ValidationErrorDialog cho server-side error',
    check(content) {
      if (/ValidationErrorDialog/.test(content) || /serverError/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thiếu ValidationErrorDialog cho lỗi server' };
    }
  },

  // 7. KHUYEN NGHI: Footer có pattern phù hợp
  footer: {
    level: 'warning',
    desc: 'Footer co nut Huy/Luu hoac DmDialogFooter',
    check(content) {
      if (/DmDialogFooter/.test(content)) {
        return { pass: true, detail: 'OK (DmDialogFooter)' };
      }
      if (/btn_huy/.test(content) && /btn_luu/.test(content)) {
        return { pass: true, detail: 'OK (custom footer)' };
      }
      return { pass: false, detail: 'Thiếu footer (Hủy + Lưu hoặc DmDialogFooter)' };
    }
  },

  // 8. BAT BUOC: data-qa trên ít nhất 2 field
  dataQaFields: {
    level: 'error',
    desc: 'Co data-qa attribute tren it nhat 2 field (i_*, sel_*, dt_*, chk_*, r_*)',
    check(content) {
      const matches = content.match(/data-qa\s*=\s*["'][^"']*["']/g) || [];
      const fieldQa = matches.filter(m => /data-qa\s*=\s*["'](i_|sel_|dt_|chk_|r_)/.test(m));
      if (fieldQa.length >= 2) {
        return { pass: true, detail: `OK (${fieldQa.length} field data-qa)` };
      }
      return { pass: false, detail: `Chỉ có ${fieldQa.length} field data-qa (cần >= 2)` };
    }
  },

  // 9. PATTERN: Phát hiện pattern (Danh Mục CRUD = DmFormField, Nghiệp Vụ = Label)
  patternDetection: {
    level: 'info',
    desc: 'Xac dinh pattern dialog (Danh Muc CRUD / Full-Screen Nghiep Vu)',
    check(content) {
      if (/DmFormField/.test(content)) {
        return { pass: true, detail: 'Pattern: Dialog Danh Mục CRUD (KHFormDialog)' };
      }
      if (/<Label/.test(content) && /SearchCombobox/.test(content)) {
        return { pass: true, detail: 'Pattern: Full-Screen Nghiệp Vụ (PTDialog)' };
      }
      return { pass: true, detail: 'Pattern: Khác / Custom' };
    }
  },

  // 10. KHUYEN NGHI: Validate onBlur (không phải onChange)
  validateOnBlur: {
    level: 'info',
    desc: 'Validate onBlur (khong validate onChange)',
    check(content) {
      if (/handleBlur/.test(content) || /onBlur\s*=\s*\{/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Nen validate onBlur thay vi onChange' };
    }
  },

  // 11. PATTERN A (Danh Mục): DmDialogFooter hoặc custom footer
  patternAFooter: {
    level: 'info',
    desc: '[Danh Muc] Dung DmDialogFooter hoac custom footer với Lưu & Thêm mới',
    check(content) {
      if (!/DmFormField/.test(content)) {
        return { pass: true, detail: 'N/A - khong phai pattern Danh Muc' };
      }
      if (/DmDialogFooter/.test(content) || (/btn_luu/.test(content) && /Thêm mới|Them moi/i.test(content))) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Pattern Danh Muc nen co Lưu & Thêm mới' };
    }
  },

  // 12. PATTERN B (Nghiệp Vụ): Tổng tiền footer hoặc post/unpost
  patternBFooter: {
    level: 'info',
    desc: '[Nghiep Vu] Footer co tong tien hoac Ghi so/Bo ghi',
    check(content) {
      if (!/SearchCombobox/.test(content) && !/<Label/.test(content)) {
        return { pass: true, detail: 'N/A - khong phai pattern Nghiep Vu' };
      }
      if (/formatCurrency|formatNumber|Tong tien|Ghi sổ|Ghi so/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Pattern Nghiep Vu nen co tong tien hoac Ghi so' };
    }
  },

  // 13. BAT BUOC: Input số dùng type='text' inputMode='numeric' (Pattern B)
  numberInput: {
    level: 'warning',
    desc: '[Nghiep Vu] Input so dung type="text" inputMode="numeric" (khong type="number")',
    check(content) {
      if (/DmFormField/.test(content)) {
        return { pass: true, detail: 'N/A - pattern Danh Muc' };
      }
      if (/inputMode\s*=\s*["']numeric["']/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/type\s*=\s*["']number["']/.test(content)) {
        return { pass: false, detail: 'Dang dung type="number" — nen dung type="text" inputMode="numeric"' };
      }
      return { pass: true, detail: 'N/A - khong co input so' };
    }
  },

  // 14. KHUYEN NGHI: Tabs (nếu có) dùng DmTabTrigger
  tabsTrigger: {
    level: 'info',
    desc: 'Tabs dung DmTabTrigger (pattern Danh Muc) hoac tab button (pattern Nghiep Vu)',
    check(content) {
      if (/DmTabTrigger/.test(content) || /tab_hach_toan/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (!/<Tab/.test(content) && !/tab/.test(content)) {
        return { pass: true, detail: 'N/A - khong co tabs' };
      }
      return { pass: false, detail: 'Nen dung DmTabTrigger cho tabs' };
    }
  },

  // 15. BAT BUOC: Hook riêng — dialog không gọi API trực tiếp
  hookSeparation: {
    level: 'error',
    desc: 'Dung hook riêng cho logic (useXxxDialogForm), khong goi API trong dialog',
    check(content) {
      if (/use\w+DialogForm|use\w+DlgForm/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thiếu hook form riêng (useXxxDialogForm)' };
    }
  },

  // 16. PATTERN A: Grid form (grid-cols-)
  gridForm: {
    level: 'info',
    desc: '[Danh Muc] Form dung grid (grid-cols-5 hoac grid-cols-3)',
    check(content) {
      if (!/DmFormField/.test(content)) {
        return { pass: true, detail: 'N/A - khong phai pattern Danh Muc' };
      }
      if (/grid-cols-\d/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Pattern Danh Muc nen dung grid-cols layout' };
    }
  },
};

// ============================================================
// HELPERS (giống check-master-page.cjs / check-dialog.cjs)
// ============================================================

function resolveFiles(inputs) {
  const files = [];
  for (const input of inputs) {
    if (fs.existsSync(input) && fs.statSync(input).isFile()) {
      files.push(path.resolve(input));
      continue;
    }
    if (fs.existsSync(input) && fs.statSync(input).isDirectory()) {
      walkDir(input, files);
      continue;
    }
    files.push(...resolveGlob(input));
  }
  return [...new Set(files)].filter(f => /\.tsx$/.test(f) && /(dialog|Dialog)/.test(f)).sort();
}

function walkDir(dir, result) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fp = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
      walkDir(fp, result);
    } else if (entry.isFile() && /\.tsx$/.test(entry.name)) {
      result.push(fp);
    }
  }
}

function resolveGlob(pattern) {
  const result = [];
  const baseDir = process.cwd();
  const parts = pattern.replace(/\\/g, '/').split('/');

  function matchGlob(currentDir, partIndex) {
    if (partIndex >= parts.length) {
      if (fs.existsSync(currentDir) && fs.statSync(currentDir).isFile()) {
        result.push(path.resolve(currentDir));
      }
      return;
    }
    const part = parts[partIndex];
    if (part === '**') {
      const nextPart = partIndex + 1;
      if (nextPart >= parts.length) { walkDir(currentDir, result); return; }
      const subPattern = parts.slice(nextPart).join('/');
      walkDirMatch(currentDir, subPattern, result);
      return;
    }
    if (!part.includes('*')) {
      const next = path.join(currentDir, part);
      if (fs.existsSync(next)) matchGlob(next, partIndex + 1);
      return;
    }
    if (fs.existsSync(currentDir) && fs.statSync(currentDir).isDirectory()) {
      const regex = new RegExp('^' + part.replace(/\*/g, '.*') + '$');
      for (const entry of fs.readdirSync(currentDir)) {
        if (regex.test(entry)) matchGlob(path.join(currentDir, entry), partIndex + 1);
      }
    }
  }

  function walkDirMatch(dir, subPattern, result) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, entry.name);
      if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
        walkDirMatch(fp, subPattern, result);
      } else if (entry.isFile()) {
        const rel = path.relative(baseDir, fp).replace(/\\/g, '/');
        if (new RegExp('^' + subPattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*') + '$').test(rel)) {
          result.push(path.resolve(fp));
        }
      }
    }
  }

  matchGlob(baseDir, 0);
  return result;
}

// ============================================================
// MAIN
// ============================================================

async function main() {
  const inputs = process.argv.slice(2);
  if (inputs.length === 0) {
    console.error('Usage: node check-dialog-new.cjs <file-or-glob> [...]');
    process.exit(1);
  }

  const files = resolveFiles(inputs);
  if (files.length === 0) {
    console.error('Không tìm thấy file dialog nào.');
    process.exit(1);
  }

  console.log(`🔍 Kiểm tra ${files.length} dialog(s) — 2 Pattern (Full-Screen + Danh Mục CRUD)...\n`);

  const results = [];
  let totalPassed = 0, totalFailed = 0, totalWarn = 0;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const relPath = path.relative(process.cwd(), file).replace(/\\/g, '/');
    const fileResults = [];

    for (const [name, check] of Object.entries(CHECKS)) {
      const result = check.check(content, file);
      fileResults.push({ check: name, level: check.level, desc: check.desc, ...result });
      if (!result.pass) {
        if (check.level === 'error') totalFailed++;
        else totalWarn++;
      } else {
        totalPassed++;
      }
    }

    results.push({ file: relPath, checks: fileResults });
  }

  for (const r of results) {
    console.log(`📄 ${r.file}`);
    // In pattern info
    const patternCheck = r.checks.find(c => c.check === 'patternDetection');
    if (patternCheck && patternCheck.pass) console.log(`   📦 ${patternCheck.detail}`);
    
    for (const c of r.checks) {
      if (c.pass) continue;
      const icon = c.level === 'error' ? '❌' : '⚠️';
      console.log(`   ${icon} [${c.level}] ${c.desc}`);
      console.log(`      → ${c.detail}`);
    }
    const failed = r.checks.filter(c => !c.pass);
    if (failed.length === 0) console.log('   ✅ Tất cả checks pass!');
    console.log('');
  }

  const allPassed = totalFailed === 0;
  console.log('═══════════════════════════════════════');
  console.log(`✅ Passed: ${totalPassed}  ❌ Errors: ${totalFailed}  ⚠️ Warnings: ${totalWarn}`);
  console.log(`📊 Tổng: ${totalPassed + totalFailed + totalWarn} checks / ${files.length} dialog(s)`);
  console.log(allPassed ? '🎉 TAT CA PASS!' : '⚠️ CO LOI CAN SUA');
  console.log('═══════════════════════════════════════');

  process.exit(allPassed ? 0 : 1);
}

main().catch(e => { console.error(e); process.exit(1); });
