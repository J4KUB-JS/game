import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'zdrowie',
  name: 'Na zdrowie!',
  rule: 'Stuknij ekran, gdy kufle się spotkają. Kto się pospieszy, ten rozleje!',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
