import { useEffect, useState } from 'react'
import { io, type Socket } from 'socket.io-client'

/**
 * Łączy ekran z serwerem i mówi, czy połączenie działa.
 * `path` to kanał: '/' dla telefonów, '/tv' dla telewizora, '/host' dla prowadzącego.
 */
export function useSocket<Events extends object>(path: string) {
  // Tworzymy połączenie raz, ale startujemy je dopiero w useEffect,
  // żeby React w trybie StrictMode nie otworzył dwóch naraz.
  const [socket] = useState(() => io(path, { autoConnect: false }) as unknown as Socket<Events & {}>)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    const raw = socket as unknown as Socket
    raw.on('connect', onConnect)
    raw.on('disconnect', onDisconnect)
    raw.connect()
    return () => {
      raw.off('connect', onConnect)
      raw.off('disconnect', onDisconnect)
      raw.disconnect()
    }
  }, [socket])

  return { socket, connected }
}
