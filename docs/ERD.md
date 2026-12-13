# Entity Relationship Diagram (ERD) — ProfiCMS

Dokumen ini mengikuti `database/schema.sql` yang disertakan dalam paket dokumentasi.

## Diagram

```mermaid
erDiagram
    USERS {
        INT id PK
        VARCHAR username
        VARCHAR email
        VARCHAR password
        TIMESTAMP created_at
    }
    PROFILE_SECTIONS {
        INT id PK
        VARCHAR section_name
        VARCHAR title
        LONGTEXT content
        ENUM status
    }
    PROJECTS {
        INT id PK
        VARCHAR title
        TEXT description
        ENUM status
        VARCHAR image_path
    }
    MEDIA {
        INT id PK
        VARCHAR file_name
        VARCHAR file_path
        TINYINT is_profile_photo
    }
    MESSAGES {
        INT id PK
        VARCHAR name
        VARCHAR email
        VARCHAR subject
        TEXT message
        TINYINT is_read
        TIMESTAMP created_at
    }
```

## Detail tabel

### `users`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT(11) | Primary key, auto increment |
| `username` | VARCHAR(100) | Username admin |
| `email` | VARCHAR(150) | Email admin |
| `password` | VARCHAR(255) | Hasil `password_hash()`, bukan plaintext |
| `created_at` | TIMESTAMP | Waktu pembuatan akun |

### `profile_sections`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT(11) | Primary key, auto increment |
| `section_name` | VARCHAR(100) | Nama/kategori section |
| `title` | VARCHAR(180) | Judul section |
| `content` | LONGTEXT | Konten rich-text HTML yang telah disanitasi |
| `status` | ENUM('draft','published') | Status publikasi; default `published` pada schema |

### `projects`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT(11) | Primary key, auto increment |
| `title` | VARCHAR(180) | Judul proyek |
| `description` | TEXT | Deskripsi proyek |
| `status` | ENUM('draft','published') | Status publikasi; default `published` pada schema |
| `image_path` | VARCHAR(255), nullable | Path gambar dari media library |

### `media`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT(11) | Primary key, auto increment |
| `file_name` | VARCHAR(255) | Nama asli untuk ditampilkan |
| `file_path` | VARCHAR(255) | Path file di `backend/uploads/` |
| `is_profile_photo` | TINYINT(1) | `1` jika dipilih sebagai foto profil, selain itu `0` |

### `messages`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT(10) UNSIGNED | Primary key, auto increment |
| `name` | VARCHAR(100) | Nama pengirim |
| `email` | VARCHAR(150) | Email pengirim |
| `subject` | VARCHAR(180) | Subjek pesan |
| `message` | TEXT | Isi pesan |
| `is_read` | TINYINT(1) | `0` belum dibaca, `1` sudah dibaca |
| `created_at` | TIMESTAMP | Waktu pesan diterima |

## Hubungan dan batasan skema saat ini

**Tidak ada foreign key yang dideklarasikan pada schema saat ini.** Karena itu, diagram tidak menggambar garis relasi database yang seolah-olah dipaksakan oleh MariaDB.

- `projects.image_path` menggunakan path yang juga disimpan sebagai `media.file_path`; hubungan ini dikelola oleh aplikasi, bukan foreign key.
- `media.is_profile_photo` digunakan untuk memilih foto profil aktif.
- `profile_sections`, `projects`, `media`, dan `messages` tidak memiliki kolom `user_id`.
- Satu instalasi ini mengasumsikan satu pemilik/admin.

## Alur data

1. Admin tersimpan di `users` dan login melalui PHP session.
2. Admin mengelola bagian profil di `profile_sections`.
3. Admin mengelola proyek di `projects`.
4. File gambar disimpan pada `backend/uploads/`; metadata disimpan di `media`.
5. Pengunjung mengirim contact form; pesan masuk ke `messages`.
6. Admin membaca dan mengelola pesan melalui Inbox.

Jika skema database berubah, perbarui diagram dan seluruh dokumentasi database berdasarkan `schema.sql` dan migration aktual.
