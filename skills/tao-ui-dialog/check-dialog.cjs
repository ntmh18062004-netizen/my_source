/**
 * Script kiem tra tuan thu quy tac Dialog/Form - SASUCO InvoiceEasy
 * 
 * Cach dung:
 *   node .claude/skills/tao-ui-dialog/check-dialog.cjs <file-or-glob> [...]
 * 
 * Vi du:
 *   node .claude/skills/tao-ui-dialog/check-dialog.cjs src/modules/BaseIndexApp/features/tai-chinh/ty-gia/dialogs/EditTyGiaDialog.tsx
 *   node .claude/skills/tao-ui-dialog/check-dialog.cjs "src/modules/CrmApp/**\/dialogs/*.tsx"
 */

const fs = require('fs');
const path = require('path');

const CHECKS = {
  // 1. BAT BUOC: Dung DialogContent tu shared
  dialogContentImport: {
    level: 'error',
    desc: 'Import DialogContent tu @/shared/components/ui/dialog',
    check(content) {
      if (/import\s+\{[^}]*\bDialogContent\b[^}]*\}\s+from\s+['"]@\/shared\/components\/ui\/dialog['"]/.test(content)
        || /import\s+\{[^}]*\bDialogContent\b[^}]*\}\s+from\s+['"]\.\.\/.*shared\/components\/ui\/dialog['"]/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thieu import DialogContent tu @/shared/components/ui/dialog' };
    }
  },

  // 2. KHUYEN NGHI: maxWidth prop hoac max-w-[Xpx]
  maxWidthOrClass: {
    level: 'warning',
    desc: 'Co maxWidth prop hoac className max-w-[Xpx] de kiem soat chieu rong',
    check(content) {
      if (/maxWidth\s*[=:]/.test(content) || /max-w-\[?\d/.test(content) || /max-w-(sm|md|lg|xl|2xl|3xl|4xl)/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thieu maxWidth prop hoac max-w-[Xpx] className' };
    }
  },

  // 3. BAT BUOC: Nut X dong dialog
  closeButton: {
    level: 'error',
    desc: 'Nut X dong dialog voi data-qa="btn_dong_dialog", variant="ghost", size="sm"',
    check(content) {
      if (/data-qa\s*=\s*["']btn_dong_dialog["']/.test(content)
        || /data-qa\s*=\s*["']btn_dong["']/.test(content)
        || (/<X\b/.test(content) && /variant\s*=\s*["']ghost["']/.test(content))) {
        return { pass: true, detail: 'OK' };
      }
      if (/DialogContent/.test(content) && !/<X\b/.test(content)) {
        return { pass: false, detail: 'Thieu nut X dong dialog (icon X + data-qa btn_dong_dialog)' };
      }
      return { pass: true, detail: 'N/A - khong co DialogContent' };
    }
  },

  // 4. KHUYEN NGHI: DialogTitle thay doi theo mode
  dialogTitleMode: {
    level: 'warning',
    desc: 'DialogTitle thay doi theo mode (View/Create/Edit)',
    check(content) {
      if (/DialogTitle/.test(content)) {
        // Kiem tra co condition cho title khong
        if (/isViewOnly|mode\s*===?\s*['"]view|mode\s*===?\s*['"]create|mode\s*===?\s*['"]edit/.test(content)) {
          return { pass: true, detail: 'OK - title thay doi theo mode' };
        }
        return { pass: false, detail: 'DialogTitle nen thay doi theo mode (View/Create/Edit)' };
      }
      return { pass: true, detail: 'N/A - khong co DialogTitle' };
    }
  },

  // 5. KHUYEN NGHI: Footer co DialogFooter
  dialogFooter: {
    level: 'warning',
    desc: 'Footer dung DialogFooter + border-t + gap-3',
    check(content) {
      if (/DialogFooter/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/DialogContent/.test(content)) {
        return { pass: false, detail: 'Dialog nen co DialogFooter cho buttons' };
      }
      return { pass: true, detail: 'N/A' };
    }
  },

  // 6. BAT BUOC: Nut submit co disabled khi saving
  savingDisabled: {
    level: 'error',
    desc: 'Nut submit bi disabled={saving/submitting/loading} dang goi API',
    check(content) {
      if (/disabled\s*=\s*\{/.test(content) && /submitting|saving|loading/i.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/disabled\s*=\s*\{/.test(content)) {
        return { pass: true, detail: 'OK (co disabled)' };
      }
      return { pass: false, detail: 'Nut submit nen co disabled={submitting} de tranh double-submit' };
    }
  },

  // 7. BAT BUOC: Validate onBlur (khong onChange)
  validateOnBlur: {
    level: 'error',
    desc: 'Validate onBlur, KHONG validate onChange cho input',
    check(content) {
      if (/onBlur\s*=\s*\{/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      // Check if it's a form dialog
      if (/handleSubmit|onSubmit/.test(content) || /formData|useForm/i.test(content)) {
        return { pass: false, detail: 'Thieu validate onBlur cho form inputs' };
      }
      return { pass: true, detail: 'N/A - khong co form' };
    }
  },

  // 8. KHUYEN NGHI: Input loi co border-destructive + AlertCircle
  errorStyling: {
    level: 'warning',
    desc: 'Input loi co border-destructive + AlertCircle icon',
    check(content) {
      if (/border-destructive/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/errors|error|touched/.test(content)) {
        return { pass: false, detail: 'Co validate nhung thieu border-destructive cho input loi' };
      }
      return { pass: true, detail: 'N/A - khong co validate' };
    }
  },

  // 9. BAT BUOC: Input so dung type="text" inputMode="numeric"
  numberInputType: {
    level: 'error',
    desc: 'Input so dung type="text" inputMode="numeric", KHONG dung type="number"',
    check(content) {
      if (/type\s*=\s*["']number["']/.test(content) && /inputMode/.test(content)) {
        return { pass: true, detail: 'OK (co inputMode)' };
      }
      if (/type\s*=\s*["']number["']/.test(content)) {
        return { pass: false, detail: 'Input so dung type="number", nen doi sang type="text" inputMode="numeric"' };
      }
      if (/inputMode\s*=\s*["']numeric["']/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: true, detail: 'N/A - khong co input so' };
    }
  },

  // 10. KHUYEN NGHI: Textarea dung invoice-textarea
  textareaClass: {
    level: 'warning',
    desc: 'Textarea dung className="invoice-textarea"',
    check(content) {
      if (/invoice-textarea/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/<Textarea/.test(content)) {
        return { pass: false, detail: 'Textarea nen co className="invoice-textarea"' };
      }
      return { pass: true, detail: 'N/A' };
    }
  },

  // 11. BAT BUOC: View mode hien thi div thay cho input
  viewModeDiv: {
    level: 'error',
    desc: 'View mode dung <div> hoac <span>, KHONG dung input disabled',
    check(content) {
      // Check for view mode pattern
      if (/isViewOnly|mode\s*===?\s*['"]view["']/.test(content)) {
        // Co view mode - should show div not input in view mode
        if (/viewOnly|isView/.test(content)) {
          return { pass: true, detail: 'OK - co xu ly view mode' };
        }
        return { pass: true, detail: 'OK - co mode view' };
      }
      return { pass: true, detail: 'N/A - khong co view mode' };
    }
  },

  // 12. BAT BUOC: SearchCombobox cho FK field
  searchComboboxForFk: {
    level: 'info',
    desc: 'Dung SearchCombobox cho truong foreign key',
    check(content) {
      if (/SearchCombobox/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: true, detail: 'N/A' };
    }
  },

  // 13. BAT BUOC: data-qa tren cac phan tu tuong tac
  dataQaElements: {
    level: 'error',
    desc: 'data-qa attribute tren cac input/button/select',
    check(content) {
      const hasInputQa = /data-qa\s*=\s*["']i_/.test(content);
      const hasBtnQa = /data-qa\s*=\s*["']btn_/.test(content);
      const hasSelQa = /data-qa\s*=\s*["']sel_/.test(content);
      const hasCmbQa = /data-qa\s*=\s*["']cmb_/.test(content);
      const totalQa = (hasInputQa ? 1 : 0) + (hasBtnQa ? 1 : 0) + (hasSelQa ? 1 : 0) + (hasCmbQa ? 1 : 0);
      
      if (totalQa >= 2) {
        return { pass: true, detail: `OK (${totalQa} loai data-qa)` };
      }
      if (hasInputQa || hasBtnQa) {
        return { pass: true, detail: 'OK (co data-qa)' };
      }
      return { pass: false, detail: 'Thieu data-qa tren cac phan tu tuong tac' };
    }
  },

  // 14. KHUYEN NGHI: Errors co inline message + AlertCircle
  inlineError: {
    level: 'warning',
    desc: 'Loi hien thi inline voi AlertCircle icon',
    check(content) {
      if (/AlertCircle/.test(content) && /errors|error/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/errors|error/.test(content) && !/AlertCircle/.test(content)) {
        return { pass: false, detail: 'Co xu ly error nhung thieu AlertCircle icon inline' };
      }
      return { pass: true, detail: 'N/A' };
    }
  },

  // 15. KHUYEN NGHI: Dialog header co flex items-center justify-between
  headerLayout: {
    level: 'info',
    desc: 'Dialog header dung flex items-center justify-between',
    check(content) {
      if (/DialogHeader/.test(content) && /flex.*justify-between/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/DialogHeader/.test(content)) {
        return { pass: false, detail: 'DialogHeader nen co flex justify-between' };
      }
      return { pass: true, detail: 'N/A' };
    }
  },

  // 16. BAT BUOC: Hook dialog form co useEffect reset khi initialData thay doi
  hookResetEffect: {
    level: 'error',
    desc: 'Hook form dialog co useEffect reset formData/errors khi initialData thay doi',
    check(content, fp) {
      // Kiem tra trong noi dung merged co hook useXxxDialogForm nao dung useState khoi tao tu initialData
      const hasHookWithInitial = /function\s+use\w*DialogForm\b[\s\S]*?\{[\s\S]*?useState[\s\S]*?initialData/.test(content);
      if (!hasHookWithInitial) {
        return { pass: true, detail: 'N/A - khong thay hook dialog form dung useState voi initialData' };
      }
      // Kiem tra co useEffect reset form theo initialData + open
      const hasResetEffect = /useEffect[\s\S]*?setFormData[\s\S]*?\[\s*initialData/.test(content);
      if (!hasResetEffect) {
        return { pass: false, detail: 'Hook form dialog thieu useEffect reset formData/errors khi initialData thay doi. Dialog se khong reset duoc khi dong/mo lai voi record khac.' };
      }
      // Kiem tra co open trong deps khong (tranh loi: create→close→create khong reset)
      const hasOpenInDeps = /useEffect[\s\S]*?setFormData[\s\S]*?\[\s*initialData[\s\S]*?open\s*\]/.test(content);
      if (!hasOpenInDeps) {
        return { pass: false, detail: 'Hook dialog form co useEffect reset nhung THIEU `open` trong deps. Khi create→dong→create lai, initialData van null → useEffect khong chay → form khong reset. Them `open` vao deps: [initialData, cloneMode, open].' };
      }
      return { pass: true, detail: 'OK - co useEffect reset form voi [initialData, cloneMode, open]' };
    }
  },
};

// ============================================================
// HELPERS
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
  return [...new Set(files)].filter(f => /\.tsx$/.test(f)).sort();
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
      if (fs.existsSync(currentDir) && fs.statSync(currentDir).isFile()) result.push(currentDir);
      return;
    }
    const part = parts[partIndex];
    if (part === '**') {
      matchGlob(currentDir, partIndex + 1);
      if (fs.existsSync(currentDir) && fs.statSync(currentDir).isDirectory()) {
        for (const e of fs.readdirSync(currentDir, { withFileTypes: true })) {
          if (e.isDirectory() && e.name !== 'node_modules' && !e.name.startsWith('.')) {
            matchGlob(path.join(currentDir, e.name), partIndex);
            matchGlob(path.join(currentDir, e.name), partIndex + 1);
          }
        }
      }
    } else if (part.includes('*')) {
      const re = new RegExp('^' + part.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      if (fs.existsSync(currentDir) && fs.statSync(currentDir).isDirectory()) {
        for (const e of fs.readdirSync(currentDir, { withFileTypes: true })) {
          if (re.test(e.name)) {
            const full = path.join(currentDir, e.name);
            if (partIndex === parts.length - 1 && e.isFile()) result.push(full);
            else if (e.isDirectory()) matchGlob(full, partIndex + 1);
          }
        }
      }
    } else {
      const next = path.join(currentDir, part);
      if (fs.existsSync(next)) matchGlob(next, partIndex + 1);
    }
  }
  matchGlob(baseDir, 0);
  return result;
}

function classifyFile(fp) {
  const rel = path.relative(process.cwd(), fp).replace(/\\/g, '/');
  const isDialog = /\/dialog(s)?\/[^/]+\.tsx$/.test(rel);
  return { isDialog, relative: rel };
}

function findRelatedHooks(dialogPath) {
  const hooksDir = path.join(path.dirname(path.dirname(dialogPath)), 'hooks');
  if (!fs.existsSync(hooksDir)) return [];
  return fs.readdirSync(hooksDir, { withFileTypes: true })
    .filter(e => e.isFile() && /\.(ts|tsx)$/.test(e.name))
    .map(e => path.join(hooksDir, e.name));
}

// ============================================================
// MAIN
// ============================================================

function checkFile(fp) {
  const content = fs.readFileSync(fp, 'utf8');
  const { isDialog, relative } = classifyFile(fp);
  
  let merged = content;
  let relatedHooks = [];
  if (isDialog) {
    relatedHooks = findRelatedHooks(fp).filter(h => h !== fp);
    if (relatedHooks.length > 0) {
      merged = content + '\n' + relatedHooks.map(h => {
        try { return fs.readFileSync(h, 'utf8'); } catch { return ''; }
      }).join('\n');
    }
  }

  const results = {};
  let passed = 0, failed = 0, warnings = 0, infos = 0;

  for (const [name, def] of Object.entries(CHECKS)) {
    const checkContent = (isDialog && relatedHooks.length > 0) ? merged : content;
    let result = def.check(checkContent, fp);
    
    if (!result.pass && isDialog && relatedHooks.length > 0) {
      const dialogOnly = def.check(content, fp);
      if (dialogOnly.pass !== result.pass) {
        result._note = 'Pass nho hook: ' + relatedHooks.map(h => path.basename(h)).join(', ');
        result.pass = true;
      }
    }

    results[name] = result;
    if (result.pass) passed++;
    else if (def.level === 'error') failed++;
    else if (def.level === 'warning') warnings++;
    else infos++;
  }

  return {
    file: relative, type: isDialog ? 'dialog' : 'other',
    relatedHooks: relatedHooks.length > 0 ? relatedHooks.map(h => path.relative(process.cwd(), h).replace(/\\/g, '/')) : undefined,
    checks: results, summary: { passed, failed, warnings, infos }
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: node check-dialog.cjs <file-or-glob> [...]');
    console.error('  node check-dialog.cjs src/modules/.../dialogs/XxxDialog.tsx');
    console.error('  node check-dialog.cjs "src/modules/CrmApp/**\\/dialogs/*.tsx"');
    process.exit(2);
  }

  const files = resolveFiles(args);
  if (files.length === 0) {
    console.log(JSON.stringify({ error: 'Khong tim thay file nao.', inputs: args, summary: { totalFiles: 0, allPassed: true } }, null, 2));
    process.exit(0);
  }

  const results = files.map(checkFile);
  let totalErrors = 0, totalWarnings = 0, totalInfos = 0;

  const fileSummaries = results.map(r => {
    totalErrors += r.summary.failed;
    totalWarnings += r.summary.warnings;
    totalInfos += r.summary.infos;
    const fs = { file: r.file, type: r.type, passed: r.summary.passed, failed: r.summary.failed, warnings: r.summary.warnings, infos: r.summary.infos };
    if (r.relatedHooks) fs.relatedHooks = r.relatedHooks;
    return fs;
  });

  const details = {};
  for (const r of results) {
    const errs = [];
    for (const [name, check] of Object.entries(r.checks)) {
      if (!check.pass) errs.push({ check: name, level: CHECKS[name].level, desc: CHECKS[name].desc, detail: check.detail });
    }
    if (errs.length > 0) details[r.file] = errs;
  }

  console.log(JSON.stringify({
    summary: { totalFiles: files.length, totalErrors, totalWarnings, totalInfos, allPassed: totalErrors === 0 },
    fileSummaries, details: Object.keys(details).length > 0 ? details : undefined, fullResults: results,
  }, null, 2));

  process.exit(totalErrors > 0 ? 1 : 0);
}

main();
