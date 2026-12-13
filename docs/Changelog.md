# Changelog — ProfiCMS

Ringkasan perkembangan berdasarkan riwayat pengembangan, file yang dibagikan, dan pengujian yang dikonfirmasi oleh anggota kelompok.

## Phase 1 — Project setup and database foundation

- Menyiapkan struktur project frontend React/Vite dan backend PHP.
- Menyiapkan XAMPP, PHP CLI, MariaDB, dan koneksi PDO ke database `proficms`.
- Membuat tabel inti `users`, `profile_sections`, `projects`, `media`, dan `messages`.
- Menyiapkan endpoint test koneksi database.

## Phase 2 — Public profile and admin workspace

- Menyiapkan public profile route `/portfolio`.
- Menyiapkan dashboard admin dengan Overview, Profile Editor, Projects, dan Media Manager.
- Mengintegrasikan data frontend dengan PHP API.
- Menyediakan operasi CRUD untuk section dan proyek serta pengelolaan media.

## Phase 3 — Owner authentication

- Menambahkan login, pemeriksaan session, logout, dan auth guard.
- Menggunakan `password_hash()`/`password_verify()` untuk kredensial admin.
- Menggunakan PHP session cookie dan `credentials: "include"` pada request frontend.
- Melaporkan pengujian login, dashboard, CRUD, logout, dan penolakan beberapa request tanpa sesi berhasil.

## Phase 4 — Visual identity and responsive UI

- Mengiterasi tampilan login/dashboard agar konsisten dan tidak terlalu ramai.
- Memilih palet warm cream, pastel cyan, blue `#4688BD`, dan navy `#304B8E`.
- Membuat identitas logo ProfiCMS™, favicon, dan Apple Touch Icon.
- Menyesuaikan tampilan untuk mobile; pengujian manual mobile dilaporkan aman.

## Phase 5 — T1 feature completion

- Menambahkan rich-text editing untuk bold, italic, underline, heading, list, link, dan image.
- Mengganti dialog link browser bawaan dengan custom modal UI ProfiCMS.
- Menambahkan status `draft`/`published` pada profile sections dan projects.
- Menambahkan preview sebelum publikasi.
- Menambahkan pilihan foto profil dan gambar project dari Media Manager.
- Menyediakan contact form publik dan Inbox admin, termasuk menandai pesan dibaca dan menghapus pesan.
- Menambahkan sanitasi HTML rich text pada backend.
- Pengujian manual rich text, draft/published, preview, contact form, dan inbox dilaporkan berhasil.

## Phase 6 — Documentation and delivery preparation

- Menyusun `schema.sql`, `seed.sql`, dan migration.
- Menyusun README, API reference, ERD, testing report, deployment checklist, AI usage notes, dan Postman collection.
- Menyusun checklist terhadap kebutuhan T1, R1–R7, A1–A3 dari brief.

## Remaining work

- Production deployment HTTPS belum dilakukan.
- CSRF token protection belum diterapkan.
- Automated Postman collection belum dijalankan dan hasil run belum disimpan.
- Lighthouse Accessibility score belum diperoleh.
- PWA/offline capability belum diverifikasi.
- PDF laporan dan video demo perlu diselesaikan untuk pengumpulan.
