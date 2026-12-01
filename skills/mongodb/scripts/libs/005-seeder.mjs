// MK-13..MK-14 — Kiem tra Seeder: co kiem tra ton tai truoc insert, co entry method Seed*Async
export function check(filePath, code) {
  const issues = [];

  // MK-13: Co kiem tra ton tai truoc Insert
  const hasExistenceCheck = /\bAnyAsync\b|\bCountDocumentsAsync\b|\bCountAsync\b|\bExistsAsync\b/.test(code);
  const hasInsert = /\bInsertOneAsync\b|\bInsertManyAsync\b|\bBulkWriteAsync\b/.test(code);

  if (hasInsert && !hasExistenceCheck) {
    issues.push({
      level: 'WARN', rule: 'MK-13',
      message: `Seeder có Insert nhưng không kiểm tra tồn tại trước. Dùng AnyAsync/CountDocumentsAsync để tránh trùng lặp.`,
      line: null,
    });
  }

  // MK-14: Co method SeedSystemAsync hoac tuong tu
  if (!/\bSeed\w*Async\b/.test(code) && !/\bSeedSystem\b/.test(code)) {
    issues.push({
      level: 'WARN', rule: 'MK-14',
      message: `Seeder không có method SeedSystemAsync hoặc SeedAsync. Nên có một entry method rõ ràng.`,
      line: null,
    });
  }

  return issues;
}
