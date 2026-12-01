/**
 * Script kiem tra tuan thu quy tac Master Page - SASUCO InvoiceEasy
 * 
 * Cach dung:
 *   node .claude/skills/tao-ui-master-page/check-master-page.cjs <file-or-glob> [...]
 * 
 * Vi du:
 *   node .claude/skills/tao-ui-master-page/check-master-page.cjs src/modules/partner/.../pages/SubUserPage.tsx
 *   node .claude/skills/tao-ui-master-page/check-master-page.cjs "src/modules/CrmApp/**\/pages/*Page.tsx"
 */

const fs = require('fs');
const path = require('path');

const CHECKS = {
  // 1. BAT BUOC: Import PagingUtils
  pagingUtilsImport: {
    level: 'error',
    desc: 'Import PagingUtils tu @/shared/utils',
    check(content) {
      if (/import\s+\{[^}]*\bPagingUtils\b[^}]*\}\s+from\s+['"]@\/shared\/utils/.test(content)
        || /import\s+\{[^}]*\bPagingUtils\b[^}]*\}\s+from\s+['"]\.\.\/.*shared\/utils/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thieu import PagingUtils' };
    }
  },

  // 2. BAT BUOC: Header co flex-col sm:flex-row sm:justify-between (responsive)
  headerLayout: {
    level: 'warning',
    desc: 'Header dung flex-col sm:flex-row sm:justify-between gap-3',
    check(content) {
      if (/flex-col\s+sm:flex-row/.test(content) && /sm:justify-between/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      // Flexible: accept flex + justify-between alone
      if (/flex\s.*justify-between/.test(content)) {
        return { pass: true, detail: 'OK (co flex justify-between)' };
      }
      return { pass: false, detail: 'Header nen dung flex-col sm:flex-row sm:justify-between' };
    }
  },

  // 3. KHUYEN NGHI: Nut Lam moi voi RefreshCw + animate-spin
  refreshButton: {
    level: 'info',
    desc: 'Co nut Lam moi voi RefreshCw + animate-spin khi loading',
    check(content) {
      if (/RefreshCw/.test(content) && /animate-spin/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/RefreshCw/.test(content)) {
        return { pass: false, detail: 'Co RefreshCw nhung thieu animate-spin khi loading' };
      }
      return { pass: false, detail: 'Thieu nut Lam moi (RefreshCw)' };
    }
  },

  // 4. KHUYEN NGHI: Nut Them moi
  createButton: {
    level: 'info',
    desc: 'Co nut Them moi (neu page ho tro CRUD)',
    check(content) {
      if (/Plus/.test(content) && /btn_them_moi|Them moi|Add/i.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      // Co the la page read-only
      if (!/Them|Create|create|Add/.test(content)) {
        return { pass: true, detail: 'N/A - co the la page read-only' };
      }
      return { pass: false, detail: 'Co the thieu nut Them moi' };
    }
  },

  // 5. BAT BUOC: Table trong overflow-x-auto
  tableOverflow: {
    level: 'error',
    desc: 'Table duoc boc trong div overflow-x-auto',
    check(content) {
      if (/overflow-x-auto/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thieu overflow-x-auto bao boc table' };
    }
  },

  // 6. BAT BUOC: Table header bg-[#f8f9fa]
  tableHeaderBg: {
    level: 'warning',
    desc: 'TableHeader co bg-[#f8f9fa]',
    check(content) {
      if (/bg-\[#f8f9fa\]/.test(content) || /bg-gray-50/.test(content) || /bg-gray-100/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'TableHeader nen co background #f8f9fa' };
    }
  },

  // 7. BAT BUOC: Row hover
  tableRowHover: {
    level: 'warning',
    desc: 'TableRow co hover:bg-gray-50',
    check(content) {
      if (/hover:bg-gray-50/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'TableRow nen co hover:bg-gray-50' };
    }
  },

  // 8. BAT BUOC: Cot Thao tac co dung thu tu Xem -> Sua -> Nhan ban -> Xoa
  actionColumnOrder: {
    level: 'error',
    desc: 'Cot Thao tac dung thu tu: Xem(Eye) -> Sua(Pencil) -> Nhan ban(Copy) -> Xoa(Trash2)',
    check(content) {
      // Tim cac icon trong cot thao tac
      const icons = [];
      const iconPattern = /<(Eye|Pencil|Copy|Trash2)\b/g;
      let m;
      while ((m = iconPattern.exec(content)) !== null) {
        icons.push(m[1]);
      }
      
      if (icons.length === 0) {
        return { pass: true, detail: 'N/A - khong tim thay action icons' };
      }
      
      // Kiem tra thu tu tuong doi
      const idx = { Eye: 0, Pencil: 1, Copy: 2, Trash2: 3 };
      let lastIdx = -1;
      let orderOk = true;
      for (const icon of icons) {
        if (idx[icon] !== undefined) {
          if (idx[icon] < lastIdx) { orderOk = false; break; }
          lastIdx = idx[icon];
        }
      }
      
      if (!orderOk) {
        // Thu hep kiem tra: chi bao loi neu co ca Eye va Trash2 ma sai thu tu
        if (icons.includes('Eye') && icons.includes('Trash2')) {
          const eyePos = content.indexOf('<Eye');
          const trashPos = content.lastIndexOf('<Trash2');
          if (eyePos < trashPos) {
            return { pass: true, detail: 'OK' };
          }
          return { pass: false, detail: 'Sai thu tu icon: Eye -> Pencil -> Copy -> Trash2' };
        }
      }
      return { pass: true, detail: 'OK' };
    }
  },

  // 9. BAT BUOC: Dung dung icon class (icon-primary, icon-warning, icon-danger, icon-success)
  actionIconClasses: {
    level: 'warning',
    desc: 'Action icons dung dung class: Eye=icon-primary, Pencil=icon-warning, Copy=icon-success, Trash2=icon-danger',
    check(content) {
      const classCheck = [
        { icon: 'Eye', cls: 'icon-primary', re: /<Eye[^>]*className\s*=\s*["'][^"']*icon-primary[^"']*["']/ },
        { icon: 'Pencil', cls: 'icon-warning', re: /<Pencil[^>]*className\s*=\s*["'][^"']*icon-warning[^"']*["']/ },
        { icon: 'Trash2', cls: 'icon-danger', re: /<Trash2[^>]*className\s*=\s*["'][^"']*icon-danger[^"']*["']/ },
      ];
      
      const issues = [];
      for (const c of classCheck) {
        if (content.includes(`<${c.icon}`) && !c.re.test(content)) {
          issues.push(`${c.icon} thieu ${c.cls}`);
        }
      }
      
      if (issues.length > 0) {
        return { pass: false, detail: issues.join('; ') };
      }
      return { pass: true, detail: 'OK' };
    }
  },

  // 10. BAT BUOC: Xoa phai dung ConfirmDialog
  confirmDialogForDelete: {
    level: 'error',
    desc: 'Xoa dung ConfirmDialog, khong goi API truc tiep',
    check(content) {
      const hasConfirmDialog = /ConfirmDialog/.test(content);
      const hasDeleteAction = /Trash2|btn_xoa|xoa|Xoa|delete/i.test(content);
      
      if (!hasDeleteAction) {
        return { pass: true, detail: 'N/A - khong co chuc nang xoa' };
      }
      if (hasConfirmDialog) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Co chuc nang Xoa nhung thieu ConfirmDialog de xac nhan' };
    }
  },

  // 11. BAT BUOC: data-qa tren cac button
  dataQaButtons: {
    level: 'error',
    desc: 'data-qa attribute tren cac button (btn_lam_moi, btn_them_moi, btn_xem_, btn_sua_, btn_xoa_)',
    check(content) {
      const hasBtnQa = /data-qa\s*=\s*["'][^"']*btn_/.test(content);
      if (hasBtnQa) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Thieu data-qa tren buttons' };
    }
  },

  // 12. KHUYEN NGHI: Co PageLoader hoac loading state
  loadingState: {
    level: 'info',
    desc: 'Co xu ly loading state (PageLoader hoac "Dang tai...")',
    check(content) {
      if (/PageLoader|loading|isLoading|Dang tai|Loading/i.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Nen co loading state' };
    }
  },

  // 13. KHUYEN NGHI: Co empty state
  emptyState: {
    level: 'info',
    desc: 'Co xu ly empty state khi khong co du lieu',
    check(content) {
      if (/length\s*===\s*0|\.length\s*<\s*1|Khong co du lieu|Empty|empty/i.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (!/<Table|<table/i.test(content)) {
        return { pass: true, detail: 'N/A - khong co table' };
      }
      return { pass: false, detail: 'Nen co empty state khi khong co du lieu' };
    }
  },

  // 14. KHUYEN NGHI: PagingUtils nam sau table
  paginationPosition: {
    level: 'info',
    desc: 'PagingUtils nam sau Table (dung vi tri)',
    check(content) {
      const tableEnd = content.lastIndexOf('</Table>');
      const tableEnd2 = content.lastIndexOf('</table>');
      const paginationStart = content.indexOf('<PagingUtils');
      
      if (paginationStart === -1) {
        return { pass: true, detail: 'N/A - khong co PagingUtils' };
      }
      
      const realTableEnd = Math.max(tableEnd, tableEnd2);
      if (realTableEnd === -1 || paginationStart > realTableEnd) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'PagingUtils nen nam sau Table' };
    }
  },

  // 15. KHUYEN NGHI: Page size options chuan
  pageSizeStandard: {
    level: 'info',
    desc: 'PagingUtils co pageSizeOptions={[10, 20, 50, 100]}',
    check(content) {
      if (!/<PagingUtils/.test(content)) {
        return { pass: true, detail: 'N/A - khong co PagingUtils' };
      }
      if (/pageSizeOptions\s*=\s*\{\s*\[\s*10\s*,\s*20\s*,\s*50\s*,\s*100\s*\]/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'PagingUtils nen co pageSizeOptions={[10, 20, 50, 100]}' };
    }
  },

  // 16. BAT BUOC: PAGE_ID + PAGE_FEATURES cho so do du an
  pageFeaturesMetadata: {
    level: 'error',
    desc: 'Co khai bao PAGE_ID + PAGE_FEATURES (bat buoc de export menu permission)',
    check(content, filePath) {
      // Chi ap dung cho file trong thu muc pages/
      if (!/\/pages\//.test(filePath.replace(/\\/g, '/'))) {
        return { pass: true, detail: 'N/A - khong phai page' };
      }

      const pageIdMatch = content.match(/export\s+const\s+PAGE_ID\s*=\s*['"]([^'"]+)['"]/);
      const featuresMatch = content.match(/export\s+const\s+PAGE_FEATURES\s*=\s*\[/);

      if (!pageIdMatch) {
        return { pass: false, detail: 'THIEU export const PAGE_ID = \'page-id\'' };
      }
      if (!featuresMatch) {
        return { pass: false, detail: 'THIEU export const PAGE_FEATURES = [...]' };
      }

      // Kiem tra PAGE_FEATURES khong rong
      const featContent = content.match(/export\s+const\s+PAGE_FEATURES\s*=\s*\[([\s\S]*?)\r?\n\]/);
      if (featContent) {
        const featRegex = /\{\s*label:\s*['"]([^'"]+)['"]\s*,\s*code:\s*['"]([^'"]+)['"]\s*\}/g;
        const features = [];
        let fm;
        while ((fm = featRegex.exec(featContent[1])) !== null) {
          features.push({ label: fm[1], code: fm[2] });
        }
        if (features.length === 0) {
          return { pass: false, detail: 'PAGE_FEATURES rong - can khai bao it nhat 1 feature' };
        }
      }

      return { pass: true, detail: `OK (PAGE_ID='${pageIdMatch[1]}')` };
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
  return { isPage: /\/pages\/[^/]+\.tsx$/.test(rel), relative: rel };
}

function findRelatedHooks(pagePath) {
  const hooksDir = path.join(path.dirname(path.dirname(pagePath)), 'hooks');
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
  const { isPage, relative } = classifyFile(fp);
  
  // Merge hook content
  let merged = content;
  let relatedHooks = [];
  if (isPage) {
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
    const checkContent = (isPage && relatedHooks.length > 0) ? merged : content;
    let result = def.check(checkContent, fp);
    
    // Neu check fail tren page nhung hook pass
    if (!result.pass && isPage && relatedHooks.length > 0) {
      const pageOnly = def.check(content, fp);
      if (pageOnly.pass !== result.pass) {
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
    file: relative,
    type: isPage ? 'page' : 'other',
    relatedHooks: relatedHooks.length > 0 ? relatedHooks.map(h => path.relative(process.cwd(), h).replace(/\\/g, '/')) : undefined,
    checks: results,
    summary: { passed, failed, warnings, infos }
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: node check-master-page.cjs <file-or-glob> [...]');
    console.error('Examples:');
    console.error('  node check-master-page.cjs src/modules/.../pages/XxxPage.tsx');
    console.error('  node check-master-page.cjs "src/modules/CrmApp/**\\/pages/*Page.tsx"');
    process.exit(2);
  }

  const files = resolveFiles(args);
  if (files.length === 0) {
    console.log(JSON.stringify({ error: 'Khong tim thay file nao.', inputs: args, summary: { totalFiles: 0, allPassed: true, totalErrors: 0 } }, null, 2));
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
    fileSummaries,
    details: Object.keys(details).length > 0 ? details : undefined,
    fullResults: results,
  }, null, 2));

  process.exit(totalErrors > 0 ? 1 : 0);
}

main();
