import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'gorki',
  name: 'Pod górkę',
  rule: 'W locie gaz unosi przód, a hamulec go opuszcza. Ląduj na kołach.',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
