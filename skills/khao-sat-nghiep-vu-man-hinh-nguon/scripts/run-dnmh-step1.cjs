// Bước 1 CRUD Đề nghị mua hàng: mở form Thêm, đọc nhãn/field thật (chỉ đọc, chưa nhập gì).
const fs = require('fs')
const { startKit, sleep } = require('./cdp-kit.cjs')
const OUT = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
fs.mkdirSync(OUT, { recursive: true })
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`document.body.innerText.includes('Số đề nghị') && document.body.innerText.includes('Mục đích mua hàng')`, 30000, 'form')
    await sleep(1500)
    const labels = await k.ev(`[...document.querySelectorAll('label')].filter(l => l.offsetParent).map(l => l.innerText.trim()).filter(Boolean)`)
    console.log('LABELS', JSON.stringify(labels))
    console.log('INPUTS', JSON.stringify(await k.ev(`[...document.querySelectorAll('input,textarea')].filter(e => e.offsetParent).map(e => (e.placeholder || '') + '|' + e.value + '|' + e.type).slice(0, 40)`)))
    await k.tab.shot(OUT + '/01-form-them-moi.png')
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
