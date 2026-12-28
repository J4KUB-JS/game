import { expect, test } from 'vitest'
import { GAME_MS, START, STEP_MS, edge, step, sway, tips, worth, type Tray } from './logic.ts'

/** Gra jak człowiek: widzi tacę z opóźnieniem i poprawia palec kilkanaście razy na sekundę. */
function play(seed: number, difficulty: number, handicap: number, delayMs: number | null): Tray {
  const shake = sway(seed)
  const list = tips(seed)
  const seen: Tray[] = []
  let tray = START
  let push = { x: 0, y: 0 }
  while (tray.ms < GAME_MS) {
    seen.push(tray)
    if (delayMs !== null && tray.ms % 60 === 0) {
      const old = seen[Math.max(0, seen.length - 1 - delayMs / STEP_MS)]!
      const goal = list[old.tip]!
      const x = (goal.x - old.at.x) * 0.9 - old.v.x * 0.45
      const y = (goal.y - old.at.y) * 0.9 - old.v.y * 0.45
      const size = Math.max(1, Math.hypot(x, y))
      push = { x: x / size, y: y / size }
    }
    tray = step(tray, push, shake(tray.ms), list, difficulty, handicap)
  }
  return tray
}
const seeds = Array.from({ length: 60 }, (_, i) => i)
const mean = (difficulty: number, handicap: number, delay: number, what: (tray: Tray) => number) =>
  seeds.reduce((sum, seed) => sum + what(play(seed, difficulty, handicap, delay)), 0) / seeds.length

test('napiwki i kołysanie są te same dla wszystkich', () => {
  expect(tips(7)).toEqual(tips(7))
  expect(tips(7)).not.toEqual(tips(8))
  expect(sway(7)(1234)).toEqual(sway(7)(1234))
  for (const { x, y } of tips(3)) expect(Math.hypot(x, y)).toBeLessThan(0.75)
})

test('na trudności 1 zbiera się dużo i prawie nic nie spada, na 10 szkło leci co chwilę', () => {
  expect(mean(1, 0, 200, (t) => t.falls)).toBeLessThan(0.5)
  expect(mean(1, 0, 200, (t) => t.tip)).toBeGreaterThan(10)
  expect(mean(10, 0, 200, (t) => t.falls)).toBeGreaterThan(2)
  expect(mean(10, 0, 200, (t) => t.score)).toBeLessThan(mean(1, 0, 200, (t) => t.score) * 0.7)
})

test('lider ma mniejszą tacę i spada mu częściej', () => {
  expect(edge(1)).toBeLessThan(edge(0))
  expect(mean(7, 1, 200, (t) => t.falls)).toBeGreaterThan(mean(7, 0, 200, (t) => t.falls))
  for (const difficulty of [1, 4, 7, 10]) {
    expect(mean(difficulty, 1, 200, (t) => t.score)).toBeLessThan(mean(difficulty, 0, 200, (t) => t.score))
  }
})

test('szybszy napiwek, dłuższa seria i banknot są warte więcej', () => {
  expect(worth(0, 300, 0)).toBeGreaterThan(worth(0, 2000, 0))
  expect(worth(0, 300, 3)).toBeGreaterThan(worth(0, 300, 0))
  expect(worth(4, 300, 0)).toBe(worth(0, 300, 0) * 3)
})

test('upadek zabiera szkło na chwilę i kończy serię, ale nie zabiera punktów', () => {
  const list = tips(1)
  let tray: Tray = { ...START, streak: 4, score: 90, at: { x: 0.99, y: 0 }, v: { x: 3, y: 0 }, tip: 1 }
  tray = step(tray, { x: 1, y: 0 }, { x: 0, y: 0 }, list, 5, 0)
  tray = step(tray, { x: 1, y: 0 }, { x: 0, y: 0 }, list, 5, 0)
  expect(tray).toMatchObject({ falls: 1, streak: 0, score: 90 })
  expect(tray.down).toBeGreaterThan(0)
})
