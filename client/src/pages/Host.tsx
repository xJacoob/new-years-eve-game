import { useEffect, useState } from 'react'
import type { HostEvents, PublicPlayer } from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { PlayerList } from '../PlayerList.tsx'
import { useSocket } from '../useSocket.ts'

type Summary = Parameters<HostEvents['songs']>[0]

export function Host() {
  const { socket, connected } = useSocket<HostEvents>('/host')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [players, setPlayers] = useState<PublicPlayer[]>([])

  useEffect(() => {
    socket.on('songs', setSummary)
    socket.on('players', setPlayers)
    return () => {
      socket.off('songs', setSummary)
      socket.off('players', setPlayers)
    }
  }, [socket])

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-6">
      <h1 className="text-3xl font-bold">Panel prowadzącego</h1>
      <ConnectionBadge connected={connected} />
      {summary && <p>Piosenki na liście: {summary.count}</p>}
      {summary && summary.problems.length > 0 && (
        <section className="rounded-lg border border-amber-400 p-4">
          <h2 className="font-bold text-amber-400">Do poprawy w songs.ts</h2>
          <ul className="list-disc pl-5">
            {summary.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Gracze ({players.length})</h2>
        <PlayerList players={players} />
      </section>
    </main>
  )
}
