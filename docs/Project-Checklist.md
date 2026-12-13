# Final Project Checklist — T1 ProfiCMS

Checklist ini merujuk pada Final Project Brief EF234301 — Pemrograman Web A, topik T1.

## T1 — Fitur wajib

| Kebutuhan brief | Bukti / lokasi implementasi | Status lokal |
|---|---|---|
| Profil publik: about, experience, projects, contact | `/portfolio`, profile/projects/messages API | Dilaporkan diuji |
| Login pemilik dan logout | `login.php`, `auth.php`, `logout.php` | Dilaporkan diuji |
| Content editor: bold, list, link, image | Admin Profile Editor + `rich_content.php` | Dilaporkan diuji |
| CRUD section dan projects | `profile.php`, `projects.php` | Dilaporkan diuji |
| Upload foto profil dan project images | `media.php`, `media.is_profile_photo`, `projects.image_path` | Dilaporkan diuji |
| Draft/published dan preview | `status` kolom section/project, preview modal | Dilaporkan diuji |
| Contact form → owner inbox | `messages.php`, dashboard inbox | Dilaporkan diuji |

## R1–R7 — Kriteria wajib aplikasi

| Kode | Kriteria | Status |
|---|---|---|
| R1 | CRUD via REST API + MySQL | Fitur utama diuji manual; butuh Postman result tersimpan |
| R2 | Modular; `.env` tidak di-commit | Struktur frontend/backend terpisah; konfigurasi DB masih perlu externalize sebelum production |
| R3 | Responsive | Pengujian mobile dilaporkan aman; lengkapi bukti desktop/tablet dan Lighthouse/device test |
| R4 | Media support dengan validasi | Validasi MIME dan batas 5 MB ada pada backend; perlu simpan bukti uji file invalid |
| R5 | Framework based (React + Tailwind / Bootstrap, PHP backend) | Diimplementasikan |
| R6 | Interactivity tanpa reload, loading/message/confirmation | UI React dan custom dialog ada; dilaporkan diuji |
| R7 | Deployable: URL publik HTTPS | Belum selesai |

## A1–A3 — Kriteria tambahan

| Kode | Kriteria | Status |
|---|---|---|
| A1 | Offline capability: manifest, service worker, cache, IndexedDB sync untuk nilai penuh | Belum diverifikasi / belum selesai |
| A2 | Accessibility; keyboard, labels, alt, contrast; Lighthouse A11y ≥ 90 | Belum ada hasil Lighthouse tersimpan |
| A3 | Postman collection dan minimal 10 automated tests | Collection disertakan; jalankan dan simpan hasil run untuk membuktikan |

## Berkas pengumpulan

- [ ] README.md telah diperbarui sesuai implementasi final.
- [ ] `database/schema.sql`.
- [ ] `database/seed.sql`.
- [ ] ERD dan dokumentasi API.
- [ ] Postman collection dan hasil testing.
- [ ] Automated tests minimal 10 dan bukti hasil.
- [ ] Production URL HTTPS.
- [ ] PDF laporan detail.
- [ ] Video demo maksimal 5 menit dan link di README.
- [ ] Penjelasan penggunaan AI dan share link jika digunakan.

Jangan mengubah status menjadi selesai sebelum bukti terkait tersedia.
