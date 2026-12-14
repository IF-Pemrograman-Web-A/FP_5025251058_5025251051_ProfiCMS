# ProfiCMS Frontend

React + Vite + Tailwind CSS frontend for ProfiCMS.

## Development

```powershell
npm.cmd install
npm.cmd run dev
```

The default Vite development API base is `http://localhost:8000`. Set `VITE_API_BASE_URL` in a local `.env` file only when you need to override it.

## Production build

```powershell
npm.cmd run build
```

Upload the contents of `dist/` to the hosting document root. Production API requests default to the same-origin `/backend` path.
