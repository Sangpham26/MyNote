# MyNote — Ứng dụng Quản lý Ghi chú & Công việc

Ứng dụng web quản lý ghi chú Markdown, checklist, lịch hạn chót, nhắc nhở và quản trị người dùng, xây dựng bằng **React + Vite + TypeScript + Tailwind CSS v4 + Firebase (Auth & Cloud Firestore)**, triển khai trên **GitHub Pages**.

---

## 1. Chạy trên máy cá nhân (Local)

1. Tạo tệp `.env` từ `.env.example` và điền 6 giá trị cấu hình Web App lấy từ **Firebase Console → Project settings**:
   ```bash
   cp .env.example .env
   ```
2. Cài đặt thư viện và chạy máy chủ phát triển:
   ```bash
   npm install
   npm run dev
   ```
3. **Chạy thử với Firebase Emulator (không ghi dữ liệu lên project thật):**
   - Thêm dòng `VITE_USE_EMULATORS=true` vào `.env` (chỉ dùng ở local).
   - Khởi chạy emulator bằng project ảo `demo-mynote`:
     ```bash
     npm run emulators
     ```
   - Chạy bộ test bảo mật `firestore.rules` qua emulator:
     ```bash
     npm run test:rules
     ```

---

## 2. Tạo Cloud Firestore database

1. Mở **Firebase Console** → chọn project `mynote-app-2d9f0`.
2. Vào **Build → Firestore Database → Create database**.
3. Chọn khu vực gần bạn (ví dụ `asia-southeast1`) và chọn **Start in production mode**.

---

## 3. Publish `firestore.rules`

1. Mở tệp `firestore.rules` ở thư mục gốc dự án và sao chép toàn bộ nội dung.
2. Vào **Firebase Console → Firestore Database → Rules**, dán đè nội dung và bấm **Publish**.

---

## 4. Cấu hình Authorized domains

1. Vào **Firebase Console → Authentication → Settings → Authorized domains**.
2. Thêm hai tên miền sau:
   - `localhost` (chỉ phục vụ phát triển trên máy cá nhân).
   - `sangpham26.github.io` (hoặc `<username>.github.io` của bạn).

---

## 5. Cấp quyền Admin cho tài khoản đầu tiên

1. Mở ứng dụng và đăng nhập bằng tài khoản Google của bạn ít nhất một lần để hệ thống tự tạo document `users/{uid}`.
2. Vào **Firebase Console → Firestore Database → Data → collection `users` → chọn document `{uid}` của bạn**.
3. Sửa trường `role` từ `"user"` thành `"admin"` và lưu lại. Quyền Admin sẽ có hiệu lực ngay lập tức trên ứng dụng.

---

## 6. Triển khai lên GitHub Pages

1. Sáu Repository secrets `VITE_FIREBASE_*` đã được cấu hình sẵn trên GitHub.
2. Vào **GitHub Repo → Settings → Pages → Build and deployment → Source** và chọn **GitHub Actions**.
3. Push mã nguồn lên nhánh `main` (hoặc chạy thủ công workflow `Deploy MyNote to GitHub Pages` ở tab Actions).

---

## 7. Lưu ý bảo mật cấu hình Firebase

Các biến `VITE_FIREBASE_*` được nhúng công khai vào bản build frontend (đây là thiết kế chuẩn của Firebase Web SDK). Mọi quyền truy cập, cô lập dữ liệu giữa người dùng và giới hạn thao tác Admin đều được bảo vệ phía máy chủ bằng **`firestore.rules`**. Tuyệt đối không commit tệp `.env` lên Git.

---

## 8. Bộ skill UI UX Pro Max & thư mục `design-system/`

- Để cài lại bộ skill nếu cần:
  ```bash
  npm install -g ui-ux-pro-max-cli
  uipro init --ai antigravity
  ```
- Thư mục `design-system/mynote/` chứa tài liệu nguồn chuẩn (`MASTER.md` và các file ghi đè theo trang trong `pages/`) quy định phong cách, bảng màu, chữ và khoảng cách của MyNote. **Hãy commit thư mục `design-system/` cùng mã nguồn** để đảm bảo tính nhất quán cho các phiên làm việc sau.

---

## 9. Lỗi thường gặp & Giới hạn

- **Trắng trang khi mở trên GitHub Pages:** Kiểm tra `base: '/MyNote/'` trong `vite.config.ts` phải khớp chính xác (phân biệt hoa thường) với tên repository trên GitHub.
- **`auth/unauthorized-domain`:** Tên miền hiện tại chưa được thêm vào **Authentication → Settings → Authorized domains** (xem mục 4).
- **`permission-denied` khi đọc/ghi dữ liệu:** Chưa tạo Firestore database, chưa publish `firestore.rules`, hoặc tài khoản đang ở trạng thái `disabled`.
- **Giới hạn của tính năng Nhắc nhở:** Vì ứng dụng chỉ dùng gói Firebase miễn phí (Spark, không có Cloud Functions/FCM server), **nhắc nhở chỉ hoạt động khi ứng dụng MyNote đang mở trên trình duyệt**. Khi mở lại ứng dụng, các nhắc nhở đã lỡ sẽ được báo bù tự động.
