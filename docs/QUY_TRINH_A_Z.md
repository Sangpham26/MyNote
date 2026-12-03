# QUY TRÌNH XÂY DỰNG HỆ THỐNG MYNOTE TỪ A ĐẾN Z

Tài liệu này giải thích toàn bộ kiến trúc, cơ sở dữ liệu, cách kết nối Frontend – Backend (Serverless Firebase), cấu trúc thư mục, tác dụng từng tệp, và chi tiết các hàm/khai báo quan trọng trong dự án **MyNote**.

---

## PHẦN 1: TỔNG QUAN KIẾN TRÚC HỆ THỐNG

MyNote được thiết kế theo mô hình **SPA (Single Page A pplication) + BaaS (Backend as a Service)** chạy hoàn toàn trên gói miễn phí (GitHub Pages + Firebase Spark):

- **Frontend (Client):** React 19 + TypeScript (`strict: true`) + Vite 8 + Tailwind CSS v4. Toàn bộ giao diện, lọc, tìm kiếm, sắp xếp, lịch và xuất/nhập JSON chạy trực tiếp trên trình duyệt người dùng.
- **Backend & Cơ sở dữ liệu (Serverless):**
  - **Firebase Authentication (Google):** Xác thực danh tính người dùng và cấp JWT token.
  - **Cloud Firestore:** Cơ sở dữ liệu NoSQL thời gian thực (real-time) lưu hồ sơ người dùng và ghi chú.
  - **`firestore.rules`:** Đóng vai trò "Backend API Validator & Authorization" phía máy chủ Firebase — kiểm tra quyền sở hữu, vai trò `admin`, trạng thái `active/disabled`, kiểu dữ liệu và giới hạn dung lượng trước khi cho phép đọc/ghi.
- **Triển khai (CI/CD):** GitHub Actions tự động kiểm tra secrets → lint → test → build → phát hành lên GitHub Pages tại đường dẫn `/MyNote/`.

### Sơ đồ luồng kết nối các tầng

```mermaid
flowchart TD
    User["Người dùng (Trình duyệt / Mobile)"] --> UI["Tầng Giao diện: features/* & components/*"]
    UI --> Hooks["Tầng State & Hook: AuthContext, useNotes, useReminders, useTheme, useToast"]
    Hooks --> Lib["Tầng Hàm thuần: lib/notesFilter, lib/date, lib/text, lib/exportImport"]
    Hooks --> Services["Tầng Dịch vụ: services/userService, services/noteService"]
    Services --> Conv["converters.ts (Date <-> Timestamp)"]
    Conv --> FB["lib/firebase.ts (SDK + Offline Cache)"]
    FB --> Auth["Firebase Authentication (Google)"]
    FB --> Rules["firestore.rules (Kiểm tra quyền & dữ liệu phía server)"]
    Rules --> DB[("Cloud Firestore: users/{uid}, notes/{noteId}")]
```

**Nguyên tắc tách lớp bắt buộc:**

1. **Component UI tuyệt đối không gọi Firestore trực tiếp.** Mọi lời gọi đọc/ghi DB đều đi qua `src/services/`.
2. **Hàm xử lý nghiệp vụ thuần (lọc, sắp xếp, ngày giờ, bỏ dấu tiếng Việt)** nằm trong `src/lib/` để dễ viết unit test mà không cần kết nối mạng hay Firebase.
3. **Mọi listener real-time (`onSnapshot`)** đều trả về hàm `Unsubscribe` và được hủy trong `cleanup` của `useEffect` hoặc khi đăng xuất.

---

## PHẦN 2: CƠ SỞ DỮ LIỆU & LUẬT BẢO MẬT

### 2.1. Thiết kế 2 Collection trên Cloud Firestore

#### Collection 1: `users/{uid}`

Mỗi người dùng có đúng 1 document với ID bằng `uid` của Firebase Auth.

| Trường        | Kiểu trên Firestore      | Kiểu TypeScript  | Ý nghĩa & ràng buộc                                       |
| ------------- | ------------------------ | ---------------- | --------------------------------------------------------- |
| `uid`         | `string`                 | `string`         | Trùng với `request.auth.uid`                              |
| `email`       | `string`                 | `string`         | Khớp email trong token đăng nhập                          |
| `displayName` | `string`                 | `string`         | Tên hiển thị (tối đa 120 ký tự)                           |
| `photoURL`    | `string \| null`         | `string \| null` | Ảnh đại diện Google (tối đa 2048 ký tự)                   |
| `role`        | `'user' \| 'admin'`      | `UserRole`       | Mặc định `'user'` khi tạo mới                             |
| `status`      | `'active' \| 'disabled'` | `UserStatus`     | Mặc định `'active'`; `'disabled'` sẽ bị khóa ngay lập tức |
| `createdAt`   | `Timestamp`              | `Date \| null`   | Thời điểm tạo tài khoản (`serverTimestamp()`)             |
| `lastLoginAt` | `Timestamp`              | `Date \| null`   | Lần đăng nhập gần nhất (`serverTimestamp()`)              |

#### Collection 2: `notes/{noteId}`

Lưu toàn bộ ghi chú và công việc của tất cả người dùng, phân tách chặt bằng `ownerId`.

| Trường       | Kiểu trên Firestore                 | Kiểu TypeScript   | Ý nghĩa & ràng buộc                                      |
| ------------ | ----------------------------------- | ----------------- | -------------------------------------------------------- |
| `id`         | `string`                            | `string`          | Trùng với ID của document (`noteId`)                     |
| `ownerId`    | `string`                            | `string`          | `uid` của chủ sở hữu (không được phép sửa sau khi tạo)   |
| `title`      | `string`                            | `string`          | Tiêu đề (1–200 ký tự)                                    |
| `content`    | `string`                            | `string`          | Nội dung Markdown (tối đa 50.000 ký tự)                  |
| `tags`       | `string[]`                          | `string[]`        | Tối đa 20 thẻ, chuẩn hóa chữ thường không trùng ở client |
| `isPinned`   | `boolean`                           | `boolean`         | Ghim lên đầu danh sách                                   |
| `status`     | `'todo' \| 'in_progress' \| 'done'` | `NoteStatus`      | Trạng thái công việc                                     |
| `priority`   | `'low' \| 'medium' \| 'high'`       | `NotePriority`    | Mức độ ưu tiên                                           |
| `dueDate`    | `Timestamp \| null`                 | `Date \| null`    | Hạn chót (nếu chỉ chọn ngày → mặc định 23:59)            |
| `reminderAt` | `Timestamp \| null`                 | `Date \| null`    | Thời điểm hẹn nhắc nhở                                   |
| `reminded`   | `boolean`                           | `boolean`         | Đánh dấu đã nhắc hay chưa (chống nhắc trùng)             |
| `checklist`  | `Array<{id,text,done}>`             | `ChecklistItem[]` | Danh sách việc con (tối đa 100 mục)                      |
| `deletedAt`  | `Timestamp \| null`                 | `Date \| null`    | `null` = đang hoạt động; có ngày = đang trong Thùng rác  |
| `createdAt`  | `Timestamp`                         | `Date \| null`    | Thời điểm tạo (bất biến sau khi tạo)                     |
| `updatedAt`  | `Timestamp`                         | `Date \| null`    | Thời điểm cập nhật gần nhất                              |

> **Tại sao không cần tạo Composite Index?**
> Truy vấn Firestore chỉ dùng đúng 1 điều kiện: `where('ownerId', '==', uid)`. Toàn bộ lọc (Hôm nay, Sắp tới, Quá hạn, Thùng rác, Tag, Ưu tiên) và sắp xếp đều xử lý ở client bằng `src/lib/notesFilter.ts`.

### 2.2. Cách `firestore.rules` bảo vệ CSDL

Tệp `firestore.rules` dùng `rules_version = '2'` với nguyên tắc **mặc định từ chối tất cả** (`match /{document=**} { allow read, write: if false; }`):

- **Hàm trợ giúp (Helpers):**
  - `isSignedIn()`: kiểm tra `request.auth != null`.
  - `isActiveUser()`: tồn tại document `users/{uid}` và có `status == 'active'`.
  - `isActiveAdmin()`: là `isActiveUser()` và có `role == 'admin'`.
- **Luật cho `users/{uid}`:**
  - `get`: chính chủ (kể cả đang bị `disabled` để app biết mà hiện màn hình thông báo khóa) hoặc `isActiveAdmin()`.
  - `list`: chỉ `isActiveAdmin()`.
  - `create`: chỉ chính chủ, bắt buộc đủ đúng 8 trường, `role == 'user'`, `status == 'active'`, `createdAt == request.time`, `lastLoginAt == request.time`.
  - `update`: chia 2 nhánh riêng biệt:
    1. Chính chủ đang `active`: chỉ được sửa `['lastLoginAt', 'displayName', 'photoURL']` (kiểm tra bằng `diff(resource.data).affectedKeys().hasOnly(...)`).
    2. Admin đang `active`: chỉ được sửa tài khoản **khác** (`request.auth.uid != uid`), và chỉ được sửa `['role', 'status']` với giá trị hợp lệ.
  - `delete`: cấm tuyệt đối (`false`).
- **Luật cho `notes/{noteId}`:**
  - Chỉ `isActiveUser()` và là chủ sở hữu (`ownerId == request.auth.uid`) mới được `read`, `create`, `update`, `delete`. Admin **không thể** đọc ghi chú của người dùng khác.
  - Khi `update`: cấm đổi `ownerId`, cấm đổi `createdAt`, bắt buộc `updatedAt == request.time`, và kiểm tra lại toàn bộ kiểu dữ liệu + độ dài/số lượng phần tử.

---

## PHẦN 3: QUY TRÌNH XÂY DỰNG TỪ A ĐẾN Z (CẤU HÌNH, THƯ MỤC, FILE & HÀM)

### Bước A: Khởi tạo dự án & tệp cấu hình ở thư mục gốc

1. **`.gitignore`** — Chặn Git theo dõi `node_modules/`, `dist/`, `.env`, `coverage/`, file log emulator. **Phải tạo trước khi tạo `.env`.**
2. **`.env` & `.env.example`** — `.env` chứa 6 biến `VITE_FIREBASE_*` (không commit); `.env.example` chỉ liệt kê tên 6 biến để trống làm mẫu.
3. **`package.json` & `package-lock.json`** — Khai báo thư viện (React 19, Router 7, Firebase 13, Tailwind 4, Lucide, date-fns, react-markdown, remark-gfm, Vitest, ESLint) và các lệnh script:
   - `npm run dev`: chạy máy chủ phát triển.
   - `npm run lint`: kiểm tra lỗi code bằng ESLint.
   - `npm run test`: chạy unit test bằng Vitest.
   - `npm run test:rules`: chạy kiểm thử `firestore.rules` qua Firestore Emulator (project ảo `demo-mynote`).
   - `npm run build`: kiểm tra TypeScript (`tsc -b`) và đóng gói production (`vite build`).
   - `npm run preview`: chạy thử bản đã build dưới đường dẫn `/MyNote/`.
4. **`tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`** — Bật `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`.
5. **`vite.config.ts`** — Đặt `base: '/MyNote/'` (khớp tên repo GitHub Pages), gắn plugin React + Tailwind v4, cấu hình `manualChunks` tách riêng bundle `firebase`, `markdown`, `date-fns`.
6. **`vitest.config.ts` & `vitest.rules.config.ts`** — Tách riêng cấu hình chạy unit test giao diện (`jsdom`) và test bảo mật Firestore (`node`).
7. **`eslint.config.js`** — Bỏ qua thư mục `.agents/`, `dist/`, `coverage/`, `public/`, cấm `any` (`@typescript-eslint/no-explicit-any: 'error'`).
8. **`.firebaserc` & `firebase.json`** — Khai báo project mặc định `mynote-app-2d9f0`, đường dẫn `firestore.rules`, và cổng Emulator (Auth `9099`, Firestore `8080`, UI `4000`).

---

### Bước B: Hệ thống thiết kế & Giao diện gốc

1. **`design-system/mynote/MASTER.md` và `pages/{dashboard,calendar,admin,login}.md`** — Sinh từ skill UI UX Pro Max, lưu phong cách Minimalism & Swiss Style, bảng màu Teal + Orange, font `Plus Jakarta Sans`.
2. **`index.html`** — Khai báo `<html lang="vi">`, nạp Google Fonts `Plus Jakarta Sans`, và chạy IIFE script đọc `localStorage('mynote-theme')` + `prefers-color-scheme` để gắn class `.dark` ngay trước khi React render (tránh nháy trắng/đen).
3. **`src/index.css`** —
   - `@import "tailwindcss";`
   - `@source not "../.agents";` (không quét file skill).
   - `@custom-variant dark (&:where(.dark, .dark *));` (bật dark mode theo class).
   - **3 lớp biến CSS:** Primitive (`--primitive-teal-700`) → Semantic (`--color-primary`, đổi theo `:root` và `.dark`) → Component (`--header-height`, `--input-border`).
   - `@theme inline` ánh xạ biến CSS sang utility classes của Tailwind (`bg-bg`, `text-fg`, `bg-surface`, `bg-primary`…).
   - Style cho `.markdown-body` và `@media (prefers-reduced-motion: reduce)`.
4. **`public/sw.js`** — Service Worker lắng nghe `install`, `activate`, và `notificationclick` để khi người dùng bấm vào thông báo trình duyệt (đặc biệt trên Android Chrome), ứng dụng mở lại tab và gửi message `{ type: 'OPEN_NOTE', noteId }`.

---

### Bước C: Kiểu dữ liệu & Tầng hàm thuần (`src/types/`, `src/lib/`)

#### 1. `src/types/index.ts`

Khai báo toàn bộ interface/type dùng chung:

- `UserRole`, `UserStatus`, `UserProfile`
- `NoteStatus`, `NotePriority`, `ChecklistItem`, `Note`, `NoteInput`
- `NoteFilterType`, `NoteSortOption`, `ViewMode`, `NoteQueryFilter`
- `ToastAction`, `ToastItem`, `ReminderNotification`
- `NOTE_LIMITS`: hằng số giới hạn (`MAX_TITLE_LENGTH: 200`, `MAX_CONTENT_LENGTH: 50_000`, `MAX_TAGS: 20`, `MAX_CHECKLIST_ITEMS: 100`).

#### 2. `src/vite-env.d.ts`

Mở rộng `ImportMetaEnv` khai báo kiểu cho 6 biến `VITE_FIREBASE_*` và `VITE_USE_EMULATORS?`.

#### 3. `src/lib/text.ts`

| Hàm                   | Khai báo / Tham số                            | Tác dụng                                                                                             |
| --------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `normalizeVietnamese` | `(input: string) => string`                   | Chuẩn hóa Unicode NFD, xóa dấu thanh/mũ, đổi `đ`/`Đ` → `d`, chữ thường. Dùng cho tìm kiếm không dấu. |
| `normalizeTags`       | `(tags: string[]) => string[]`                | Cắt khoảng trắng, bỏ `#` đầu, chữ thường, lọc trùng, cắt tối đa 20 thẻ.                              |
| `sanitizeChecklist`   | `(items: ChecklistItem[]) => ChecklistItem[]` | Đảm bảo mỗi mục có `id` duy nhất, `text` hợp lệ, tối đa 100 mục.                                     |
| `createId`            | `() => string`                                | Tạo ID ngẫu nhiên bằng `crypto.randomUUID()` (có fallback).                                          |
| `validateNoteInput`   | `(input: NoteInput) => NoteValidationError[]` | Kiểm tra tiêu đề rỗng/quá dài, nội dung, số tag, số checklist.                                       |

#### 4. `src/lib/date.ts`

| Hàm                                                              | Khai báo / Tham số                                    | Tác dụng                                                                      |
| ---------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| `formatDateTime`                                                 | `(date: Date \| null \| undefined) => string`         | Hiển thị `dd/MM/yyyy HH:mm` theo múi giờ trình duyệt.                         |
| `formatDateOnly` / `formatTimeOnly`                              | `(date) => string`                                    | Hiển thị chỉ ngày hoặc chỉ giờ `HH:mm`.                                       |
| `toDateInputValue` / `toTimeInputValue` / `toDateTimeLocalValue` | `(date) => string`                                    | Chuyển `Date` sang chuỗi cho thẻ `<input type="date\|time\|datetime-local">`. |
| `parseDueDateParts`                                              | `(dateStr: string, timeStr?: string) => Date \| null` | Ghép ngày và giờ; **nếu không có giờ thì mặc định `23:59`**.                  |
| `getQuickReminderOneHour` / `getQuickReminderTomorrowMorning`    | `(now?: Date) => Date`                                | Tính nhanh mốc "Sau 1 giờ" và "9:00 sáng mai".                                |
| `getCalendarMonthDays`                                           | `(monthDate: Date) => Date[]`                         | Sinh mảng ngày cho lưới Lịch tháng với `weekStartsOn: 1` (Thứ Hai đầu tuần).  |
| `getDateKey`                                                     | `(date: Date) => string`                              | Tạo khóa `yyyy-MM-dd` để gom ghi chú theo từng ô lịch.                        |

#### 5. `src/lib/notesFilter.ts`

| Hàm                  | Khai báo / Tham số                                               | Tác dụng                                                                                                                             |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `isNoteToday`        | `(note: Note, now?: Date) => boolean`                            | Hạn từ `00:00:00.000` đến `23:59:59.999` ngày hiện tại; loại trừ `done` và `trash`.                                                  |
| `isNoteUpcoming`     | `(note: Note, now?: Date) => boolean`                            | Hạn từ `00:00` ngày mai đến hết ngày thứ 7; loại trừ `done` và `trash`.                                                              |
| `isNoteOverdue`      | `(note: Note, now?: Date) => boolean`                            | `dueDate < now`; loại trừ `done` và `trash`.                                                                                         |
| `matchesSearchQuery` | `(note: Note, rawQuery: string) => boolean`                      | So khớp không dấu tiếng Việt trên `title + content + tags`.                                                                          |
| `sortNotes`          | `(notes: Note[], sortBy: NoteSortOption) => Note[]`              | Luôn giữ `isPinned === true` ở trên cùng; sau đó sắp theo `updatedAt`, `dueDate` (không hạn xếp cuối), hoặc `priority` (Cao → Thấp). |
| `filterAndSortNotes` | `(notes: Note[], filter: NoteQueryFilter, now?: Date) => Note[]` | Tách riêng `trash` khỏi mọi bộ lọc khác; kết hợp lọc section + tag + priority + search + sort.                                       |
| `computeNoteCounts`  | `(notes: Note[], now?: Date) => NoteCounts`                      | Tính số đếm hiển thị trên Sidebar cho từng mục, ưu tiên và tag.                                                                      |
| `findDueReminders`   | `(notes: Note[], now?: Date) => Note[]`                          | Lọc các ghi chú có `reminderAt <= now`, `!reminded`, chưa xong, không ở thùng rác.                                                   |

#### 6. `src/lib/exportImport.ts`

- `serializeNotesToJson(notes: Note[]): string`: Xuất các ghi chú đang hoạt động (bỏ thùng rác) ra chuỗi JSON chuẩn version 1.
- `parseImportedNotesJson(rawJson: string): ImportResult`: Parse và kiểm tra nghiêm ngặt cấu trúc, kiểu, enum, độ dài; trả về `{ validNotes, errors }`.

---

### Bước D: Kết nối Firebase & Tầng Services (`src/lib/firebase.ts`, `src/services/`)

#### 1. `src/lib/firebase.ts`

- `getMissingFirebaseEnvVars()`: kiểm tra xem có biến `VITE_FIREBASE_*` nào bị thiếu không.
- `isFirebaseConfigured`: cờ boolean — nếu `false`, `App.tsx` hiển thị `ConfigMissingScreen` thay vì để app lỗi trắng trang.
- Khởi tạo `initializeApp`, `getAuth`, `initializeFirestore` kèm `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` (cache offline đa tab). Nếu `VITE_USE_EMULATORS=true` thì nối tới `127.0.0.1:9099` (Auth), `127.0.0.1:8080` (Firestore) và dùng project ảo `demo-mynote`.
- `getFirebaseAuth()` / `getFirebaseDb()`: trả về instance Auth/Firestore an toàn.
- `clearFirestoreOfflineCache()`: gọi `terminate(db)` → `clearIndexedDbPersistence(db)` → khởi tạo lại `db` khi người dùng đăng xuất để xóa sạch dữ liệu cục bộ.

#### 2. `src/services/converters.ts`

- `userProfileConverter: FirestoreDataConverter<UserProfile>`
- `noteConverter: FirestoreDataConverter<Note>`
- Chuyển đổi `Timestamp → Date` (trả về `null` nếu `serverTimestamp()` chưa được server điền), đảm bảo toàn bộ dữ liệu đi ra khỏi Firestore đều chuẩn kiểu TypeScript.

#### 3. `src/services/userService.ts`

| Hàm                                            | Cơ chế           | Tác dụng                                                                                                                                                                                                         |
| ---------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `syncUserProfileOnLogin(authUser)`             | `runTransaction` | Nếu `users/{uid}` chưa tồn tại → tạo mới với `role: 'user'`, `status: 'active'`. Nếu đã tồn tại và đang `active` → chỉ cập nhật `displayName`, `photoURL`, `lastLoginAt` (không bao giờ ghi đè `role`/`status`). |
| `subscribeToUserProfile(uid, onData, onError)` | `onSnapshot`     | Lắng nghe real-time document của user hiện tại (bị admin khóa hoặc đổi quyền sẽ cập nhật tức thì).                                                                                                               |
| `subscribeToAllUsers(onData, onError)`         | `onSnapshot`     | Dành cho trang Admin lắng nghe toàn bộ danh sách người dùng.                                                                                                                                                     |
| `updateUserRole(targetUid, role)`              | `updateDoc`      | Admin đổi vai trò `user ↔ admin`.                                                                                                                                                                                |
| `updateUserStatus(targetUid, status)`          | `updateDoc`      | Admin khóa/mở khóa tài khoản `active ↔ disabled`.                                                                                                                                                                |

#### 4. `src/services/noteService.ts`

| Hàm                                          | Cơ chế                                                   | Tác dụng                                                                                                                                              |
| -------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subscribeToUserNotes(uid, onData, onError)` | `query(..., where('ownerId', '==', uid))` + `onSnapshot` | Lắng nghe real-time toàn bộ ghi chú của chủ sở hữu.                                                                                                   |
| `createNote(ownerId, input)`                 | `setDoc`                                                 | Tạo ghi chú mới (tự chuẩn hóa tag, checklist, giới hạn độ dài, gắn `serverTimestamp()`).                                                              |
| `updateNote(noteId, patch)`                  | `updateDoc`                                              | Cập nhật từng phần; nếu `reminderAt` thay đổi thì tự đặt lại `reminded: false`.                                                                       |
| `softDeleteNote(noteId)`                     | `updateDoc`                                              | Đặt `deletedAt = serverTimestamp()` để chuyển vào Thùng rác.                                                                                          |
| `restoreNote(noteId)`                        | `updateDoc`                                              | Đặt `deletedAt = null` để khôi phục khỏi Thùng rác.                                                                                                   |
| `permanentlyDeleteNote(noteId)`              | `deleteDoc`                                              | Xóa vĩnh viễn document khỏi Firestore.                                                                                                                |
| `claimReminderTransaction(noteId)`           | `runTransaction`                                         | Đọc kiểm tra chưa nhắc + chưa xong + đến giờ → đặt `reminded = true` trong transaction nguyên tử, trả về `true` chỉ cho đúng 1 tab/thiết bị duy nhất. |
| `importNotesBatch(ownerId, notes)`           | `writeBatch`                                             | Ghi hàng loạt ghi chú nhập từ JSON (chia lô 400 document/batch để đúng giới hạn 500 của Firestore).                                                   |

---

### Bước E: Hooks dùng chung & Component UI nền (`src/hooks/`, `src/components/`)

- **`useTheme()`** (`src/hooks/useTheme.ts`): Đọc/ghi `localStorage('mynote-theme')`, đồng bộ class `.dark` trên `<html>`, trả về `{ theme, setTheme, toggleTheme }`.
- **`ToastProvider` & `useToast()`** (`src/hooks/useToast.tsx`): Context quản lý tối đa 5 toast đồng thời, tự đóng theo `duration`, hỗ trợ nút hành động (`action: { label, onClick }` dùng cho "Hoàn tác" và "Mở ghi chú").
- **`useOnlineStatus()`** (`src/hooks/useOnlineStatus.ts`): Lắng nghe sự kiện `online`/`offline` của `window`.
- **`Modal.tsx`**: Lưu `onClose` qua `useRef` để `useEffect([open])` chỉ chạy đúng 1 lần khi mở modal; khóa cuộn body, giữ phím `Tab` xoay vòng bên trong modal, đóng bằng `Esc`, và trả lại focus về nút đã mở modal khi đóng.
- **`ConfirmDialog.tsx`**: Bọc trên `Modal` để xác nhận các thao tác nguy hiểm (xóa vĩnh viễn ghi chú, admin khóa/đổi quyền người dùng).
- **`ErrorBoundary.tsx`**: React Class Component bắt lỗi render không mong muốn và hiển thị nút tải lại trang.

---

### Bước F: Các phân hệ tính năng (`src/features/`)

1. **Auth (`src/features/auth/`):**
   - `AuthProvider` (`AuthContext.tsx`): Lắng nghe `onAuthStateChanged` → gọi `syncUserProfileOnLogin` → gắn `subscribeToUserProfile`. Khi `logout()`: hủy listener, gọi `signOut`, rồi gọi `clearFirestoreOfflineCache()`.
   - `ProtectedRoute.tsx`: Chặn nháy nội dung khi `loading === true`; chuyển hướng `/login` nếu chưa đăng nhập, `/disabled` nếu `profile.status === 'disabled'`, và `/` nếu vào `/admin` mà không phải admin.
2. **Notes (`src/features/notes/`):**
   - `useNotes(uid)`: Quản lý state `notes`, `loading`, `error`, `retry`, và bọc các hàm CRUD kèm Toast phản hồi (bao gồm nút **Hoàn tác** khi xóa mềm).
   - `NoteEditorModal.tsx`: Dùng kỹ thuật `key={editorKey}` trên component con `NoteEditorModalInner` để state chỉ khởi tạo khi mở ghi chú khác → **dữ liệu real-time từ Firestore không bao giờ ghi đè nội dung người dùng đang gõ**. Tự động lưu sau 800ms ngừng gõ (`debounceRef`) và lưu nốt khi bấm đóng/nhấn `Esc`. Lazy-load `MarkdownPreview.tsx` (`React.lazy`) với `skipHtml` (chặn raw HTML XSS) và link ngoài mở tab mới (`rel="noopener noreferrer"`).
   - `NoteCard.tsx`: Dùng `React.memo` để tránh render thừa danh sách lớn; hỗ trợ ghim, đổi trạng thái, đổi ưu tiên ngay trên thẻ.
   - `NotesDashboardPage.tsx`: Gom Header (tìm kiếm, chuông nhắc nhở, xuất/nhập JSON, nút Admin, Dark/Light, Đăng xuất), `NotesSidebar`, `QuickAddNote`, chuyển chế độ Lưới/Danh sách/Lịch (lưu `localStorage`), và lắng nghe phím tắt (`/` focus tìm kiếm, `n` tạo ghi chú mới).
3. **Calendar (`src/features/calendar/CalendarView.tsx`):**
   - Lazy-load khi người dùng chọn chế độ Lịch. Gom ghi chú theo `getDateKey(dueDate)`. Desktop hiện nhãn màu theo trạng thái (quá hạn / ưu tiên cao / trung bình / đã xong); Mobile hiện chấm màu và danh sách việc của ngày đang chọn bên dưới, kèm nút tạo việc gán sẵn ngày hạn.
4. **Reminders (`src/features/reminders/`):**
   - `useReminders.ts`: Đăng ký Service Worker tại `${import.meta.env.BASE_URL}sw.js`; chạy kiểm tra `findDueReminders` khi khởi động, mỗi 20 giây, và khi `document.visibilityState === 'visible'`. Gọi `claimReminderTransaction` cho từng ghi chú đến hạn; nếu có ≥ 2 nhắc nhở lỡ thì gộp thành 1 thông báo tóm tắt; phát thông báo qua `registration.showNotification` (fallback `new Notification`).
   - `NotificationBell.tsx`: Hiển thị số chưa đọc, danh sách nhắc nhở (bấm để mở thẳng ghi chú), nút xin quyền Notification API khi người dùng chủ động bấm, và ghi chú rõ _"Nhắc nhở chỉ hoạt động khi ứng dụng MyNote đang mở"_.
5. **Admin (`src/features/admin/AdminDashboardPage.tsx`):**
   - Lazy-load trong `App.tsx` và bọc bởi `<ProtectedRoute requireAdmin>`.
   - Tính 4 chỉ số thống kê bằng `useMemo`, tìm kiếm không dấu theo tên/email, lọc theo vai trò/trạng thái, phân trang 10 dòng/trang phía client, chuyển thành thẻ trên mobile (`md:hidden`), khóa nút thao tác trên chính tài khoản admin đang đăng nhập (`isSelf`).

---

### Bước G: Kiểm thử (`src/lib/__tests__/`, `tests/rules/`)

- `src/lib/__tests__/notesFilter.test.ts`: 9 test kiểm tra ranh giới nửa đêm (`00:00:00` – `23:59:59.999`), Sắp tới 7 ngày, Quá hạn, tách riêng Thùng rác, tìm kiếm tiếng Việt không dấu (`đ`/`Đ`), sắp xếp ghim/hạn/ưu tiên, lọc nhắc nhở.
- `src/lib/__tests__/dateAndExport.test.ts`: 5 test kiểm tra mặc định giờ hạn `23:59`, chuẩn hóa tag tối đa 20, xuất/nhập JSON hợp lệ & lỗi.
- `src/features/auth/__tests__/LoginPage.test.tsx`: 2 test giao diện đăng nhập tiếng Việt và chuyển đổi Dark/Light mode.
- `tests/rules/firestore.rules.test.ts`: 13 test bảo mật dùng `@firebase/rules-unit-testing` với project `demo-mynote` (tự nâng quyền, user bị khóa đọc notes, admin đọc trộm notes, đổi `ownerId`, admin tự hạ quyền/tự khóa, vượt giới hạn độ dài/tag).

---

### Bước H: CI/CD Deploy lên GitHub Pages (`.github/workflows/deploy.yml`)

Khi bạn `git push origin main` (hoặc chạy thủ công `workflow_dispatch`), GitHub Actions thực hiện tuần tự:

1. `actions/checkout@v4` + `actions/setup-node@v4` (Node LTS).
2. `npm ci` (cài đúng theo `package-lock.json`).
3. Kiểm tra đủ 6 Repository secrets `VITE_FIREBASE_*` (thiếu biến nào thì báo lỗi và dừng ngay).
4. `npm run lint` → `npm run test` → `npm run build` (nhúng 6 secrets vào biến môi trường lúc build).
5. `configure-pages@v5` → `upload-pages-artifact@v3` (`./dist`) → `deploy-pages@v4`.

---

## PHẦN 4: LUỒNG CHẠY THỰC TẾ (END-TO-END TRACE)

### Luồng 1: Người dùng mở app và đăng nhập Google

1. Trình duyệt tải `index.html` → script đồng bộ theme chạy trước → tải `src/main.tsx` → `App.tsx`.
2. `App.tsx` kiểm tra `isFirebaseConfigured`: đủ 6 biến nên vào `AuthProvider` + `HashRouter`.
3. `ProtectedRoute` thấy `firebaseUser == null` → chuyển sang `/login` (`LoginPage`).
4. Người dùng bấm **Tiếp tục với Google** → `AuthContext.signInWithGoogle()` gọi `signInWithPopup`.
5. `onAuthStateChanged` nhận `user` → gọi `syncUserProfileOnLogin(user)` chạy transaction tạo/cập nhật `users/{uid}` → mở `subscribeToUserProfile(uid)`.
6. Nhận được `profile` (`status: 'active'`) → `ProtectedRoute` cho vào `NotesDashboardPage` → `useNotes(uid)` mở `subscribeToUserNotes(uid)` tải toàn bộ ghi chú real-time.

### Luồng 2: Gõ sửa ghi chú & Tự động lưu

1. Người dùng bấm vào thẻ ghi chú → `NoteEditorModal` mở `NoteEditorModalInner` với `key="edit:<noteId>"`.
2. Người dùng gõ tiêu đề/nội dung → `markDirty()` đặt `dirtyRef.current = true` → timer debounce 800ms bắt đầu đếm.
3. Sau 800ms ngừng gõ (hoặc khi đóng modal) → `persistNow()` kiểm tra `validateNoteInput` → gọi `noteService.updateNote()` → `updateDoc` lên Firestore.
4. Server Firebase chạy `firestore.rules` xác nhận chủ sở hữu active + dữ liệu hợp lệ → ghi vào DB và điền `updatedAt = serverTimestamp()`.
5. Listener `onSnapshot` đẩy bản mới về danh sách thẻ bên ngoài, trong khi `NoteEditorModalInner` giữ nguyên bản nháp đang gõ không bị ghi đè.

### Luồng 3: Admin khóa tài khoản người dùng

1. Admin vào `/admin` → bấm **Khóa** → xác nhận trên `ConfirmDialog`.
2. `AdminDashboardPage` gọi `userService.updateUserStatus(uid, 'disabled')`.
3. `firestore.rules` kiểm tra `isActiveAdmin() && request.auth.uid != uid` → cho phép cập nhật.
4. Trên trình duyệt của người dùng bị khóa, listener `subscribeToUserProfile` trong `AuthContext` nhận ngay `status: 'disabled'` → `ProtectedRoute` lập tức chuyển sang `DisabledAccountPage` ("Tài khoản đã bị khóa bởi quản trị viên") và mọi truy vấn `notes` tiếp theo đều bị `firestore.rules` chặn ở server.
