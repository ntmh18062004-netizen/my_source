import { test as setup, expect } from '@playwright/test'

/**
 * Đăng nhập 1 lần bằng tài khoản #1 (E2E_USER/E2E_PASS) rồi lưu storageState.
 * Nhãn ô nhập bám aria-label của LoginPage (SsoApp). Không in mật khẩu ra log.
 */
const ACCOUNT = process.env.E2E_ACCOUNT && process.env.E2E_ACCOUNT !== '1' ? process.env.E2E_ACCOUNT : ''
const AUTH_FILE = ACCOUNT ? `playwright/.auth/taisanapp-${ACCOUNT}.json` : 'playwright/.auth/taisanapp.json'

setup('đăng nhập', async ({ page }) => {
  const user = ACCOUNT ? process.env[`E2E_USER_${ACCOUNT}`] : process.env.E2E_USER
  const pass = ACCOUNT ? process.env[`E2E_PASS_${ACCOUNT}`] : process.env.E2E_PASS
  if (!user || !pass) throw new Error('Thiếu E2E_USER/E2E_PASS (hoặc E2E_USER_N/E2E_PASS_N khi đặt E2E_ACCOUNT=N) trong .env.e2e.local')

  await page.goto('/#/auth/login')
  await page.getByLabel(/Mã số thuế.*số điện thoại|Tên đăng nhập/i).fill(user)
  await page.getByLabel('Mật khẩu').fill(pass)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/auth\/login/, { timeout: 30_000 })
  await page.context().storageState({ path: AUTH_FILE })
})
