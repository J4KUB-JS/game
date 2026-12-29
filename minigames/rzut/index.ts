import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'rzut',
  name: 'Rzut do kubka',
  rule: 'Pstryknij piłeczkę palcem w górę, prosto do kubka. Masz pięć rzutów.',
  layouts: ['duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
