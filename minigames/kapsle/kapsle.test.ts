import { describe, expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { CAP, DURATION_MS, END_MS, TABLE, init, input, isReady, scores, tick, type Cap, type Shot, type State } from './logic.ts'

const TICK_MS = 50

const makePlayers = (count: number): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Gracz ${i + 1}`, bg: '#fff', ink: '#17120e', team: i }))

const cap = (id: string, x: number, y: number, rest: Partial<Cap> = {}): Cap => ({ id, x, y, vx: 0, vy: 0, wait: 0, out: 0, ...rest })
const table = (caps: Cap[], rest: Partial<State> = {}): State => ({ t: 0, difficulty: 1, r: TABLE, caps, ...rest })

function run(state: State, ms: number): State {
  for (let t = 0; t < ms; t += TICK_MS) state = tick(state, TICK_MS)
  return state
}

describe('start', () => {
  test('to samo ziarno daje ten sam stół, a kapsle na siebie nie nachodzą', () => {
    expect(init(makePlayers(8), 5, 7)).toEqual(init(makePlayers(8), 5, 7))
    expect(init(makePlayers(8), 5, 7)).not.toEqual(init(makePlayers(8), 5, 8))
    for (let count = 2; count <= 8; count++) {
      const { caps } = init(makePlayers(count), 5, count)
      for (const a of caps)
        for (const b of caps) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(CAP * 2)
    }
  })
})

describe('strzał', () => {
  const start = table([cap('a', 0, 0), cap('b', 0, 60)])

  test('rusza własny kapsel, a następny dopiero po zwolnieniu i odnowieniu', () => {
    const fired = input(start, 'a', { x: 0.5, y: 0 })
    expect(fired.caps[0]!.vx).toBeGreaterThan(0)
    expect(fired.caps[1]).toEqual(start.caps[1])
    expect(start.caps[0]!.vx).toBe(0)
    expect(input(fired, 'a', { x: -1, y: 0 })).toBe(fired)
    const later = run(fired, 1500)
    expect(isReady(later.caps[0]!)).toBe(true)
    expect(input(later, 'a', { x: -1, y: 0 }).caps[0]!.vx).toBeLessThan(0)
  })

  test('wszyscy mogą strzelić w tej samej chwili', () => {
    const both = input(input(start, 'a', { x: 1, y: 0 }), 'b', { x: -1, y: 0 })
    expect(both.caps.map((c) => Math.sign(c.vx))).toEqual([1, -1])
  })

  test('zbyt duża siła jest przycięta do największej', () => {
    expect(input(start, 'a', { x: 5000, y: 0 })).toEqual(input(start, 'a', { x: 1, y: 0 }))
  })

  test.each([
    null,
    undefined,
    7,
    'x',
    [],
    {},
    { x: 1 },
    { x: '1', y: 0 },
    { x: NaN, y: 0 },
    { x: Infinity, y: 0 },
    { x: 1e308, y: 1e308 * 1.7 },
    { x: 0, y: 0 },
  ])('złe wejście %j niczego nie zmienia', (bad) => {
    expect(input(start, 'a', bad)).toBe(start)
  })

  test('nie da się strzelić odpadłym ani nieznanym kapslem', () => {
    const state = table([cap('a', 120, 0, { out: 500 }), cap('b', 0, 0), cap('c', 40, 0)])
    expect(input(state, 'a', { x: 1, y: 0 })).toBe(state)
    expect(input(state, 'obcy', { x: 1, y: 0 })).toBe(state)
    expect(input(state, '__proto__', { x: 1, y: 0 })).toBe(state)
  })
})

describe('ruch', () => {
  test('trafiony kapsel przejmuje pęd', () => {
    const after = run(input(table([cap('a', -25, 0), cap('b', 0, 0)]), 'a', { x: 1, y: 0 }), 1000)
    expect(after.caps[1]!.x).toBeGreaterThan(20)
    expect(after.caps[0]!.x).toBeLessThan(after.caps[1]!.x - CAP)
  })

  test('szybki kapsel nie przelatuje przez inny, nawet przy spóźnionym ticku', () => {
    for (const dtMs of [50, 100, 250]) {
      let state = table([cap('a', -60, 0, { vx: 480 }), cap('b', 0, 0)])
      for (let t = 0; t < 250; t += dtMs) state = tick(state, dtMs)
      expect(state.caps[1]!.vx).toBeGreaterThan(100)
      expect(state.caps[0]!.x).toBeLessThan(state.caps[1]!.x)
    }
  })

  test('zły czas kroku niczego nie psuje', () => {
    const state = init(makePlayers(2), 5, 1)
    for (const dtMs of [0, -50, NaN]) expect(tick(state, dtMs)).toBe(state)
  })
})

describe('wynik', () => {
  test('później odpaść znaczy lepiej, a ostatni na stole wygrywa', () => {
    const result = scores(table([cap('a', 0, 0, { out: 4000 }), cap('b', 90, 0), cap('c', 0, 0, { out: 9000 })]))!
    expect(result.b).toBeGreaterThan(result.c!)
    expect(result.c).toBeGreaterThan(result.a!)
  })

  test('odpadli w tym samym ticku mają remis', () => {
    const state = tick(table([cap('a', 99, 0, { vx: 170 }), cap('b', -96, 0, { vx: -170 }), cap('c', 0, 0)]), TICK_MS)
    const result = scores(state)!
    expect(result.a).toBe(result.b)
    expect(result.c).toBeGreaterThan(result.a!)
  })

  test('po czasie wyżej jest ten, kto bliżej środka, i nikt już nie strzela', () => {
    const state = run(table([cap('a', 9, 9), cap('b', -2, -9), cap('c', 90, 0, { out: 100 })], { t: END_MS - 100, r: 16 }), 500)
    const result = scores(state)!
    expect(result.b).toBeGreaterThan(result.a!)
    expect(result.a).toBeGreaterThan(result.c!)
    expect(input(state, 'a', { x: 1, y: 0 })).toBe(state)
    expect(END_MS).toBeLessThanOrEqual(DURATION_MS)
  })

  test('gra bez wyniku oddaje null', () => {
    expect(scores(init(makePlayers(3), 5, 1))).toBeNull()
  })
})

type Bot = (state: State, me: Cap, random: () => number) => Shot

const randomBot: Bot = (_, _me, random) => {
  const angle = random() * Math.PI * 2
  const power = random()
  return { x: Math.cos(angle) * power, y: Math.sin(angle) * power }
}

/** Celuje w najbliższego rywala z błędem do około 15 stopni: bliżej tego, jak grają ludzie. */
const aimingBot: Bot = (state, me, random) => {
  const rivals = state.caps.filter((c) => !c.out && c !== me)
  const gap = (c: Cap) => Math.hypot(c.x - me.x, c.y - me.y)
  const rival = rivals.sort((a, b) => gap(a) - gap(b))[0]!
  const angle = Math.atan2(rival.y - me.y, rival.x - me.x) + (random() - 0.5) * 0.5
  const power = 0.4 + random() * 0.6
  return { x: Math.cos(angle) * power, y: Math.sin(angle) * power }
}

/** Gra do końca. Gotowy kapsel strzela średnio po 0,8 s, bo tyle trwa odciągnięcie. */
function play(count: number, difficulty: number, seed: number, bot: Bot) {
  const random = seededRandom(seed + 1_000_000)
  let state = init(makePlayers(count), difficulty, seed)
  let bytes = 0
  while (!scores(state)) {
    for (const me of state.caps) if (isReady(me) && random() < TICK_MS / 800) state = input(state, me.id, bot(state, me, random))
    state = tick(state, TICK_MS)
    bytes = Math.max(bytes, JSON.stringify(state).length)
  }
  return { ms: state.t, early: state.caps.filter((c) => c.out && c.out <= 3000).length, bytes }
}

describe.each([
  ['losowe strzały', randomBot],
  ['celujący gracze', aimingBot],
] as const)('balans: %s, po 200 gier', (name, bot) => {
  test.each([2, 4, 8].flatMap((count) => [1, 5, 10].map((difficulty) => [count, difficulty] as const)))(
    '%i graczy, trudność %i',
    (count, difficulty) => {
      const games = Array.from({ length: 200 }, (_, seed) => play(count, difficulty, seed, bot))
      const times = games.map((g) => g.ms).sort((a, b) => a - b)
      const median = times[100]! / 1000
      const rushed = games.filter((g) => g.early > count / 2).length
      const early = games.reduce((sum, g) => sum + g.early, 0) / (200 * count)
      if (process.env.KAPSLE_LOG)
        console.log(
          `${name} | ${count} os. | tr. ${difficulty} | mediana ${median} s | p10 ${times[20]! / 1000} | p90 ${times[180]! / 1000} | odpadli do 3 s ${(early * 100).toFixed(1)}% | gier z większością do 3 s ${rushed} | stan do ${Math.max(...games.map((g) => g.bytes))} B`,
        )
      expect(times.at(-1)).toBeLessThanOrEqual(DURATION_MS)
      expect(early).toBeLessThan(0.5)
      expect(rushed).toBeLessThan(20)
      expect(median).toBeGreaterThanOrEqual(10)
      expect(median).toBeLessThanOrEqual(35)
    },
  )
})
