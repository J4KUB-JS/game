import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'skrzynki',
  name: 'Nie dotykaj!',
  rule: 'Powoli wysuwaj skrzynki i odkładaj je na górę. Nie przewróć wieży!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
