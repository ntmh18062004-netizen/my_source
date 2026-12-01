// Dò popup chọn Mã hàng: kích hoạt ô → focus input → gõ → đọc các phần tử nhìn thấy (không lưu).
const { startKit, sleep } = require('./cdp-kit.cjs')
const DIR = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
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
    await k.tab.clickXY(p.x, p.y)
    await sleep(600)
    console.log('INPUT CÓ SAU BẤM 1 LẦN', await k.ev(`!!(${INPUT_MA_HANG})`))
    await k.ev(`(() => { const f = ${INPUT_MA_HANG}; if (f) f.focus(); return true })()`)
    await sleep(200)
    console.log('FOCUS', await k.ev(`document.activeElement.tagName + '|' + (document.activeElement.className || '').toString().slice(0, 40)`))
    await k.tab.insertText('Giấy in')
    await sleep(2500)
    console.log('VISIBLE GIẤY', JSON.stringify(await k.ev(`[...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length === 0 && /Giấy in/.test(e.textContent || '')).map(e => e.tagName + '.' + e.className.toString().slice(0, 50) + ' :: ' + e.textContent.trim().slice(0, 80)).slice(0, 10)`)))
    console.log('POPUP-LIKE', JSON.stringify(await k.ev(`[...document.querySelectorAll('[class*=dropdown],[class*=combo],[class*=popper],[class*=popup],[role=listbox]')].filter(e => e.offsetParent && e.innerText.trim()).map(e => e.className.toString().slice(0, 45) + ' :: ' + e.innerText.trim().replace(/\\s+/g, ' ').slice(0, 160)).slice(0, 8)`)))
    await k.tab.shot(DIR + '/07-popup-ma-hang.png')
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
