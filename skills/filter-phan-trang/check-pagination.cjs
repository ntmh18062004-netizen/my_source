// ============================================================
// check-pagination.cjs — Kiểm tra quy tắc Filter & Phân Trang
// ============================================================
// 📋 Kiểm tra: 12 rules về PagingUtils, debounce, sessionStorage,
//              reset page khi filter, useEffect dependencies, ...
// 📤 Output:   JSON per-file + tổng hợp PASS/FAIL/WARNING
// 📊 Severity: HIGH — sai phân trang gây UX kém, API spam
// 💡 Example:  node check-pagination.cjs src/modules/CrmApp
//              node check-pagination.cjs pages/XxxPage.tsx
// ============================================================

/**
 * Script kiem tra tuan thu quy tac Filter & Phan Trang - SASUCO InvoiceEasy
 * 
 * Cach dung:
 *   node .claude/skills/filter-phan-trang/check-pagination.cjs <file-or-glob> [<file-or-glob>...]
 * 
 * Vi du:
 *   # Kiem tra 1 file page (tu dong tim hook cung feature)
 *   node .claude/skills/filter-phan-trang/check-pagination.cjs src/modules/CrmApp/features/marketing/web-form/pages/WebFormPage.tsx
 * 
 *   # Kiem tra ca feature (pages + hooks)
 *   node .claude/skills/filter-phan-trang/check-pagination.cjs "src/modules/CrmApp/features/marketing/web-form/**\/*.{ts,tsx}"
 * 
 *   # Kiem tra nhieu page
 *   node .claude/skills/filter-phan-trang/check-pagination.cjs "src/modules/CrmApp/**\/pages/*Page.tsx"
 * 
 * Output: JSON voi chi tiet tung file, tong hop pass/fail/warning.
 * Exit code: 0 neu tat ca pass, 1 neu co fail.
 */

const fs = require('fs');
const path = require('path');

// ============================================================
// CONFIG - Danh sach cac quy tac kiem tra
// ============================================================
const CHECKS = {
  // 1. BAT BUOC: Import PagingUtils hoac SimplePaging tu shared
  pagingUtilsImport: {
    level: 'error',
    desc: 'Import PagingUtils/SimplePaging tu @/shared/utils/PagingUtils',
    appliesTo: 'page',
    check(content, filePath) {
      // Match: import { PagingUtils } from '@/shared/utils/PagingUtils'
      // Match: import { PagingUtils } from '@/shared/utils' (barrel)
      // Match: import { PagingUtils } from '../../shared/utils'
      const hasImport = /import\s+\{[^}]*\b(PagingUtils|SimplePaging)\b[^}]*\}\s+from\s+['"]@\/shared\/utils(\/PagingUtils)?['"]/.test(content)
        || /import\s+\{[^}]*\b(PagingUtils|SimplePaging)\b[^}]*\}\s+from\s+['"]\.\.\/.*shared\/utils(\/PagingUtils)?['"]/.test(content);
      if (!hasImport) {
        return { pass: false, detail: 'Thieu import PagingUtils/SimplePaging tu @/shared/utils/PagingUtils' };
      }
      return { pass: true, detail: 'OK' };
    }
  },

  // 2. BAT BUOC: Khong import pagination tu thu vien ngoai
  noExternalPagination: {
    level: 'error',
    desc: 'Khong dung pagination tu thu vien ngoai (MUI, Ant Design, react-bootstrap...)',
    appliesTo: 'page',
    check(content) {
      const externalPatterns = [
        /from\s+['"]@mui\/material['"]/,
        /from\s+['"]antd['"]/,
        /from\s+['"]react-bootstrap['"]/,
        /import\s+\{[^}]*\bPagination\b[^}]*\}\s+from\s+['"](?!@\/shared)/,
      ];
      for (const p of externalPatterns) {
        if (p.test(content)) {
          return { pass: false, detail: 'Phat hien import Pagination tu thu vien ngoai (MUI/AntD/Bootstrap). Phai dung PagingUtils cua du an.' };
        }
      }
      return { pass: true, detail: 'OK' };
    }
  },

  // 3. BAT BUOC: Khong tu viet pagination UI thu cong
  noCustomPagination: {
    level: 'error',
    desc: 'Khong tu viet pagination UI (button Previous/Next thu cong)',
    appliesTo: 'page',
    check(content) {
      const customPattern = /<button[^>]*onClick\s*=\s*\{[^}]*setPage\b[^}]*\}[^>]*>/i;
      const customPattern2 = /onClick\s*=\s*\{[^}]*=>\s*setCurrentPage\s*\([^)]*\)[^}]*\}/i;
      if (customPattern.test(content) || customPattern2.test(content)) {
        return { pass: false, detail: 'Phat hien nut pagination thu cong. Phai dung <PagingUtils> component.' };
      }
      return { pass: true, detail: 'OK' };
    }
  },

  // 4. BAT BUOC: Dung getPageSizeFromStorage
  getPageSizeFromStorage: {
    level: 'warning',
    desc: 'Dung getPageSizeFromStorage() de khoi tao pageSize',
    appliesTo: 'all',
    check(content) {
      if (/getPageSizeFromStorage/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Khong tim thay getPageSizeFromStorage(). Nen dung de khoi tao pageSize tu localStorage.' };
    }
  },

  // 5. BAT BUOC: Dung useDebounce cho searchTerm
  useDebounceForSearch: {
    level: 'warning',
    desc: 'Dung useDebounce(searchTerm, 800) cho o tim kiem',
    appliesTo: 'all',
    check(content) {
      if (/useDebounce\s*\(/.test(content)) {
        const match = content.match(/useDebounce\s*\(\s*(\w+)\s*,\s*(\d+)\s*\)/);
        if (match) {
          const delay = parseInt(match[2], 10);
          if (delay === 800) {
            return { pass: true, detail: `OK (delay=${delay}ms)` };
          }
          return { pass: false, detail: `useDebounce co delay=${delay}ms, nen dung 800ms` };
        }
        return { pass: true, detail: 'OK (co useDebounce)' };
      }
      if (!/searchTerm|search|keyword/.test(content)) {
        return { pass: true, detail: 'N/A - khong co o tim kiem' };
      }
      return { pass: false, detail: 'Co o tim kiem nhung thieu useDebounce. Nen debounce 800ms de tranh goi API qua nhieu.' };
    }
  },

  // 6. BAT BUOC: Luu currentPage vao sessionStorage
  sessionStoragePage: {
    level: 'warning',
    desc: 'Luu currentPage vao sessionStorage de giu trang thai trang khi quay lai',
    appliesTo: 'all',
    check(content) {
      const hasStorage = /sessionStorage\.(setItem|getItem)\s*\([^)]*\b(page|currentPage|current_page)\b/i.test(content)
        || /STORAGE_KEY|PAGE_KEY|PAGE_STORAGE_KEY/.test(content)
        || /saveCurrentPageToStorage|getCurrentPageFromStorage|clearCurrentPageFromStorage/.test(content);
      if (hasStorage) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Khong tim thay sessionStorage cho currentPage. Nen luu de giu trang thai trang.' };
    }
  },

  // 7. BAT BUOC: Reset page ve 1 khi filter thay doi
  resetPageOnFilterChange: {
    level: 'error',
    desc: 'Reset page ve 1 khi filter thay doi (tru page/limit)',
    appliesTo: 'all',
    check(content) {
      const hasFilterReset = /setCurrentPage\s*\(\s*1\s*\)/.test(content)
        || /\.page\s*=\s*1/.test(content)
        || /page\s*:\s*1/.test(content)
        || /'page',\s*1/.test(content);
      const hasClearStorage = /clearCurrentPageFromStorage/.test(content);
      const hasSetFiltersPage1 = /setFilters\s*\([^)]*page\s*:\s*1[^)]*\)/.test(content);

      if (hasFilterReset || hasClearStorage || hasSetFiltersPage1) {
        return { pass: true, detail: 'OK - co reset page ve 1' };
      }
      return { pass: false, detail: 'Khong phat hien reset page ve 1 khi filter thay doi. Khi filter doi phai reset page=1.' };
    }
  },

  // 8. Khuyen nghi: Co nut Lam moi (Refresh)
  refreshButton: {
    level: 'info',
    desc: 'Co nut Lam moi (Refresh) voi icon RefreshCw',
    appliesTo: 'all',
    check(content) {
      if (/RefreshCw|Lam moi|lam moi|refresh/i.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Khong tim thay nut Lam moi. Nen them de user co the refresh du lieu.' };
    }
  },

  // 9. Khuyen nghi: Refresh co reset page ve 1 khong
  refreshResetsPage: {
    level: 'info',
    desc: 'Nut Refresh co reset page ve 1',
    appliesTo: 'all',
    check(content) {
      if (!/RefreshCw|Lam moi|lam moi|refresh/i.test(content)) {
        return { pass: true, detail: 'N/A - khong co nut Refresh' };
      }
      const refreshFunc = content.match(/const\s+(handleRefresh|onRefresh|refresh)\s*=[\s\S]{0,500}?}/i);
      if (refreshFunc) {
        const body = refreshFunc[0];
        if (/setCurrentPage\s*\(\s*1\s*\)/.test(body) || /page\s*:\s*1/.test(body)) {
          return { pass: true, detail: 'OK - refresh co reset page ve 1' };
        }
      }
      if (/refresh.*page.*1|page.*1.*refresh/i.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      return { pass: false, detail: 'Nut Refresh nen reset page ve 1 khi lam moi.' };
    }
  },

  // 10. BAT BUOC: useEffect dung debounced value, KHONG dung raw searchTerm
  debouncedInUseEffect: {
    level: 'error',
    desc: 'useEffect dependency dung debouncedSearchTerm, khong dung filters.searchTerm truc tiep',
    appliesTo: 'all',
    check(content) {
      const useEffects = content.match(/useEffect\s*\(\s*\(\)\s*=>\s*\{[\s\S]*?\},\s*\[([\s\S]*?)\]\s*\)/g);
      if (!useEffects) {
        return { pass: true, detail: 'N/A - khong co useEffect' };
      }

      let hasIssue = false;
      for (const eff of useEffects) {
        const deps = eff.match(/,\s*\[([\s\S]*?)\]\s*\)/);
        if (deps) {
          const depStr = deps[1];
          if (/\bsearchTerm\b|\bsearch\b/.test(depStr) && !/\bdebounced/i.test(depStr)) {
            hasIssue = true;
          }
        }
      }
      if (hasIssue) {
        return { pass: false, detail: 'useEffect dependency dang dung raw searchTerm/search thay vi debouncedSearchTerm. Se gay goi API qua nhieu.' };
      }
      return { pass: true, detail: 'OK' };
    }
  },

  // 11. Khuyen nghi: pageSize luu vao localStorage (qua PagingUtils)
  pageSizeLocalStorage: {
    level: 'info',
    desc: 'Page size duoc luu vao localStorage (PagingUtils tu xu ly)',
    appliesTo: 'all',
    check(content) {
      if (/localStorage\.(setItem|getItem)\s*\([^)]*page.?size/i.test(content)
        || /getPageSizeFromStorage/.test(content)
        || /app_page_size/.test(content)) {
        return { pass: true, detail: 'OK' };
      }
      if (/PagingUtils/.test(content)) {
        return { pass: true, detail: 'OK - PagingUtils tu quan ly localStorage' };
      }
      return { pass: false, detail: 'Khong tim thay localStorage cho pageSize. Nen dung getPageSizeFromStorage().' };
    }
  },

  // 12. Page size options chuan
  pageSizeOptions: {
    level: 'info',
    desc: 'Page size options la [10, 20, 50, 100]',
    appliesTo: 'all',
    check(content) {
      const match = content.match(/pageSizeOptions\s*[=:]\s*\[([^\]]*)\]/);
      if (match) {
        const opts = match[1].split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n));
        const standard = [10, 20, 50, 100];
        const allMatch = opts.length === standard.length && opts.every((v, i) => v === standard[i]);
        if (!allMatch) {
          return { pass: false, detail: `Options hien tai: [${opts}], chuan: [${standard}]` };
        }
      }
      return { pass: true, detail: 'OK' };
    }
  },
};

// ============================================================
// HELPERS
// ============================================================

/**
 * Lay danh sach file tu glob pattern hoac duong dan
 */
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
    
    const globFiles = resolveGlob(input);
    files.push(...globFiles);
  }
  
  return [...new Set(files)]
    .filter(f => /\.(ts|tsx)$/.test(f))
    .sort();
}

function walkDir(dir, result) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
      walkDir(fullPath, result);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      result.push(fullPath);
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
        result.push(currentDir);
      }
      return;
    }
    
    const part = parts[partIndex];
    
    if (part === '**') {
      matchGlob(currentDir, partIndex + 1);
      if (fs.existsSync(currentDir) && fs.statSync(currentDir).isDirectory()) {
        const sub = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of sub) {
          if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
            matchGlob(path.join(currentDir, entry.name), partIndex);
            matchGlob(path.join(currentDir, entry.name), partIndex + 1);
          }
        }
      }
    } else if (part.includes('*')) {
      const regex = new RegExp('^' + part.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      if (fs.existsSync(currentDir) && fs.statSync(currentDir).isDirectory()) {
        const sub = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of sub) {
          if (regex.test(entry.name)) {
            const full = path.join(currentDir, entry.name);
            if (partIndex === parts.length - 1 && entry.isFile()) {
              result.push(full);
            } else if (entry.isDirectory()) {
              matchGlob(full, partIndex + 1);
            }
          }
        }
      }
    } else {
      const next = path.join(currentDir, part);
      if (fs.existsSync(next)) {
        matchGlob(next, partIndex + 1);
      }
    }
  }
  
  matchGlob(baseDir, 0);
  return result;
}

/**
 * Tu dong tim cac hook file lien quan trong cung feature
 * Tu pages/XxxPage.tsx -> tim hooks/useXxx*.ts
 */
function findRelatedHooks(pageFilePath) {
  const dir = path.dirname(pageFilePath);
  const parentDir = path.dirname(dir); // len 1 cap: tu pages/ -> feature/
  const hooksDir = path.join(parentDir, 'hooks');
  
  if (!fs.existsSync(hooksDir)) return [];
  
  const entries = fs.readdirSync(hooksDir, { withFileTypes: true });
  
  return entries
    .filter(e => e.isFile() && /\.(ts|tsx)$/.test(e.name))
    .map(e => path.join(hooksDir, e.name));
}

/**
 * Phan loai file: page (.tsx trong pages/) hay hook (.ts trong hooks/)
 */
function classifyFile(filePath) {
  const relative = path.relative(process.cwd(), filePath).replace(/\\/g, '/');
  const isPage = /\/pages\/[^/]+\.tsx$/.test(relative);
  const isHook = /\/hooks\/[^/]+\.tsx?$/.test(relative);
  const isService = /\/services\/[^/]+\.ts$/.test(relative);
  return { isPage, isHook, isService, relative };
}

// ============================================================
// MAIN LOGIC
// ============================================================

/**
 * Kiem tra 1 file (page co the tu dong include hooks)
 */
function checkFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const { isPage, isHook, isService, relative } = classifyFile(filePath);
  
  // Voi page file, tu dong tim hook cung feature de merge kiem tra
  let mergedContent = content;
  let relatedHooks = [];
  
  if (isPage) {
    relatedHooks = findRelatedHooks(filePath).filter(h => h !== filePath);
    if (relatedHooks.length > 0) {
      const hookContents = relatedHooks.map(h => {
        try { return fs.readFileSync(h, 'utf8'); }
        catch { return ''; }
      });
      mergedContent = content + '\n' + hookContents.join('\n');
    }
  }
  
  const results = {};
  let passed = 0;
  let failed = 0;
  let warnings = 0;
  let infos = 0;

  for (const [checkName, checkDef] of Object.entries(CHECKS)) {
    // Loc check chi ap dung cho page hoac all
    if (checkDef.appliesTo === 'page' && !isPage) {
      results[checkName] = { pass: true, detail: 'N/A - khong phai page file', skipped: true };
      continue;
    }
    
    // Dung mergedContent de check (bao gom ca hook neu la page)
    const checkContent = (isPage && relatedHooks.length > 0) ? mergedContent : content;
    const result = checkDef.check(checkContent, filePath);
    
    // Neu check fail voi page nhung hook pass, ghi chu
    if (!result.pass && isPage && relatedHooks.length > 0) {
      const hookOnlyResult = checkDef.check(content, filePath);
      if (hookOnlyResult.pass !== result.pass) {
        result._note = 'Pass nho hook: ' + relatedHooks.map(h => path.basename(h)).join(', ');
        result.pass = true;
      }
    }
    
    results[checkName] = result;
    
    if (result.skipped) continue;
    
    if (result.pass) {
      passed++;
    } else {
      if (checkDef.level === 'error') failed++;
      else if (checkDef.level === 'warning') warnings++;
      else infos++;
    }
  }

  const hookInfo = relatedHooks.length > 0 
    ? relatedHooks.map(h => path.relative(process.cwd(), h).replace(/\\/g, '/'))
    : undefined;

  return {
    file: relative,
    type: isPage ? 'page' : isHook ? 'hook' : isService ? 'service' : 'other',
    relatedHooks: hookInfo,
    checks: results,
    summary: { passed, failed, warnings, infos }
  };
}

function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.error('Usage: node check-pagination.cjs <file-or-glob> [<file-or-glob>...]');
    console.error('');
    console.error('Examples:');
    console.error('  node check-pagination.cjs src/modules/.../pages/XxxPage.tsx');
    console.error('  node check-pagination.cjs "src/modules/CrmApp/**\\/pages/*Page.tsx"');
    console.error('  node check-pagination.cjs "src/modules/.../feature/**\\/*.{ts,tsx}"');
    console.error('');
    console.error('Features:');
    console.error('  - Tu dong tim hook cung feature khi kiem tra page');
    console.error('  - Output JSON, exit code 1 neu co loi');
    process.exit(2);
  }

  const files = resolveFiles(args);
  
  if (files.length === 0) {
    console.log(JSON.stringify({
      error: 'Khong tim thay file nao khop voi pattern.',
      inputs: args,
      files: [],
      summary: { totalFiles: 0, allPassed: true, totalErrors: 0, totalWarnings: 0, totalInfos: 0 }
    }, null, 2));
    process.exit(0);
  }

  const results = files.map(f => checkFile(f));
  
  // Tong hop
  let totalErrors = 0;
  let totalWarnings = 0;
  let totalInfos = 0;
  
  const fileSummaries = results.map(r => {
    totalErrors += r.summary.failed;
    totalWarnings += r.summary.warnings;
    totalInfos += r.summary.infos;
    const fs = {
      file: r.file,
      type: r.type,
      passed: r.summary.passed,
      failed: r.summary.failed,
      warnings: r.summary.warnings,
      infos: r.summary.infos,
    };
    if (r.relatedHooks) fs.relatedHooks = r.relatedHooks;
    return fs;
  });

  // Liet ke chi tiet cac loi
  const details = {};
  for (const r of results) {
    const fileErrors = [];
    for (const [name, check] of Object.entries(r.checks)) {
      if (!check.pass && !check.skipped) {
        fileErrors.push({
          check: name,
          level: CHECKS[name].level,
          desc: CHECKS[name].desc,
          detail: check.detail,
        });
      }
    }
    if (fileErrors.length > 0) {
      details[r.file] = fileErrors;
    }
  }

  const output = {
    summary: {
      totalFiles: files.length,
      totalErrors,
      totalWarnings,
      totalInfos,
      allPassed: totalErrors === 0,
    },
    fileSummaries,
    details: Object.keys(details).length > 0 ? details : undefined,
    fullResults: results,
  };

  console.log(JSON.stringify(output, null, 2));
  
  process.exit(totalErrors > 0 ? 1 : 0);
}

main();
