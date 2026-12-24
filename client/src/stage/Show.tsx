import { useEffect, useMemo, useState } from 'react'
import type { JoinInfo, TvState } from '../../../shared/types.ts'
import { BalloonDrop, Finale } from './Finale.tsx'
import { clockProgress, screenContent } from './content.ts'
import { Banners } from './Banners.tsx'
import { Crowd, type CrowdMood } from './Crowd.tsx'
import { crowdMs, HIT_MS, revealTimes, type ShotName, startOf, STRIKE_MS } from './director.ts'
import { Effects } from './Effects.tsx'
import { Lower } from './Lower.tsx'
import { Mood } from './Mood.tsx'
import { bySeat, placeOf, Players } from './Players.tsx'
import { crowdShot, shotFor } from './shots.ts'
import { PODIUM, podiumPlan } from './layout.ts'
import { Stage } from './Stage.tsx'
import { useDirector } from './useDirector.ts'
import { useSounds } from './useSounds.ts'

type Props = {
  /** null: jeszcze nie ma połączenia z serwerem. */
  state: TvState | null
  join: JoinInfo | null
  connected: boolean
  /** Ile razy prowadzący pominął animację. */
  skips?: number
  /** Ujęcie wybrane w podglądzie. Zwykle kamera wybiera sama. */
  shot?: ShotName
  onLost?: () => void
}

/** Cały telewizor 3D dla danego stanu gry. Ten sam w grze i w podglądzie. */
export function Show({ state, join, connected, skips = 0, shot: forced, onLost }: Props) {
  const { scene, now, step, skip } = useDirector(state, connected)
  useEffect(() => {
    if (skips > 0) skip()
  }, [skips, skip])

  const silent = useSounds(scene, state)
  const [slow, setSlow] = useState(false)
  const chosen = state?.quality ?? 'auto'
  const quality = chosen === 'auto' ? (slow ? 'low' : 'high') : chosen
  const lobby = !state || state.phase === 'lobby'

  const answeringId =
    state?.phase === 'answering'
      ? (state.players.find((player) => player.name === state.answering)?.id ?? null)
      : null
  const event = scene.cue?.event
  // Na kogo patrzy kamera i reszta graczy.
  const starId = answeringId ?? (event?.kind === 'correct' && step.shot === 'winner' ? event.playerId : null)
  const star = placeOf(state, starId)
  const shot = forced ?? step.shot
  const onCrowd = shot === 'crowd'
  const banners = state?.players.filter((player) => player.thought).length ?? 0
  // W podglądzie przejazd zaczyna się w chwili wybrania ujęcia.
  const forcedAt = useMemo(() => performance.now() + 700, [forced])
  // Start chwilę po obrocie, żeby pierwszy transparent też dało się przeczytać.
  const view = onCrowd
    ? crowdShot(banners, forced ? forcedAt : startOf(scene.cue, step) + 1200, crowdMs(banners) - 1200)
    : shotFor(shot, star ?? placeOf(state, state?.players[0]?.id))
  const onPodium = state?.phase === 'podium'
  const show = event?.kind === 'podium' ? scene.cue : null
  // Po odświeżeniu strony i po pominięciu finał jest od razu cały gotowy.
  const finaleAt = useMemo(() => (show && show.at > 0 ? show.at : performance.now() - 60_000), [show, onPodium])
  const plan = onPodium ? podiumPlan(state.players.map((player) => player.place)) : []
  // Pulpity zamieniają się w podium, gdy kamera patrzy na zegar.
  const curtain = onPodium && now >= finaleAt + STRIKE_MS
  const drumroll = plan.find((block) => block.place === step.drum)
  const falls = Object.entries(scene.acts).filter(([, act]) => act.kind === 'fall')

  return (
    <div className="relative h-dvh overflow-hidden">
      <Stage
        quality={quality}
        shot={view}
        shakeAt={Math.max(-1e9, ...falls.map(([, act]) => act.at + HIT_MS))}
        screen={screenContent(state, step.screen === 'ranking')}
        progress={clockProgress(state)}
        grand={curtain}
        onLost={onLost}
        onSlow={() => setSlow(true)}
      >
        <Crowd mood={crowdMood(event?.kind, step.shot, state, onCrowd)} lit={onCrowd} quality={quality} />
        {state && <Banners players={bySeat(state)} up={onCrowd} />}
        <Mood target={drumroll ? { position: [drumroll.x, 0, PODIUM.z + 0.7], turn: 0, scale: 1 } : answeringId ? star : null} />
        {curtain && (
          <>
            <Finale players={state.players} startedAt={finaleAt} />
            <BalloonDrop startedAt={finaleAt} count={quality === 'high' ? 170 : 90} />
          </>
        )}
        {state && !curtain && <Players state={state} acts={scene.acts} now={now} starId={starId} />}
        <Effects
          cue={scene.cue}
          target={placeOf(state, event && 'playerId' in event ? event.playerId : null)}
          finale={
            onPodium
              ? {
                  at: finaleAt,
                  reveals: [...revealTimes(state.players)].map(([place, ms]) => {
                    const { x, height } = plan.find((block) => block.place === place)!
                    return { at: finaleAt + ms, x, height }
                  }),
                }
              : null
          }
          rockets={falls.flatMap(([id, act]) => {
            const target = placeOf(state, id)
            return target && now < act.at + HIT_MS ? [{ id, at: act.at, target }] : []
          })}
          quality={quality}
        />
      </Stage>
      {/* Gdy dużego ekranu nie widać, najważniejsze rzeczy są na pasku u dołu. */}
      {state && shot !== 'game' && !lobby && !onPodium && <Lower state={state} />}
      {join && state?.phase !== 'podium' && shot !== 'player' && shot !== 'winner' && !onCrowd && <JoinCard join={join} large={lobby} />}
      {silent && join && lobby && (
        <p className="absolute right-[2vh] bottom-[2vh] rounded-[1vh] bg-[#070d2b] px-[2vh] py-[1vh] text-[#fff8e7]" style={{ fontSize: '2.6vh' }}>
          Kliknij to okno, żeby włączyć dźwięki
        </p>
      )}
      {!connected && (
        <p
          role="status"
          className="absolute top-4 right-4 rounded-xl bg-[#e9a92f] px-5 py-2 text-3xl font-bold text-[#070d2b]"
        >
          Łączenie z serwerem…
        </p>
      )}
    </div>
  )
}

function crowdMood(event: string | undefined, step: ShotName, state: TvState | null, watched: boolean): CrowdMood {
  if (state?.phase === 'podium') return 'joy'
  const celebrating = step === 'winner' || step === 'crowd'
  if (event === 'reveal' && (celebrating || (watched && state?.answer))) return 'boo'
  if (celebrating || watched) return 'joy'
  return state?.running || (state?.phase === 'revealed' && state.musicOn) ? 'dance' : 'calm'
}

/** Kod QR nad sceną, w lewym górnym rogu. Wielkość zależy od okna, więc 4K niczego nie zmniejszy. */
function JoinCard({ join, large }: { join: JoinInfo; large: boolean }) {
  return (
    <aside
      className="absolute top-[2vh] left-[2vh] rounded-[1.4vh] bg-[#fff8e7] text-center text-[#070d2b]"
      style={{ width: large ? '40vh' : '15vh', padding: large ? '1.4vh' : '0.7vh' }}
    >
      <img src={join.qr} alt={`Kod QR do ${join.url}`} className="w-full" />
      {large && <p style={{ fontSize: '3.4vh', lineHeight: 1.1 }}>Zeskanuj telefonem albo wpisz</p>}
      <p className="font-extrabold" style={{ fontSize: large ? '4.6vh' : '1.85vh', lineHeight: 1.15 }}>
        {join.url.replace('http://', '')}
      </p>
    </aside>
  )
}
