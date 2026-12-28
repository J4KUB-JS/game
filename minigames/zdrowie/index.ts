import type { Minigame } from '../../src/shared/minigame.ts'
import { View } from './View.tsx'

export default {
  id: 'zdrowie',
  name: 'Na zdrowie!',
  rule: 'Stuknij, gdy zobaczysz „Na zdrowie!”. Na inne toasty nie reaguj.',
  layouts: ['ffa', 'duel'],
  durationMs: 26_000,
  mode: 'local',
  View,
} satisfies Minigame
