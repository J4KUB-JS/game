import type { Client } from '@colyseus/core'
import { FRAME_MAX_BYTES } from '../shared/config.ts'
import type { FrameMessage } from '../shared/messages.ts'
import type { GameState } from '../shared/state.ts'

interface Table {
  state: GameState
  clients: Iterable<Client>
}

/**
 * Podgląd gier `local`: kto kogo ogląda. Obrazy idą osobną wiadomością tylko do widzów danego gracza,
 * a w stanie pokoju jest samo `watched`, po którym telefon grającego wie, że ma je wysyłać.
 */
export class Podglad {
  /** Id widza → id oglądanego. */
  private watching = new Map<string, string>()
  /** Ostatni obraz każdego grającego, żeby nowy widz nie czekał na zmianę. */
  private last = new Map<string, string>()

  constructor(private table: Table, private isLocal: () => boolean) {}

  watch(client: Client, target: unknown) {
    const id = this.idOf(client)
    if (!id) return
    this.watching.delete(id)
    const { players } = this.table.state
    const viewer = players.get(id)!
    if (typeof target === 'string' && this.plays(target) && (!viewer.playing || viewer.done)) {
      this.watching.set(id, target)
      const frame = this.last.get(target)
      if (frame !== undefined) client.send('frame', { id: target, frame } satisfies FrameMessage)
    }
    this.mark()
  }

  frame(client: Client, frame: unknown) {
    const id = this.idOf(client)
    if (!id || !this.plays(id)) return
    if (typeof frame !== 'string' || Buffer.byteLength(frame) > FRAME_MAX_BYTES) return
    this.last.set(id, frame)
    for (const viewer of this.table.clients) {
      const viewerId = this.idOf(viewer)
      if (viewerId && this.watching.get(viewerId) === id) viewer.send('frame', { id, frame } satisfies FrameMessage)
    }
  }

  /** Telefon się rozłączył albo wszedł od nowa. Sam poprosi o podgląd jeszcze raz. */
  drop(id: string) {
    this.watching.delete(id)
    this.last.delete(id)
    this.mark()
  }

  /** Gracz oddał wynik, więc nie ma już czego oglądać. */
  stop(id: string) {
    for (const [viewer, target] of this.watching) if (target === id) this.watching.delete(viewer)
    this.drop(id)
  }

  clear() {
    this.watching.clear()
    this.last.clear()
    this.mark()
  }

  private plays(id: string) {
    const { phase, players } = this.table.state
    const player = players.get(id)
    return phase === 'play' && this.isLocal() && player?.playing === true && !player.done
  }

  private mark() {
    const targets = new Set(this.watching.values())
    for (const [id, player] of this.table.state.players) player.watched = targets.has(id)
  }

  private idOf(client: Client) {
    return [...this.table.state.players].find(([, player]) => player.sessionId === client.sessionId)?.[0]
  }
}
