// Template: Capture toast notification sau khi submit (Sonner / Radix / custom)
// Dùng trong evaluate sau bước submit happy path
const toast = await new Promise((resolve) => {
  let tries = 0;
  const check = () => {
    const el =
      document.querySelector('[data-sonner-toast]') ||
      document.querySelector('[data-qa="toast"]') ||
      document.querySelector('[role="status"]');
    if (el) return resolve({
      text: el.textContent.trim(),
      variant: el.getAttribute('data-type') || el.className // 'success' | 'error' | 'warning'
    });
    if (++tries > 30) return resolve(null); // timeout 3s → không có toast
    setTimeout(check, 100);
  };
  check();
});
return { toast };
// Kỳ vọng: toast.variant chứa 'success' hoặc toast.text chứa nội dung mong muốn

// --- Selector tham chiếu ---
// Inline error field 'name'      : [data-qa="error-name"]
// Toast thành công               : [data-sonner-toast][data-type="success"] → [data-qa="toast"]
// Toast lỗi                      : [data-sonner-toast][data-type="error"]   → [role="alert"]
// ValidationErrorDialog (server) : [data-qa="dialog-validation-error"]
