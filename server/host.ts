import type { Namespace, Socket } from 'socket.io'
import type { HostEvents, HostRequests, PlayerReport } from '../shared/types.ts'
import type { Game } from './game.ts'

/**
 * Obsługuje panel prowadzącego. Steruje zawsze tylko jedno okno, to otwarte ostatnio.
 * Dwa okna grałyby muzykę podwójnie i przeczyłyby sobie w meldunkach.
 */
export function handleHost(
  hosts: Namespace<HostRequests, HostEvents>,
  game: Game,
  onChange: () => void,
  onSkipAnimation: () => void,
) {
  let active: Socket<HostRequests, HostEvents> | null = null

  hosts.on('connection', (socket) => {
    active?.emit('replaced')
    active?.disconnect()
    active = socket
    game.pause() // nowe okno jeszcze niczego nie odtwarza
    onChange()

    /** Wykonuje polecenie, jeśli przyszło z aktywnego okna, i odświeża ekrany po zmianie. */
    const act = (action: () => boolean) => {
      if (socket === active && action()) onChange()
    }

    socket.on('start', () => act(() => game.start()))
    socket.on('play', () => act(() => game.play()))
    socket.on('pause', () => act(() => game.pause()))
    socket.on('report', (report) => act(() => isReport(report) && game.report(report)))

    socket.on('pick', (playerId) => act(() => game.buzz(playerId)))
    socket.on('correct', () => act(() => game.correct()))
    socket.on('wrong', () => act(() => game.wrong()))
    socket.on('reveal', () => act(() => game.reveal()))
    socket.on('undo', () => act(() => game.undo()))
    socket.on('next', () => act(() => game.next()))
    socket.on('previous', () => act(() => game.previous()))
    socket.on('finish', () => act(() => game.finish()))
    socket.on('resume', () => act(() => game.resume()))
    socket.on('adjust', (playerId, points) => act(() => game.adjust(playerId, points)))
    socket.on('removePlayer', (playerId) => act(() => game.removePlayer(playerId)))
    socket.on('hideThought', (playerId, hidden) => act(() => game.hideThought(playerId, hidden)))
    socket.on('newGame', (keepPlayers) => act(() => game.reset(keepPlayers === true)))

    socket.on('setTvQuality', (quality) => act(() => game.setTvQuality(quality)))
    socket.on('setTvSound', (on) => act(() => game.setTvSound(on)))

    socket.on('skipAnimation', () => {
      if (socket === active) onSkipAnimation()
    })

    socket.on('getSongs', (reply) => {
      if (typeof reply !== 'function') return
      reply(game.songs.map((song, index) => ({ ...song, number: index + 1 })))
    })

    socket.on('disconnect', () => {
      if (socket !== active) return
      active = null
      if (game.pause()) onChange()
    })
  })
}

const isReport = (report: PlayerReport | undefined) =>
  typeof report?.videoId === 'string' &&
  typeof report.playing === 'boolean' &&
  Number.isFinite(report.position) &&
  report.position >= 0
