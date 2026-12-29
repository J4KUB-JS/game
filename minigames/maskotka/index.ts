import type { Minigame } from '../../src/shared/minigame.ts'
import { init, input, scores, tick, type State } from './logic.ts'
import { DURATION_MS } from './logika.ts'
import { View } from './View.tsx'

export default {
  id: 'maskotka',
  name: 'Maskotka',
  rule: 'Zapamiętaj pluszaka i wydziergaj takiego samego, przesuwając palec na boki.',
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
