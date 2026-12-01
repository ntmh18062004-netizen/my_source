/**
 * Script TEST UI — Chứng từ bán hàng: kiểm tra field mapping FE-BE
 *
 * Chạy: npx tsx e2e/test-ui-chung-tu-ban-hang.ts
 *
 * Mục tiêu: Xác minh master page render đúng cột, dialog mở được,
 * tất cả field có label trong dialog đều được truyền lên payload.
 */
import { chromium, Page } from 'playwright';

const CONFIG = {
  route: '#/ketoan/ban-hang/chung-tu-ban-hang',
  formName: 'Chứng từ bán hàng',
  addButtonSelector: '[data-qa="btn_them_moi"]',
  saveButtonSelector: '[data-qa="btn_luu"]',
  waitTime: 500,
  saveWaitTime: 2500,
  pageLoadWaitTime: 2000,
};

const AUTH = {
  baseUrl: 'http://localhost:3000',
  username: '0985908750',
  password: 'Hoadon@2022!#',
};

async function main() {
  console.log(`\n🧪 TEST UI — ${CONFIG.formName}`);
  console.log(`   Route: ${AUTH.baseUrl}/${CONFIG.route}`);
  console.log('═'.repeat(60));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page: Page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

  const capturedPayloads: { method: string; url: string; body: string }[] = [];
  page.on('request', (req) => {
    if ((req.method() === 'POST' || req.method() === 'PUT') && req.postData()) {
      const body = req.postData()!;
      if (!req.url().includes('/auth/') && !req.url().includes('/login')) {
        capturedPayloads.push({ method: req.method(), url: req.url(), body });
      }
    }
  });
  const capturedResponses: { url: string; status: number; body: string }[] = [];
  page.on('response', async (res) => {
    const url = res.url();
    if (url.includes('/sales/vouchers') && (res.request().method() === 'GET' || res.request().method() === 'POST')) {
      try {
        const body = await res.text();
        capturedResponses.push({ url, status: res.status(), body: body.slice(0, 3000) });
      } catch { /* ignore */ }
    }
  });

  try {
    // ── Login ──
    await page.goto(AUTH.baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);

    const passInput = page.locator('input[type="password"]').first();
    const needLogin = await passInput.isVisible({ timeout: 3000 }).catch(() => false);
    if (needLogin) {
      console.log('🔐 Đang đăng nhập...');
      await page.getByPlaceholder(/0123456789/).first().fill(AUTH.username);
      await passInput.fill(AUTH.password);
      await page.getByRole('button', { name: /Đăng nhập/i }).click();
      await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(2500);
    } else {
      console.log('✅ Đã có session, không cần login');
    }

    // ── Navigate trực tiếp qua hash route ──
    console.log('📋 Navigate đến Chứng từ bán hàng...');
    await page.goto(`${AUTH.baseUrl}/${CONFIG.route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);
    await page.getByRole('button', { name: /Đã hiểu|OK/i }).click({ timeout: 3000 }).catch(() => {});

    // ── Kiểm tra sidebar + tiêu đề trang ──
    const pageTitle = await page.locator('text=Chứng từ bán hàng').first().isVisible({ timeout: 5000 }).catch(() => false);
    console.log(`   ${pageTitle ? '✅' : '❌'} Tiêu đề trang "Chứng từ bán hàng" hiển thị`);

    const navItem = page.locator('[data-qa="nav_chung-tu-ban-hang"]');
    const navVisible = await navItem.isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`   ${navVisible ? '✅' : '❌'} Sidebar item "nav_chung-tu-ban-hang" hiển thị`);

    // ── Kiểm tra cột bảng master page ──
    const headerTexts = await page.locator('table thead th, [role="columnheader"]').allTextContents().catch(() => []);
    console.log(`   📊 Cột hiển thị: ${headerTexts.filter(Boolean).join(' | ')}`);

    await page.screenshot({ path: 'test-results/ctbh-01-master-page.png', fullPage: true });

    // ── Mở dialog Thêm ──
    console.log('\n📋 Click Thêm...');
    await page.locator(CONFIG.addButtonSelector).click({ timeout: 5000 });
    await page.waitForTimeout(CONFIG.waitTime);

    const dialog = page.locator('[role="dialog"]');
    const dialogVisible = await dialog.isVisible({ timeout: 3000 }).catch(() => false);
    if (!dialogVisible) {
      console.log('❌ Dialog không mở được!');
      await page.screenshot({ path: 'test-results/ctbh-error-no-dialog.png', fullPage: true });
      return;
    }
    console.log('✅ Dialog đã mở');
    await page.waitForTimeout(800); // chờ initCreate() gọi getDefault()

    await page.screenshot({ path: 'test-results/ctbh-02-dialog-create.png', fullPage: true });

    // ── Quét fields có label trong dialog ──
    const fields = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return [];
      const labels = dlg.querySelectorAll('label');
      return Array.from(labels).map((l, i) => {
        const text = l.textContent?.replace(/\*/g, '').trim() || '';
        let inputElement: Element | null = null;
        const parent = l.closest('.space-y-1');
        if (parent) inputElement = parent.querySelector('input, textarea, select, [data-qa]');
        const dq = inputElement?.getAttribute('data-qa') || '';
        const tag = inputElement?.tagName?.toLowerCase() || '';
        const role = inputElement?.getAttribute('role') || '';
        const readonly = inputElement?.hasAttribute('readonly') || false;
        const disabled = (inputElement as HTMLInputElement)?.disabled || false;
        return { index: i, label: text, dataQa: dq, tag, role, readonly, disabled };
      });
    });

    console.log(`\n📋 Tìm thấy ${fields.length} field có label:`);
    for (const f of fields) {
      const icon = f.readonly ? '🔒' : f.disabled ? '⛔' : '✅';
      console.log(`   ${icon} [${f.label}] data-qa="${f.dataQa}" tag=${f.tag} role=${f.role}`);
    }

    // ── Helper: chọn dòng đầu tiên trong TableSearchCombobox bằng bàn phím ──
    // (container tự render bảng kết quả riêng, không dùng cmdk) — click container → gõ 'a' → ArrowDown → Enter
    const selectFirstInCombobox = async (dataQa: string, label: string) => {
      const container = page.locator(`[role="dialog"] [data-qa="${dataQa}"]`);
      if (await container.count() === 0) { console.log(`   ⚠️ ${label} → không tìm thấy combobox`); return; }
      await container.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(300);
      const searchInput = container.locator('input').first();
      if (await searchInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchInput.fill('a');
        await page.waitForTimeout(1000);
        await searchInput.press('ArrowDown');
        await searchInput.press('Enter');
        await page.waitForTimeout(400);
        console.log(`   ✅ ${label} → đã chọn dòng đầu tiên`);
      } else {
        console.log(`   ⚠️ ${label} → không mở được input tìm kiếm`);
      }
    };

    console.log('\n📋 Chọn khách hàng qua combobox...');
    await selectFirstInCombobox('sel_khach_hang', 'Khách hàng');

    console.log('\n📋 Chọn mã hàng dòng #1...');
    await selectFirstInCombobox('sel_line_item_0', 'Mã hàng dòng #1');
    const qtyInput = page.locator('[data-qa="i_line_qty_0"]');
    if (await qtyInput.count() > 0) { await qtyInput.fill('2'); }
    const priceInput = page.locator('[data-qa="i_line_price_0"]');
    if (await priceInput.count() > 0) { await priceInput.fill('100000'); }

    // ── Fill text fields còn lại ──
    console.log('\n📋 Fill các field text...');
    const editableFields = fields.filter(f => !f.readonly && !f.disabled && f.dataQa && f.tag === 'input');
    const filledData: Record<string, string> = {};
    let counter = 0;
    for (const f of editableFields) {
      counter++;
      const input = page.locator(`[role="dialog"] [data-qa="${f.dataQa}"]`).first();
      if (await input.count() === 0) continue;
      const existing = await input.inputValue().catch(() => '');
      if (existing) { filledData[f.dataQa] = existing; continue; } // đã có giá trị từ default/combobox
      const label = f.label.toLowerCase();
      let testValue: string;
      if (label.includes('diễn giải') || label.includes('mô tả')) testValue = `Test diễn giải #${counter}`;
      else if (label.includes('ngày')) { continue; } // DatePicker xử lý riêng, giữ giá trị default
      else if (label.includes('liên hệ')) testValue = `Nguyễn Văn Test ${counter}`;
      else if (label.includes('tên khách hàng')) { continue; } // auto-fill từ combobox
      else if (label.includes('mã số thuế')) { continue; } // auto-fill từ combobox
      else if (label.includes('địa chỉ')) { continue; } // auto-fill từ combobox
      else testValue = `TEST-VALUE-${counter}`;
      try {
        await input.fill(testValue);
        filledData[f.dataQa] = testValue;
        console.log(`   ✅ ${f.label} → "${testValue}"`);
      } catch (e: any) {
        console.log(`   ❌ ${f.label} → LỖI: ${e.message?.substring(0, 80)}`);
      }
    }

    await page.screenshot({ path: 'test-results/ctbh-03-dialog-filled.png', fullPage: true });

    // ── Click Lưu ──
    console.log('\n📋 Click Lưu...');
    await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
    await page.waitForTimeout(CONFIG.saveWaitTime);

    const toastError = page.locator('[data-sonner-toast]').first();
    const toastVisible = await toastError.isVisible({ timeout: 1000 }).catch(() => false);
    if (toastVisible) {
      const toastText = await toastError.textContent();
      console.log(`   ℹ️ Toast: "${toastText}"`);
    }

    await page.screenshot({ path: 'test-results/ctbh-04-after-save.png', fullPage: true });

    // ── Phân tích payload ──
    console.log('\n' + '═'.repeat(60));
    console.log('📊 PHÂN TÍCH PAYLOAD & RESPONSE');
    console.log('═'.repeat(60));

    if (capturedPayloads.length === 0) {
      console.log('\n❌ KHÔNG BẮT ĐƯỢC API CALL nào! (validate chặn / API lỗi / backend không phản hồi)');
    } else {
      for (const p of capturedPayloads) {
        console.log(`\n📡 ${p.method} ${p.url}`);
        try {
          const parsed = JSON.parse(p.body);
          console.log(`   Payload keys (${Object.keys(parsed).length}): ${Object.keys(parsed).join(', ')}`);

          const labelFieldMapping: Record<string, string[]> = {
            'Mã khách hàng': ['accountObjectId'],
            'Tên khách hàng': ['accountObjectName'],
            'Mã số thuế': ['accountObjectTaxCode'],
            'Địa chỉ': ['accountObjectAddress'],
            'Người liên hệ': ['contactName'],
            'Nhân viên bán hàng': ['employeeId'],
            'Điều khoản thanh toán': ['paymentTermId'],
            'Diễn giải': ['description'],
            'Số chứng từ': ['refNo'],
            'Mã tra cứu HĐĐT': ['transactionId'],
          };
          console.log('\n   ── Field có label → kiểm tra payload ──');
          for (const [label, expectedKeys] of Object.entries(labelFieldMapping)) {
            const hasAny = expectedKeys.some(k => k in parsed);
            console.log(`   ${hasAny ? '✅' : '❌'} ${label} → ${hasAny ? 'có' : 'THIẾU'} trong payload`);
          }

          if (Array.isArray(parsed.details)) {
            console.log(`\n   📋 details (${parsed.details.length} dòng):`);
            if (parsed.details.length > 0) {
              console.log(`      Keys: ${Object.keys(parsed.details[0]).join(', ')}`);
            }
          } else {
            console.log('\n   ⚠️ details: KHÔNG có trong payload!');
          }

          console.log(`\n   📄 Payload đầy đủ:\n${JSON.stringify(parsed, null, 2)}`);
        } catch {
          console.log(`   ⚠️ Không parse được payload. Body: ${p.body.substring(0, 500)}`);
        }
      }
    }

    if (capturedResponses.length > 0) {
      console.log('\n' + '═'.repeat(60));
      console.log('📊 RESPONSE TỪ /sales/vouchers');
      console.log('═'.repeat(60));
      for (const r of capturedResponses) {
        console.log(`\n📡 ${r.status} ${r.url}`);
        console.log(r.body);
      }
    }

    if (consoleErrors.length > 0) {
      console.log('\n' + '═'.repeat(60));
      console.log(`⚠️ CONSOLE ERRORS (${consoleErrors.length})`);
      console.log('═'.repeat(60));
      consoleErrors.slice(0, 20).forEach(e => console.log(`   ${e}`));
    } else {
      console.log('\n✅ Không có console error nào');
    }

  } catch (e: any) {
    console.log(`\n❌ LỖI: ${e.message}`);
    await page.screenshot({ path: 'test-results/ctbh-error.png', fullPage: true });
  } finally {
    await browser.close();
    console.log('\n🏁 Test UI hoàn tất.');
  }
}

main().catch(console.error);
