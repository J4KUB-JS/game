import type { Minigame } from '../../src/shared/minigame.ts'
import { View } from './View.tsx'

export default {
  id: 'taca',
  name: 'Taca',
  rule: 'Trzymaj palec i przechylaj tacę na boki, żeby szkło nie spadło.',
  layouts: ['ffa'],
  durationMs: 24_000,
  mode: 'local',
  View,
} satisfies Minigame
