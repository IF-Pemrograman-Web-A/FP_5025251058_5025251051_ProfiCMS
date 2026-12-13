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
