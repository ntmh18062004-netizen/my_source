---
name: cach-tich-hop-nut-hdsd
description: 'Tích hợp nút Hướng Dẫn Sử Dụng (HDSD) vào trang. Dùng khi: thêm nút HDSD vào header/toolbar, dùng UserGuideButton từ shared, tự lấy path từ HashRouter window.location.hash, props tùy chọn: screenUrl, iconOnly, variant.'
---

# SKILL: Tích Hợp Nút "Hướng Dẫn Sử Dụng"

## Mục Đích

Thêm nút **Hướng dẫn** vào bất kỳ trang nào. Khi nhấn → gọi API BaseIndex → hiển thị dialog slide/video/document.

---

## 1. Import Component

```tsx
import { UserGuideButton } from '@/shared/components/user-guide'
```

## 2. Đặt Nút Vào Header / Toolbar

Đặt **sau nút hành động chính** (Tạo mới, Lưu…) ở góc phải header:

```tsx
<div className='flex gap-3'>
  {/* ... các nút khác ... */}
  <Button className='btn-primary' onClick={onCreate}>+ Tạo mới</Button>
  <UserGuideButton />
</div>
```

> `<UserGuideButton />` không cần props — tự lấy path từ `window.location.hash`.

---

## 3. Props Tùy Chọn

| Prop | Mặc định | Dùng khi |
|------|----------|---------|
| `screenUrl` | (auto từ hash) | Trang có nhiều tab, cần chỉ định URL cụ thể |
| `iconOnly` | `false` | Toolbar chật hẹp, chỉ hiện icon |
| `variant` | `'outline'` | Muốn đổi style button |

```tsx
// Truyền URL cụ thể (trang tab)
<UserGuideButton screenUrl='/hoa-don/danh-sach' />

// Chỉ icon
<UserGuideButton iconOnly />
```

---

## 4. Lưu Ý Quan Trọng

### HashRouter — lấy path đúng
Dự án dùng **HashRouter** → path nằm trong `window.location.hash`, **không** phải `pathname`.

`useUserGuide.ts` đã xử lý sẵn:
```ts
const targetUrl = screenUrl ?? (window.location.hash.replace(/^#/, '') || '/')
// URL http://localhost:3000/#/business/invoices/management
// → gọi API với screenUrl = /business/invoices/management  ✅
```

### Không cần truyền screenUrl nếu URL trang đơn

### Backend configure screenUrl phải khớp
Backend lưu `screenUrl = /business/invoices/management` → FE gọi đúng path đó mới tìm thấy.

---

## 5. Cấu Hình Dialog (Shared — Không Sửa Theo Từng Trang)

Các thông số dialog nằm trong `UserGuideDialog.tsx` (shared), không cần sửa khi tích hợp:
- Width: `maxWidth='90vw'`
- Height: `h-[90vh]` — cố định, không scroll
- Ảnh slide: `object-contain`, fill vừa khung, không tràn

---

## 6. Checklist Sau Tích Hợp

- [ ] Nút xuất hiện đúng vị trí (cuối dãy button bên phải header)
- [ ] Mở Network tab → kiểm tra request `by-screen?screenUrl=` đúng path
- [ ] Nếu backend chưa có data → dialog hiện "Chưa có hướng dẫn" (bình thường)
- [ ] Nút X đóng dialog hoạt động
