import { expect, test } from 'vitest'
import { minigames } from '../minigames/index.ts'
import { AUTHORS } from '../src/shared/autorzy.ts'

test('każda minigra ma podpisanego autora (src/shared/autorzy.ts)', () => {
  expect(minigames.filter((game) => !AUTHORS[game.id]).map((game) => game.id)).toEqual([])
})
