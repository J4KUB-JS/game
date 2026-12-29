import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { crateBot } from './bots.ts'
import {
  DURATION_MS,
  FALL_MS,
  LOSS,
  ONE_MAX,
  PLAY_MS,
  canGrab,
  maxRows,
  placeShake,
  pullShake,
  safeSpeed,
  server,
  shakeOf,
  teamPoints,
  topSlot,
  valueOf,
  type Input,
  type State,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const run = (state: State, ms: number) => {
  for (let passed = 0; passed < ms; passed += 50) state = server.tick(state, 50)
  return state
}
const act = (state: State, id: string, ...inputs: Input[]) => inputs.reduce((now, input) => server.input(now, id, input), state)
const out = (shake = 0): Input => ({ x: 10, y: 80, pull: 1, shake })

test('skrzynka znika z wieży, a po odłożeniu na górę daje punkty', () => {
  let state = act(server.init(players(2), 3), 'p0', { grab: [0, 1], n: 1 })
  expect(state.hands[0]!.hold).toMatchObject({ row: 0, col: 1, value: 30, out: false })
  state = act(state, 'p0', { place: true, shake: 0 })
  expect(state.hands[0]!.points).toBe(0)
  state = act(state, 'p0', out())
  expect(state.rows[0]).toEqual([1, 0, 1, 1])
  state = act(state, 'p0', { place: true, shake: 0 })
  expect(state.hands[0]).toMatchObject({ points: 30, hold: null })
  expect(state.rows.at(-1)).toEqual([1, 0, 0, 0])
  expect(topSlot(state.rows, 4)).toEqual({ row: 7, col: 1 })
})

test('nie da się wziąć szczytu, zajętej skrzynki ani ostatniej w rzędzie', () => {
  let state = server.init(players(5), 3)
  expect(canGrab(state, 6, 0)).toBe(false)
  state = act(state, 'p0', { grab: [2, 0], n: 1 })
  state = act(state, 'p1', { grab: [2, 0], n: 7 })
  expect(state.hands[1]).toMatchObject({ hold: null, grabbed: 7 })
  for (const [i, col] of [[1, 1], [2, 2], [3, 3]] as const) state = act(state, `p${i}`, { grab: [2, col], n: 8 })
  expect(canGrab(state, 2, 4)).toBe(false)
  // Po puszczeniu przed wyjęciem skrzynka wraca.
  expect(canGrab(act(state, 'p0', { drop: true }), 2, 0)).toBe(true)
  // Gdy na górze zaczyna się nowy rząd, poprzedni szczyt dalej jest nie do ruszenia.
  state = act(server.init(players(2), 3), 'p0', { grab: [0, 0], n: 1 }, out(), { place: true, shake: 0 })
  expect(canGrab(state, 6, 0)).toBe(false)
  expect(canGrab(state, 5, 0)).toBe(true)
})

test('wieżę wali szarpanie, a płaci ten, kto szarpał najmocniej', () => {
  let state = act(server.init(players(3), 5), 'p0', { grab: [0, 0], n: 1 })
  const jerk: Input = { x: 5, y: 5, pull: 0.5, shake: 0.6 }
  state = act(state, 'p1', { grab: [1, 0], n: 1 }, jerk, jerk, jerk)
  // Kto szarpie na całego, temu skrzynka się wyślizguje i punktów z niej nie ma.
  expect(state.hands[1]).toMatchObject({ hold: null, shake: ONE_MAX })
  // Jedna osoba sama nie przewróci wieży, choćby szarpała bez końca.
  expect(server.tick(state, 50).falls).toBe(0)
  state = server.tick(act(state, 'p0', { x: 5, y: 5, pull: 0.1, shake: 0.4 }), 50)
  expect(state).toMatchObject({ falls: 1, culprit: 'p1' })
  expect(state.hands.map(({ points }) => points)).toEqual([0, -LOSS, 0])
  expect(state.hands.every(({ hold, shake }) => !hold && !shake)).toBe(true)
  // Dopóki leży, nic nie da się złapać. Potem stoi nowa.
  expect(act(state, 'p0', { grab: [0, 0], n: 2 }).hands[0]!.hold).toBe(null)
  state = run(state, FALL_MS)
  expect(state).toMatchObject({ culprit: null, fallUntil: 0 })
  expect(act(state, 'p0', { grab: [0, 0], n: 3 }).hands[0]!.hold).not.toBe(null)
})

test('powoli nie buja, a szybciej buja mocniej, także na trudnym poziomie', () => {
  for (const difficulty of [1, 5, 10]) {
    for (const value of [10, 20, 30]) {
      const safe = safeSpeed(difficulty, value)
      expect(pullShake(difficulty, value, safe * 0.9, 1)).toBe(0)
      // Ta sama droga pokonana szybciej kosztuje więcej.
      expect(pullShake(difficulty, value, safe * 4, 0.25)).toBeGreaterThan(pullShake(difficulty, value, safe * 2, 0.5))
    }
  }
  expect(safeSpeed(10, 20)).toBeLessThan(safeSpeed(1, 20))
  expect(placeShake(20)).toBe(0)
  expect([0, 3, 6].map((row) => valueOf(7, row))).toEqual([30, 20, 10])
})

test('w końcówce punkty są podwójne, a śmieci od gracza nic nie zmieniają', () => {
  let state = run(server.init(players(2), 3), PLAY_MS - 3000)
  state = act(state, 'p0', { grab: [0, 0], n: 1 }, out(), { place: true, shake: 0 })
  expect(state.hands[0]!.points).toBe(60)
  for (const bad of [null, 5, {}, { x: 'a' }, { place: true }]) expect(server.input(state, 'p1', bad)).toBe(state)
  expect(act(state, 'p1', { grab: [99, -1], n: 1 }).hands[1]!.hold).toBe(null)
  expect(shakeOf(act(state, 'p1', { grab: [0, 1], n: 2 }, { x: 1, y: 1, pull: 0.2, shake: -5 }).hands)).toBeLessThanOrEqual(shakeOf(state.hands))
})

test('cała gra: wieża ma stały zapas, wynik jest na czas, a w parach liczy się suma', () => {
  for (const count of [2, 4, 8]) {
    const random = seededRandom(count)
    let state = server.init(players(count, count === 4 ? (i) => i % 2 : undefined), 5)
    const bots = state.hands.map(({ id }) => crateBot(id, random, 1.2))
    while (!server.scores(state)) {
      for (const bot of bots) state = bot(state)
      state = server.tick(state, 50)
      expect(state.rows.length).toBeLessThanOrEqual(maxRows(state.cols))
      for (const crates of state.rows) expect(crates).toContain(1)
    }
    expect(state.time).toBeLessThan(DURATION_MS)
    const scores = server.scores(state)!
    for (const { id, team } of state.hands) expect(scores[id]).toBe(teamPoints(state.hands, team))
    if (count === 4) expect(scores.p0).toBe(scores.p2)
  }
})
