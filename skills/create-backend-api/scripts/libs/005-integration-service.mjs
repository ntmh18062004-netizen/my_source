// IK-01..IK-02 — Kiem tra IntegrationService (Outbound: goi HTTP sang project khac)
import { basename } from 'node:path';
import { findPublicServiceMethods } from './000-shared-helpers.mjs';

export function check(filePath, code) {
  const issues = [];
  const fileName = basename(filePath);

  // IK-01: Co inject IHttpClientFactory
  if (!code.includes('IHttpClientFactory')) {
    issues.push({ level: 'ERROR', rule: 'IK-01', message: `IntegrationService "${fileName}" không inject IHttpClientFactory`, line: null });
  }

  // IK-02: Khong throw exception — luon tra ve ApiResponse voi Success=false
  for (const m of findPublicServiceMethods(code)) {
    if (/\bthrow\b/.test(m.body) && !/\bthrow\b[\s\S]*?catch/.test(m.body)) {
      issues.push({ level: 'WARN', rule: 'IK-02', message: `IntegrationService method "${m.name}" có throw. Không nên throw exception — trả về ApiResponse với Success=false.`, line: m.line });
    }
    if (!m.returnType.includes('ApiResponse')) {
      issues.push({ level: 'WARN', rule: 'IK-02', message: `IntegrationService method "${m.name}" không trả về ApiResponse<T>.`, line: m.line });
    }
  }

  return issues;
}
