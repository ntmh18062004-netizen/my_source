import { defineConfig, devices } from '@playwright/test'

/**
 * Cấu hình chạy UI thật cho nhóm "Tìm kiếm theo mọi cột" (tài sản đi thuê / cho thuê / cho mượn).
 * Chạy trên FE cô lập (Vite cổng 3090, proxy về BE cô lập 5820, Mongo test rs0 cổng 27117) — KHÔNG dùng DB dev.
 * Đăng nhập bằng token JWT được nạp sẵn qua storageState (xem scratchpad seed/ui-state), nên không cần SSO.
 * Lệnh: npx playwright test -c e2e/taisanapp/playwright.uitest.config.ts
 */
const storageState =
  process.env.UITEST_STORAGE_STATE ?? 'playwright/.auth/uitest.json'

export default defineConfig({
  testDir: './specs/tai-san',
  testMatch: /tim-kiem-theo-cot-nhom1\.spec\.ts$/,
  timeout: 90_000,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3090',
    testIdAttribute: 'data-qa',
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    storageState,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
