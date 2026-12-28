import { expect, test } from 'vitest'
import { BALL, OVAL, THROWS, bounce, cupAt, cups, landing, miss, points, radius, streak, total, type Point } from './logic.ts'

const seeds = Array.from({ length: 200 }, (_, i) => i)

/** Równe pstryknięcie trwające 100 ms: kierunek w radianach od pionu i prędkość w szerokościach stołu na sekundę. */
function flick(angle: number, speed: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const way = (speed * i * 20) / 1000
    return { x: 0.5 + Math.sin(angle) * way, y: 1.4 - Math.cos(angle) * way, ms: i * 20 }
  })
}
const aim = (to: Point) => ({
  angle: Math.atan2(to.x - BALL.x, BALL.y - to.y),
  speed: (Math.hypot(to.x - BALL.x, to.y - BALL.y) / 0.45) ** 2,
})

test('kubki są te same dla wszystkich i nie wyjeżdżają za stół', () => {
  expect(cups(7, 5)).toEqual(cups(7, 5))
  expect(cups(7, 5)).not.toEqual(cups(8, 5))
  for (const seed of seeds) {
    for (const difficulty of [1, 5, 10]) {
      const r = radius(difficulty, 0)
      const table = cups(seed, difficulty)
      expect(table).toHaveLength(THROWS)
      for (const cup of table) {
        expect(cup.x - cup.sway - r).toBeGreaterThan(0)
        expect(cup.x + cup.sway + r).toBeLessThan(1)
        expect(cup.y - r).toBeGreaterThan(0)
      }
    }
  }
})

test('do każdego kubka da się dorzucić zwykłym pstryknięciem', () => {
  for (const seed of seeds) {
    for (const cup of cups(seed, 10)) {
      const { angle, speed } = aim(cup)
      expect(speed).toBeGreaterThan(1.5)
      expect(speed).toBeLessThan(9)
      expect(points(landing(flick(angle, speed))!, cup, radius(10, 1))).toBe(120)
    }
  }
})

test('trudność 1 wybacza błąd siły o 20%, a 10 już nie', () => {
  const cup = { x: 0.5, y: 0.4 }
  const ball = landing(flick(0, aim(cup).speed * 1.2))!
  expect(points(ball, cup, radius(1, 0))).toBeGreaterThanOrEqual(100)
  expect(points(ball, cup, radius(10, 0))).toBeLessThan(100)
})

test('kubek stoi na trudności 1, jeździ na 10, a lider ma mniejszy', () => {
  const [still] = cups(3, 1)
  const [moving] = cups(3, 10)
  expect(cupAt(still!, 900)).toEqual(cupAt(still!, 0))
  expect(cupAt(moving!, 900)).not.toEqual(cupAt(moving!, 0))
  expect(radius(5, 1)).toBeLessThan(radius(5, 0))
})

test('stuknięcie i ruch w dół to nie rzut', () => {
  expect(landing([])).toBeNull()
  expect(landing([{ x: 0.5, y: 1.4, ms: 0 }])).toBeNull()
  expect(landing(flick(Math.PI, 4))).toBeNull()
})

test('liczy się końcówka ruchu, a nie wcześniejsze celowanie', () => {
  const quick = flick(0, 4).map((s) => ({ ...s, ms: s.ms + 2000 }))
  expect(landing([{ x: 0.1, y: 1.5, ms: 0 }, ...quick])).toEqual(landing(quick))
})

test('każde trafienie jest lepsze od pudła, a bliższe pudło od dalszego', () => {
  const cup = { x: 0.5, y: 0.5 }
  const at = (x: number) => points({ x, y: 0.5 }, cup, 0.1)
  expect(at(0.5)).toBe(120)
  expect(at(0.59)).toBeGreaterThanOrEqual(100)
  expect(at(0.61)).toBeLessThanOrEqual(40)
  expect(at(0.65)).toBeGreaterThan(at(0.9))
})

test('seria trafień i złoty kubek na końcu dają więcej', () => {
  expect(streak([])).toBe(0)
  expect(streak([100, 20, 100, 110])).toBe(2)
  expect(total([100, 100, 10])).toBe(235)
  expect(total([100, 10, 100])).toBe(210)
  expect(total([10, 10, 10, 10, 100])).toBe(240)
})

test('otwór kubka jest spłaszczony tak samo na ekranie i w punktach', () => {
  const cup = { x: 0.5, y: 0.5 }
  expect(points({ x: 0.5, y: 0.5 - 0.1 * OVAL * 0.99 }, cup, 0.1)).toBe(100)
  expect(points({ x: 0.5, y: 0.5 - 0.1 * OVAL * 1.01 }, cup, 0.1)).toBeLessThan(100)
})

test('po pudle piłka nigdy nie wpada do kubka', () => {
  const cup = { x: 0.5, y: 0.5 }
  for (let i = 0; i < 60; i++) {
    const ball = { x: 0.5 + Math.cos(i / 9.5) * 0.13, y: 0.5 + Math.sin(i / 9.5) * 0.13 }
    expect(miss(bounce(ball, cup, 0.1, BALL), cup)).toBeGreaterThan(0.1)
  }
})
