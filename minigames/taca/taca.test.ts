import { expect, test } from 'vitest'
import { GAME_MS, START, STEP_MS, edge, points, step, wobble, type Tray } from './logic.ts'

/** Gra jak człowiek: widzi tacę z opóźnieniem i porusza palcem kilka razy na sekundę. */
function play(seed: number, difficulty: number, handicap: number, delayMs: number | null): Tray {
  const shake = wobble(seed)
  const seen: Tray[] = []
  let tray = START
  let push = 0
  while (!tray.fallen && tray.ms < GAME_MS) {
    seen.push(tray)
    if (delayMs !== null && tray.ms % 100 === 0) {
      const old = seen[Math.max(0, seen.length - 1 - delayMs / STEP_MS)]!
      push = Math.max(-1, Math.min(1, -(old.x * 1.3 + old.v * 0.9)))
    }
    tray = step(tray, push, shake(tray.ms), difficulty, handicap)
  }
  return tray
}
const seeds = Array.from({ length: 200 }, (_, i) => i)
const survived = (difficulty: number, handicap: number, delay: number | null) =>
  seeds.filter((seed) => !play(seed, difficulty, handicap, delay).fallen).length / seeds.length

test('chwianie jest takie samo dla wszystkich i mieści się od -1 do 1', () => {
  expect(wobble(7)(1234)).toBe(wobble(7)(1234))
  expect(wobble(7)(1234)).not.toBe(wobble(8)(1234))
  for (let ms = 0; ms < GAME_MS; ms += 50) expect(Math.abs(wobble(3)(ms))).toBeLessThanOrEqual(1)
})

test('bez palca szkło prawie zawsze spada', () => {
  expect(survived(1, 0, null)).toBeLessThan(0.05)
})

test('trudność 1 jest łatwa, a 10 ledwo wykonalna', () => {
  expect(survived(1, 0, 300)).toBeGreaterThan(0.95)
  expect(survived(10, 0, 300)).toBeLessThan(0.3)
  expect(survived(10, 0, 150)).toBeGreaterThan(0.1)
})

test('lider ma mniejszą tacę i spada częściej', () => {
  expect(edge(1)).toBeLessThan(edge(0))
  expect(survived(7, 1, 250)).toBeLessThan(survived(7, 0, 250))
})

test('dłużej znaczy lepiej, a przy komplecie liczy się środek', () => {
  const end = { ...START, ms: GAME_MS }
  expect(points({ ...START, ms: 9000, fallen: true })).toBeGreaterThan(points({ ...START, ms: 5000, fallen: true }))
  expect(points({ ...end, drift: 0.9 * GAME_MS })).toBeGreaterThan(points({ ...end, ms: GAME_MS - 10, fallen: true }))
  expect(points({ ...end, drift: 1000 })).toBeGreaterThan(points({ ...end, drift: 5000 }))
})
