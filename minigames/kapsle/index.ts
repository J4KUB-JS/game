import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, init, input, scores, tick, type State } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'kapsle',
  name: 'Kapsle',
  rule: 'Odciągnij swój kapsel jak procę i zepchnij innych ze stołu.',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server: {
    init,
    input: (state, playerId, shot) => input(state as State, playerId, shot),
    tick: (state, dtMs) => tick(state as State, dtMs),
    scores: (state) => scores(state as State),
  },
} satisfies Minigame
