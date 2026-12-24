import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Host } from './pages/Host.tsx'
import { Phone } from './pages/Phone.tsx'
import { Tv } from './pages/Tv.tsx'

// 3D to duża biblioteka. Ładuje się osobno, więc telefony i panel jej nie pobierają.
const Preview = lazy(() => import('./pages/Preview.tsx').then((page) => ({ default: page.Preview })))

// Każdy ekran ma swój adres. Biblioteka do routingu byłaby tu na wyrost.
function pickPage() {
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '')
  if (path === '/tv') return <Tv />
  if (path === '/host') return <Host />
  if (path === '/podglad') {
    return (
      <Suspense>
        <Preview />
      </Suspense>
    )
  }
  return <Phone />
}

createRoot(document.getElementById('root')!).render(<StrictMode>{pickPage()}</StrictMode>)
