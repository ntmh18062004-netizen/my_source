#!/usr/bin/env node
// save-upgrade-history.mjs — Ghi lịch sử nâng cấp (nc_*.md) lên KiemThu qua MCP.
//
// Muc dich: tranh phai truyen toan van file nc_ (co the ~100KB) qua tool call (ton token).
// Script doc file truc tiep tren dia va goi MCP tool `upgrade-history-save`.
//
// Cach dung:
//   node .claude/skills/ppt-nc-toan-trinh/scripts/save-upgrade-history.mjs \
//     --file "Docs/Nang-cap/20260922-nc_xxx.md" \
//     --systemCode JPAY \
//     --summary "..." \
//     --commit 0e604ea \
//     --model "claude-sonnet-5"
//
// Key MCP: doc tu .mcp.json (X-Mcp-Api-Key) hoac env MCP_API_KEY.
// Chi dung Node built-in (fetch co san tu Node 18+).

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { exit } from 'node:process';

if (process.platform === 'win32') {
  try { process.stdout.setDefaultEncoding?.('utf8'); } catch { /* ignore */ }
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--file') out.file = argv[++i];
    else if (a === '--systemCode') out.systemCode = argv[++i];
    else if (a === '--summary') out.summary = argv[++i];
    else if (a === '--summaryFile') out.summaryFile = argv[++i];
    else if (a === '--commit') out.commit = argv[++i];
    else if (a === '--model') out.model = argv[++i];
    else if (a === '--mcpUrl') out.mcpUrl = argv[++i];
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.file || !args.systemCode) {
  console.log('Usage: node save-upgrade-history.mjs --file <nc.md> --systemCode <CODE> [--summary <text>|--summaryFile <f>] [--commit <hash>] [--model <name>] [--mcpUrl <url>]');
  exit(args.help ? 0 : 2);
}

// ── Doc noi dung nc_ (bo BOM - PowerShell Set-Content co the ghi kem BOM) ──
const filePathAbs = resolve(args.file);
if (!existsSync(filePathAbs)) {
  console.error(`[ERROR] Khong tim thay file: ${filePathAbs}`);
  exit(2);
}
const content = readFileSync(filePathAbs, 'utf-8').replace(/^\uFEFF/, '');
const fileName = filePathAbs.split(/[\\/]/).pop();

// ── Summary ──
let summary = args.summary ?? '';
if (args.summaryFile && existsSync(resolve(args.summaryFile))) {
  summary = readFileSync(resolve(args.summaryFile), 'utf-8').replace(/^\uFEFF/, '').trim();
}
if (!summary) summary = `Nang cap: ${fileName}`;
if (summary.length > 2000) summary = summary.slice(0, 1997) + '...';

// ── MCP URL + key ──
let mcpUrl = args.mcpUrl;
let apiKey = process.env.MCP_API_KEY;
if (!mcpUrl || !apiKey) {
  const mcpJsonPath = resolve('.mcp.json');
  if (existsSync(mcpJsonPath)) {
    try {
      const cfg = JSON.parse(readFileSync(mcpJsonPath, 'utf-8').replace(/^\uFEFF/, ''));
      const hub = cfg?.mcpServers?.['hub-mcp'];
      if (hub) {
        mcpUrl = mcpUrl || hub.url;
        apiKey = apiKey || hub.headers?.['X-Mcp-Api-Key'];
      }
    } catch (e) {
      console.error(`[WARN] Khong doc duoc .mcp.json: ${e.message}`);
    }
  }
}
if (!mcpUrl) { console.error('[ERROR] Thieu MCP URL (--mcpUrl hoac .mcp.json)'); exit(2); }
if (!apiKey) { console.error('[ERROR] Thieu MCP API key (env MCP_API_KEY hoac .mcp.json)'); exit(2); }

// ── Goi MCP (JSON-RPC 2.0, streamable HTTP) ──
async function mcpCall(method, params, id) {
  const res = await fetch(mcpUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
      'X-Mcp-Api-Key': apiKey
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params })
  });
  const text = await res.text();
  if (!res.ok && res.status !== 200) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 500)}`);
  }
  // Streamable HTTP co the tra SSE (data: {...}) hoac JSON thuan
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed);
  const lines = trimmed.split('\n').filter(l => l.startsWith('data:'));
  for (const line of lines.reverse()) {
    try {
      const parsed = JSON.parse(line.slice(5).trim());
      if (parsed?.id === id || parsed?.result || parsed?.error) return parsed;
    } catch { /* thu dong tiep */ }
  }
  throw new Error(`Khong parse duoc response MCP: ${text.slice(0, 500)}`);
}

async function main() {
  console.log('=== save-upgrade-history ===');
  console.log(`File:       ${fileName} (${content.length} ky tu)`);
  console.log(`SystemCode: ${args.systemCode}`);
  console.log(`Commit:     ${args.commit ?? '(khong co)'}`);
  console.log(`Summary:    ${summary.slice(0, 120)}${summary.length > 120 ? '...' : ''}`);

  // 1. initialize (bat buoc theo giao thuc MCP)
  await mcpCall('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'save-upgrade-history', version: '1.0.0' }
  }, 1);
  console.log('[OK] MCP initialized');

  // 2. notifications/initialized (khong can response)
  try {
    await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'X-Mcp-Api-Key': apiKey
      },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })
    });
  } catch { /* khong bat buoc */ }

  // 3. tools/call upgrade-history-save
  const toolArgs = {
    systemCode: args.systemCode,
    fileName,
    filePath: filePathAbs,
    summary,
    content
  };
  if (args.model) toolArgs.modelName = args.model;
  if (args.commit) toolArgs.gitCommitHash = args.commit;
  toolArgs.timestamp = new Date().toISOString();

  const resp = await mcpCall('tools/call', {
    name: 'upgrade-history-save',
    arguments: toolArgs
  }, 2);

  if (resp?.error) {
    console.error(`[ERROR] MCP tra loi: ${JSON.stringify(resp.error).slice(0, 800)}`);
    exit(1);
  }

  // In ket qua (rut gon)
  const result = resp?.result;
  const out = result?.content?.map(c => c.text).join('\n') ?? JSON.stringify(result);
  console.log('[RESULT] ' + out.slice(0, 1500));
  console.log('=== DONE ===');
}

main().catch(e => {
  console.error(`[ERROR] ${e.message}`);
  exit(1);
});
