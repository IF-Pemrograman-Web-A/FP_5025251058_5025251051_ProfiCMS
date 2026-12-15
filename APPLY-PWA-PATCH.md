# Apply ProfiCMS PWA / Offline Patch

This patch is intended for the `feature/pwa-offline` branch. It adds the A1 implementation without changing PHP API files or database schema.

## Files included

- Full updated `frontend/src/App.jsx` with offline snapshots, an Offline Drafts workspace, IndexedDB queue, and reconnect synchronization.
- `frontend/src/offlineStore.js` for IndexedDB snapshots and queued create operations.
- `frontend/src/main.jsx` and `frontend/index.html` for service-worker registration and manifest metadata.
- Public PWA assets: manifest, service worker, offline fallback page, and icons.
- Updated README, checklist, testing report, documentation index, deployment `.htaccess`, and the A1 acceptance guide.

## Apply

1. Confirm the current branch is `feature/pwa-offline` and the working tree is clean.
2. Extract this ZIP into the repository root, preserving the included folder structure. Allow replacement of the listed files.
3. Do not copy this patch into `backend/` and do not change `backend/config/database.php`.
4. Run the frontend production build on Windows:

   ```powershell
   cd frontend
   npm.cmd run build
   ```

5. Confirm `frontend/dist/` contains `manifest.webmanifest`, `service-worker.js`, `offline.html`, the PWA icons, `index.html`, and hashed assets.
6. Run a normal online smoke test locally. Do not test service-worker behavior with the Vite development server; service-worker registration is intentionally restricted to production builds.
7. Follow `docs/PWA-Offline-Guide.md` on the deployed HTTPS origin. Do not mark A1 complete until the offline IndexedDB write and online synchronization test passes.

## Important behavior and limitations

- Offline support covers public profile read snapshots and creation of new profile-section/project drafts. Drafts are stored in IndexedDB and synchronized using the existing session + CSRF-protected API.
- Inbox messages are not cached for privacy.
- Offline media upload, contact-form submission, and edit/delete of existing server records are not queued.
- If the PHP session expires before synchronization, the draft remains in IndexedDB. Sign in again while online and press **Sync now**.
- The local last-known user marker is only a browser UI hint; the server still validates the actual PHP session and CSRF token for every synchronized write.
- The service worker never caches `/backend/api/` responses.

## After acceptance testing

Capture the four screenshots listed in `docs/PWA-Offline-Guide.md` and commit them in `docs/evidence/`. Only then update the A1 row in `docs/Project-Checklist.md` to `Passed`.
