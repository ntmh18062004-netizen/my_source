// cdp-raw.cjs — điều khiển Chrome qua CDP THÔ (không dùng Playwright connectOverCDP).
// Lý do: Playwright attach mọi tab nên bị treo khi có 1 tab kẹt (vd Runtime.evaluate không trả về).
// Chỉ thao tác trên TAB DO SCRIPT TẠO (openTab), không đụng tab của người dùng; closeTab chỉ đóng tab đó.
// Cần: Node có WebSocket toàn cục (Node 22+). Endpoint lấy từ http://127.0.0.1:9333/json/version.

const http = require('http')
const sleep = ms => new Promise(r => setTimeout(r, ms))

function getJson(url) {
  return new Promise((res, rej) => http.get(url, r => { let d = ''; r.on('data', c => (d += c)); r.on('end', () => { try { res(JSON.parse(d)) } catch (e) { rej(e) } }) }).on('error', rej))
}

async function connect(port = 9333) {
  const ver = await getJson(`http://127.0.0.1:${port}/json/version`)
  const ws = new WebSocket(ver.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pend = new Map()
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id && pend.has(m.id)) {
      const p = pend.get(m.id); pend.delete(m.id)
      m.error ? p.rej(new Error(m.error.message)) : p.res(m.result)
    }
  }
  const send = (method, params = {}, sessionId, timeout = 30000) => new Promise((res, rej) => {
    const i = ++id
    const t = setTimeout(() => { pend.delete(i); rej(new Error('timeout ' + method)) }, timeout)
    pend.set(i, { res: v => { clearTimeout(t); res(v) }, rej: e => { clearTimeout(t); rej(e) } })
    ws.send(JSON.stringify({ id: i, method, params, sessionId }))
  })
  return { ws, send, close: () => ws.close() }
}

/** Tạo tab mới ở url, chờ load, trả {targetId, sessionId, evaluate, click, shot} */
async function openTab(cdp, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
  await cdp.send('Page.enable', {}, sessionId)
  await cdp.send('Page.bringToFront', {}, sessionId).catch(() => {}) // tab nền không vẽ → chụp ảnh treo
  await cdp.send('Runtime.enable', {}, sessionId)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1680, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId)
  await cdp.send('Page.navigate', { url }, sessionId)
  await waitReady(cdp, sessionId)
  const evaluate = async (expr, timeout = 30000) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId, timeout)
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0])
    return r.result.value
  }
  const shot = async file => {
    await cdp.send('Page.bringToFront', {}, sessionId).catch(() => {})
    try {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }, sessionId, 20000)
      require('fs').writeFileSync(file, Buffer.from(data, 'base64'))
    } catch (e) { console.log('  (bỏ qua ảnh', require('path').basename(file) + ':', e.message + ')') }
  }
  /** Bấm bằng toạ độ thật (chuột), tránh lỗi click() JS không kích hoạt handler Vue */
  const clickXY = async (x, y) => {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, sessionId)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, sessionId)
  }
  /** Gõ chuỗi vào phần tử đang focus (đúng với input của Vue/React: có sự kiện input) */
  const insertText = text => cdp.send('Input.insertText', { text }, sessionId)
  /** Gõ từng phím (keyDown có text) — dùng cho ô số có mask/format, nơi insertText không kích hoạt */
  const typeKeys = async text => {
    for (const ch of text) {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, unmodifiedText: ch, key: ch }, sessionId)
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }, sessionId)
      await sleep(60)
    }
  }
  /** Phím (Enter, Tab, Escape...) gửi tới phần tử đang focus */
  const pressKey = async key => {
    const code = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, Delete: 46 }[key] ?? 0
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, code: key }, sessionId)
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code, code: key }, sessionId)
  }
  return { targetId, sessionId, evaluate, shot, clickXY, insertText, typeKeys, pressKey }
}

async function waitReady(cdp, sessionId, timeout = 60000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    try {
      const r = await cdp.send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true }, sessionId, 5000)
      if (r.result.value === 'complete') { await sleep(4000); return }
    } catch { /* chưa sẵn sàng */ }
    await sleep(500)
  }
  throw new Error('trang không load xong')
}

async function closeTab(cdp, targetId) {
  await cdp.send('Target.closeTarget', { targetId })
}

module.exports = { connect, openTab, closeTab, sleep }
