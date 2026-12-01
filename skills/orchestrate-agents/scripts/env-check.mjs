#!/usr/bin/env node
/**
 * env-check.mjs
 *
 * "Chup nhanh" trang thai moi truong cho agent dieu phoi (skill orchestrate-agents)
 * dung TRUOC khi dispatch agent con, va TRUOC khi tin bat ky bao cao "root cause"
 * nao ve loi ha tang (build/dev server crash) - xem ../SKILL.md muc 6:
 * "loai tru moi truong ban truoc khi ket luan do code".
 *
 * Khong thay the checklist-sau-code (kiem tra chat luong/runtime FE that su) -
 * day chi la buoc do nhanh, gon token, TRUOC khi quyet dinh dispatch tiep hay
 * phai dieu tra sau hon.
 *
 * Usage (chay tu thu muc goc workspace dang dieu phoi, VD sasuco-jpay/):
 *   node .claude/skills/orchestrate-agents/scripts/env-check.mjs
 *   node .claude/skills/orchestrate-agents/scripts/env-check.mjs --ports-only
 *   node .claude/skills/orchestrate-agents/scripts/env-check.mjs --repos-only
 *   node .claude/skills/orchestrate-agents/scripts/env-check.mjs --queue-only
 *   node .claude/skills/orchestrate-agents/scripts/env-check.mjs --queue-path "<duong dan queue.md khac>"
 *
 * Mac dinh doc hang doi tai "<thu muc dang chay lenh>/.orchestrator/queue.md"
 * (tuc chay lenh tu goc workspace, VD sasuco-jpay/) - dung --queue-path neu
 * chay tu noi khac.
 *
 * CHI DOC - khong ghi/sua bat ky file nao, khong kill process nao. Muon don
 * tien trinh orphan, agent tu quyet dinh sau khi doc output nay, dung lenh
 * rieng (VD PowerShell Stop-Process), khong phai script nay.
 */

import { execSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { KNOWN_PORTS, VITE_AUTOSHIFT_RANGE } from "./known-ports.config.mjs";
import { KNOWN_REPOS } from "./known-repos.config.mjs";

function parseArgs(argv) {
    const args = {};
    for (let i = 2; i < argv.length; i++) {
        const a = argv[i];
        if (a.startsWith("--")) {
            const key = a.substring(2);
            if (key === "ports-only" || key === "repos-only" || key === "queue-only") {
                args[key] = true;
                continue;
            }
            args[key] = argv[i + 1];
            i++;
        }
    }
    return args;
}

function safeExec(cmd) {
    try {
        return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    } catch {
        return "";
    }
}

// ============================================================
// 1. PORT / PROCESS CHECK (Windows: netstat + tasklist)
// ============================================================
function checkPorts() {
    console.log("=== 1. CONG DANG LANG NGHE (Windows netstat) ===\n");

    const netstatOut = safeExec("netstat -ano -p TCP");
    if (!netstatOut) {
        console.log("[WARN] Khong chay duoc netstat - bo qua muc nay.\n");
        return;
    }

    const listening = [];
    for (const line of netstatOut.split(/\r?\n/)) {
        const m = line.match(/^\s*TCP\s+\S*?:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$/i);
        if (m) {
            listening.push({ port: Number(m[1]), pid: Number(m[2]) });
        }
    }
    // dedupe theo port (IPv4/IPv6 co the trung port cung PID)
    const byPort = new Map();
    for (const l of listening) if (!byPort.has(l.port)) byPort.set(l.port, l.pid);

    const rows = [];
    for (const [port, pid] of byPort) {
        const known = KNOWN_PORTS.find((p) => p.port === port);
        const procName = resolveProcessName(pid);
        let flag = "";
        if (known) {
            flag = `OK (${known.name})`;
        } else if (port >= VITE_AUTOSHIFT_RANGE[0] && port <= VITE_AUTOSHIFT_RANGE[1]) {
            flag = "CANH BAO: trong khoang Vite tu nhay cong - cong chuan (3004) co the dang bi chiem, kiem tra lai";
        } else {
            flag = "khong nam trong danh sach known-ports.config.mjs";
        }
        rows.push({ port, pid, procName, flag });
    }

    rows.sort((a, b) => a.port - b.port);
    if (rows.length === 0) {
        console.log("(khong tim thay cong nao dang LISTENING qua netstat)\n");
    } else {
        for (const r of rows) {
            console.log(`  port ${r.port}\tPID ${r.pid}\t${r.procName}\t${r.flag}`);
        }
        console.log("");
    }

    const missingKnown = KNOWN_PORTS.filter((p) => !byPort.has(p.port));
    if (missingKnown.length > 0) {
        console.log("[INFO] Cong chuan CHUA co tien trinh nao dang chay (binh thuong neu chua start):");
        for (const p of missingKnown) console.log(`  - ${p.port} (${p.name})`);
        console.log("");
    }

    const nodeCount = countProcesses("node.exe");
    const dotnetCount = countProcesses("dotnet.exe");
    console.log(`[INFO] Tong tien trinh node.exe dang chay: ${nodeCount}`);
    console.log(`[INFO] Tong tien trinh dotnet.exe dang chay: ${dotnetCount}`);
    if (nodeCount > 3) {
        console.log("[CANH BAO] Nhieu tien trinh node.exe dang chay cung luc - kha nang co dev server orphan tu agent truoc chua duoc dong. Doi chieu voi so agent FE dang thuc su Dispatched trong queue (muc 3 ben duoi) truoc khi ket luan.");
    }
    console.log("");
}

function resolveProcessName(pid) {
    const out = safeExec(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`);
    if (!out || out.startsWith("INFO:")) return "(khong xac dinh)";
    const first = out.split(/\r?\n/)[0];
    const m = first.match(/^"([^"]+)"/);
    return m ? m[1] : "(khong xac dinh)";
}

function countProcesses(imageName) {
    if (!imageName) return 0;
    const out = safeExec(`tasklist /FI "IMAGENAME eq ${imageName}" /FO CSV /NH`);
    if (!out || out.startsWith("INFO:")) return 0;
    return out.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
}

// ============================================================
// 2. GIT STATUS GON CAC REPO DA BIET
// ============================================================
function checkRepos() {
    console.log("=== 2. GIT STATUS GON (cac repo lien quan) ===\n");
    for (const repo of KNOWN_REPOS) {
        if (!existsSync(repo.path)) {
            console.log(`  [${repo.key}] khong tim thay thu muc (${repo.path}) - bo qua`);
            continue;
        }
        const branch = safeExec(`git -C "${repo.path}" rev-parse --abbrev-ref HEAD`).trim() || "(khong xac dinh)";
        const statusOut = safeExec(`git -C "${repo.path}" status --porcelain`);
        const lines = statusOut ? statusOut.split(/\r?\n/).filter((l) => l.trim().length > 0) : [];
        const modified = lines.filter((l) => l.startsWith(" M") || l.startsWith("M ")).length;
        const untracked = lines.filter((l) => l.startsWith("??")).length;
        const other = lines.length - modified - untracked;
        console.log(`  [${repo.key}] (${repo.role})`);
        console.log(`    branch: ${branch} | modified: ${modified} | untracked: ${untracked} | khac: ${other}`);
    }
    console.log("");
}

// ============================================================
// 3. TRANG THAI HANG DOI (.orchestrator/queue.md)
// ============================================================
function checkQueue(customPath) {
    console.log("=== 3. TRANG THAI HANG DOI (.orchestrator/queue.md) ===\n");
    const queuePath = customPath || resolve(process.cwd(), ".orchestrator", "queue.md");
    if (!existsSync(queuePath)) {
        console.log(`  (khong tim thay ${queuePath} - chay lenh tu goc workspace dang dieu phoi, hoac dung --queue-path)\n`);
        return;
    }
    const content = readFileSync(queuePath, "utf8");
    const taskBlocks = content.match(/^### \[#\d+\].+$/gm) || [];
    const counts = { Pending: 0, Dispatched: 0, Done: 0, Blocked: 0, Cancelled: 0 };
    for (const line of taskBlocks) {
        for (const status of Object.keys(counts)) {
            if (line.includes(`— ${status}`) || line.includes(`- ${status}`)) {
                counts[status]++;
                break;
            }
        }
    }
    console.log(`  File: ${queuePath}`);
    console.log(`  Tong so task: ${taskBlocks.length}`);
    for (const [status, count] of Object.entries(counts)) {
        console.log(`    ${status}: ${count}`);
    }
    if (counts.Dispatched > 5) {
        console.log("  [CANH BAO] So task Dispatched > 5 - vuot gioi han cung song song cua skill orchestrate-agents, kiem tra lai queue.md.");
    }
    console.log("");
}

// ============================================================
// MAIN
// ============================================================
function main() {
    const args = parseArgs(process.argv);
    console.log("=== orchestrator env-check === " + new Date().toISOString() + "\n");

    const runAll = !args["ports-only"] && !args["repos-only"] && !args["queue-only"];

    if (runAll || args["ports-only"]) checkPorts();
    if (runAll || args["repos-only"]) checkRepos();
    if (runAll || args["queue-only"]) checkQueue(args["queue-path"]);

    console.log("=== HET ===");
}

main();
