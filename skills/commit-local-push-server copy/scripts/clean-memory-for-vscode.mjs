/**
 * clean-memory-for-vscode.mjs
 *
 * Dọn dẹp process không cần thiết, giải phóng RAM trước commit/push.
 *
 * 3 nhóm:
 *   1. Zombie powershell.exe  — terminal của cửa sổ VS Code cũ
 *   2. WebView2 thừa         — Widgets, M365Copilot, SearchHost, Explorer
 *   3. WebView2 VS Code       — Copilot Chat (--all, VS Code tự restart)
 *
 * Cách dùng:
 *   node clean-memory-for-vscode.mjs              # an toàn
 *   node clean-memory-for-vscode.mjs --all        # kill cả WebView2 VS Code
 */

import { execSync } from 'node:child_process';
import { ppid } from 'node:process';

const KILL_VSCODE_WEBVIEW = process.argv.includes('--all');

// ============================================================
// Gọi PowerShell, stdout only
// ============================================================
function ps(script) {
  return execSync(`powershell -NoProfile -Command "${script.replace(/"/g, '\\"')}"`, {
    encoding: 'utf-8',
    timeout: 10000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

// Gọi taskkill (nhanh, tránh timeout PowerShell)
function taskkill(imagename, filter) {
  const opt = filter ? `/FI "${filter}"` : '';
  try {
    return execSync(`taskkill /F /IM ${imagename} ${opt} 2>nul`, {
      encoding: 'utf-8', timeout: 5000, windowsHide: true,
    }).trim();
  } catch { return ''; }
}

// ============================================================
// B1: Tìm Code.exe chính
// ============================================================
function findMainCodePid() {
  try {
    const pid = parseInt(ps(
      `(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -eq ${ppid} }).ParentProcessId`
    ), 10);
    if (pid > 0) return pid;
  } catch { /* fallback */ }
  try {
    const pid = parseInt(ps(
      `(Get-Process Code -EA 0 | Where-Object { $_.MainWindowTitle -and $_.StartTime } | Sort StartTime | Select -First 1).Id`
    ), 10);
    if (pid > 0) return pid;
  } catch { return 0; }
  return 0;
}

// ============================================================
// B2: Dọn zombie powershell
// ============================================================
function cleanPowershell(codePid) {
  console.log('\n[1/3] Zombie powershell.exe');

  const before = parseInt(ps(`@(Get-Process powershell -EA 0).Count`)) || 0;
  const keeper = parseInt(ps(
    `@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.ParentProcessId -eq ${codePid} }).Count`
  )) || 0;
  const zombies = before - keeper;
  console.log(`  Truoc: ${before} ps (${keeper} that, ${zombies} zombie)`);

  if (zombies === 0) { console.log('  ✅ Khong co zombie.'); return 0; }

  // Kill zombie: dùng Stop-Process theo PID (chính xác hơn taskkill)
  const zombiePids = ps(
    `(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.ParentProcessId -ne ${codePid} }).ProcessId -join ','`
  );
  if (zombiePids) {
    try {
      ps(`Stop-Process -Id ${zombiePids} -Force -ErrorAction SilentlyContinue`);
    } catch { /* một số không kill được */ }
  }

  const after = parseInt(ps(`@(Get-Process powershell -EA 0).Count`)) || 0;
  const afterKeeper = parseInt(ps(
    `@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.ParentProcessId -eq ${codePid} }).Count`
  )) || 0;
  const afterZ = after - afterKeeper;
  const freed = Math.max(0, before - after);
  console.log(`  Sau:   ${after} ps (${afterZ} zombie). ~${freed * 30}MB freed`);
  return freed * 30;
}

// ============================================================
// B3: Dọn WebView2 thừa (Widgets, M365Copilot, SearchHost, Explorer)
// ============================================================
function cleanWebView2() {
  console.log('\n[2/3] WebView2 khong can thiet');

  // Lấy root msedgewebview2: parent KHÔNG phải msedgewebview2
  let roots;
  try {
    const raw = ps(
      `$wv2ids = @((Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedgewebview2.exe' }).ProcessId); $wv2 = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedgewebview2.exe' -and $_.ParentProcessId -notin $wv2ids }; foreach ($p in $wv2) { $pn = try { (Get-Process -Id $p.ParentProcessId -EA 0).ProcessName } catch { 'dead' }; '{0}|{1}|{2}' -f $p.ProcessId, $pn, [math]::Round($p.WorkingSetSize/1MB,0) }`
    );
    roots = raw ? raw.split('\n').filter(Boolean).map(line => {
      const [pid, parent, ram] = line.split('|');
      return { pid: parseInt(pid), parent: parent || 'dead', ram: parseInt(ram) || 0 };
    }) : [];
  } catch { console.warn('  Loi query WebView2.'); return 0; }

  if (roots.length === 0) { console.log('  ✅ Khong co WebView2 root.'); return 0; }

  // Phân loại (case-insensitive)
  const toKill = [];
  for (const r of roots) {
    const lower = r.parent.toLowerCase();
    const labels = {
      'widgets':     { tag: '🟢', desc: 'Windows Widgets' },
      'm365copilot': { tag: '🟢', desc: 'M365 Copilot' },
      'searchhost':  { tag: '🟡', desc: 'Windows Search' },
      'explorer':    { tag: '🟠', desc: 'Explorer/Edge' },
      'dead':        { tag: '🟠', desc: 'orphan' },
    };
    const info = labels[lower] || { tag: '⚪', desc: r.parent };
    console.log(`  ${info.tag} PID=${r.pid} parent=${r.parent} ~${r.ram}MB — ${info.desc}`);
    if (labels[lower]) toKill.push(r);
  }

  if (toKill.length === 0) { console.log('  ✅ Khong co WebView2 thua.'); return 0; }

  // Kill từng root
  let killed = 0;
  let freed = 0;
  for (const r of toKill) {
    const out = taskkill('msedgewebview2.exe', `PID eq ${r.pid}`);
    if (out.includes('SUCCESS')) { killed++; freed += r.ram; }
  }
  console.log(`  ✅ Da kill ${killed} root (+children). ~${freed}MB`);
  return freed;
}

// ============================================================
// B4: Kill WebView2 VS Code (--all)
// ============================================================
function cleanVSCodeWebView() {
  if (!KILL_VSCODE_WEBVIEW) return 0;
  console.log('\n[3/3] WebView2 VS Code (--all)');

  const out = taskkill('msedge.exe');
  if (out.includes('SUCCESS')) {
    console.log('  ✅ Da kill msedge.exe. VS Code tu restart WebView2.');
    return 400;
  }
  console.log('  ℹ️ Khong co msedge.exe.');
  return 0;
}

// ============================================================
// MAIN
// ============================================================
function main() {
  const label = KILL_VSCODE_WEBVIEW ? '--all (ca VS Code WebView2)' : 'an toan';
  console.log(`[clean-memory] === MODE: ${label} ===`);

  const codePid = findMainCodePid();
  if (!codePid) { console.warn('[clean-memory] Khong tim thay Code.exe. Bo qua.'); return; }
  console.log(`[clean-memory] Code.exe chinh: PID ${codePid}`);

  let total = 0;
  total += cleanPowershell(codePid);
  total += cleanWebView2();
  total += cleanVSCodeWebView();

  console.log(`\n[clean-memory] === Tong giai phong ~${total}MB ===`);
  if (!KILL_VSCODE_WEBVIEW) {
    console.log('[clean-memory] 💡 Dung --all de kill ca WebView2 VS Code.');
  }
}

main();
