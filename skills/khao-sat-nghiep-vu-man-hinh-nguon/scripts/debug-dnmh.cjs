// Gỡ lỗi (chỉ đọc + mở dropdown, không lưu): mở "Đơn vị đề nghị mua", dump popup, chụp ảnh; dump các bảng lưới.
const fs = require('fs')
const { startKit, sleep } = require('./cdp-kit.cjs')
const OUT = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`document.body.innerText.includes('Mục đích mua hàng')`, 30000, 'form')
    await sleep(1500)
    const p = await k.rectOf(k.inputOf('Đơn vị đề nghị mua'))
    await k.tab.clickXY(p.x, p.y)
    await sleep(1200)
    console.log('POPUP', JSON.stringify(await k.ev(`[...document.querySelectorAll('[class*=combo-dropdown-panel],[class*=dropdown-panel],[class*=dropdown-body]')].filter(e => e.offsetParent).map(e => e.className.toString().slice(0, 50) + ' :: ' + e.innerText.trim().replace(/\\s+/g, ' ').slice(0, 300))`)))
    console.log('ROWS', JSON.stringify(await k.ev(`[...document.querySelectorAll('tr,td')].filter(e => e.offsetParent && /Văn phòng Hà Đông/.test(e.innerText||'') && e.children.length <= 2).map(e => e.tagName + '.' + e.className.toString().slice(0, 40) + ' :: ' + e.innerText.trim())`)))
    await k.tab.shot(OUT + '/debug-dropdown-don-vi.png')
    const tables = await k.ev(`[...document.querySelectorAll('*')].filter(e => e.offsetParent && e.innerText && e.innerText.includes('Số lượng yêu cầu') && e.innerText.includes('Mã hàng') && e.innerText.length < 3000).map(e => e.tagName + '.' + e.className.toString().slice(0, 60) + ' len=' + e.innerText.length).slice(-8)`)
    console.log('TABLE-LIKE', JSON.stringify(tables))
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
