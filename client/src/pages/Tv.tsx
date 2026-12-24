import { useEffect, useState } from 'react'
import type { JoinInfo, TvEvents } from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { useSocket } from '../useSocket.ts'

export function Tv() {
  const { socket, connected } = useSocket<TvEvents>('/tv')
  const [join, setJoin] = useState<JoinInfo | null>(null)

  useEffect(() => {
    socket.on('join', setJoin)
    return () => void socket.off('join', setJoin)
  }, [socket])

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-6xl font-bold">Jaka to piosenka?</h1>
      {join && (
        <>
          <p className="text-3xl text-slate-300">Zeskanuj kod albo wpisz adres w telefonie</p>
          <img src={join.qr} alt={`Kod QR do ${join.url}`} className="w-80 rounded-lg" />
          <p className="text-5xl font-bold">{join.url.replace('http://', '')}</p>
        </>
      )}
      <ConnectionBadge connected={connected} />
    </main>
  )
}
