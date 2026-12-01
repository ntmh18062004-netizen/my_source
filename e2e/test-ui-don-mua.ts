/**
 * Script TEST UI — Đơn mua: kiểm tra field mapping FE-BE
 * 
 * Chạy: npx tsx e2e/test-ui-don-mua.ts
 * 
 * Mục tiêu: Xác minh tất cả field có label trong form đều được truyền lên payload
 */
import { chromium, Browser, BrowserContext, Page } from 'playwright';

const CONFIG = {
  route: '#/ketoan/mua-hang/don-mua',
  formName: 'Đơn mua hàng',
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

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // ── Network capture ──
  const capturedPayloads: { method: string; url: string; body: string }[] = [];
  page.on('request', (req) => {
    if ((req.method() === 'POST' || req.method() === 'PUT') && req.postData()) {
      const body = req.postData()!;
      if (!req.url().includes('/auth/') && !req.url().includes('/login')) {
        capturedPayloads.push({ method: req.method(), url: req.url(), body });
      }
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
    }

    // ── Navigate ──
    console.log('📋 Navigate đến Đơn mua...');
    await page.goto(`${AUTH.baseUrl}/${CONFIG.route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(CONFIG.pageLoadWaitTime);
    await page.getByRole('button', { name: /Đã hiểu|OK/i }).click({ timeout: 3000 }).catch(() => {});

    // ── Mở dialog Thêm ──
    console.log('📋 Click Thêm...');
    await page.locator(CONFIG.addButtonSelector).click({ timeout: 5000 });
    await page.waitForTimeout(CONFIG.waitTime);

    // ── Kiểm tra dialog ──
    const dialog = page.locator('[role="dialog"]');
    const dialogVisible = await dialog.isVisible({ timeout: 3000 }).catch(() => false);
    if (!dialogVisible) {
      console.log('❌ Dialog không mở được!');
      return;
    }
    console.log('✅ Dialog đã mở');

    // ── Quét fields trong dialog ──
    const fields = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      if (!dialog) return [];
      
      const labels = dialog.querySelectorAll('label');
      return Array.from(labels).map((l, i) => {
        const text = l.textContent?.replace(/\*/g, '').trim() || '';
        const forAttr = l.getAttribute('for') || '';
        let inputElement: Element | null = null;
        if (forAttr) {
          inputElement = dialog.querySelector(`#${forAttr}, [data-qa*="${forAttr}"]`);
        }
        // Tìm input/data-qa gần nhất
        if (!inputElement) {
          const parent = l.closest('.space-y-1, .flex > div');
          if (parent) {
            inputElement = parent.querySelector('input, textarea, select, [data-qa]');
          }
        }
        if (!inputElement) {
          // Walk siblings
          let next = l.nextElementSibling;
          while (next && !inputElement) {
            inputElement = next.querySelector('input, textarea, select, [data-qa]') || (next.matches('input, textarea, select, [data-qa]') ? next : null);
            next = next.nextElementSibling;
          }
        }
        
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

    // ── Fill editable fields ──
    console.log('\n📋 Fill dữ liệu test...');
    const editableFields = fields.filter(f => !f.readonly && !f.disabled && f.dataQa);
    const filledData: Record<string, string> = {};

    // Counter for unique test values
    let counter = 0;

    for (const f of editableFields) {
      const dq = f.dataQa;
      counter++;
      
      try {
        // Combobox fields: try to click and select first option
        if (f.role === 'combobox' || dq.startsWith('sel_') || f.tag === 'select') {
          if (f.tag === 'select' || f.role === 'combobox') {
            // For native select
            const selectLocator = page.locator(`[role="dialog"] [data-qa="${dq}"]`);
            if (await selectLocator.count() > 0) {
              const options = await selectLocator.locator('option').all();
              if (options.length > 1) {
                await selectLocator.selectOption({ index: 1 });
                filledData[dq] = 'selected-option-1';
                console.log(`   ✅ ${f.label} → chọn option`);
                continue;
              }
            }
          }
          
          // TableSearchCombobox: click trigger → search input → select
          const container = page.locator(`[role="dialog"] [data-qa="${dq}"]`);
          if (await container.count() > 0) {
            // Click the combobox trigger button (search icon)
            const triggerBtn = container.locator('button').first();
            if (await triggerBtn.count() > 0) {
              await triggerBtn.click({ force: true, timeout: 3000 });
              await page.waitForTimeout(800);
              
              // Look for popover/command
              const popoverSearch = page.locator('[data-slot="command-input"], [cmdk-input]').first();
              if (await popoverSearch.count() > 0 && await popoverSearch.isVisible({ timeout: 2000 }).catch(() => false)) {
                await popoverSearch.fill('a');
                await page.waitForTimeout(1500);
                
                // Click first option
                const firstOption = page.locator('[data-slot="command-item"], [cmdk-item]').first();
                if (await firstOption.count() > 0 && await firstOption.isVisible({ timeout: 2000 }).catch(() => false)) {
                  await firstOption.click();
                  await page.waitForTimeout(500);
                  filledData[dq] = 'selected-combobox';
                  console.log(`   ✅ ${f.label} → chọn combobox item`);
                  continue;
                }
              }
            }
            console.log(`   ⚠️ ${f.label} → không mở được combobox popover`);
          }
          continue;
        }

        // Text input / datepicker
        const input = page.locator(`[role="dialog"] [data-qa="${dq}"]`).first();
        if (await input.count() > 0) {
          const tag = await input.evaluate(el => el.tagName.toLowerCase());
          if (tag === 'input') {
            let testValue: string;
            const label = f.label.toLowerCase();
            if (label.includes('diễn giải') || label.includes('mô tả')) testValue = `Test diễn giải #${counter}`;
            else if (label.includes('ngày')) testValue = '01/07/2026';
            else if (label.includes('liên hệ')) testValue = `Nguyễn Văn Test ${counter}`;
            else if (label.includes('nợ') || label.includes('ngày')) testValue = '30';
            else testValue = `TEST-VALUE-${counter}`;
            
            await input.fill(testValue);
            filledData[dq] = testValue;
            console.log(`   ✅ ${f.label} → "${testValue}"`);
          }
        } else {
          console.log(`   ❌ ${f.label} → không tìm thấy input với data-qa="${dq}"`);
        }
      } catch (e: any) {
        console.log(`   ❌ ${f.label} → LỖI: ${e.message?.substring(0, 80)}`);
      }
    }

    console.log(`\n   📝 Đã fill ${Object.keys(filledData).length}/${editableFields.length} field`);

    // ── Screenshot trước khi lưu ──
    await page.screenshot({ path: 'test-results/test-ui-don-mua-before-save.png', fullPage: true });

    // ── Click Lưu ──
    console.log('\n📋 Click Lưu...');
    await page.locator(CONFIG.saveButtonSelector).click({ timeout: 5000 });
    await page.waitForTimeout(CONFIG.saveWaitTime);

    // ── Kiểm tra toast lỗi ──
    const toastError = page.locator('[data-sonner-toast]').first();
    const toastVisible = await toastError.isVisible({ timeout: 1000 }).catch(() => false);
    if (toastVisible) {
      const toastText = await toastError.textContent();
      console.log(`   ⚠️ Toast: "${toastText}"`);
    } else {
      console.log('   ✅ Không có toast lỗi');
    }

    // ── Phân tích payload ──
    console.log('\n' + '═'.repeat(60));
    console.log('📊 PHÂN TÍCH PAYLOAD');
    console.log('═'.repeat(60));

    if (capturedPayloads.length === 0) {
      console.log('\n❌ KHÔNG BẮT ĐƯỢC API CALL nào!\n');
      console.log('Có thể do:');
      console.log('  - Form validation chặn (required field chưa fill)');
      console.log('  - API gọi qua WebSocket hoặc khác origin');
      console.log('  - Backend không chạy');
    } else {
      for (const p of capturedPayloads) {
        console.log(`\n📡 ${p.method} ${p.url}`);
        try {
          const parsed = JSON.parse(p.body);
          const keys = Object.keys(parsed);
          console.log(`   Payload keys (${keys.length}): ${keys.join(', ')}`);
          
          // Kiểm tra field có label nào thiếu trong payload
          const labelFieldMapping: Record<string, string[]> = {
            'Nhà cung cấp': ['accountObjectId'],
            'Địa chỉ': ['accountObjectAddress'],
            'Mã số thuế': ['accountObjectTaxCode'],
            'Người liên hệ': ['contactName'],
            'Diễn giải': ['description'],
            'Nhân viên mua hàng': ['employeeId'],
            'Điều khoản TT': ['paymentTerm'],
            'Số ngày nợ': ['dueDays'],
            'Ngày đơn hàng': ['orderDate'],
            'Số đơn hàng': ['orderCode'],
            'Tình trạng': ['orderStatus'],
            'Ngày giao hàng': ['deliveryDate'],
            'Tổng tiền': ['totalAmount'],
          };

          console.log('\n   ── Field có label → kiểm tra payload ──');
          for (const [label, expectedKeys] of Object.entries(labelFieldMapping)) {
            const hasAny = expectedKeys.some(k => k in parsed || keys.some(pk => pk.toLowerCase().includes(k.toLowerCase())));
            if (hasAny) {
              console.log(`   ✅ ${label} → có trong payload`);
            } else {
              const fieldInfo = fields.find(f => f.label === label);
              const isReadonly = fieldInfo?.readonly;
              console.log(`   ${isReadonly ? '🔒' : '❌'} ${label} → ${isReadonly ? 'readonly (không cần gửi)' : 'THIẾU trong payload!'}`);
            }
          }

          // Kiểm tra details
          if (parsed.details && Array.isArray(parsed.details)) {
            console.log(`\n   📋 details (${parsed.details.length} dòng):`);
            if (parsed.details.length > 0) {
              const lineKeys = Object.keys(parsed.details[0]);
              console.log(`      Keys: ${lineKeys.join(', ')}`);
              
              const lineLabels = ['Mã hàng', 'Tên hàng', 'ĐVT', 'Số lượng', 'SL nhận', 'Đơn giá', 'Thành tiền', '% Thuế GTGT', 'Khoản mục CP'];
              for (const ll of lineLabels) {
                // Map label to expected key
                const mapping: Record<string, string> = {
                  'Mã hàng': 'itemId',
                  'Tên hàng': 'description', // itemName is sent as description
                  'ĐVT': 'unit',
                  'Số lượng': 'quantity',
                  'SL nhận': 'receivedQuantity',
                  'Đơn giá': 'unitPrice',
                  'Thành tiền': 'amount',
                  '% Thuế GTGT': 'taxRate',
                  'Khoản mục CP': 'costItemId',
                };
                const expKey = mapping[ll];
                const hasKey = lineKeys.some(k => k.toLowerCase() === expKey?.toLowerCase());
                console.log(`      ${hasKey ? '✅' : '❌'} ${ll} → ${hasKey ? 'có' : 'THIẾU'} trong payload (${expKey})`);
              }
            }
          } else {
            console.log('\n   ⚠️ details: KHÔNG có trong payload!');
          }

          console.log(`\n   📄 Payload đầy đủ:\n${JSON.stringify(parsed, null, 2)}`);
        } catch {
          console.log(`   ⚠️ Không parse được payload (có thể là raw text/upload)`);
          console.log(`   Body (first 500 chars): ${p.body.substring(0, 500)}`);
        }
      }
    }

    await page.screenshot({ path: 'test-results/test-ui-don-mua-result.png', fullPage: true });

  } catch (e: any) {
    console.log(`\n❌ LỖI: ${e.message}`);
    await page.screenshot({ path: 'test-results/test-ui-don-mua-error.png', fullPage: true });
  } finally {
    await browser.close();
    console.log('\n🏁 Test UI hoàn tất.');
  }
}

main().catch(console.error);
