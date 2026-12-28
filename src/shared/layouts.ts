import { COLORS } from './config.ts'
import type { MinigamePlayer } from './minigame.ts'

interface Seat {
  name: string
  color: number
  playing: boolean
}

/** Gracze tej rundy w postaci z kontraktu minigry. Tak samo liczy to serwer i telefon. */
export function roundPlayers(players: Iterable<[string, Seat]>): MinigamePlayer[] {
  return [...players]
    .filter(([, player]) => player.playing)
    .map(([id, { name, color }], team) => {
      const { bg, ink } = COLORS[color]!
      return { id, name, bg, ink, team }
    })
}
