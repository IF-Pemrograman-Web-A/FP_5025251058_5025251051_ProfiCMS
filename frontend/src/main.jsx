import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App, { PublicProfile } from './App.jsx'

const isPublicProfile = window.location.pathname === '/portfolio'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isPublicProfile ? <PublicProfile /> : <App />}
  </StrictMode>,
)

// Register the PWA worker only for production builds. Vite development mode
// stays worker-free to avoid stale cached modules while editing the app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js', { scope: '/' })
      .catch((error) => console.error('ProfiCMS service worker registration failed:', error))
  })
}
