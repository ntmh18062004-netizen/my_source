// MK-06..MK-08 — Kiem tra Repository: ke thua BaseRepository<T>, constructor dung, filter DomainId/IsDeleted
import { basename } from 'node:path';

function findRepositoryMethods(code) {
  const methods = [];
  const cleaned = code.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1))
    .replace(/(?<!https?:)\/\/.*$/gm, '');
  const lines = cleaned.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/(?:public|protected|private)\s+(?:async\s+)?(?:Task<([^>]*)>|Task|void|(\w+))\s+(\w+)\s*\(/);
    if (!m) continue;

    const methodName = m[3];
    const classMatch = cleaned.match(/class\s+(\w+)/);
    if (classMatch && methodName === classMatch[1]) continue; // Bo qua constructor

    const charIndex = cleaned.split('\n').slice(0, i).join('\n').length + (i > 0 ? 1 : 0) + line.indexOf(m[0]);
    let j = cleaned.indexOf('{', charIndex + m[0].length);
    if (j === -1) continue;
    const start = j;
    j++;
    let depth = 0;
    while (j < cleaned.length && depth >= 0) {
      if (cleaned[j] === '{') depth++;
      else if (cleaned[j] === '}') { depth--; if (depth < 0) break; }
      j++;
    }
    const body = cleaned.substring(start + 1, j);

    const isQuery = /\b(Find|Get|Query|Count|Exists|List|Search|Paged|All)\b/.test(methodName);
    methods.push({ name: methodName, body, line: i + 1, isQuery });
  }
  return methods;
}

export function check(filePath, code) {
  const issues = [];
  const fileName = basename(filePath);

  // MK-06: Ke thua BaseRepository<T>
  if (!/\bBaseRepository\s*</.test(code) && !/\bIBaseRepository\s*</.test(code)) {
    issues.push({ level: 'ERROR', rule: 'MK-06', message: `Repository "${fileName}" không kế thừa BaseRepository<T> hoặc IBaseRepository<T>.`, line: null });
  }

  // MK-07: Constructor co IMongoDatabase/MongoDbContext + truyen collection name
  const ctorMatch = code.match(/public\s+\w+\(([\s\S]*?)\)\s*(?::\s*base\(([\s\S]*?)\))?\s*\{/);
  if (ctorMatch) {
    const params = ctorMatch[1];
    const baseArgs = ctorMatch[2] || '';
    const hasDb = /\b(IMongoDatabase|MongoDbContext)\b/.test(params);
    const hasCollectionName = /CollectionName[s]?\./.test(baseArgs) || /CollectionName[s]?\./.test(params);

    if (!hasDb) {
      issues.push({ level: 'WARN', rule: 'MK-07', message: `Repository constructor không nhận IMongoDatabase hoặc MongoDbContext.`, line: null });
    }
    if (!hasCollectionName) {
      issues.push({ level: 'WARN', rule: 'MK-07', message: `Repository constructor không truyền hằng số CollectionNames lên base.`, line: null });
    }
  }

  // MK-08: Query custom filter DomainId + IsDeleted
  for (const m of findRepositoryMethods(code)) {
    const hasDomainIdFilter = /\bDomainId\b/.test(m.body) || /\bdomainId\b/.test(m.body);
    const hasIsDeletedFilter = /\bIsDeleted\b/.test(m.body) || /\bisDeleted\b/.test(m.body);

    if (m.isQuery && !hasDomainIdFilter) {
      issues.push({
        level: 'WARN', rule: 'MK-08',
        message: `Method "${m.name}" là query nhưng không filter DomainId. Mọi query phải filter DomainId để phân vùng tenant.`,
        line: m.line,
      });
    }
    if (m.isQuery && !hasIsDeletedFilter) {
      issues.push({
        level: 'WARN', rule: 'MK-08',
        message: `Method "${m.name}" là query nhưng không filter IsDeleted. Nên filter IsDeleted = false.`,
        line: m.line,
      });
    }
  }

  return issues;
}
