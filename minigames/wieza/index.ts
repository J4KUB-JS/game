import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'wieza',
  name: 'Wieża z kufli',
  rule: 'Stuknij, żeby upuścić kufel równo na wieżę.',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
