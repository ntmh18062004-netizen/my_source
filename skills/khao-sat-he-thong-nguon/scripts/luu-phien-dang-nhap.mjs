#!/usr/bin/env node
/**
 * luu-phien-dang-nhap.mjs — Mở trình duyệt có giao diện để NGƯỜI DÙNG tự đăng nhập
 * vào hệ thống nguồn, sau đó lưu session (cookie + localStorage) ra file JSON.
 *
 * Mọi script crawl sau đó dùng lại file này qua `storageState`, nên agent KHÔNG bao
 * giờ cần biết tài khoản/mật khẩu của người dùng.
 *
 * Cách dùng:
 *   node luu-phien-dang-nhap.mjs --url https://he-thong-nguon.vn --out auth.json
 *   node luu-phien-dang-nhap.mjs --url ... --out auth.json --cho-selector ".main-nav"
 *
 * Script tự phát hiện "đã đăng nhập xong" theo thứ tự ưu tiên:
 *   1. --cho-selector xuất hiện (chắc chắn nhất, nên truyền nếu biết)
 *   2. --cho-url <regex> khớp URL hiện tại
 *   3. Mặc định: URL không còn chứa login/signin/dang-nhap VÀ đứng yên 5 giây
 *
 * Lưu ý: script chạy nền được nhưng cần người dùng thao tác trên cửa sổ trình duyệt,
 * nên hãy báo người dùng trước khi chạy.
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/** Playwright không cài cạnh skill — nạp từ project của người dùng
 *  (--playwright-root → thư mục đang chạy → cây cha của nó). */
function napChromium(goc) {
  const thuMuc = []
  if (goc) thuMuc.push(resolve(goc))
  let cur = process.cwd()
  for (let i = 0; i < 6; i++) { thuMuc.push(cur); const cha = resolve(cur, '..'); if (cha === cur) break; cur = cha }
  for (const d of thuMuc) {
    if (existsSync(join(d, 'node_modules', '@playwright', 'test'))) {
      return createRequire(join(d, 'package.json'))('@playwright/test').chromium
    }
  }
  console.error('✖ Không tìm thấy @playwright/test. Chạy từ project đã cài Playwright, hoặc truyền --playwright-root.')
  process.exit(3)
}

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1]])
    return acc
  }, [])
)

const URL = args.url
const OUT = resolve(args.out || 'auth.json')
const CHO_SELECTOR = args['cho-selector']
const CHO_URL = args['cho-url']
const TIMEOUT = Number(args.timeout || 300000) // 5 phút

if (!URL) {
  console.error('Thiếu --url. Ví dụ: node luu-phien-dang-nhap.mjs --url https://abc.vn --out auth.json')
  process.exit(1)
}

mkdirSync(dirname(OUT), { recursive: true })

const chromium = napChromium(args['playwright-root'])
const browser = await chromium.launch({ headless: false })
const ctx = await browser.newContext({ viewport: { width: 1680, height: 1000 }, locale: 'vi-VN' })
const page = await ctx.newPage()

console.log('→ Đang mở', URL)
console.log('→ HÃY ĐĂNG NHẬP trên cửa sổ trình duyệt vừa mở. Script tự phát hiện và lưu session.')
await page.goto(URL, { waitUntil: 'commit', timeout: 60000 }).catch(e => console.log('  goto:', e.message))

const batDau = Date.now()
let xong = false

while (!xong && Date.now() - batDau < TIMEOUT) {
  await page.waitForTimeout(2000)
  try {
    if (CHO_SELECTOR) {
      xong = await page.locator(CHO_SELECTOR).first().isVisible().catch(() => false)
    } else if (CHO_URL) {
      xong = new RegExp(CHO_URL).test(page.url())
    } else {
      const url = page.url()
      const laTrangLogin = /login|signin|sign-in|dang-nhap|auth/i.test(url)
      if (!laTrangLogin) {
        // Đứng yên 5 giây ở cùng URL mới coi là đăng nhập xong (tránh bắt nhầm lúc đang redirect)
        const urlTruoc = url
        await page.waitForTimeout(5000)
        xong = page.url() === urlTruoc && !/login|signin|dang-nhap/i.test(page.url())
      }
    }
  } catch { /* trang đang điều hướng, thử lại vòng sau */ }
  if (!xong) process.stdout.write('.')
}

console.log('')
if (!xong) {
  console.error('✖ Hết thời gian chờ mà chưa phát hiện đăng nhập xong. Vẫn lưu session hiện tại để bạn kiểm tra.')
}

await ctx.storageState({ path: OUT })
console.log('✅ Đã lưu session:', OUT)
console.log('   URL cuối:', page.url())
await browser.close()
