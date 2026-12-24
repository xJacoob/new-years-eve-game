import path from 'node:path'
import QRCode from 'qrcode'
import { songs as songList } from '../songs.ts'
import { createApp } from './app.ts'
import { findLanAddress, isPortFree } from './network.ts'
import { checkSongs } from './songs.ts'

const PORT = Number(process.env.PORT) || 3000
const dev = process.env.NODE_ENV !== 'production'
const stateFile = path.resolve(process.env.STATE_FILE || 'data/state.json')

// Sprawdzamy to na samym początku, żeby druga kopia gry nie ruszyła plików pierwszej.
if (!(await isPortFree(PORT))) {
  console.error(`\nPort ${PORT} jest zajęty. Gra pewnie działa już w innym oknie terminala.\n`)
  process.exit(1)
}

const { songs, problems } = checkSongs(songList)
const app = await createApp({ dev, cacheName: `gra-${PORT}`, stateFile, problems, songCount: songs.length })

app.http.on('error', (error) => {
  console.error(error)
  process.exit(1)
})

// Mac może zmienić sieć w trakcie, więc co 5 sekund sprawdzamy adres od nowa.
let lastUrl = ''
async function refreshAddress() {
  const ip = process.env.HOST_IP || findLanAddress()
  const url = `http://${ip ?? 'localhost'}:${PORT}`
  if (url === lastUrl) return
  lastUrl = url
  app.setJoinInfo({ url, qr: await QRCode.toDataURL(url, { width: 600, margin: 2 }) })
  console.log(`\n  Telefony:    ${url}`)
  if (!ip) console.log('  Uwaga: Mac nie jest w żadnej sieci. Telefony się nie połączą.')
}

app.http.listen(PORT, '0.0.0.0', async () => {
  await refreshAddress()
  console.log(`  Telewizor:   http://localhost:${PORT}/tv`)
  console.log(`  Prowadzący:  http://localhost:${PORT}/host`)
  console.log(`\n  Piosenki: ${songs.length}`)
  for (const problem of problems) console.log(`  ! ${problem}`)
  console.log()
  setInterval(refreshAddress, 5000)
})
