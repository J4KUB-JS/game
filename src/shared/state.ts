import { schema, t, type SchemaType } from '@colyseus/schema'

export const Player = schema({
  name: t.string(),
  /** Miejsce na liście COLORS. */
  color: t.number(),
  /** Zamiast łyka dostaje zadanie. */
  noAlcohol: t.boolean(),
  /** Bieżące połączenie gracza. Puste, gdy telefon jest rozłączony; miejsce wtedy czeka. */
  sessionId: t.string(),
}, 'Player')
export type Player = SchemaType<typeof Player>

/**
 * Stan pokoju. Colyseus sam rozsyła zmiany do wszystkich telefonów.
 * Tuż po wejściu, zanim dojdzie pierwszy stan, `players` na telefonie jeszcze nie istnieje.
 */
export const GameState = schema({
  /** Klucz to stałe id gracza, to samo po powrocie do gry. */
  players: t.map(Player),
}, 'GameState')
export type GameState = SchemaType<typeof GameState>
