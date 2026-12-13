# Testing Report — ProfiCMS

## Tujuan

Mencatat pengujian manual yang dilaporkan selama pengembangan dan menyediakan rencana pengujian yang dapat diulang. Dokumen ini membedakan hasil manual yang telah dikonfirmasi dengan pengujian otomatis atau kriteria yang belum diverifikasi.

## Lingkungan development

- OS: Windows
- Frontend: React + Vite + Tailwind CSS
- Backend: PHP 8.2.12
- Database: MariaDB 10.4.32
- Node.js: 26.13.0
- npm: 11.20.0
- Vite build yang terlihat pada terminal: 8.4.2
- Frontend URL: `http://localhost:5173`
- Backend URL: `http://localhost:8000`

## Hasil pengujian manual yang dilaporkan

| ID | Area | Hasil yang dilaporkan | Jenis bukti |
|---|---|---|---|
| M-01 | Koneksi PHP ke database | Berhasil | Browser `test.php` |
| M-02 | Login admin | Berhasil | Uji langsung pengguna |
| M-03 | Dashboard dan logout | Berhasil | Uji langsung pengguna |
| M-04 | CRUD data dashboard | Berhasil | Uji langsung pengguna |
| M-05 | Public profile | Berhasil dibuka | Uji langsung pengguna |
| M-06 | Tampilan mobile | Tidak ditemukan masalah pada halaman yang diuji | Screenshot dan konfirmasi pengguna |
| M-07 | Vite production build setelah T1 feature update | Berhasil, 16 modules transformed | Screenshot terminal; ulangi setelah perubahan terakhir |
| M-08 | API write tanpa sesi | Endpoint terpilih mengembalikan HTTP 401 | Uji PowerShell |
| M-09 | Rich-text editor | Bold/list/link/image diuji tanpa error | Konfirmasi pengguna |
| M-10 | Draft/published dan preview | Berhasil diuji | Konfirmasi pengguna |
| M-11 | Contact form dan inbox | Berhasil diuji | Konfirmasi pengguna |
| M-12 | Custom dialog link | Berhasil, tidak ada error yang dilaporkan | Konfirmasi pengguna |

Status pada tabel ini berasal dari konfirmasi manual anggota kelompok. Ini bukan laporan hasil runner automated testing.

## Automated test collection

Import `postman/ProfiCMS.postman_collection.json` ke Postman. Collection mencakup pemeriksaan:

1. Login valid.
2. Session aktif.
3. Public profile hanya berisi published content.
4. Admin profile dapat mengambil data admin.
5. Public projects hanya berisi published content.
6. Admin projects dapat mengambil data admin.
7. Media list mengembalikan struktur data.
8. Inbox admin dapat dibuka.
9. Section tanpa nama ditolak.
10. Project tanpa judul ditolak.
11. Contact form menolak email tidak valid.
12. Contact form menolak pesan terlalu pendek.
13. Logout berhasil.
14. Session setelah logout ditolak.
15. Write project tanpa login ditolak.
16. Write profile tanpa login ditolak.
17. Inbox tanpa login ditolak.
18. Delete media tanpa login ditolak.

Koleksi menyediakan assertion Postman pada response. Test tersebut belum dinyatakan lulus sampai collection benar-benar dijalankan pada lingkungan lokal dan hasil run disimpan.

## Cara menjalankan Postman collection

1. Start Apache/MySQL di XAMPP.
2. Start PHP server pada port 8000.
3. Start Vite pada port 5173.
4. Import file `postman/ProfiCMS.postman_collection.json` ke Postman.
5. Isi collection variables `adminUsername` dan `adminPassword` menggunakan akun lokal yang sah. Jangan commit nilai password.
6. Jalankan request dalam urutan yang tersedia agar sesi login digunakan oleh request admin.
7. Periksa hasil tab **Test Results**.
8. Simpan/export hasil run dan tambahkan ke repository atau laporan PDF.

Collection mengakses inbox yang sudah ada hanya untuk membaca daftar. Request validasi sengaja mengirim payload tidak valid agar tidak membuat data uji. Request contact form yang valid dan upload media perlu diuji manual dengan data uji dan dibersihkan setelahnya.

## Pengujian tambahan yang masih diperlukan

- [ ] Jalankan ulang `npm.cmd run build` setelah semua file final digabung.
- [ ] Jalankan semua Postman test dan simpan hasilnya.
- [ ] Uji upload file JPEG/PNG/WEBP/GIF yang valid.
- [ ] Pastikan file lebih dari 5 MB dan MIME tidak diizinkan ditolak.
- [ ] Uji draft tidak muncul di public endpoint dan public profile.
- [ ] Uji semua endpoint admin tanpa sesi.
- [ ] Uji form menggunakan keyboard saja.
- [ ] Jalankan Lighthouse Accessibility dan catat skor (target brief ≥ 90).
- [ ] Uji browser/perangkat lain di luar Chrome DevTools.
- [ ] Uji production URL setelah deployment.
- [ ] Uji CSRF setelah implementasinya ditambahkan.

## Kesimpulan

Fitur utama telah dilaporkan berhasil melalui pengujian manual lokal. Automated test, Lighthouse Accessibility, dan production testing masih memerlukan bukti run yang tersimpan. Jangan menyatakan kriteria tersebut lulus sebelum hasil tes tersedia.
