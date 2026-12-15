# ProfiCMS — PWA Evidence

**Test date:** 14 December 2026
**Production origin:** https://proficms.site.je
**Evidence layout:** `local-preview/` contains earlier localhost evidence; `production/` contains screenshots captured during the production-hosting test.

## Production evidence

| File | What the screenshot shows |
|---|---|
| `production/01-service-worker-active.webp` | Chrome DevTools on `https://proficms.site.je`; Service Worker `service-worker.js` is activated and running, and the page is controlled. |
| `production/02-manifest-valid-and-identity.webp` | Chrome Application → Manifest successfully parses the ProfiCMS manifest and displays the application identity. Chrome shows non-fatal install-UI/icon recommendations. |
| `production/03-manifest-icons.webp` | Manifest icon previews for 192×192, 512×512, and 180×180 images. |
| `production/04-dashboard-console-clean.webp` | ProfiCMS admin dashboard rendered with an empty Console after a hard refresh. |
| `production/05-offline-draft-sync-success.webp` | Offline Drafts page shows the success toast “1 offline draft(s) synchronized successfully” and zero pending drafts after reconnection. |
| `production/06-production-build-output.webp` | Successful Vite production build and the generated JavaScript/CSS asset names. |

## Production test outcomes

The following outcomes were observed during the user-guided production test on 14 December 2026:

- Service Worker activation on the HTTPS production origin: **passed** (screenshot available).
- Manifest parsing and icon recognition: **passed** (screenshots available). Chrome displayed recommendations about richer install screenshots and the `any maskable` icon purpose; these are recommendations, not manifest syntax errors.
- Admin dashboard opening while DevTools Offline mode was enabled: **user-confirmed passed; no screenshot was supplied for this individual step**.
- Creating an offline draft while disconnected: **user-confirmed passed; no screenshot was supplied for this individual step**.
- Reconnection and draft synchronization: **passed** (success toast and pending count of zero visible in screenshot).
- Draft remained unpublished and did not appear on the public profile: **user-confirmed passed; no screenshot was supplied for this individual check**.

The successful synchronization screenshot proves that the app reported one draft synchronized and the local queue became empty. The separate draft-status/public-visibility check is recorded as user-confirmed rather than screenshot-verified.

## Local preview evidence

The `local-preview/` folder contains four earlier screenshots from `http://localhost:5173` with the PHP API at `http://localhost:8000`: Service Worker active, public profile styled while offline, IndexedDB snapshots, and a draft queued in IndexedDB. These are explicitly local-preview evidence, not production-hosting screenshots.

## Notes

- Do not interpret the early InfinityFree `/aes.js` challenge HTML responses as application JSON/JavaScript. The final production screenshots above were captured after the app was displaying normally and the manifest was parsed by Chrome.
- Remove the temporary production test project from the admin dashboard after preserving any additional evidence required for the report.
- Keep the test record as Draft; do not publish it.
