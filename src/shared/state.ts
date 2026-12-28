import { schema, t, type SchemaType } from '@colyseus/schema'

export const Player = schema({
  connected: t.boolean().default(true),
}, 'Player')
export type Player = SchemaType<typeof Player>

/** Stan pokoju. Colyseus sam rozsyła zmiany do wszystkich telefonów. */
export const GameState = schema({
  players: t.map(Player),
}, 'GameState')
export type GameState = SchemaType<typeof GameState>

/** Tuż po wejściu, zanim dojdzie pierwszy stan z serwera, `players` jeszcze nie istnieje. */
export const playerCount = (state: Partial<GameState>): number | undefined => state.players?.size
