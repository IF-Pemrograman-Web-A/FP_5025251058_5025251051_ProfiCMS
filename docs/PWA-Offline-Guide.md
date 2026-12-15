# ProfiCMS PWA and Offline Capability (A1)

## Scope

ProfiCMS includes a Progressive Web App foundation and a local-first draft queue:

- Web App Manifest provides the install metadata and icons.
- Service worker caches the app shell, built JS/CSS, icons, and images as they are visited.
- Public profile content is saved in IndexedDB after a successful online load and can be rendered from that saved copy while offline.
- The Admin Dashboard can reopen offline on a browser that has previously authenticated. Only the last-known admin ID/username marker is stored locally; no password or PHP session cookie is copied into JavaScript storage.
- Admin profile sections and projects are cached in IndexedDB for offline viewing.
- The Offline Drafts workspace stores new profile sections and projects in IndexedDB with `draft` status. When connectivity returns, the queue posts them through the existing PHP API, which still enforces the server session and CSRF token.
- Inbox message contents are deliberately not cached on the device.

Offline uploads, contact-form submission, inbox reading, deletion of server records, and editing of existing server records are not queued by this implementation. Create offline drafts from the **Offline Drafts** workspace instead.

## Files

- `frontend/public/manifest.webmanifest`
- `frontend/public/service-worker.js`
- `frontend/public/offline.html`
- `frontend/src/offlineStore.js`
- `frontend/src/main.jsx` (service-worker registration)
- `frontend/src/App.jsx` (offline snapshots, queue UI, and reconnect sync)
- `frontend/index.html` (manifest and mobile app metadata)
- `deployment/htdocs/.htaccess` (manifest MIME type and existing SPA/backend routing rules)

## Local build

```powershell
cd frontend
npm.cmd run build
```

The service worker is registered only for production builds. For a production-like local test, run the Vite preview server after building. The production deployment must use HTTPS for service workers and PWA installation.

## Acceptance test on the production HTTPS origin

Use a browser profile/device where you can sign in as the ProfiCMS owner. Do not use a private/incognito window because storage may be cleared when the window closes.

1. Open `https://proficms.site.je/` while online and sign in.
2. Open the Public Profile (`/portfolio`) once so its public data and images can be cached.
3. Open the Admin Dashboard and visit Overview, Profile Editor, Projects, Media Manager, and Offline Drafts once. This warms the static shell and the admin snapshots. Inbox contents are not cached.
4. In Chrome, open DevTools → Application → Service Workers. Confirm `/service-worker.js` is activated and controls the page. If the worker was just installed, reload once while still online.
5. In DevTools → Application → IndexedDB, confirm the database `proficms-offline-v1` exists. The object stores are `snapshots` and `queuedDrafts`.
6. In DevTools → Network, switch to **Offline**. Reload the app. The previously authenticated Admin Dashboard should open using the local last-known user marker and cached workspace snapshots.
7. Open **Offline Drafts**. Create a test Project draft or Profile Section draft. The UI should confirm it was saved on this device.
8. In Application → IndexedDB → `queuedDrafts`, confirm the new draft record exists. Capture a screenshot as evidence. Do not expect the record to appear in MySQL yet.
9. Switch Network back to **Online**. The application listens for the browser's `online` event and attempts to synchronize the queue. You can also press **Sync now** in Offline Drafts.
10. Confirm the pending count reaches zero and the new record appears in the appropriate dashboard list as a draft. Confirm it is not visible from the public endpoint until published.
11. Delete the temporary test record from the dashboard after capturing evidence.

## Failure handling

- If the PHP session expired while offline, the server may return `401` or `419` during synchronization. The queue is retained in IndexedDB. Reconnect, sign in again, then press **Sync now**.
- A network indicator can report online even when the hosting service is unavailable. In that case, failed records stay in the queue and show the last synchronization error.
- Logging out clears the local admin marker and cached admin sections/projects. If logout is requested while offline, the server-side logout is deferred until the next online app visit.
- Do not clear browser site data before the offline acceptance test; that would remove the service-worker cache and IndexedDB records.

## Evidence to save

Save the following screenshots under `docs/evidence/`:

1. `pwa-manifest-installable.png` — manifest/service worker state in DevTools.
2. `pwa-indexeddb-offline-draft.png` — queued draft record stored while offline.
3. `pwa-offline-dashboard.png` — dashboard loaded with Network set to Offline.
4. `pwa-sync-complete.png` — pending queue count is zero and the draft is visible after reconnecting.

Only mark A1 fully complete in `docs/Project-Checklist.md` after these steps have passed on the deployed HTTPS origin and the evidence has been saved.
