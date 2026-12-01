// doc-tab.cjs — đọc từng tab của 1 màn danh sách MISA (CHỈ ĐỌC), qua CDP thô (cdp-raw.cjs).
// Dùng: node doc-tab.cjs <url> <outDir> "<tab1>|<tab2>|..."
// Mở TAB MỚI do script tạo, đóng đúng tab đó khi xong. Không đụng tab khác.
// Ghi: <outDir>/<tab-slug>.json, <tab-slug>.png (đầu), <tab-slug>-cuoi-ngang.png, _tong-hop.json
const fs = require('fs')
const path = require('path')
const { connect, openTab, closeTab, sleep } = require('./cdp-raw.cjs')

const [url, outDir, tabsArg] = process.argv.slice(2)
if (!url || !outDir || !tabsArg) { console.error('usage: doc-tab.cjs <url> <outDir> "<tab1>|<tab2>"'); process.exit(1) }
fs.mkdirSync(outDir, { recursive: true })
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()
const tabs = tabsArg.split('|')

;(async () => {
  const cdp = await connect()
  const tab = await openTab(cdp, url)
  const summary = { url, results: [] }
  try {
    for (const label of tabs) {
      // 1) tìm tab theo đúng nhãn, lấy toạ độ tâm, bấm bằng chuột thật
      const pos = await tab.evaluate(`(() => {
        const want = ${JSON.stringify(label)}
        const els = [...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length <= 2 && e.innerText && e.innerText.trim() === want)
        els.sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)
        const e = els[0]
        if (!e) return null
        const r = e.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      })()`)
      if (!pos) { summary.results.push({ tab: label, error: 'không thấy tab' }); console.log('!', label, 'không thấy'); continue }
      await tab.clickXY(pos.x, pos.y)
      await sleep(3000)
      const r = { tab: label }

      // 2) trạng thái tab đang chọn, tổng số, nút, ô tìm kiếm
      r.tabs = await tab.evaluate(`[...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length <= 2 && e.innerText && ${JSON.stringify(tabs)}.includes(e.innerText.trim())).map(e => e.innerText.trim() + (/active|selected|current/.test(e.className.toString()) || e.closest('.active,[class*=active]') ? ' [*]' : '')).filter((v, i, a) => a.indexOf(v) === i)`)
      r.totalText = await tab.evaluate(`(() => { const m = document.body.innerText.match(/Tổng số:\\s*[\\d.,]+/); return m ? m[0] : null })()`)
      r.buttons = await tab.evaluate(`[...new Set([...document.querySelectorAll('button,[role=button]')].filter(e => e.offsetParent && e.getBoundingClientRect().height > 0).map(e => e.innerText.trim().replace(/\\s+/g, ' ')).filter(t => t && t.length < 50))]`)
      r.inputs = await tab.evaluate(`[...document.querySelectorAll('input')].filter(e => e.offsetParent).map(e => e.placeholder || e.type).filter(Boolean)`)

      // 3) bảng chính: phần tử cuộn ngang có nhiều th nhất; cuộn từng bước gộp tiêu đề theo thứ tự
      const grid = await tab.evaluate(`(() => {
        const s = [...document.querySelectorAll('*')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 5 && e.clientWidth > 300 && e.querySelectorAll('th').length >= 3)
          .sort((a, b) => b.querySelectorAll('th').length - a.querySelectorAll('th').length)[0]
        if (!s) return null
        s.setAttribute('data-doc-grid', '1')
        return { sw: s.scrollWidth, cw: s.clientWidth }
      })()`)
      r.grid = grid
      r.heads = []
      if (grid) {
        const step = Math.max(200, grid.cw - 150)
        for (let x = 0; x <= grid.sw; x += step) {
          await tab.evaluate(`(() => { const e = document.querySelector('[data-doc-grid="1"]'); e.scrollLeft = ${x}; return true })()`)
          await sleep(350)
          const hs = await tab.evaluate(`[...document.querySelector('[data-doc-grid="1"]').querySelectorAll('th')].filter(h => h.offsetParent).map(h => ({ t: h.innerText.trim().replace(/\\s+/g, ' '), w: Math.round(h.getBoundingClientRect().width) }))`)
          for (const h of hs) if (h.t && !r.heads.some(x => x.t === h.t)) r.heads.push(h)
        }
        await tab.evaluate(`document.querySelector('[data-doc-grid="1"]').scrollLeft = document.querySelector('[data-doc-grid="1"]').scrollWidth; true`)
        await sleep(300)
        await tab.shot(path.join(outDir, slug(label) + '-cuoi-ngang.png'))
        await tab.evaluate(`document.querySelector('[data-doc-grid="1"]').scrollLeft = 0; true`)
      }

      // 4) dòng đầu (text từng ô) + ảnh
      r.firstRow = await tab.evaluate(`(() => { const tr = document.querySelector('[data-doc-grid="1"] tbody tr'); return tr ? [...tr.querySelectorAll('td')].map(td => td.innerText.trim().replace(/\\s+/g, ' ')) : null })()`)
      await tab.shot(path.join(outDir, slug(label) + '.png'))
      fs.writeFileSync(path.join(outDir, slug(label) + '.json'), JSON.stringify(r, null, 1))
      summary.results.push({ tab: label, cols: r.heads.length, total: r.totalText, buttons: r.buttons.length })
      console.log('•', label, '| cột:', r.heads.length, '|', r.totalText || '(không có tổng số)', '| nút:', r.buttons.length)
    }
  } finally {
    fs.writeFileSync(path.join(outDir, '_tong-hop.json'), JSON.stringify(summary, null, 1))
    await closeTab(cdp, tab.targetId).catch(() => {})
    cdp.close()
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
