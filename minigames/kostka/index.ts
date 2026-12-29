import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'kostka',
  name: 'Szalona kostka',
  rule: 'Stuknij i skacz nad kolcami. Wywrotka to start od zera, liczy się rekord!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
