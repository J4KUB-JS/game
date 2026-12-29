import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { flyBot } from './bots.ts'
import {
  DURATION_MS,
  FULL,
  GRACE_MS,
  HEIGHT,
  PLAY_MS,
  STEP_MS,
  advance,
  copy,
  courseOf,
  frenzied,
  gapOf,
  gateY,
  makeCourse,
  metres,
  server,
  teamMetres,
  type State,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))

const run = (state: State, ms: number, dt = 50) => {
  for (let passed = 0; passed < ms; passed += dt) state = server.tick(state, dt)
  return state
}
const play = (count: number, difficulty: number, seed: number, slip: number, team?: (i: number) => number) => {
  const random = seededRandom(seed)
  let state = server.init(players(count, team), difficulty, seed)
  const bots = state.runners.map(({ id }) => flyBot(id, random, slip))
  while (!server.scores(state)) {
    for (const bot of bots) state = bot(state)
    state = server.tick(state, 50)
  }
  return state
}

test('trasa jest ta sama z tego samego ziarna, a przejścia zawsze mieszczą się w świecie', () => {
  expect(makeCourse(5, 7)).toEqual(makeCourse(5, 7))
  expect(makeCourse(5, 7)).not.toEqual(makeCourse(5, 8))
  for (let difficulty = 1; difficulty <= 10; difficulty++) {
    for (const gate of makeCourse(difficulty, 3).gates) {
      for (let step = 0; step < 300; step += 13) {
        const y = gateY(gate, step)
        expect(y - gate.gap / 2).toBeGreaterThan(5)
        expect(y + gate.gap / 2).toBeLessThan(HEIGHT - 5)
      }
      expect(gapOf(gate, 1)).toBeLessThan(gapOf(gate, 0))
    }
  }
})

test('kto nie stuka, nie leci, a po pierwszym stuknięciu rusza', () => {
  let state = run(server.init(players(2), 3, 1), 1000)
  state = run(server.input(state, 'p0', { flap: 100 }), 400)
  expect(state.runners[0]!.x).toBeGreaterThan(0)
  expect(state.runners[1]!.x).toBe(0)
})

test('podłoga rozbija: gracz stoi, wraca przed bramę i czeka na stuknięcie', () => {
  let state = server.input(server.init(players(1), 3, 1), 'p0', { flap: 0 })
  state = run(state, 5000)
  const runner = state.runners[0]!
  expect(runner).toMatchObject({ crashes: 1, waiting: true })
  expect(runner.y).toBe(courseOf(3, 1).gates[0]!.y)
})

test('ten sam lot wychodzi niezależnie od tego, jak często liczy go serwer', () => {
  const flaps = [0, 45, 100, 160, 200, 260, 330, 380, 450, 520]
  const fly = (dt: number) => {
    let state = server.init(players(1), 5, 4)
    for (const flap of flaps) state = server.input({ ...state, time: 10_000 }, 'p0', { flap })
    return run({ ...state, time: 0 }, 8000, dt).runners[0]!
  }
  const { step: a, ...one } = fly(50)
  const { step: b, ...two } = fly(16)
  expect([a, b].every((step) => step >= 775)).toBe(true)
  // Telefon liczy naraz do przodu i dostaje to samo co serwer.
  const base = server.init(players(1), 5, 4).runners[0]!
  expect(advance(courseOf(5, 4), { ...copy(base), flaps }, a)).toEqual({ step: a, ...one })
  expect(advance(courseOf(5, 4), { ...copy(base), flaps }, b)).toEqual({ step: b, ...two })
})

test('stuknięcia opóźnione przez sieć o 200 ms dają ten sam lot co natychmiastowe', () => {
  const flaps = [0, 45, 100, 160, 200, 260, 330, 380, 450, 520]
  const fly = (delay: number) => {
    let state = server.init(players(1), 5, 4)
    for (let time = 0; time < 8000; time += 50) {
      for (const flap of flaps) {
        const arrives = flap * STEP_MS + delay
        if (arrives >= time && arrives < time + 50) state = server.input(state, 'p0', { flap })
      }
      state = server.tick(state, 50)
    }
    return state.runners[0]
  }
  expect(fly(200)).toEqual(fly(0))
})

test('spóźnione stuknięcie nie działa wstecz, a z przyszłości i śmieci serwer odrzuca', () => {
  const state = run(server.init(players(1), 3, 1), 2000)
  const late = server.input(state, 'p0', { flap: 10 })
  expect(late.runners[0]!.flaps).toEqual([(2000 - GRACE_MS) / STEP_MS])
  for (const bad of [{ flap: 900 }, { flap: 1.5 }, { flap: '1' }, null, 7, {}]) expect(server.input(state, 'p0', bad)).toBe(state)
})

test('pełny pasek daje szał, w którym przeszkody nie zatrzymują', () => {
  const course = courseOf(3, 1)
  const gate = course.gates[4]!
  const base = server.init(players(1), 3, 1).runners[0]!
  const ready = { ...base, waiting: false, gate: 4, bubble: 99, meter: FULL - 1, y: gate.y, v: -0.3, x: gate.x + 13 }
  const wild = advance(course, copy(ready), 20)
  expect(frenzied(wild)).toBe(true)
  // Uderza w następną bramę przy samym suficie i leci dalej.
  const next = course.gates[5]!
  const through = advance(course, { ...copy(wild), x: next.x - 5, y: 8, v: 0 }, 60)
  expect(through).toMatchObject({ crashes: 0, smashed: 5 })
  const without = advance(course, { ...copy(wild), frenzyUntil: 0, safeUntil: 0, x: next.x - 5, y: 8, v: 0 }, 60)
  expect(without.crashes).toBe(1)
})

test('w parach liczy się suma, a wynik jest gotowy przed końcem czasu', () => {
  const state = play(4, 4, 11, 5, (i) => i % 2)
  const scores = server.scores(state)!
  expect(scores.p0).toBe(scores.p2)
  expect(scores.p0).toBe(metres(state.runners[0]!.x) + metres(state.runners[2]!.x))
  expect(scores.p0).toBe(teamMetres(state.runners, 0))
  expect(state.time).toBeLessThan(DURATION_MS)
  expect(state.time).toBeGreaterThan(PLAY_MS)
})

test('trudniejszy poziom częściej rozbija, ale trasy starcza do końca', () => {
  const crashes = (difficulty: number) =>
    [1, 2, 3].flatMap((seed) => play(4, difficulty, seed, 6).runners).reduce((sum, runner) => sum + runner.crashes, 0)
  expect(crashes(10)).toBeGreaterThan(crashes(1) * 2)
  const perfect = play(1, 10, 5, 0).runners[0]!
  expect(perfect.gate).toBeLessThan(courseOf(10, 5).gates.length - 1)
})
