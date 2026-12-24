import { useEffect, useState } from 'react'
import { io, type Socket } from 'socket.io-client'

/** Dane, którymi ekran przedstawia się serwerowi przy każdym połączeniu. */
type GetAuth = () => Record<string, unknown>

/**
 * Łączy ekran z serwerem i mówi, czy połączenie działa.
 * `path` to kanał: '/' dla telefonów, '/tv' dla telewizora, '/host' dla prowadzącego.
 */
export function useSocket<Events extends object, Requests extends object = {}>(
  path: string,
  getAuth?: GetAuth,
) {
  // Tworzymy połączenie raz, ale startujemy je dopiero w useEffect,
  // żeby React w trybie StrictMode nie otworzył dwóch naraz.
  const [socket] = useState(
    () =>
      io(path, {
        autoConnect: false,
        // Po zerwaniu próbujemy wrócić szybko, najwyżej co 1,5 sekundy.
        reconnectionDelay: 300,
        reconnectionDelayMax: 1500,
        // Funkcja, a nie gotowa wartość: przy każdym powrocie czytamy aktualny klucz.
        ...(getAuth && { auth: (send: (data: object) => void) => send(getAuth()) }),
      }) as unknown as Socket<Events & {}, Requests & {}>,
  )
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const onConnect = () => setConnected(true)
    const raw = socket as unknown as Socket
    const onDisconnect = () => {
      setConnected(false)
      // Kliknięcia, które nie zdążyły wyjść, przepadają. Inaczej zgłoszenie sprzed
      // zerwania połączenia dotarłoby do serwera dopiero po powrocie.
      raw.sendBuffer = []
    }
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
