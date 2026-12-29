import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'skrzynki',
  name: 'Nie dotykaj!',
  rule: 'Po kolei wysuwajcie skrzynki i kładźcie na górę. Kto przewróci, przegrywa.',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
