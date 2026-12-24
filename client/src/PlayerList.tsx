import type { PublicPlayer } from '../../shared/types.ts'

export function PlayerList({ players, large }: { players: PublicPlayer[]; large?: boolean }) {
  if (players.length === 0) return <p className="text-slate-400">Jeszcze nikogo nie ma.</p>
  return (
    <ul className={large ? 'flex flex-col gap-2 text-3xl' : 'flex flex-col gap-1 text-lg'}>
      {players.map((player) => (
        <li
          key={player.id}
          className="flex items-baseline justify-between gap-4 rounded-lg bg-slate-800 px-4 py-2"
        >
          <span className={`min-w-0 truncate ${player.connected ? '' : 'text-slate-400'}`}>
            {player.name}
            {!player.connected && <span className="text-[0.6em]"> (rozłączony telefon)</span>}
          </span>
          <span className="shrink-0 font-bold tabular-nums">{player.score}</span>
        </li>
      ))}
    </ul>
  )
}
