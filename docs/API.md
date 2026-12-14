# ProfiCMS REST API Reference

## Base URL

- Local development: `http://localhost:8000/api`
- Production: `https://proficms.site.je/backend/api`

Frontend configuration is centralized in `frontend/src/App.jsx`. During Vite development the default API origin is `http://localhost:8000`; production defaults to the same-origin `/backend` path. `VITE_API_BASE_URL` can override this when required.

All API responses use JSON unless the endpoint is an upload request. Session cookies are sent by the frontend with `credentials: "include"`.

## Authentication and CSRF

State-changing requests require a session-bound CSRF token:

1. Call `GET /csrf.php`.
2. Read `csrfToken` from the JSON response.
3. Send it in the `X-CSRF-Token` request header for every state-changing request, including login, logout, profile/project/media changes, and public contact submission.
4. Keep the PHP session cookie. The frontend `apiFetch()` wrapper performs these steps automatically.

`GET /auth.php` checks the current session. `POST /login.php` creates an authenticated session after `password_verify()`. `POST /logout.php` clears it.

## Endpoint summary

| Area | Method | Endpoint | Access | Purpose |
|---|---|---|---|---|
| CSRF | GET | `/csrf.php` | Public | Obtain a session-bound CSRF token |
| Authentication | POST | `/login.php` | Public + CSRF | Log in with username/password |
| Authentication | GET | `/auth.php` | Authenticated | Read current session user |
| Authentication | POST | `/logout.php` | Authenticated + CSRF | End the current session |
| Profile | GET | `/profile.php` | Public | Read published profile sections |
| Profile | GET | `/profile.php?scope=admin` | Admin session | Read all sections, including drafts |
| Profile | POST | `/profile.php` | Admin + CSRF | Create a section |
| Profile | PUT | `/profile.php` | Admin + CSRF | Update a section |
| Profile | DELETE | `/profile.php?id={id}` | Admin + CSRF | Delete a section |
| Projects | GET | `/projects.php` | Public | Read published projects |
| Projects | GET | `/projects.php?scope=admin` | Admin session | Read all projects, including drafts |
| Projects | POST | `/projects.php` | Admin + CSRF | Create a project |
| Projects | PUT | `/projects.php` | Admin + CSRF | Update a project |
| Projects | DELETE | `/projects.php?id={id}` | Admin + CSRF | Delete a project |
| Media | GET | `/media.php` | Public | Read media metadata |
| Media | POST | `/media.php` | Admin + CSRF | Upload an image (`multipart/form-data`, field `file`) |
| Media | PATCH | `/media.php` | Admin + CSRF | Set the profile photo using JSON `id` |
| Media | DELETE | `/media.php?id={id}` | Admin + CSRF | Delete a media item and its stored file |
| Messages | POST | `/messages.php` | Public + CSRF | Submit the contact form |
| Messages | GET | `/messages.php` | Admin session | Read the owner inbox |
| Messages | PATCH | `/messages.php?id={id}` | Admin + CSRF | Mark a message as read |
| Messages | DELETE | `/messages.php?id={id}` | Admin + CSRF | Delete a message |

## Request examples

### Get a CSRF token

```http
GET /csrf.php
```

Successful response:

```json
{
  "success": true,
  "csrfToken": "<session-bound-token>"
}
```

### Login

```http
POST /login.php
Content-Type: application/json
X-CSRF-Token: <token>
```

```json
{
  "username": "admin",
  "password": "<local-password>"
}
```

Successful response contains `success: true` and a safe `user` object (`id`, `username`, `email`). Password hashes are never returned.

### Create profile section

```http
POST /profile.php
Content-Type: application/json
X-CSRF-Token: <token>
```

```json
{
  "section_name": "experience",
  "title": "Experience",
  "content": "<p>Relevant experience...</p>",
  "status": "draft"
}
```

`section_name` is required (maximum 100 characters). `status` is `draft` or `published`. Rich text is sanitized on the server.

### Create project

```http
POST /projects.php
Content-Type: application/json
X-CSRF-Token: <token>
```

```json
{
  "title": "Portfolio project",
  "description": "Project description",
  "status": "draft",
  "image_path": null
}
```

Project title is required (maximum 180 characters). Image path must refer to an item in the media library.

### Upload media

```http
POST /media.php
Content-Type: multipart/form-data
X-CSRF-Token: <token>
```

Form field: `file`.

Allowed detected MIME types are JPEG, PNG, WEBP, and GIF. Maximum size is 5 MB. The server generates a random filename.

### Submit contact form

```http
POST /messages.php
Content-Type: application/json
X-CSRF-Token: <token>
```

```json
{
  "name": "Visitor",
  "email": "visitor@example.com",
  "subject": "Portfolio inquiry",
  "message": "I would like to ask about your project.",
  "website": ""
}
```

The `website` property is a honeypot field and should remain empty. Name, email, subject, and message are validated by the API.

## InfinityFree method compatibility

The InfinityFree production frontend converts `PUT`, `PATCH`, and `DELETE` requests into `POST` with a restricted `_method` query parameter. The backend resolves this only when the actual HTTP method is POST. Local development uses the original HTTP verbs. Example production request:

```http
POST /projects.php?id=12&_method=DELETE
X-CSRF-Token: <token>
```

Do not use `_method` to bypass authentication or CSRF validation; both checks still run on the effective write operation.

## Error responses

| HTTP status | Meaning |
|---|---|
| 400 | Invalid request body or missing required request data |
| 401 | Missing/invalid session or invalid login credentials |
| 404 | Requested record not found |
| 405 | HTTP method not allowed |
| 419 | Missing or invalid CSRF token |
| 422 | Valid JSON but invalid field value/file |
| 500 | Generic server/database operation failure; details go to server log |

## CORS and same-origin production

The local React development server uses `http://localhost:5173` and calls the PHP server at `http://localhost:8000`, so the development API enables credentialed CORS for that origin. On production, React and PHP API are served from the same origin (`proficms.site.je`), so browser requests are same-origin and do not require a wildcard CORS policy. Do not set `Access-Control-Allow-Origin: *` with credentialed sessions.
