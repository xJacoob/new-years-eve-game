import { useEffect, useState } from 'react'
import type { Socket } from 'socket.io-client'
import type { HostEvents, HostPlayer, HostRequests, HostState, LibraryCategory, Phase, PlaylistView, TvQuality } from '../../../shared/types.ts'
import { Button, SmallButton } from '../Button.tsx'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { Library } from '../Library.tsx'
import { LinkCheck } from '../LinkCheck.tsx'
import { PlayerEditor } from '../PlayerEditor.tsx'
import { PlayerList } from '../PlayerList.tsx'
import { Playlist } from '../Playlist.tsx'
import { useSocket } from '../useSocket.ts'
import { useMusic } from '../youtube/useMusic.ts'

export function Host() {
  const { socket, connected } = useSocket<HostEvents, HostRequests>('/host')
  const [state, setState] = useState<HostState | null>(null)
  const [playlist, setPlaylist] = useState<PlaylistView | null>(null)
  const [library, setLibrary] = useState<LibraryCategory[]>([])
  const [replaced, setReplaced] = useState(false)

  useEffect(() => {
    const onReplaced = () => setReplaced(true)
    socket.on('state', setState)
    socket.on('playlist', setPlaylist)
    socket.on('library', setLibrary)
    socket.on('replaced', onReplaced)
    return () => {
      socket.off('state', setState)
      socket.off('playlist', setPlaylist)
      socket.off('library', setLibrary)
      socket.off('replaced', onReplaced)
    }
  }, [socket])

  const [checking, setChecking] = useState(false)

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-4">
      <header className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Panel prowadzącego</h1>
        {!replaced && <ConnectionBadge connected={connected} />}
      </header>

      {replaced && (
        <Warning title="Panel jest otwarty w innym oknie">
          <p>Steruje tylko jedno okno naraz.</p>
          <Button
            onClick={() => {
              setReplaced(false)
              socket.connect()
            }}
          >
            Steruj z tego okna
          </Button>
        </Warning>
      )}

      {state && state.problems.length > 0 && (
        <Warning title="Do poprawy w songs.ts">
          <ul className="list-disc pl-5">
            {state.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Warning>
      )}

      {checking ? (
        <LinkCheck
          disabled={!connected}
          getSongs={() => socket.timeout(5000).emitWithAck('getSongs')}
          onClose={() => setChecking(false)}
        />
      ) : (
        <>
          <GamePanel
            socket={socket}
            state={state}
            connected={connected}
            onCheckLinks={() => {
              socket.emit('pause')
              setChecking(true)
            }}
          />
          {playlist && state && (
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <Library
                socket={socket}
                categories={library}
                playlist={playlist.songs}
                mayListen={connected && BETWEEN_ROUNDS.includes(state.phase) && !state.musicOn}
                disabled={!connected}
              />
              <Playlist
                socket={socket}
                playlist={playlist}
                locked={state.lockedSongs}
                disabled={!connected}
              />
            </div>
          )}
        </>
      )}
    </main>
  )
}

const QUALITIES: [TvQuality, string][] = [
  ['auto', 'Automatyczna'],
  ['high', 'Wysoka'],
  ['low', 'Niska'],
]

/** Fazy, w których nie trwa żadna runda, więc można sprawdzać linki i odsłuchiwać. */
const BETWEEN_ROUNDS: Phase[] = ['lobby', 'ready', 'revealed', 'podium']

function GamePanel(props: {
  socket: Socket<HostEvents, HostRequests>
  state: HostState | null
  connected: boolean
  onCheckLinks: () => void
}) {
  const { socket, state, connected } = props
  const music = useMusic({
    song: state?.song ?? null,
    waiting: state?.phase === 'ready',
    // Bez serwera nikt nie może się zgłosić, więc muzyka też staje.
    musicOn: connected && !!state?.musicOn,
    mayPlay: connected && !!state && !['lobby', 'answering', 'podium'].includes(state.phase),
    onPlay: () => socket.emit('play'),
    onPause: () => socket.emit('pause'),
    // volatile: meldunku, który nie mógł wyjść od razu, nie wysyłamy z opóźnieniem.
    onReport: (report) => socket.volatile.emit('report', report),
  })

  const playing = !!state?.musicOn
  const inLobby = !state || state.phase === 'lobby'
  const answering = state?.phase === 'answering'
  const onPodium = state?.phase === 'podium'
  const [edited, setEdited] = useState<string | null>(null)
  const everyoneLocked =
    state?.phase === 'playing' && state.players.length > 0 && state.players.every((p) => p.locked)

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <section className="flex min-w-0 flex-col gap-3">
        {inLobby ? (
          <div>
            <p className="text-lg">Poczekalnia. Piosenki na liście: {state?.songCount ?? '…'}</p>
            <p className="text-soft">Gdy wszyscy dołączą, rozpocznij grę.</p>
          </div>
        ) : (
          <div>
            <h2 className="text-3xl leading-tight font-extrabold break-words">{state.song?.title}</h2>
            <p className="text-xl leading-tight">
              {state.song?.artist}
              <span className="text-soft">
                {' '}
                (piosenka {state.songNumber}/{state.songCount})
              </span>
            </p>
          </div>
        )}

        {/* Na odtwarzaczu nic nie może leżeć. Tego wymaga YouTube. */}
        <div
          ref={music.container}
          className="aspect-video min-h-[270px] w-full max-w-[33rem] bg-black"
        />

        {music.error && <Warning title={music.error} />}
        {music.hint && !music.error && (
          <Warning
            title={
              music.hint === 'blocked'
                ? 'Przeglądarka zablokowała dźwięk'
                : 'Muzyka jeszcze nie ruszyła'
            }
          >
            <p>
              {music.hint === 'stuck' && 'Może trwa reklama albo film się ładuje. Jeśli nie: '}
              Kliknij odtwarzanie w samym odtwarzaczu. W Safari ustaw też na stałe: Safari →
              Ustawienia → Witryny → Autoodtwarzanie → localhost → Zezwalaj na całe
              autoodtwarzanie.
            </p>
          </Warning>
        )}

        {inLobby ? (
          <Button
            primary
            disabled={!connected || !state?.songCount}
            onClick={() => socket.emit('start')}
          >
            Rozpocznij grę
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              primary
              disabled={!connected || !music.ready || answering || onPodium}
              onClick={() => {
                if (!playing) music.playNow()
                socket.emit(playing ? 'pause' : 'play')
              }}
            >
              {playing ? 'Stop' : 'Start'}
            </Button>
            {[-10, -5, 5, 10].map((seconds) => (
              <Button
                key={seconds}
                disabled={!connected || !music.ready || onPodium}
                onClick={() => music.seekBy(seconds)}
              >
                {seconds > 0 ? '+' : '−'}
                {Math.abs(seconds)} s
              </Button>
            ))}
            <span className="w-4" />
            <Button
              disabled={!connected || answering || onPodium || state.songNumber <= 1}
              onClick={() => socket.emit('previous')}
            >
              ← Poprzednia
            </Button>
            <Button
              disabled={
                !connected || answering || onPodium || state.songNumber >= state.songCount
              }
              onClick={() => socket.emit('next')}
            >
              Następna →
            </Button>
          </div>
        )}

        {onPodium && (
          <div className="flex flex-col items-start gap-3 rounded-lg bg-panel p-4">
            <p className="text-2xl font-bold">Koniec gry. Podium jest na telewizorze</p>
            <Button disabled={!connected} onClick={() => socket.emit('resume')}>
              Wróć do piosenek
            </Button>
          </div>
        )}

        {!inLobby && !onPodium && (
          <div className="flex flex-col gap-3 rounded-lg bg-panel p-4">
            <p className="text-2xl font-bold" aria-live="polite">
              {describe(state)}
            </p>
            {everyoneLocked && (
              <p className="text-bulb">Wszyscy są zablokowani. Możesz pokazać odpowiedź.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                primary
                disabled={!connected || !answering}
                onClick={() => {
                  music.playNow()
                  socket.emit('correct')
                }}
              >
                Dobrze
              </Button>
              <Button
                danger
                disabled={!connected || !answering}
                onClick={() => {
                  music.playNow()
                  socket.emit('wrong')
                }}
              >
                Źle
              </Button>
              <Button
                disabled={!connected || !['playing', 'paused'].includes(state.phase)}
                onClick={() => socket.emit('reveal')}
              >
                Pokaż odpowiedź
              </Button>
              <Button disabled={!connected || !state.undo} onClick={() => socket.emit('undo')}>
                Cofnij ostatnią decyzję
                {state.undo &&
                  ` (${state.undo.kind === 'correct' ? 'Dobrze' : 'Źle'}: ${state.undo.name})`}
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-start gap-2">
          {!inLobby && (
            <Button disabled={!connected} onClick={() => socket.emit('skipAnimation')}>
              Pomiń animację
            </Button>
          )}
          {!inLobby && !onPodium && (
            <Button
              // Po ostatniej piosence to jest następny krok, więc się wyróżnia.
              primary={state.phase === 'revealed' && state.songNumber === state.songCount}
              disabled={!connected || answering}
              onClick={() => socket.emit('finish')}
            >
              Zakończ i pokaż podium
            </Button>
          )}
          <Button
            disabled={!connected || !state || !BETWEEN_ROUNDS.includes(state.phase)}
            onClick={props.onCheckLinks}
          >
            Sprawdź linki
          </Button>
          <NewGame
            disabled={!connected}
            onConfirm={(keepPlayers) => {
              setEdited(null)
              socket.emit('newGame', keepPlayers)
            }}
          />
        </div>

        <div className="flex flex-wrap gap-x-10 gap-y-4 border-t border-line pt-4">
          <fieldset disabled={!connected} className="flex flex-wrap items-center gap-2">
            <legend className="mb-2 text-lg font-bold">Jakość obrazu na telewizorze</legend>
            {QUALITIES.map(([quality, label]) => (
              <SmallButton
                key={quality}
                aria-pressed={state?.quality === quality}
                onClick={() => socket.emit('setTvQuality', quality)}
              >
                {label}
              </SmallButton>
            ))}
          </fieldset>
          <fieldset disabled={!connected} className="flex flex-wrap items-center gap-2">
            <legend className="mb-2 text-lg font-bold">Dźwięki telewizora</legend>
            {[true, false].map((on) => (
              <SmallButton
                key={String(on)}
                aria-pressed={state?.sound === on}
                onClick={() => socket.emit('setTvSound', on)}
              >
                {on ? 'Włączone' : 'Wyłączone'}
              </SmallButton>
            ))}
            <p className="w-full text-soft">
              Fanfary, wybuchy i brawa. Żeby zagrały, kliknij raz w oknie telewizora.
            </p>
          </fieldset>
        </div>
      </section>

      <aside className="flex min-w-0 flex-col gap-4">
        {!inLobby && !onPodium && (
          <div className="rounded-lg bg-panel p-4">
            <p className="text-5xl font-bold tabular-nums">{state.points} pkt</p>
            <p className="text-soft tabular-nums">
              {state.seconds} s grania · {state.running ? 'punkty spadają' : 'punkty stoją'}
            </p>
          </div>
        )}
        <h2 className="text-xl font-bold">Gracze ({state?.players.length ?? 0})</h2>
        {!inLobby && !onPodium && (
          <p className="text-soft">
            Komuś nie działa telefon? Gdy muzyka gra, kliknij przy nim „Odpowiada”.
          </p>
        )}
        <PlayerList
          players={state?.players ?? []}
          answering={state?.answering}
          ranked={!inLobby}
          action={(player) => (
            <span className="flex w-full gap-2">
              {!inLobby && !onPodium && (
                <SmallButton
                  disabled={!connected || !state.running || player.locked}
                  onClick={() => socket.emit('pick', player.id)}
                >
                  Odpowiada
                </SmallButton>
              )}
              <SmallButton
                aria-expanded={edited === player.id}
                onClick={() => setEdited(edited === player.id ? null : player.id)}
              >
                {edited === player.id ? 'Zamknij' : 'Popraw'}
              </SmallButton>
            </span>
          )}
          details={(player) => (
            <>
              <Thought
                player={player}
                disabled={!connected}
                onHide={(hidden) => socket.emit('hideThought', player.id, hidden)}
              />
              {edited === player.id && (
                <PlayerEditor
                  player={player}
                  disabled={!connected}
                  onAdjust={(points) => {
                    socket.emit('adjust', player.id, points)
                    setEdited(null)
                  }}
                  onRemove={() => {
                    socket.emit('removePlayer', player.id)
                    setEdited(null)
                  }}
                />
              )}
            </>
          )}
        />
      </aside>
    </div>
  )
}

/** Zdanie gracza z transparentu i przycisk, który zdejmuje je z telewizora. */
function Thought(props: { player: HostPlayer; disabled: boolean; onHide: (hidden: boolean) => void }) {
  const { thought, hiddenThought, name } = props.player
  if (!thought && !hiddenThought) return null
  return (
    <span className="flex w-full items-center gap-2 text-base">
      <span className={`min-w-0 flex-1 break-words ${thought ? '' : 'text-soft line-through'}`}>
        „{thought ?? hiddenThought}”
      </span>
      <SmallButton
        disabled={props.disabled}
        aria-label={`${thought ? 'Ukryj' : 'Pokaż'} zdanie: ${name}`}
        onClick={() => props.onHide(!!thought)}
      >
        {thought ? 'Ukryj' : 'Pokaż'}
      </SmallButton>
    </span>
  )
}

function describe({ phase, answering, points, answer, running }: HostState) {
  switch (phase) {
    case 'ready':
      return 'Piosenka czeka na start'
    case 'paused':
      return 'Pauza'
    case 'answering':
      return `Odpowiada ${answering}. Gra o ${points} pkt`
    case 'revealed':
      return answer?.winner
        ? `Dobra odpowiedź. ${answer.winner}: +${answer.points} pkt`
        : 'Odpowiedź odsłonięta, nikt nie dostał punktów'
    default:
      return running ? 'Muzyka gra, czekamy na zgłoszenie' : 'Wczytywanie muzyki…'
  }
}

/** Pyta w panelu, a nie w okienku na wierzchu, żeby nie zasłonić odtwarzacza. */
function NewGame(props: { disabled: boolean; onConfirm: (keepPlayers: boolean) => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <Button disabled={props.disabled} onClick={() => setAsking(true)}>
        Nowa gra
      </Button>
    )
  }
  const confirm = (keepPlayers: boolean) => {
    setAsking(false)
    props.onConfirm(keepPlayers)
  }
  return (
    <Warning title="Zacząć od nowa? Punkty i postęp piosenek zostaną skasowane">
      <div className="flex flex-wrap gap-2">
        <Button danger disabled={props.disabled} onClick={() => confirm(true)}>
          Wyzeruj, zostaw graczy
        </Button>
        <Button danger disabled={props.disabled} onClick={() => confirm(false)}>
          Usuń też graczy
        </Button>
        <Button onClick={() => setAsking(false)}>Anuluj</Button>
      </div>
    </Warning>
  )
}

function Warning({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-gold p-4">
      <h2 className="font-bold text-bulb">{title}</h2>
      {children}
    </section>
  )
}
