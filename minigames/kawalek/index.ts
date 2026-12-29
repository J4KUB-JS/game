import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'kawalek',
  name: 'Kawałek na kufle',
  rule: 'Stukaj w pełne kufle i graj melodię. Puste omijaj, seria mnoży punkty!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
