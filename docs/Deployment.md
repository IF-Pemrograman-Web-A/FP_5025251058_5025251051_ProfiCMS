# Deployment Guide — ProfiCMS

## Status

ProfiCMS masih dikembangkan dan diuji pada localhost. Production URL HTTPS belum disiapkan pada dokumen ini. Jangan menganggap aplikasi production-ready sebelum semua item keamanan di bawah diselesaikan.

## Komponen yang perlu di-deploy

1. Frontend React/Vite hasil build (`frontend/dist`).
2. PHP backend (`backend/`), termasuk folder `api/`, `config/`, `helpers/`, dan `uploads/`.
3. Database MariaDB/MySQL.
4. Media storage persisten untuk file gambar.

## Konfigurasi lokal yang harus diubah

### API URL

Frontend saat ini menggunakan URL development:

```js
http://localhost:8000/api/...
```

Ubah API base URL ke domain backend production yang menggunakan HTTPS. Hindari hard-code URL development di beberapa komponen; idealnya satukan melalui environment variable Vite.

### CORS

PHP API saat ini mengizinkan origin development `http://localhost:5173`. Ganti dengan origin frontend production yang tepat. Jangan memakai wildcard `*` bersama credentialed session.

### Session cookie

`backend/api/session.php` lokal menggunakan `secure=false`, `HttpOnly`, dan `SameSite=Lax`. Untuk production:

- Wajib aktifkan HTTPS.
- Set `Secure=true`.
- Pertahankan `HttpOnly`.
- Tinjau `SameSite` berdasarkan topologi domain frontend/backend.
- Terapkan CSRF token untuk operasi state-changing.

### Database credentials

`backend/config/database.php` development menggunakan koneksi lokal. Pindahkan host, database, username, dan password ke environment/secret manager. Gunakan akun database dengan privilege minimum; jangan gunakan root tanpa password.

### Upload storage

- Gunakan lokasi penyimpanan yang persisten.
- Pastikan nama file acak dan MIME validation tetap aktif.
- Cegah file upload dieksekusi sebagai PHP atau script.
- Batasi akses file dan ukuran upload sesuai kebutuhan hosting.
- Buat backup untuk file media dan database.

### Utility development

Sebelum server publik:

- Hapus atau batasi `backend/test.php`.
- Hapus atau batasi utility pembuatan akun admin seperti `backend/create_admin.php` setelah setup.
- Matikan debug/error detail ke pengguna.
- Jangan commit file `.env`, password, dump database berisi data pribadi, atau session files.

## Checklist sebelum production

- [ ] Pilih hosting yang mendukung PHP dan MariaDB/MySQL.
- [ ] Siapkan database production dan akun DB terbatas.
- [ ] Import `schema.sql`; gunakan data seed yang telah ditinjau.
- [ ] Buat admin baru dengan password kuat dan hash.
- [ ] Deploy PHP API dan tes koneksi database.
- [ ] Build dan deploy frontend.
- [ ] Ubah API URL frontend.
- [ ] Ubah CORS allowlist.
- [ ] Aktifkan HTTPS.
- [ ] Aktifkan secure session cookie.
- [ ] Implementasikan dan uji CSRF protection.
- [ ] Tambahkan rate limiting login/contact form.
- [ ] Nonaktifkan utility development.
- [ ] Cegah eksekusi script pada upload folder.
- [ ] Jalankan Postman collection pada production staging.
- [ ] Uji public draft filtering, admin CRUD, upload, contact form, inbox.
- [ ] Simpan backup dan rencana rollback.
- [ ] Masukkan Production URL dan API URL ke README.

## Catatan

Penyedia hosting, domain, production URL, dan detail DNS belum ditentukan pada dokumentasi ini. Jangan mengisi nilai contoh sebagai URL nyata.
