import type { Namespace, Socket } from 'socket.io'
import type { HostEvents, HostRequests, PlayerReport } from '../shared/types.ts'
import type { Game } from './game.ts'
import { alreadyThere, editSong, setStart, type Library } from './library.ts'
import type { Playlists } from './playlist.ts'
import { getVideoId } from './songs.ts'
import type { lookUpSong } from './youtube.ts'

/**
 * Obsługuje panel prowadzącego. Steruje zawsze tylko jedno okno, to otwarte ostatnio.
 * Dwa okna grałyby muzykę podwójnie i przeczyłyby sobie w meldunkach.
 */
export function handleHost(
  hosts: Namespace<HostRequests, HostEvents>,
  game: Game,
  playlists: Playlists,
  library: Library,
  lookUp: typeof lookUpSong,
  { onChange, onPlaylistChange, onLibraryChange, onSkipAnimation }: {
    onChange: () => void
    onPlaylistChange: () => void
    onLibraryChange: () => void
    onSkipAnimation: () => void
  },
) {
  let active: Socket<HostRequests, HostEvents> | null = null

  hosts.on('connection', (socket) => {
    active?.emit('replaced')
    active?.disconnect()
    active = socket
    game.pause() // nowe okno jeszcze niczego nie odtwarza
    socket.emit('library', library.view())
    socket.emit('playlist', playlists.view())
    onChange()

    /** Wykonuje polecenie, jeśli przyszło z aktywnego okna, i odświeża ekrany po zmianie. */
    const act = (action: () => boolean) => {
      if (socket === active && action()) onChange()
    }
    const actOnPlaylist = (action: () => boolean) => {
      if (socket === active && action()) onPlaylistChange()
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

    socket.on('importLibrary', (text, reply) => {
      if (socket !== active || typeof reply !== 'function') return
      const report = library.import(text)
      if (report.ok) onLibraryChange()
      reply(report)
    })
    socket.on('editSong', (videoId, song, reply) => {
      if (socket !== active || typeof reply !== 'function') return
      const result = editSong({ library, playlists, game }, videoId, song)
      if (result.ok) {
        onLibraryChange()
        onPlaylistChange()
      }
      reply(result)
    })
    socket.on('setStartAt', (videoId, startAt, reply) => {
      if (socket !== active || typeof reply !== 'function') return
      const result = setStart({ library, playlists, game }, videoId, startAt)
      if (result.ok) {
        onLibraryChange()
        onPlaylistChange()
      }
      reply(result)
    })
    socket.on('lookUpSong', async (url, reply) => {
      if (socket !== active || typeof reply !== 'function') return
      const same = library.find(typeof url === 'string' ? getVideoId(url) : null)
      reply(same ? { ok: false, error: alreadyThere(same), manual: false } : await lookUp(url))
    })
    socket.on('addToLibrary', (song, reply) => {
      if (socket !== active || typeof reply !== 'function') return
      const result = library.addOwn(song)
      if (result.ok) onLibraryChange()
      reply(result)
    })
    socket.on('addSong', (videoId) =>
      actOnPlaylist(() => {
        const song = library.find(videoId)
        return !!song && playlists.add([song])
      }),
    )
    socket.on('addRandom', (category, count, reply) => {
      if (socket !== active || typeof reply !== 'function') return
      const added = playlists.addRandom(library.inCategory(category), count)
      if (added > 0) onPlaylistChange()
      reply(added)
    })
    socket.on('removeSong', (videoId) => actOnPlaylist(() => playlists.remove(videoId)))
    socket.on('moveSong', (videoId, to) => actOnPlaylist(() => playlists.move(videoId, to)))
    socket.on('shuffleSongs', () => actOnPlaylist(() => playlists.shuffle()))
    socket.on('clearPlaylist', () => actOnPlaylist(() => playlists.clear()))
    socket.on('undoPlaylist', () => actOnPlaylist(() => playlists.undo()))
    socket.on('savePlaylist', (name) => actOnPlaylist(() => playlists.save(name)))
    socket.on('loadPlaylist', (name) => actOnPlaylist(() => playlists.load(name)))
    socket.on('forgetPlaylist', (name) => actOnPlaylist(() => playlists.forget(name)))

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
