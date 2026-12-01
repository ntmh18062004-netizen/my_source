#!/usr/bin/env node
/**
 * quet-menu.mjs — Quét toàn bộ menu của hệ thống nguồn (SPA) để liệt kê MỌI màn hình,
 * nhóm theo menu root, kèm URL của từng màn hình.
 *
 * Vì hầu hết hệ thống SPA điều hướng bằng JS (không có thẻ <a href>), script dùng
 * chiến thuật CLICK-TRAVERSE + DOM-DIFF:
 *   - Chụp danh sách mục menu đang hiện
 *   - Click mục root → chờ → so lại danh sách: mục nào MỚI xuất hiện = menu con
 *   - Ghi URL sau mỗi lần click
 *
 * Cách dùng:
 *   node quet-menu.mjs --url https://he-thong.vn/app --auth auth.json --out ket-qua/
 *   node quet-menu.mjs --url ... --auth ... --out ... --menu-selector ".ms-sidebar"
 *
 * Output trong thư mục --out:
 *   menu.json           — danh sách màn hình: { nhom, ten, url, coMenuCon }
 *   menu-raw.html       — HTML gốc của khối menu (để agent tự đọc nếu script quét thiếu)
 *   menu-screenshot.png — ảnh menu đã mở
 *
 * QUAN TRỌNG: script là công cụ HỖ TRỢ, không phải chân lý. Sau khi chạy, agent PHẢI
 * mở menu-screenshot.png + menu-raw.html đối chiếu xem có mục nào bị sót không
 * (menu ẩn sau nút "...", menu cuộn ngang, menu chỉ hiện với quyền đặc biệt).
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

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
const AUTH = args.auth
const OUT = resolve(args.out || 'ket-qua-quet-menu')
const MENU_SELECTOR = args['menu-selector']
const CHO = Number(args.cho || 4000) // thời gian chờ SPA render sau mỗi lần điều hướng
// URL cần ghé TRƯỚC khi quét. Lý do: một số hệ thống chỉ hiện thêm mục menu SAU KHI đã vào
// màn liên quan (màn đó gọi API kiểm tra quyền rồi mới bật menu). Quét ngay lần đầu sẽ sót
// đúng những mục này — đã gặp thật: 1 màn hình vắng mặt khỏi tài liệu tham chiếu nhiều tuần.
const THAM_TRUOC = (args['tham-truoc'] || '').split(',').map(s => s.trim()).filter(Boolean)

if (!URL || !AUTH) {
  console.error('Thiếu --url hoặc --auth. Ví dụ:')
  console.error('  node quet-menu.mjs --url https://abc.vn/app --auth auth.json --out ket-qua/')
  process.exit(1)
}

mkdirSync(OUT, { recursive: true })

const chromium = napChromium(args['playwright-root'])
const browser = await chromium.launch({ headless: !args.headed })
const ctx = await browser.newContext({
  viewport: { width: 1680, height: 1000 },
  locale: 'vi-VN',
  storageState: AUTH,
})
const page = await ctx.newPage()

/** Đóng popup quảng cáo/tour thường chặn thao tác. KHÔNG dùng sau khi mở form. */
async function dongPopup() {
  for (const t of ['Đã hiểu', 'Bỏ qua', 'Để sau', 'Đóng', 'Skip', 'Got it']) {
    const b = page.locator('button').filter({ hasText: new RegExp('^\\s*' + t + '\\s*$') }).first()
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(400) }
  }
  const x = page.locator('button.close, button[class*="close"], [aria-label="Close"]').first()
  if (await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); await page.waitForTimeout(400) }
  await page.keyboard.press('Escape').catch(() => {})
}

/** Tự dò khối menu: chọn container có nhiều mục text ngắn dạng điều hướng nhất. */
async function doKhoiMenu(selectorGoiY) {
  return page.evaluate((goiY) => {
    const ungVien = goiY
      ? [...document.querySelectorAll(goiY)]
      : [...document.querySelectorAll('nav, aside, [role="navigation"], [class*="sidebar"], [class*="side-bar"], [class*="main-nav"], [class*="menu"]')]
    let totNhat = null, diemTotNhat = 0
    for (const el of ungVien) {
      if (!el.offsetParent) continue
      const muc = [...el.querySelectorAll('a, li, [role="menuitem"], [class*="menu-item"], [class*="nav-item"]')]
        .filter(e => e.offsetParent && (e.textContent || '').trim().length > 0 && (e.textContent || '').trim().length < 60)
      // ưu tiên container nhiều mục nhưng không phải cả trang
      const diem = muc.length - (el.textContent || '').length / 500
      if (muc.length >= 3 && diem > diemTotNhat) { diemTotNhat = diem; totNhat = el }
    }
    if (!totNhat) return null
    // trả về 1 selector định danh được
    const path = []
    let cur = totNhat
    while (cur && cur !== document.body && path.length < 4) {
      const cls = [...cur.classList].filter(c => !/active|open|expand|selected/i.test(c))[0]
      path.unshift(cls ? `${cur.tagName.toLowerCase()}.${CSS.escape(cls)}` : cur.tagName.toLowerCase())
      cur = cur.parentElement
    }
    return { selector: path.join(' > '), html: totNhat.outerHTML.slice(0, 200000) }
  }, selectorGoiY)
}

/**
 * Danh sách mục menu đang HIỆN.
 * @param sel  selector khối menu — dùng khi liệt kê mục cấp gốc
 * @param toanBoVungMenu  true = quét MỌI vùng menu của trang (sidebar, flyout submenu,
 *   dropdown portal). Bắt buộc bật khi diff tìm menu con: submenu thường render Ở NGOÀI
 *   khối menu gốc (flyout/portal), diff trong khối gốc sẽ không thấy gì.
 *
 * Nhãn được lấy sau khi BỎ badge/số đếm (vd "Điều chuyển 1" → "Điều chuyển"), nếu không
 * cùng một mục sẽ bị coi là 2 mục khác nhau mỗi lần số badge thay đổi.
 */
async function danhSachMuc(sel, toanBoVungMenu = false) {
  return page.evaluate(({ sel, toanBoVungMenu }) => {
    const vung = toanBoVungMenu
      ? [...document.querySelectorAll('nav, aside, [class*="sidebar"], [class*="submenu"], [class*="sub-menu"], [class*="dropdown-menu"], [role="menu"]')]
      : [document.querySelector(sel)].filter(Boolean)
    if (!vung.length) return []

    const sachNhan = (e) => {
      const clone = e.cloneNode(true)
      clone.querySelectorAll('[class*="badge"], [class*="count"], [class*="notify"], [class*="dot"], sup').forEach(b => b.remove())
      return (clone.textContent || '').replace(/\s+/g, ' ').trim()
    }

    const ds = []
    for (const v of vung) {
      if (!v.offsetParent) continue
      for (const e of v.querySelectorAll('a, li, [role="menuitem"], [class*="menu-item"], [class*="nav-item"]')) {
        if (!e.offsetParent) continue
        const ten = sachNhan(e)
        if (!ten || ten.length > 60 || /^\d+$/.test(ten)) continue
        ds.push({ ten, top: Math.round(e.getBoundingClientRect().top), href: e.getAttribute('href') || null })
      }
    }
    return ds.filter((m, i, a) => a.findIndex(x => x.ten === m.ten && x.top === m.top) === i)
  }, { sel, toanBoVungMenu })
}

console.log('→ Mở', URL)
await page.goto(URL, { waitUntil: 'commit', timeout: 60000 }).catch(e => console.log('  goto:', e.message))
await page.waitForTimeout(CHO + 2000)
await dongPopup()

for (const u of THAM_TRUOC) {
  console.log('→ Ghé trước để kích hoạt menu ẩn:', u)
  await page.goto(u, { waitUntil: 'commit', timeout: 60000 }).catch(e => console.log('  goto:', e.message))
  await page.waitForTimeout(CHO)
}
if (THAM_TRUOC.length) {
  await page.goto(URL, { waitUntil: 'commit', timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(CHO)
  await dongPopup()
}

const khoi = await doKhoiMenu(MENU_SELECTOR)
if (!khoi) {
  console.error('✖ Không tự dò được khối menu. Hãy chạy lại với --menu-selector "<css>" sau khi xem menu-raw.html')
  writeFileSync(`${OUT}/menu-raw.html`, await page.content())
  await page.screenshot({ path: `${OUT}/menu-screenshot.png`, fullPage: true })
  await browser.close()
  process.exit(2)
}
console.log('→ Khối menu:', khoi.selector)
writeFileSync(`${OUT}/menu-raw.html`, khoi.html)

// Dedupe theo TÊN: sidebar hay render cùng một mục ở 2 nơi (thanh thu gọn + panel mở),
// để nguyên sẽ xử lý trùng và sinh dòng rác "click không đổi URL".
const mucGocTho = await danhSachMuc(khoi.selector)
const mucGoc = mucGocTho.filter((m, i, a) => a.findIndex(x => x.ten === m.ten) === i)
console.log(`→ Tìm thấy ${mucGoc.length} mục cấp gốc (từ ${mucGocTho.length} phần tử, đã gộp trùng tên)`)

const ketQua = []
const daGhi = new Set()

/**
 * Click mục menu theo TÊN + VỊ TRÍ, không phải chỉ theo tên.
 * Lý do: tên menu có thể trùng nhau giữa cấp gốc và cấp con (vd "Kiểm kê"). Click theo
 * tên sẽ trúng mục đầu tiên khớp — tức nhầm sang màn hình khác và ghi URL sai.
 * Trả về true nếu click được.
 */
async function clickMuc(ten, top) {
  // Đánh dấu đúng element cần click, rồi để Playwright click THẬT.
  // Không dùng element.click() trong evaluate: đó chỉ là sự kiện tổng hợp, nhiều framework
  // SPA lắng nghe pointer/mouse event nên router sẽ không chạy — trang đứng yên.
  const danhDau = await page.evaluate(({ ten, top }) => {
    const sachNhan = (e) => {
      const c = e.cloneNode(true)
      c.querySelectorAll('[class*="badge"], [class*="count"], [class*="notify"], [class*="dot"], sup').forEach(b => b.remove())
      return (c.textContent || '').replace(/\s+/g, ' ').trim()
    }
    const vung = [...document.querySelectorAll('nav, aside, [class*="sidebar"], [class*="submenu"], [class*="sub-menu"], [class*="dropdown-menu"], [role="menu"]')]
    const ungVien = []
    for (const v of vung) {
      if (!v.offsetParent) continue
      for (const e of v.querySelectorAll('a, li, [role="menuitem"], [class*="menu-item"], [class*="nav-item"]')) {
        if (!e.offsetParent || sachNhan(e) !== ten) continue
        ungVien.push({ e, lech: Math.abs(Math.round(e.getBoundingClientRect().top) - top) })
      }
    }
    document.querySelectorAll('[data-quet-menu-target]').forEach(e => e.removeAttribute('data-quet-menu-target'))
    if (!ungVien.length) return false
    ungVien.sort((a, b) => a.lech - b.lech)   // gần vị trí đã ghi nhận nhất
    ungVien[0].e.setAttribute('data-quet-menu-target', '1')
    return true
  }, { ten, top })

  if (!danhDau) return false
  const ok = await page.locator('[data-quet-menu-target="1"]').first()
    .click({ timeout: 6000 }).then(() => true).catch(() => false)
  await page.evaluate(() => document.querySelectorAll('[data-quet-menu-target]')
    .forEach(e => e.removeAttribute('data-quet-menu-target'))).catch(() => {})
  return ok
}

for (const muc of mucGoc) {
  const urlTruoc = page.url()
  const truoc = await danhSachMuc(khoi.selector, true)

  let urlSauClick = null
  if (!await clickMuc(muc.ten, muc.top)) {
    console.log(`  [bỏ qua] "${muc.ten}" — không click được`)
    ketQua.push({ nhom: muc.ten, ten: muc.ten, url: null, coMenuCon: null, canKiemTraTay: 'không click được' })
    continue
  }
  await page.waitForTimeout(CHO)
  urlSauClick = page.url()

  // Diff TOÀN BỘ vùng menu (submenu hay render flyout/portal ngoài khối menu gốc).
  // Diff theo TÊN + VỊ TRÍ, không diff theo tên đơn thuần: menu con có thể TRÙNG TÊN với
  // menu gốc (vd "Kiểm kê" vừa là menu gốc, vừa là menu con của "Vật tư - Linh kiện").
  // Diff theo tên sẽ lọc mất đúng những màn hình đó — lỗi đã từng làm sót màn hình thật.
  const sau = await danhSachMuc(khoi.selector, true)
  const khoaTruoc = new Set(truoc.map(m => `${m.ten}|${m.top}`))
  const conMoi = sau
    .filter(m => !khoaTruoc.has(`${m.ten}|${m.top}`) && m.ten !== muc.ten)
    .filter((m, i, a) => a.findIndex(x => x.ten === m.ten) === i)

  if (conMoi.length > 0) {
    console.log(`  [nhóm] ${muc.ten} → ${conMoi.length} menu con`)
    for (const con of conMoi) {
      let urlCon = null
      if (await clickMuc(con.ten, con.top)) {
        await page.waitForTimeout(CHO)
        urlCon = page.url()
      }
      const khoa = `${muc.ten}|${con.ten}`
      if (!daGhi.has(khoa)) {
        daGhi.add(khoa)
        // URL trùng mục vừa ghi → nhiều khả năng click chưa kịp điều hướng, cần kiểm tra tay
        const trung = urlCon && ketQua.some(k => k.url === urlCon)
        ketQua.push({
          nhom: muc.ten, ten: con.ten, url: urlCon, coMenuCon: false,
          ...(trung ? { canKiemTraTay: 'URL trùng màn hình khác — có thể click chưa kịp điều hướng' } : {}),
        })
        console.log(`     - ${con.ten} → ${urlCon || '(không lấy được URL)'}${trung ? ' ⚠️ URL trùng' : ''}`)
      }
      // Mở lại nhóm cha để lấy mục con tiếp theo (điều hướng thường đóng flyout)
      await clickMuc(muc.ten, muc.top)
      await page.waitForTimeout(CHO / 2)
    }
  } else {
    // Click không đổi URL và không có menu con → nhiều khả năng là nhóm chưa xổ được,
    // KHÔNG ghi URL cũ (sẽ thành URL sai). Đánh dấu để agent kiểm tra tay.
    const khongDieuHuong = urlSauClick === urlTruoc
    const khoa = `${muc.ten}|`
    if (!daGhi.has(khoa)) {
      daGhi.add(khoa)
      ketQua.push({
        nhom: muc.ten, ten: muc.ten,
        url: khongDieuHuong ? null : urlSauClick,
        coMenuCon: false,
        ...(khongDieuHuong ? { canKiemTraTay: 'click không đổi URL và không thấy menu con — có thể là nhóm cha' } : {}),
      })
      console.log(`  [màn] ${muc.ten} → ${khongDieuHuong ? '⚠️ click không đổi URL, cần kiểm tra tay' : urlSauClick}`)
    }
  }
}

// Rà cuối: URL trùng nhau giữa các màn = dấu hiệu click chưa kịp điều hướng hoặc click nhầm mục.
// Đánh dấu để agent kiểm tra tay thay vì âm thầm ghi URL sai vào kế hoạch.
const demUrl = {}
for (const k of ketQua) if (k.url) demUrl[k.url] = (demUrl[k.url] || 0) + 1
let soTrung = 0
for (const k of ketQua) {
  if (k.url && demUrl[k.url] > 1) {
    k.canKiemTraTay = (k.canKiemTraTay ? k.canKiemTraTay + '; ' : '') + `URL trùng với ${demUrl[k.url] - 1} màn khác`
    soTrung++
  }
}

await page.screenshot({ path: `${OUT}/menu-screenshot.png`, fullPage: true })
writeFileSync(`${OUT}/menu.json`, JSON.stringify({ urlGoc: URL, menuSelector: khoi.selector, soMan: ketQua.length, danhSach: ketQua }, null, 2))

const soCanKiemTra = ketQua.filter(k => k.canKiemTraTay).length
console.log(`\n✅ Xong. ${ketQua.length} màn hình → ${OUT}/menu.json`)
if (soCanKiemTra) console.log(`⚠️  ${soCanKiemTra} mục cần KIỂM TRA TAY (xem trường canKiemTraTay${soTrung ? `, trong đó ${soTrung} mục URL trùng nhau` : ''}).`)
console.log('⚠️  Agent PHẢI mở menu-screenshot.png + menu-raw.html đối chiếu xem có mục nào bị sót không.')
await browser.close()
