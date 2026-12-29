import type { Minigame } from '../../src/shared/minigame.ts'
import { View } from './View.tsx'

export default {
  id: 'zamowienie',
  name: 'Zamówienie',
  rule: 'Zapamiętaj zamówienie i podaj napoje w tej samej kolejności.',
  layouts: ['ffa', 'duel', '2v2'],
  durationMs: 35_000,
  mode: 'local',
  View,
} satisfies Minigame
