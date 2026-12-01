/**
 * Template: Inject debug interceptors — Console + Fetch
 *
 * Chạy 1 LẦN DUY NHẤT ngay sau khi navigate đến màn hình cần test.
 * Sẽ patch console + fetch global để ghi lại toàn bộ log và network request/response.
 *
 * Dữ liệu được lưu tại:
 *   window.__debug.logs    — console.error / console.warn
 *   window.__debug.network — fetch requests kèm payload + response
 *
 * Đọc lại bằng: tpl-debug-read.js
 */
if (!window.__debug) {
  window.__debug = { logs: [], network: [] };

  // ─── Patch console ────────────────────────────────────────────────────────
  ['error', 'warn'].forEach(level => {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      window.__debug.logs.push({
        level,
        ts: new Date().toISOString(),
        msg: args.map(a => {
          try { return typeof a === 'object' ? JSON.stringify(a) : String(a); }
          catch { return String(a); }
        }).join(' '),
      });
      original(...args);
    };
  });

  // ─── Patch fetch ──────────────────────────────────────────────────────────
  const _fetch = window.fetch;
  window.fetch = async (input, init = {}) => {
    const url    = typeof input === 'string' ? input : input.url;
    const method = (init.method || 'GET').toUpperCase();
    let payload  = null;
    try { payload = init.body ? JSON.parse(init.body) : null; } catch { payload = init.body || null; }

    const entry = { ts: new Date().toISOString(), method, url, payload, status: null, response: null };
    window.__debug.network.push(entry);

    try {
      const res  = await _fetch(input, init);
      const clone = res.clone();
      entry.status = res.status;
      try { entry.response = await clone.json(); } catch { entry.response = await clone.text().catch(() => null); }
      return res;
    } catch (err) {
      entry.response = { networkError: String(err) };
      throw err;
    }
  };
}

return { injected: true, existingLogs: window.__debug.logs.length, existingRequests: window.__debug.network.length };
