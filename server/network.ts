import { createServer } from 'node:net'
import { networkInterfaces } from 'node:os'

type Interfaces = ReturnType<typeof networkInterfaces>

/** Czy połączenie przyszło z tego samego Maca (adres "localhost")? */
export function isThisMac(address: string | undefined): boolean {
  if (!address) return false
  // IPv4 bywa zapisane w formacie IPv6, np. ::ffff:127.0.0.1
  const plain = address.replace(/^::ffff:/, '')
  return plain === '::1' || plain.startsWith('127.')
}

/** Czy żaden inny program nie używa tego portu? */
export function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer()
    probe.once('error', () => resolve(false))
    probe.listen(port, '0.0.0.0', () => probe.close(() => resolve(true)))
  })
}

const isHomeNetwork = (ip: string) =>
  /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)

/**
 * Adres Maca w sieci Wi-Fi, czyli ten, który mają otworzyć telefony.
 * Mac może mieć kilka adresów (Wi-Fi, kabel, VPN). Najpierw bierzemy en0, en1...,
 * bo tak macOS nazywa Wi-Fi i kabel.
 */
export function findLanAddress(interfaces: Interfaces = networkInterfaces()): string | null {
  const candidates = Object.entries(interfaces)
    .flatMap(([name, addresses]) => (addresses ?? []).map((a) => ({ name, ...a })))
    .filter((a) => a.family === 'IPv4' && !a.internal && isHomeNetwork(a.address))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
  return candidates[0]?.address ?? null
}

function rank(name: string): number {
  if (/^en\d+$/.test(name)) return 0
  if (/^bridge\d+$/.test(name)) return 1 // hotspot udostępniany z Maca
  return 2 // VPN i inne
}
