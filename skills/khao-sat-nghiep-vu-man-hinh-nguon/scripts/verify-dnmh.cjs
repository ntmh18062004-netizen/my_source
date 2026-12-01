// XÁC MINH (chỉ đọc): mở đề nghị ở chế độ xem, in đúng từng dòng hàng theo tên cột và các field đầu phiếu.
const fs = require('fs')
const { startKit, sleep } = require('./cdp-kit.cjs')
const DIR = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
const SO_NO = process.argv[2] || 'DN00009'
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`[...document.querySelectorAll('tbody tr')].some(r => r.innerText.includes(${JSON.stringify(SO_NO)}))`, 60000, 'dòng ' + SO_NO)
    await sleep(800)
    const xem = await k.rectOf(`[...[...document.querySelectorAll('tbody tr')].find(r => r.innerText.includes(${JSON.stringify(SO_NO)})).querySelectorAll('*')].filter(e => e.offsetParent && (e.innerText || '').trim() === 'Xem').sort((a, b) => a.innerText.length - b.innerText.length)[0]`)
    await k.tab.clickXY(xem.x, xem.y)
    await k.waitFor(`document.body.innerText.includes('Trạng thái ĐNMH')`, 20000, 'màn xem')
    await sleep(1200)
    const head = await k.ev(`(() => { const d = document.querySelector('.layout-voucher, .body-voucher, .content') || document.body; return d.innerText.split('\\n').map(s => s.trim()).filter(Boolean).slice(0, 40).join(' | ') })()`)
    console.log('ĐẦU PHIẾU:', head.slice(0, 900))
    const lines = await k.ev(`(() => { const t = [...document.querySelectorAll('table.ms-table, table')].filter(x => x.offsetParent && [...x.querySelectorAll('th')].some(h => h.innerText.trim() === 'Mã hàng') && [...x.querySelectorAll('th')].some(h => h.innerText.trim() === 'Số lượng')).pop(); if (!t) return null; const heads = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()); return [...t.querySelectorAll('tbody tr')].map(r => { const tds = [...r.querySelectorAll('td')].map(td => td.innerText.trim().replace(/\\s+/g, ' ')); const o = {}; heads.forEach((h, i) => { if (h && tds[i] !== undefined && tds[i] !== '') o[h] = tds[i] }); return o }) })()`)
    console.log('DÒNG HÀNG:', JSON.stringify(lines, null, 1))
    await k.tab.shot(DIR + '/11-xem-xac-minh-' + SO_NO + '.png')
    fs.writeFileSync(DIR + '/xac-minh-' + SO_NO + '.json', JSON.stringify({ dau: head, dong: lines }, null, 1))
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
