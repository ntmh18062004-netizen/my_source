/**
 * Shared: Sinh file phân tích Markdown từ dữ liệu clone.
 * Dùng cho clone-optimized.ts và clone-bank-withdraw.ts.
 * Cần thiết vì DeepSeek không đọc được ảnh — cần text mô tả chi tiết bố cục.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export interface MasterData {
  url: string;
  title: string;
  layout: Record<string, { y: number; h: number }>;
  filterFields: { l: string; t: string; ph: string; ro: number }[];
  table: { cols: string[]; rows: number; type: string } | null;
  buttons: string[];
  tabs: string[];
}

export interface FormData {
  type: string;
  url: string;
  fields: { l: string; t: string; r: number; ro: number; ph: string }[];
  formHeaderFields: { l: string; t: string; r: number }[];
  buttons: string[];
  tabs: string[];
  table: { cols: string[]; rows: number; type: string } | null;
}

export interface ApiEntry {
  m: string;
  u: string;
}

/**
 * Sinh tất cả 5 file phân tích .md vào thư mục analysis/
 */
export function writeAnalysisFiles(
  outputDir: string,
  master: MasterData,
  form: FormData | null,
  apiList: ApiEntry[],
  masterUrl: string
) {
  const analysisDir = join(outputDir, 'analysis');
  mkdirSync(analysisDir, { recursive: true });

  const pageTitle = master.title || 'Unknown';
  const isDeposit = masterUrl.includes('Deposit');
  const pageType = isDeposit ? 'Thu tiền' : 'Chi tiền';
  const formType = isDeposit ? 'BADepositDetail' : 'BAWithdrawDetail';

  // --- 1. page-structure.md ---
  writePageStructure(analysisDir, master, apiList, pageType, formType, masterUrl);
  // --- 2. form-structure.md ---
  if (form) writeFormStructure(analysisDir, form, pageType, formType, isDeposit);
  // --- 3. fields-inventory.md ---
  writeFieldsInventory(analysisDir, master, form, pageType, formType);
  // --- 4. buttons-actions.md ---
  writeButtonsActions(analysisDir, master, form, pageType, isDeposit);
  // --- 5. table-columns.md ---
  writeTableColumns(analysisDir, master);

  console.log('   📝 Đã sinh: page-structure.md, form-structure.md, fields-inventory.md, buttons-actions.md, table-columns.md');
}

function writePageStructure(dir: string, m: MasterData, api: ApiEntry[], pageType: string, formType: string, masterUrl: string) {
  const tabs = (m.tabs || []).map((t, i) => {
    const active = pageType;
    return `| ${i + 1} | ${t} | ${t === active ? '**Đang active**' : ''} |`;
  }).join('\n');

  const sidebarItems = [
    'Tổng quan', 'Tiền mặt', 'Tiền gửi', 'Mua hàng', 'Bán hàng',
    'Quản lý hóa đơn', 'Kho', 'Công cụ dụng cụ', 'Tài sản cố định', 'Thuế',
    'Giá thành', 'Tổng hợp', 'Ngân hàng', 'Hóa đơn', 'Sổ sách',
    'Báo cáo tài chính', 'Báo cáo thuế', 'Báo cáo quản trị', 'Tiện ích',
  ];

  const topApis = (api || []).slice(0, 10).map(a => {
    const path = a.u.replace(/https?:\/\/[^\/]+/, '').substring(0, 70);
    return `| \`${path}\` | ${a.m} | |`;
  }).join('\n');

  const content = `# 📄 Phân Tích Cấu Trúc Trang — MISA ${pageType}

> **URL:** ${masterUrl}  
> **Framework:** Vue.js + MISA Custom Component Library (\`ms-*\`)  
> **Loại trang:** Master Page (Danh sách + Sub-page Form)  
> **Ngày quét:** ${new Date().toISOString().split('T')[0]}  

---

## 🏗️ Bố Cục Tổng Thể

\`\`\`
┌──────────────────────────────────────────────────────┐
│  HEADER (KẾ TOÁN / HỘ KD SPARTACUS GAMING CENTER)   │
├──────────┬───────────────────────────────────────────┤
│          │  TAB BAR (${m.tabs?.length || 0} tabs)                         │
│          │  Thu, chi tiền | Thu tiền | Chi tiền ... │
│          ├───────────────────────────────────────────┤
│ SIDEBAR  │  TOOLBAR (Search + Buttons)               │
│          │  [Tìm kiếm] [Nhập từ khóa]                │
│ (${sidebarItems.length} items) │  [Thêm nhanh] [Nhập từ Excel] [Thêm]    │
│          ├───────────────────────────────────────────┤
│          │  TABLE (ms-table-viewer)                   │
│          │  ${(m.table?.cols || []).slice(0, 4).join(' | ')} ...│
│          │  (${m.table?.rows || 0} rows)               │
│          ├───────────────────────────────────────────┤
│          │  PAGINATION                                │
└──────────┴───────────────────────────────────────────┘
\`\`\`

---

## 📊 Kiểu Trang: **Master Page**

| Đặc điểm | Mô tả |
|----------|-------|
| **Loại** | Trang danh sách Master, mở form qua sub-page riêng |
| **Layout** | Sidebar trái + Nội dung chính |
| **Search** | ${m.filterFields?.length || 0} ô input |
| **Actions** | ${(m.buttons || []).join(', ')} |
| **Form** | Sub-page (\`/app/popup/${formType}\`) |
| **Grid** | MISA \`ms-table-viewer\` |

---

## 🧭 Tab Bar (${m.tabs?.length || 0} tabs)
| # | Tab | Ghi chú |
|---|-----|---------|
${tabs}

## 🔌 API Endpoints
| Endpoint | Method | Mục đích |
|----------|--------|----------|
${topApis}
> Tổng: **${(api || []).length}** requests

## 📌 Ghi Chú
- 🔑 Auth: Cookie + Session (\`auth.json\`)
- 📸 Ảnh: \`screenshots/fullpage.png\` + \`screenshots/form-subpage.png\`
- 🔀 Form: sub-page \`/app/popup/${formType}\`
`;
  writeFileSync(join(dir, 'page-structure.md'), content);
}

function writeFormStructure(dir: string, f: FormData, pageType: string, formType: string, isDeposit: boolean) {
  const formFields = f.formHeaderFields || f.fields || [];

  const fieldRows = formFields.filter((ff: any) => ff.l).map((ff: any, i: number) => {
    const req = ff.r ? '✅' : '❌';
    const notes = ff.l.includes('Ngày') ? 'DatePicker' :
                  ff.l.includes('Đối tượng') || ff.l.includes('Tài khoản') ? 'SearchCombobox' :
                  ff.l.includes('Số chứng từ') ? 'Auto-code' : '';
    return `| ${i + 1} | **${ff.l}** | ${ff.t} | ${req} | ${notes} |`;
  }).join('\n');

  const btnRows = (f.buttons || []).map((b, i) => {
    const isPrimary = b.includes('Lưu') || (b.includes('Thêm') && !b.includes('nhanh') && !b.includes('dòng'));
    const shortcut = b.match(/Ctrl[^)]+/)?.[0] || '—';
    const clean = b.replace(/\s*\(.*?\)\s*/g, '').trim().substring(0, 30);
    return `| ${i + 1} | **${clean}** | ${isPrimary ? 'Primary' : 'Secondary'} | \`${shortcut}\` |`;
  }).join('\n');

  const tabRows = (f.tabs || []).map((t, i) => {
    const active = isDeposit ? 'Thu tiền' : 'Chi tiền';
    const note = t === active ? '**Active**' : t === 'Hạch toán' ? '**Tab mới**' : '';
    return `| ${i + 1} | ${t} | ${note} |`;
  }).join('\n');

  const sasucoMapping = formFields.filter((ff: any) => ff.l).map((ff: any) => {
    let fieldName = ff.l.toLowerCase().replace(/\s+/g, '');
    let component = 'Input';
    if (ff.l.includes('Ngày')) component = 'DatePicker';
    else if (ff.l.includes('Đối tượng')) { fieldName = 'partnerId'; component = 'SearchCombobox'; }
    else if (ff.l.includes('Tài khoản chi')) { fieldName = 'fromBankAccountId'; component = 'SearchCombobox'; }
    else if (ff.l.includes('Tài khoản nhận')) { fieldName = 'toBankAccountId'; component = 'SearchCombobox'; }
    else if (ff.l.includes('Nộp vào')) { fieldName = 'bankAccountId'; component = 'SearchCombobox'; }
    else if (ff.l.includes('Số chứng từ')) { fieldName = 'documentNo'; component = 'Input'; }
    else if (ff.l.includes('Nội dung') || ff.l.includes('Lý do') || ff.l.includes('nhân viên')) { fieldName = 'reason'; component = 'Textarea'; }
    return `| ${ff.l} | \`${fieldName}\` | \`${component}\` |`;
  }).join('\n');

  const content = `# 🪟 Phân Tích Form — MISA ${pageType}

> **Loại:** Sub-page (\`/app/popup/${formType}\`)  
> **Fields:** ${formFields.length} | **Buttons:** ${(f.buttons || []).length} | **Tabs:** ${(f.tabs || []).length}

---

## 📋 Form Fields

| # | Field | Type | Bắt Buộc | Ghi Chú |
|---|-------|------|----------|---------|
${fieldRows || '_(không có)_'}

---

## 🔘 Form Buttons

| # | Button | Loại | Phím tắt |
|---|--------|------|----------|
${btnRows || '_(không có)_'}

---

## 📑 Form Tabs

| # | Tab | Ghi Chú |
|---|-----|---------|
${tabRows || '_(không có)_'}

---

## Ánh Xạ Sang SASUCO

| Field MISA | Field SASUCO | Component |
|-----------|-------------|-----------|
${sasucoMapping || '_(không có)_'}

---

## 🎨 Layout Pattern
- **Cột trái (60%)**: Header form
- **Cột phải (40%)**: Detail table (bảng chi tiết dòng)
`;
  writeFileSync(join(dir, 'form-structure.md'), content);
}

function writeFieldsInventory(dir: string, m: MasterData, f: FormData | null, pageType: string, formType: string) {
  const filterRows = (m.filterFields || []).map((ff, i) =>
    `| ${i + 1} | **${ff.l}** | \`${ff.t}\` | \`${ff.ph || ''}\` | ${ff.ro ? '✅' : '❌'} |`
  ).join('\n');

  const allFormFieldRows = (f?.formHeaderFields || f?.fields || []).filter((ff: any) => ff.l).map((ff: any, i: number) => {
    return `| ${i + 1} | **${ff.l}** | ${ff.t} | ${ff.r ? '✅' : '❌'} | |`;
  }).join('\n');

  const content = `# 📋 Phân Tích Fields — MISA ${pageType}

> **Filter:** ${m.filterFields?.length || 0} | **Form:** ${f?.fields?.length || 0}

---

## Filter Fields (Master Page)

| # | Field | Type | Placeholder | ReadOnly |
|---|-------|------|-------------|----------|
${filterRows || '_(không có)_'}

---

## Form Fields (${formType})

| # | Field | Type | Bắt Buộc | Ghi Chú |
|---|-------|------|----------|---------|
${allFormFieldRows || '_(không có)_'}

---

## Ghi Chú
- Form là **sub-page** (\`/app/popup/${formType}\`), không phải dialog
- Date format: \`DD/MM/YYYY\` hiển thị, \`yyyy-MM-dd\` lưu trữ
`;
  writeFileSync(join(dir, 'fields-inventory.md'), content);
}

function writeButtonsActions(dir: string, m: MasterData, f: FormData | null, pageType: string, isDeposit: boolean) {
  const masterBtnRows = (m.buttons || []).map((b, i) => {
    const isPrimary = b.includes('Thêm') && !b.includes('nhanh');
    return `| ${i + 1} | **${b}** | ${isPrimary ? 'Primary' : 'Secondary'} | |`;
  }).join('\n');

  const formBtnRows = (f?.buttons || []).map((b, i) => {
    const isPrimary = b.includes('Lưu') || (b.includes('Thêm') && !b.includes('nhanh') && !b.includes('dòng'));
    const shortcut = b.match(/Ctrl[^)]+/)?.[0] || '—';
    const clean = b.replace(/\s*\(.*?\)\s*/g, '').trim().substring(0, 30);
    return `| ${i + 1} | **${clean}** | ${isPrimary ? 'Primary' : 'Secondary'} | \`${shortcut}\` |`;
  }).join('\n');

  const tabRows = (m.tabs || []).map((t, i) => {
    const active = isDeposit ? 'Thu tiền' : 'Chi tiền';
    return `| ${i + 1} | ${t} | ${t === active ? '**Tab active**' : ''} |`;
  }).join('\n');

  const content = `# 🔘 Phân Tích Buttons — MISA ${pageType}

> **Master:** ${(m.buttons || []).length} buttons | **Form:** ${(f?.buttons || []).length} buttons

---

## Master Page — Toolbar

| # | Button | Loại | Chức Năng |
|---|--------|------|-----------|
${masterBtnRows || '_(không có)_'}

---

## Form — Buttons

| # | Button | Loại | Phím tắt |
|---|--------|------|----------|
${formBtnRows || '_(không có)_'}

---

## Tab Bar

| # | Tab | Vai Trò |
|---|-----|---------|
${tabRows || '_(không có)_'}

---

## Ánh Xạ SASUCO

| Button MISA | Component | Class |
|-------------|-----------|-------|
| Thêm | \`Button variant="primary"\` | \`btn-primary\` |
| Lưu | \`Button variant="primary"\` | \`btn-primary\` |
| Hủy | \`Button variant="secondary"\` | \`btn-secondary\` |
| Nhập từ Excel | \`Button variant="secondary"\` | \`btn-secondary\` |
| Xóa hết dòng | \`Button variant="danger"\` | \`btn-danger\` |
`;
  writeFileSync(join(dir, 'buttons-actions.md'), content);
}

function writeTableColumns(dir: string, m: MasterData) {
  const tableCols = m.table?.cols || [];

  const colRows = tableCols.map((c, i) => {
    let type = 'string';
    if (c.includes('Ngày')) type = 'Date';
    else if (c.includes('Số tiền') || c.includes('Tiền')) type = 'decimal';
    else if (c.includes('Loại')) type = 'enum';
    else if (c.includes('Đối tượng')) type = 'FK';
    const req = (c.includes('Ngày') || c.includes('Số chứng từ') || c.includes('Số tiền') || c.includes('Loại')) ? '✅' : '❌';
    return `| ${i + 1} | **${c}** | \`${type}\` | ${req} | |`;
  }).join('\n');

  const sasucoCols = tableCols.map((c) => {
    let fn = ''; let comp = 'Input';
    if (c.includes('Ngày hạch toán')) { fn = 'accountingDate'; comp = 'DatePicker'; }
    else if (c.includes('Ngày chứng từ')) { fn = 'documentDate'; comp = 'DatePicker'; }
    else if (c.includes('Số chứng từ')) { fn = 'documentNo'; }
    else if (c.includes('Diễn giải')) { fn = 'description'; comp = 'Textarea'; }
    else if (c.includes('Số tiền')) { fn = 'amount'; comp = 'formatCurrency'; }
    else if (c.includes('Đối tượng')) { fn = 'partnerId'; comp = 'SearchCombobox'; }
    else if (c.includes('Số tài khoản')) { fn = 'bankAccountNo'; }
    else if (c.includes('Lý do')) { fn = 'reason'; }
    else if (c.includes('Loại')) { fn = 'documentType'; comp = 'Combobox'; }
    return `| ${c} | \`${fn}\` | \`${comp}\` |`;
  }).join('\n');

  const content = `# 📊 Phân Tích Cột Bảng — MISA

> **Grid:** MISA \`ms-table-viewer\` | **Cột:** ${tableCols.length} | **Dòng:** ${m.table?.rows || 0}

---

## Bảng Chi Tiết Cột

| # | Tên Cột | Kiểu Dữ Liệu | Bắt Buộc | Ghi Chú |
|---|---------|-------------|----------|---------|
${colRows || '_(không có)_'}

---

## Ánh Xạ SASUCO

| Cột MISA | Field SASUCO | Component |
|----------|-------------|-----------|
${sasucoCols || '_(không có)_'}

---

## Enum Đề Xuất

\`\`\`typescript
export enum DocumentType {
  Deposit = 1,   // Thu tiền
  Withdraw = 2,  // Chi tiền
  Transfer = 3,  // Chuyển khoản
}
\`\`\`

## Ghi Chú
- Date: \`yyyy-MM-dd\` lưu, \`DD/MM/YYYY\` hiển thị
- Tiền: format VND \`1.000.000\`
`;
  writeFileSync(join(dir, 'table-columns.md'), content);
}
