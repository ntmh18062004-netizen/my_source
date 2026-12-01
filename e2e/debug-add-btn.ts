/**
 * Debug script: kiểm tra điều gì xảy ra khi bấm nút "Thêm" trên MISA
 */
import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'vi-VN',
    storageState: 'exports/clone-results/misa-deposit/auth.json',
  });
  const page = await context.newPage();

  await page.goto('https://actasp.misa.vn/app/BA/BADepositWithdraw/BADepositWithdrawList/Deposit', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(3000);
  console.log('URL hiện tại:', page.url());
  console.log('Title:', await page.title());

  // Tìm tất cả button có chữ "Thêm"
  const addBtns = page.locator('button:has-text("Thêm")');
  const count = await addBtns.count();
  console.log(`\nTìm thấy ${count} button có chữ "Thêm":`);
  for (let i = 0; i < count; i++) {
    const btn = addBtns.nth(i);
    const text = (await btn.textContent())?.trim().substring(0, 60);
    const cls = (await btn.getAttribute('class'))?.substring(0, 80);
    const visible = await btn.isVisible();
    console.log(`  [${i}] "${text}" | class="${cls}" | visible=${visible}`);
  }

  // Thử bấm từng nút với .click() thực sự (Playwright click chuẩn)
  for (let idx = 1; idx < count; idx++) {  // Bắt đầu từ 1 (bỏ "Thêm nhanh")
    const btn = addBtns.nth(idx);
    const text = (await btn.textContent())?.trim().substring(0, 60);
    console.log(`\n=== 🖱️ Bấm nút [${idx}]: "${text}" ===`);

    // Playwright click thực sự (mô phỏng chuột)
    await btn.click({ timeout: 5000 });
    await page.waitForTimeout(2000);

    console.log('URL:', page.url().substring(0, 100));

    // Kiểm tra URL thay đổi (sub-page)
    const currentUrl = page.url();
    if (!currentUrl.includes('BADepositWithdrawList/Deposit')) {
      console.log('🔀 Sub-page navigation!');
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `exports/clone-results/misa-deposit/screenshots/debug-subpage-${idx}.png`, fullPage: true });
      
      // Trích fields trên sub-page
      const fields = await page.evaluate(`
        (function() {
          var fs = [];
          document.querySelectorAll('input:not([type="hidden"]), select, textarea, [contenteditable="true"]').forEach(function(el) {
            var id = el.id;
            var label = '';
            if (id) {
              var lbl = document.querySelector('label[for="' + id + '"]');
              if (lbl) label = (lbl.textContent || '').trim();
            }
            if (!label) {
              var p = el.closest('td, .field, .form-group, .form-item, [class*="field"], [class*="row"]');
              if (p) {
                var lbl = p.querySelector('label, .label, [class*="label"]');
                if (lbl) label = (lbl.textContent || '').trim();
              }
            }
            if (!label) label = el.getAttribute('placeholder') || el.getAttribute('aria-label') || '';
            var rect = el.getBoundingClientRect();
            if (rect.width > 10 && rect.height > 10) {
              fs.push({
                tag: el.tagName.toLowerCase(),
                type: el.getAttribute('type') || '',
                label: label,
                placeholder: el.getAttribute('placeholder') || '',
                name: el.getAttribute('name') || '',
                className: (el.className || '').substring(0, 80),
                top: Math.round(rect.top), left: Math.round(rect.left),
              });
            }
          });
          fs.sort(function(a,b) { return a.top - b.top || a.left - b.left; });
          return fs;
        })()
      `);
      console.log(`📋 Sub-page form fields: ${fields.length}`);
      fields.forEach((f: any, i: number) => {
        console.log(`  [${i}] ${f.label || '(none)'} | ${f.tag}[${f.type}] | pos=(${f.top}, ${f.left}) | class="${f.className}"`);
      });
      break; // Đã tìm thấy sub-page, thoát loop
    }

    // Kiểm tra dialog MISA (đợi lâu hơn)
    await page.waitForTimeout(1000);
    let found = false;
    for (const sel of ['[role="dialog"]', '.ms-dialog', '.ms-dialog-wrapper', '.modal:not(.modal-background)', '.ms-popup', '[class*="dialog-wrapper"]']) {
      const el = page.locator(sel).first();
      if (await el.count() > 0 && await el.isVisible().catch(() => false)) {
        const inputCount = await el.locator('input:not([type="hidden"]), select, textarea').count();
        const cls = await el.getAttribute('class');
        console.log(`  Dialog: ${sel} | class="${cls?.substring(0, 80)}" | inputs=${inputCount}`);
        if (inputCount > 0) {
          found = true;
          await el.screenshot({ path: `exports/clone-results/misa-deposit/screenshots/debug-dialog-${idx}.png` });
          console.log('  📸 Đã chụp dialog');
          break;
        }
      }
    }
    
    if (!found) {
      // Tìm bất kỳ phần tử mới nào có input fields
      const allInputs = page.locator('input:not([type="hidden"]), select, textarea');
      const totalInputs = await allInputs.count();
      console.log(`  Tổng số inputs trên trang: ${totalInputs}`);
      
      // Chụp screenshot debug
      await page.screenshot({ path: `exports/clone-results/misa-deposit/screenshots/debug-nothing-${idx}.png`, fullPage: true });
      console.log('  📸 Đã chụp fullpage debug');
    }
    break;
  }

  console.log('\n🔒 Đóng browser sau 5s...');
  await page.waitForTimeout(5000);
  await browser.close();
}

main().catch(console.error);
