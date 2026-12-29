import { expect, test } from 'vitest'
import { CZAS, NAPINA, RZAD, dotknij, krok, miejsca, nowa, pusc, zaczep, zlap, type Gra } from './logika.ts'

const DT = 1 / 60
const graj = (s: Gra, sek: number, co?: () => void) => {
  for (let t = 0; t < sek && !s.koniec; t += DT) {
    co?.()
    krok(s, DT)
  }
}
/** Trafia każde oczko i puszcza każdy słupek na czas. */
const mistrz = (s: Gra, kto = 0) => () => {
  const p = s.g[kto]!
  if (p.slupek >= 0) return p.poz >= p.slupek + 1.5 ? pusc(s, kto) : undefined
  const i = Math.floor(p.poz)
  if (i >= 0 && !p.oczka[i] && 'os'.includes(s.wzor[i]!) && p.poz >= i + 0.47) dotknij(s, kto)
}

test('równe trafianie rozpędza szydełko, a szalik rośnie bez dziur', () => {
  const s = nowa(1, 5, 1)
  graj(s, 18, mistrz(s))
  expect(s.g[0]!.bieg).toBe(3)
  expect(s.g[0]!.oczka).not.toContain(-1)
  expect(s.g[0]!.haczyki).toBe(2)
})

test('kto nic nie robi, ma same dziury, a bębnienie w ekran nie zastąpi rytmu', () => {
  const nic = nowa(1, 5, 1)
  graj(nic, CZAS + 1)
  expect(nic.koniec).toBe(true)
  const dobry = nowa(1, 5, 1)
  graj(dobry, 20, mistrz(dobry))
  const bebni = nowa(1, 5, 1)
  let n = 0
  graj(bebni, 20, () => {
    if (++n % 6 === 0) dotknij(bebni, 0)
    if (n % 6 === 3) pusc(bebni, 0)
  })
  expect(bebni.g[0]!.cm).toBeLessThan(dobry.g[0]!.cm / 2)
})

test('zaczepiony bez obrony traci oczka, a kłębek złapany w porę odsyła prucie', () => {
  const start = () => {
    const s = nowa(2, 5, 1, 2)
    const [a, b] = [mistrz(s, 0), mistrz(s, 1)]
    graj(s, 12, () => (a(), b()))
    return s
  }
  const cm = (s: Gra) => s.g.map((p) => p.cm)

  const s = start()
  const przed = cm(s)
  expect(zaczep(s, 0, 1)).toBe(true)
  expect(zaczep(s, 0, 1)).toBe(false)
  graj(s, NAPINA + 2)
  expect(cm(s)[1]).toBeLessThan(przed[1]! - 8)

  const o = start()
  const bylo = cm(o)
  zaczep(o, 0, 1)
  graj(o, NAPINA - 0.2)
  zlap(o, 1, true)
  o.ev = []
  graj(o, 0.4)
  expect(o.ev.some((e) => e.typ === 'odbicie')).toBe(true)
  expect(o.g[0]!.cm).toBeLessThan(bylo[0]!)
})

test('po pruciu długość zgadza się z oczkami, a słupek nie zostaje przecięty', () => {
  for (let seed = 1; seed < 9; seed++) {
    const s = nowa(8, 6, seed, 0)
    graj(s, CZAS + 1, () => {
      for (const p of s.g) {
        const cm = p.oczka.reduce<number>((suma, o) => suma + { [-1]: 0, 0: 0, 1: 0.5, 2: 1, 3: 1.5 }[o], 0)
        expect(p.cm).toBeCloseTo(cm, 5)
        expect(p.oczka.length % RZAD === 0 || s.wzor[p.oczka.length - 1] !== 's' || p.slupek >= 0).toBe(true)
      }
    })
    expect(s.koniec).toBe(true)
    expect(miejsca(s)[0]!.cm).toBeGreaterThan(20)
  }
})
