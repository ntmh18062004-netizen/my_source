// Kiểm tra đủ 5 mục bắt buộc (Phạm vi, Mô tả tóm tắt, Sơ đồ sequence, Mô tả từng bước, Luồng liên quan).
const REQUIRED_SECTIONS = [
  { rule: 'BR-01', keywords: [/ph[aạ]m\s*vi/i], label: 'Phạm vi' },
  { rule: 'BR-02', keywords: [/m[oôố]\s*t[aả].*t[oó]m\s*t[aắ]t/i, /t[oó]m\s*t[aắ]t.*nghi[eệ]p\s*v[uụ]/i], label: 'Mô tả tóm tắt nghiệp vụ' },
  { rule: 'BR-03', keywords: [/s[oơ]\s*đ[oồ]/i], label: 'Sơ đồ sequence' },
  { rule: 'BR-04', keywords: [/m[oôố]\s*t[aả].*t[uừ]ng\s*b[uướ][cớ]/i, /(^|\n)\s*(#{1,4}\s*)?b[uướ][cớ]\s*1\b/i], label: 'Mô tả từng bước' },
  { rule: 'BR-05', keywords: [/lu[oồ]ng.*li[eê]n\s*quan/i, /nghi[eệ]p\s*v[uụ].*li[eê]n\s*quan/i], label: 'Luồng nghiệp vụ liên quan' },
];

export function check(filePath, code) {
  const issues = [];
  for (const section of REQUIRED_SECTIONS) {
    const found = section.keywords.some((re) => re.test(code));
    if (!found) {
      issues.push({ level: 'ERROR', rule: section.rule, message: `Thiếu mục bắt buộc "${section.label}" — bổ sung heading tương ứng.`, line: null });
    }
  }
  return issues;
}
