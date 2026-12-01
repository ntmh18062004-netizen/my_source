const { startKit, sleep } = require('./cdp-kit.cjs')
const OUT = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
const FORM_GRID = `[...document.querySelectorAll('.purchase-grid-detail table.ms-table, .edit-mode table.ms-table')].filter(t => t.offsetParent).pop()`
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`!!(${FORM_GRID})`, 30000, 'lưới form')
    await sleep(1200)
    console.log('FORM GRID', JSON.stringify(await k.ev(`(() => { const t = ${FORM_GRID}; return { heads: [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).filter(Boolean), rows: [...t.querySelectorAll('tbody tr')].length } })()`)))
    const cell = await k.rectOf(`(() => { const t = ${FORM_GRID}; return t.querySelectorAll('tbody tr')[0].querySelectorAll('td')[1] })()`)
    console.log('CELL MA HANG', JSON.stringify(cell))
    await k.tab.clickXY(cell.x, cell.y)
    await sleep(1500)
    console.log('VISIBLE HH', JSON.stringify(await k.ev(`[...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length === 0 && /HH-0000001|Giấy in A4/.test(e.textContent || '')).map(e => e.tagName + '.' + e.className.toString().slice(0, 60) + ' :: ' + e.textContent.trim().slice(0, 60)).slice(0, 12)`)))
    console.log('INPUT FOCUS', await k.ev(`(() => { const a = document.activeElement; return a ? a.tagName + '|' + (a.placeholder || '') + '|' + a.className.toString().slice(0, 50) : null })()`))
    await k.tab.shot(OUT + '/04-o-ma-hang-form.png')
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
