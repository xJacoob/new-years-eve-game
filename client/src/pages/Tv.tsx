import { useEffect, useState } from 'react'
import type { JoinInfo, PublicPlayer, TvEvents } from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { PlayerList } from '../PlayerList.tsx'
import { useSocket } from '../useSocket.ts'

export function Tv() {
  const { socket, connected } = useSocket<TvEvents>('/tv')
  const [join, setJoin] = useState<JoinInfo | null>(null)
  const [players, setPlayers] = useState<PublicPlayer[]>([])

  useEffect(() => {
    socket.on('join', setJoin)
    socket.on('players', setPlayers)
    return () => {
      socket.off('join', setJoin)
      socket.off('players', setPlayers)
    }
  }, [socket])

  return (
    <main className="grid min-h-dvh grid-cols-2 items-center gap-12 p-10">
      <section className="flex flex-col items-center gap-5 text-center">
        <h1 className="text-5xl font-bold">Jaka to piosenka?</h1>
        {join && (
          <>
            <p className="text-2xl text-slate-300">Zeskanuj kod albo wpisz adres w telefonie</p>
            <img src={join.qr} alt={`Kod QR do ${join.url}`} className="w-80 rounded-lg" />
            <p className="text-4xl font-bold">{join.url.replace('http://', '')}</p>
          </>
        )}
        <ConnectionBadge connected={connected} />
      </section>
      <section className="flex min-w-0 flex-col gap-4">
        <h2 className="text-3xl font-bold">Gracze ({players.length})</h2>
        <PlayerList players={players} large />
      </section>
    </main>
  )
}
