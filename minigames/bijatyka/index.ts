import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, init, input, scores, tick, type TState } from './turniej.ts'
import { View } from './View.tsx'

export default {
  id: 'bijatyka',
  name: 'Bijatyka',
  rule: 'Obróć telefon bokiem! Składaj combo z przycisków i wygraj trzy walki.',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server: {
    init,
    input: (state, playerId, move) => input(state as TState, playerId, move),
    tick: (state, dtMs) => tick(state as TState, dtMs),
    scores: (state) => scores(state as TState),
  },
} satisfies Minigame
