import type { TvState } from '../../../shared/types.ts'

/** Pasek u dołu obrazu, jak w telewizji. Wielkości w vh, więc skalują się razem z telewizorem. */
export function Lower({ state }: { state: TvState }) {
  const { answer, answering, points, seconds } = state
  return (
    <section
      className="absolute inset-x-[4vh] bottom-[4vh] flex items-stretch overflow-hidden rounded-[2.4vh] border-[0.5vh] border-[#e9a92f] bg-[#0d1c7a] text-[#fff8e7]"
      style={{ height: '19vh', lineHeight: 1.05 }}
    >
      {answer ? (
        <>
          <img
            src={answer.cover}
            alt=""
            className="aspect-video h-full shrink-0 object-cover"
            // Bez internetu nie ma okładki, a pusta ramka tylko by przeszkadzała.
            onError={(event) => (event.currentTarget.hidden = true)}
          />
          <div className="flex min-w-0 flex-1 flex-col justify-center px-[3vh]">
            <p className="truncate font-black" style={{ fontSize: '7.4vh' }}>
              {answer.title}
            </p>
            <p className="truncate font-bold text-[#ffe3a3]" style={{ fontSize: '4.8vh' }}>
              {answer.artist}
            </p>
          </div>
          <Badge wide={!!answer.winner}>
            {answer.winner ? (
              <>
                <span className="block truncate" style={{ fontSize: '4.8vh' }}>
                  {answer.winner}
                </span>
                <span style={{ fontSize: '8vh' }}>+{answer.points}</span>
              </>
            ) : (
              <span style={{ fontSize: '5.4vh' }}>Nikt nie zgadł</span>
            )}
          </Badge>
        </>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 flex-col justify-center px-[4vh]">
            <p className="truncate font-black" style={{ fontSize: '9vh' }}>
              {answering ?? `Piosenka ${state.songNumber}/${state.songCount}`}
            </p>
            <p className="font-bold text-[#ffe3a3]" style={{ fontSize: '4.8vh' }}>
              {answering ? 'odpowiada' : 'do zdobycia'} po {seconds} s grania
            </p>
          </div>
          <Badge wide>
            <span className="block tabular-nums" style={{ fontSize: '11vh', lineHeight: 0.95 }}>
              {points}
            </span>
            <span style={{ fontSize: '4vh' }}>punktów</span>
          </Badge>
        </>
      )}
    </section>
  )
}

function Badge({ wide, children }: { wide?: boolean; children: React.ReactNode }) {
  return (
    <div
      className="flex shrink-0 flex-col items-center justify-center bg-[#e9a92f] px-[3vh] text-center font-black text-[#070d2b]"
      style={{ minWidth: wide ? '32vh' : undefined, maxWidth: '55vh' }}
    >
      <div className="max-w-full">{children}</div>
    </div>
  )
}
