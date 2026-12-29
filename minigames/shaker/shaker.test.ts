import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { shakerBot } from './bots.ts'
import {
  BOOM_LOSS,
  BOUNCE_BONUS,
  DURATION_MS,
  PLAY_MS,
  flightMs,
  fuseOf,
  heatOf,
  holds,
  isFree,
  longestFuse,
  payOf,
  server,
  shakersFor,
  windowMs,
  type State,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const run = (state: State, ms: number) => {
  for (let left = ms; left > 0; left -= 25) state = server.tick(state, 25)
  return state
}
/** Trzy osoby, shaker trzyma `p0`, można podawać. */
function held(count = 3, more: Partial<State['shakers'][number]> = {}): State {
  const state = server.init(players(count), 5, 1)
  Object.assign(state.shakers[0]!, { to: 'p0', from: null, start: 0, land: 0, lock: 0, ...more })
  state.time = 1000
  return state
}
const points = (state: State, id: string) => state.hands.find((hand) => hand.id === id)!.points

test('trzymanie zbiera punkty, ale wypłaca je dopiero podanie', () => {
  let state = run(held(), 2000)
  expect(points(state, 'p0')).toBe(0)
  expect(state.shakers[0]!.pot).toBeGreaterThan(10)
  state = server.input(state, 'p0', { pass: 'p2' })
  expect(points(state, 'p0')).toBeGreaterThan(10)
  expect(state.shakers[0]).toMatchObject({ from: 'p0', to: 'p2', pot: 0 })
  expect(payOf(1)).toBeGreaterThan(payOf(0) * 4)
})

test('kto trzyma za długo, traci to, co uzbierał, i jeszcze punkty', () => {
  let state = held()
  state.hands[0]!.points = 200
  state = run(state, longestFuse(5) + 100)
  expect(points(state, 'p0')).toBe(200 - BOOM_LOSS)
  expect(state.hands[0]!.booms).toBe(1)
  // Nowy shaker dostaje najsłabszy.
  expect(run(state, 100).shakers[0]!.to).not.toBe('p0')
  // Poniżej zera się nie schodzi.
  expect(points(run(held(), longestFuse(5) + 100), 'p0')).toBe(0)
})

test('lont jest losowy, u lidera krótszy, a na trudnym krótszy dla wszystkich', () => {
  const fuses = Array.from({ length: 40 }, (_, n) => fuseOf(5, 3, n))
  expect(Math.max(...fuses) / Math.min(...fuses)).toBeGreaterThan(1.8)
  expect(longestFuse(10)).toBeLessThan(longestFuse(1) * 0.7)
  const leader = run(server.input(held(), 'p0', { handicap: 1 }), 1000)
  expect(leader.shakers[0]!.heat).toBeGreaterThan(run(held(), 1000).shakers[0]!.heat * 1.4)
})

test('stuknięcie w porę odbija shaker do rzucającego, a za wczesne klei go do rąk', () => {
  const flying = server.input(held(), 'p0', { pass: 'p1' })
  const { land } = flying.shakers[0]!
  const window = windowMs(5, land - flying.time)
  const near = run(flying, land - flying.time - window / 2)
  const back = run(server.input(near, 'p1', { tap: true, at: near.time }), window)
  expect(back.shakers[0]).toMatchObject({ from: 'p1', to: 'p0', rally: 1 })
  expect(points(back, 'p1')).toBe(BOUNCE_BONUS)
  expect(back.shakers[0]!.heat).toBeGreaterThan(near.shakers[0]!.heat)
  const soon = server.input(flying, 'p1', { tap: true, at: flying.time })
  expect(soon.shakers[0]).toMatchObject({ early: true, to: 'p1' })
  expect(soon.shakers[0]!.lock).toBeGreaterThan(flying.shakers[0]!.lock)
  // Drugie stuknięcie już nie ratuje.
  const late = run(soon, land - soon.time - window / 2)
  expect(server.input(late, 'p1', { tap: true, at: late.time })).toBe(late)
})

test('stuknięcie spóźnione przez sieć też się liczy', () => {
  const flying = server.input(held(), 'p0', { pass: 'p1' })
  const { land } = flying.shakers[0]!
  const after = run(flying, land - flying.time + 100)
  const back = run(server.input(after, 'p1', { tap: true, at: land - 40 }), 25)
  expect(back.shakers[0]).toMatchObject({ from: 'p1', to: 'p0' })
})

test('odbijanie przyspiesza, a zajętym rękom nie da się podać', () => {
  expect(flightMs(5, 6)).toBeLessThan(flightMs(5, 0) / 2)
  const state = held(4)
  Object.assign(state.shakers[1]!, { to: 'p1', land: 0 })
  expect(server.input(state, 'p0', { pass: 'p1' })).toBe(state)
  expect(server.input(state, 'p0', { pass: 'p0' })).toBe(state)
  expect(server.input(state, 'p2', { pass: 'p3' })).toBe(state)
  expect([2, 3, 4, 6, 7, 8].map(shakersFor)).toEqual([1, 1, 2, 3, 3, 4])
})

test('za wczesne podanie poleci samo, gdy tylko się da', () => {
  const state = server.input(held(3, { lock: 1300 }), 'p0', { pass: 'p1' })
  expect(state.shakers[0]).toMatchObject({ to: 'p0', queued: 'p1' })
  expect(run(state, 400).shakers[0]).toMatchObject({ from: 'p0', to: 'p1' })
})

test('na koniec wybucha wszystko, co ktoś trzyma, a śmieci niczego nie zmieniają', () => {
  const state = held(3, { land: PLAY_MS - 1000 })
  state.time = PLAY_MS - 500
  state.hands[0]!.points = 100
  const end = run(state, 1500)
  expect(points(end, 'p0')).toBe(100 - BOOM_LOSS)
  expect(end.overAt).not.toBeNull()
  for (const bad of [null, 4, {}, { pass: 5 }, { pass: 'x' }, { tap: true }, { tap: true, at: 'x' }, { handicap: 'x' }]) {
    expect(server.input(held(), 'p0', bad)).toEqual(held())
  }
})

test('cała gra kończy się na czas, a nikt nie trzyma dwóch naraz', () => {
  for (const [count, difficulty] of [[2, 1], [3, 10], [4, 5], [8, 10]] as const) {
    const random = seededRandom(count)
    let state = server.init(players(count, (i) => (count === 4 ? i % 2 : i)), difficulty, 3)
    const bots = state.hands.map(({ id }) => shakerBot(id, random, 0.5))
    while (!server.scores(state)) {
      for (const bot of bots) state = bot(state)
      state = server.tick(state, 50)
      for (const { id } of state.hands) {
        expect(state.shakers.filter(({ to }) => to === id).length).toBeLessThan(2)
        expect(isFree(state, id) || state.shakers.some((one) => one.to === id && (holds(one, id, state.time) || one.land > state.time))).toBe(true)
      }
      for (const shaker of state.shakers) expect(heatOf(shaker, difficulty)).toBeLessThanOrEqual(1)
    }
    expect(state.time).toBeLessThan(DURATION_MS)
    expect(Math.max(...Object.values(server.scores(state)!))).toBeGreaterThan(30)
  }
  // Nikt nic nie robi: i tak jest wynik.
  let idle = server.init(players(3), 5, 2)
  while (idle.time < DURATION_MS) idle = server.tick(idle, 50)
  expect(server.scores(idle)).toEqual({ p0: 0, p1: 0, p2: 0 })
})
