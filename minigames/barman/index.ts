import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'barman',
  name: 'Barman',
  rule: 'Barman puszcza kufle po barze, a reszta skacze na boki i unika.',
  layouts: ['1vRest'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
