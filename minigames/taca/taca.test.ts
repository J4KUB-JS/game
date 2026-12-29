import { expect, test } from 'vitest'
import taca from './index.ts'
import { HEIGHT, WIDTH, splash, type Drop } from './Scene.tsx'
import { GAME_MS, LIMIT_MS, START, STEP_MS, drag, edge, idle, step, sway, tips, worth, type Tray } from './logic.ts'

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
  for (const delay of [200, 280]) {
    for (let difficulty = 1; difficulty <= 10; difficulty++) {
      expect(mean(difficulty, 1, delay, (t) => t.score)).toBeLessThan(mean(difficulty, 0, delay, (t) => t.score) * 0.9)
    }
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

test('także wolna ręka na trudności 1 prawie nic nie zrzuca, a na 10 coś jednak zbiera', () => {
  expect(mean(1, 0, 280, (t) => t.falls)).toBeLessThan(0.5)
  expect(mean(10, 0, 280, (t) => t.falls)).toBeGreaterThan(4)
  expect(mean(10, 0, 280, (t) => t.tip)).toBeGreaterThan(5)
})

test('środek drążka idzie za palcem, więc zawrócenie od razu zmniejsza przechył', () => {
  const near = drag({ x: 100, y: 100 }, { x: 130, y: 100 }, 60)
  expect(near).toEqual({ from: { x: 100, y: 100 }, push: { x: 0.5, y: 0 } })
  const far = drag({ x: 100, y: 100 }, { x: 300, y: 100 }, 60)
  expect(far).toEqual({ from: { x: 240, y: 100 }, push: { x: 1, y: 0 } })
  expect(drag(far.from, { x: 270, y: 100 }, 60).push.x).toBeCloseTo(0.5)
})

test('przed pierwszym dotknięciem leci tylko czas', () => {
  const shake = sway(5)
  let tray = START
  while (tray.ms < GAME_MS) tray = idle(tray, shake(tray.ms), 10)
  expect(tray).toMatchObject({ ms: GAME_MS, at: START.at, score: 0, falls: 0, tip: 0 })
})

test('szkło uratowane znad brzegu liczy się raz', () => {
  const list = tips(1)
  const still = { x: 0, y: 0 }
  let tray: Tray = { ...START, at: { x: 0.8, y: 0 }, tip: 1 }
  tray = step(tray, still, still, list, 1, 0)
  expect(tray).toMatchObject({ risk: true, saves: 0 })
  tray = step({ ...tray, at: { x: 0.7, y: 0 } }, still, still, list, 1, 0)
  expect(tray).toMatchObject({ risk: true, saves: 0 })
  tray = step({ ...tray, at: { x: 0.5, y: 0 } }, still, still, list, 1, 0)
  tray = step(tray, still, still, list, 1, 0)
  expect(tray).toMatchObject({ risk: false, saves: 1 })
})

test('plama po szkle mieści się na rysunku, z której strony by nie spadło', () => {
  for (let i = 0; i < 24; i++) {
    const way = { x: Math.cos((i / 24) * 2 * Math.PI), y: Math.sin((i / 24) * 2 * Math.PI) }
    const drop: Drop = { id: 1, at: way, v: way, tilt: way }
    const { x, y } = splash(drop)
    expect(x).toBeGreaterThanOrEqual(48)
    expect(x).toBeLessThanOrEqual(WIDTH - 48)
    expect(y).toBeGreaterThan(20)
    expect(y).toBeLessThanOrEqual(HEIGHT - 60)
  }
})

test('zgaszony ekran nie zabiera punktów: wynik wychodzi przed szkieletem, ale po zwykłym końcu gry', () => {
  expect(LIMIT_MS).toBeLessThan(taca.durationMs)
  expect(LIMIT_MS).toBeGreaterThan(GAME_MS + 1000)
})
