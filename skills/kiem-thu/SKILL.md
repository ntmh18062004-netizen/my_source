---
name: kiem-thu
description: "Quy trình kiểm thử UI/API tự động cho SASUCO Invoice. Dùng khi: test, kiểm thử, viết test case, chạy UI test, E2E, automation, tester, screenshot, verify UI, check flow, kiểm tra luồng nghiệp vụ, Playwright, luồng test, kịch bản test, tạo bug, báo cáo kết quả test."
argument-hint: "Mô tả chức năng hoặc màn hình cần test..."
---

# Kiểm Thử UI/API — SASUCO Invoice

## Yêu Cầu Bắt Buộc

- **Dev server:** `http://localhost:3000` — **KHÔNG** khởi động lại, không chạy `npm run dev`
- **MCP `kiemthu-mcp` phải đang kết nối** — ghi kết quả, tạo bug dùng MCP tools
- **testRunId** — yêu cầu user cung cấp, hoặc dùng `get_active_runs` để lấy
- **Tài khoản kiểm thử** — xem `.github/assets/account-test.md`

---

## MCP Tools — Test Management

| Nhu cầu | Tool | Tham số bắt buộc |
|---------|------|-----------------|
| Lấy danh sách TestRun đang chạy | `get_active_runs` | `projectCode` (tùy chọn) |
| Thống kê tổng thể 1 run | `get_run_summary` | `testRunId` |
| Tạo TestCase mới | `create_test_case` | `testRunId`, `title` |
| Đọc chi tiết TestCase | `get_test_case_detail` | `testCaseId`, `testRunId` |
| Nộp kết quả test | `submit_test_result` | `taskId`(=testCaseId), `testRunId`, `status`, `projectCode` |
| Tạo bug từ testcase fail | `create_bug` | `testRunId`, `title`, `description` |

## MCP Tools — Bug Tracker

| Nhu cầu | Tool |
|---------|------|
| Xem bugs cần xử lý | `get_bugs_for_frontend(agentType="FrontendWeb")` |
| Nộp kết quả retest | `frontend_reply` |
| Ghi nhận files đã sửa | `create_fix_note` |

---

## Quy Trình Thực Thi — Như Con Người (BẮT BUỘC)

> Mỗi test case thực hiện đúng 4 bước theo thứ tự dưới đây. **Không bỏ bước, không đảo thứ tự.**

---

### B1 — Chuyển Đến Màn Hình Cần Test

```ts
await login(page);
await page.goto(`${BASE_URL}/#/<route-của-màn-hình>`);
await page.waitForLoadState('domcontentloaded');
await page.waitForTimeout(800);
```

- Gắn logger network/console ngay đầu test: `attachNetworkConsoleLogger(page)`
- Chỉ navigate 1 lần duy nhất — không reload giữa chừng trừ khi đang verify kết quả

---

### B2 — Kiểm Tra & Cập Nhật Locator, Rồi Fill Dữ Liệu

#### B2.1 — Kiểm tra locator index

1. Đọc `index-screen.md` → tìm URL màn hình
2. **Nếu đã có locator file** → đọc file locator → lấy danh sách `data-qa` selectors
3. **Nếu chưa có** → chụp `browser_snapshot` (1 lần) → trích xuất tất cả `data-qa` → tạo file locator mới → cập nhật `index-screen.md`

#### B2.2 — Fill dữ liệu theo locator

Fill **tất cả** các trường có trong locator file:

```ts
// Mở dialog / form
await page.locator('[data-qa="btn_them_moi"]').click();
await page.waitForTimeout(400);

// Fill từng trường theo locator file
await page.locator('[data-qa="i_ma"]').fill('KH001');
await page.locator('[data-qa="i_ten"]').fill('Nguyễn Văn A');
// Custom select (Radix/combobox) — dùng click + lựa chọn
await page.locator('[data-qa="sel_trang_thai"]').click();
await page.locator('[data-qa="opt_hoat_dong"]').click();
```

#### B2.3 — Quét Toàn Bộ Element Tương Tác, Tìm Thiếu data-qa

> **Quy tắc:** Không dò từng trường một. Chạy 1 lần quét toàn bộ DOM → ra kết quả đầy đủ → so sánh với locator index → fix code → cập nhật locator → chạy lại test.

**Bước 1 — Quét DOM, xuất file kết quả**

Chạy đoạn này trong `page.evaluate()` (hoặc thêm vào đầu spec khi debug):

```ts
const scanResult = await page.evaluate(() => {
  // Tất cả loại element tương tác cần có data-qa
  const SELECTORS = [
    'input:not([type="hidden"])',
    'textarea',
    'button',
    'select',
    '[role="combobox"]',
    '[role="listbox"]',
    '[role="option"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[role="tab"]',
    '[role="dialog"] button',
    '[data-slot]',
  ].join(',');

  const elements = Array.from(document.querySelectorAll(SELECTORS));

  return elements.map(el => ({
    tag:     el.tagName.toLowerCase(),
    type:    el.getAttribute('type') ?? '',
    role:    el.getAttribute('role') ?? '',
    dataQa:  el.getAttribute('data-qa') ?? '',        // rỗng = THIẾU data-qa
    name:    el.getAttribute('name') ?? '',
    id:      el.getAttribute('id') ?? '',
    placeholder: (el as HTMLInputElement).placeholder ?? '',
    text:    el.textContent?.trim().slice(0, 40) ?? '',
    visible: (el as HTMLElement).offsetParent !== null,
  }));
});

// In ra console để review
console.log('[SCAN] Tổng elements:', scanResult.length);
console.table(scanResult);

// Lọc ra những element THIẾU data-qa (visible + không phải icon button rỗng)
const missing = scanResult.filter(e =>
  e.dataQa === '' &&
  e.visible &&
  (e.text || e.placeholder || e.name || e.id)
);
console.log('[SCAN MISSING data-qa]', missing.length, 'elements:');
missing.forEach(e =>
  console.log(`  ${e.tag}[type="${e.type}"] name="${e.name}" id="${e.id}" placeholder="${e.placeholder}" text="${e.text}"`)
);
```

**Bước 2 — So sánh kết quả quét với locator index**

Lấy danh sách `data-qa` đã biết từ locator file, so sánh:

```ts
// Các data-qa đã được đặt tên trong locator file (copy từ file locator)
const knownQa = new Set([
  'btn_them_moi', 'i_keyword', 'sel_trang_thai',
  'i_ma', 'i_ten', 'btn_luu', 'btn_huy',
  // ... paste toàn bộ từ locator file
]);

const inDomButNotInLocator = scanResult
  .filter(e => e.dataQa !== '' && !knownQa.has(e.dataQa));

const missingDataQaEntirely = scanResult
  .filter(e => e.dataQa === '' && e.visible && (e.text || e.placeholder || e.name));

console.log('[NEW data-qa — chưa có trong locator file]:', inDomButNotInLocator.map(e => e.dataQa));
console.log('[THIẾU data-qa trong DOM — cần thêm vào source]:', missingDataQaEntirely.length);
missingDataQaEntirely.forEach(e =>
  console.log(`  → ${e.tag} name="${e.name}" placeholder="${e.placeholder}" text="${e.text}"`)
);
```

**Bước 3 — Fix code: thêm `data-qa` vào source**

Với mỗi element thiếu `data-qa` từ kết quả quét:

1. Tìm component trong source (`grep_search` theo `name`, `placeholder`, hoặc text)
2. Thêm `data-qa` theo quy tắc đặt tên: `i_` (input), `sel_` (select/combobox), `btn_` (button), `dt_` (date), `ta_` (textarea), `fi_` (file input)
3. **Không sửa logic** — chỉ thêm attribute `data-qa` vào JSX

```tsx
// Trước
<input name="email" placeholder="Nhập email" />

// Sau
<input data-qa="i_email" name="email" placeholder="Nhập email" />
```

**Bước 4 — Cập nhật locator file**

Sau khi fix code, bổ sung vào file locator markdown:

```markdown
| i_email | input | Email liên hệ | required |
| dt_ngay_sinh | input[date] | Ngày sinh | optional |
| sel_loai_khach | combobox | Loại khách hàng | required |
```

**Bước 5 — Chạy lại test**

```bash
npx playwright test "e2e/<spec-file>.spec.ts" --project=chromium --reporter=line
```

Nếu vẫn còn missing → lặp lại từ Bước 1.

**Sau khi phát hiện locator thiếu → fix code ngay, cập nhật locator file, không để sai cho lần sau.**

---

### B3 — Bấm Nút Nghiệp Vụ Để Gọi API

> Thiết lập listener **TRƯỚC** khi bấm nút, await kết quả **SAU** khi bấm.

```ts
// ✅ Đúng: setup listener trước, await sau khi click
const apiResult = watchNextApiCall(page, '/api/khach-hang');

await page.locator('[data-qa="btn_luu"]').click();

const { status, body, ok } = await apiResult;
```

Các nút nghiệp vụ tương ứng:

| Hành động | Locator thường gặp | API method |
|-----------|-------------------|------------|
| Thêm mới | `btn_them_moi` → form → `btn_luu` | POST |
| Sửa | `btn_sua` (trên row) → form → `btn_luu` | PUT |
| Xóa | `btn_xoa` (trên row) → `btn_xac_nhan` | DELETE |
| Đổi trạng thái | `btn_doi_trang_thai` | PATCH |
| Tìm kiếm / Filter | `i_keyword` fill → debounce 800ms | GET |

---

### B4 — Đọc Console + Network Logs Để Phân Tích

> Sau mỗi lần gọi API, **phải đọc và log** kết quả để xác định pass/fail — không chỉ dựa vào "không crash".

```ts
// Log kết quả API call từ B3
console.log(`[API] ${status}`, ok ? '✅' : '❌', JSON.stringify(body).slice(0, 300));

// Phán đoán kết quả
if (ok) {
  // Thành công: verify toast + dữ liệu trong table
  const toast = page.locator('[role="status"]');
  await expect(toast).toBeVisible({ timeout: 3000 });

  await page.reload();
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(600);
  const rows = await page.locator('table tbody tr').count();
  expect(rows).toBeGreaterThanOrEqual(1);
} else {
  // Thất bại: log toàn bộ body để tạo bug
  console.log('[API ERROR DETAIL]', JSON.stringify(body, null, 2));
  // → tạo bug qua MCP nếu lỗi sai logic server
}
```

#### Bảng Phán Đoán Kết Quả

| Status | `body.success` | Ý nghĩa | Xử lý |
|--------|---------------|---------|-------|
| 200/201 | `true` | Thành công | Assert toast + verify table |
| 400 | `false` | Lỗi validate server | Log `body.errorDetails`, tạo bug nếu data đúng mà vẫn lỗi |
| 404 | — | Endpoint chưa có / sai route | Kiểm tra BASE_URL, tạo bug server |
| 500 | `false` | Lỗi server | Log full body, tạo bug ngay |
| `ok=false` | — | Network lỗi | Kiểm tra `[NET FAIL]` log, xem URL |

#### Đọc Console Logs (tự động từ `attachNetworkConsoleLogger`)

```
[BROWSER ERROR]   → lỗi runtime React, crash component
[BROWSER WARNING] → warning từ app (API lỗi nhẹ)
[NET FAIL]        → request bị block, CORS, timeout
[NET 4xx/5xx]     → API trả lỗi HTTP
```

---

## Dữ Liệu Tiên Quyết — Dùng API, Không Dùng UI Form (BẮT BUỘC)

> Dữ liệu **cần có trước khi test** (danh mục, master data...) → dùng `page.evaluate()` gọi API thẳng.  
> Bước B2-B4 ở trên (fill form → click submit) chỉ dùng để **test tính năng UI**, không phải tạo data.

### Pattern chuẩn — idempotent (GET trước POST)

```ts
const BASE_INDEX = 'http://100.126.0.1:5100'; // lấy từ .env.devlocal

const result = await page.evaluate(async ({ baseUrl, payload }) => {
  const token = localStorage.getItem('vtn_access_token');
  const H = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
  // Kiểm tra tồn tại trước
  const list = await fetch(`${baseUrl}/api/base/v1/customers?pageSize=50`, { headers: H })
    .then(r => r.json()).catch(() => null);
  const found = list?.data?.items?.find((i: { code: string }) => i.code === payload.code);
  if (found) return { skipped: true, id: found.id };
  // Tạo mới
  const res = await fetch(`${baseUrl}/api/base/v1/customers`, {
    method: 'POST', headers: H, body: JSON.stringify(payload)
  }).then(r => r.json()).catch(() => null);
  return { skipped: false, id: res?.data?.id, ok: res?.success };
}, { baseUrl: BASE_INDEX, payload: { code: 'KH001', name: 'Nguyễn Văn A', status: 1 } });

console.log('[SETUP KH001]', result.skipped ? 'skip' : `created ${result.id}`);
```

> **Lưu ý quan trọng:** Dùng **URL tuyệt đối** (ví dụ `http://100.126.0.1:5100`) — không dùng đường dẫn tương đối như `/api/...` (sẽ gọi vào `localhost:3000` → 404).

### Các API thường dùng (BaseIndex `http://100.126.0.1:5100`)

| Thực thể | Endpoint | Method |
|---------|----------|--------|
| Khách hàng | `/api/base/v1/customers` | POST |
| Nhà cung cấp | `/api/base/v1/suppliers` | POST |
| Đơn vị tính | `/api/base/v1/units` | POST |
| Sản phẩm | `/api/base/v1/products` | POST |
| Nhân viên | `/api/base/v1/employees` | POST |
| TK ngân hàng | `/api/base/v1/bank-accounts` | POST |
| Loại TSCĐ | `/api/base/v1/fixed-asset-types` | POST |
| Tài sản cố định | `/api/base/v1/fixed-assets` | POST |

---

## Ghi Kết Quả Và Tạo Bug (Sau B4)

### Submit kết quả MCP

```
submit_test_result(
  taskId=<testCaseId>,
  testRunId=<testRunId>,
  status="Passed" | "Failed" | "Blocked",
  projectCode=<"SSO"|"INVOICE"|"BASE_INDEX"|"KETOAN_HKD">,
  outputActual="...",   ← điền khi Failed/Blocked
)
```

Ghi **ngay sau khi test xong** từng test case — không gộp nhiều case.

### Tạo bug khi Failed

```
create_bug(
  testRunId=<testRunId>,
  title="...",
  description="Steps tái tạo + actual vs expected + response body",
  testCaseId="...",
  endpoint="...",
  httpMethod="POST|GET|...",
  screenUrl="http://localhost:3000/#/..."
)
```

> ⚠️ **KHÔNG** truyền `projectCode` vào `create_bug` — gây lỗi 500.  
> ⚠️ **KHÔNG** tạo bug khi chưa đọc response body — thiếu dữ liệu phân tích.

---

## Chẩn Đoán Lỗi Playwright

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| Selector không found | Locator file sai / overlay đang chặn | Xem B2.3, đóng overlay trước |
| `intercepts pointer events` | Dialog từ test trước chưa đóng | `page.locator('[role="alertdialog"] button').last().click()` |
| `Target page has been closed` | App gọi `window.close()` sau action | Navigate 1 lần từ đầu test |
| API 401 liên tục | Token hết hạn | Gọi `login()` trong `beforeEach` |
| `[NET 404]` trên BaseIndex API | URL sai — dùng tương đối thay vì tuyệt đối | Dùng URL tuyệt đối `http://100.126.0.1:5100` |

### Đóng overlay còn sót trước khi thao tác

```ts
const overlay = page.locator('[data-slot="alert-dialog-overlay"][data-state="open"]');
if (await overlay.count() > 0) {
  await page.locator('[role="alertdialog"] button').last().click();
  await page.waitForTimeout(400);
}
```

---

## Locators — Thư Mục & Cấu Trúc

- **Thư mục:** `.github/agents/locator-test/locators/`
- **Chỉ mục:** `.github/agents/locator-test/index-screen.md`

Mỗi file locator ghi lại:
- **URL** màn hình
- **Page selectors**: `data-qa` của filters, buttons, table action
- **Dialog selectors**: `data-qa` của từng input, select, button trong dialog
- **Ghi chú**: endpoint API chính, loại validate (client/server), native select vs Radix

---

## Checklist Validate UI (Màn Hình Có Table)

### Filters
- [ ] Nhập keyword → debounce 800ms → API GET → table phản ánh đúng
- [ ] Nút Reset → filter về mặc định → `data.total` = tổng

### Table
- [ ] Dữ liệu đúng theo filter
- [ ] Mỗi row: Sửa → dialog có dữ liệu đúng; Xóa → ConfirmDialog

### Dialogs (Thêm/Sửa)
- [ ] Để trống bắt buộc → bấm Lưu → inline error + toast (client-side)
- [ ] Điền sai format → blur → inline error realtime
- [ ] Điền đầy đủ → bấm Lưu → `success=true` → toast + table cập nhật
- [ ] Lỗi backend (`success=false`) → ValidationErrorDialog (không dùng toast)

### Dialogs (Xóa)
- [ ] Xác nhận → `success=true` → toast + row biến khỏi table

---

## Điều Cấm

- ❌ Tạo dữ liệu tiên quyết qua UI form (dùng API `page.evaluate` thay thế)
- ❌ Dùng URL tương đối `/api/...` trong `page.evaluate` fetch — phải dùng URL tuyệt đối
- ❌ Bỏ B4 (đọc logs) — không được đoán kết quả mà không đọc response
- ❌ Tạo bug thiếu response body — phải log đủ trước khi tạo bug
- ❌ Gộp kết quả nhiều test case — `submit_test_result` ngay sau từng case
- ❌ Truyền `projectCode` vào `create_bug` — gây lỗi 500
- ❌ Tự gọi `backend_reply` — đây là việc của Backend team
- ❌ Snapshot nhiều hơn 1 lần / màn hình — chỉ snapshot khi chưa có locator
- ❌ Bỏ cập nhật `index-screen.md` khi tạo locator file mới

---

## Enum Nhanh

| Enum | Giá trị |
|------|---------|
| `status` (submit_test_result) | `Passed` · `Failed` · `Blocked` |
| `priority` (create_test_case) | `Low` · `Medium` · `High` · `Critical` |
| `agentType` | `FrontendWeb` · `FrontendApp` |

---

## Báo Cáo Kết Quả

```
✅/❌ [Tên test] — status=[Passed/Failed/Blocked] — [tóm tắt ngắn]
```
