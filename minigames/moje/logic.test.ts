import { expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import { ruchBota, stworzBota } from './boty.ts'
import { FANTY, GRA_S, LEGENDA, LEGENDA_S, WYNIK_S, init, input, naStoliku, niesiony, scores, stolik, tick, type Fant, type State } from './logic.ts'

const gracze = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `g${i}`, name: `G${i}`, bg: '#1f3bff', ink: '#fff', team: 0 }))
const fant = (inne: Partial<Fant>): Fant => ({ n: 900, typ: 2, x: 200, y: 300, vx: 0, vy: 0, h: null, b: null, m: 0, skad: null, rzut: null, z: 0, ...inne })
/** Dwóch graczy bez fantów na podłodze. */
function pusto(...f: Fant[]): State {
  return { ...init(gracze(2), 5, 1), f, nastepny: 99 }
}
const idz = (s: State, s2: number) => {
  for (let i = 0; i < s2 * 20; i++) s = tick(s, 50)
  return s
}

test('fant doniesiony na stolik daje punkty, a na podłodze nie', () => {
  let s = pusto(fant({ x: 160 }))
  s = idz(input(s, 'g0', { k: [1, 0] }), 0.3)
  expect(niesiony(s, 'g0')?.n).toBe(900)
  expect(s.g[0]!.p).toBe(0)
  s = idz(input(s, 'g0', { k: [-1, 0] }), 1.5)
  expect(naStoliku(s, 'g0')).toHaveLength(1)
  const p = s.g[0]!.p
  s = idz(s, 1)
  expect(s.g[0]!.p - p).toBeCloseTo(FANTY[2].ile, 5)
})

test('kradzież trwa chwilę, a szarża właściciela oddaje mu fanta', () => {
  let s = pusto(fant({ b: 'g1', m: 0, x: stolik(1, 2).x - 22, y: 286 }))
  Object.assign(s.g[0]!, { x: 325, y: 290 })
  Object.assign(s.g[1]!, { x: 240, y: 290 })
  s = tick(s, 50)
  expect(s.z.at(-1)).toMatchObject({ typ: 'alarm', kto: 'g0', kogo: 'g1' })
  s = idz(s, 0.9)
  expect(niesiony(s, 'g0')?.skad).toBe('g1')
  s = tick(input(s, 'g1', { k: [1, 0], s: 1 }), 200)
  expect(s.g[0]!.lezy).toBeGreaterThan(0)
  expect(naStoliku(s, 'g1')).toHaveLength(1)
  expect(s.z.map((z) => z.typ)).toContain('odzyskal')
})

test('kaczki nie da się ukraść, a każdy zaczyna z jedną', () => {
  const s = init(gracze(3), 5, 1)
  for (const { id } of s.g) expect(naStoliku(s, id).map((f) => f.typ)).toEqual([0])
  Object.assign(s.g[0]!, { x: stolik(1, 3).x - 22, y: stolik(1, 3).y - 14 })
  const po = idz({ ...s, f: s.f.filter((f) => f.b), nastepny: 99 }, 2)
  expect(naStoliku(po, 'g1')).toHaveLength(1)
})

test('pełny stolik wymienia najtańszego, a gorszego nie przyjmuje', () => {
  const pelny = [0, 1, 2, 3].map((m) => fant({ n: m + 1, typ: m + 1, b: 'g0', m }))
  let s = pusto(...pelny, fant({ typ: 5, h: 'g0' }))
  s.g[0]!.x = 60
  s = tick(s, 50)
  expect(naStoliku(s, 'g0').map((f) => f.typ).sort()).toEqual([2, 3, 4, 5])
  s = pusto(...pelny, fant({ typ: 0, h: 'g0' }))
  s.g[0]!.x = 60
  s = tick(s, 50)
  expect(niesiony(s, 'g0')?.typ).toBe(0)
})

test('zepsuty ruch niczego nie psuje', () => {
  const s = init(gracze(2), 5, 1)
  for (const zly of [null, 5, {}, { k: 'x' }, { k: [1] }, { k: [Infinity, 0] }, { k: [null, 1] }]) expect(input(s, 'g0', zly).g).toEqual(s.g)
  expect(input(s, 'obcy', { k: [1, 0] })).toBe(s)
  const g = input(s, 'g0', { k: [100, 0] }).g[0]!
  expect(g.kx).toBe(1)
})

test.each([2, 5, 8])('boty rozgrywają całą rundę we %i: kradną, biją się i nikt nie zostaje z niczym', (n) => {
  let kradziezy = 0
  let becow = 0
  let wynik: Record<string, number> = {}
  for (let seed = 1; seed <= 4; seed++) {
    let s = init(gracze(n), 5, seed)
    const los = seededRandom(seed)
    const boty = s.g.map((g) => stworzBota(g.id, 0.6, los))
    let widziane = 0
    while (!scores(s)) {
      for (const b of boty) {
        const r = ruchBota(b, s, 0.05)
        if (r) s = input(s, b.id, r)
      }
      s = tick(s, 50)
      for (const z of s.z) {
        if (z.n <= widziane) continue
        widziane = z.n
        if (z.typ === 'kradnie') kradziezy++
        if (z.typ === 'bec') becow++
      }
      for (const g of s.g) expect(s.f.filter((f) => f.h === g.id).length).toBeLessThanOrEqual(1)
      for (const g of s.g) expect(naStoliku(s, g.id).length).toBeLessThanOrEqual(4)
    }
    expect(s.t).toBeLessThan(GRA_S + WYNIK_S + 0.1)
    expect(s.t).toBeGreaterThan(LEGENDA_S)
    expect(s.f.filter((f) => f.typ === LEGENDA)).toHaveLength(1)
    wynik = scores(s)!
    expect(Math.min(...Object.values(wynik))).toBeGreaterThan(30)
  }
  expect(kradziezy).toBeGreaterThan(4)
  expect(becow).toBeGreaterThan(4)
})
