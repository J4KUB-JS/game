import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'korki',
  name: 'Korki',
  rule: 'Rysuj palcem drogi z domów do sklepów w tym samym kolorze.',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
