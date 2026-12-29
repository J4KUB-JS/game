import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, init, input, scores, tick } from './logic.ts'
import type { State } from './typy.ts'
import { View } from './View.tsx'

export default {
  id: 'wozkowisko',
  name: 'Wózkowisko',
  rule: 'Przesuwaj kciuk, driftuj w zakrętach i dojedź wózkiem przed resztą.',
  layouts: ['ffa', 'duel'],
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
