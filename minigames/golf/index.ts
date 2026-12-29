import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'golf',
  name: 'Kufelgolf',
  rule: 'Wyceluj i puść. Kto wpadnie do kufla w najmniej uderzeń, wygrywa.',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
