// cdp-kit.cjs — bộ thao tác trên TAB MỚI do script tạo (CDP thô), thay cho Playwright khi tab kẹt.
// Tìm phần tử theo NHÃN (field), theo CHỮ (nút/dòng), bấm bằng chuột thật, nhập bằng Input.insertText.
// Mọi hàm đều chờ được (waitFor) và ném lỗi rõ ràng khi không thấy phần tử.
const { connect, openTab, closeTab, sleep } = require('./cdp-raw.cjs')

/** Mở tab mới ở url, trả {cdp, tab, helpers}; gọi close() khi xong (đóng đúng tab này) */
async function startKit(url) {
  const cdp = await connect()
  const tab = await openTab(cdp, url)
  const ev = tab.evaluate
  const rectOf = js => ev(`(() => { const e = ${js}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height } })()`)

  /** Chờ điều kiện JS (trả truthy) */
  const waitFor = async (expr, timeout = 20000, what = expr) => {
    const t0 = Date.now()
    while (Date.now() - t0 < timeout) {
      if (await ev(`!!(${expr})`).catch(() => false)) return true
      await sleep(250)
    }
    throw new Error('không thấy: ' + what)
  }

  /** Bấm phần tử có chữ đúng (exact) — ưu tiên phần tử nhỏ nhất, nhìn thấy */
  const clickText = async (text, { within = 'document', nth = 0 } = {}) => {
    const js = `[...${within}.querySelectorAll('button,a,span,div,li,td,th,label,[role=button],[role=option],[role=menuitem],[role=row]')].filter(e => e.offsetParent && e.innerText && e.innerText.trim() === ${JSON.stringify(text)} && e.getBoundingClientRect().height > 0).sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[${nth}]`
    const p = await rectOf(js)
    if (!p) throw new Error('không thấy chữ: ' + text)
    await tab.clickXY(p.x, p.y)
    await sleep(400)
  }

  /** Bấm phần tử NHỎ NHẤT nhìn thấy có chữ CHỨA text (dùng cho popup combobox: mục có nhiều cột) */
  const clickContains = async (text, { within = 'document' } = {}) => {
    const js = `[...${within}.querySelectorAll('td,li,div,span,button,[role=option],tr')].filter(e => e.offsetParent && e.innerText && e.innerText.includes(${JSON.stringify(text)}) && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 80).sort((a, b) => a.innerText.length - b.innerText.length)[0]`
    const p = await rectOf(js)
    if (!p) throw new Error('không thấy mục chứa: ' + text)
    await tab.clickXY(p.x, p.y)
    await sleep(500)
  }

  /** Ô trong lưới (form) theo tiêu đề cột và số dòng (1 = dòng đầu); trả JS trỏ tới <input> hoặc <td> */
  const gridCell = (gridExpr, head, row = 1) => `(() => { const t = ${gridExpr}; const i = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim()).indexOf(${JSON.stringify(head)}); const td = t.querySelectorAll('tbody tr')[${row - 1}].querySelectorAll('td')[i]; return td ? (td.querySelector('input') || td) : null })()`

  /** Ô nhập theo nhãn field: tìm .ms-editor có label đúng, lấy input/textarea/[contenteditable] bên trong */
  const inputOf = label => `(() => { const L = [...document.querySelectorAll('label')].filter(l => l.offsetParent && l.innerText.replace('*','').trim() === ${JSON.stringify(label)})[0]; if (!L) return null; let n = L; for (let i = 0; i < 4 && n; i++) { const f = n.querySelector && n.querySelector('input:not([type=checkbox]):not([type=hidden]),textarea'); if (f && f.offsetParent) return f; n = n.parentElement } return null })()`

  /** Nhập text vào field theo nhãn: focus + chọn hết + insertText (đúng cách với Vue) */
  const typeField = async (label, value) => {
    await waitFor(inputOf(label), 15000, 'ô ' + label)
    const p = await rectOf(inputOf(label))
    await tab.clickXY(p.x, p.y)
    await sleep(150)
    await ev(`(() => { const f = ${inputOf(label)}; f.focus(); f.select(); return true })()`)
    await tab.insertText(value)
    await sleep(300)
    await ev(`(() => { const f = ${inputOf(label)}; f.blur(); return true })()`)
    await sleep(300)
  }

  /** Giá trị hiện tại của field theo nhãn */
  /** Giá trị hiện tại: với combobox cây, lựa chọn nằm NGOÀI input → đọc thêm chữ của khung chứa */
  const valueOf = label => ev(`(() => { const f = ${inputOf(label)}; if (!f) return null; if (f.value) return f.value; const box = f.closest('.ms-editor') || f.parentElement; return (box.querySelector('.combo-box-input,.flex-row') ? box.innerText : '').replace(/\\s+/g, ' ').replace(${JSON.stringify(label)}, '').replace('*', '').trim() })()`)

  /** Chọn mục trong dropdown có ô hiển thị theo nhãn: mở bằng chuột, bấm mục đúng chữ */
  const pickByLabel = async (label, item) => {
    await waitFor(inputOf(label), 15000, 'ô ' + label)
    const p = await rectOf(inputOf(label))
    await tab.clickXY(p.x, p.y)
    await sleep(700)
    // chỉ bấm trong popup đang mở (tránh bấm nhầm bảng nền có cùng chữ)
    await clickText(item, { within: "(document.querySelector('[class*=combo-dropdown-panel]') || document)" })
  }

  return { cdp, tab, ev, rectOf, waitFor, clickText, clickContains, gridCell, inputOf, typeField, valueOf, pickByLabel, sleep,
    close: async () => { await closeTab(cdp, tab.targetId).catch(() => {}); cdp.close() } }
}

module.exports = { startKit, sleep }
