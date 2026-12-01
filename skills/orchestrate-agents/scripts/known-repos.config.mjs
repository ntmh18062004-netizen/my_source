/**
 * known-repos.config.mjs
 *
 * Danh sach repo git lien quan toi workspace jpay ma agent dieu phoi can
 * doi chieu git status nhanh truoc/sau khi dispatch (BE + FE, do task xuyen
 * tang co the dung ca 2 - xem ../SKILL.md muc 7).
 *
 * ⚠️ File nay dac thu THEO MAY DEV hien tai (K:\Jdx-Source\sasuco-jpay +
 * K:\Jdx-Portal). Dang dieu phoi workspace sasuco-{project} khac -> sua lai
 * danh sach nay cho dung repo cua workspace do truoc khi chay env-check.mjs.
 */

export const KNOWN_REPOS = [
    { key: "sasuco-jpay", path: "K:\\Jdx-Source\\sasuco-jpay", role: "BE (JpayApi/JpayGate/JpayBg)" },
    { key: "jdx-portal", path: "K:\\Jdx-Portal", role: "FE goc (shared config: vite.config.ts, src/index.css)" },
    { key: "AdminApp", path: "K:\\Jdx-Portal\\src\\modules\\AdminApp", role: "FE - Admin Portal (nested repo rieng)" },
    { key: "JpayApp", path: "K:\\Jdx-Portal\\src\\modules\\JpayApp", role: "FE - Jpay Portal khach hang (nested repo rieng)" },
    { key: "PartnerApp", path: "K:\\Jdx-Portal\\src\\modules\\PartnerApp", role: "FE - Partner Portal (nested repo rieng)" },
];
