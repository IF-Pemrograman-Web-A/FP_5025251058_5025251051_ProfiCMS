# ProfiCMS REST API Reference

Dokumentasi ini mengikuti endpoint PHP yang digunakan frontend ProfiCMS saat ini. Endpoint development menggunakan file PHP langsung, bukan prefix `/api/v1`.

## Base URL

```text
http://localhost:8000/api/
```

Frontend mengirim request dengan `credentials: "include"` agar cookie PHP session ikut dikirim. Request JSON memakai `Content-Type: application/json`, sedangkan upload menggunakan `multipart/form-data` dari `FormData`.

## Authentication and session

| Method | Endpoint | Akses | Fungsi |
|---|---|---|---|
| POST | `/login.php` | Publik | Membuat sesi admin setelah kredensial valid |
| GET | `/auth.php` | Session check | Mengembalikan user session atau HTTP 401 |
| POST | `/logout.php` | Sesi aktif | Menghapus sesi login |

### POST `/login.php`

Request:

```json
{
  "username": "admin",
  "password": "YOUR_LOCAL_ADMIN_PASSWORD"
}
```

Response sukses `200`:

```json
{
  "success": true,
  "message": "Login successful.",
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.local"
  }
}
```

Kredensial salah menghasilkan `401`. Username atau password kosong menghasilkan `400`. Password di database harus berupa hash `password_hash()` dan diverifikasi dengan `password_verify()`.

### GET `/auth.php`

- `200`: sesi aktif, response berisi `success: true` dan data user.
- `401`: belum terautentikasi.

### POST `/logout.php`

Menghapus data session dan cookie session. Response sukses `200`.

## Profile sections

Endpoint file: `/profile.php`
Tabel database: `profile_sections`.

| Method | URL | Akses | Keterangan |
|---|---|---|---|
| GET | `/profile.php` | Publik | Mengambil section `published` saja |
| GET | `/profile.php?scope=admin` | Admin | Mengambil semua section termasuk draft |
| POST | `/profile.php` | Admin | Membuat section |
| PUT | `/profile.php` | Admin | Memperbarui title, content, status berdasarkan id |
| DELETE | `/profile.php?id={id}` | Admin | Menghapus section |

### POST `/profile.php`

```json
{
  "section_name": "about",
  "title": "About me",
  "content": "<p>Profile content</p>",
  "status": "draft"
}
```

`section_name` wajib dan maksimal 100 karakter. `status` menerima `draft` atau `published`; nilai selain `published` diperlakukan sebagai `draft`. Konten rich text disanitasi di backend.

### PUT `/profile.php`

```json
{
  "id": 1,
  "title": "About me",
  "content": "<p>Updated profile content</p>",
  "status": "published"
}
```

PUT tidak mengubah `section_name` pada implementasi saat ini.

### DELETE `/profile.php?id=1`

Menghapus satu section berdasarkan id.

## Projects

Endpoint file: `/projects.php`
Tabel database: `projects`.

| Method | URL | Akses | Keterangan |
|---|---|---|---|
| GET | `/projects.php` | Publik | Mengambil proyek `published` saja |
| GET | `/projects.php?scope=admin` | Admin | Mengambil semua proyek termasuk draft |
| POST | `/projects.php` | Admin | Membuat proyek |
| PUT | `/projects.php` | Admin | Memperbarui proyek berdasarkan id |
| DELETE | `/projects.php?id={id}` | Admin | Menghapus proyek |

### POST `/projects.php`

```json
{
  "title": "Portfolio project",
  "description": "Project description",
  "status": "published",
  "image_path": "uploads/your-image.webp"
}
```

`title` wajib dan maksimal 180 karakter. `image_path` bersifat opsional dan harus berupa path lokal `uploads/<filename>` dari Media Manager. Format path divalidasi server.

### PUT `/projects.php`

```json
{
  "id": 1,
  "title": "Updated project title",
  "description": "Updated description",
  "status": "draft",
  "image_path": "uploads/your-image.webp"
}
```

### DELETE `/projects.php?id=1`

Menghapus proyek berdasarkan id.

## Media

Endpoint file: `/media.php`
Tabel database: `media`.

| Method | URL | Akses | Keterangan |
|---|---|---|---|
| GET | `/media.php` | Publik | Mengambil metadata media |
| POST | `/media.php` | Admin | Mengunggah file gambar |
| PATCH | `/media.php` | Admin | Menetapkan foto profil |
| DELETE | `/media.php?id={id}` | Admin | Menghapus metadata dan file fisik |

### POST `/media.php`

Gunakan `multipart/form-data` dengan field file bernama `file`.

Validasi pada backend:

- Ukuran maksimum 5 MB.
- MIME yang diizinkan: `image/jpeg`, `image/png`, `image/webp`, `image/gif`.
- Nama file penyimpanan dibuat acak.
- File disimpan di `backend/uploads/` dan path dicatat ke tabel `media`.

### PATCH `/media.php`

```json
{
  "id": 1
}
```

Mengatur media yang dipilih sebagai foto profil (`is_profile_photo = 1`) dan menghapus tanda foto profil dari item lainnya.

### DELETE `/media.php?id=1`

Menghapus baris media dan file yang terkait dari folder upload. Pastikan gambar tidak sedang digunakan oleh proyek atau konten profil sebelum menghapusnya.

## Messages / Inbox

Endpoint file: `/messages.php`
Tabel database: `messages`.

| Method | URL | Akses | Keterangan |
|---|---|---|---|
| POST | `/messages.php` | Publik | Mengirim contact message |
| GET | `/messages.php` | Admin | Mengambil daftar Inbox |
| PATCH | `/messages.php?id={id}` | Admin | Menandai pesan telah dibaca |
| DELETE | `/messages.php?id={id}` | Admin | Menghapus pesan |

### POST `/messages.php`

```json
{
  "name": "Visitor name",
  "email": "visitor@example.com",
  "subject": "Hello",
  "message": "This is a sample message with more than ten characters.",
  "website": ""
}
```

Validasi:

- `name`: wajib, maksimal 100 karakter.
- `email`: wajib, format email valid, maksimal 150 karakter.
- `subject`: wajib, maksimal 180 karakter.
- `message`: 10–5000 karakter.
- `website`: honeypot; jika terisi, request diberi response sukses generik tetapi tidak disimpan.

### GET `/messages.php`

Mengembalikan daftar pesan terbaru untuk Inbox admin. Endpoint dilindungi session.

### PATCH `/messages.php?id=1`

Mengubah `is_read` menjadi `1`.

### DELETE `/messages.php?id=1`

Menghapus pesan berdasarkan id.

## Response shape dan HTTP status

Response JSON umum:

```json
{
  "success": true,
  "message": "Operation completed.",
  "data": []
}
```

Field yang muncul bergantung endpoint.

| HTTP | Arti |
|---:|---|
| 200 | Berhasil |
| 201 | Resource berhasil dibuat |
| 204 | CORS preflight OPTIONS berhasil |
| 400 | Request body tidak valid atau field wajib tidak tersedia |
| 401 | Sesi tidak valid / belum login |
| 404 | Resource tidak ditemukan |
| 405 | HTTP method tidak didukung |
| 422 | Validasi input gagal |
| 500 | Kesalahan internal/database/media |

## Contoh cURL

### Mengambil profil publik

```bash
curl http://localhost:8000/api/profile.php
```

### Login (cookie session disimpan ke file lokal)

```bash
curl -i -c cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"YOUR_LOCAL_ADMIN_PASSWORD"}' \
  http://localhost:8000/api/login.php
```

### Mengambil seluruh section admin setelah login

```bash
curl -b cookies.txt "http://localhost:8000/api/profile.php?scope=admin"
```

### Logout

```bash
curl -b cookies.txt -X POST http://localhost:8000/api/logout.php
```

## Batasan deployment

- CORS saat ini disetel untuk `http://localhost:5173`.
- API URL frontend saat ini menggunakan `http://localhost:8000`.
- CSRF token protection belum diterapkan.
- Cookie development menggunakan `secure=false`.

Ubah URL/CORS, aktifkan HTTPS dan secure cookie, implementasikan CSRF, dan uji seluruh endpoint kembali sebelum production.
