// doc-layout.cjs — đọc bố cục 1 màn master–detail của MISA theo từng tab (CHỈ ĐỌC, CDP thô).
// Tách riêng: lưới CHÍNH (trên), lưới CHI TIẾT (dưới), chip trạng thái (+số đếm), ô chọn trên thanh công cụ
// (kèm tùy chọn khi mở), icon thanh công cụ, ô chi tiết (NCC/...). Mở TAB MỚI, đóng đúng tab đó.
// Dùng: node doc-layout.cjs <url> <outDir> "<tab1>|<tab2>|..."
const fs = require('fs')
const path = require('path')
const { connect, openTab, closeTab, sleep } = require('./cdp-raw.cjs')

const [url, outDir, tabsArg] = process.argv.slice(2)
if (!url || !outDir || !tabsArg) { console.error('usage: doc-layout.cjs <url> <outDir> "<tab1>|<tab2>"'); process.exit(1) }
fs.mkdirSync(outDir, { recursive: true })
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()
const tabs = tabsArg.split('|')

// Đọc tiêu đề các cột của MỘT lưới (theo chỉ số trong danh sách lưới đã đánh dấu)
const SCROLL_HEADS = idx => `(async () => {
  const g = document.querySelector('[data-layout-grid="${idx}"]')
  const out = []
  if (!g) return out
  const step = Math.max(200, g.clientWidth - 150)
  for (let x = 0; x <= g.scrollWidth; x += step) {
    g.scrollLeft = x
    await new Promise(r => setTimeout(r, 300))
    for (const h of g.querySelectorAll('th')) {
      if (!h.offsetParent) continue
      const t = h.innerText.trim().replace(/\\s+/g, ' ')
      if (t && !out.some(o => o.t === t)) out.push({ t, w: Math.round(h.getBoundingClientRect().width) })
    }
  }
  g.scrollLeft = 0
  return out
})()`

;(async () => {
  const cdp = await connect()
  const tab = await openTab(cdp, url)
  const summary = { url, results: [] }
  try {
    for (const label of tabs) {
      const pos = await tab.evaluate(`(() => {
        const want = ${JSON.stringify(label)}
        const els = [...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length <= 2 && e.innerText && e.innerText.trim() === want)
        els.sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)
        const r = els[0] && els[0].getBoundingClientRect()
        return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
      })()`)
      if (!pos) { summary.results.push({ tab: label, error: 'không thấy tab' }); console.log('!', label, 'không thấy'); continue }
      await tab.clickXY(pos.x, pos.y)
      await sleep(3000)
      const r = { tab: label }

      // 1) đánh dấu các lưới theo vị trí dọc: trên = chính, dưới = chi tiết
      r.grids = await tab.evaluate(`(() => {
        const cand = [...document.querySelectorAll('*')].filter(e => e.offsetParent && e.clientWidth > 300 && e.querySelectorAll('th').length >= 3 && e.scrollWidth >= e.clientWidth)
        // chỉ giữ lưới trong cùng (bỏ phần tử cha bao lưới con)
        const leaf = cand.filter(e => !cand.some(x => x !== e && e.contains(x)))
        const uniq = [...new Set(leaf)].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
        return uniq.map((e, i) => { e.setAttribute('data-layout-grid', String(i)); return { idx: i, top: Math.round(e.getBoundingClientRect().top), sw: e.scrollWidth, cw: e.clientWidth, ths: e.querySelectorAll('th').length } })
      })()`)
      r.masterHeads = r.grids[0] ? await tab.evaluate(SCROLL_HEADS(0)) : []
      r.detailHeads = r.grids[1] ? await tab.evaluate(SCROLL_HEADS(1)) : []

      // 2) chip trạng thái: phần tử ngắn có số đếm cuối, nằm trong dải trên lưới chính
      r.chips = await tab.evaluate(`[...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length <= 3 && e.innerText && /^[^\\n]{1,30}\\s\\d+$|^Tất cả$/.test(e.innerText.trim()) && e.getBoundingClientRect().top < 260 && e.getBoundingClientRect().top > 150).map(e => e.innerText.trim().replace(/\\s+/g, ' ')).filter((v, i, a) => a.indexOf(v) === i)`)

      // 3) ô chọn/select trên thanh công cụ và nội dung hiện tại
      r.selects = await tab.evaluate(`[...document.querySelectorAll('.ms-combobox, [class*=combobox], [class*=select], [class*=dropdown]')].filter(e => e.offsetParent && e.getBoundingClientRect().top < 200 && e.getBoundingClientRect().top > 100 && e.innerText.trim().length > 0 && e.innerText.trim().length < 60).map(e => e.innerText.trim().replace(/\\s+/g, ' ')).filter((v, i, a) => a.indexOf(v) === i)`)

      // 4) icon thanh công cụ (tooltip/title)
      r.icons = await tab.evaluate(`[...document.querySelectorAll('button,[role=button],i,span')].filter(e => e.offsetParent && e.getBoundingClientRect().top < 200 && e.getBoundingClientRect().top > 100 && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().width < 60 && !e.innerText.trim()).map(e => (e.getAttribute('title') || e.getAttribute('aria-label') || e.className.toString().slice(0, 40)).trim()).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i)`)

      // 5) dòng đầu lưới chính + lưới chi tiết
      r.masterRow1 = await tab.evaluate(`(() => { const g = document.querySelector('[data-layout-grid="0"]'); const tr = g && g.querySelector('tbody tr'); return tr ? [...tr.querySelectorAll('td')].map(td => td.innerText.trim().replace(/\\s+/g, ' ')) : null })()`)
      r.detailRow1 = await tab.evaluate(`(() => { const g = document.querySelector('[data-layout-grid="1"]'); const tr = g && g.querySelector('tbody tr'); return tr ? [...tr.querySelectorAll('td')].map(td => td.innerText.trim().replace(/\\s+/g, ' ')) : null })()`)
      r.totals = await tab.evaluate(`[...document.body.innerText.matchAll(/Tổng số:\\s*\\n?\\s*[\\d.,]+/g)].map(m => m[0].replace(/\\s+/g, ' '))`)

      await tab.shot(path.join(outDir, slug(label) + '-layout.png'))
      fs.writeFileSync(path.join(outDir, slug(label) + '-layout.json'), JSON.stringify(r, null, 1))
      summary.results.push({ tab: label, master: r.masterHeads.length, detail: r.detailHeads.length, chips: r.chips })
      console.log('•', label, '| lưới:', r.grids.length, '| cột chính:', r.masterHeads.length, '| cột chi tiết:', r.detailHeads.length, '| chip:', r.chips.join(' ; '))
    }
  } finally {
    fs.writeFileSync(path.join(outDir, '_layout-tong-hop.json'), JSON.stringify(summary, null, 1))
    await closeTab(cdp, tab.targetId).catch(() => {})
    cdp.close()
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
