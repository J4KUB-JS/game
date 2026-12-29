import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'odlot',
  name: 'Odlot',
  rule: 'Trzymaj palec i leć w górę, puść i spadaj. Zbieraj kapsle, omijaj neony!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
