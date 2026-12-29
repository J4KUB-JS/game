import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'lina',
  name: 'Przeciąganie liny',
  rule: 'Stukajcie parą, gdy obręcz trafi w koło. Razem ciągniecie mocniej.',
  layouts: ['2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
