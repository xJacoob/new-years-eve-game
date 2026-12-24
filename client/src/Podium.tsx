import type { PublicPlayer } from '../../shared/types.ts'

// Kolejność jak na prawdziwym podium: drugie miejsce, pierwsze, trzecie.
const STEPS = [
  { place: 2, height: 'h-44', color: 'bg-[#5f8dff]' },
  { place: 1, height: 'h-64', color: 'bg-gold text-night' },
  { place: 3, height: 'h-28', color: 'bg-[#2b48d8]' },
]

export function Podium({ players }: { players: PublicPlayer[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-8">
      <h1 className="text-center text-5xl font-bold">Koniec gry!</h1>
      <div className="grid grid-cols-3 items-end gap-3">
        {STEPS.map(({ place, height, color }) => {
          // Przy remisie na jednym stopniu stoi kilka osób, a następny może być pusty.
          const here = players.filter((player) => player.place === place)
          return (
            <div key={place} className="flex min-w-0 flex-col gap-3 text-center">
              {here.map((player) => (
                <p key={player.id} className="text-2xl font-bold break-words">
                  {player.name}
                </p>
              ))}
              {here[0] && <p className="text-xl tabular-nums">{here[0].score} pkt</p>}
              <div
                className={`flex items-start justify-center rounded-t-lg pt-4 text-6xl font-bold ${height} ${color}`}
              >
                {place}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
