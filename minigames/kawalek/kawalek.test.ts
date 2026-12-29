import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { tapBot } from './bots.ts'
import { DURATION_MS, LANES, STEP, act, isPerfect, makeChart, multOf, newHand, pass, rowAt, server, stunMs, teamPoints, tempo, type Hand } from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const chart = makeChart(5, 7)
const timeOf = (i: number) => chart.times[chart.tiles[i]!.row]!
const plain = chart.tiles.findIndex(({ kind, len }) => kind === 'full' && len === 1)

test('ta sama plansza u każdego, jeden pełny kufel w rzędzie i coraz szybciej', () => {
  expect(makeChart(5, 7)).toEqual(chart)
  expect(makeChart(5, 8)).not.toEqual(chart)
  for (const difficulty of [1, 5, 10]) {
    for (let seed = 0; seed < 40; seed++) {
      const { tiles, times } = makeChart(difficulty, seed)
      const taken = new Set<string>()
      for (const { row, lane, len } of tiles) {
        expect(lane).toBeLessThan(LANES)
        for (let i = 0; i < len; i++) {
          expect(taken.has(`${row + i}/${lane}`)).toBe(false)
          taken.add(`${row + i}/${lane}`)
          expect(times[row + i]).toBeDefined()
        }
      }
      const covered = new Set(tiles.filter(({ kind }) => kind !== 'empty').flatMap(({ row, len }) => Array.from({ length: len }, (_, i) => row + i)))
      expect(covered.size).toBe(times.length)
      expect(times[1]! - times[0]!).toBeGreaterThan(times.at(-1)! - times.at(-2)!)
    }
  }
  expect(tempo(10)[1]).toBeLessThan(tempo(1)[1])
})

test('trafienie na kresce daje więcej, a drugi raz ten sam kufel nic', () => {
  const at = timeOf(plain)
  const perfect = act(newHand('a', 0), chart, { hit: plain, at })
  expect(perfect).toMatchObject({ points: 15, streak: 1 })
  expect(act(perfect, chart, { hit: plain, at: at + 20 })).toEqual(perfect)
  const early = at - 600
  expect(isPerfect(chart, chart.tiles[plain]!, early)).toBe(false)
  expect(act(newHand('a', 0), chart, { hit: plain, at: early }).points).toBe(10)
})

test('seria podbija mnożnik najwyżej do pięciu', () => {
  expect([0, STEP - 1, STEP, STEP * 3, STEP * 9].map(multOf)).toEqual([1, 1, 2, 4, 5])
  const hand: Hand = { ...newHand('a', 0), streak: STEP - 1 }
  expect(act(hand, chart, { hit: plain, at: timeOf(plain) }).points).toBe(30)
})

test('pomyłka zrywa serię i zacina ekran, a potem gra się dalej', () => {
  const stun = stunMs(5, 0)
  const at = timeOf(plain) - stun - 10
  const hand = act({ ...newHand('a', 0), streak: 9 }, chart, { miss: stun, at })
  expect(hand).toMatchObject({ streak: 0, stun: at + stun })
  expect(act(hand, chart, { hit: plain, at: at + stun - 50 }).points).toBe(0)
  expect(act(hand, chart, { hit: plain, at: at + stun + 5 }).points).toBeGreaterThan(0)
  expect(stunMs(5, 1)).toBeGreaterThan(stun)
})

test('przegapiony kufel zrywa serię, a pusty może zjechać', () => {
  const empty = chart.tiles.findIndex(({ kind }) => kind === 'empty')
  const others = chart.tiles.map((_, i) => i).filter((i) => i !== empty)
  const late = timeOf(empty) + 1100
  expect(pass({ ...newHand('a', 0), streak: 8, done: others }, chart, late).streak).toBe(8)
  expect(pass({ ...newHand('a', 0), streak: 8 }, chart, late).streak).toBe(0)
  expect(act(newHand('a', 0), chart, { hit: empty, at: timeOf(empty) }).points).toBe(0)
})

test('premia i przytrzymanie dają więcej, ale tylko raz', () => {
  const gold = chart.tiles.findIndex(({ kind }) => kind === 'gold')
  expect(act(newHand('a', 0), chart, { hit: gold, at: timeOf(gold) }).points).toBe(55)
  const long = chart.tiles.findIndex(({ len }) => len > 1)
  const at = timeOf(long)
  expect(act(newHand('a', 0), chart, { held: long, at }).points).toBe(0)
  const start = act(newHand('a', 0), chart, { hit: long, at })
  const held = act(start, chart, { held: long, at: at + 300 })
  expect(held.points).toBe(15 + 10 * chart.tiles[long]!.len)
  expect(act(held, chart, { held: long, at: at + 310 })).toEqual(held)
})

test('serwer i telefon liczą to samo mimo opóźnienia sieci', () => {
  let state = server.init(players(1), 5, 7)
  let own = newHand('p0', 0)
  const random = seededRandom(3)
  const queue: { due: number; input: { hit: number; at: number } | { miss: number; at: number } }[] = []
  chart.tiles.forEach((tile, i) => {
    if (tile.kind === 'empty' || random() < 0.1) return
    const at = timeOf(i) + (random() - 0.5) * 100
    queue.push({ due: at + 250, input: random() < 0.05 ? { miss: 800, at } : { hit: i, at } })
  })
  queue.sort((a, b) => a.input.at - b.input.at)
  for (const { input } of queue) own = act(own, chart, input)
  while (!state.over) {
    while (queue[0] && queue[0].due <= state.time) state = server.input(state, 'p0', queue.shift()!.input)
    state = server.tick(state, 50)
  }
  expect(own.points).toBeGreaterThan(500)
  expect(state.hands[0]!.points).toBe(own.points)
})

test('śmieci i kufle spoza ekranu nic nie dają', () => {
  const state = server.init(players(2), 5, 7)
  for (const bad of [null, 4, {}, { hit: 0 }, { hit: 'x', at: 0 }, { hit: 0.5, at: 0 }, { hit: 999, at: 0 }, { hit: chart.tiles.length - 1, at: 1e9 }, { held: -3, at: 0 }]) {
    expect(server.input(state, 'p0', bad).hands.every(({ points }) => points === 0)).toBe(true)
  }
})

test('cała gra kończy się na czas, a kto myli się rzadziej, wygrywa', () => {
  for (const difficulty of [1, 10]) {
    const random = seededRandom(5)
    let state = server.init(players(4, (i) => i % 2), difficulty, 3)
    const bots = state.hands.map(({ id, team }) => tapBot(id, random, team ? 0.25 : 0.02))
    while (!server.scores(state)) {
      for (const bot of bots) state = bot(state)
      state = server.tick(state, 50)
      expect(Math.max(...state.hands.map(({ done }) => done.length))).toBeLessThan(20)
    }
    expect(state.time).toBeLessThan(DURATION_MS)
    const scores = server.scores(state)!
    expect(scores.p0).toBe(scores.p2)
    expect(scores.p0).toBe(teamPoints(state.hands, 0))
    expect(scores.p0!).toBeGreaterThan(scores.p1!)
  }
  expect(server.scores({ ...server.init(players(2), 5, 1), time: DURATION_MS })).toEqual({ p0: 0, p1: 0 })
  expect(rowAt(chart, chart.times[4]!)).toBe(4)
})
