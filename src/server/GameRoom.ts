import { Room, type Client } from '@colyseus/core'
import { MAX_PLAYERS } from '../shared/config.ts'
import { GameState, Player } from '../shared/state.ts'

export class GameRoom extends Room<{ state: GameState }> {
  maxClients = MAX_PLAYERS
  state = new GameState()

  onJoin(client: Client) {
    this.state.players.set(client.sessionId, new Player())
  }

  onLeave(client: Client) {
    this.state.players.delete(client.sessionId)
  }
}
