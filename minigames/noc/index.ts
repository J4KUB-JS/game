import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, init, input, scores, tick, type State } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'noc',
  name: 'Druga w nocy',
  rule: 'Bzdura czy prawda? Potem zgadnij, co myśli reszta stołu.',
  layouts: ['ffa'],
  // We dwoje „reszta stołu” to jedna osoba i nie ma czego zgadywać.
  minPlayers: 3,
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server: {
    init,
    input: (state, playerId, move) => input(state as State, playerId, move),
    tick: (state, dtMs) => tick(state as State, dtMs),
    scores: (state) => scores(state as State),
  },
} satisfies Minigame
