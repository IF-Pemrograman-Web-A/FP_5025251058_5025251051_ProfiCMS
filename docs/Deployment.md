# Deployment Guide — ProfiCMS

## Production environment

- Public URL: <https://proficms.site.je>
- Hosting: InfinityFree free hosting
- Frontend: React + Vite build output
- Backend: PHP API under `/backend`
- Database: MySQL-compatible database managed by the hosting provider
- Production API base: `https://proficms.site.je/backend/api`

Production has been opened successfully and the owner reported successful manual checks of login/logout, profile editor, project CRUD, media upload, draft/published, public preview, contact form, and inbox. Automated Postman tests were run against localhost because the free host's browser-verification layer returns an HTML/JavaScript challenge to direct Postman requests.

## Deployment layout

Copy the contents of `frontend/dist/` to the hosting `htdocs/` directory. Copy the `backend/` source folder to `htdocs/backend/`.

The repository includes the deployment routing rules in `deployment/htdocs/.htaccess`. Copy it to `htdocs/.htaccess`. Keep the additional `.htaccess` files in `backend/config/`, `backend/helpers/`, and `backend/uploads/` when deploying the backend.

The root hosting `.htaccess` must:

- Serve existing backend API and uploaded media paths without rewriting them to React.
- Route the React client-side `/portfolio` path to `index.html`.
- Deny direct access to backend configuration/helper source and local-only test utility files.

## Database configuration

1. Create the database from the InfinityFree control panel.
2. Open the matching phpMyAdmin database and select it before importing SQL.
3. Import `database/schema.sql`.
4. Import `database/seed.sql` only for a fresh installation. Review and replace sample profile content before public demonstration.
5. Create `backend/config/database.php` on the host using `backend/config/database.example.php` as a template. Enter the host-provided database name, username, host, and password. Do not commit the real configuration file.

`schema.sql` and `seed.sql` intentionally do not create or select a database. This avoids the access-denied error caused by attempting to create/use `proficms` on a provider-assigned database name such as `if0_..._proficms`.

## Frontend API URL

`frontend/src/App.jsx` centralizes the API base URL:

- Vite development defaults to `http://localhost:8000`.
- Production defaults to the same-origin `/backend` path.
- Optional override: `VITE_API_BASE_URL`.

Build the frontend from Windows/PowerShell with:

```powershell
cd frontend
npm.cmd install
npm.cmd run build
```

Upload the contents of `frontend/dist/`, not the `dist` directory itself, to `htdocs/`.

## Session and CSRF security

`backend/api/session.php` sets session cookie flags based on the current request scheme:

- `HttpOnly=true`
- `SameSite=Lax`
- `Secure=true` when PHP detects HTTPS (including a trusted forwarded-proto header)
- Strict session mode and cookie-only sessions

All state-changing API requests obtain a session-bound token from `GET /api/csrf.php` and send `X-CSRF-Token`. Authentication/session guards remain active on administrative write operations.

After replacing `session.php`, re-test production login, refresh/session persistence, a write operation, and logout. Do not assume the patch is active until these checks pass.

## Upload and private paths

- Keep `backend/uploads/.htaccess` so uploaded files cannot execute script files and directory indexes are disabled.
- Keep `backend/config/.htaccess` and `backend/helpers/.htaccess` to deny direct access to those folders.
- The `deployment/htdocs/.htaccess` blocks `backend/test.php` and `backend/create_admin.php` if present.
- `backend/test.php` is a local development diagnostic; do not expose it on public hosting.
- Keep uploaded images out of Git. The repository should contain only `backend/uploads/.gitkeep`.

## Known hosting limitation

InfinityFree applies a JavaScript/cookie verification page to direct requests from API clients in some contexts. As observed during testing, Postman to the production API returned an HTML challenge with HTTP 200 instead of JSON. The 28-request/52-assertion automated suite therefore runs against localhost. Production functionality is checked manually in the browser. Do not copy or spoof the challenge cookie to bypass the hosting protection.

## Remaining tasks / operational cautions

- Lighthouse Accessibility was reported as 100/100 for Public Profile, Login, and Admin Dashboard. Lighthouse displayed a redirect notice involving an InfinityFree `?i=` query parameter; note this in test evidence.
- A1 offline/PWA capability (manifest, service worker, cache, IndexedDB offline-write/sync) is not implemented/verified in this release.
- Replace sample seed profile text and demo project content with the real project owner's content before final presentation.
- Record the final video demo (maximum 5 minutes) and add its share link to README.
- Save screenshots of the Postman 52/52 result and the three Lighthouse results under `docs/evidence/`.
