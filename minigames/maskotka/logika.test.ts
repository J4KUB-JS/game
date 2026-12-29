import { expect, test } from 'vitest'
import { RZEDOW, WZORY, bota, ocena, opis, wybierz, zWzoru } from './logika.ts'

test.each(WZORY)('$nazwa: wierna kopia ma 100%, a klocek bez oczu mało', (w) => {
  expect(ocena(w, zWzoru(w))).toBe(100)
  expect(ocena(w, { rzedy: Array(RZEDOW).fill(0.6), czesci: [] })).toBeLessThan(45)
  expect(w.czesci.length).toBeLessThanOrEqual(5)
  // Oczy przyszyte w odwrotnej kolejności to te same oczy
  expect(ocena(w, { ...zWzoru(w), czesci: [...w.czesci].reverse() })).toBe(100)
})

test('lepszy bot robi lepsze maskotki, a każdy wynik ma opis', () => {
  const srednia = (q: number) => WZORY.reduce((s, w, i) => s + [1, 2, 3, 4, 5].reduce((x, k) => x + ocena(w, bota(w, q, k * 10 + i)), 0), 0) / 30
  expect(srednia(1)).toBeGreaterThan(srednia(0.5) + 5)
  expect(srednia(0.5)).toBeGreaterThan(srednia(0) + 5)
  for (let p = 0; p <= 100; p++) expect(opis(p, p)).toBeTruthy()
})

test('ten sam seed daje wszystkim ten sam wzór, a w wielu grach trafiają się wszystkie', () => {
  expect(wybierz(7)).toEqual(wybierz(7))
  const wzory = Array.from({ length: 200 }, (_, i) => wybierz(i * 31))
  expect(new Set(wzory.map((w) => w.nazwa)).size).toBe(WZORY.length)
  for (const w of wzory) for (const x of zWzoru(w).rzedy) expect(x).toBeLessThanOrEqual(1)
})
