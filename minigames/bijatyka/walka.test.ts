import { expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import { mysl, nowyBot } from './bot.ts'
import { krok, nowaWalka, type Akcja, type Walka, type Wejscie, type Zdarzenie } from './walka.ts'

/** Prowadzi walkę przez `ile` kroków i zbiera zdarzenia. */
function graj(s: Walka, ile: number, ja: (t: number) => Wejscie = () => ({}), on: (t: number) => Wejscie = () => ({})) {
  const ev: Zdarzenie[] = []
  for (let t = 0; t < ile; t++) {
    krok(s, [ja(t), on(t)])
    ev.push(...s.ev)
  }
  return ev
}
const blisko = () => {
  const s = nowaWalka(1800)
  graj(s, 40)
  return s
}
const raz = (akcja: Akcja, kiedy = 0) => (t: number): Wejscie => ({ akcja: t === kiedy ? akcja : null })
const typy = (ev: Zdarzenie[]) => ev.map(({ typ }) => typ)

test('cztery stuknięcia dają serię, która przewraca', () => {
  const s = blisko()
  const ev = graj(s, 170, (t) => ({ akcja: t % 14 === 0 && t < 60 ? 'cios' : null }))
  expect(ev.filter(({ typ }) => typ === 'trafienie').slice(0, 4).map(({ n }) => n)).toEqual([0, 1, 2, 3])
  expect(typy(ev)).toContain('ziemia')
  expect(s.w[1].hp).toBeLessThan(82)
})

test('podbicie i stukanie bije w powietrzu, a trzeci cios wbija w ziemię', () => {
  const s = blisko()
  const ev = graj(s, 130, (t) => ({ akcja: t === 0 ? 'podbicie' : t > 15 && t % 12 === 0 && t < 90 ? 'cios' : null }))
  expect(ev.filter(({ co, typ }) => co === 'powietrze' && typ === 'trafienie').map(({ n }) => n)).toEqual([0, 1, 2])
})

test('blok zatrzymuje cios, doskok przełamuje blok, a blok w ostatniej chwili to kontra', () => {
  const trzyma = () => ({ trzyma: true })
  let s = blisko()
  expect(typy(graj(s, 40, raz('cios', 20), trzyma))).toContain('blok')
  expect(s.w[1].hp).toBeGreaterThan(98)
  s = blisko()
  expect(typy(graj(s, 60, raz('doskok', 20), trzyma))).toContain('przelamanie')
  s = blisko()
  const ev = graj(s, 40, raz('cios', 20), (t) => ({ trzyma: t >= 21 }))
  expect(typy(ev)).toContain('kontra')
  expect(s.w[1].hp).toBe(100)
})

test('mocny po ciosach kończy serię, a po wybiciu wbija w ziemię', () => {
  let s = blisko()
  let ev = graj(s, 100, (t) => ({ akcja: t === 0 || t === 14 ? 'cios' : t === 28 ? 'doskok' : null }))
  expect(ev.filter(({ typ }) => typ === 'trafienie').map(({ co, n }) => `${co}${n}`)).toEqual(['cios0', 'cios1', 'cios3'])
  s = blisko()
  ev = graj(s, 100, (t) => ({ akcja: t === 0 ? 'podbicie' : t === 26 ? 'cios' : t === 40 ? 'doskok' : null }))
  expect(ev.filter(({ typ }) => typ === 'trafienie').map(({ co, n }) => `${co}${n}`)).toEqual(['podbicie0', 'powietrze0', 'powietrze2'])
})

test('odbicie wyrywa z serii raz na walkę i odrzuca rywala', () => {
  const s = blisko()
  const bij = (t: number): Wejscie => ({ akcja: t % 14 === 0 ? 'cios' : null })
  const ev = graj(s, 80, bij, (t) => ({ akcja: s.w[1].seria >= 2 && t % 3 === 0 ? 'odbicie' : null }))
  expect(ev.filter(({ typ }) => typ === 'odbicie')).toHaveLength(1)
  expect(s.w[1].odbicia).toBe(0)
  expect(ev.filter(({ typ }) => typ === 'trafienie')).toHaveLength(2)
  graj(s, 90)
  expect(typy(graj(s, 90, bij, () => ({ akcja: 'odbicie' })))).not.toContain('odbicie')
})

test('bez serii i w superataku odbicia nie ma', () => {
  const s = blisko()
  expect(typy(graj(s, 20, undefined, raz('odbicie')))).not.toContain('odbicie')
  s.w[0].pasek = 100
  expect(typy(graj(s, 200, raz('super'), (t) => ({ akcja: t < 150 ? 'odbicie' : null })))).not.toContain('odbicie')
})

test('odskok ucieka przed ciosem', () => {
  const s = blisko()
  expect(typy(graj(s, 30, raz('cios', 1), raz('odskok')))).not.toContain('trafienie')
})

test('superatak wymaga pełnego paska i mocno boli', () => {
  const s = blisko()
  expect(typy(graj(s, 30, raz('super')))).not.toContain('super')
  s.w[0].pasek = 100
  const ev = graj(s, 260, raz('super'))
  expect(ev.filter(({ typ }) => typ === 'superhit')).toHaveLength(8)
  expect(s.w[1].hp).toBeLessThan(75)
  expect(s.w[1].hp).toBeGreaterThan(50)
})

test('boty kończą walkę na czas, stan jest zdrowy, a mocniejszy wygrywa częściej', () => {
  let mocny = 0
  for (let seed = 1; seed <= 40; seed++) {
    const los = seededRandom(seed)
    const s = nowaWalka(720)
    const b = [nowyBot(), nowyBot()] as const
    let kroki = 0
    while (!s.koniec && kroki++ < 60 * 30) {
      krok(s, [mysl(s, 0, b[0], 9, los), mysl(s, 1, b[1], 2, los)])
      for (const w of s.w) {
        expect(Number.isFinite(w.x + w.y + w.hp)).toBe(true)
        expect(Math.abs(w.x)).toBeLessThanOrEqual(236)
      }
      expect(s.w[1].x).toBeGreaterThan(s.w[0].x)
    }
    expect(s.koniec).toBe(true)
    if (s.wygral === 0) mocny++
  }
  expect(mocny).toBeGreaterThan(28)
})

test('nie ma serii bez końca: najdłuższa bez superataku to osiem ciosów', () => {
  for (const co of [['cios'], ['podbicie', 'cios', 'cios', 'cios'], ['doskok', 'podbicie', 'cios', 'cios', 'cios'], ['cios', 'cios', 'podbicie', 'cios', 'cios', 'cios'], ['cios', 'cios', 'doskok'], ['podbicie', 'cios', 'cios', 'doskok', 'doskok']] as Akcja[][])
    for (const coIle of [7, 8, 10, 12, 14, 16, 18, 20, 22, 25]) {
      const s = nowaWalka(720)
      let najdluzsza = 0
      for (let t = 0; t < 700 && !s.koniec; t++) {
        krok(s, [{ akcja: t % coIle ? null : co[(t / coIle) % co.length] }, {}])
        najdluzsza = Math.max(najdluzsza, s.w[1].seria)
      }
      expect(najdluzsza).toBeLessThanOrEqual(8)
    }
})
