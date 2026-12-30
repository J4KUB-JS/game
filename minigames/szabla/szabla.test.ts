import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { sabreBot } from './bots.ts'
import {
  BREAK_LOSS,
  DURATION_MS,
  HEIGHT,
  MILK_LOSS,
  ROW,
  SALVOS,
  SALVO_MS,
  SHAKE_AT,
  SHAKE_GAP,
  WIDTH,
  act,
  entry,
  flying,
  hitOf,
  makeThrows,
  newHand,
  poseOf,
  seesMilk,
  server,
  stunMs,
  teamPoints,
  type Input,
  type Throw,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const item = (more: Partial<Throw> = {}): Throw => ({ kind: 'piwo', start: 0, life: 2000, x: 50, drift: 0, peak: 60, lean: 0, spin: 0, extra: 0, ...more })
const me = () => newHand('a', 0)

test('każdy dostaje te same butelki, a wszystkie widać na ekranie', () => {
  expect(makeThrows(5, 7)).toEqual(makeThrows(5, 7))
  expect(makeThrows(5, 7)).not.toEqual(makeThrows(5, 8))
  for (const difficulty of [1, 5, 10]) {
    for (let seed = 0; seed < 30; seed++) {
      for (const one of makeThrows(difficulty, seed)) {
        const { neck } = poseOf(one, one.start + one.life / 2)
        expect(neck.x > 0 && neck.x < WIDTH && neck.y > 12 && neck.y < HEIGHT * 0.65).toBe(true)
        expect(poseOf(one, one.start).neck.y).toBeGreaterThan(HEIGHT)
        // Przed wielkim szampanem powietrze jest już puste.
        expect(one.start + one.life).toBeLessThan(SHAKE_AT + 200)
      }
    }
  }
})

test('liczy się to, czego szabla dotknie najpierw: szyjka czy brzuch', () => {
  const one = item()
  const { neck, belly } = poseOf(one, 1000)
  expect(hitOf(one, 1000, 0, 0, neck.y, 100, neck.y)).toMatchObject({ neck: true, clean: true })
  expect(hitOf(one, 1000, 0, 0, belly.y, 100, belly.y)).toMatchObject({ neck: false, clean: false })
  expect(hitOf(one, 1000, 0, 50, 0, 50, 150)).toMatchObject({ neck: true, clean: false })
  expect(hitOf(one, 1000, 0, 50, 150, 50, 0)).toMatchObject({ neck: false })
  expect(hitOf(one, 1000, 0, 0, neck.y - 12, 100, neck.y - 12)).toBeNull()
  // Przechylona butelka: w poprzek szyjki to już inny kierunek.
  const tilted = item({ lean: 90 })
  const side = poseOf(tilted, 1000).neck
  expect(side.x).toBeCloseTo(60.5)
  expect(hitOf(tilted, 1000, 0, side.x, 0, side.x, 150)).toMatchObject({ neck: true, clean: true })
  expect(entry(50, 50, 10, 0, 50, 100, 50)).toBeCloseTo(0.4)
  expect(entry(50, 50, 10, 0, 50, 30, 50)).toBeNull()
})

test('szereg z salwy da się ściąć jednym prostym machnięciem i nie ma w nim mleka', () => {
  for (const difficulty of [1, 5, 10]) {
    for (let seed = 0; seed < 20; seed++) {
      const throws = makeThrows(difficulty, seed)
      const starts = [...new Set(throws.map(({ start }) => start))].filter((start) => throws.filter((one) => one.start === start).length === ROW)
      expect(starts).toHaveLength(SALVOS.length * 3)
      for (const start of starts) {
        const row = throws.filter((one) => one.start === start)
        const time = start + row[0]!.life / 2
        const [a, b] = [poseOf(row[0]!, time).neck, poseOf(row[ROW - 1]!, time).neck]
        for (const one of row) expect(hitOf(one, time, 1, a.x - 12, a.y, b.x + 12, b.y)).toMatchObject({ neck: true })
      }
      for (const one of throws) if (one.kind === 'mleko') for (const salvo of SALVOS) expect(flying(one, salvo + SALVO_MS / 2)).toBe(false)
    }
  }
})

test('trudniej znaczy więcej mleka i mocniejsze przechyły, a lider widzi dodatkowe mleko', () => {
  const all = (difficulty: number) => Array.from({ length: 30 }, (_, seed) => makeThrows(difficulty, seed)).flat()
  const milk = (difficulty: number) => all(difficulty).filter(({ kind, extra }) => kind === 'mleko' && !extra).length
  const lean = (difficulty: number) => Math.max(...all(difficulty).map((one) => Math.abs(one.lean)))
  expect(milk(10)).toBeGreaterThan(milk(1) * 1.4)
  expect(lean(10)).toBeGreaterThan(lean(1) * 3)
  const extra = all(5).filter((one) => one.extra)
  expect(extra.length).toBeGreaterThan(30)
  expect(extra.every((one) => one.kind === 'mleko' && !seesMilk(one, 0) && seesMilk(one, 1))).toBe(true)
})

test('seria korków podnosi mnożnik, a stłuczona butelka ją zeruje', () => {
  const throws = Array.from({ length: 12 }, () => item())
  const cut = (hand: ReturnType<typeof me>, i: number, neck = true, clean = false) => act(hand, throws, 1, { cut: i, neck, clean, at: 500 + i * 60 })
  const hand = [0, 1, 2, 3, 4].reduce((now, i) => cut(now, i), me())
  expect(hand).toMatchObject({ points: 4 * 10 + 20, streak: 5, opened: 5 })
  expect(cut(hand, 5, true, true).points).toBe(60 + 30)
  // Ta sama butelka liczy się raz.
  expect(cut(hand, 4)).toBe(hand)
  expect(cut(hand, 5, false)).toMatchObject({ points: 60 - BREAK_LOSS, streak: 0, broken: 1 })
  expect(cut(me(), 0, false).points).toBe(0)
  expect(act(me(), [item({ kind: 'szampan' })], 1, { cut: 0, neck: true, clean: true, at: 500 }).points).toBe(35)
})

test('mleko zabiera punkty i na chwilę zalewa oczy', () => {
  const throws = [item({ kind: 'mleko' }), item()]
  const hit = act({ ...me(), points: 100, streak: 9 }, throws, 5, { cut: 0, neck: true, clean: true, at: 500 })
  expect(hit).toMatchObject({ points: 100 - MILK_LOSS, streak: 0, stun: 500 + stunMs(5) })
  expect(act(hit, throws, 5, { cut: 1, neck: true, clean: false, at: 600 })).toBe(hit)
  expect(act(hit, throws, 5, { cut: 1, neck: true, clean: false, at: 1700 }).points).toBe(110 - MILK_LOSS)
})

test('wielkim szampanem można wstrząsać tylko w finale i nie szybciej, niż się da', () => {
  const shake = (hand: ReturnType<typeof me>, at: number) => act(hand, [], 1, { shake: true, at })
  expect(shake(me(), SHAKE_AT - 10).points).toBe(0)
  const once = shake(me(), SHAKE_AT + 100)
  expect(once).toMatchObject({ points: 5, shakes: 1 })
  expect(shake(once, SHAKE_AT + 100 + SHAKE_GAP - 1)).toBe(once)
  expect(shake(once, SHAKE_AT + 100 + SHAKE_GAP).points).toBe(10)
})

test('serwer i telefon liczą to samo mimo opóźnienia, a śmieci niczego nie zmieniają', () => {
  const throws = makeThrows(6, 4)
  const random = seededRandom(1)
  const queue = throws.flatMap((one, i): Input[] =>
    random() < 0.8 ? [{ cut: i, neck: random() < 0.9, clean: random() < 0.5, at: one.start + one.life * (0.3 + random() * 0.4) }] : [],
  )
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
  for (const bad of [null, 4, {}, { cut: 0 }, { cut: 'x', neck: true, at: 0 }, { cut: 0.5, neck: true, at: 0 }, { cut: 9999, neck: true, at: 0 }, { shake: true, at: 1e9 }]) {
    expect(server.input(start, 'p0', bad).hands.every(({ points }) => points === 0)).toBe(true)
  }
})

test('cała gra kończy się na czas, lepsza para wygrywa, a bezczynny ma zero', () => {
  for (const difficulty of [1, 10]) {
    const random = seededRandom(5)
    let state = server.init(players(4, (i) => i % 2), difficulty, 3)
    const bots = state.hands.map(({ id, team }) => sabreBot(id, random, team ? 0.5 : 0.9))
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
