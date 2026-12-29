import { describe, expect, test } from 'vitest'
import { folders } from '../minigames/index.ts'
import type { MinigamePlayer } from '../src/shared/minigame.ts'

const players: MinigamePlayer[] = [0, 1, 2, 3].map((i) => ({
  id: `p${i + 1}`,
  name: `Gracz ${i + 1}`,
  bg: '#1f3bff',
  ink: '#fff',
  team: i % 2,
}))

test('każda minigra ma własny id i nazwę', () => {
  expect(folders.length).toBeGreaterThan(0)
  expect(new Set(folders.map(({ game }) => game.name)).size).toBe(folders.length)
})

describe.each(folders)('kontrakt: $folder', ({ folder, game }) => {
  test('opis jest kompletny', () => {
    expect(game.id).toBe(folder)
    expect(game.name.length).toBeGreaterThan(0)
    expect(game.rule.length).toBeLessThanOrEqual(80)
    expect(game.layouts.length).toBeGreaterThan(0)
    expect(game.durationMs).toBeGreaterThanOrEqual(5_000)
    expect(game.durationMs).toBeLessThanOrEqual(60_000)
    expect(Boolean(game.server)).toBe(game.mode === 'shared')
  })

  test.runIf(game.server)('wspólna gra kończy się wynikiem, nawet gdy nikt nic nie robi', () => {
    const logic = game.server!
    for (const difficulty of [1, 10]) {
      let state = logic.init(players, difficulty, 1)
      for (let ms = 0; ms <= game.durationMs && !logic.scores(state); ms += 50) {
        state = logic.tick(state, 50)
        expect(JSON.parse(JSON.stringify(state))).toEqual(state)
      }
      expect(Object.keys(logic.scores(state) ?? {}).sort()).toEqual(players.map((p) => p.id))
    }
  })
})
