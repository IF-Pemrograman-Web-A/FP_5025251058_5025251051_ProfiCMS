# ProfiCMS™
### Personal Portfolio & Content Management System

ProfiCMS adalah website profil/portofolio pribadi yang dilengkapi Content Management System (CMS). Pemilik dapat mengelola konten profil, proyek, media, status publikasi, dan pesan pengunjung melalui dashboard tanpa mengubah source code.

> **Mata Kuliah:** EF234301 — Pemrograman Web A  
> **Departemen:** Teknik Informatika, Institut Teknologi Sepuluh Nopember  
> **Topik:** T1 — Profile Page + Content Editor
> **Status:** Local development; production deployment belum diselesaikan.

---

## Anggota Kelompok

| Anggota | NRP |
|---|---:|
| Shine Lee Romenzio Tarigan | 5025251058 |
| Andra Safir Gemintang | 5025251051 |

AI digunakan sebagai alat bantu pengembangan dan dokumentasi, bukan anggota kelompok atau collaborator.

## Daftar Isi

1. [Latar Belakang](#latar-belakang)
2. [Fitur](#fitur)
3. [Teknologi](#teknologi)
4. [Arsitektur](#arsitektur)
5. [Database](#database)
6. [REST API](#rest-api)
7. [Struktur Project](#struktur-project)
8. [Menjalankan Secara Lokal](#menjalankan-secara-lokal)
9. [Akun Admin](#akun-admin)
10. [Keamanan dan Batasan](#keamanan-dan-batasan)
11. [Pengujian dan Status](#pengujian-dan-status)
12. [Deployment](#deployment)
13. [Pembagian Tugas](#pembagian-tugas)
14. [Penggunaan AI](#penggunaan-ai)
15. [Dokumentasi Tambahan](#dokumentasi-tambahan)

## Latar Belakang

Website portofolio statis membutuhkan perubahan source code setiap kali pemilik ingin memperbarui informasi. ProfiCMS dibuat agar pemilik dapat mengelola informasi profil dan proyek melalui dashboard. Pengunjung dapat melihat konten yang telah dipublikasikan dan mengirim pesan melalui formulir kontak.

Tujuan aplikasi:

- Menyediakan halaman profil dan portofolio yang dapat diakses publik.
- Memungkinkan pemilik mengelola konten tanpa mengedit source code.
- Menyediakan rich-text content editor dan dukungan gambar.
- Mengelola section profil serta proyek dengan status draft/published.
- Menyediakan preview sebelum konten dipublikasikan.
- Menyediakan contact form dan inbox pesan untuk pemilik.

## Fitur

### Public Profile

- Halaman profil publik pada `/portfolio`.
- Menampilkan bagian profil, pengalaman, pendidikan, keterampilan, proyek, media, dan informasi kontak sesuai data yang tersedia.
- Konten draft tidak ditampilkan kepada pengunjung pada endpoint publik.
- Tampilan responsif untuk ukuran layar kecil dan besar.

### Admin Dashboard

- Login pemilik menggunakan username dan password.
- Logout dan pemeriksaan sesi aktif.
- Dashboard untuk mengelola section profil, proyek, media, dan pesan.
- Operasi create, read, update, dan delete untuk section dan proyek.
- Upload dan pengelolaan gambar melalui Media Manager.
- Memilih gambar sebagai foto profil.
- Memilih gambar dari Media Manager untuk proyek.
- Mengatur draft/published dan melihat preview.

### Rich Text Content Editor

- Format bold, italic, underline, heading, daftar, tautan, dan gambar.
- Dialog tautan menggunakan UI milik ProfiCMS, bukan dialog prompt bawaan browser.
- Konten disanitasi di backend menggunakan allow-list tag/atribut HTML.

### Contact Form & Inbox

- Pengunjung mengirim nama, email, subjek, dan isi pesan.
- Pesan disimpan pada tabel `messages`.
- Pemilik dapat melihat inbox, menandai pesan telah dibaca, dan menghapus pesan.
- Contact endpoint memakai field honeypot sederhana untuk mengabaikan kiriman yang mengisi field tersembunyi.

## Teknologi

| Bagian | Teknologi | Penggunaan |
|---|---|---|
| Frontend | React + Vite | Public profile dan admin dashboard |
| Styling | Tailwind CSS | Layout dan tampilan responsif |
| Bahasa frontend | JavaScript / JSX | Interaksi dan state UI |
| HTTP | Fetch API | Komunikasi frontend dengan backend |
| Backend | PHP 8.2 | REST-style API dan validasi server |
| Database | MariaDB 10.4 (kompatibel MySQL) | Penyimpanan data |
| Database access | PDO MySQL | Query database dengan prepared statements |
| Media storage | Folder `backend/uploads/` | File gambar hasil upload |
| Version control | Git + GitHub | Pengelolaan source code |

Catatan: implementasi saat ini menggunakan Fetch API dan editor konten berbasis browser; dokumentasi ini tidak mengasumsikan penggunaan React Router, Axios, atau Tiptap.

## Arsitektur

ProfiCMS menggunakan arsitektur client-server.

```text
Pengunjung / Pemilik
        |
        v
React + Tailwind (Vite)
        |
        | HTTP request / JSON / multipart form data
        v
PHP API (XAMPP / PHP built-in server)
        |
        +---- Session authentication
        +---- Input validation
        +---- Rich HTML sanitization
        +---- Upload validation
        |
        v
PDO MySQL
        |
        v
MariaDB database: proficms

File gambar disimpan pada backend/uploads/
```

Frontend tidak mengakses database secara langsung. Request dikirim ke endpoint PHP di `backend/api/`.

## Database

Database bernama `proficms` dan menggunakan lima tabel inti:

| Tabel | Fungsi |
|---|---|
| `users` | Akun pemilik/admin |
| `profile_sections` | Konten section profil, termasuk HTML rich text dan status publikasi |
| `projects` | Data proyek, deskripsi, status, dan path gambar proyek |
| `media` | Metadata file gambar dan penanda foto profil |
| `messages` | Pesan dari pengunjung dan status sudah dibaca |

File database:

- `database/schema.sql` — definisi struktur tabel untuk database baru.
- `database/seed.sql` — data contoh non-personal untuk instalasi baru.
- `database/migrations/20261213_t1_features.sql` — migrasi fitur draft/published, gambar proyek, media profil, dan messages untuk database yang sudah ada.

**Penting:** `schema.sql` dan `seed.sql` ditujukan untuk instalasi baru. Jangan import ulang ke database lokal yang sudah berisi data kerja. Migration dijalankan sekali pada database lama sesuai panduan instalasi.

Struktur saat ini belum mendefinisikan foreign key antar tabel. `projects.image_path` dan `media.file_path` berhubungan melalui nilai path yang dikelola aplikasi, bukan constraint foreign key. ProfiCMS saat ini dirancang untuk satu pemilik/admin per instalasi, bukan multi-tenant.

Lihat [docs/ERD.md](docs/ERD.md).

## REST API

Base URL development: `http://localhost:8000/api/`.

Endpoint yang benar-benar digunakan frontend saat ini:

| Modul | Method | Endpoint | Akses |
|---|---|---|---|
| Auth | POST | `login.php` | Publik |
| Auth | GET | `auth.php` | Pemeriksaan sesi |
| Auth | POST | `logout.php` | Sesi aktif |
| Profile sections | GET | `profile.php` | Publik; `?scope=admin` untuk sesi admin |
| Profile sections | POST | `profile.php` | Admin |
| Profile sections | PUT | `profile.php` | Admin |
| Profile sections | DELETE | `profile.php?id={id}` | Admin |
| Projects | GET | `projects.php` | Publik; `?scope=admin` untuk sesi admin |
| Projects | POST | `projects.php` | Admin |
| Projects | PUT | `projects.php` | Admin |
| Projects | DELETE | `projects.php?id={id}` | Admin |
| Media | GET | `media.php` | Publik |
| Media | POST | `media.php` | Admin |
| Media | PATCH | `media.php` | Admin; memilih foto profil dengan `id` |
| Media | DELETE | `media.php?id={id}` | Admin |
| Messages | POST | `messages.php` | Publik |
| Messages | GET | `messages.php` | Admin |
| Messages | PATCH | `messages.php?id={id}` | Admin; menandai telah dibaca |
| Messages | DELETE | `messages.php?id={id}` | Admin |

Detail request, response, validasi, dan contoh payload ada di [docs/API.md](docs/API.md).

## Struktur Project

Struktur implementasi utama:

```text
FP_5025251058_5025251051_ProfiCMS/
├── backend/
│   ├── api/
│   │   ├── auth.php
│   │   ├── auth_guard.php
│   │   ├── login.php
│   │   ├── logout.php
│   │   ├── media.php
│   │   ├── messages.php
│   │   ├── profile.php
│   │   ├── projects.php
│   │   └── session.php
│   ├── config/
│   │   └── database.php
│   ├── helpers/
│   │   └── rich_content.php
│   ├── uploads/
│   ├── create_admin.php
│   └── test.php
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   ├── favicon.ico
│   │   ├── favicon-32.png
│   │   ├── apple-touch-icon.png
│   │   ├── proficms-logo-mark.png
│   │   └── proficms-logo-lockup.png
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── migrations/
│       └── 20261213_t1_features.sql
├── docs/
│   ├── API.md
│   ├── ERD.md
│   ├── Testing-Report.md
│   ├── Deployment.md
│   ├── AI-Usage.md
│   └── Project-Checklist.md
├── postman/
│   └── ProfiCMS.postman_collection.json
└── README.md
```

Nama file tertentu dapat berbeda bila anggota kelompok melakukan perubahan lokal. Sesuaikan struktur dokumentasi setelah final merge repository.

## Menjalankan Secara Lokal

### Prasyarat

- Windows dengan XAMPP atau instalasi PHP dan MariaDB/MySQL terpisah.
- PHP CLI dengan ekstensi PDO MySQL, Fileinfo, dan dukungan upload.
- MariaDB/MySQL.
- Node.js dan npm.
- Git (untuk clone repository).

Versi lingkungan yang digunakan selama pengembangan lokal pada sesi ini: PHP 8.2.12, MariaDB 10.4.32, Node.js 26.13.0, npm 11.20.0, dan Vite 8.4.x. Versi pada komputer lain dapat berbeda.

### 1. Jalankan XAMPP

1. Buka XAMPP Control Panel.
2. Start **Apache** dan **MySQL**.
3. Pastikan phpMyAdmin dapat dibuka pada `http://localhost/phpmyadmin`.

### 2. Siapkan database baru

Untuk instalasi baru:

1. Buka phpMyAdmin.
2. Import `database/schema.sql`.
3. Import `database/seed.sql`.
4. Siapkan akun admin dengan proses yang disediakan project; password harus disimpan sebagai hash.

Untuk database pengembangan yang sudah ada, jangan import schema/seed dari awal. Gunakan migration yang relevan satu kali saja dan backup terlebih dahulu.

### 3. Konfigurasi koneksi database

File konfigurasi: `backend/config/database.php`.

Konfigurasi development lokal saat ini menggunakan host `localhost`, database `proficms`, user `root`, dan password kosong sesuai konfigurasi XAMPP lokal. Ubah sesuai instalasi masing-masing. Jangan gunakan konfigurasi root tanpa password pada server publik.

### 4. Jalankan PHP API

Buka terminal pada root project dan jalankan:

```powershell
C:\xampp\php\php.exe -S localhost:8000 -t backend
```

Biarkan terminal ini tetap berjalan. Tes koneksi database melalui:

`http://localhost:8000/test.php`

Respons sukses yang diharapkan: `ProfiCMS database connection successful!`

### 5. Jalankan frontend

Buka terminal kedua:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Pada PowerShell Windows, `npm.cmd` dapat digunakan bila `npm` terkena pembatasan eksekusi `npm.ps1`.

Buka:

- Admin/login: `http://localhost:5173/`
- Public profile: `http://localhost:5173/portfolio`

Untuk membuat build production frontend:

```powershell
npm.cmd run build
```

Build frontend yang dijalankan setelah pemasangan fitur T1 sebelumnya dilaporkan berhasil. Jalankan kembali build setelah setiap perubahan kode terakhir sebelum commit.

## Akun Admin

Akun admin tersimpan pada tabel `users`. Kolom `password` harus berisi output `password_hash()` PHP, bukan password plaintext. Login memverifikasi hash menggunakan `password_verify()`.

Jangan menaruh password admin asli dalam README, SQL seed, screenshot publik, atau repository. Gunakan proses pembuatan akun admin yang tersedia pada project saat setup lokal. Utility pembuatan admin seperti `backend/create_admin.php` hanya boleh dipakai secara lokal dan harus dinonaktifkan/dihapus atau dilindungi sebelum deployment publik.

## Keamanan dan Batasan

Implementasi yang tersedia:

- Password diverifikasi dengan `password_verify()`.
- Query database menggunakan PDO prepared statements.
- Endpoint perubahan data admin dilindungi session guard.
- Cookie session lokal menggunakan `HttpOnly` dan `SameSite=Lax`.
- Upload gambar dibatasi maksimal 5 MB dan diperiksa berdasarkan MIME type; format yang diizinkan JPEG, PNG, WEBP, dan GIF.
- Nama file upload dibuat acak.
- Konten rich text dibersihkan melalui allow-list tag dan atribut HTML.
- Endpoint publik profile dan projects memfilter status `published`.

Batasan yang belum diselesaikan sebelum production:

- CSRF token protection belum diterapkan. Session `SameSite=Lax` bukan pengganti implementasi CSRF yang lengkap.
- Cookie lokal masih `secure=false`, sesuai HTTP localhost. Production wajib HTTPS dan `Secure=true`.
- CORS saat ini mengizinkan origin development `http://localhost:5173`; sesuaikan dengan domain frontend production.
- Database config lokal masih hard-coded; pindahkan secret ke environment variable/secret manager sebelum production.
- Tambahkan rate limiting untuk contact form dan endpoint autentikasi.
- Pastikan folder upload tidak dapat mengeksekusi script dan gunakan storage persisten.
- Nonaktifkan endpoint/utility test dan create-admin setelah setup.

Karena itu, ProfiCMS saat ini belum boleh dianggap production-ready atau dipublikasikan ke internet sebelum checklist keamanan di [docs/Deployment.md](docs/Deployment.md) diselesaikan.

## Pengujian dan Status

Berdasarkan pengujian manual yang dilaporkan oleh anggota kelompok selama pengembangan lokal:

| Area | Status yang dilaporkan |
|---|---|
| Login, dashboard, logout | Berhasil diuji |
| CRUD proyek dan section | Berhasil diuji |
| Public profile | Berhasil dibuka |
| Media Manager dan upload | Berhasil diuji |
| Rich-text editor dan custom link dialog | Berhasil diuji |
| Draft/published dan preview | Berhasil diuji |
| Contact form dan Inbox | Berhasil diuji |
| Tampilan mobile | Berhasil diperiksa secara manual |
| PHP API / database connection | Berhasil diuji pada localhost |
| Akses operasi tanpa login (401) | Berhasil diuji pada endpoint terpilih |
| Vite build setelah T1 feature update | Berhasil pada pengujian sebelumnya; ulangi setelah perubahan terakhir |

Pengujian di atas adalah laporan manual dari sesi development, bukan laporan automated test yang dapat direproduksi. Postman collection disediakan di `postman/`; jalankan collection dan simpan hasil run. Target brief untuk minimal 10 automated tests dan Lighthouse Accessibility ≥ 90 belum dapat dinyatakan tercapai sampai ada hasil pengujian yang disimpan.

Lihat [docs/Testing-Report.md](docs/Testing-Report.md) dan [docs/Project-Checklist.md](docs/Project-Checklist.md).

## Deployment

Target final project adalah URL publik dengan HTTPS. Deployment belum diselesaikan dalam dokumentasi ini. Frontend, PHP API, MariaDB, dan media storage harus tersedia pada lingkungan hosting yang saling terhubung.

Sebelum deployment:

1. Konfigurasikan API URL dan CORS sesuai domain production.
2. Aktifkan HTTPS dan cookie session `Secure`.
3. Implementasikan CSRF protection.
4. Pindahkan kredensial DB dari source code ke secret/environment configuration.
5. Nonaktifkan file `test.php` dan utility pembuatan admin.
6. Atur storage upload agar persisten dan tidak mengeksekusi file.
7. Uji ulang semua endpoint dengan URL production.

Panduan lebih detail: [docs/Deployment.md](docs/Deployment.md).

## Pembagian Tugas

Pembagian awal pada dokumen kelompok:

| Area | Anggota 1 — 5025251058 | Anggota 2 — 5025251051 |
|---|---|---|
| UI/UX dan design system | Utama | Review |
| Public website | Utama | - |
| Admin dashboard | Utama | - |
| Rich-text editor | Utama | - |
| Integrasi API | Utama | Dukungan |
| Database dan ERD | Review | Utama |
| PHP REST API | - | Utama |
| Authentication | Integrasi | Utama |
| CRUD dan media API | Integrasi | Utama |
| Pengujian | Frontend | Backend |
| Deployment dan dokumentasi | Bersama | Bersama |

Pastikan pembagian ini disetujui kedua anggota dan mencerminkan kontribusi aktual sebelum README final dikumpulkan. Kedua anggota perlu memahami keseluruhan sistem untuk demo.

## Penggunaan AI

AI digunakan sebagai alat bantu selama proses perencanaan, pengembangan, debugging, penyusunan UI, dan dokumentasi. Cakupan bantuan yang tercatat dalam proses pengembangan meliputi:

- Menganalisis brief T1 dan menyusun checklist fitur.
- Membantu rancangan React, PHP REST API, session authentication, database, rich-text editor, media management, draft/published, preview, contact form, dan inbox.
- Membantu iterasi tampilan login, dashboard, warna, logo, favicon, dan responsivitas.
- Membantu debugging, validasi alur kerja, dan penyusunan dokumentasi README, API, ERD, SQL, serta testing.

Contoh prompt yang mewakili penggunaan AI:

1. "Bantu rancang dan bangun aplikasi final project T1 Profile Page + Content Editor dengan React, Tailwind, PHP REST API, dan MariaDB."
2. "Tolong buat autentikasi login dan logout berbasis PHP session serta integrasikan cookie session dengan React fetch credentials include."
3. "Tolong tambahkan fitur rich text editor, CRUD section dan project, draft/published, preview, upload media, contact form, dan inbox sesuai brief T1."
4. "Tolong rapikan UI login dan dashboard dengan palet warna yang diberikan, serta pastikan layout responsif di HP dan desktop."
5. "Tolong susun README, dokumentasi endpoint API, ERD, schema.sql, seed.sql, dan testing checklist berdasarkan implementasi ProfiCMS."

Anggota kelompok wajib memeriksa, memahami, menyesuaikan, dan menguji semua hasil bantuan AI. Tambahkan link share percakapan AI yang dapat diakses dosen pada bagian ini sebelum pengumpulan jika memilih metode tautan. Jangan mencantumkan AI sebagai anggota kelompok, author, atau collaborator.

## Dokumentasi Tambahan

- [API Reference](docs/API.md)
- [Entity Relationship Diagram](docs/ERD.md) ([PNG](docs/ERD.png), [SVG](docs/ERD.svg))
- [Testing Report](docs/Testing-Report.md)
- [Deployment Guide](docs/Deployment.md)
- [AI Usage Notes](docs/AI-Usage.md)
- [Final Project Checklist](docs/Project-Checklist.md)
- [Postman Collection](postman/ProfiCMS.postman_collection.json)

---

**ProfiCMS™ — Build your professional presence, manage it with ease.**
