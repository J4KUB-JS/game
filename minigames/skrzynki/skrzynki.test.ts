import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { crateBot } from './bots.ts'
import {
  DURATION_MS,
  INTRO_MS,
  MAX_ROWS,
  activeId,
  canGrab,
  placeShake,
  pullShake,
  safeSpeed,
  server,
  swayOf,
  teamPoints,
  topSlot,
  turnMs,
  valueOf,
  weakness,
  type Input,
  type State,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const run = (state: State, ms: number) => {
  for (let passed = 0; passed < ms; passed += 50) state = server.tick(state, 50)
  return state
}
const act = (state: State, ...inputs: Input[]) => {
  const id = activeId(state)
  return inputs.reduce((now, input) => server.input(now, id, input), state)
}
const out: Input = { x: 10, y: 80, pull: 1, shake: 0 }
const gently: Input = { place: true, shake: 0 }
const begin = (count: number, team?: (i: number) => number) => run(server.init(players(count, team), 3, 1), INTRO_MS)
const points = (state: State, id: string) => state.hands.find((hand) => hand.id === id)!.points

test('wyjęta i odłożona skrzynka daje punkty i oddaje kolejkę następnej osobie', () => {
  let state = act(begin(3), { grab: [0, 1] })
  const id = activeId(state)
  expect(state.hold).toMatchObject({ row: 0, col: 1, value: 30, out: false })
  // Bez wyjęcia nie ma czego odłożyć.
  expect(act(state, gently)).toBe(state)
  state = act(state, out)
  expect(state.rows[0]).toEqual([1, 0, 1])
  state = act(state, gently)
  expect(points(state, id)).toBe(30)
  expect(state).toMatchObject({ turn: 1, hold: null, culprit: null })
  expect(activeId(state)).not.toBe(id)
  expect(topSlot(state.rows)).toEqual({ row: 7, col: 1 })
})

test('ruch ma tylko osoba, której jest kolej', () => {
  const state = begin(4)
  for (const id of state.order.slice(1)) expect(server.input(state, id, { grab: [0, 0] })).toBe(state)
  expect(new Set(state.order).size).toBe(4)
  // W parach drużyny idą na zmianę.
  const pairs = begin(4, (i) => Math.floor(i / 2))
  const teams = pairs.order.map((id) => pairs.hands.find((hand) => hand.id === id)!.team)
  expect(teams[0]).not.toBe(teams[1])
  expect(teams[1]).not.toBe(teams[2])
})

test('nie da się wziąć szczytu ani ostatniej skrzynki w rzędzie', () => {
  const { rows } = begin(2)
  expect(canGrab(rows, 6, 0)).toBe(false)
  expect(canGrab(rows, 5, 0)).toBe(true)
  expect(canGrab([[1, 0, 0], ...rows.slice(1)], 0, 0)).toBe(false)
  // Gdy na górze zaczyna się nowy rząd, poprzedni szczyt dalej jest nie do ruszenia.
  expect(canGrab([...rows, [1, 0, 0]], 6, 0)).toBe(false)
})

test('kto przewróci wieżę, przegrywa, a gra od razu się kończy', () => {
  let state = act(begin(3), { grab: [0, 0] }, out, gently)
  const first = state.order[0]!
  state = run(state, INTRO_MS)
  const guilty = activeId(state)
  const jerk: Input = { x: 5, y: 5, pull: 0.5, shake: 0.6 }
  state = act(state, { grab: [1, 0] }, jerk, jerk)
  expect(state).toMatchObject({ culprit: guilty, hold: null })
  expect(state.overAt).not.toBe(null)
  const scores = server.scores(run(state, 3300))!
  expect(scores[first]).toBe(30)
  expect(scores[guilty]).toBe(-1)
  expect(Math.min(...Object.values(scores))).toBe(scores[guilty])
})

test('w parze przewrócona wieża obciąża obie osoby', () => {
  const jerk: Input = { x: 5, y: 5, pull: 0.5, shake: 0.6 }
  const state = act(begin(4, (i) => i % 2), { grab: [0, 0] }, jerk, jerk)
  const { team } = state.hands.find(({ id }) => id === state.culprit)!
  const scores = server.scores(run(state, 3300))!
  for (const hand of state.hands) expect(scores[hand.id]).toBe(hand.team === team ? -1 : 0)
})

test('po czasie kolejka idzie dalej, a trzymana skrzynka spada bez punktów', () => {
  const limit = turnMs(2) + 400
  const start = begin(2)
  const idle = run(start, limit)
  expect(idle.turn).toBe(1)
  expect(idle.shake).toBeGreaterThan(0.1)
  const slow = run(act(start, { grab: [0, 0] }, out), limit)
  expect(slow).toMatchObject({ turn: 1, last: { points: 0 } })
  expect(slow.rows.at(-1)).toEqual([1, 0, 0])
})

test('powoli nie buja, szybciej buja mocniej, a dziury na dole osłabiają bardziej', () => {
  for (const difficulty of [1, 5, 10]) {
    for (const value of [10, 20, 30]) {
      const safe = safeSpeed(difficulty, value)
      expect(pullShake(difficulty, value, safe * 0.9, 1)).toBe(0)
      expect(pullShake(difficulty, value, safe * 4, 0.25)).toBeGreaterThan(pullShake(difficulty, value, safe * 2, 0.5))
    }
  }
  expect(safeSpeed(10, 20)).toBeLessThan(safeSpeed(1, 20))
  expect(placeShake(20)).toBe(0)
  expect([0, 3, 6].map((row) => valueOf(7, row))).toEqual([30, 20, 10])
  const { rows } = begin(2)
  const without = (row: number) => rows.map((crates, i) => (i === row ? [0, 1, 1] : crates))
  expect(weakness(without(0))).toBeGreaterThan(weakness(without(4)))
  expect(weakness(rows)).toBe(0)
})

test('śmieci od gracza nic nie zmieniają', () => {
  const state = begin(2)
  for (const bad of [null, 5, {}, { x: 'a' }, { place: true }, { grab: [99, -1] }, { grab: 'x' }]) expect(server.input(state, activeId(state), bad)).toBe(state)
  const held = act(state, { grab: [0, 1] })
  expect(swayOf(act(held, { x: 1, y: 1, pull: 0.2, shake: -5 }))).toBe(0)
})

test('cała gra kończy się na czas, a wieża zawsze ma na czym stać', () => {
  for (const count of [2, 4, 8]) {
    for (const haste of [0.8, 1.6]) {
      const random = seededRandom(count)
      let state = server.init(players(count, count === 4 ? (i) => i % 2 : undefined), 5, count)
      const bots = state.hands.map(({ id }) => crateBot(id, random, haste))
      while (!server.scores(state)) {
        for (const bot of bots) state = bot(state)
        state = server.tick(state, 50)
        expect(state.rows.length).toBeLessThanOrEqual(MAX_ROWS)
        for (const crates of state.rows) expect(crates).toContain(1)
      }
      expect(state.time).toBeLessThan(DURATION_MS)
      if (count === 4) expect(server.scores(state)!.p0).toBe(server.scores(state)!.p2)
      if (!state.culprit) expect(server.scores(state)!.p0).toBe(teamPoints(state.hands, 0))
    }
  }
})
