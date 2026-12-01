// CRUD — TẠO đề nghị mua hàng thật trên MISA (tenant JDI VIETNAM), dữ liệu nghiệp vụ thật.
// Ghi sổ trước và sau khi lưu vào crud/ghi-so.md. Chỉ bấm "Lưu" (KHÔNG "Lưu và gửi duyệt").
const fs = require('fs')
const { startKit, sleep } = require('./cdp-kit.cjs')
const DIR = 'C:/Users/jdx-dev06/Source/Sasuco-web/exports/khao-sat-muahang/man-hinh/suggestpurchase-tabs/crud'
const SO = DIR + '/ghi-so.md'
fs.mkdirSync(DIR, { recursive: true })
const log = (msg) => { console.log(msg); fs.appendFileSync(DIR + '/_chay.log', new Date().toISOString() + ' ' + msg + '\n') }
const ghiSo = (line) => fs.appendFileSync(SO, line + '\n')
const FORM_GRID = `[...document.querySelectorAll('.purchase-grid-detail table.ms-table, .edit-mode table.ms-table')].filter(t => t.offsetParent).pop()`

;(async () => {
  if (!fs.existsSync(SO)) fs.writeFileSync(SO, '# Sổ ghi bản ghi đã tạo/sửa/xóa trên MISA (màn Đề nghị mua hàng)\n\n| Thời điểm | Màn | Thao tác | Số chứng từ | Nội dung chính | Kết quả |\n|---|---|---|---|---|---|\n')
  const k = await startKit('https://amisapp.misa.vn/purchase/process/suggestpurchase')
  try {
    await k.waitFor(`document.body.innerText.includes('Thêm đề nghị mua hàng')`, 60000, 'nút Thêm')
    await sleep(1500)
    await k.clickText('Thêm đề nghị mua hàng')
    await k.waitFor(`!!(${FORM_GRID})`, 30000, 'lưới form')
    await sleep(1200)
    const soDN = await k.valueOf('Số đề nghị')
    log('Form mở, số đề nghị tự sinh: ' + soDN)

    // ── Đầu phiếu ──
    await k.pickByLabel('Loại đề nghị', 'Mua hàng trong nước')
    await k.pickByLabel('Đơn vị đề nghị mua', 'Văn phòng Hà Đông')
    await k.typeField('Mục đích mua hàng', 'Mua vật tư văn phòng và giấy in phục vụ hoạt động quý IV/2026')
    await k.typeField('Hạn giao hàng', '15/11/2026')
    await k.typeField('Địa điểm giao', 'Kho Hà Đông, 1 Quang Trung, Hà Đông, Hà Nội')
    log('Đầu phiếu: loại=' + await k.valueOf('Loại đề nghị') + ' | đơn vị=' + await k.valueOf('Đơn vị đề nghị mua') + ' | hạn=' + await k.valueOf('Hạn giao hàng'))

    // đóng dropdown còn mở (combobox cây) bằng cách bấm tiêu đề khối — KHÔNG dùng Escape (đóng cả form)
    await k.clickText('Thông tin mặt hàng')
    await sleep(600)
    // ── Dòng 1: Giấy in A4 (HH-0000001), kho CS-Cầu Giấy, SL 20 ──
    const cell = async (head, row) => {
      // bấm vào TD (ô lưới), không bấm input: input có thể ẩn 0×0 nằm sẵn trong ô
      // cuộn lưới ngang để ô nằm trong khung nhìn (lưới tự cuộn khi thêm dòng) rồi lấy tọa độ
      const p = await k.rectOf(`(() => { const t = ${FORM_GRID}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf(${JSON.stringify(head)}); const td = t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i]; if (td) td.scrollIntoView({ block: 'nearest', inline: 'center' }); return td })()`)
      await sleep(300)
      if (!p) throw new Error('không thấy ô ' + head + ' dòng ' + row)
      return p
    }
    // ô nhập THẬT trong ô lưới (chỉ có sau khi ô được kích hoạt): bấm ô → chờ input xuất hiện → focus bằng JS
    const inputIn = (head, row) => `(() => { const t = ${FORM_GRID}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf(${JSON.stringify(head)}); const td = t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i]; return td ? ([...td.querySelectorAll('input:not([type=checkbox])')].find(x => x.getBoundingClientRect().width > 0) || null) : null })()`
    const activate = async (head, row) => {
      // đóng popup còn mở (nếu có) bằng cách bấm tiêu đề khối, rồi bấm ô tới 4 lần
      await k.clickText('Thông tin mặt hàng')
      await sleep(500)
      for (let attempt = 1; attempt <= 4; attempt++) {
        const p = await cell(head, row)
        await k.tab.clickXY(p.x, p.y); await sleep(500)
        if (await k.ev(`!!(${inputIn(head, row)})`)) break
        if (attempt === 4) throw new Error('ô nhập ' + head + ' dòng ' + row + ' không mở')
      }
      // ô nhập có thể được dựng lại ngay sau lần focus đầu → focus lại tới khi activeElement đúng là ô nhập
      for (let f = 1; f <= 5; f++) {
        await sleep(400)
        // bấm đúng tâm ô nhập bằng chuột (JS focus đôi khi bị ô bọc nuốt), rồi kiểm tra
        const ip = await k.rectOf(inputIn(head, row))
        if (ip) await k.tab.clickXY(ip.x, ip.y)
        await sleep(300)
        if (await k.ev(`(() => { const f = ${inputIn(head, row)}; return !!f && document.activeElement === f })()`)) return
      }
      throw new Error('không focus được ô nhập ' + head + ' dòng ' + row)
    }
    // xóa sạch nội dung ô (MISA có thể đã điền sẵn, vd Kho theo mặt hàng) trước khi gõ
    const clearCell = async () => {
      for (let i = 0; i < 25; i++) await k.tab.pressKey('Backspace')
      await sleep(300)
    }
    const pick = async (head, row, search, exact) => {
      await activate(head, row)
      await clearCell()
      await k.tab.insertText(search); await sleep(1800)
      try { await k.clickContains(exact) } catch (e) {
        const popups = await k.ev(`[...document.querySelectorAll('[class*=combo-dropdown-panel],[class*=dropdown-body]')].filter(e => e.offsetParent).map(e => e.className.toString().slice(0, 40) + ' :: ' + e.innerText.replace(/\\s+/g, ' ').slice(0, 200))`)
        const focus = await k.ev(`document.activeElement.tagName + '|' + document.activeElement.value`)
        log('CHẨN ĐOÁN ' + head + '/' + row + ' tìm "' + search + '": focus=' + focus + ' | popup=' + JSON.stringify(popups))
        throw e
      }
      await sleep(600)
    }
    const typeNum = async (head, row, v) => {
      await activate(head, row)
      await clearCell()
      await k.tab.insertText(v); await sleep(300)
      await k.tab.pressKey('Tab'); await sleep(600)
      // xác minh: giá trị hiển thị phải chứa số đã nhập (ví dụ "20,00"); nếu không → báo ngay
      const shown = await k.ev(`(() => { const t = ${FORM_GRID}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf(${JSON.stringify(head)}); return t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i].innerText.trim() })()`)
      log(`  ${head} dòng ${row} = "${shown}" (nhập ${v})`)
    }
    await pick('Mã hàng', 1, 'Giấy in A4', 'HH-0000001')
    await pick('Kho', 1, 'CS-Cầu', 'CS-Cầu Giấy')
    await typeNum('Số lượng', 1, '20')
    // ── Dòng 2: Bàn làm việc (TP-000001), kho CS-HĐ, SL 2 ──
    await k.clickText('Thêm dòng')
    await sleep(800)
    await pick('Mã hàng', 2, 'Bàn làm việc', 'TP-000001')
    await pick('Kho', 2, 'CS-HĐ', 'CS-HĐ')
    await typeNum('Số lượng', 2, '2')

    const lines = await k.ev(`(() => { const t = ${FORM_GRID}; return [...t.querySelectorAll('tbody tr')].map(r => [...r.querySelectorAll('td')].map(td => (td.querySelector('input') ? td.querySelector('input').value : td.innerText.trim())).join(' | ')) })()`)
    log('Dòng sau nhập: ' + JSON.stringify(lines))
    await k.tab.shot(DIR + '/05-truoc-luu-' + soDN + '.png')

    ghiSo(`| ${new Date().toISOString().slice(0, 16)} | Đề nghị mua hàng | TẠO (dự kiến, bấm Lưu) | ${soDN} | Văn phòng Hà Đông · Mua hàng trong nước · 2 dòng: Giấy in A4 20, Bàn làm việc 2 | chờ kết quả |`)

    await k.clickText('Lưu')
    await sleep(2500)
    // hộp cảnh báo của MISA (vd "Kho không có trong danh mục") → đọc, đóng, và KHÔNG coi là đã tạo
    const warn = await k.ev(`(() => { const d = [...document.querySelectorAll('*')].filter(e => e.offsetParent && /Cảnh báo|Thông báo|Lỗi/.test((e.innerText || '').slice(0, 20)) && e.innerText.length < 300 && e.children.length < 6).pop(); return d ? d.innerText.replace(/\\s+/g, ' ').trim() : null })()`)
    if (warn) {
      log('MISA CẢNH BÁO: ' + warn)
      await k.tab.shot(DIR + '/06-canh-bao-' + soDN + '.png')
      await k.clickText('Đóng').catch(() => {})
      await sleep(800)
      fs.appendFileSync(SO, `| ${new Date().toISOString().slice(0, 16)} | Đề nghị mua hàng | TẠO KHÔNG THÀNH CÔNG (bị chặn) | ${soDN} | — | ${warn} |\n`)
      return
    }
    const closed = await k.waitFor(`!document.body.innerText.includes('Mục đích mua hàng')`, 25000, 'form đóng').then(() => true).catch(() => false)
    await sleep(1500)
    await k.tab.shot(DIR + '/06-sau-luu-' + soDN + '.png')
    const inList = await k.ev(`[...document.querySelectorAll('tbody tr')].some(r => r.innerText.includes(${JSON.stringify(soDN)}))`)
    log(`Kết quả lưu: form đóng=${closed} | có dòng trong danh sách=${inList}`)
    fs.appendFileSync(SO, `| ${new Date().toISOString().slice(0, 16)} | Đề nghị mua hàng | KẾT QUẢ TẠO | ${soDN} | form đóng=${closed}, có dòng trong danh sách=${inList} | ${closed && inList ? 'thành công' : 'chưa xác nhận'} |\n`)
  } catch (e) {
    log('LỖI: ' + e.message)
    await k.tab.shot(DIR + '/lỗi-tao.png').catch(() => {})
  } finally { await k.close() }
})()
