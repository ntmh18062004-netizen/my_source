// Bước 2 CRUD Đề nghị mua hàng: điền phần đầu phiếu bằng dữ liệu nghiệp vụ thật, đọc lưới dòng, CHƯA LƯU.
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
    await k.waitFor(`document.body.innerText.includes('Mục đích mua hàng')`, 30000, 'form')
    await sleep(1500)

    await k.pickByLabel('Loại đề nghị', 'Mua hàng trong nước')
    console.log('Loại đề nghị =', await k.valueOf('Loại đề nghị'))
    await k.pickByLabel('Đơn vị đề nghị mua', 'Văn phòng Hà Đông')
    console.log('Đơn vị đề nghị mua =', await k.valueOf('Đơn vị đề nghị mua'))
    await k.typeField('Mục đích mua hàng', 'Mua vật tư văn phòng và giấy in phục vụ hoạt động quý IV/2026')
    await k.typeField('Hạn giao hàng', '15/11/2026')
    console.log('Hạn giao hàng =', await k.valueOf('Hạn giao hàng'))
    await k.typeField('Địa điểm giao', 'Kho Hà Đông, 1 Quang Trung, Hà Đông, Hà Nội')
    console.log('Mục đích =', await k.valueOf('Mục đích mua hàng'), '| Địa điểm =', await k.valueOf('Địa điểm giao'))

    // lưới dòng hàng = bảng có tiêu đề "Mã hàng" và "Số lượng" (không lấy bảng tổng/bảng khác)
    const grid = await k.ev(`(() => { const t = [...document.querySelectorAll('table.ms-table')].find(x => x.offsetParent && [...x.querySelectorAll('th')].some(h => h.innerText.trim() === 'Mã hàng')); if (!t) return null; return { heads: [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).filter(Boolean), rows: [...t.querySelectorAll('tbody tr')].map(r => [...r.querySelectorAll('td')].map(td => (td.querySelector('input') ? 'INPUT:' + td.querySelector('input').value : td.innerText.trim())).join(' | ')) } })()`)
    console.log('GRID', JSON.stringify(grid, null, 1))
    await k.tab.shot(OUT + '/02-dau-phieu-da-dien.png')
  } catch (e) { console.log('ERR', e.message) } finally { await k.close() }
})()
