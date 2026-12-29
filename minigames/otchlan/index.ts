import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'otchlan',
  name: 'Otchłań',
  rule: 'Trzymaj palec, żeby patrzeć w głąb. Puść, zanim oko mrugnie!',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
