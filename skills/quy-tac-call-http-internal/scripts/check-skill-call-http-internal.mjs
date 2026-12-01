/**
 * Script kiểm tra tuân thủ skill "Quy tắc tổng hợp dữ liệu nội bộ (Internal Data Federation)" — V2
 * 
 * V2 (2026): FE gọi trực tiếp DomainService qua JWT + UserType ([RequireAdmin]/[RequirePartner]/[RequireBusiness]).
 *           KO còn relay AdminApi/PartnerApi pass-through. Internal HTTP chỉ dùng service-to-service.
 * V1 (cũ): FE → AdminApi/PartnerApi → DomainService relay (deprecated).
 * 
 * Cách dùng:
 *   node check-skill-call-http-internal.mjs [--service=all|admin|partner|invoice|bhxh|crm|taisan|accounting]
 *   node check-skill-call-http-internal.mjs --service=admin --verbose
 *   node check-skill-call-http-internal.mjs --service=all --json          (output JSON cho CI/CD)
 * 
 * Các Section kiểm tra:
 *   SECTION A: Cấu hình InternalApi:Clients trong appsettings.json (R1-R6)
 *   SECTION B: AdminApi/PartnerApi Controller — V2 compliance (cảnh báo relay cũ)
 *   SECTION C: HTTP Internal Call trong IntegrationService (L1-L7, log, error handling)
 *   SECTION D: Domain Service Controller — V2 attribute ([RequireAdmin]/[RequirePartner]/[RequireBusiness])
 *   SECTION E: InternalAuthHandler gửi đủ 7 headers (H1-H7)
 *   SECTION F: Cấu hình 3 môi trường: DevLocal / Docker Dev / Docker Production
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── CONFIG ────────────────────────────────────────────────────────────
const WORKSPACE_ROOT = path.resolve(__dirname, '..', '..', '..', '..');

const SERVICE_MAP = {
  admin:     { name: 'AdminApi',    dir: 'sasuco-admin/AdminApi',           type: 'CoreService',      port: 5900 },
  partner:   { name: 'PartnerApi',  dir: 'sasuco-partner/PartnerApi',       type: 'CoreService',      port: 5901 },
  invoice:   { name: 'InvoiceApi',  dir: 'sasuco-invoice/InvoiceApi',       type: 'DomainService',    port: 7240 },
  bhxh:      { name: 'BhxhApi',     dir: 'sasuco-bhxh/BhxhApi',             type: 'DomainService',    port: 5902 },
  crm:       { name: 'CrmApi',      dir: 'sasuco-crm/CrmApi',               type: 'DomainService',    port: 5903 },
  taisan:    { name: 'TaiSanApi',   dir: 'sasuco-taisan/TaiSanApi',         type: 'DomainService',    port: 5904 },
  accounting:{ name: 'KetoanApi',   dir: 'sasuco-accounting/KetoanApi',     type: 'DomainService',    port: 5905 },
  sso:       { name: 'SsoApi',      dir: 'sasuco-sso/SsoApi',               type: 'AuthService',      port: 5168 },
};

const CORE_SERVICES = ['admin', 'partner'];
const DOMAIN_SERVICES = ['invoice', 'bhxh', 'crm', 'taisan', 'accounting'];

// Danh sách tất cả ProjectCode hợp lệ
const VALID_PROJECT_CODES = Object.entries(SERVICE_MAP).map(([_, svc]) =>
  svc.name.replace(/Api$/, '-api').toLowerCase()
);
VALID_PROJECT_CODES.push('sync-mongoch-api', 'ketoanhkd-api', 'kiemthu-api');

// Mapping service name → Docker service name (hostname trong Docker network)
const DOCKER_SERVICE_NAMES = {
  'AdminApi':   'sasuco-admin-api',
  'PartnerApi': 'sasuco-partner-api',
  'InvoiceApi': 'sasuco-invoice-api',
  'BhxhApi':    'sasuco-bhxh-api',
  'CrmApi':     'sasuco-crm-api',
  'TaiSanApi':  'sasuco-taisan-api',
  'KetoanApi':  'sasuco-ketoanhkd-api',
  'SsoApi':     'sasuco-sso-api',
};

// 7 Headers bắt buộc theo Section 5.5
const REQUIRED_HEADERS = [
  { id: 'H1', name: 'X-Internal-Api-Key',    required: true,  desc: 'ApiKey service gọi, khớp InternalApi:ApiKey service đích' },
  { id: 'H2', name: 'X-Timestamp',            required: true,  desc: 'Unix timestamp ms, ≤30s drift (chống replay)' },
  { id: 'H3', name: 'X-Caller-Service-ID',    required: false, desc: 'Tên service gọi' },
  { id: 'H4', name: 'X-Correlation-Id',       required: false, desc: 'Trace ID xuyên suốt' },
  { id: 'H5', name: 'X-Domain-Id',            required: false, desc: 'DomainId tổ chức (multi-tenant)' },
  { id: 'H6', name: 'X-User-Id',              required: false, desc: 'UserId người thực hiện' },
  { id: 'H7', name: 'User-Agent',             required: false, desc: 'Định danh client, format SasucoInternal/1.0 ({caller})' },
];

// ─── CLI ARGS ──────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const argMap = {};
args.forEach(a => {
  const eqIdx = a.indexOf('=');
  if (eqIdx > 0) {
    argMap[a.substring(2, eqIdx)] = a.substring(eqIdx + 1);
  } else {
    argMap[a.replace(/^--/, '')] = true;
  }
});

const targetService = argMap.service || 'all';
const isVerbose = !!argMap.verbose;
const outputJson = !!argMap.json;
const outFile = argMap.outFile || argMap.outfile || null; // Ghi JSON ra file trực tiếp (UTF-8 an toàn, không qua pipe)

const selectedServices = targetService === 'all'
  ? Object.keys(SERVICE_MAP)
  : targetService.split(',').filter(s => SERVICE_MAP[s]);

if (selectedServices.length === 0) {
  console.error(`Lỗi: không tìm thấy service "${targetService}".`);
  console.error(`Các service hợp lệ: all, ${Object.keys(SERVICE_MAP).join(', ')}`);
  process.exit(1);
}

// ─── RESULTS ───────────────────────────────────────────────────────────
const allResults = {
  summary: { total: 0, pass: 0, fail: 0, warn: 0 },
  services: {},
  violations: [],
};

// Cache để cross-reference giữa các service
const globalCache = {
  serviceConfigs: {},  // serviceKey → { config, internalApi }
};

// ─── HELPERS ───────────────────────────────────────────────────────────
function findFiles(dir, pattern, excludePatterns = []) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  function walk(d) {
    try {
      const entries = fs.readdirSync(d, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(d, e.name);
        const rel = path.relative(dir, full);
        if (excludePatterns.some(ex => rel.includes(ex) || full.includes(ex))) continue;
        if (e.isDirectory()) {
          walk(full);
        } else if (typeof pattern === 'function' ? pattern(e.name) : rel.includes(pattern)) {
          results.push(full);
        }
      }
    } catch (_) { /* bỏ qua thư mục không truy cập được */ }
  }
  walk(dir);
  return results;
}

function readFileSafe(fp) {
  try { return fs.readFileSync(fp, 'utf-8'); } catch (_) { return null; }
}

function addViolation(service, section, rule, severity, file, line, detail) {
  const v = { service, section, rule, severity, file: path.relative(WORKSPACE_ROOT, file), line, detail };
  allResults.violations.push(v);
  allResults.summary.total++;
  if (severity === 'FAIL') allResults.summary.fail++;
  else allResults.summary.warn++;
}

// Resolve path từ service root
function svcPath(serviceKey, ...parts) {
  return path.join(WORKSPACE_ROOT, SERVICE_MAP[serviceKey].dir, ...parts);
}

// ───────────────────────────────────────────────────────────────────────
// SECTION A: Cấu hình InternalApi:Clients trong appsettings.json (R1-R6)
// ───────────────────────────────────────────────────────────────────────
function checkConfig(serviceKey) {
  const svc = SERVICE_MAP[serviceKey];
  const configPath = svcPath(serviceKey, 'appsettings.json');
  const content = readFileSafe(configPath);

  if (!content) {
    addViolation(serviceKey, 'A-Config', 'A0', 'FAIL', configPath, 0, 'Không tìm thấy appsettings.json');
    return;
  }

  let config;
  try { config = JSON.parse(content); } catch (e) {
    addViolation(serviceKey, 'A-Config', 'A0', 'FAIL', configPath, 0, `appsettings.json không hợp lệ: ${e.message}`);
    return;
  }

  const internalApi = config.InternalApi;
  if (!internalApi) {
    addViolation(serviceKey, 'A-Config', 'A0', 'WARN', configPath, 0, 'Không có section InternalApi (service không gọi internal)');
    return;
  }

  // Lưu cache để cross-reference
  globalCache.serviceConfigs[serviceKey] = { config, internalApi, configPath };

  const clients = internalApi.Clients;
  if (!clients || !Array.isArray(clients) || clients.length === 0) {
    addViolation(serviceKey, 'A-Config', 'A0', 'WARN', configPath, 0, 'InternalApi.Clients rỗng hoặc không có (service chỉ nhận internal request, không gọi đi).');
    return;
  }

  clients.forEach((client, idx) => {
    const label = `Clients[${idx}]`;

    // ── R1: Dùng ProjectCode (không Name, Id, Code) ──
    if (!client.ProjectCode) {
      addViolation(serviceKey, 'A-Config', 'R1', 'FAIL', configPath, 0,
        `${label}: Thiếu "ProjectCode". BẮT BUỘC dùng "ProjectCode" — KHÔNG dùng "Name"/"Id"/"Code".`);
    }
    const badKeys = [];
    if (client.Name) badKeys.push('Name');
    if (client.Id) badKeys.push('Id');
    if (client.Code) badKeys.push('Code');
    if (badKeys.length > 0) {
      addViolation(serviceKey, 'A-Config', 'R1', 'FAIL', configPath, 0,
        `${label}: Có key sai ${badKeys.join(', ')} — phải dùng "ProjectCode".`);
    }

    if (client.ProjectCode && !VALID_PROJECT_CODES.includes(client.ProjectCode)) {
      addViolation(serviceKey, 'A-Config', 'R1', 'WARN', configPath, 0,
        `${label}: ProjectCode="${client.ProjectCode}" không có trong danh sách convention đã biết.`);
    }

    // ── R2: Có Note giải thích ──
    if (!client.Note) {
      addViolation(serviceKey, 'A-Config', 'R2', 'FAIL', configPath, 0,
        `${label}: Thiếu "Note" giải thích. BẮT BUỘC có Note: "KHÔNG thay đổi ProjectCode — ...".`);
    } else if (!client.Note.includes('KHÔNG thay đổi ProjectCode') && !client.Note.includes('ProjectCode')) {
      addViolation(serviceKey, 'A-Config', 'R2', 'WARN', configPath, 0,
        `${label}: "Note" nên có nội dung "KHÔNG thay đổi ProjectCode — đây là hằng số định danh...".`);
    }

    // ── R3: Endpoint ──
    if (!client.Endpoint) {
      addViolation(serviceKey, 'A-Config', 'R3', 'FAIL', configPath, 0,
        `${label}: Thiếu "Endpoint".`);
    } else {
      // R3: Endpoint thay đổi theo môi trường — kiểm tra format
      const ep = client.Endpoint;
      const isLocalhost = /^http:\/\/localhost:\d+/.test(ep);
      const isDockerName = /^http:\/\/[a-zA-Z][a-zA-Z0-9-]+(:\d+)?$/.test(ep) && !ep.includes('localhost');

      if (!isLocalhost && !isDockerName) {
        addViolation(serviceKey, 'A-Config', 'R3', 'WARN', configPath, 0,
          `${label}: Endpoint="${ep}" không theo format chuẩn (http://localhost:{port} | http://{service-name} | http://{service-name}:{port}).`);
      }
    }

    // ── R4: ApiKey (bắt buộc nếu gọi service đích) ──
    if (!client.ApiKey && client.ProjectCode) {
      // Chỉ cảnh báo nếu có ProjectCode (tức đang gọi service đó)
      addViolation(serviceKey, 'A-Config', 'R4', 'WARN', configPath, 0,
        `${label}: ApiKey rỗng cho ProjectCode="${client.ProjectCode}". ApiKey của client PHẢI bằng InternalApi:ApiKey của service đích.`);
    }
  });
}

// ───────────────────────────────────────────────────────────────────────
// SECTION B: AdminApi/PartnerApi Controller — V2 compliance
// V2: AdminApi/PartnerApi KHÔNG còn relay DomainService. Chỉ có endpoint tự có.
// Cảnh báo nếu phát hiện relay pattern cũ (IntegrationService gọi DomainService).
// ───────────────────────────────────────────────────────────────────────
function checkCoreController(serviceKey) {
  if (!CORE_SERVICES.includes(serviceKey)) return;

  const controllersDir = svcPath(serviceKey, 'Controllers');
  if (!fs.existsSync(controllersDir)) return;

  const controllerFiles = findFiles(controllersDir, n => n.endsWith('.cs'), ['Base', 'Internal', 'obj', 'bin']);

  // Danh sách thư mục controller quản lý dữ liệu RIÊNG của AdminApi/PartnerApi
  const SELF_OWNED_CONTROLLER_DIRS = ['Monitor', 'Organization', 'Config', 'Common', 'Dashboard', 'Audit', 'Alert', 'Background'];

  // V2: Các thư mục controller nghi ngờ là relay từ DomainService (V1 leftover)
  const SUSPECT_RELAY_DIRS = ['Invoice', 'Invoices', 'Customer', 'Customers', 'Partner', 'Partners',
    'Product', 'Products', 'Report', 'Reports', 'Payment', 'Payments', 'SignApp', 'SignApps', 'Email', 'Emails'];

  controllerFiles.forEach(file => {
    const content = readFileSafe(file);
    if (!content) return;

    const relFile = path.relative(svcPath(serviceKey, 'Controllers'), file);
    const topDir = relFile.split(path.sep)[0] || '';
    const isSelfOwned = SELF_OWNED_CONTROLLER_DIRS.includes(topDir);
    const isSuspectRelay = SUSPECT_RELAY_DIRS.includes(topDir);

    // ── V2-B1: Cảnh báo nếu controller nằm trong thư mục nghi ngờ relay DomainService ──
    if (isSuspectRelay) {
      addViolation(serviceKey, 'B-Controller', 'V2-B1', 'WARN', file, 0,
        `Controller trong thư mục "${topDir}/" — V2 không còn relay DomainService. Nếu đây là endpoint relay cũ, cần xóa bỏ và chuyển sang DomainService.`);
    }

    // ── V2-B2: Cảnh báo nếu controller inject IntegrationService gọi DomainService ──
    const domainIntegrationPatterns = ['IInvoiceIntegration', 'IKetoanIntegration', 'ICrmIntegration',
      'IBhxhIntegration', 'ITaiSanIntegration', 'IAccountingIntegration'];
    domainIntegrationPatterns.forEach(pattern => {
      if (content.includes(pattern)) {
        addViolation(serviceKey, 'B-Controller', 'V2-B2', 'WARN', file, 0,
          `Controller inject ${pattern} — V2 không còn relay DomainService. Endpoint này nên chuyển vào DomainService với [RequireAdmin]/[RequirePartner].`);
      }
    });

    // ── P2: Không inject Repository trực tiếp (chỉ cho self-owned controller) ──
    if (!isSelfOwned && !isSuspectRelay) {
      const repoInject = content.match(/I\w+Repository\s+_\w+/g);
      if (repoInject) {
        repoInject.forEach(match => {
          addViolation(serviceKey, 'B-Controller', 'P2', 'FAIL', file, 0,
            `Controller inject trực tiếp Repository "${match.trim()}" — nên dùng Service layer.`);
        });
      }
    }
  });
}

// ───────────────────────────────────────────────────────────────────────
// SECTION C: HTTP Internal Call trong IntegrationService (L1-L7)
// ───────────────────────────────────────────────────────────────────────
function checkHttpInternalCall(serviceKey) {
  const integrationDirs = ['Services/Integrations', 'Services/Integration']
    .map(d => svcPath(serviceKey, d))
    .filter(d => fs.existsSync(d));

  integrationDirs.forEach(dir => {
    const files = findFiles(dir, n => n.endsWith('.cs'));

    files.forEach(file => {
      const content = readFileSafe(file);
      if (!content) return;

      // ── Bỏ qua DelegatingHandler: không trực tiếp gọi HTTP, chỉ thêm headers ──
      const isDelegatingHandler = content.includes(': DelegatingHandler') ||
        path.basename(file) === 'InternalAuthHandler.cs';
      if (isDelegatingHandler) return;

      // ── Filter chính xác hơn: yêu cầu HttpClient method thực sự (không phải helper nội bộ) ──
      const hasRealHttpCall = (content.includes('client.SendAsync') || content.includes('client.GetAsync') ||
        content.includes('client.PostAsync') || content.includes('client.PutAsync') ||
        content.includes('client.DeleteAsync') || content.includes('httpClient.SendAsync') ||
        content.includes('httpClient.GetAsync') || content.includes('httpClient.PostAsync') ||
        /\bGetAsync\s*\(/.test(content) || /\bPostAsync\s*\(/.test(content) ||
        /\bPutAsync\s*\(/.test(content) || /\bPostAsJsonAsync\s*\(/.test(content));
      if (!hasRealHttpCall) return;

      const lines = content.split('\n');

      // ── L1: Đọc response.Content trước EnsureSuccessStatusCode ──
      const ensureLines = [];
      lines.forEach((line, i) => {
        if (line.includes('EnsureSuccessStatusCode')) ensureLines.push(i);
      });

      ensureLines.forEach(lineIdx => {
        let foundReadBody = false;
        for (let i = Math.max(0, lineIdx - 20); i < lineIdx; i++) {
          if (lines[i].includes('ReadAsStringAsync') || lines[i].includes('errorBody')) {
            foundReadBody = true;
            break;
          }
        }
        // Cũng kiểm tra ngay sau dòng EnsureSuccessStatusCode (pattern: !response.IsSuccessStatusCode → đọc body → return)
        // Trường hợp này EnsureSuccessStatusCode được gọi SAU khi đã đọc body — hợp lệ
        if (!foundReadBody) {
          // Kiểm tra pattern if (!response.IsSuccessStatusCode) { ... đọc body ... } rồi mới EnsureSuccessStatusCode
          let hasGuardBefore = false;
          for (let i = Math.max(0, lineIdx - 30); i < lineIdx; i++) {
            if (lines[i].includes('!response.IsSuccessStatusCode') || lines[i].includes('!IsSuccessStatusCode')) {
              hasGuardBefore = true;
              break;
            }
          }
          if (!hasGuardBefore) {
            addViolation(serviceKey, 'C-HTTP', 'L1', 'FAIL', file, lineIdx + 1,
              `EnsureSuccessStatusCode() gọi mà không đọc response.Content trước. Phải đọc body TRƯỚC khi throw (L1).`);
          }
        }
      });

      // ── L2: Log StatusCode dạng số ──
      lines.forEach((line, i) => {
        if (line.includes('StatusCode') && (line.includes('response.') || line.includes('ex.'))) {
          if (!line.includes('(int)') && !line.includes('(int?)') && line.includes('Log')) {
            addViolation(serviceKey, 'C-HTTP', 'L2', 'WARN', file, i + 1,
              'Log StatusCode không ép kiểu (int). Nên dùng (int)response.StatusCode (L2).');
          }
        }
      });

      // ── L5: MaskApiKey — kiểm tra ApiKey xuất hiện TRONG CÙNG DÒNG với Log (không phải toàn file) ──
      const hasMaskFunction = content.includes('Mask') && /Mask\(.*ApiKey/i.test(content);
      if (!hasMaskFunction) {
        const apiKeyLogLines = [];
        lines.forEach((line, i) => {
          if (line.includes('ApiKey') && (line.includes('_logger.') || line.includes('Log') || line.includes('logger.'))) {
            apiKeyLogLines.push(i + 1);
          }
        });
        if (apiKeyLogLines.length > 0) {
          addViolation(serviceKey, 'C-HTTP', 'L5', 'FAIL', file, apiKeyLogLines[0],
            `Có log chứa "ApiKey" mà không thấy MaskApiKey(). Dòng ${apiKeyLogLines.join(', ')}. Phải mask, chỉ log 4 ký tự cuối (L5).`);
        }
      }

      // ── L7: Phân biệt 3 loại lỗi (chỉ kiểm tra file có trực tiếp catch, không phải delegate sang method khác) ──
      // Chỉ flag khi file có HTTP call trực tiếp (đã filter ở trên) VÀ có hoặc không có catch
      {
        const hasTaskCanceled = content.includes('TaskCanceledException');
        const hasHttpRequestEx = content.includes('HttpRequestException');
        const hasGeneralEx = /catch\s*\(\s*Exception\s/.test(content);

        if (!hasTaskCanceled || !hasHttpRequestEx || !hasGeneralEx) {
          const missing = [];
          if (!hasTaskCanceled) missing.push('TaskCanceledException (timeout)');
          if (!hasHttpRequestEx) missing.push('HttpRequestException (HTTP error)');
          if (!hasGeneralEx) missing.push('Exception (unknown)');
          addViolation(serviceKey, 'C-HTTP', 'L7', 'FAIL', file, 0,
            `Thiếu phân biệt lỗi: ${missing.join(', ')}. Phải có đủ 3 catch block (L7).`);
        }

        // ── L3-L6: Log đầy đủ 6 thành phần ──
        const hasLog = content.includes('_logger.Log') || content.includes('logger.Log');
        const hasResponseBody = content.includes('ResponseBody');
        const hasStatusCodeLog = content.includes('StatusCode');
        const hasDomainIdLog = content.includes('DomainId');
        const hasReqPreview = content.includes('Truncate') || content.includes('ReqPreview');

        if (!hasLog) {
          addViolation(serviceKey, 'C-HTTP', 'L3-L6', 'FAIL', file, 0,
            'Không có _logger.Log khi gọi HTTP Internal. Phải log đầy đủ khi thất bại (L3-L6).');
        } else {
          const missingLogParts = [];
          if (!hasResponseBody) missingLogParts.push('ResponseBody');
          if (!hasStatusCodeLog) missingLogParts.push('StatusCode');
          if (!hasDomainIdLog) missingLogParts.push('DomainId');
          if (!hasReqPreview) missingLogParts.push('Truncate(200)/ReqPreview');

          if (missingLogParts.length >= 3) {
            addViolation(serviceKey, 'C-HTTP', 'L3-L6', 'WARN', file, 0,
              `Log thiếu nhiều thành phần: ${missingLogParts.join(', ')}. Cần log đủ 6 TP: Service, Method, Endpoint, StatusCode, ResponseBody, Headers (ApiKey mask).`);
          } else if (missingLogParts.length > 0) {
            addViolation(serviceKey, 'C-HTTP', 'L3-L6', 'WARN', file, 0,
              `Log thiếu: ${missingLogParts.join(', ')}.`);
          }
        }
      }

      // ── Cảnh báo gắn header thủ công ──
      if (content.includes('DefaultRequestHeaders.Add') && content.includes('X-Internal-Api-Key')) {
        const headerLines = [];
        lines.forEach((line, i) => {
          if (line.includes('X-Internal-Api-Key') && line.includes('DefaultRequestHeaders')) headerLines.push(i + 1);
        });
        headerLines.forEach(ln => {
          addViolation(serviceKey, 'C-HTTP', 'H-MANUAL', 'WARN', file, ln,
            'Gắn X-Internal-Api-Key thủ công. Nên dùng InternalAuthHandler (DelegatingHandler) để tự động gắn 7 headers.');
        });
      }
    });
  });
}

// ───────────────────────────────────────────────────────────────────────
// SECTION D: Domain Service Controller — V2 attribute check
// V2: Controllers/Admin/ → [RequireAdmin], Controllers/Partner/ → [RequirePartner],
//     Controllers/Business/ → [RequireBusiness]. KHÔNG dùng [InternalApiOnly] cho FE endpoints.
// ───────────────────────────────────────────────────────────────────────
function checkDomainController(serviceKey) {
  if (!DOMAIN_SERVICES.includes(serviceKey)) return;

  const controllersDir = svcPath(serviceKey, 'Controllers');
  if (!fs.existsSync(controllersDir)) return;

  // D1-D3: Kiểm tra attribute cho từng vùng Controller (V2)
  const zoneChecks = [
    { sub: 'Admin',    attr: '[RequireAdmin]',    rule: 'D1' },
    { sub: 'Partner',  attr: '[RequirePartner]',  rule: 'D2' },
    { sub: 'Business', attr: '[RequireBusiness]', rule: 'D3' },
  ];

  zoneChecks.forEach(({ sub, attr, rule }) => {
    const dir = path.join(controllersDir, sub);
    if (!fs.existsSync(dir)) return;

    const files = findFiles(dir, n => n.endsWith('.cs'));
    files.forEach(file => {
      const content = readFileSafe(file);
      if (!content) return;
      const isController = content.includes(': BaseController') || content.includes(': ControllerBase');
      if (!isController) return;

      // Kiểm tra có attribute V2 không
      if (!content.includes(attr)) {
        addViolation(serviceKey, 'D-Controller', rule, 'FAIL', file, 0,
          `Controller trong ${sub}/ thiếu ${attr}. V2 yêu cầu attribute phân quyền theo UserType.`);
      }

      // D4: Cảnh báo nếu còn [InternalApiOnly] — V1 leftover
      if (content.includes('[InternalApiOnly]')) {
        addViolation(serviceKey, 'D-Controller', 'D4', 'WARN', file, 0,
          `Controller có [InternalApiOnly] — V1 leftover. V2 dùng ${attr} thay thế. Nên xóa [InternalApiOnly] nếu endpoint này phục vụ FE trực tiếp.`);
      }
    });
  });

  // D5: Internal/ controllers (service-to-service thuần túy) — vẫn cần [InternalApiOnly]
  const internalDir = path.join(controllersDir, 'Internal');
  if (!fs.existsSync(internalDir)) return;

  const internalFiles = findFiles(internalDir, n => n.endsWith('.cs'));
  internalFiles.forEach(file => {
    const content = readFileSafe(file);
    if (!content) return;

    if (!content.includes('[InternalApiOnly]')) {
      addViolation(serviceKey, 'D-Controller', 'D5', 'FAIL', file, 0,
        'Internal controller thiếu [InternalApiOnly]. Internal endpoints (không phục vụ FE) vẫn cần attribute này.');
    }
    if (!(content.includes('ApiExplorerSettings') && content.includes('IgnoreApi'))) {
      addViolation(serviceKey, 'D-Controller', 'D5', 'WARN', file, 0,
        'Internal controller thiếu [ApiExplorerSettings(IgnoreApi = true)] — nên ẩn khỏi Swagger.');
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════
// SECTION E: InternalAuthHandler — Kiểm tra 7 headers (H1-H7)
// ═══════════════════════════════════════════════════════════════════════
function checkInternalAuthHandler(serviceKey) {
  // Tìm InternalAuthHandler.cs
  const handlerPaths = [
    svcPath(serviceKey, 'Services', 'Integrations', 'InternalAuthHandler.cs'),
    svcPath(serviceKey, 'Services', 'Integration', 'InternalAuthHandler.cs'),
    svcPath(serviceKey, 'Middlewares', 'InternalAuthHandler.cs'),
    svcPath(serviceKey, 'Infrastructure', 'InternalAuthHandler.cs'),
  ];

  let handlerFile = null;
  let handlerContent = null;
  for (const hp of handlerPaths) {
    const c = readFileSafe(hp);
    if (c) { handlerFile = hp; handlerContent = c; break; }
  }

  // Tìm thêm bằng glob nếu không thấy ở path chuẩn
  if (!handlerContent) {
    const allCs = findFiles(svcPath(serviceKey), n => n === 'InternalAuthHandler.cs');
    if (allCs.length > 0) {
      handlerFile = allCs[0];
      handlerContent = readFileSafe(handlerFile);
    }
  }

  // Nếu service có gọi internal (có Clients trong config) nhưng không có handler
  const cached = globalCache.serviceConfigs[serviceKey];
  const hasClients = cached?.internalApi?.Clients?.length > 0;

  if (!handlerContent) {
    if (hasClients) {
      addViolation(serviceKey, 'E-Headers', 'H0', 'FAIL', svcPath(serviceKey, 'appsettings.json'), 0,
        'Service có InternalApi:Clients nhưng không tìm thấy InternalAuthHandler.cs. Phải có DelegatingHandler để tự động gắn 7 headers.');
    }
    return;
  }

  // Kiểm tra từng header H1-H7
  REQUIRED_HEADERS.forEach(h => {
    const found = handlerContent.includes(h.name);
    if (!found) {
      const sev = h.required ? 'FAIL' : 'WARN';
      addViolation(serviceKey, 'E-Headers', h.id, sev, handlerFile, 0,
        `InternalAuthHandler thiếu header "${h.name}" (${h.desc}).${h.required ? ' BẮT BUỘC.' : ''}`);
    }
  });

  // Kiểm tra H7: User-Agent format
  if (handlerContent.includes('UserAgent')) {
    if (!handlerContent.includes('SasucoInternal')) {
      addViolation(serviceKey, 'E-Headers', 'H7', 'WARN', handlerFile, 0,
        'User-Agent không theo format "SasucoInternal/1.0 ({ServiceName})".');
    }
  }

  // Kiểm tra H2: X-Timestamp dùng Unix ms
  if (handlerContent.includes('X-Timestamp')) {
    if (!handlerContent.includes('ToUnixTimeMilliseconds') && !handlerContent.includes('ToUnixTimeSeconds')) {
      addViolation(serviceKey, 'E-Headers', 'H2', 'WARN', handlerFile, 0,
        'X-Timestamp nên dùng ToUnixTimeMilliseconds() (Unix ms) — không phải seconds.');
    }
  }

  // Kiểm tra có Remove trước khi Add (tránh duplicate)
  const lines = handlerContent.split('\n');
  const headerAdds = [];
  lines.forEach((line, i) => {
    const m = line.match(/\.Headers\.Add\(\s*"([^"]+)"/);
    if (m) headerAdds.push({ name: m[1], line: i + 1 });
  });

  headerAdds.forEach(h => {
    const hasRemove = handlerContent.includes(`.Headers.Remove("${h.name}")`);
    if (!hasRemove) {
      addViolation(serviceKey, 'E-Headers', 'H-DUP', 'WARN', handlerFile, h.line,
        `Header "${h.name}" được Add nhưng không có Remove trước — có thể gây duplicate nếu request được reuse.`);
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════
// SECTION F: Cấu hình 3 môi trường & Docker secrets (R3, R5, R6)
// ═══════════════════════════════════════════════════════════════════════
function checkEnvironmentConfigs(serviceKey) {
  const svc = SERVICE_MAP[serviceKey];
  const cached = globalCache.serviceConfigs[serviceKey];

  // ── F1: Kiểm tra các file cấu hình môi trường ──
  const envFiles = {
    'appsettings.Development.json': { type: 'DevLocal', expectedEndpointPattern: /http:\/\/localhost:\d+/ },
    'appsettings.Docker.json':      { type: 'Docker Dev', expectedEndpointPattern: /http:\/\/[a-zA-Z][a-zA-Z0-9-]+$/ },
    'appsettings.Production.json':  { type: 'Docker Production', expectedEndpointPattern: /http:\/\/[a-zA-Z][a-zA-Z0-9-]+:\d+/ },
  };

  // Lấy base Clients từ appsettings.json để biết thứ tự index
  const baseClients = cached?.internalApi?.Clients || [];

  for (const [envFileName, envInfo] of Object.entries(envFiles)) {
    const envPath = svcPath(serviceKey, envFileName);
    const envContent = readFileSafe(envPath);

    if (!envContent) {
      // appsettings.Development.json là bắt buộc, Docker/Production có thể dùng chung
      if (envFileName === 'appsettings.Development.json') {
        addViolation(serviceKey, 'F-Env', 'F1', 'WARN', envPath, 0,
          `Không tìm thấy ${envFileName}. Môi trường DevLocal nên có file này.`);
      }
      continue;
    }

    let envConfig;
    try { envConfig = JSON.parse(envContent); } catch (e) { continue; }

    const envInternalApi = envConfig.InternalApi;
    if (!envInternalApi || !envInternalApi.Clients) continue;

    // Kiểm tra từng client Endpoint theo môi trường
    envInternalApi.Clients.forEach((client, idx) => {
      if (!client.Endpoint || !client.ProjectCode) return;

      const label = `${envFileName} → Clients[${idx}] (${client.ProjectCode})`;
      const ep = client.Endpoint;

      // Kiểm tra format Endpoint phù hợp môi trường
      if (envInfo.expectedEndpointPattern && !envInfo.expectedEndpointPattern.test(ep)) {
        addViolation(serviceKey, 'F-Env', 'R3', 'FAIL', envPath, 0,
          `${label}: Endpoint="${ep}" không phù hợp môi trường ${envInfo.type}. ` +
          `DevLocal → http://localhost:{port} · Docker Dev → http://{service-name} · Production → http://{service-name}:{port}`);
      }

      // F2: Kiểm tra Docker service name convention
      if (envFileName.includes('Docker') || envFileName.includes('Production')) {
        const hostPart = ep.replace(/^https?:\/\//, '').split(':')[0];
        const expectedDockerName = DOCKER_SERVICE_NAMES[svc.name];
        // Không bắt buộc khớp hoàn toàn vì có thể cấu hình khác
      }
    });
  }

  // ── F3: Kiểm tra Program.cs — R5 (Docker secrets) + R6 (đọc config qua index) ──
  const programPath = svcPath(serviceKey, 'Program.cs');
  const programContent = readFileSafe(programPath);
  if (!programContent) return;

  const hasClients = baseClients.length > 0;

  // R5: Docker secrets cho InternalApi ApiKey
  if (programContent.includes('/run/secrets') && hasClients) {
    // Kiểm tra có đọc InternalApi:ApiKey từ secret không
    const hasInternalApiKeySecret = programContent.includes('internal_api_key');
    if (!hasInternalApiKeySecret) {
      addViolation(serviceKey, 'F-Env', 'R5', 'WARN', programPath, 0,
        'Program.cs có /run/secrets nhưng không thấy load internal_api_key. Production PHẢI đọc ApiKey từ Docker secret (R5).');
    }

    // Kiểm tra đọc Clients:N:ApiKey từ secret
    const internalKeySecrets = programContent.match(/\/run\/secrets\/\w+internal_api_key/g);
    if (internalKeySecrets && internalKeySecrets.length < baseClients.length) {
      addViolation(serviceKey, 'F-Env', 'R5', 'WARN', programPath, 0,
        `Có ${baseClients.length} Clients nhưng chỉ thấy ${internalKeySecrets.length} Docker secret cho internal_api_key. Mỗi client cần 1 secret riêng.`);
    }
  } else if (hasClients && !programContent.includes('/run/secrets')) {
    addViolation(serviceKey, 'F-Env', 'R5', 'WARN', programPath, 0,
      'Không thấy load /run/secrets trong Program.cs. Production phải đọc ApiKey từ Docker secret (R5).');
  }

  // R6: Đọc config qua index
  const indexAccesses = programContent.match(/InternalApi:Clients:\d+:Endpoint/g);
  if (hasClients && (!indexAccesses || indexAccesses.length === 0)) {
    addViolation(serviceKey, 'F-Env', 'R6', 'WARN', programPath, 0,
      'Không thấy đọc InternalApi:Clients:N:Endpoint trong Program.cs. Phải đọc config qua index để thứ tự ổn định (R6).');
  }

  // Kiểm tra đăng ký InternalAuthHandler
  if (hasClients && !programContent.includes('InternalAuthHandler')) {
    addViolation(serviceKey, 'F-Env', 'R6', 'FAIL', programPath, 0,
      'Không thấy đăng ký InternalAuthHandler trong Program.cs. Phải có .AddHttpMessageHandler<InternalAuthHandler>() cho mỗi Named HttpClient.');
  }

  // Kiểm tra có dùng IHttpClientFactory + Named Client không
  if (hasClients && !programContent.includes('AddHttpClient')) {
    addViolation(serviceKey, 'F-Env', 'R6', 'WARN', programPath, 0,
      'Không thấy AddHttpClient trong Program.cs. Phải đăng ký Named HttpClient với InternalAuthHandler.');
  }

  // Kiểm tra environment detection (Windows vs Docker)
  const hasEnvDetection = programContent.includes('isWindows') ||
    programContent.includes('IsWindows') ||
    programContent.includes('isDocker') ||
    programContent.includes('IsDocker') ||
    programContent.includes('RuntimeInformation.IsOSPlatform');
  if (hasClients && !hasEnvDetection) {
    addViolation(serviceKey, 'F-Env', 'F3', 'FAIL', programPath, 0,
      'Không thấy logic phát hiện môi trường (isWindows/isDocker). Phải phân biệt DevLocal (Windows) vs Docker để load đúng config/secret.');
  }
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════
function main() {
  console.log(`\n🔍 Kiểm tra tuân thủ skill "Quy tắc tổng hợp dữ liệu nội bộ"`);
  console.log(`📁 Workspace: ${WORKSPACE_ROOT}`);
  console.log(`🎯 Service: ${selectedServices.join(', ')}`);
  console.log(`───────────────────────────────────────────────\n`);

  // ── PASS 1: Load tất cả config để cross-reference ──
  selectedServices.forEach(serviceKey => {
    const svc = SERVICE_MAP[serviceKey];
    if (!fs.existsSync(path.join(WORKSPACE_ROOT, svc.dir))) return;

    const configPath = svcPath(serviceKey, 'appsettings.json');
    const content = readFileSafe(configPath);
    if (!content) return;
    try {
      const config = JSON.parse(content);
      globalCache.serviceConfigs[serviceKey] = {
        config,
        internalApi: config.InternalApi || null,
        configPath,
      };
    } catch (_) {}
  });

  // ── PASS 2: Chạy tất cả section ──
  selectedServices.forEach(serviceKey => {
    const svc = SERVICE_MAP[serviceKey];
    if (!fs.existsSync(path.join(WORKSPACE_ROOT, svc.dir))) {
      if (isVerbose) console.log(`⚠️  ${svc.name}: thư mục không tồn tại, bỏ qua.`);
      return;
    }

    console.log(`📦 Đang kiểm tra ${svc.name} (${svc.type})...`);

    // Section A: Config (tất cả service)
    checkConfig(serviceKey);

    // Section B: Controller V2 compliance (chỉ CoreServices)
    if (CORE_SERVICES.includes(serviceKey)) {
      checkCoreController(serviceKey);
    }

    // Section C: HTTP Internal Call (tất cả service)
    checkHttpInternalCall(serviceKey);

    // Section D: Domain Service Controller V2 attributes (chỉ DomainServices)
    if (DOMAIN_SERVICES.includes(serviceKey)) {
      checkDomainController(serviceKey);
    }

    // Section E: InternalAuthHandler Headers (H1-H7)
    checkInternalAuthHandler(serviceKey);

    // Section F: 3 Môi trường Config + Docker secrets
    checkEnvironmentConfigs(serviceKey);
  });

  // ── OUTPUT ──────────────────────────────────────────────────────
  // Ghi JSON ra file trực tiếp qua Node.js (UTF-8 an toàn, tránh hỏng font qua pipe)
  if (outFile) {
    const outPath = path.isAbsolute(outFile) ? outFile : path.join(WORKSPACE_ROOT, outFile);
    fs.writeFileSync(outPath, JSON.stringify(allResults, null, 2), 'utf-8');
    if (!outputJson) {
      console.log(`📄 JSON đã ghi ra: ${outPath}`);
    }
  }

  if (outputJson) {
    console.log(JSON.stringify(allResults, null, 2));
  } else {
    printReport();
  }

  if (allResults.summary.fail > 0) process.exit(1);
}

function printReport() {
  console.log(`\n`);
  console.log(`═══════════════════════════════════════════════════`);
  console.log(`                KẾT QUẢ KIỂM TRA                    `);
  console.log(`═══════════════════════════════════════════════════`);
  console.log(`  ✅ PASS : ${allResults.summary.pass}`);
  console.log(`  ❌ FAIL : ${allResults.summary.fail}`);
  console.log(`  ⚠️  WARN : ${allResults.summary.warn}`);
  console.log(`  📊 TOTAL: ${allResults.summary.total}`);
  console.log(`───────────────────────────────────────────────`);

  if (allResults.violations.length === 0) {
    console.log(`\n  🎉 Tất cả đều tuân thủ! Không phát hiện vi phạm.`);
    return;
  }

  // Nhóm theo section
  const bySection = {};
  allResults.violations.forEach(v => {
    if (!bySection[v.section]) bySection[v.section] = [];
    bySection[v.section].push(v);
  });

  const sectionNames = {
    'A-Config':     '[A] Cấu hình InternalApi:Clients (appsettings.json) — R1-R4',
    'B-Controller': '[B] AdminApi/PartnerApi Controller — V2 Compliance',
    'C-HTTP':       '[C] HTTP Internal Call trong IntegrationService — L1-L7',
    'D-Controller': '[D] Domain Service Controller — V2 Attributes ([RequireAdmin]/[RequirePartner]/[RequireBusiness])',
    'E-Headers':    '[E] InternalAuthHandler — 7 Headers H1-H7',
    'F-Env':        '[F] Cấu hình 3 môi trường & Docker Secrets — R3,R5,R6',
  };

  for (const [section, violations] of Object.entries(bySection)) {
    const fails = violations.filter(v => v.severity === 'FAIL');
    const warns = violations.filter(v => v.severity === 'WARN');

    console.log(`\n  ── ${sectionNames[section] || section} ──`);
    console.log(`  ❌ ${fails.length} lỗi  ⚠️ ${warns.length} cảnh báo`);

    [...fails, ...warns].forEach(v => {
      const icon = v.severity === 'FAIL' ? '❌' : '⚠️ ';
      const ruleInfo = v.rule ? `[${v.rule}]` : '';
      console.log(`  ${icon} ${ruleInfo} ${v.file}${v.line ? `:${v.line}` : ''}`);
      if (isVerbose || v.severity === 'FAIL') {
        console.log(`     └─ ${v.detail}`);
      }
    });
  }

  console.log(`\n───────────────────────────────────────────────`);
  console.log(`  💡 Dùng --verbose để xem chi tiết tất cả.`);
  console.log(`  💡 Dùng --json để xuất JSON cho CI/CD.`);
  console.log(`  💡 Dùng --service=invoice để kiểm tra 1 service.`);
  console.log(`═══════════════════════════════════════════════════\n`);

  if (allResults.summary.fail > 0) {
    console.log(`❌ Có ${allResults.summary.fail} vi phạm bắt buộc (FAIL). Vui lòng sửa trước khi merge.\n`);
  }
}

main();
