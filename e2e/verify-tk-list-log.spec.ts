import { test, expect } from '@playwright/test'

/**
 * Verify: log "[TKApiService.list]" xuất hiện trên Console khi tải danh sách Tài khoản.
 * Cần biến môi trường: E2E_USER, E2E_PASS (nạp từ .env.e2e.local qua playwright.config.ts).
 */
test('TKApiService.list logs backend ApiResponse to console', async ({ page }) => {
  const logLines: string[] = []
  const allConsole: string[] = []
  page.on('console', async (msg) => {
    const text = msg.text()
    allConsole.push(text)
    if (text.includes('TKApiService.list') || text.includes('TKApiService.getTree') || text.includes('📋 Data')) {
      logLines.push(text)
      for (const arg of msg.args()) {
        try {
          const val = await arg.jsonValue()
          if (val && typeof val === 'object') logLines.push('DATA_OBJECT: ' + JSON.stringify(val))
        } catch { /* ignore */ }
      }
    }
  })

  page.on('response', async (res) => {
    if (res.url().includes('master/accounts')) {
      let body = ''
      try { body = (await res.text()).slice(0, 600) } catch { /* */ }
      console.log(`ACCOUNTS_NET ${res.status()} ${res.url()}\n   -> ${body}`)
    }
  })
  page.on('requestfailed', (req) => {
    if (req.url().includes('account') || req.url().includes('5301')) {
      console.log(`REQ_FAILED ${req.method()} ${req.url()} :: ${req.failure()?.errorText}`)
    }
  })
  page.on('request', (req) => {
    if (req.url().includes('master/accounts')) console.log(`REQ_SENT ${req.method()} ${req.url()}`)
  })

  const user = process.env.E2E_USER
  const pass = process.env.E2E_PASS
  const base = process.env.E2E_BASE_URL || 'http://localhost:3000'
  expect(user, 'E2E_USER phải có trong .env.e2e.local').toBeTruthy()

  await page.goto(base, { waitUntil: 'domcontentloaded' })

  const passInput = page.locator('input[type="password"]').first()
  if (await passInput.isVisible({ timeout: 8000 }).catch(() => false)) {
    await page.getByPlaceholder(/0123456789/).first().fill(user!)
    await passInput.fill(pass!)
    await page.getByRole('button', { name: /Đăng nhập/i }).click()
    await passInput.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(2500)
  }

  // App dùng HASH router → đổi hash để vào trang Tài khoản (client-side, giữ phiên)
  await page.evaluate(() => { window.location.hash = '#/ketoan/danh-muc/tai-khoan' })
  await page.waitForTimeout(3500)

  // Đóng popup thông báo nếu có
  await page.getByRole('button', { name: /Đã hiểu/i }).click({ timeout: 4000 }).catch(() => {})
  await page.waitForTimeout(1000)

  // Bấm "Làm mới" để ép gọi lại API list
  await page.getByRole('button', { name: /Làm mới/i }).click({ timeout: 4000 }).catch(() => {})
  await page.waitForTimeout(3500)

  console.log('FINAL URL:', page.url())
  console.log('CAPTURED TK LOG LINES:\n' + (logLines.join('\n') || '(none)'))
  console.log('CONSOLE TAIL:\n' + allConsole.slice(-25).join('\n'))
  await page.screenshot({ path: 'test-results/tk-list-final.png', fullPage: false })

  expect(logLines.some((l) => l.includes('[TKApiService.getTree]') || l.includes('[TKApiService.list]'))).toBeTruthy()
})
