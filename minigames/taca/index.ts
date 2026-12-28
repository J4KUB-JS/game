import type { Minigame } from '../../src/shared/minigame.ts'
import { View } from './View.tsx'

export default {
  id: 'taca',
  name: 'Taca',
  rule: 'Przechylaj tacę palcem: zbieraj szkłem napiwki i nie zrzuć go na podłogę.',
  layouts: ['ffa'],
  durationMs: 26_500,
  mode: 'local',
  View,
} satisfies Minigame
