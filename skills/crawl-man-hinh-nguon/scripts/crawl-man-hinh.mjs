#!/usr/bin/env node
/**
 * crawl-man-hinh.mjs — Crawl ĐỦ 3 LỚP một màn hình của hệ thống nguồn.
 *
 * Vì sao 3 lớp: kinh nghiệm thực tế cho thấy crawl thiếu lớp nào là sót field lớp đó.
 *   Lớp 1 (lưới danh sách) — thiếu → sót field chỉ có trong form (vd "Nguồn gốc")
 *   Lớp 2 (form thêm/sửa)  — thiếu → sót bảng con one2many (vd "Khai báo số dư ban đầu")
 *   Lớp 3 (popup con)      — thiếu → sót cấu trúc từng dòng của bảng con (bảng rỗng không lộ field)
 * Và lớp quan trọng nhất: NETWORK — response JSON của API mới là chân lý về tên field,
 * đặc biệt field ID (many2one) và field List (one2many) mà DOM không thể hiện rõ.
 *
 * Cách dùng:
 *   node crawl-man-hinh.mjs --url <url-lưới> --auth auth.json --out ket-qua/man-hinh-x
 *   node crawl-man-hinh.mjs --url ... --auth ... --out ... \
 *        --nut-them "Thêm vật tư" --nut-cot-an "Thiết lập" \
 *        --nut-them-dong "Thêm dòng,Thêm nội dung" --tabs "Tab A,Tab B"
 *
 * Tham số:
 *   --url            (bắt buộc) URL màn hình danh sách
 *   --auth           (bắt buộc) file session từ luu-phien-dang-nhap.mjs
 *   --out            (bắt buộc) thư mục kết quả
 *   --url-form       URL form thêm/sửa nếu là trang riêng (bỏ qua bước click nút thêm)
 *   --nut-them       text nút mở form thêm mới (mặc định tự dò: Thêm/Thêm mới/Add/Tạo mới)
 *   --nut-cot-an     text nút hiện cột ẩn (mặc định: Thiết lập)
 *   --nut-them-dong  text các nút thêm dòng trong form, cách nhau bằng dấu phẩy
 *   --tabs           các tab trên màn danh sách cần quét, cách nhau bằng dấu phẩy
 *   --tabs-form      các tab BÊN TRONG form thêm/sửa cần quét (vd "Thiết lập nâng cao"), cách nhau
 *                    bằng dấu phẩy. Khác --tabs (tab ở màn danh sách). Field của mỗi tab được gộp
 *                    ngược vào báo cáo chính, không cần đọc riêng.
 *   --loc-api        regex lọc URL API cần ghi log (mặc định: mọi JSON cùng origin)
 *   --cho            ms chờ SPA render (mặc định 6000)
 *   --headed         chạy hiện trình duyệt để debug
 *
 * Output trong --out:
 *   ket-qua.json   — toàn bộ dữ liệu thu được
 *   network.json   — mọi response JSON bắt được
 *   doi-chieu.md   — BÁO CÁO ĐỐI CHIẾU 3 chiều (lưới ↔ form ↔ API). ĐỌC FILE NÀY TRƯỚC.
 *   anh/*.png      — ảnh chụp từng bước (agent BẮT BUỘC mở xem, đừng chỉ đọc JSON)
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * Playwright KHÔNG được cài cạnh skill (skill nằm trong .claude, không có node_modules).
 * Nạp từ project của người dùng: --playwright-root → thư mục đang chạy → cây cha của nó.
 */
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
  console.error('✖ Không tìm thấy @playwright/test.')
  console.error('  Chạy script từ thư mục project đã cài Playwright (vd: Sasuco-web),')
  console.error('  hoặc truyền --playwright-root <đường-dẫn-project-có-node_modules>.')
  process.exit(3)
}

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1] === undefined || arr[i + 1].startsWith('--') ? true : arr[i + 1]])
    return acc
  }, [])
)

const URL = args.url
const AUTH = args.auth
const OUT = resolve(args.out || 'ket-qua-crawl')
const URL_FORM = args['url-form']
const NUT_THEM = args['nut-them']
const NUT_COT_AN = args['nut-cot-an'] || 'Thiết lập'
const NUT_THEM_DONG = (args['nut-them-dong'] || 'Thêm dòng,Thêm mới dòng,Thêm nội dung,Add row').split(',').map(s => s.trim()).filter(Boolean)
const TABS = (args.tabs || '').split(',').map(s => s.trim()).filter(Boolean)
const FORM_TABS = (args['tabs-form'] || '').split(',').map(s => s.trim()).filter(Boolean)
const LOC_API = args['loc-api'] ? new RegExp(args['loc-api'], 'i') : null
const CHO = Number(args.cho || 6000)

if (!URL || !AUTH) {
  console.error('Thiếu --url hoặc --auth. Xem phần "Cách dùng" trong file này.')
  process.exit(1)
}

mkdirSync(`${OUT}/anh`, { recursive: true })

const network = []
const kq = { url: URL, thoiDiem: new Date().toISOString(), lop1_luoi: {}, lop2_form: {}, lop3_popupCon: [], nutChucNang: {} }

const chromium = napChromium(args['playwright-root'])
const browser = await chromium.launch({ headless: !args.headed })
const ctx = await browser.newContext({ viewport: { width: 1680, height: 1100 }, locale: 'vi-VN', storageState: AUTH })
const page = await ctx.newPage()

const origin = new globalThis.URL(URL).origin

page.on('response', async (res) => {
  try {
    const u = res.url()
    if (!u.startsWith(origin)) return
    if (LOC_API && !LOC_API.test(u)) return
    const ct = res.headers()['content-type'] || ''
    if (!ct.includes('json')) return
    const body = await res.json().catch(() => null)
    if (body === null) return
    network.push({ url: u, method: res.request().method(), status: res.status(), body })
  } catch { /* response đã bị huỷ khi điều hướng — bỏ qua */ }
})

/** Đóng popup quảng cáo/tour. CHỈ dùng TRƯỚC khi mở form.
 *  Gọi sau khi mở form sẽ làm Escape ĐÓNG LUÔN FORM — lỗi đã gặp thật. */
async function dongPopup() {
  for (const t of ['Đã hiểu', 'Bỏ qua', 'Để sau', 'Got it', 'Skip']) {
    const b = page.locator('button').filter({ hasText: new RegExp('^\\s*' + t + '\\s*$') }).first()
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(400) }
  }
  const x = page.locator('button.header-btn.close, button.close').first()
  if (await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); await page.waitForTimeout(400) }
  await page.keyboard.press('Escape').catch(() => {})
}

/** Header cột của lưới, loại bỏ phần nav/sidebar để không lẫn text menu. */
async function docCotLuoi() {
  return page.evaluate(() => {
    const ngoaiNav = e => !e.closest('[class*="sidebar"]') && !e.closest('[class*="main-nav"]') && !e.closest('nav') && !!e.offsetParent
    const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim()
    const ds = [...document.querySelectorAll('[role="columnheader"], th, [class*="header-cell"], [class*="headerCell"]')]
      .filter(ngoaiNav).map(txt).filter(t => t && t.length < 60)
    return [...new Set(ds)]
  })
}

/** Cột ẩn — nằm trong hộp thoại cấu hình cột. */
async function docCotAn() {
  const nut = page.locator('button').filter({ hasText: new RegExp('^\\s*' + NUT_COT_AN + '\\s*$') }).first()
  if (!await nut.isVisible().catch(() => false)) return []
  try {
    await nut.click({ timeout: 5000 })
    await page.waitForTimeout(1800)
    const cols = await page.evaluate(() => {
      const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim()
      const box = document.querySelector('[role="dialog"], [class*="dialog-content"], [class*="modal"], [class*="popup"]')
      if (!box) return []
      return [...new Set([...box.querySelectorAll('label, li, [class*="item"]')]
        .filter(e => e.offsetParent).map(txt).filter(t => t && t.length > 1 && t.length < 60))]
    })
    await page.screenshot({ path: `${OUT}/anh/02-cot-an.png` })
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(600)
    return cols
  } catch {
    await page.keyboard.press('Escape').catch(() => {})
    return []
  }
}

/** Đọc field của form/hộp thoại đang mở.
 *  Chọn container HIỆN có nhiều text nhất — nhiều hệ thống lồng nhiều lớp modal,
 *  lấy nhầm lớp ngoài sẽ ra rỗng (lỗi đã gặp thật). */
async function docFieldForm() {
  return page.evaluate(() => {
    const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim()
    // Chỉ coi là "hộp thoại form" nếu bên trong THẬT SỰ có control nhập liệu — nếu không, nhiều hệ
    // thống có sẵn các popup/menu ẩn khác (menu tài khoản, dropdown scroll-host...) tình cờ khớp
    // class nhưng rỗng, khiến hop bị chọn nhầm và toàn bộ field bị bỏ sót (đã gặp thật: 0 field dù
    // form render đầy đủ trên trang, vì màn hình là TRANG RIÊNG không phải modal — không có ứng
    // viên dialog/modal nào chứa control, phải rơi về document.body).
    const coControl = e => e.querySelectorAll('input, select, textarea, [role="combobox"]').length > 0
    const ungVien = [...document.querySelectorAll('[role="dialog"], [class*="dialog-content"], [class*="modal-content"], [class*="popup"], [class*="ms-modal"], form')]
      .filter(e => e.offsetParent && coControl(e))
    const hop = ungVien.sort((a, b) => (b.textContent?.length || 0) - (a.textContent?.length || 0))[0] || document.body

    let nhom = [...hop.querySelectorAll('[class*="form-group"], [class*="form-item"], [class*="field-item"], [class*="row-item"]')]
      .filter(e => e.offsetParent)
      .map(g => {
        const lb = g.querySelector('label, [class*="label"]')
        const ip = g.querySelector('input, select, textarea, [class*="dropdown"], [class*="combobox"]')
        const laDropdown = !!g.querySelector('[class*="dropdown"], [class*="select"], select')
        return {
          nhan: lb ? txt(lb) : null,
          kieu: ip ? ip.tagName.toLowerCase() : null,
          kieuInput: ip && ip.tagName.toLowerCase() === 'input' ? (ip.getAttribute('type') || 'text') : null,
          maxLength: ip ? (ip.getAttribute('maxlength') || null) : null,
          placeholder: ip ? (ip.getAttribute('placeholder') || null) : null,
          laDropdown,
          batBuoc: /\*/.test(txt(g).slice(0, 60)),
        }
      })
      .filter(x => x.nhan && x.nhan.length < 80)

    // Dự phòng khi hệ thống KHÔNG dùng class form-group/label chuẩn (đã gặp thật: hệ thống dùng
    // lưới "ms-row/ms-col" riêng, class không khớp bất kỳ mẫu nào ở trên → nhom rỗng dù form có
    // hàng chục field). Ghép field theo VỊ TRÍ: mỗi input/select/textarea bắt cặp với text ngắn
    // gần nhất trong cây DOM (đứng trước với input/select thường thấy nhãn bên trái/trên; đứng
    // sau với checkbox/radio thường thấy nhãn bên phải).
    if (nhom.length === 0) {
      // hop rơi về document.body (trang riêng, không phải modal) sẽ kéo theo cả chrome toàn cục
      // (ô tìm kiếm, sidebar) — đã gặp thật: ô tìm kiếm navbar lẫn vào như 1 "field". Loại trừ.
      const ngoaiChrome = e => !e.closest('[class*="sidebar"]') && !e.closest('nav') &&
        !e.closest('[class*="header"]') && !e.closest('[class*="topbar"]') && !e.closest('[class*="top-bar"]')
      const kiemSoat = [...hop.querySelectorAll('input, select, textarea, [role="combobox"]')]
        .filter(e => e.offsetParent && ngoaiChrome(e))
      if (kiemSoat.length > 0) {
        const tatCa = [...hop.querySelectorAll('*')]
        const viTri = new Map(tatCa.map((e, i) => [e, i]))
        // KHÔNG bắt buộc là leaf tuyệt đối (children.length === 0) — nhãn field bắt buộc thường có
        // dấu `*` đỏ nằm trong 1 <span> con riêng (vd `<div>Tên ca <span>*</span></div>`), đòi hỏi
        // leaf tuyệt đối sẽ loại mất ĐÚNG các field bắt buộc quan trọng nhất (đã gặp thật). Điều
        // kiện đúng: không chứa control nhập liệu nào bên trong (mới không lẫn sang container to).
        const ungVienNhan = tatCa.filter(e =>
          e.querySelectorAll('input, select, textarea, [role="combobox"]').length === 0 &&
          e.offsetParent && txt(e).length > 0 && txt(e).length < 60 && !/^[*:.]*$/.test(txt(e))
        )
        nhom = kiemSoat.map(ip => {
          const posIp = viTri.get(ip)
          const kieuTag = ip.tagName.toLowerCase()
          const laCheckbox = kieuTag === 'input' && ['checkbox', 'radio'].includes((ip.getAttribute('type') || '').toLowerCase())
          let tot = null, ccTot = Infinity
          for (const l of ungVienNhan) {
            const posL = viTri.get(l)
            const cc = laCheckbox ? posL - posIp : posIp - posL
            if (cc >= 0 && cc < ccTot && cc < 30) { ccTot = cc; tot = l }
          }
          // Không tìm được đúng hướng ưu tiên → thử hướng còn lại trước khi bỏ cuộc.
          if (!tot) {
            for (const l of ungVienNhan) {
              const posL = viTri.get(l)
              const cc = laCheckbox ? posIp - posL : posL - posIp
              if (cc >= 0 && cc < ccTot && cc < 15) { ccTot = cc; tot = l }
            }
          }
          const vungXungQuanh = tot ? txt(tot.parentElement || tot) : ''
          return {
            nhan: tot ? txt(tot) : null,
            kieu: kieuTag,
            kieuInput: kieuTag === 'input' ? (ip.getAttribute('type') || 'text') : null,
            maxLength: ip.getAttribute('maxlength') || null,
            placeholder: ip.getAttribute('placeholder') || null,
            laDropdown: kieuTag === 'select' || ip.getAttribute('role') === 'combobox',
            batBuoc: /\*/.test(vungXungQuanh.slice(0, 60)),
            suyLuanTuViTri: true,
          }
        }).filter(x => x.nhan)
      }
    }

    const nhanTho = [...hop.querySelectorAll('label')].filter(e => e.offsetParent).map(txt).filter(t => t && t.length < 80)

    const khuVuc = [...hop.querySelectorAll('[class*="section-title"], [class*="tab-item"], [role="tab"], h2, h3, h4')]
      .filter(e => e.offsetParent).map(txt).filter(t => t && t.length < 60)

    // Bảng con = khối one2many. Lấy kèm TIÊU ĐỀ khối (tìm text ngắn gần nhất phía trên)
    // vì tên khối chính là tên nghiệp vụ của collection con khi thiết kế CSDL.
    const bangCon = [...hop.querySelectorAll('table, [role="grid"]')].map(tbl => {
      const cot = [...tbl.querySelectorAll('th, [role="columnheader"]')].filter(e => e.offsetParent).map(txt).filter(Boolean)
      let tieuDeKhoi = null, cur = tbl
      while (cur && cur !== hop && !tieuDeKhoi) {
        let sib = cur.previousElementSibling
        while (sib && !tieuDeKhoi) {
          const t = txt(sib)
          if (t && t.length > 2 && t.length < 60 && sib.querySelectorAll('input, table, [role="grid"]').length === 0) tieuDeKhoi = t
          sib = sib.previousElementSibling
        }
        cur = cur.parentElement
      }
      return { tieuDeKhoi, cot }
    }).filter(b => b.cot.length > 0)

    const nut = [...hop.querySelectorAll('button, [role="button"]')].filter(e => e.offsetParent).map(txt).filter(t => t && t.length < 40)

    return {
      tieuDe: txt(hop.querySelector('[class*="dialog-title"], [class*="modal-title"], h1, h2') || { textContent: '' }),
      nhanField: [...new Set([...nhom.map(n => n.nhan), ...nhanTho])].filter(Boolean),
      chiTietField: nhom,
      khuVuc: [...new Set(khuVuc)],
      bangCon,
      nut: [...new Set(nut)],
    }
  })
}

/** MỌI nhãn field đang hiện trên toàn trang (ngoài nav).
 *  Dùng cho lớp 3: popup con thường được render PORTAL ra ngoài cây DOM của form cha,
 *  nên nếu chỉ đọc trong container form sẽ không thấy field nào (lỗi đã gặp thật). */
async function docTatCaNhan() {
  return page.evaluate(() => {
    const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim()
    return [...new Set([...document.querySelectorAll('label, [class*="form-group"] > [class*="label"], [class*="form-item"] > [class*="label"]')]
      .filter(e => e.offsetParent && !e.closest('[class*="sidebar"]') && !e.closest('nav'))
      .map(txt).filter(t => t && t.length > 1 && t.length < 80))]
  })
}

/** Tiêu đề của hộp thoại nổi trên cùng (nếu có). */
async function docTieuDeHopThoai() {
  return page.evaluate(() => {
    const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim()
    const hop = [...document.querySelectorAll('[role="dialog"], [class*="dialog"], [class*="modal"], [class*="popup"]')]
      .filter(e => e.offsetParent)
    for (const h of hop.reverse()) {
      const t = h.querySelector('[class*="title"], h1, h2, h3')
      if (t && txt(t)) return txt(t)
    }
    return null
  })
}

/** Nút chức năng đang hiện trên màn (ngoài nav). */
async function docNut() {
  return page.evaluate(() => {
    const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim()
    return [...new Set([...document.querySelectorAll('button, [role="button"]')]
      .filter(e => e.offsetParent && !e.closest('[class*="sidebar"]') && !e.closest('nav'))
      .map(txt).filter(t => t && t.length > 0 && t.length < 40))]
  })
}

// ───────────────────────── LỚP 1: lưới danh sách ─────────────────────────
console.log('=== LỚP 1: lưới danh sách ===')
await page.goto(URL, { waitUntil: 'commit', timeout: 60000 }).catch(e => console.log('  goto:', e.message))
await page.waitForTimeout(CHO)
await dongPopup()
await page.screenshot({ path: `${OUT}/anh/01-luoi.png`, fullPage: true })

kq.lop1_luoi.cotHienThi = await docCotLuoi()
kq.lop1_luoi.cotAn = await docCotAn()
kq.nutChucNang.manDanhSach = await docNut()
console.log('  cột hiển thị:', kq.lop1_luoi.cotHienThi.join(' | ') || '(rỗng)')
console.log('  cột ẩn      :', kq.lop1_luoi.cotAn.join(' | ') || '(rỗng)')

if (TABS.length) {
  kq.lop1_luoi.tabs = {}
  for (const tab of TABS) {
    const t = page.locator('[role="tab"], [class*="tab-item"], [class*="tab__item"], li').filter({ hasText: tab }).first()
    if (await t.isVisible().catch(() => false)) {
      await t.click({ timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(CHO / 2)
      kq.lop1_luoi.tabs[tab] = await docCotLuoi()
      console.log(`  [tab] ${tab}:`, kq.lop1_luoi.tabs[tab].join(' | '))
    } else {
      kq.lop1_luoi.tabs[tab] = null
      console.log(`  [tab] ${tab}: KHÔNG tìm thấy`)
    }
  }
}

// ───────────────────────── LỚP 2: form thêm mới ─────────────────────────
console.log('\n=== LỚP 2: form thêm mới ===')
let moDuocForm = false
if (URL_FORM) {
  await page.goto(URL_FORM, { waitUntil: 'commit', timeout: 60000 }).catch(e => console.log('  goto form:', e.message))
  await page.waitForTimeout(CHO)
  moDuocForm = true
} else {
  const mauNut = NUT_THEM
    ? [new RegExp('^\\s*' + NUT_THEM + '\\s*$')]
    : [/^\s*Thêm\s*$/, /^\s*Thêm mới\s*$/, /^\s*Thêm [^|]{2,20}$/, /^\s*Tạo mới\s*$/, /^\s*Add\s*$/, /^\s*\+ ?Thêm/]
  for (const mau of mauNut) {
    const nut = page.locator('button, [role="button"]').filter({ hasText: mau }).first()
    if (await nut.isVisible().catch(() => false)) {
      console.log('  click nút:', (await nut.innerText().catch(() => '')).trim())
      await nut.click({ timeout: 8000 }).catch(() => {})
      // Chờ LÂU hơn lưới vì form thường gọi API lấy bản ghi trắng + danh mục
      await page.waitForTimeout(CHO / 2 + 2000)
      moDuocForm = true
      break
    }
  }
}

if (moDuocForm) {
  // KHÔNG gọi dongPopup() ở đây — Escape sẽ đóng luôn form (lỗi đã gặp thật)
  await page.screenshot({ path: `${OUT}/anh/03-form.png`, fullPage: true })
  kq.lop2_form = await docFieldForm()
  kq.lop2_form.chiTietField = (kq.lop2_form.chiTietField || []).map(f => ({ ...f, tab: null }))
  kq.lop2_form.bangCon = (kq.lop2_form.bangCon || []).map(b => ({ ...b, tab: null }))
  console.log('  nhãn field:', kq.lop2_form.nhanField.join(' | ') || '(rỗng)')
  console.log('  khu vực   :', kq.lop2_form.khuVuc.join(' | ') || '(rỗng)')
  console.log('  bảng con  :', JSON.stringify(kq.lop2_form.bangCon))

  // ─────── Tab BÊN TRONG form (vd "Thiết lập nâng cao") — khác --tabs (tab trên lưới) ───────
  // Nhiều hệ thống nhúng cả 1 khối cấu hình lớn sau 1 tab trong form mà lớp 2 mặc định không thấy
  // vì tab đó chưa active. Đã gặp thật: bỏ qua tab này từng khiến agent phải quay lại crawl thủ công.
  if (FORM_TABS.length) {
    console.log('\n=== Tab bên trong form ===')
    kq.lop2_form.tabForm = {}
    for (const tab of FORM_TABS) {
      const nutTab = page.locator('[role="tab"], [class*="tab-item"], [class*="tab__item"], li, div, span')
        .filter({ hasText: new RegExp('^\\s*' + tab + '\\s*$') }).first()
      if (!await nutTab.isVisible().catch(() => false)) {
        console.log(`  [tab-form] "${tab}": KHÔNG tìm thấy`)
        kq.lop2_form.tabForm[tab] = null
        continue
      }
      console.log(`  [tab-form] click: ${tab}`)
      await nutTab.click({ timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(CHO / 2)
      const tenFile = tab.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')
      await page.screenshot({ path: `${OUT}/anh/03b-form-tab-${tenFile}.png`, fullPage: true })
      const duLieuTab = await docFieldForm()
      kq.lop2_form.tabForm[tab] = duLieuTab
      console.log(`    nhãn field: ${duLieuTab.nhanField.join(' | ') || '(rỗng)'}`)
      console.log(`    bảng con  : ${JSON.stringify(duLieuTab.bangCon)}`)
      // Gộp ngược vào kq.lop2_form chính để mục 2/2b/5 của báo cáo tự động phủ luôn field của tab.
      kq.lop2_form.nhanField = [...new Set([...kq.lop2_form.nhanField, ...duLieuTab.nhanField])]
      kq.lop2_form.chiTietField.push(...duLieuTab.chiTietField.map(f => ({ ...f, tab })))
      kq.lop2_form.bangCon.push(...duLieuTab.bangCon.map(b => ({ ...b, tab })))
    }
  }

  // ─────────────────── LỚP 3: popup con của bảng one2many ───────────────────
  console.log('\n=== LỚP 3: popup/dòng con ===')
  for (const nhan of NUT_THEM_DONG) {
    const nut = page.locator('button, [role="button"], a, span').filter({ hasText: new RegExp(nhan, 'i') }).first()
    if (!await nut.isVisible().catch(() => false)) continue
    console.log('  click:', nhan)
    const nhanTruoc = new Set(await docTatCaNhan())
    await nut.scrollIntoViewIfNeeded().catch(() => {})
    await nut.click({ timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(2000)
    const tenFile = nhan.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    await page.screenshot({ path: `${OUT}/anh/04-dong-con-${tenFile}.png`, fullPage: true })

    // Diff TOÀN TRANG (không phải trong container form) vì popup con hay được render portal ra body.
    const nhanSau = await docTatCaNhan()
    const fieldMoi = nhanSau.filter(f => !nhanTruoc.has(f))
    const tieuDe = await docTieuDeHopThoai()
    const kieuMo = fieldMoi.length > 0 ? 'popup-rieng' : 'dong-inline'
    kq.lop3_popupCon.push({ nutMo: nhan, kieuMo, tieuDeHopThoai: tieuDe, fieldMoi })
    console.log(`    kiểu: ${kieuMo}${tieuDe ? ` ("${tieuDe}")` : ''} | field mới:`, fieldMoi.join(' | ') || '(không có — dòng chèn thẳng vào bảng, xem ảnh)')
    await page.keyboard.press('Escape').catch(() => {}) // đóng popup con, form cha vẫn mở
    await page.waitForTimeout(800)
  }
  kq.nutChucNang.manForm = await docNut()
} else {
  console.log('  ✖ KHÔNG mở được form. Truyền --nut-them "<text nút>" hoặc --url-form "<url>".')
  kq.lop2_form = { loi: 'Không mở được form thêm mới' }
}

// ───────────────── Phân tích schema từ network (chân lý về field) ─────────────────
console.log('\n=== Phân tích network ===')

/** API dạng "cấu hình cột lưới" (GridConfig/LayoutTemplate — thấy ở nhiều sản phẩm MISA AMIS,
 *  có thể cũng có ở hệ thống khác dùng chung mẫu thiết kế): mảng object có FieldName + Caption.
 *  Đây là nguồn ánh xạ field-key ↔ nhãn hiển thị ĐÁNG TIN NHẤT — khỏi phải đoán field-key theo
 *  quy ước tên như mục 7 (schema bản ghi trắng chỉ có field-key, không có nhãn tiếng Việt kèm theo). */
function timGridConfig(network) {
  for (const n of network) {
    const arr = Array.isArray(n.body) ? n.body : (n.body && Array.isArray(n.body.Data) ? n.body.Data : null)
    if (!arr || arr.length < 3) continue
    const soHopLe = arr.filter(x => x && typeof x === 'object' && x.FieldName && (x.Caption || x.DataType)).length
    if (soHopLe / arr.length > 0.7) {
      return {
        url: n.url,
        fields: arr.filter(x => x.FieldName).map(x => ({
          fieldName: x.FieldName, caption: x.Caption || x.Caption_EN || null,
          dataType: x.DataType || null, visible: x.IsVisible !== false,
        })),
      }
    }
  }
  return null
}
kq.gridConfig = timGridConfig(network)
if (kq.gridConfig) console.log(`  GridConfig tìm thấy: ${kq.gridConfig.url} (${kq.gridConfig.fields.length} field)`)

/** Bản ghi trắng: object đơn, nhiều field null/0 — là nơi lộ ĐỦ field kể cả field ẩn. */
function diemBanGhiTrang(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 0
  const keys = Object.keys(body)
  if (keys.length < 5) return 0
  const soNull = keys.filter(k => body[k] === null).length
  return soNull / keys.length >= 0.4 ? keys.length : 0
}

const ungVienSchema = network
  .map(n => ({ ...n, diem: diemBanGhiTrang(n.body) }))
  .filter(n => n.diem > 0)
  .sort((a, b) => b.diem - a.diem)

kq.schemaApi = null
if (ungVienSchema.length) {
  const tot = ungVienSchema[0]
  const keys = Object.keys(tot.body)
  const phanLoai = { many2one: [], one2many: [], voHuong: [] }
  for (const k of keys) {
    const v = tot.body[k]
    const coCap = keys.some(x => x !== k && (x === k.replace(/(Id|ID)$/, 'Name') || x === k.replace(/(Id|ID)$/, 'Code')))
    if (/(Id|ID)$/.test(k) && coCap) phanLoai.many2one.push(k)
    else if (Array.isArray(v) || (/s$/.test(k) && v === null && !/(Address|Status|Class)$/.test(k))) phanLoai.one2many.push(k)
    else phanLoai.voHuong.push(k)
  }
  kq.schemaApi = { url: tot.url, tongField: keys.length, phanLoai, banGhiTrang: tot.body }
  console.log('  API bản ghi trắng:', tot.url)
  console.log('  many2one (ID):', phanLoai.many2one.join(', ') || '(không có)')
  console.log('  one2many (List):', phanLoai.one2many.join(', ') || '(không có)')
} else {
  console.log('  ✖ Không tìm thấy API bản ghi trắng. Mở network.json đọc tay — đây là nguồn field đáng tin nhất.')
}

// Gợi ý tên enum nếu hệ thống trả cấu hình cột (nhiều hệ thống nhúng tên enum ở đây)
const goiYEnum = new Set()
JSON.stringify(network).replace(/"enum"\s*:\s*"([^"]+)"/gi, (_, m) => { goiYEnum.add(m); return '' })
kq.goiYEnum = [...goiYEnum]
if (kq.goiYEnum.length) console.log('  tên enum bắt được:', kq.goiYEnum.join(', '))

// ───────────────────────── Báo cáo đối chiếu 3 chiều ─────────────────────────
const chuanHoa = s => s.replace(/\s+/g, ' ').replace(/\*/g, '').trim().toLowerCase()
const cotLuoi = [...new Set([...(kq.lop1_luoi.cotHienThi || []), ...(kq.lop1_luoi.cotAn || [])])]
const nhanForm = kq.lop2_form.nhanField || []
const chiCoTrenForm = nhanForm.filter(n => !cotLuoi.some(c => chuanHoa(c) === chuanHoa(n)))
const chiCoTrenLuoi = cotLuoi.filter(c => !nhanForm.some(n => chuanHoa(n) === chuanHoa(c)))

const md = `# Đối chiếu 3 chiều — ${URL}

> Sinh tự động bởi \`crawl-man-hinh.mjs\` lúc ${new Date().toLocaleString('vi-VN')}.
> Đây là BƯỚC KIỂM TRA CHÉO để không sót field. Agent đọc file này TRƯỚC khi viết tài liệu thiết kế.

## 1. Cột lưới danh sách (${cotLuoi.length})
${cotLuoi.map(c => `- ${c}`).join('\n') || '_(không lấy được)_'}

## 2. Nhãn field trên form thêm/sửa (${nhanForm.length})
${nhanForm.map(c => `- ${c}`).join('\n') || '_(không lấy được — form chưa mở được?)_'}

### 2b. Chi tiết field (kiểu nhập, bắt buộc) — dùng để suy validation cho DTO
> Nếu bảng này rỗng dù mục 2 có nhãn: DOM heuristic không khớp cấu trúc form-group của hệ thống này
> (đã gặp thật) — mở ảnh \`03-form.png\` để xác nhận tay field nào bắt buộc (dấu \`*\` đỏ) và kiểu nhập.
${(kq.lop2_form.chiTietField || []).some(f => f.suyLuanTuViTri)
    ? '\n> ⚠️ **Cột "Nhãn" ở đây suy luận theo VỊ TRÍ DOM** (hệ thống không dùng class form-group chuẩn) —\n> độ tin cậy thấp hơn bình thường, đặc biệt với layout nhiều cột. BẮT BUỘC đối chiếu từng dòng với\n> ảnh `03-form.png` trước khi đưa vào tài liệu thiết kế, đừng tin thẳng bảng này.\n'
    : ''}
${(kq.lop2_form.chiTietField || []).length
    ? `| Tab | Nhãn | Kiểu nhập | Bắt buộc | Max length | Placeholder |\n|---|---|---|---|---|---|\n${
        kq.lop2_form.chiTietField.map(f =>
          `| ${f.tab || '_(chính)_'} | ${f.nhan} | ${f.kieu || '?'}${f.kieuInput ? ` (${f.kieuInput})` : ''}${f.laDropdown ? ' [dropdown]' : ''} | ${f.batBuoc ? '⭐ có' : 'không'} | ${f.maxLength || ''} | ${f.placeholder || ''} |`
        ).join('\n')
      }`
    : '_(rỗng — xem ghi chú trên, đối chiếu bằng ảnh)_'}

## 3. ⚠️ CHỈ CÓ TRÊN FORM, KHÔNG có trên lưới (${chiCoTrenForm.length})
> Đây chính là nhóm field hay bị sót nhất nếu chỉ crawl lưới. Rà kỹ nhóm này.

${chiCoTrenForm.map(c => `- [ ] ${c}`).join('\n') || '_(không có)_'}

## 4. Chỉ có trên lưới, không có trên form (${chiCoTrenLuoi.length})
> Thường là field tính toán runtime (Thành tiền, Tổng...), field snapshot, hoặc trạng thái hệ thống.

${chiCoTrenLuoi.map(c => `- [ ] ${c}`).join('\n') || '_(không có)_'}

## 5. Bảng con (one2many) thấy trên form (${(kq.lop2_form.bangCon || []).length})
> Mỗi bảng ở đây = 1 quan hệ one2many. Tên khối chính là tên nghiệp vụ nên dùng khi đặt tên collection/nested list.

${(kq.lop2_form.bangCon || []).map((b, i) => `${i + 1}. **${b.tieuDeKhoi || '(không lấy được tên khối — xem ảnh)'}**${b.tab ? ` _(tab: ${b.tab})_` : ''}\n   Cột: ${b.cot.join(' | ')}`).join('\n') || '_(không có)_'}

## 6. Popup/dòng con đã mở (${kq.lop3_popupCon.length})
${kq.lop3_popupCon.map(p => `### Nút "${p.nutMo}" — kiểu mở: \`${p.kieuMo}\`${p.tieuDeHopThoai ? ` — hộp thoại "${p.tieuDeHopThoai}"` : ''}
${p.kieuMo === 'popup-rieng'
    ? `Field riêng của từng dòng (đây mới là field thật để thiết kế, KHÔNG phải cột hiển thị ở mục 5):\n${p.fieldMoi.map(f => `- [ ] ${f}`).join('\n')}`
    : '_Nút chèn dòng thẳng vào bảng (không có popup riêng) → field của dòng chính là các cột ở mục 5. **Mở ảnh `anh/04-dong-con-*.png` xem kiểu nhập từng ô** (dropdown? số? ngày?)._'}`).join('\n\n') || '_(chưa mở popup con nào — nếu mục 5 có bảng, PHẢI chạy lại với --nut-them-dong để lấy field từng dòng)_'}
${(kq.lop2_form.bangCon || []).length > 0 && kq.schemaApi && kq.schemaApi.phanLoai.one2many.length === 0
    ? `\n> ⚠️ **Cảnh báo:** form có ${(kq.lop2_form.bangCon || []).length} bảng con nhưng API bản ghi trắng KHÔNG có field dạng list nào.\n> Nghĩa là hệ thống nguồn lưu khối này ở nơi khác (bảng/endpoint riêng), không nhúng trong bản ghi chính.\n> → Đây là **quyết định thiết kế cần cân nhắc**: nested list trong Document, hay collection riêng? Hỏi chủ dự án nếu ảnh hưởng lớn.\n` : ''}

## 7. Schema từ API${kq.schemaApi ? ` — \`${kq.schemaApi.url}\`` : ''}
${kq.schemaApi ? `
Tổng ${kq.schemaApi.tongField} field.

**many2one (field ID tham chiếu):**
${kq.schemaApi.phanLoai.many2one.map(k => `- [ ] \`${k}\` — đã ánh xạ sang field nào trong thiết kế?`).join('\n') || '_(không có)_'}

**one2many (field danh sách):**
${kq.schemaApi.phanLoai.one2many.map(k => `- [ ] \`${k}\` — đã thiết kế bảng/collection con chưa?`).join('\n') || '_(không có)_'}

**vô hướng (kèm kiểu + mẫu giá trị — dùng trực tiếp cho cột Type/Validation của DTO):**
${kq.schemaApi.phanLoai.voHuong.map(k => {
    const v = kq.schemaApi.banGhiTrang[k]
    const kieu = v === null ? 'null (không suy được, xem field cùng nhóm)' : Array.isArray(v) ? 'array' : typeof v
    const mau = JSON.stringify(v)
    return `- \`${k}\`: kiểu \`${kieu}\`, mẫu \`${mau && mau.length > 50 ? mau.slice(0, 50) + '…' : mau}\``
  }).join('\n')}
` : '_Không tìm thấy API bản ghi trắng — mở `network.json` đọc tay._'}

## 7b. Ánh xạ field-key ↔ nhãn hiển thị (GridConfig/LayoutTemplate)
${kq.gridConfig ? `> Nguồn: \`${kq.gridConfig.url}\` — dùng bảng này để điền cột "Nguồn (field-key hệ thống nguồn)"
> trong tài liệu thiết kế, KHỎI phải đoán field-key theo quy ước tên như mục 7.

| Field-key | Nhãn hiển thị | DataType | Hiện trên lưới? |
|---|---|---|---|
${kq.gridConfig.fields.map(f => `| \`${f.fieldName}\` | ${f.caption || ''} | ${f.dataType || ''} | ${f.visible ? 'có' : 'ẩn'} |`).join('\n')}
` : '_(không tìm thấy API dạng cấu hình cột — bỏ qua mục này, dùng mục 7)_'}

## 8. Tên enum bắt được
${kq.goiYEnum.length ? kq.goiYEnum.map(e => `- \`${e}\``).join('\n') : '_(không có)_'}

## 9. Nút chức năng
- Màn danh sách: ${(kq.nutChucNang.manDanhSach || []).join(' | ') || '_(không có)_'}
- Màn form: ${(kq.nutChucNang.manForm || []).join(' | ') || '_(không có)_'}

---

## Việc agent phải làm tiếp (đừng bỏ qua)
- [ ] Mở **tất cả ảnh** trong \`anh/\` và nhìn bằng mắt — DOM heuristic luôn sót bố cục
      (khối lồng nhau, bảng rỗng, field disabled). Nhiều phát hiện quan trọng chỉ thấy qua ảnh.
- [ ] Mục 3: xác nhận từng field chỉ-có-trên-form đã vào thiết kế.
- [ ] Mục 7b (nếu có): dùng bảng field-key ↔ nhãn này trước, đáng tin hơn phải đoán field-key theo
      quy ước tên ở mục 7.
- [ ] Mục 7: mỗi \`many2one\` phải có field Id + field Name snapshot trong thiết kế.
- [ ] Mục 7: mỗi \`one2many\` phải có quyết định rõ: nested list hay collection riêng.
- [ ] Nếu bảng ở mục 5 mà mục 6 rỗng → chạy lại với \`--nut-them-dong "<text nút thêm dòng>"\`.
- [ ] Mục 2b rỗng dù mục 2 có nhãn → DOM heuristic không khớp, PHẢI xác nhận bắt buộc/kiểu nhập bằng
      ảnh \`03-form.png\` trước khi điền cột Validation của DTO Request — không được bỏ trống hay đoán.
- [ ] Mỗi field Request DTO trong tài liệu thiết kế phải có Kiểu + Bắt buộc, suy từ mục 2b (form) và
      mục 7 (mẫu giá trị API) — đây là điều kiện để BE code được ngay không cần hỏi lại.
`

writeFileSync(`${OUT}/ket-qua.json`, JSON.stringify(kq, null, 2))
writeFileSync(`${OUT}/network.json`, JSON.stringify(network, null, 2))
writeFileSync(`${OUT}/doi-chieu.md`, md)

console.log(`\n✅ Xong → ${OUT}`)
console.log('   ĐỌC TRƯỚC: doi-chieu.md  |  XEM ẢNH: anh/*.png')
await browser.close()
