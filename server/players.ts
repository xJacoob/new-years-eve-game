import type { Namespace } from 'socket.io'
import type { PhoneEvents, PhoneRequests } from '../shared/types.ts'
import { findByToken, joinByName, type Game, type Player } from './game.ts'
import { viewForPhone } from './views.ts'

/**
 * Obsługuje telefony: dołączanie, powroty, zgłoszenia i to, kto jest teraz połączony.
 * `onChange(true)` oznacza, że zmienił się też stan do zapisania na dysk.
 */
export function handlePhones(
  phones: Namespace<PhoneRequests, PhoneEvents>,
  game: Game,
  onChange: (save: boolean) => void,
) {
  const { state } = game
  // Jeden gracz może mieć przez chwilę dwa połączenia, np. przy odświeżaniu strony.
  // Dlatego trzymamy zbiór połączeń, a nie zwykłe tak/nie.
  const connections = new Map<string, Set<string>>()
  const isConnected = (playerId: string) => (connections.get(playerId)?.size ?? 0) > 0
  /** Co ostatnio wysłaliśmy każdemu graczowi. Bez zmian nie wysyłamy drugi raz. */
  const sent = new Map<string, string>()

  phones.on('connection', (socket) => {
    let playerId: string | null = null

    const attach = (player: Player) => {
      playerId = player.id
      const open = connections.get(player.id) ?? new Set()
      connections.set(player.id, open.add(socket.id))
      void socket.join(player.id) // pokój z wszystkimi połączeniami tego gracza
      socket.emit('state', viewForPhone(game, player))
    }

    // Telefon przy każdym połączeniu przedstawia się zapamiętanym kluczem.
    const returning = findByToken(state, socket.handshake.auth.token)
    if (returning) {
      attach(returning)
      onChange(false)
    } else {
      socket.emit('state', null)
    }

    socket.on('join', (name, reply) => {
      if (typeof reply !== 'function') return
      if (playerId && state.players.some((player) => player.id === playerId)) {
        return reply({ ok: false, error: 'Ten telefon jest już w grze.' })
      }

      const result = joinByName(state, name, isConnected)
      if (!result.ok) return reply(result)
      reply({ ok: true, token: result.player.token })
      attach(result.player)
      onChange(true)
    })

    socket.on('buzz', (songNumber) => {
      if (playerId && songNumber === game.songNumber && game.buzz(playerId)) onChange(true)
    })

    socket.on('setThought', (text) => {
      if (playerId && game.setThought(playerId, text)) onChange(true)
    })

    socket.on('disconnect', () => {
      if (!playerId) return
      connections.get(playerId)?.delete(socket.id)
      onChange(false)
    })
  })

  return {
    isConnected,
    /** Wysyła telefonom to, co się u nich zmieniło. */
    show() {
      // Gracze usunięci w panelu wracają na ekran z imieniem.
      for (const playerId of connections.keys()) {
        if (state.players.some((player) => player.id === playerId)) continue
        phones.to(playerId).emit('state', null)
        phones.in(playerId).socketsLeave(playerId)
        connections.delete(playerId)
        sent.delete(playerId)
      }
      for (const player of state.players) {
        const view = viewForPhone(game, player)
        const text = JSON.stringify(view)
        if (sent.get(player.id) === text) continue
        sent.set(player.id, text)
        phones.to(player.id).emit('state', view)
      }
    },
  }
}
