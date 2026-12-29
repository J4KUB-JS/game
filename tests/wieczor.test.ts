import { describe, expect, test } from 'vitest'
import { minigames } from '../minigames/index.ts'
import { drawGame, layoutsFor, settleBet, settleLayout } from '../src/shared/layouts.ts'
import type { Layout, Minigame } from '../src/shared/minigame.ts'
import { difficultyOf, STAKES } from '../src/shared/round.ts'
import { cleanSettings, DEFAULT_SETTINGS, getsTask, ROUND_CHOICES, wheelFor } from '../src/shared/settings.ts'

/** Rozgrywa sam los wieczoru: jaka gra i jaki układ w każdej rundzie. */
function evening(count: number, rounds: number, duels = true, games: Minigame[] = minigames) {
  const played: string[] = []
  const drawn: { id: string; layout: Layout }[] = []
  let sinceDuel = Infinity
  for (let i = 0; i < rounds; i++) {
    const draw = drawGame(games, count, { played, sinceDuel, duels })!
    if (draw.again) played.length = 0
    played.push(draw.game.id)
    sinceDuel = draw.layout === 'duel' ? 0 : sinceDuel + 1
    drawn.push({ id: draw.game.id, layout: draw.layout })
  }
  return drawn
}

describe('losowanie wieczoru', () => {
  test.each([2, 3, 4, 5, 8])('przy %i osobach gra wraca dopiero, gdy przejdą wszystkie', (count) => {
    const fits = minigames.filter((game) => layoutsFor(game, count).length).length
    for (let i = 0; i < 50; i++) {
      const ids = evening(count, fits).map(({ id }) => id)
      expect(new Set(ids).size).toBe(fits)
    }
  })

  test('po przejściu wszystkich gier ostatnia nie wraca od razu', () => {
    for (let i = 0; i < 100; i++) {
      const ids = evening(2, 40).map(({ id }) => id)
      expect(ids.filter((id, at) => id === ids[at - 1])).toEqual([])
    }
  })

  test.each([3, 4, 8])('przy %i osobach między pojedynkami są co najmniej trzy inne rundy', (count) => {
    let duels = 0
    for (let i = 0; i < 100; i++) {
      const at = evening(count, 18).flatMap(({ layout }, round) => (layout === 'duel' ? [round] : []))
      duels += at.length
      for (const [j, round] of at.entries()) if (j) expect(round - at[j - 1]!).toBeGreaterThanOrEqual(4)
    }
    expect(duels).toBeGreaterThan(0)
  })

  test('wyłączone pojedynki znikają od trzech osób, a we dwoje zostają', () => {
    for (let i = 0; i < 50; i++) {
      expect(evening(5, 18, false).some(({ layout }) => layout === 'duel')).toBe(false)
    }
    const only = minigames.filter((game) => game.id === 'rzut')
    expect(evening(2, 1, false, only)).toEqual([{ id: 'rzut', layout: 'duel' }])
  })

  test('„Druga w nocy” jest od trzech osób i nigdy w pojedynku', () => {
    const noc = minigames.find((game) => game.id === 'noc')!
    expect([2, 3, 8].map((count) => layoutsFor(noc, count))).toEqual([[], ['ffa'], ['ffa']])
  })
})

describe('ustawienia', () => {
  test('trudność dochodzi do 10 przy każdej liczbie gier', () => {
    for (const rounds of ROUND_CHOICES) expect([difficultyOf(1, rounds), difficultyOf(rounds, rounds)]).toEqual([1, 10])
  })

  test.each([['rising', 1, 10], ['easy', 1, 4], ['medium', 4, 7], ['hard', 7, 10]] as const)('poziom %s idzie od %i do %i', (level, from, to) => {
    for (const rounds of ROUND_CHOICES) {
      const all = Array.from({ length: rounds }, (_, i) => difficultyOf(i + 1, rounds, level))
      expect([all[0], all.at(-1)]).toEqual([from, to])
      expect(all).toEqual([...all].sort((a, b) => a - b))
    }
    expect(cleanSettings(DEFAULT_SETTINGS, { level }).level).toBe(level)
  })

  test('śmieci z telefonu niczego nie zmieniają', () => {
    for (const junk of [null, 7, 'x', {}, { rounds: 5, shots: 'dużo', duels: 1, breaks: null, level: 'boski' }]) {
      expect(cleanSettings(DEFAULT_SETTINGS, junk)).toEqual(DEFAULT_SETTINGS)
    }
    expect(cleanSettings(DEFAULT_SETTINGS, { rounds: 6, shots: 'none' })).toEqual({ ...DEFAULT_SETTINGS, rounds: 6, shots: 'none' })
  })

  test('kto dostaje zadanie zamiast szota', () => {
    const table = (['spaced', 'every', 'none'] as const).map((shots) =>
      [[false, false], [false, true], [true, false]].map(([noAlcohol, justDrank]) => getsTask(shots, noAlcohol!, justDrank!)))
    expect(table).toEqual([[false, true, true], [false, false, true], [true, true, true]])
  })

  test('bez szotów koło nie ma pola z szotem', () => {
    expect(new Set(wheelFor('none'))).toEqual(new Set(['task', 'give']))
    expect(new Set(wheelFor('spaced'))).toEqual(new Set(STAKES))
  })
})

test('nikt nie dostaje więcej niż jednego szota w rundzie', () => {
  const entries = [0, 1, 1].map((team, i) => ({ id: `p${i}`, team, score: i, noAlcohol: false }))
  for (const stake of STAKES) {
    for (const layout of ['ffa', '1vRest'] as const) {
      for (const scores of [[0, 1, 2], [5, 1, 2], [3, 3, 3]]) {
        const verdicts = settleLayout(layout, entries.map((entry, i) => ({ ...entry, score: scores[i]! })), stake)
        for (const { shots } of verdicts.values()) expect(shots).toBeLessThanOrEqual(1)
      }
    }
  }
  expect(settleBet(1, 0, false).shots).toBe(1)
})
