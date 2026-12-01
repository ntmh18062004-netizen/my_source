// ISK-01..ISK-02 — Kiem tra InternalService (Inbound: phuc vu du lieu cho project khac goi sang)
import { basename } from 'node:path';

export function check(filePath, code) {
  const issues = [];
  const fileName = basename(filePath);

  // ISK-01: Ke thua BaseService
  if (!/\bBaseService\b/.test(code)) {
    issues.push({ level: 'ERROR', rule: 'ISK-01', message: `InternalService "${fileName}" nên kế thừa BaseService`, line: null });
  }

  // ISK-02: Inject Repository truc tiep
  if (!/\b[Rr]epository\b/.test(code)) {
    issues.push({ level: 'WARN', rule: 'ISK-02', message: `InternalService "${fileName}" không thấy inject Repository. InternalService có toàn quyền truy cập dữ liệu local.`, line: null });
  }

  return issues;
}
