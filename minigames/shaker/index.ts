import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'shaker',
  name: 'Gorący shaker',
  rule: 'Trzymaj i zbieraj punkty, ale pstryknij go dalej, zanim wybuchnie!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
