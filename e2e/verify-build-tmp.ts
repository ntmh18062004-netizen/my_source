import { chromium } from 'playwright'

async function main() {
  const browser = await chromium.connectOverCDP('http://localhost:9222')
  const context = browser.contexts()[0]
  const page = context.pages().find(p => p.url().includes('localhost:3002') || p.url().includes('localhost:3000'))
  if (!page) { console.log('NO TAB'); return }
  const base = page.url().includes('3002') ? 'http://localhost:3002' : 'http://localhost:3000'

  const errs: string[] = []
  page.on('pageerror', e => errs.push('pageerror: ' + e.message))
  page.on('console', msg => { if (msg.type() === 'error' && !/checkLoginEvents|ERR_CONNECTION_REFUSED|401|TokenManager/.test(msg.text())) errs.push(msg.text()) })

  await page.goto(`${base}/#/tai-san/tai-san/danh-sach-tai-san`, { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(2500)
  const overlay = await page.locator('vite-error-overlay').count()
  console.log('Vite error overlay present:', overlay > 0)
  await page.screenshot({ path: 'e2e/tmp-build-check.png' })
  console.log('errors:', JSON.stringify(errs))
  await browser.close()
}
main().catch(e => { console.error('ERROR', e); process.exit(1) })
