import type { ReactNode } from 'react'
import type { PublicPlayer } from '../../shared/types.ts'

type Props<P> = {
  players: P[]
  large?: boolean
  /** Numery miejsc, np. w rankingu po piosence. */
  ranked?: boolean
  /** Imię gracza, który teraz odpowiada. */
  answering?: string | null
  /** Dodatkowy przycisk przy graczu, używany w panelu. */
  action?: (player: P) => ReactNode
  /** Dodatkowy wiersz pod graczem, używany w panelu. */
  details?: (player: P) => ReactNode
}

export function PlayerList<P extends PublicPlayer>(props: Props<P>) {
  const { players, large, ranked, answering, action, details } = props
  if (players.length === 0) return <p className="text-slate-400">Jeszcze nikogo nie ma.</p>
  return (
    <ul className={large ? 'flex flex-col gap-2 text-3xl' : 'flex flex-col gap-1 text-lg'}>
      {players.map((player) => {
        const notes = [
          player.name === answering && 'odpowiada',
          player.locked && 'zablokowany',
          !player.connected && 'rozłączony telefon',
        ].filter(Boolean)
        return (
          <li
            key={player.id}
            className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg px-4 py-2 ${
              player.name === answering ? 'bg-emerald-700' : 'bg-slate-800'
            }`}
          >
            <span
              className={`min-w-0 flex-1 truncate ${player.connected && !player.locked ? '' : 'text-slate-400'}`}
            >
              {ranked && <span className="mr-3 font-bold tabular-nums">{player.place}.</span>}
              {player.name}
              {notes.length > 0 && <span className="text-[0.6em]"> ({notes.join(', ')})</span>}
            </span>
            <span className="shrink-0 font-bold tabular-nums">{player.score}</span>
            {action?.(player)}
            {details?.(player)}
          </li>
        )
      })}
    </ul>
  )
}
