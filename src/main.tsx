import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/theme/m3.css'
import './ui/theme/app.css'
import App from './App.tsx'
import { getSetting } from './adapters/settings'
import { applyTheme, DEFAULT_THEME, readSystemInfo, type ThemeSettings } from './ui/theme/theme'

// Theme applied BEFORE first render (defaults), then refined (wallpaper + saved preference).
applyTheme(DEFAULT_THEME)
void Promise.all([readSystemInfo(), getSetting<ThemeSettings>('theme', DEFAULT_THEME).catch(() => DEFAULT_THEME)])
  .then(([, t]) => applyTheme(t))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
