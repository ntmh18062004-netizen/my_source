const { startKit, sleep } = require('./cdp-kit.cjs')
const FORM_GRID = `[...document.querySelectorAll('.purchase-grid-detail table.ms-table, .edit-mode table.ms-table')].filter(t => t.offsetParent).pop()`
const INPUT_MA_HANG = `(() => { const t = ${FORM_GRID}; const td = t.querySelectorAll('tbody tr')[0].querySelectorAll('td')[1]; return td.querySelector('input') })()`
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`!!(${FORM_GRID})`, 30000, 'lưới form')
    await sleep(1200)
    const p = await k.rectOf(`(() => { const t = ${FORM_GRID}; return t.querySelectorAll('tbody tr')[0].querySelectorAll('td')[1] })()`)
    await k.tab.clickXY(p.x, p.y); await sleep(600)
    await k.ev(`(() => { const f = ${INPUT_MA_HANG}; if (f) f.focus(); return true })()`); await sleep(200)
    await k.tab.insertText('Giấy in A4'); await sleep(2500)
    console.log('CANDIDATES', JSON.stringify(await k.ev(`[...document.querySelectorAll('td,li,div,span,button,[role=option],tr')].filter(e => e.offsetParent && e.innerText && e.innerText.includes('HH-0000001')).map(e => e.tagName + '.' + e.className.toString().slice(0, 40) + ' h=' + Math.round(e.getBoundingClientRect().height) + ' txt=' + JSON.stringify(e.innerText.slice(0, 40)))`)))
    console.log('RECT', JSON.stringify(await k.rectOf(`[...document.querySelectorAll('td,li,div,span,button,[role=option],tr')].filter(e => e.offsetParent && e.innerText && e.innerText.includes('HH-0000001') && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 80).sort((a, b) => a.innerText.length - b.innerText.length)[0]`)))
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
