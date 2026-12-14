# Automated Testing Guide — ProfiCMS

## Files

- `postman/ProfiCMS-API-Automated-Tests.postman_collection.json`
- `postman/ProfiCMS-Local-Environment.postman_environment.json`

The collection contains 28 requests and 52 Postman assertions. The recorded successful run was performed against localhost.

## Run locally

1. Start Apache and MySQL/MariaDB in XAMPP.
2. Start the PHP API from the repository root:

   ```powershell
   C:\xampp\php\php.exe -S localhost:8000 -t backend
   ```

3. In a second terminal, start Vite:

   ```powershell
   cd frontend
   npm.cmd install
   npm.cmd run dev
   ```

4. Import both JSON files into Postman.
5. Select `ProfiCMS Local Test Environment`.
6. Set `baseUrl` to `http://localhost:8000/api`.
7. Set `adminUsername` to `admin` and enter the LOCAL admin password in the local Postman environment only. The template intentionally leaves `adminPassword` empty.
8. Run the collection once from the first request through the last request.
9. Confirm 28 requests and 52 assertions pass. Save the actual Test Results screenshot under `docs/evidence/`.

## Test data and cleanup

The collection creates one temporary profile section and one temporary project, checks draft visibility, publishes them, checks public visibility, and deletes both. Do not interrupt the run between create and cleanup requests. If a run is interrupted, inspect and remove any records with the temporary test label before running again.

## Production note

The free hosting provider may return an HTML/JavaScript verification page to direct Postman requests. This was observed during this project. Do not interpret an HTTP 200 challenge page as an API JSON success. Run the automated collection locally and test production through a normal browser session.

## Secret handling

Never export/share a Postman environment that contains a real password. The committed environment template contains an empty password value. Keep local populated secrets in Postman's local/current values only.
