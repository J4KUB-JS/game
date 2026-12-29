import { expect, test } from 'vitest'
import { COLORS } from '../../src/shared/config.ts'
import { init, input, scores, tick, type State } from './logic.ts'
import { DURATION_MS, SZYCIE_DO, SZYCIE_OD, WZOR_S, bota, ileRzad, zWzoru } from './logika.ts'

const gracze = ['a', 'b', 'c'].map((id, i) => ({ id, ...COLORS[i]!, name: id, team: 0 }))
const doCzasu = (s: State, t: number) => {
  while (s.t < t) s = tick(s, 50)
  return s
}
const idealny = ({ wzor }: State) => {
  const m = zWzoru(wzor)
  return { r: m.rzedy, c: m.czesci.map(({ x, y }) => [x, y]) }
}

test('gdy wszyscy skończą, rewia zaczyna się wcześniej, a wierniejsza maskotka wygrywa', () => {
  let s = doCzasu(init(gracze, 5, 3), SZYCIE_OD + 1)
  s = input(s, 'a', idealny(s))
  const b = bota(s.wzor, 0, 5)
  for (const id of ['b', 'c']) s = input(s, id, { r: b.rzedy, c: b.czesci.map(({ x, y }) => [x, y]) })
  s = tick(s, 50)
  expect(s.rewia).toBeLessThan(SZYCIE_OD + 3)
  expect(scores(s)).toBeNull()
  s = doCzasu(s, s.rewia! + 10)
  const w = scores(s)!
  expect(w.a).toBe(100)
  expect(w.b).toBeLessThan(80)
  expect(w.b).toBe(w.c)
})

test('kto nic nie zrobił, ma 0, a gra kończy się przed limitem', () => {
  let s = init(gracze, 5, 9)
  s = doCzasu(s, SZYCIE_DO)
  s = input(s, 'a', idealny(s))
  while (!scores(s)) s = tick(s, 50)
  expect(scores(s)).toEqual({ a: 100, b: 0, c: 0 })
  // Zapas, żeby na rewii nie wyskoczyło czerwone odliczanie
  expect(s.t * 1000).toBeLessThan(DURATION_MS - 5000)
})

test('nie da się wyprzedzić czasu, zmienić gotowego rzędu ani zepsuć stanu', () => {
  let s = doCzasu(init(gracze, 5, 3), WZOR_S + ileRzad(0) + 0.1)
  s = input(s, 'a', { r: Array(18).fill(0.5), c: [[0, 0]] })
  expect(s.gracze.a).toEqual({ r: [0.5], c: [] })
  s = input(s, 'a', { r: [0.9], c: [] })
  expect(s.gracze.a!.r).toEqual([0.5])
  for (const zly of [null, 5, {}, { r: 'x', c: [] }, { r: ['x', 0.5], c: [] }, { r: [null], c: [] }]) {
    s = input(s, 'a', zly)
    s = input(s, 'b', zly)
  }
  expect(s.gracze.b!.r).toEqual([])
  expect(input(s, 'obcy', { r: [], c: [] })).toBe(s)
  s = doCzasu(s, SZYCIE_OD + 1)
  s = input(s, 'a', { r: Array(18).fill(5), c: [[9, -9], ['x', 1]] })
  expect(s.gracze.a!.c).toEqual([])
})
