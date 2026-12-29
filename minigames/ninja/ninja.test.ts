import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { cutBot } from './bots.ts'
import {
  BOMB_LOSS,
  DURATION_MS,
  HEIGHT,
  MELON_AT,
  MELON_GAP,
  STORMS,
  STORM_MS,
  WIDTH,
  act,
  distance,
  flying,
  makeThrows,
  newHand,
  reachOf,
  seesBomb,
  server,
  spotOf,
  stunMs,
  teamPoints,
  type Input,
  type Throw,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const item = (more: Partial<Throw> = {}): Throw => ({ kind: 'cytryna', start: 0, life: 2000, x: 50, drift: 0, peak: 40, spin: 0, extra: 0, ...more })
const me = () => newHand('a', 0)

test('każdy dostaje te same rzuty, a wszystkie widać na ekranie', () => {
  expect(makeThrows(5, 7)).toEqual(makeThrows(5, 7))
  expect(makeThrows(5, 7)).not.toEqual(makeThrows(5, 8))
  for (const difficulty of [1, 5, 10]) {
    for (let seed = 0; seed < 30; seed++) {
      for (const one of makeThrows(difficulty, seed)) {
        const top = spotOf(one, one.start + one.life / 2)
        expect(top.x > 10 && top.x < WIDTH - 10 && top.y > 15 && top.y < HEIGHT * 0.6).toBe(true)
        expect(spotOf(one, one.start).y).toBeGreaterThan(HEIGHT)
        // Przed arbuzem powietrze jest już puste.
        expect(one.start + one.life).toBeLessThan(MELON_AT + 200)
      }
    }
  }
})

test('w szale nie ma bomb, a trudniej znaczy więcej bomb i szybszy lot', () => {
  const all = (difficulty: number) => Array.from({ length: 30 }, (_, seed) => makeThrows(difficulty, seed)).flat()
  for (const one of all(10)) {
    if (one.kind !== 'bomba') continue
    for (const storm of STORMS) expect(flying(one, storm + STORM_MS / 2)).toBe(false)
  }
  const bombs = (difficulty: number) => all(difficulty).filter(({ kind, extra }) => kind === 'bomba' && !extra).length
  expect(bombs(10)).toBeGreaterThan(bombs(1) * 1.5)
  expect(all(10)[0]!.life).toBeLessThan(all(1)[0]!.life)
})

test('lider ma dodatkowe bomby i krótszy nóż', () => {
  const extra = makeThrows(5, 3).filter((one) => one.extra)
  expect(extra.length).toBeGreaterThan(3)
  expect(extra.every((one) => one.kind === 'bomba' && !seesBomb(one, 0) && seesBomb(one, 1))).toBe(true)
  expect(reachOf('cytryna', 1)).toBeLessThan(reachOf('cytryna', 0))
})

test('kilka owoców jednym ruchem daje kombo, a nowy ruch albo przerwa zaczyna od nowa', () => {
  const throws = Array.from({ length: 6 }, () => item())
  const cut = (hand: ReturnType<typeof me>, i: number, at: number, swipe = 1) => act(hand, throws, 1, { cut: i, swipe, at })
  let hand = [0, 1, 2, 3].reduce((now, i) => cut(now, i, 500 + i * 60), me())
  expect(hand).toMatchObject({ points: 10 + 10 + 20 + 25, combo: 4, best: 4, cuts: 4 })
  expect(cut(hand, 4, 700, 2).combo).toBe(1)
  expect(cut(hand, 4, 1400).combo).toBe(1)
  // Ten sam owoc liczy się raz.
  expect(cut(hand, 3, 720)).toBe(hand)
  hand = act(me(), [item({ kind: 'zloty' })], 1, { cut: 0, swipe: 1, at: 500 })
  expect(hand.points).toBe(50)
})

test('bomba zabiera punkty i na chwilę blokuje nóż, ale nie schodzi się pod zero', () => {
  const throws = [item({ kind: 'bomba' }), item()]
  const hit = act({ ...me(), points: 100 }, throws, 5, { cut: 0, swipe: 1, at: 500 })
  expect(hit).toMatchObject({ points: 100 - BOMB_LOSS, combo: 0, stun: 500 + stunMs(5) })
  expect(act(hit, throws, 5, { cut: 1, swipe: 1, at: 600 })).toBe(hit)
  expect(act(hit, throws, 5, { cut: 1, swipe: 1, at: 1500 }).points).toBe(110 - BOMB_LOSS)
  expect(act(me(), throws, 5, { cut: 0, swipe: 1, at: 500 }).points).toBe(0)
})

test('arbuza można siekać tylko w finale i nie szybciej, niż się da', () => {
  const hack = (hand: ReturnType<typeof me>, at: number) => act(hand, [], 1, { melon: true, at })
  expect(hack(me(), MELON_AT - 10).points).toBe(0)
  const once = hack(me(), MELON_AT + 100)
  expect(once).toMatchObject({ points: 5, melon: 1 })
  expect(hack(once, MELON_AT + 100 + MELON_GAP - 1)).toBe(once)
  expect(hack(once, MELON_AT + 100 + MELON_GAP).points).toBe(10)
})

test('szybkie machnięcie trafia we wszystko po drodze', () => {
  expect(distance(50, 50, 0, 50, 100, 50)).toBe(0)
  expect(distance(50, 58, 0, 50, 100, 50)).toBe(8)
  expect(distance(110, 50, 0, 50, 100, 50)).toBe(10)
  expect(distance(3, 4, 0, 0, 0, 0)).toBe(5)
})

test('serwer i telefon liczą to samo mimo opóźnienia, a śmieci niczego nie zmieniają', () => {
  const throws = makeThrows(6, 4)
  const random = seededRandom(1)
  const queue = throws.flatMap((one, i): Input[] => (random() < 0.8 ? [{ cut: i, swipe: Math.floor(one.start / 500), at: one.start + one.life * (0.3 + random() * 0.4) }] : []))
  queue.sort((a, b) => a.at - b.at)
  const own = queue.reduce((hand, input) => act(hand, throws, 6, input), newHand('p0', 0))
  let state = server.init(players(1), 6, 4)
  while (!state.over) {
    while (queue[0] && queue[0].at + 200 <= state.time) state = server.input(state, 'p0', queue.shift())
    state = server.tick(state, 50)
  }
  expect(own.points).toBeGreaterThan(200)
  expect(state.hands[0]).toEqual(own)
  const start = server.init(players(2), 5, 7)
  for (const bad of [null, 4, {}, { cut: 0 }, { cut: 'x', swipe: 1, at: 0 }, { cut: 0.5, swipe: 1, at: 0 }, { cut: 9999, swipe: 1, at: 0 }, { melon: true, at: 1e9 }]) {
    expect(server.input(start, 'p0', bad).hands.every(({ points }) => points === 0)).toBe(true)
  }
})

test('cała gra kończy się na czas, lepsza para wygrywa, a bezczynny ma zero', () => {
  for (const difficulty of [1, 10]) {
    const random = seededRandom(5)
    let state = server.init(players(4, (i) => i % 2), difficulty, 3)
    const bots = state.hands.map(({ id, team }) => cutBot(id, random, team ? 0.5 : 0.9))
    while (!server.scores(state)) {
      for (const bot of bots) state = bot(state)
      state = server.tick(state, 50)
    }
    expect(state.time).toBeLessThan(DURATION_MS)
    const scores = server.scores(state)!
    expect(scores.p0).toBe(teamPoints(state.hands, 0))
    expect(scores.p0).toBe(scores.p2)
    expect(scores.p0!).toBeGreaterThan(scores.p1!)
  }
  expect(server.scores({ ...server.init(players(2), 5, 1), time: DURATION_MS })).toEqual({ p0: 0, p1: 0 })
})
