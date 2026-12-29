import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'butelki',
  name: 'Wstrząśnięte',
  rule: 'Stawiaj butelki, oblewaj innych pianą i sam uciekaj przed wybuchem.',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
