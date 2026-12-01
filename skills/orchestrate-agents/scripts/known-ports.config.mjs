/**
 * known-ports.config.mjs
 *
 * Danh sach cong HTTP "chuan" cua cac project trong nen tang - doi chieu voi
 * cong dang thuc su lang nghe tren may de phat hien tien trinh la/orphan.
 * Nguon: doc truc tiep tu file cau hinh that (KHONG tin tai lieu mo ta co
 * the loi thoi - xem bai hoc trong ../SKILL.md muc 6).
 *
 * ⚠️ File nay dac thu THEO MAY DEV hien tai (workspace K:\Jdx-Source +
 * K:\Jdx-Portal). Skill dung chung toan nen tang nhung config nay chi dung
 * dung khi dieu phoi tren may co dung layout nay. Them project moi / cong
 * doi -> chi sua file nay, KHONG sua env-check.mjs.
 */

export const KNOWN_PORTS = [
    {
        port: 3004,
        name: "Jdx-Portal (Vite dev server)",
        source: "K:\\Jdx-Portal\\vite.config.ts (serverPort)",
    },
    {
        port: 8888,
        name: "Jdx-Portal checklist-sau-code runtime-check (Playwright)",
        source: ".claude-portal/skills/checklist-sau-code (--strictPort co dinh, CHI dung khi chay check)",
    },
    {
        port: 5012,
        name: "JpayApi (HTTP)",
        source: "sasuco-jpay/JpayApi/Properties/launchSettings.json",
    },
    {
        port: 5180,
        name: "JpayGate (HTTP)",
        source: "sasuco-jpay/JpayGate/Properties/launchSettings.json",
    },
];

/**
 * Cong trong khoang nay (tru cac cong da khai bao o tren) la dau hieu Vite
 * tu nhay cong do cong that bi chiem (VD 3004 dang bi giu, Vite tu chuyen
 * sang 3005/3006...) - CANH BAO, khong phai binh thuong.
 */
export const VITE_AUTOSHIFT_RANGE = [3000, 3010];
