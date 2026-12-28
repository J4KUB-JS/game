import type { Minigame } from '../../src/shared/minigame.ts'
import { View } from './View.tsx'

export default {
  id: 'nalej',
  name: 'Nalej do kreski',
  rule: 'Przytrzymaj ekran, żeby lać, i puść równo na kresce.',
  layouts: ['ffa', 'duel'],
  durationMs: 25_000,
  mode: 'local',
  View,
} satisfies Minigame
