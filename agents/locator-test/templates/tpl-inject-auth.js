/**
 * Template: Đăng nhập qua UI Form + chuyển đến portal đích
 *
 * Cách dùng:
 *   1. Sửa USERNAME, PASSWORD, TARGET_APP cho phù hợp
 *   2. Chạy trong browser_evaluate
 *
 * TARGET_APP hợp lệ: 'ketoan-hkd' | 'business' | 'kiem-thu' | 'admin'
 *
 * Logic:
 *   - Nếu đã có token VÀ đang ở đúng portal → skip toàn bộ
 *   - Nếu chưa có token → vào trang login, fill form, click Đăng nhập, đợi redirect
 *   - Nếu đang ở portal khác → click AppSwitcher để chuyển, fallback navigate thẳng hash
 */
return (async () => {
  // ─── CẤU HÌNH ──────────────────────────────────────────────────────────────
  const USERNAME    = '0985908750';
  const PASSWORD    = 'Hoadon@2024!';
  const TARGET_APP  = 'ketoan-hkd'; // 'ketoan-hkd' | 'business' | 'kiem-thu' | 'admin'

  // Map portal sang label trong AppSwitcher
  const PORTAL_LABEL = {
    'ketoan-hkd': 'Kế toán',
    'business':   'Hóa đơn',
    'kiem-thu':   'Kiểm thử',
    'admin':      'Admin',
  };

  // ─── HELPER: set giá trị cho React controlled input ────────────────────────
  function nativeSet(el, value) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input',  { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ─── BƯỚC 1: Kiểm tra xem đã login và ở đúng portal chưa ──────────────────
  const token       = localStorage.getItem('vtn_access_token');
  const currentHash = window.location.hash;
  const atCorrect   = currentHash.includes(`/${TARGET_APP}`);

  if (token && atCorrect) {
    return { ok: true, skipped: true, portal: TARGET_APP, hash: currentHash };
  }

  // ─── BƯỚC 2: Nếu chưa có token → vào trang login ──────────────────────────
  if (!token) {
    if (!currentHash.includes('/auth/login')) {
      window.location.hash = '#/auth/login';
      await new Promise(r => setTimeout(r, 800));
    }

    // ─── BƯỚC 3: Fill username ───────────────────────────────────────────────
    const usernameInput = document.querySelector('input[autocomplete="username"]');
    const passwordInput = document.querySelector('input[autocomplete="current-password"]');
    if (!usernameInput || !passwordInput) {
      return { ok: false, step: 'find-inputs', hash: window.location.hash };
    }

    nativeSet(usernameInput, USERNAME);
    usernameInput.dispatchEvent(new Event('blur', { bubbles: true }));
    await new Promise(r => setTimeout(r, 150));

    // ─── BƯỚC 4: Fill password ───────────────────────────────────────────────
    nativeSet(passwordInput, PASSWORD);
    passwordInput.dispatchEvent(new Event('blur', { bubbles: true }));
    await new Promise(r => setTimeout(r, 150));

    // ─── BƯỚC 5: Click nút "Đăng nhập" ──────────────────────────────────────
    const submitBtn = document.querySelector('form button[type="submit"]');
    if (!submitBtn) return { ok: false, step: 'find-submit' };
    submitBtn.click();

    // ─── BƯỚC 6: Đợi login hoàn tất (API + redirect) ────────────────────────
    await new Promise(r => setTimeout(r, 2500));

    if (!localStorage.getItem('vtn_access_token')) {
      return { ok: false, step: 'login-failed', hash: window.location.hash };
    }
  }

  // ─── BƯỚC 7: Chuyển sang portal đích nếu chưa đúng ────────────────────────
  const hashAfterLogin = window.location.hash;
  if (!hashAfterLogin.includes(`/${TARGET_APP}`)) {
    const appSwitcherBtn = document.querySelector('button[title="Chuyển ứng dụng"]');

    let switched = false;
    if (appSwitcherBtn) {
      const label = PORTAL_LABEL[TARGET_APP];
      appSwitcherBtn.click();
      await new Promise(r => setTimeout(r, 400));

      // Tìm button trong popover theo text label
      const allBtns = Array.from(document.querySelectorAll('button'));
      const targetBtn = allBtns.find(b => b.textContent && b.textContent.trim().startsWith(label));
      if (targetBtn) {
        targetBtn.click();
        await new Promise(r => setTimeout(r, 1000));
        switched = true;
      }
    }

    if (!switched) {
      // Fallback: navigate thẳng bằng hash
      const routeMap = {
        'ketoan-hkd': '#/ketoan-hkd',
        'business':   '#/business',
        'kiem-thu':   '#/kiem-thu',
        'admin':      '#/admin',
      };
      window.location.hash = routeMap[TARGET_APP] || `#/${TARGET_APP}`;
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  return {
    ok:     !!localStorage.getItem('vtn_access_token'),
    portal: TARGET_APP,
    hash:   window.location.hash,
  };
})();
