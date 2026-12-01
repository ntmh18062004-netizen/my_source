// Bước 3 (dò, CHƯA LƯU): thêm dòng 2 và mở ô Mã hàng của dòng để xem cách chọn mặt hàng.
const fs = require('fs')
const { startKit, sleep } = require('./cdp-kit.cjs')
const OUT = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
const LINES = `(() => [...document.querySelectorAll('table.ms-table')].find(x => x.offsetParent && [...x.querySelectorAll('th')].some(h => h.innerText.trim() === 'Mã hàng')))`
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`document.body.innerText.includes('Mục đích mua hàng')`, 30000, 'form')
    await sleep(1500)
    await k.clickText('Thêm dòng')
    await sleep(1000)
    const rows = await k.ev(`(${LINES})().querySelectorAll('tbody tr').length`)
    console.log('SỐ DÒNG SAU THÊM', rows)
    // ô Mã hàng của dòng cuối
    const cell = await k.rectOf(`(${LINES})().querySelectorAll('tbody tr')[${rows - 1}].querySelectorAll('td')[1]`)
    console.log('Ô MÃ HÀNG', JSON.stringify(cell))
    await k.tab.clickXY(cell.x, cell.y)
    await sleep(1200)
    console.log('POPUP', JSON.stringify(await k.ev(`[...document.querySelectorAll('[class*=combo-dropdown-panel],[class*=dropdown-panel],[role=listbox],[class*=popover]')].filter(e => e.offsetParent && e.innerText.trim()).map(e => e.className.toString().slice(0, 40) + ' :: ' + e.innerText.trim().replace(/\\s+/g, ' ').slice(0, 400))`)))
    console.log('INPUTS MỞ', JSON.stringify(await k.ev(`[...document.querySelectorAll('input')].filter(e => e.offsetParent && e.getBoundingClientRect().top > 0).map(e => (e.placeholder || '') + '|' + e.value).slice(-12)`)))
    await k.tab.shot(OUT + '/03-o-ma-hang-dong-2.png')
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
