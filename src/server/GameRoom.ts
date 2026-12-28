import { randomInt } from 'node:crypto'
import { CloseCode, Room, ServerError, type Client } from '@colyseus/core'
import {
  CODE_LENGTH,
  CODE_LETTERS,
  COLORS,
  EMPTY_ROOM_MS,
  MAX_PLAYERS,
  Reason,
} from '../shared/config.ts'
import type { JoinOptions } from '../shared/messages.ts'
import { cleanName, uniqueName } from '../shared/names.ts'
import { GameState, Player } from '../shared/state.ts'

const CODES_IN_USE = 'game:codes'

/**
 * Miejsce przy stole należy do gracza, nie do połączenia. Kto straci połączenie, odświeży stronę
 * albo zamknie kartę, wchodzi drugi raz tym samym kluczem i dostaje swoje miejsce z powrotem.
 */
export class GameRoom extends Room<{ state: GameState }> {
  // Limit osób pilnuje onJoin. Tu jest zapas, bo wracający gracz przez chwilę ma dwa połączenia.
  maxClients = MAX_PLAYERS * 2
  // Zablokowane telefony całej ekipy nie mogą zamknąć pokoju, robi to dopiero closeWhenEmpty.
  autoDispose = false
  state = new GameState()

  /** Tajny klucz telefonu → id gracza. */
  private seats = new Map<string, string>()
  private nextPlayerId = 1
  private emptyTimer?: NodeJS.Timeout
  emptyRoomMs = EMPTY_ROOM_MS

  messages = {
    color: (client: Client, color: unknown) => {
      const player = this.playerOf(client)
      if (player && this.freeColors().includes(color as number)) player.color = color as number
    },
    noAlcohol: (client: Client, value: unknown) => {
      const player = this.playerOf(client)
      if (player && typeof value === 'boolean') player.noAlcohol = value
    },
  }

  async onCreate() {
    // Pokój przywracany po zmianie kodu w `npm run dev` ma już swój kod z czterech liter.
    if (this.roomId.length === CODE_LENGTH) await this.presence.sadd(CODES_IN_USE, this.roomId)
    else this.roomId = await this.reserveCode()
    this.closeWhenEmpty()
  }

  onJoin(client: Client, options?: Partial<JoinOptions>) {
    const key = options?.key
    if (typeof key !== 'string' || key.length < 16 || key.length > 64) {
      throw new ServerError(Reason.BAD_KEY, 'Brak klucza telefonu')
    }
    clearTimeout(this.emptyTimer)

    const known = this.state.players.get(this.seats.get(key) ?? '')
    if (known) {
      const previous = this.clients.find((c) => c.sessionId === known.sessionId)
      known.sessionId = client.sessionId
      previous?.leave(Reason.TAKEN_OVER)
      return
    }

    const name = cleanName(options?.name)
    try {
      if (!name) throw new ServerError(Reason.BAD_NAME, 'Brak imienia')
      if (this.state.players.size >= MAX_PLAYERS) {
        throw new ServerError(Reason.ROOM_FULL, 'Pokój jest pełny')
      }
    } catch (error) {
      this.closeWhenEmpty()
      throw error
    }

    const id = `p${this.nextPlayerId++}`
    this.seats.set(key, id)
    this.state.players.set(id, new Player().assign({
      name: uniqueName(name, [...this.state.players.values()].map((p) => p.name)),
      color: this.freeColors()[0]!,
      noAlcohol: options?.noAlcohol === true,
      sessionId: client.sessionId,
    }))
  }

  onLeave(client: Client, code?: number) {
    for (const [id, player] of this.state.players) {
      // Stare połączenie gracza, który już wrócił nowym, niczego nie zmienia.
      if (player.sessionId !== client.sessionId) continue
      if (code === CloseCode.CONSENTED) this.removePlayer(id)
      else player.sessionId = ''
    }
    this.closeWhenEmpty()
  }

  async onDispose() {
    clearTimeout(this.emptyTimer)
    await this.presence.srem(CODES_IN_USE, this.roomId)
  }

  // Tylko `npm run dev`: po zmianie kodu serwera pokój wraca razem z miejscami graczy.
  onCacheRoom() {
    return { seats: [...this.seats], nextPlayerId: this.nextPlayerId }
  }

  onRestoreRoom(cached: ReturnType<GameRoom['onCacheRoom']>) {
    this.seats = new Map(cached.seats)
    this.nextPlayerId = cached.nextPlayerId
  }

  private playerOf(client: Client) {
    return [...this.state.players.values()].find((p) => p.sessionId === client.sessionId)
  }

  private freeColors() {
    const taken = new Set([...this.state.players.values()].map((p) => p.color))
    return COLORS.map((_, i) => i).filter((i) => !taken.has(i))
  }

  private removePlayer(id: string) {
    this.state.players.delete(id)
    for (const [key, playerId] of this.seats) if (playerId === id) this.seats.delete(key)
  }

  private closeWhenEmpty() {
    clearTimeout(this.emptyTimer)
    const online = [...this.state.players.values()].some((p) => p.sessionId)
    if (!online) this.emptyTimer = setTimeout(() => this.disconnect(), this.emptyRoomMs)
  }

  private async reserveCode() {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
      if (await this.presence.sismember(CODES_IN_USE, code)) continue
      await this.presence.sadd(CODES_IN_USE, code)
      return code
    }
  }
}
