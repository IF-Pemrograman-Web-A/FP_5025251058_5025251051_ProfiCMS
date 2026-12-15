# Testing Report — ProfiCMS

**Recorded date:** 14 December 2026
**Production URL:** <https://proficms.site.je>

## 1. Environment

| Component | Version / URL |
|---|---|
| OS | Windows 11 (development workstation) |
| Frontend | React 19, Vite 8.4.2, Tailwind CSS 4 |
| PHP | 8.2.12 on local XAMPP |
| Database | MariaDB 10.4.32 on local XAMPP; MySQL-compatible managed DB on hosting |
| Node.js | 26.13.0 |
| npm | 11.20.0 |
| Frontend local | `http://localhost:5173` |
| Backend local | `http://localhost:8000` |
| Production | `https://proficms.site.je` |

## 2. Manual functional testing

The owner reported that the following production flows were tested successfully in the browser:

| ID | Scenario | Reported result |
|---|---|---|
| M-01 | Production site opens over HTTPS | Passed |
| M-02 | Admin login using the production account | Passed |
| M-03 | Session remains available after page refresh | Passed |
| M-04 | Profile Editor saves changes | Passed |
| M-05 | Project create, edit, and delete | Passed |
| M-06 | Media upload and display | Passed |
| M-07 | Draft/published visibility and public preview | Passed |
| M-08 | Public contact form submission | Passed |
| M-09 | Message appears in owner Inbox | Passed |
| M-10 | Logout and restricted dashboard access | Passed |

These rows record the owner's confirmation in the development conversation. Add screenshots from the browser to `docs/evidence/` before submission if required by the instructor.

## 3. Automated API testing (Postman)

**Environment:** localhost PHP API (`http://localhost:8000/api`)
**Collection:** `postman/ProfiCMS-API-Automated-Tests.postman_collection.json`
**Run result reported:** 28 requests, 52 assertions passed, 0 failed, 0 skipped, 0 runtime errors.

| Metric | Result |
|---|---:|
| Requests | 28 |
| Assertions passed | 52 |
| Assertions failed | 0 |
| Skipped | 0 |
| Runner errors | 0 |

The suite checks CSRF token retrieval, public endpoints, login/session, authenticated reads, rejection of writes without CSRF, temporary draft creation and publication, draft visibility, project cleanup, invalid payloads, logout, and protected access after logout.

Some requests create one temporary draft section and one temporary project, publish them for visibility checks, then delete both. Run the collection from the beginning and do not interrupt it during the create/cleanup sequence.

**Production automation limitation:** direct Postman requests to InfinityFree were intercepted by an HTML/JavaScript cookie challenge (HTTP 200 HTML rather than API JSON). Therefore, the 52/52 automated result is a localhost result, not a production API runner result. Production was checked manually in the browser.

## 4. Lighthouse Accessibility

The owner reported the following Lighthouse Accessibility results on 14 December 2026:

| Page | Accessibility score |
|---|---:|
| Public Profile (`/portfolio`) | 100/100 |
| Login (`/`) | 100/100 |
| Admin Dashboard (authenticated) | 100/100 |

Lighthouse displayed a redirect notice related to the hosting verification query parameter (for example `?i=1`, `?i=2`, `?i=3`). The Accessibility score remained 100 in the supplied screenshots. Save the original screenshots to `docs/evidence/` and include the redirect note when presenting results.

Automatic Lighthouse checks do not replace the manual keyboard/accessibility checks. Perform and record keyboard focus, logical tab order, visible focus indicators, and control names/states separately.

## 5. Source validation

A PHP syntax lint was run against 15 PHP files in the supplied local source archive; all returned “No syntax errors detected”. A Linux-side Vite build could not be reproduced from the uploaded Windows `node_modules` because the package archive did not include the Linux native optional binding. The owner previously showed successful Vite build output on the Windows workstation. Re-run `npm.cmd run build` on the project workstation after final merge and save the terminal screenshot.

## 6. Evidence files to add

Save the original, unedited screenshots using these suggested names:

- `docs/evidence/postman-local-52-of-52.png`
- `docs/evidence/lighthouse-public-profile-100.png`
- `docs/evidence/lighthouse-login-100.png`
- `docs/evidence/lighthouse-admin-100.png`
- `docs/evidence/production-manual-smoke-test.png`
- `docs/evidence/vite-build-success.png`

Do not fabricate or recreate test result screenshots. Use captures from the actual test runs.

## 7. Remaining checks

- [ ] Complete and record manual keyboard-only accessibility checks.
- [ ] Replace sample seed text/content on the live public profile with final owner content.
- [ ] Re-run Windows `npm.cmd run build` after the final GitHub sync.
- [ ] Re-test production login/session/write/logout after the production session-cookie patch.
- [ ] Add the evidence screenshots listed above.
- [ ] Record and link the final video demo (maximum 5 minutes).
- [ ] Implement A1 only if the group decides to pursue the additional offline/PWA criterion; it is not currently implemented.

## Conclusion

The T1 feature flows were reported as successful in production manual checks. The API automated suite passed 52/52 assertions on localhost. Lighthouse Accessibility scored 100/100 on all three tested pages. These results should be represented with their actual test environments; the production API was not run through Postman because InfinityFree intercepted direct client requests with a browser-verification challenge.


## PWA / A1 offline acceptance test

The PWA manifest, service worker, IndexedDB snapshots, and offline draft synchronization workflow have been added on the `feature/pwa-offline` branch. The implementation is not recorded as passed yet. Execute the acceptance test on the deployed HTTPS URL and save evidence before changing the status to passed.

See [`PWA-Offline-Guide.md`](PWA-Offline-Guide.md). Required evidence: service worker active, draft visible in IndexedDB while offline, app/dashboard reloads offline, and pending queue clears after reconnecting.
