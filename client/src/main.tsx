import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './font.ts'
import './index.css'
import { Host } from './pages/Host.tsx'
import { Phone } from './pages/Phone.tsx'
import { TvSimple } from './pages/TvSimple.tsx'
import { WhenBroken } from './WhenBroken.tsx'

// 3D to duża biblioteka. Ładuje się osobno, więc telefony i panel jej nie pobierają.
const Tv = lazy(() => import('./pages/Tv.tsx').then((page) => ({ default: page.Tv })))
const Preview = lazy(() => import('./pages/Preview.tsx').then((page) => ({ default: page.Preview })))

// Każdy ekran ma swój adres. Biblioteka do routingu byłaby tu na wyrost.
function pickPage() {
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '')
  if (path === '/tv') {
    // Zapas także na wypadek, gdyby plik ze sceną się nie pobrał.
    return (
      <WhenBroken show={<TvSimple />}>
        <Suspense>
          <Tv />
        </Suspense>
      </WhenBroken>
    )
  }
  if (path === '/tv-prosty') return <TvSimple />
  if (path === '/podglad') {
    return (
      <Suspense>
        <Preview />
      </Suspense>
    )
  }
  if (path === '/host') return <Host />
  return <Phone />
}

createRoot(document.getElementById('root')!).render(<StrictMode>{pickPage()}</StrictMode>)
