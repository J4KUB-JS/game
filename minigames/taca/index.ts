import type { Minigame } from '../../src/shared/minigame.ts'
import { View } from './View.tsx'

export default {
  id: 'taca',
  name: 'Taca',
  rule: 'Trzymaj palec i przechylaj tacę na boki, żeby szkło nie spadło.',
  layouts: ['ffa'],
  durationMs: 26_500,
  mode: 'local',
  View,
} satisfies Minigame
