// SỬA đề nghị DN00009 (do chính mình tạo): đặt SL dòng 1 = 20, dòng 2 = 2, rồi Lưu. Ghi sổ trước/sau.
const fs = require('fs')
const { startKit, sleep } = require('./cdp-kit.cjs')
const DIR = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
const SO = DIR + '/ghi-so.md'
const SO_NO = process.argv[2] || 'DN00009'
const log = m => { console.log(m); fs.appendFileSync(DIR + '/_chay.log', new Date().toISOString() + ' ' + m + '\n') }
const FORM_GRID = `[...document.querySelectorAll('.purchase-grid-detail table.ms-table, .edit-mode table.ms-table')].filter(t => t.offsetParent).pop()`
const SL_INPUT = (row) => `(() => { const t = ${FORM_GRID}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf('Số lượng'); const td = t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i]; return td ? ([...td.querySelectorAll('input')].find(x => x.getBoundingClientRect().width > 0) || null) : null })()`

;(async () => {
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    // 1) tìm dòng DN00009 trong danh sách → Xem
    await k.waitFor(`[...document.querySelectorAll('tbody tr')].some(r => r.innerText.includes(${JSON.stringify(SO_NO)}))`, 60000, 'dòng ' + SO_NO)
    await sleep(800)
    // nút "Xem" nằm trong cột Chức năng của đúng dòng số đề nghị
    const rowXem = await k.rectOf(`[...[...document.querySelectorAll('tbody tr')].find(r => r.innerText.includes(${JSON.stringify(SO_NO)})).querySelectorAll('*')].filter(e => e.offsetParent && (e.innerText || '').trim() === 'Xem').sort((a, b) => a.innerText.length - b.innerText.length)[0]`)
    if (!rowXem) throw new Error('không thấy nút Xem của ' + SO_NO)
    await k.tab.clickXY(rowXem.x, rowXem.y)
    await k.waitFor(`document.body.innerText.includes('Trạng thái ĐNMH')`, 20000, 'màn xem')
    await sleep(1000)
    await k.clickText('Sửa')
    await k.waitFor(`!!(${FORM_GRID}) && document.body.innerText.includes('Mục đích mua hàng')`, 20000, 'form sửa')
    await sleep(1200)
    log('Đang sửa ' + SO_NO)

    // 2) đặt SL: bấm ô Số lượng → chờ input hiển thị → focus → chọn hết → gõ → Tab
    const setSL = async (row, value) => {
      const td = await k.rectOf(`(() => { const t = ${FORM_GRID}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf('Số lượng'); const td = t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i]; if (td) td.scrollIntoView({ block: 'nearest', inline: 'center' }); return td })()`)
      await sleep(300)
      const td2 = await k.rectOf(`(() => { const t = ${FORM_GRID}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf('Số lượng'); return t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i] })()`)
      for (let a = 1; a <= 4; a++) {
        await k.tab.clickXY(td2.x, td2.y); await sleep(500)
        if (await k.ev(`!!(${SL_INPUT(row)})`)) break
      }
      const ok = await k.ev(`(() => { const f = ${SL_INPUT(row)}; if (!f) return 'không có input'; f.focus(); return document.activeElement === f ? 'focus OK' : 'focus FAIL ' + document.activeElement.tagName })()`)
      log(`  SL dòng ${row}: ${ok}; giá trị trước = "${await k.ev(`(${SL_INPUT(row)})?.value`)}"`)
      // xóa nội dung cũ bằng Backspace rồi gõ từng phím (ô số có mask)
      for (let i = 0; i < 12; i++) await k.tab.pressKey('Backspace')
      await sleep(200)
      await k.tab.typeKeys(value)
      await sleep(300)
      log('  DEBUG active=' + await k.ev("(() => { const a = document.activeElement; return a.tagName + '|' + (a.className||'').toString().slice(0,40) + '|' + (a.value===undefined?'-':a.value) })()") + ' | ô=' + await k.ev("(() => { const t = " + FORM_GRID + "; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf('Số lượng'); const td = t.querySelectorAll('tbody tr')[" + (row-1) + "].querySelectorAll('td')[i]; return td ? td.innerText.trim() + ' / inputs=' + td.querySelectorAll('input').length : 'x' })()"))
      await k.tab.shot(DIR + '/debug-sl-' + row + '.png')
      await k.tab.pressKey('Tab')
      await sleep(700)
      log(`  SL dòng ${row} sau nhập ${value}: "${await k.ev(`(${SL_INPUT(row)})?.value ?? 'không còn ô'`)}"`)
    }
    await setSL(1, '20')
    await setSL(2, '2')

    // 3) lưu bản ghi đã sửa
    await k.tab.shot(DIR + '/08-truoc-luu-sua-' + SO_NO + '.png')
    await k.clickText('Lưu')
    await sleep(3000)
    const warn = await k.ev(`(() => { const d = [...document.querySelectorAll('*')].filter(e => e.offsetParent && /Cảnh báo|Thông báo|Lỗi/.test((e.innerText || '').slice(0, 20)) && e.innerText.length < 300 && e.children.length < 6).pop(); return d ? d.innerText.replace(/\\s+/g, ' ').trim() : null })()`)
    if (warn) { log('MISA CẢNH BÁO khi sửa: ' + warn); fs.appendFileSync(SO, `| ${new Date().toISOString().slice(0, 16)} | Đề nghị mua hàng | SỬA (bị chặn) | ${SO_NO} | SL 20/2 | ${warn} |\n`); await k.tab.shot(DIR + '/08-canh-bao-sua.png'); return }
    await sleep(1000)
    await k.tab.shot(DIR + '/09-sau-sua-' + SO_NO + '.png')
    const after = await k.ev(`(() => { const t = [...document.querySelectorAll('table.ms-table')].find(x => x.offsetParent && [...x.querySelectorAll('th')].some(h => h.innerText.trim() === 'Số lượng')); return t ? [...t.querySelectorAll('tbody tr')].map(r => r.innerText.replace(/\\s+/g, ' ')) : null })()`)
    log('Sau sửa: ' + JSON.stringify(after))
    fs.appendFileSync(SO, `| ${new Date().toISOString().slice(0, 16)} | Đề nghị mua hàng | SỬA | ${SO_NO} | SL dòng 1 = 20, dòng 2 = 2 | kết quả: ${JSON.stringify(after)} |\n`)
  } catch (e) {
    log('LỖI sửa: ' + e.message)
    await k.tab.shot(DIR + '/lỗi-sua.png').catch(() => {})
  } finally { await k.close() }
})()
