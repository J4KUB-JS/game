import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'klient',
  name: 'Ostatni klient',
  rule: 'Stukaj, żeby bić. Przesuń palcem w bok, żeby uciec. Pilnuj kondycji!',
  layouts: ['ffa', 'duel'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
