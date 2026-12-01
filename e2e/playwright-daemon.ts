/**
 * Playwright DAEMON — Giữ browser luôn mở, tự động lưu session DÙNG CHUNG
 *
 * Dùng 1 lần duy nhất cho MỌI script clone:
 *   npx tsx e2e/playwright-daemon.ts
 *
 * Cổng CDP: http://localhost:9222
 * Session dùng chung: exports/clone-results/auth.json
 *
 * Script clone attach vào daemon qua: chromium.connectOverCDP('http://localhost:9222')
 * Sau khi clone xong, browser vẫn mở — không cần đăng nhập lại.
 * Dừng daemon: Ctrl+C (session tự lưu).
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const CONFIG = {
  // Mở trang MISA bất kỳ để login. Sau khi login xong, script clone sẽ tự navigate.
  startUrl: process.env.CLONE_URL || 'https://actasp.misa.vn',
  // Session DÙNG CHUNG cho tất cả script clone
  authFile: 'exports/clone-results/auth.json',
  cdpPort: 9222,
  viewport: { width: 1440, height: 900 },
};

function waitForEnter(prompt: string): Promise<void> {
  console.log('\n' + prompt);
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once('data', () => { process.stdin.pause(); resolve(); });
  });
}

async function main() {
  mkdirSync(join('exports', 'clone-results'), { recursive: true });

  // === LAUNCH BROWSER VỚI CDP ===
  const browser = await chromium.launch({
    headless: false,
    args: [`--remote-debugging-port=${CONFIG.cdpPort}`],
  });

  let storageState: any = undefined;
  if (existsSync(CONFIG.authFile)) {
    console.log('🔑 Tìm thấy session cũ, dùng lại...');
    storageState = CONFIG.authFile;
  } else {
    console.log('🆕 Chưa có session, sẽ đăng nhập mới.');
  }

  const context = await browser.newContext({
    viewport: CONFIG.viewport,
    locale: 'vi-VN',
    storageState,
  });
  const page = await context.newPage();

  // === MỞ TRANG MISA ===
  console.log(`🌐 Mở: ${CONFIG.startUrl}`);
  await page.goto(CONFIG.startUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(3000);
  console.log(`   URL hiện tại: ${page.url()}`);

  // === ĐĂNG NHẬP NẾU CẦN ===
  const currentUrl = page.url();
  if (currentUrl.includes('/login') || currentUrl.includes('/auth') || currentUrl.includes('/id/')) {
    console.log('🔐 Cần đăng nhập thủ công.');
    console.log('   Hãy đăng nhập vào MISA trên browser vừa mở.');
    await waitForEnter('⏳ Sau khi đăng nhập xong → BẤM ENTER...');
    console.log(`   URL sau đăng nhập: ${page.url()}`);

    // Lưu session ngay sau khi login
    await context.storageState({ path: CONFIG.authFile });
    console.log(`💾 Session đã lưu vào: ${CONFIG.authFile}`);
  } else if (!storageState) {
    // Không cần login (session cũ vẫn valid)
    await context.storageState({ path: CONFIG.authFile });
    console.log(`💾 Session đã lưu vào: ${CONFIG.authFile}`);
  } else {
    console.log('✅ Session còn hiệu lực, không cần đăng nhập lại.');
  }

  // === TỰ ĐỘNG LƯU SESSION MỖI 30 GIÂY ===
  const saveInterval = setInterval(async () => {
    try {
      await context.storageState({ path: CONFIG.authFile });
      process.stdout.write('.');
    } catch { /* browser có thể đã đóng */ }
  }, 30_000);

  // === GIỮ BROWSER MỞ MÃI ===
  console.log(`\n✅ DAEMON ĐÃ SẴN SÀNG!`);
  console.log(`   🌐 CDP: http://localhost:${CONFIG.cdpPort}`);
  console.log(`   📄 Session dùng chung: ${CONFIG.authFile}`);
  console.log(`   🔧 Chạy script clone: npx tsx e2e/clone-<ten>.ts`);
  console.log(`\n   📌 Browser sẽ luôn mở — không cần đăng nhập lại.`);
  console.log(`   🛑 Bấm Ctrl+C để dừng.\n`);

  // Đợi mãi (hoặc đến khi browser đóng)
  await new Promise<void>((resolve) => {
    const checkAlive = setInterval(() => {
      if (!browser.isConnected()) {
        clearInterval(checkAlive);
        clearInterval(saveInterval);
        resolve();
      }
    }, 2000);

    process.on('SIGINT', async () => {
      console.log('\n🛑 Đang dừng daemon...');
      clearInterval(checkAlive);
      clearInterval(saveInterval);
      await context.storageState({ path: CONFIG.authFile }).catch(() => {});
      console.log('💾 Đã lưu session lần cuối.');
      await browser.close().catch(() => {});
      console.log('🔒 Browser đã đóng.');
      resolve();
      process.exit(0);
    });
  });
}

main().catch((e) => { console.error('💥 Lỗi daemon:', e); process.exit(1); });
