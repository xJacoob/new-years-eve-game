import type { Namespace, Socket } from 'socket.io'
import type { PhoneEvents, PhoneRequests } from '../shared/types.ts'
import { findByToken, joinByName, type GameState, type Player } from './game.ts'
import { viewForPlayer } from './views.ts'

type PhoneSocket = Socket<PhoneRequests, PhoneEvents>

/**
 * Obsługuje telefony: dołączanie, powroty i to, kto jest teraz połączony.
 * `onChange(true)` oznacza, że zmienił się też stan do zapisania na dysk.
 */
export function handlePhones(
  phones: Namespace<PhoneRequests, PhoneEvents>,
  state: GameState,
  onChange: (save: boolean) => void,
) {
  // Jeden gracz może mieć przez chwilę dwa połączenia, np. przy odświeżaniu strony.
  // Dlatego trzymamy zbiór połączeń, a nie zwykłe tak/nie.
  const connections = new Map<string, Set<string>>()
  const isConnected = (playerId: string) => (connections.get(playerId)?.size ?? 0) > 0

  phones.on('connection', (socket: PhoneSocket) => {
    let playerId: string | null = null

    const attach = (player: Player) => {
      playerId = player.id
      const open = connections.get(player.id) ?? new Set()
      connections.set(player.id, open.add(socket.id))
      socket.emit('me', viewForPlayer(player))
    }

    // Telefon przy każdym połączeniu przedstawia się zapamiętanym kluczem.
    const returning = findByToken(state, socket.handshake.auth.token)
    if (returning) {
      attach(returning)
      onChange(false)
    } else {
      socket.emit('me', null)
    }

    socket.on('join', (name, reply) => {
      if (typeof reply !== 'function') return
      if (playerId) return reply({ ok: false, error: 'Ten telefon jest już w grze.' })

      const result = joinByName(state, name, isConnected)
      if (!result.ok) return reply(result)
      reply({ ok: true, token: result.player.token })
      attach(result.player)
      onChange(true)
    })

    socket.on('disconnect', () => {
      if (!playerId) return
      connections.get(playerId)?.delete(socket.id)
      onChange(false)
    })
  })

  return { isConnected }
}
