import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS, server } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'szabla',
  name: 'Szable w dłoń!',
  rule: 'Ścinaj szablą korki z butelek. Nie tłucz brzuchów i nie ruszaj mleka!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'shared',
  View,
  server,
} satisfies Minigame
