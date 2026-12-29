import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { DURATION_MS, ROUNDS, init, input, loner, restOf, scores, tick, times, verdict, worth, type Phase, type State } from './logic.ts'
import { TAKES } from './mysli.ts'

const people = (count: number): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Gracz ${i + 1}`, bg: '#1f3bff', ink: '#fff', team: i }))

const wait = (state: State, ms: number) => {
  for (let i = 0; i < ms / 50; i++) state = tick(state, 50)
  return state
}
const say = (state: State, id: string, x: unknown, sure = true, phase: Phase = state.phase) => input(state, id, { round: state.round, phase, x, sure })
/** Wszyscy odpowiadają od razu i jest odkrycie. */
function reveal(state: State, own: number[], guess: number[]) {
  own.forEach((x, i) => (state = say(state, `p${i + 1}`, x)))
  state = tick(state, 50)
  guess.forEach((x, i) => (state = say(state, `p${i + 1}`, x)))
  return tick(state, 50)
}

test('najdłuższa gra mieści się w czasie szkieletu', () => {
  for (const difficulty of [1, 5, 10]) {
    const { own, guess, show } = times(difficulty)
    expect(ROUNDS * (own + guess + show)).toBeLessThan(DURATION_MS)
  }
})

test('każda gra ma dwie różne myśli, zależne tylko od ziarna', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { takes } = init(people(3), 1, seed)
    expect(new Set(takes).size).toBe(ROUNDS)
    expect(takes.every((take) => TAKES[take] !== undefined)).toBe(true)
    expect(init(people(3), 1, seed).takes).toEqual(takes)
  }
})

test('gdy wszyscy są pewni, gra idzie dalej bez czekania, a jeden niezdecydowany ją trzyma', () => {
  let state = init(people(2), 1, 1)
  state = tick(say(say(state, 'p1', 0.2), 'p2', 0.8, false), 50)
  expect(state.phase).toBe('own')
  state = tick(say(state, 'p2', 0.9), 50)
  expect(state).toMatchObject({ phase: 'guess', own: { p1: 0.2, p2: 0.9 }, sure: [] })
})

test('po „Pewne” wybór się nie zmienia, a bez niego liczy się ostatnie miejsce', () => {
  let state = init(people(2), 1, 1)
  state = say(say(state, 'p1', 0.2), 'p1', 0.9)
  state = say(say(state, 'p2', 0.4, false), 'p2', 0.6, false)
  state = wait(state, times(1).own)
  expect(state).toMatchObject({ phase: 'guess', own: { p1: 0.2, p2: 0.6 } })
})

test('zepsute, obce i spóźnione ruchy nic nie zmieniają', () => {
  const state = init(people(2), 1, 1)
  for (const x of [null, 'a', NaN, Infinity, {}, undefined]) expect(say(state, 'p1', x)).toBe(state)
  for (const raw of [null, undefined, 5, 'x', []]) expect(input(state, 'p1', raw)).toBe(state)
  expect(say(state, 'obcy', 0.5)).toBe(state)
  expect(say(state, 'p1', 0.5, true, 'guess')).toBe(state)
  expect(input(state, 'p1', { round: 1, phase: 'own', x: 0.5, sure: true })).toBe(state)
  expect(say(state, 'p1', 7).own.p1).toBe(1)
})

test('punkty są za trafienie w średnią pozostałych, bez własnej odpowiedzi', () => {
  const state = reveal(init(people(3), 1, 1), [0, 0.6, 0.8], [0.7, 0.4, 0])
  expect(restOf(state, 'p1')).toBeCloseTo(0.7)
  expect(state.got.p1).toBe(150)
  expect(state.got.p2).toBe(150)
  expect(state.got.p3).toBe(worth(0.3, 1))
})

test('druga myśl liczy się podwójnie i kończy grę', () => {
  let state = reveal(init(people(2), 1, 1), [0.5, 0.5], [0.5, 0])
  state = wait(state, times(1).show)
  expect(state).toMatchObject({ round: 1, phase: 'own', own: {}, guess: {} })
  state = reveal(state, [0.5, 0.5], [0.5, 0.5])
  expect(scores(state)).toBeNull()
  expect(scores(wait(state, times(1).show))).toEqual({ p1: 450, p2: 300 + worth(0.5, 1) })
})

test('kto milczy, nie zarabia i nie psuje średniej, a cudze milczenie nie karze', () => {
  let state = init(people(3), 1, 1)
  state = say(say(state, 'p1', 0.2), 'p2', 0.8)
  state = wait(state, times(1).own)
  state = say(say(say(state, 'p1', 0.8), 'p2', 0.2), 'p3', 0.5)
  state = tick(state, 50)
  expect(state.got).toEqual({ p1: 150, p2: 150, p3: 0 })

  let alone = wait(say(init(people(2), 1, 1), 'p1', 0.2), times(1).own)
  alone = wait(say(alone, 'p1', 0.5), times(1).guess)
  expect(alone.got).toEqual({ p1: 50, p2: 0 })
})

test('im dalej strzał, tym mniej punktów, a trudność jest surowsza', () => {
  for (const difficulty of [1, 10]) for (let error = 0; error < 1; error += 0.05) expect(worth(error, difficulty)).toBeGreaterThanOrEqual(worth(error + 0.05, difficulty))
  expect(worth(0.2, 10)).toBeLessThan(worth(0.2, 1))
  expect(worth(1, 1)).toBe(0)
})

test('werdykt stołu i samotny wilk', () => {
  const at = (...own: number[]) => ({ ...init(people(own.length), 1, 1), own: Object.fromEntries(own.map((x, i) => [`p${i + 1}`, x])) })
  expect(verdict(at(0, 1, 0.5))).toBe('split')
  expect(verdict(at(0.5, 0.6))).toBe('same')
  expect(verdict(at(0.6, 0.9))).toBe('true')
  expect(verdict(at(0.1, 0.4))).toBe('false')
  expect(verdict(at(0.3, 0.7))).toBe('depends')
  expect(verdict(at(0.3))).toBe('silent')
  expect(loner(at(0.1, 0.8, 0.9))).toBe('p1')
  expect(loner(at(0.5, 0.6, 0.55))).toBeNull()
  expect(loner(at(0, 1))).toBeNull()
})
