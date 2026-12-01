// Kiểm tra tên file (.new.md/.modified.md) và vị trí (business-rules/.NeedApproval/).
import { basename } from 'node:path';

const NAME_RE = /\.(new|modified)\.md$/i;

export function check(filePath, code) {
  const issues = [];
  const fileName = basename(filePath);

  if (!NAME_RE.test(fileName)) {
    issues.push({ level: 'ERROR', rule: 'BR-00', message: 'Tên file phải kết thúc bằng ".new.md" (nghiệp vụ mới) hoặc ".modified.md" (nghiệp vụ thay đổi).', line: null });
  }

  const normalized = filePath.replace(/\\/g, '/');
  if (!/\/business-rules\/\.NeedApproval\//i.test(normalized)) {
    issues.push({ level: 'WARN', rule: 'BR-07', message: 'File không nằm trong thư mục business-rules/.NeedApproval/ — kiểm tra lại đường dẫn tạo file.', line: null });
  }

  return issues;
}
