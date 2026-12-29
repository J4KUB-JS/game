import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'taca',
  name: 'Taca',
  rule: 'Przechylaj tacę palcem: zbieraj szkłem napiwki i nie zrzuć go na podłogę.',
  layouts: ['ffa'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
