import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'golf',
  name: 'Kufelgolf',
  rule: 'Przeciągnij, wyceluj i puść. Kto pierwszy wpadnie do kufla, wygrywa.',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
