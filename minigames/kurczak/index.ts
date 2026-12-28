import type { Minigame } from '../../src/shared/minigame.ts'
import { DURATION_MS } from './logic.ts'
import { View } from './View.tsx'

export default {
  id: 'kurczak',
  name: 'Kurczak na jezdni',
  rule: 'Stuknij, żeby skoczyć, przesuń, żeby uskoczyć. Zajdź jak najdalej!',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: DURATION_MS,
  mode: 'local',
  View,
} satisfies Minigame
