# Final Project Checklist — ProfiCMS

This checklist maps to the EF234301 Final Project Brief, topic T1 — Profile Page + Content Editor.

## T1 — Required features (brief page 5)

| Requirement | Implementation | Status |
|---|---|---|
| Public profile: about, experience, projects, contact | `/portfolio`, profile/projects/messages APIs | Implemented; owner reported production test passed |
| Owner login and logout | `login.php`, `auth.php`, `logout.php` | Implemented; production login/logout reported passed |
| Content editor: bold, lists, links, images | Profile Editor + rich content sanitizer + media picker | Implemented; manual test reported passed |
| CRUD profile sections and projects | `profile.php`, `projects.php` | Implemented; production manual test reported passed |
| Upload profile photo and project images | `media.php`, media metadata, project `image_path` | Implemented; production upload reported passed |
| Draft/published and preview | status fields + preview UI | Implemented; manual test reported passed |
| Contact form → owner inbox | `messages.php` and dashboard Inbox | Implemented; manual test reported passed |

## R1–R7 — Required criteria (brief page 9)

| Code | Criterion | Evidence/status |
|---|---|---|
| R1 | CRUD through REST API + MySQL | Postman 52/52 assertions passed on localhost; manual production feature tests reported passed |
| R2 | Modular structure; `.env` not committed | Frontend/backend/database/docs separated; local DB config ignored; `.env` and password helper patterns should remain ignored |
| R3 | Responsive | Responsive layouts present; owner reported mobile checks passed. Keep mobile/tablet/desktop screenshots |
| R4 | Media support and validation | MIME allow-list, 5 MB limit, generated filename; owner reported upload flow passed |
| R5 | React + Tailwind / Bootstrap and PHP backend | React, Vite, Tailwind CSS, PHP, PDO, MariaDB/MySQL-compatible DB |
| R6 | Interactivity without reload; loading, messages, confirmations | React state, loading feedback, toasts, and custom confirmation dialogs implemented and manually tested |
| R7 | Public HTTPS deployment | `https://proficms.site.je` opens; owner reported production smoke tests passed |

## A1–A3 — Additional criteria (brief page 10)

| Code | Criterion | Status |
|---|---|---|
| A1 | Offline capability: manifest, service worker, cache, offline use, IndexedDB sync for full score | Implementation added on `feature/pwa-offline`; pending deployed HTTPS acceptance test and evidence. Do not mark complete before verification. |
| A2 | Keyboard, labels, alt text, contrast, Lighthouse Accessibility ≥ 90 | Lighthouse reported 100/100 for Public Profile, Login, and Admin Dashboard. Manual keyboard checks still need a recorded checklist. |
| A3 | Postman collection and ≥10 automated tests | 28 requests / 52 assertions passed on localhost; commit the matching collection and environment template. |

## Submission checklist (brief page 11)

- [ ] README describes the project, ERD, and endpoints.
- [ ] `database/schema.sql` and `database/seed.sql` are portable and documented.
- [ ] API documentation matches the current CSRF and method-override implementation.
- [ ] Postman collection with at least 10 automated tests is committed.
- [ ] Testing report and actual evidence screenshots are committed.
- [ ] A1 offline acceptance test passed: app opens offline, draft is stored in IndexedDB, and it synchronizes after reconnecting.
- [ ] Production HTTPS URL is in README.
- [ ] Final PDF report is committed under `docs/`.
- [ ] Editable DOCX report is committed under `docs/` if desired.
- [ ] Demo video is recorded (maximum 5 minutes) and link added to README.
- [ ] AI usage is explained in README/`docs/AI-Usage.md`; AI is not listed as a group member/collaborator.
- [ ] Commit contains no passwords, password hashes, DB config, `.env`, user uploads, `node_modules`, or `dist`.

## Final note

The current application is deployed and the T1 workflows are reported as tested. A1 is still outstanding; since it is an additional criterion, record it honestly as not implemented if the team does not have time to implement it. Update this checklist only when the corresponding code/evidence is present.

## A1 implementation guide

Follow [`PWA-Offline-Guide.md`](PWA-Offline-Guide.md) for offline acceptance testing and required evidence.
