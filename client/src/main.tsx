import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Host } from './pages/Host.tsx'
import { Phone } from './pages/Phone.tsx'
import { Tv } from './pages/Tv.tsx'

// Trzy ekrany, trzy adresy. Biblioteka do routingu byłaby tu na wyrost.
function pickPage() {
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '')
  if (path === '/tv') return <Tv />
  if (path === '/host') return <Host />
  return <Phone />
}

createRoot(document.getElementById('root')!).render(<StrictMode>{pickPage()}</StrictMode>)
