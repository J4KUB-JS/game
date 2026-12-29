import { expect, test } from 'vitest'
import { MAPA, narysujMape } from './mapa.ts'
import { torOf } from './tor.ts'

const tory = [...new Set(Array.from({ length: 20 }, (_, seed) => torOf(seed)))]

test('mapa każdego toru jest zamkniętą pętlą bez przeskoków', () => {
  expect(tory).toHaveLength(2)
  for (const tor of tory) {
    const { gdzie, w, h } = narysujMape(tor)
    expect(Math.max(w, h)).toBeCloseTo(MAPA)
    for (let d = -20; d < 2 * tor.N; d++) {
      const a = gdzie(d)
      const b = gdzie(d + 1)
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1)
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.y).toBeLessThanOrEqual(h + 0.001)
    }
  }
})

test('odległe miejsca toru nie leżą na mapie jedno na drugim', () => {
  for (const tor of tory) {
    const { gdzie } = narysujMape(tor)
    for (let a = 0; a < tor.N; a += 12)
      for (let b = a + 12; b < tor.N; b += 12) {
        if (Math.abs(tor.gap(a, b)) < 100) continue
        const [p, q] = [gdzie(a), gdzie(b)]
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(9)
      }
  }
})
