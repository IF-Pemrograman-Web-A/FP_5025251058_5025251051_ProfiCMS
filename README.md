# ProfiCMS
### Personal Portfolio & Content Management System

ProfiCMS adalah aplikasi web portofolio profesional yang dilengkapi **Content Management System (CMS)**. Pemilik dapat mengelola informasi profil, konten halaman, proyek portofolio, media, dan pesan pengunjung melalui dashboard tanpa perlu mengubah source code.

> **Mata Kuliah:** EF234301 — Pemrograman Web A  
> **Departemen:** Teknik Informatika, Institut Teknologi Sepuluh Nopember  
> **Topik Final Project:** T1 — Profile Page + Content Editor  
> **Status:** In Development

---

## Anggota Kelompok

| Anggota | NRP |
|---|---|
| Shine Lee Romenzio Tarigan | 5025251058 |
| Andra Safir Gemintang| 5025251051 |

## Daftar Isi

1. [Latar Belakang dan Tujuan](#latar-belakang-dan-tujuan)
2. [Fitur Aplikasi](#fitur-aplikasi)
3. [Teknologi](#teknologi)
4. [Arsitektur Sistem](#arsitektur-sistem)
5. [Rancangan Database](#rancangan-database)
6. [Rancangan REST API](#rancangan-rest-api)
7. [Struktur Direktori](#struktur-direktori)
8. [Persiapan Development](#persiapan-development)
9. [Keamanan](#keamanan)
10. [Pengujian](#pengujian)
11. [Deployment](#deployment)
12. [Pembagian Tugas](#pembagian-tugas)
13. [Penggunaan AI](#penggunaan-ai)
14. [Progress Pengembangan](#progress-pengembangan)

## Latar Belakang dan Tujuan

Portofolio merupakan media untuk memperkenalkan identitas, kemampuan, pengalaman, dan hasil pekerjaan seseorang. Pada website portofolio statis, perubahan informasi sering kali membutuhkan perubahan kode. ProfiCMS dirancang agar pemilik dapat mengelola dan memublikasikan konten melalui dashboard.

Tujuan pengembangan:

- Menyediakan halaman profil profesional yang dapat diakses secara publik.
- Memudahkan pemilik memperbarui konten tanpa mengubah source code.
- Menyediakan editor konten dengan pemformatan teks dan dukungan gambar.
- Mengelola proyek serta status draft dan published.
- Menyediakan formulir kontak dan inbox pesan.

## Fitur Aplikasi

### Public Website

- Menampilkan profil, deskripsi diri, pengalaman, proyek, dan informasi kontak.
- Hanya menampilkan konten yang berstatus **published**.
- Menyediakan halaman portofolio yang responsif.
- Menyediakan formulir kontak untuk pengunjung.

### Admin Dashboard

- Login dan logout pemilik.
- Ringkasan jumlah section, proyek, draft, dan pesan masuk.
- Mengelola informasi profil.
- Mengelola section halaman melalui operasi CRUD.
- Mengelola proyek portofolio melalui operasi CRUD.
- Mengunggah dan mengelola media.
- Mengatur status draft/published dan melihat preview.
- Melihat serta mengelola pesan dari pengunjung.

### Content Editor

- Mendukung format bold, italic, heading, daftar, dan tautan.
- Mendukung penambahan gambar.
- Menyimpan konten sebagai draft atau published.
- Menyediakan preview sebelum publikasi.

### Project Management dan Media

- Mengelola judul, deskripsi, teknologi, gambar, tautan GitHub, dan tautan demo proyek.
- Mengunggah foto profil dan gambar proyek.
- Memvalidasi tipe dan ukuran file sebelum penyimpanan.

### Contact and Inbox

- Pengunjung mengirim nama, email, subjek, dan pesan.
- Pesan disimpan pada database.
- Pemilik dapat membaca pesan melalui dashboard dan menandai pesan telah dibaca.

## Teknologi

| Bagian | Teknologi | Kegunaan |
|---|---|---|
| Frontend | React + Vite | Halaman publik dan dashboard |
| Styling | Tailwind CSS | Desain responsif |
| Routing | React Router | Navigasi halaman |
| HTTP Client | Axios | Request ke API |
| Rich Text Editor | Tiptap | Editor konten |
| Backend | PHP 8+ | REST API dan business logic |
| Database | MySQL 8+ | Penyimpanan data |
| Database Access | PDO | Akses database dengan prepared statements |
| API Testing | Postman | Pengujian endpoint |
| Version Control | Git + GitHub | Kolaborasi dan pengelolaan versi |

## Arsitektur Sistem

ProfiCMS menggunakan arsitektur **client-server**. Frontend React berkomunikasi dengan backend PHP melalui REST API. Backend memvalidasi request dan mengakses MySQL menggunakan PDO.

```text
                 VISITOR / OWNER
                        |
                        v
              REACT + TAILWIND CSS
                FRONTEND CLIENT
                        |
                 HTTP / JSON API
                        |
                        v
                  PHP BACKEND
          +-------------+-------------+
          |             |             |
       Routing    Authentication   Validation
          |             |             |
          +-------------+-------------+
                        |
                       PDO
                        |
                        v
                 MYSQL DATABASE
                        |
                 MEDIA STORAGE
```

Alur request:

1. Pengguna melakukan aksi pada antarmuka React.
2. React mengirim request ke REST API.
3. PHP memvalidasi input dan hak akses.
4. PHP berinteraksi dengan MySQL melalui PDO.
5. API mengembalikan response JSON.
6. React memperbarui tampilan dan menampilkan feedback.

Frontend tidak mengakses database secara langsung.

## Rancangan Database

Lima tabel inti yang digunakan:

| Tabel | Fungsi |
|---|---|
| `users` | Akun pemilik/admin |
| `sections` | Konten setiap bagian halaman |
| `projects` | Data proyek portofolio |
| `media` | Metadata file gambar/media |
| `messages` | Pesan dari pengunjung |

Relasi antartabel:

- `users` 1:N `sections` — satu pemilik mengelola banyak section.
- `users` 1:N `projects` — satu pemilik memiliki banyak proyek.
- `users` 1:N `media` — satu pemilik mengunggah banyak media.
- `users` 1:N `messages` — satu pemilik menerima banyak pesan.
- `media` 1:N `projects` — satu media dapat menjadi gambar utama beberapa proyek; gambar utama proyek bersifat opsional.

Detail atribut, primary key, foreign key, dan ERD akan didokumentasikan pada folder `docs/`.

## Rancangan REST API

Prefix endpoint yang direncanakan: `/api/v1`.

| Modul | Method | Endpoint | Fungsi |
|---|---|---|---|
| Auth | POST | `/auth/login` | Login pemilik |
| Auth | POST | `/auth/logout` | Logout pemilik |
| Auth | GET | `/auth/me` | Memeriksa sesi aktif |
| Profile | GET | `/profile` | Mengambil profil publik |
| Profile | PUT | `/profile` | Memperbarui profil |
| Sections | GET | `/sections` | Mengambil daftar section |
| Sections | POST | `/sections` | Membuat section |
| Sections | PUT | `/sections/{id}` | Memperbarui section |
| Sections | DELETE | `/sections/{id}` | Menghapus section |
| Projects | GET | `/projects` | Mengambil daftar proyek |
| Projects | POST | `/projects` | Membuat proyek |
| Projects | PUT | `/projects/{id}` | Memperbarui proyek |
| Projects | DELETE | `/projects/{id}` | Menghapus proyek |
| Media | GET | `/media` | Mengambil daftar media |
| Media | POST | `/media` | Mengunggah media |
| Media | DELETE | `/media/{id}` | Menghapus media |
| Messages | POST | `/messages` | Mengirim pesan pengunjung |
| Messages | GET | `/messages` | Mengambil inbox |
| Messages | PATCH | `/messages/{id}/read` | Menandai pesan telah dibaca |
| Messages | DELETE | `/messages/{id}` | Menghapus pesan |

Endpoint admin harus dilindungi autentikasi. Endpoint publik tidak boleh mengembalikan konten berstatus draft. Daftar ini merupakan rancangan API dan harus disesuaikan dengan implementasi aktual.

## Struktur Direktori

Struktur target pengembangan:

```text
ProfiCMS/
├── frontend/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── layouts/
│       ├── pages/
│       │   ├── public/
│       │   └── admin/
│       ├── services/
│       ├── context/
│       ├── hooks/
│       └── utils/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── helpers/
│   └── uploads/
├── database/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   ├── ERD.md
│   ├── API.md
│   └── Testing-Report.md
├── .gitignore
└── README.md
```

## Persiapan Development

### Prasyarat

- Git.
- Node.js versi LTS dan npm.
- PHP 8+ dengan ekstensi PDO MySQL.
- MySQL 8+.

### 1. Clone repository

```bash
git clone https://github.com/IF-Pemrograman-Web-A/FP_5025251058_5025251051_ProfiCMS.git
cd FP_5025251058_5025251051_ProfiCMS
```

### 2. Siapkan database

Setelah file SQL tersedia:

1. Buat database MySQL bernama `proficms`.
2. Jalankan `database/schema.sql`.
3. Siapkan akun pemilik melalui proses seeding.
4. Gunakan hash dari PHP `password_hash()`, bukan password asli.

Contoh membuat password hash:

```bash
php -r "echo password_hash('GANTI_PASSWORD_INI', PASSWORD_DEFAULT), PHP_EOL;"
```

### 3. Konfigurasi environment

Backend dan frontend akan menggunakan environment variable lokal. Contoh konfigurasi backend:

```env
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=proficms
DB_USERNAME=root
DB_PASSWORD=
```

Contoh konfigurasi frontend:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Jangan commit file `.env` atau kredensial. Perintah instalasi dan development server akan dilengkapi sesuai konfigurasi implementasi aktual.

## Keamanan

- Password disimpan menggunakan `password_hash()` dan diverifikasi dengan `password_verify()`.
- Gunakan PDO prepared statements.
- Lindungi endpoint admin dengan autentikasi dan otorisasi.
- Validasi input pada backend.
- Validasi upload berdasarkan MIME type, ekstensi, dan ukuran file.
- Gunakan nama file acak dan cegah eksekusi file upload.
- Batasi CORS ke origin frontend yang dipercaya.
- Terapkan CSRF protection untuk request yang menggunakan cookie session.
- Cookie production menggunakan atribut HttpOnly, Secure, dan SameSite.
- Jangan menampilkan konten draft pada endpoint publik.

## Pengujian

Pengujian direncanakan mencakup:

- Login, logout, serta akses dashboard tanpa autentikasi.
- CRUD section dan proyek.
- Pemisahan data draft dan published.
- Upload file valid dan penolakan file tidak valid.
- Contact form dan inbox.
- Tampilan responsif.
- Pengujian API menggunakan Postman.

Target kriteria tambahan testability adalah Postman collection dan minimal 10 automated tests.

## Deployment

Aplikasi ditargetkan tersedia melalui **Production URL dengan HTTPS**. Deployment harus mencakup frontend, backend PHP, MySQL, dan media storage yang persisten.

| Informasi | Status |
|---|---|
| Production Website | Belum tersedia |
| API Base URL | Belum tersedia |
| Video Demo (maks. 5 menit) | Belum tersedia |

## Pembagian Tugas

Pembagian tanggung jawab awal yang dapat disepakati oleh anggota kelompok:

| Area | Anggota 1 — NRP 5025251058 | Anggota 2 — NRP 5025251051 |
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

Kedua anggota bertanggung jawab memahami keseluruhan sistem dan ikut mengerjakan integrasi, pengujian, serta presentasi.

## Penggunaan AI

AI digunakan sebagai alat bantu perencanaan dan penyusunan dokumentasi. Contoh penggunaan:

- Membantu menyusun konsep dan daftar kebutuhan ProfiCMS berdasarkan topik T1.
- Membantu merancang fitur, arsitektur React–PHP–MySQL, database, REST API, pembagian tugas, dan roadmap.
- Membantu merapikan struktur dan bahasa dokumentasi README.

Contoh prompt:

1. "Tolong bantu susun rancangan final project T1 mulai dari fitur, UI/UX, arsitektur React + PHP + MySQL, ERD, pembagian tugas dua anggota, hingga roadmap pengerjaan."
2. "Bantu susun README ProfiCMS yang rapi dan menjelaskan fitur, arsitektur, database, API, serta proses pengembangan."

Anggota kelompok wajib meninjau, memahami, menyesuaikan, dan menguji hasil bantuan AI sebelum digunakan. Catat prompt dan tautan percakapan yang dapat diakses sesuai instruksi dosen. AI bukan anggota kelompok dan tidak dicantumkan sebagai collaborator.

## Progress Pengembangan

Checklist ini menunjukkan target implementasi, bukan klaim bahwa fitur sudah selesai:

- [ ] Setup frontend React + Tailwind.
- [ ] Setup backend PHP dan PDO.
- [ ] Database schema dan seed.
- [ ] Authentication dan proteksi dashboard.
- [ ] CRUD sections.
- [ ] CRUD projects.
- [ ] Rich-text editor.
- [ ] Media upload dan validasi.
- [ ] Draft, published, dan preview.
- [ ] Contact form dan inbox.
- [ ] Integrasi frontend dan backend.
- [ ] Responsive dan accessibility testing.
- [ ] Postman collection dan automated tests.
- [ ] Deployment HTTPS.
- [ ] PDF laporan dan video demo.

---

**ProfiCMS — Build your professional presence, manage it with ease.**
