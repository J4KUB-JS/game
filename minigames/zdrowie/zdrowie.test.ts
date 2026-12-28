import { expect, test } from 'vitest'
import game from './index.ts'
import { MAX_WINDOW_MS, PENALTY, SIGNAL, TOASTS, plan, total, windowMs, wordAt } from './logic.ts'

const seeds = Array.from({ length: 300 }, (_, i) => i)

test('sygnały są w tych samych chwilach dla wszystkich, także dla lidera', () => {
  const signals = (seed: number, handicap: number) => plan(seed, 5, handicap).map((t) => t.signal)
  expect(plan(7, 5, 0)).toEqual(plan(7, 5, 0))
  expect(signals(7, 0)).not.toEqual(signals(8, 0))
  for (const seed of seeds) expect(signals(seed, 1)).toEqual(signals(seed, 0))
})

test('cała gra mieści się w czasie minigry', () => {
  for (const seed of seeds) {
    const toasts = plan(seed, 10, 1)
    expect(toasts).toHaveLength(TOASTS)
    expect(toasts.at(-1)!.end).toBeLessThan(game.durationMs)
  }
})

test('zmyłka znika przed sygnałem i nigdy nie jest sygnałem', () => {
  for (const seed of seeds) {
    for (const toast of plan(seed, 10, 1)) {
      expect(wordAt(toast, toast.signal - 1, 500)).toBeNull()
      for (const { at, word } of toast.decoys) {
        expect(at).toBeGreaterThan(toast.start)
        expect(word).not.toBe(SIGNAL)
        expect(wordAt(toast, at, 500)).toBe(word)
      }
      expect(wordAt(toast, toast.signal, 500)).toBe(SIGNAL)
      expect(wordAt(toast, toast.signal + 500, 500)).toBeNull()
    }
  }
})

test('trudność i utrudnienie lidera dokładają zmyłek i skracają czas', () => {
  const decoys = (difficulty: number, handicap: number) =>
    seeds.flatMap((seed) => plan(seed, difficulty, handicap)).reduce((sum, t) => sum + t.decoys.length, 0)
  expect(decoys(1, 0)).toBe(0)
  expect(decoys(10, 0)).toBeGreaterThan(decoys(5, 0))
  expect(decoys(5, 1)).toBeGreaterThan(decoys(5, 0))
  expect(windowMs(1, 0)).toBe(MAX_WINDOW_MS)
  expect(windowMs(5, 1)).toBeLessThan(windowMs(5, 0))
  // Na granicy ludzkiej reakcji, ale jeszcze nie poniżej.
  expect(windowMs(10, 1)).toBeGreaterThan(400)
})

test('falstart jest gorszy od najwolniejszej reakcji', () => {
  expect(PENALTY).toBeGreaterThan(MAX_WINDOW_MS)
  expect(total([300, 300, 300])).toBeGreaterThan(total([300, 300, PENALTY]))
})
