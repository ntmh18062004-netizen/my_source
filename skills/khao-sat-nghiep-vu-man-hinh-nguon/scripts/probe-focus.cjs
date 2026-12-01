// Chẩn đoán focus ô Mã hàng dòng 1 SAU khi điền đầu phiếu (không lưu).
const { startKit, sleep } = require('./cdp-kit.cjs')
const FORM_GRID = `[...document.querySelectorAll('.purchase-grid-detail table.ms-table, .edit-mode table.ms-table')].filter(t => t.offsetParent).pop()`
const IN = `(() => { const t = ${FORM_GRID}; const td = t.querySelectorAll('tbody tr')[0].querySelectorAll('td')[1]; return td.querySelector('input:not([type=checkbox])') })()`
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`!!(${FORM_GRID})`, 30000, 'lưới form')
    await sleep(1200)
    const show = async tag => console.log(tag, JSON.stringify(await k.ev(`(() => { const f = ${IN}; const a = document.activeElement; const r = f ? f.getBoundingClientRect() : null; const top = r ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null; return { hasInput: !!f, rect: r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], active: a.tagName + '.' + (a.className || '').toString().slice(0, 30), topAtCenter: top ? top.tagName + '.' + (top.className || '').toString().slice(0, 40) : null, inputClass: f ? f.className.toString().slice(0, 40) : null } })()`)))
    await show('SAU ĐẦU PHIẾU')
    const cell = await k.rectOf(`(() => { const t = ${FORM_GRID}; return t.querySelectorAll('tbody tr')[0].querySelectorAll('td')[1] })()`)
    await k.tab.clickXY(cell.x, cell.y); await sleep(700)
    await show('SAU BẤM Ô 1 LẦN')
    const r = await k.rectOf(IN)
    if (r) { await k.tab.clickXY(r.x, r.y); await sleep(500) }
    await show('SAU BẤM TÂM INPUT')
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
