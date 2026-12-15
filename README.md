# ProfiCMS™
### Personal Portfolio & Content Management System

ProfiCMS adalah website profil dan portofolio pribadi yang dilengkapi Content Management System (CMS). Pemilik dapat mengelola profil, proyek, media, status publikasi, dan pesan pengunjung melalui dashboard tanpa mengubah source code.

> **Mata kuliah:** EF234301 — Pemrograman Web A
> **Departemen:** Teknik Informatika, Institut Teknologi Sepuluh Nopember
> **Topik:** T1 — Profile Page + Content Editor
> **Production URL:** <https://proficms.site.je>

## Anggota Kelompok

| Anggota | NRP |
|---|---:|
| Shine Lee Romenzio Tarigan | 5025251058 |
| Andra Safir Gemintang | 5025251051 |

AI digunakan sebagai alat bantu pengembangan dan dokumentasi, bukan anggota kelompok, author, atau collaborator. Rincian dan contoh prompt ada di [`docs/AI-Usage.md`](docs/AI-Usage.md).

## Fitur

### Public Profile
- Halaman publik di `/portfolio`.
- Menampilkan about, pendidikan, keterampilan, pengalaman, proyek, media, dan kontak berdasarkan data yang tersedia.
- Konten berstatus `draft` tidak ditampilkan melalui endpoint publik.
- Form kontak mengirim pesan ke Inbox pemilik.

### Admin Dashboard
- Login dan logout berbasis PHP session.
- Overview untuk melihat ringkasan profil, proyek, dan media.
- CRUD profile sections dan projects.
- Rich-text editor: bold, italic, underline, headings, lists, links, dan gambar dari Media Manager.
- Upload foto profil dan gambar proyek.
- Status `draft` / `published` serta preview sebelum publikasi.
- Message Inbox untuk membaca, menandai, dan menghapus pesan pengunjung.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Frontend | React 19, Vite 8, JavaScript/JSX |
| Styling | Tailwind CSS 4 |
| Backend | PHP 8.2, REST-style JSON API |
| Database | MariaDB / MySQL-compatible |
| Database access | PDO MySQL, prepared statements |
| Authentication | PHP session, password hashing |
| Request security | Session-bound CSRF token |
| Hosting | InfinityFree free hosting |

## Production

- Website: <https://proficms.site.je>
- API base: `https://proficms.site.je/backend/api`
- Frontend production uses same-origin `/backend` API path.
- Local development uses Vite at `http://localhost:5173` and PHP at `http://localhost:8000`.

## Arsitektur

```text
Visitor / Admin
      |
      v
React + Tailwind (Vite)
      |
      | JSON / FormData + session cookie + CSRF header
      v
PHP API (backend/api)
      |
      +-- Session authentication
      +-- CSRF validation
      +-- Input and upload validation
      +-- Rich-text HTML sanitization
      |
      v
PDO MySQL / MariaDB
      |
      +-- users
      +-- profile_sections
      +-- projects
      +-- media
      +-- messages

Uploaded files: backend/uploads/
```

## Database

Lima tabel utama:

| Tabel | Fungsi |
|---|---|
| `users` | Akun admin/pemilik |
| `profile_sections` | Konten bagian profil dan status publikasi |
| `projects` | Proyek portofolio dan status publikasi |
| `media` | Metadata gambar dan foto profil |
| `messages` | Pesan dari form kontak dan status dibaca |

Untuk database baru, buat/pilih database di phpMyAdmin terlebih dahulu, kemudian import `database/schema.sql` dan `database/seed.sql`. Kedua file tidak membuat atau memilih database otomatis agar kompatibel dengan nama database ber-prefix dari hosting. Seed berisi konten contoh; ganti dengan data profil final sebelum demo.

Lihat [`docs/ERD.md`](docs/ERD.md) dan [`database/`](database/).

## REST API

Local base URL: `http://localhost:8000/api`
Production base URL: `https://proficms.site.je/backend/api`

| Modul | Endpoint | Method | Akses |
|---|---|---|---|
| CSRF | `csrf.php` | GET | Publik, token sesi |
| Auth | `login.php` | POST | Publik + CSRF |
| Auth | `auth.php` | GET | Sesi aktif |
| Auth | `logout.php` | POST | Admin + CSRF |
| Profile | `profile.php` | GET/POST/PUT/DELETE | GET publik/admin; write admin + CSRF |
| Projects | `projects.php` | GET/POST/PUT/DELETE | GET publik/admin; write admin + CSRF |
| Media | `media.php` | GET/POST/PATCH/DELETE | GET publik; write admin + CSRF |
| Messages | `messages.php` | POST/GET/PATCH/DELETE | POST publik + CSRF; lainnya admin |

Production frontend mengubah PUT/PATCH/DELETE menjadi POST dengan `_method` untuk kompatibilitas hosting. Backend hanya menerima override terbatas pada request POST dan tetap memeriksa session serta CSRF. Detail payload ada di [`docs/API.md`](docs/API.md).

## Struktur Project

```text
ProfiCMS/
├── backend/
│   ├── api/              # auth, csrf, profile, projects, media, messages
│   ├── config/           # database.example.php; database.php lokal tidak di-commit
│   ├── helpers/          # rich content sanitization
│   └── uploads/          # runtime image storage; .gitkeep only in Git
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── migrations/
├── docs/
├── frontend/
│   ├── public/
│   └── src/
├── postman/
├── deployment/           # hosting .htaccess rules
├── DOCS-INDEX.md
└── README.md
```

## Local Setup

### Prerequisites
- XAMPP with Apache and MySQL/MariaDB.
- PHP CLI with PDO MySQL, Fileinfo, and file upload enabled.
- Node.js and npm.

### 1. Database
1. Start MySQL in XAMPP.
2. Open `http://localhost/phpmyadmin`.
3. Create/select database `proficms`.
4. Import `database/schema.sql`, then `database/seed.sql` for a fresh installation.
5. Copy `backend/config/database.example.php` to `backend/config/database.php` and set local credentials. `database.php` is ignored by Git.

### 2. PHP API
From the repository root:

```powershell
C:\xampp\php\php.exe -S localhost:8000 -t backend
```

### 3. React frontend
In a second terminal:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open:
- Admin/login: `http://localhost:5173/`
- Public profile: `http://localhost:5173/portfolio`

Build production assets:

```powershell
npm.cmd run build
```

Upload the contents of `frontend/dist/` to the hosting document root; do not commit `dist/` or `node_modules/`.

## Authentication and Security

- Passwords are stored as `password_hash()` output and checked with `password_verify()`.
- PHP session cookie uses `HttpOnly`, `SameSite=Lax`, and `Secure` when HTTPS is detected.
- State-changing requests obtain a session-bound token from `csrf.php` and send `X-CSRF-Token`.
- Admin writes are protected by the session guard.
- Database operations use PDO prepared statements.
- Rich text is sanitized through a server-side allow-list.
- Upload validation accepts JPEG/PNG/WEBP/GIF detected MIME types up to 5 MB, with random file names.
- Keep `backend/config/database.php`, `.env`, passwords, password hashes, session cookies, and uploads out of Git.
- Hosting `.htaccess` files deny direct access to backend config/helpers and script execution in uploads.

## Testing and Results

| Test | Result |
|---|---|
| Manual production smoke test | Owner reported successful login/session, profile edit, project CRUD, media upload, draft/published, preview, contact form, Inbox, and logout |
| Postman automated suite | 28 requests / 52 assertions passed on localhost; 0 failed |
| Lighthouse Public Profile | Accessibility 100/100 |
| Lighthouse Login | Accessibility 100/100 |
| Lighthouse Admin Dashboard | Accessibility 100/100 |
| PHP syntax lint of local archive | 15 PHP files passed |

**Testing scope note:** InfinityFree returned an HTML/JavaScript browser-verification challenge to direct Postman requests in the production context. Therefore, Postman automation was executed against localhost; production workflows were tested manually in the browser. Lighthouse displayed a redirect notice involving the hosting `?i=` verification parameter; the reported Accessibility scores remained 100/100.

Detailed results and reproducible steps:
- [`docs/Testing-Report.md`](docs/Testing-Report.md)
- [`docs/Automated-Testing-Guide.md`](docs/Automated-Testing-Guide.md)
- [`postman/`](postman/)

## Known Limitations / Remaining Work

- A1 PWA/offline implementation is present on the `feature/pwa-offline` branch. Do not mark it complete until the deployed HTTPS acceptance test (offline draft stored in IndexedDB and synchronized after reconnect) has passed and evidence is committed. See [`docs/PWA-Offline-Guide.md`](docs/PWA-Offline-Guide.md).
- Complete manual keyboard-only checks and retain screenshots under `docs/evidence/`.
- Replace all sample seed content with the final owner's biography, background, projects, and images.
- Record the final demo video (maximum 5 minutes) and add its share link here before submission.

## Deployment

See [`docs/Deployment.md`](docs/Deployment.md). Keep the root hosting `.htaccess` at `htdocs/.htaccess` and the backend config/helper/upload `.htaccess` files in their corresponding directories. Create the production `backend/config/database.php` directly on the host using provider-assigned credentials; never commit it.

## Final Report and Demo

- [Final report PDF (full black)](docs/Final-Project-Report-Black.pdf)
- [Editable report DOCX (full black)](docs/Final-Project-Report-Editable-Black.docx)
- [Video demo script](docs/Video-Demo-Script.md) — record a video of up to 5 minutes and add the final share link before submission.

## AI Usage

AI assistance is documented in [`docs/AI-Usage.md`](docs/AI-Usage.md). Representative prompts are included there. AI is not a group member, author, or collaborator. The team remains responsible for reviewing, understanding, testing, and explaining the submitted work.

---

**ProfiCMS™ — Build your professional presence, manage it with ease.**
