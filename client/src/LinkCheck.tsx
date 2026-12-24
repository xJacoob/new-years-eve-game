import { useEffect, useRef, useState } from 'react'
import type { SongToCheck } from '../../shared/types.ts'
import { Button } from './Button.tsx'
import { createChecker, type Checker } from './youtube/checker.ts'

type Props = {
  disabled: boolean
  getSongs: () => Promise<SongToCheck[]>
  onClose: () => void
}

type Result = { song: SongToCheck; problem: string | null }

/** Ekran w panelu, który przed imprezą sprawdza po kolei wszystkie piosenki. */
export function LinkCheck({ disabled, getSongs, onClose }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const checker = useRef<Checker | null>(null)
  /** Numer sprawdzania. Zmiana numeru przerywa to, które trwa. */
  const run = useRef(0)
  const [running, setRunning] = useState(false)
  const [current, setCurrent] = useState<SongToCheck | null>(null)
  const [total, setTotal] = useState(0)
  const [results, setResults] = useState<Result[]>([])
  const [error, setError] = useState('')

  function stop() {
    run.current++
    checker.current?.destroy()
    checker.current = null
    setRunning(false)
    setCurrent(null)
  }
  useEffect(() => stop, []) // zamknięcie ekranu też przerywa sprawdzanie

  async function start(chosen?: SongToCheck[]) {
    stop()
    const id = run.current
    const active = () => run.current === id
    setError('')
    setResults([])
    setTotal(0)
    setRunning(true)
    try {
      const songs = chosen ?? (await getSongs())
      if (!active()) return
      setTotal(songs.length)
      const created = await createChecker(container.current!)
      if (!active()) return created.destroy()
      checker.current = created
      for (const song of songs) {
        setCurrent(song)
        const problem = await created.check(song)
        if (!active()) return
        setResults((done) => [...done, { song, problem }])
      }
    } catch (reason) {
      if (active()) setError((reason as Error).message)
    }
    if (active()) stop()
  }

  const broken = results.filter((result) => result.problem)
  const finished = !running && total > 0 && results.length === total

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Sprawdzanie linków</h2>
        <p className="text-slate-300">
          Każda piosenka zagra przez chwilę bez dźwięku. Nie zamykaj tego okna. Punkty i postęp gry
          się nie zmienią.
        </p>
      </div>
      <div ref={container} className="aspect-video min-h-[270px] w-full max-w-xl bg-black" />

      <div role="status" className="text-xl font-bold">
        {running && !current && 'Przygotowuję odtwarzacz…'}
        {running && current && (
          <p>
            Sprawdzam {results.length + 1} z {total}: {current.title}
          </p>
        )}
        {finished && broken.length === 0 && (
          <p className="text-emerald-400">Wszystkie piosenki działają ({total})</p>
        )}
        {finished && broken.length > 0 && (
          <p className="text-amber-400">
            Do poprawy: {broken.length} z {total}
          </p>
        )}
        {!running && !finished && total > 0 && (
          <p>
            Przerwane. Sprawdzone: {results.length} z {total}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-amber-400">
          {error}
        </p>
      )}

      {broken.length > 0 && (
        <ul className="flex flex-col gap-2">
          {broken.map(({ song, problem }) => (
            <li key={song.videoId} className="rounded-lg border border-amber-400 p-3">
              <p className="font-bold">
                {song.number}. {song.title} ({song.artist})
              </p>
              <p>{problem}</p>
              <a href={song.url} target="_blank" rel="noopener" className="underline">
                {song.url}
              </a>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        {running ? (
          <Button onClick={stop}>Przerwij</Button>
        ) : (
          <>
            <Button primary disabled={disabled} onClick={() => start()}>
              Sprawdź wszystkie
            </Button>
            {broken.length > 0 && (
              <Button onClick={() => start(broken.map(({ song }) => song))}>
                Sprawdź jeszcze raz niedziałające
              </Button>
            )}
          </>
        )}
        <Button onClick={onClose}>Wróć do gry</Button>
      </div>
    </section>
  )
}
