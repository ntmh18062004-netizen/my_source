/**
 * Template: Đọc debug data — Console logs + Network requests
 *
 * Chạy ngay khi có lỗi hoặc kết quả không như mong đợi.
 * Trả về toàn bộ console errors/warnings + danh sách API calls kèm payload và response.
 *
 * Yêu cầu: tpl-debug-inject.js đã chạy trước đó trong phiên hiện tại.
 *
 * Cách đọc kết quả:
 *   - logs[]     → tìm "error" để biết exception/validation error phía client
 *   - network[]  → tìm request có status !== 200 hoặc response.success===false
 *                  → xem payload để biết client gửi gì sai
 *                  → xem response.errorCode / response.errorDetails để biết server báo lỗi gì
 */
if (!window.__debug) {
  return { error: 'Chưa inject — chạy tpl-debug-inject.js trước' };
}

// ─── Lọc chỉ những gì liên quan ──────────────────────────────────────────────
const errorLogs = window.__debug.logs.filter(l => l.level === 'error');
const warnLogs  = window.__debug.logs.filter(l => l.level === 'warn');

// API calls: ưu tiên hiện các call thất bại, fallback toàn bộ nếu không có lỗi
const failedRequests = window.__debug.network.filter(n =>
  n.status === null || n.status >= 400 || n.response?.success === false
);
const allRequests = window.__debug.network;

// ─── Format report ────────────────────────────────────────────────────────────
const report = {
  // Console
  errorCount: errorLogs.length,
  warnCount:  warnLogs.length,
  errors: errorLogs.slice(-10),   // tối đa 10 error gần nhất
  warns:  warnLogs.slice(-5),

  // Network — hiển thị failed trước, nếu không có thì 5 call cuối
  failedRequests,
  recentRequests: failedRequests.length === 0 ? allRequests.slice(-5) : [],

  // Quick summary
  summary: failedRequests.map(n =>
    `[${n.method}] ${n.url} → HTTP ${n.status ?? 'ERR'} | success=${n.response?.success} | ${n.response?.errorCode ?? n.response?.message ?? ''}`
  ),
};

// Reset sau khi đọc để tránh nhiễu data màn hình cũ
window.__debug.logs    = [];
window.__debug.network = [];

return report;
