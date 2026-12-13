# Local Setup — ProfiCMS

## 1. Start XAMPP

Start Apache dan MySQL dari XAMPP Control Panel.

## 2. Database

Untuk database baru:

1. Buka phpMyAdmin.
2. Import `database/schema.sql`.
3. Import `database/seed.sql`.
4. Buat akun admin menggunakan proses pembuatan admin lokal.

Untuk database yang telah digunakan, backup terlebih dahulu dan jalankan migration hanya jika belum diterapkan. Jangan menjalankan seed pada database berisi data produksi tanpa memeriksa isi seed.

## 3. Database config

Periksa `backend/config/database.php`. Konfigurasi development yang dipakai:

- Host: `localhost`
- Database: `proficms`
- Username: `root`
- Password: kosong (konfigurasi XAMPP lokal)

Ubah jika lingkungan lokalmu berbeda.

## 4. PHP server

Dari root project:

```powershell
C:\xampp\php\php.exe -S localhost:8000 -t backend
```

Tes: `http://localhost:8000/test.php`.

## 5. Frontend

Terminal baru:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Admin/login: `http://localhost:5173/`
Public profile: `http://localhost:5173/portfolio`

Build check:

```powershell
npm.cmd run build
```
