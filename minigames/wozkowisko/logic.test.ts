import { describe, expect, test } from 'vitest'
import { COLORS } from '../../src/shared/config.ts'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { jedz, nowyKierowca, poziom, traf, type Kierowca } from './fizyka.ts'
import { DURATION_MS, init, input, kolejnosc, losuj, scores, tick } from './logic.ts'
import { torOf, VM } from './tor.ts'
import type { Ruch, State, Strzal, Wozek } from './typy.ts'
import { kaluzyToru } from './walka.ts'

const gracze = (n: number): MinigamePlayer[] =>
  COLORS.slice(0, n).map(({ bg, ink }, team) => ({ id: `p${team + 1}`, name: `Gracz ${team + 1}`, bg, ink, team }))

const start = (n = 2, difficulty = 5, seed = 1) => tick(init(gracze(n), difficulty, seed), 50)
const wozek = (state: State, id = 'p1') => state.k.find((k) => k.id === id)!

const ruch = (k: Wozek, zmiany: Partial<Wozek> = {}, run = 'a'): Ruch => {
  const { d, x, v, vx, steer, drift, charge, boost, top, spin, safe, air, item } = { ...k, ...zmiany }
  return { run, c: 100, w: { d, x, v, vx, steer, drift, charge, boost, top, spin, safe, air, item } }
}

/** Przestawia wózki tak, jak potrzebuje test. */
const ustaw = (state: State, zmiany: Record<string, Partial<Wozek>>): State => ({
  ...state,
  k: state.k.map((k) => ({ ...k, ...zmiany[k.id] })),
})

/** Mijają kolejne kroki, a telefony graczy odzywają się w każdym, stojąc w miejscu. */
function poczekaj(state: State, ms: number, ids: string[] = []): State {
  for (let t = 0; t < ms; t += 50) {
    for (const id of ids) state = input(state, id, ruch(wozek(state, id)))
    state = tick(state, 50)
  }
  return state
}

/** Kierowca, który tylko trzyma się środka: kontruje siłę wyrzucającą i wraca do osi. */
function srodkiem(k: Kierowca, seed: number): number {
  const c = torOf(seed).at(k.d + 3).c
  return Math.max(-1, Math.min(1, (0.45 * c - k.x * 1.7) / 1.75))
}

function przejazd(hard: number, handicap: number, seed = 1) {
  const tor = torOf(seed)
  const k = nowyKierowca(wozek(init(gracze(2), hard, seed)), 'Ja', true)
  const zdarzenia: string[] = []
  let t = 0
  for (; t < 60 && !k.done; t += 1 / 120) {
    jedz(tor, k, 1 / 120, srodkiem(k, seed), { hard, handicap }, (typ) => {
      zdarzenia.push(typ)
      if (typ === 'finish') k.done = t
    })
  }
  return { t, k, zdarzenia, tor }
}

describe('tor', () => {
  test('bywa odbity w lustrze, razem z polami zrywu', () => {
    const [a, b] = [1, 2, 3, 4, 5, 6, 7, 8].map(torOf).filter((tor, i, all) => all.indexOf(tor) === i)
    expect(b).toBeDefined()
    expect(a!.T.map(({ c }) => c)).toEqual(b!.T.map(({ c }) => 0 - c))
    expect(a!.PAD.map(([d, x]) => [d, -x])).toEqual(b!.PAD)
    expect(a!.gap(5, a!.N - 5)).toBe(10)
  })

  test('kałuż przybywa z trudnością, a żadne dwie nie leżą obok siebie', () => {
    expect(kaluzyToru(1, 0)).toEqual([])
    for (let seed = 1; seed < 40; seed++) {
      const { length } = kaluzyToru(seed, 1)
      expect(length).toBeGreaterThanOrEqual(18)
      expect(length).toBeLessThanOrEqual(28)
      const at = kaluzyToru(seed, 1).map((mud) => mud.d)
      for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(25)
    }
  })
})

describe('jazda na telefonie', () => {
  test('przejazd środkiem kończy się metą, ogłoszoną raz', () => {
    const { t, zdarzenia } = przejazd(5, 0)
    expect(t).toBeGreaterThan(28)
    expect(t).toBeLessThan(38)
    expect(zdarzenia.filter((typ) => typ === 'finish')).toHaveLength(1)
    expect(zdarzenia.filter((typ) => typ === 'lap')).toHaveLength(1)
  })

  test('utrudnienie lidera naprawdę spowalnia', () => {
    expect(przejazd(5, 1).t).toBeGreaterThan(przejazd(5, 0).t + 1)
  })

  test('wyższa trudność mocniej wyrzuca z zakrętu', () => {
    const wyrzucony = (hard: number) => {
      const tor = torOf(1)
      const k = { ...nowyKierowca(wozek(start()), 'Ja', true), d: 100, v: VM, x: 0 }
      for (let t = 0; t < 0.8; t += 1 / 120) jedz(tor, k, 1 / 120, 0, { hard, handicap: 0 }, () => {})
      return Math.abs(k.x)
    }
    expect(wyrzucony(10)).toBeGreaterThan(wyrzucony(1) * 1.3)
  })

  test('kciuk w stronę zakrętu zaczyna drift, a puszczony oddaje zryw', () => {
    const tor = torOf(1)
    const k = { ...nowyKierowca(wozek(start()), 'Ja', true), d: 90, v: VM, x: 0 }
    const side = Math.sign(tor.at(130).c)
    const zdarzenia: string[] = []
    const jazda = (s: number, steer: number) => {
      for (let t = 0; t < s; t += 1 / 120) jedz(tor, k, 1 / 120, steer, { hard: 5, handicap: 0 }, (typ) => zdarzenia.push(typ))
    }
    jazda(1, side * 0.75)
    expect(k.drift).toBe(side)
    expect(poziom(k.charge)).toBeGreaterThan(0)
    jazda(0.3, 0)
    expect(k.drift).toBe(0)
    expect(zdarzenia).toContain('zoom')
    expect(k.v).toBeGreaterThan(VM)
  })

  test('po trafieniu przez chwilę nic nie rusza wózka', () => {
    const k = nowyKierowca(wozek(start()), 'Ja', true)
    expect(traf(k)).toBe(true)
    expect(traf(k)).toBe(false)
  })
})

describe('start', () => {
  test('boty dopełniają stawkę do ośmiu i biorą wolne postacie', () => {
    for (const n of [2, 5, 8]) {
      const state = init(gracze(n), 5, 7)
      expect(state.k).toHaveLength(8)
      expect(new Set(state.k.map((k) => k.i)).size).toBe(8)
      expect(new Set(state.k.map((k) => k.d)).size).toBe(8)
      expect(state.k.filter((k) => !k.bot).map((k) => k.i)).toEqual([...Array(n).keys()])
    }
  })

  test('powtórzone i nieznane kolory niczego nie psują', () => {
    const same = gracze(4).map((p) => ({ ...p, bg: '#123456' }))
    expect(init(same, 5, 1).k).toHaveLength(8)
  })
})

describe('ruch z telefonu', () => {
  test('śmieci nie zmieniają stanu', () => {
    const state = start()
    const ok = ruch(wozek(state))
    const zle: unknown[] = [
      null,
      7,
      'w',
      [],
      {},
      { run: '', c: 1 },
      { run: 'a', c: NaN },
      { run: 'a', c: 1e300 },
      { run: 5, c: 1 },
      { ...ok, w: 3 },
      { ...ok, w: null },
      { ...ok, w: { ...ok.w, d: NaN } },
      { ...ok, w: { ...ok.w, x: '1' } },
      { ...ok, w: { ...ok.w, item: 'rakieta' } },
      { run: 'a', c: 1, uzyj: 'bomba' },
      { run: 'a', c: 1, strzal: { id: 'x', hit: true } },
      { run: 'a', c: 1, strzal: null },
      { run: 'a', c: 1, kaluza: 'x' },
    ]
    for (const raw of zle) expect(input(state, 'p1', raw)).toBe(state)
    for (const id of ['obcy', 'bot0', '__proto__', '']) expect(input(state, id, ok)).toBe(state)
  })

  test('wielkie liczby są przycinane do tego, co możliwe', () => {
    const state = start()
    const k = wozek(state)
    const next = wozek(input(state, 'p1', ruch(k, { d: 1e200, x: -1e9, v: 1e9, top: 1e9, boost: 1e9, spin: -5 })))
    expect(next.d).toBeLessThan(k.d + 35)
    expect(next).toMatchObject({ x: -1.45, v: 90, top: 84, boost: 2, spin: 0, done: 0 })
  })

  test('nowy telefon przejmuje wózek po przywitaniu, a stary milknie', () => {
    let state = start()
    const k = wozek(state)
    state = input(state, 'p1', ruch(k, { x: 0.1 }, 'stary'))
    expect(input(state, 'p1', ruch(k, { x: 0.9 }, 'nowy'))).toBe(state)
    state = input(state, 'p1', { run: 'nowy', c: 5 })
    expect(state.gracze.p1).toMatchObject({ run: 'nowy', c: 5 })
    state = input(state, 'p1', ruch(k, { x: 0.3 }, 'nowy'))
    expect(input(state, 'p1', ruch(k, { x: 0.9 }, 'stary'))).toBe(state)
    expect(wozek(state).x).toBe(0.3)
  })

  test('telefon, który został daleko w tyle, nie cofa wózka', () => {
    const state = ustaw(start(), { p1: { d: 500 } })
    expect(wozek(input(state, 'p1', ruch(wozek(state), { d: 300 }))).d).toBe(500)
    expect(wozek(input(state, 'p1', ruch(wozek(state), { d: 495 }))).d).toBe(495)
  })

  test('po dłuższej ciszy wózek jedzie sam, a powrót telefonu oddaje ster', () => {
    let state = start()
    state = input(state, 'p1', ruch(wozek(state)))
    const from = wozek(state).d
    state = poczekaj(state, 5000)
    expect(wozek(state).d).toBeGreaterThan(from + 100)
    state = input(state, 'p1', ruch(wozek(state), { x: 0.77 }))
    expect(tick(state, 50).gracze.p1!.cisza).toBe(50)
    expect(wozek(tick(state, 50)).x).toBe(0.77)
  })
})

describe('przedmioty', () => {
  const zStrzalem = (kind: Strzal['kind'], miejsca: Record<string, Partial<Wozek>>, n = 3) => {
    const all = Object.fromEntries(start(n).k.map((k, i) => [k.id, { d: 50 + i }]))
    return input(ustaw(start(n), { ...all, ...miejsca }), 'p1', { run: 'a', c: 1, uzyj: kind })
  }

  test('kapsel goni najbliższego człowieka, potem kogokolwiek, a bez celu leci prosto', () => {
    const p1 = { d: 300 }
    expect(zStrzalem('kapsel', { p1, p2: { d: 400 }, p3: { d: 350 }, bot0: { d: 320 } }).shots[0]!.to).toBe('p3')
    expect(zStrzalem('kapsel', { p1, p2: { d: 600 }, bot0: { d: 320 } }).shots[0]!.to).toBe('bot0')
    expect(zStrzalem('kapsel', { p1 }).shots[0]!.to).toBe('')
  })

  test('ochroniarz goni prowadzącego człowieka, a gdy to ja, kogoś przede mną albo drugiego', () => {
    const p1 = { d: 300 }
    expect(zStrzalem('ochrona', { p1, p2: { d: 700 }, p3: { d: 350 } }).shots[0]!.to).toBe('p2')
    expect(zStrzalem('ochrona', { p1, p2: { d: 200 }, bot1: { d: 350 } }).shots[0]!.to).toBe('bot1')
    expect(zStrzalem('ochrona', { p1, p2: { d: 200 }, p3: { d: 250 } }).shots[0]!.to).toBe('p3')
  })

  test('człowiek ma czas na unik i sam ogłasza wynik, tylko raz i tylko za siebie', () => {
    const state = zStrzalem('kapsel', { p1: { d: 300 }, p2: { d: 320 } })
    const { id, eta } = state.shots[0]!
    expect(eta).toBeGreaterThanOrEqual(1.3)
    expect(input(state, 'p3', { run: 'c', c: 1, strzal: { id, hit: true } }).shots).toHaveLength(1)
    const hit = input(state, 'p2', { run: 'b', c: 1, strzal: { id, hit: true } })
    expect(hit.shots).toHaveLength(0)
    expect(hit.ev.at(-1)).toMatchObject({ typ: 'trafiony', id: 'p2', by: 'p1', czym: 'kapsel' })
    const again = input(hit, 'p2', { run: 'b', c: 1, strzal: { id, hit: true } })
    expect(again.ev).toEqual(hit.ev)
    const miss = input(state, 'p2', { run: 'b', c: 1, strzal: { id, hit: false } })
    expect(miss.ev.at(-1)).toMatchObject({ typ: 'uciekl', id: 'p2', by: 'p1' })
  })

  test('strzał dolatuje na czas, a bez odpowiedzi znika bez trafienia', () => {
    let state = zStrzalem('kapsel', { p1: { d: 300 }, p2: { d: 330 } })
    const { id, eta } = state.shots[0]!
    const mine = () => state.shots.find((shot) => shot.id === id)
    state = poczekaj(state, Math.floor(eta * 20) * 50, ['p1', 'p2'])
    expect(Math.abs(mine()!.d - wozek(state, 'p2').d)).toBeLessThan(6)
    state = poczekaj(state, 1700, ['p1', 'p2'])
    expect(mine()).toBeUndefined()
    expect(state.ev.some((ev) => ev.typ === 'trafiony' && ev.id === 'p2' && ev.by === 'p1')).toBe(false)
  })

  test('bota trafia serwer', () => {
    let state = zStrzalem('kapsel', { p1: { d: 300 }, bot0: { d: 330 } })
    const trafiony = () => state.ev.some((ev) => ev.typ === 'trafiony' && ev.id === 'bot0' && ev.by === 'p1')
    for (let i = 0; i < 30 && !trafiony(); i++) state = tick(state, 50)
    expect(trafiony()).toBe(true)
    expect(wozek(state, 'bot0').spin).toBeGreaterThan(0)
  })

  test('rozlane piwo zostaje za wózkiem, a poślizg ma sprawcę', () => {
    let state = ustaw(start(), { p1: { d: 300 }, p2: { d: 290 } })
    state = input(state, 'p1', { run: 'a', c: 1, uzyj: 'piwo' })
    const mud = state.mud.find((m) => m.by === 'p1')!
    expect(mud.d).toBeLessThan(300)
    state = input(state, 'p2', { run: 'b', c: 1, kaluza: mud.id })
    expect(state.mud.some((m) => m.id === mud.id)).toBe(false)
    expect(state.ev.at(-1)).toMatchObject({ typ: 'trafiony', id: 'p2', by: 'p1', czym: 'piwo' })
    expect(input(state, 'p2', { run: 'b', c: 1, kaluza: mud.id }).ev).toEqual(state.ev)
  })

  test('pierwszy częściej dostaje obronę, ostatni doganianie', () => {
    const ile = (place: number, item: string) =>
      Array.from({ length: 100 }, (_, i) => losuj(place, 8, i / 100)).filter((one) => one === item).length
    expect(ile(1, 'piwo')).toBe(70)
    expect(ile(1, 'kapsel')).toBe(0)
    expect(ile(8, 'kebab')).toBe(60)
    expect(ile(8, 'piwo')).toBe(0)
  })
})

describe('meta i wyniki', () => {
  const end = torOf(1).N * torOf(1).LAPS
  const naMecie = (state: State, id: string, over: number) =>
    input(ustaw(state, { [id]: { d: end - 1, v: 60 } }), id, ruch(wozek(state, id), { d: end + over, v: 60 }, id))

  test('czas mety jest liczony wewnątrz kroku i już się nie zmienia', () => {
    let state: State = { ...start(), ms: 30_000 }
    state = naMecie(state, 'p1', 1.5)
    expect(wozek(state).done).toBeCloseTo(29.975, 3)
    expect(state.ev.at(-1)).toMatchObject({ typ: 'meta', id: 'p1' })
    state = input(tick(state, 50), 'p1', ruch(wozek(state), { d: end + 5 }, 'p1'))
    expect(wozek(state).done).toBeCloseTo(29.975, 3)
  })

  test('gra kończy się dwie sekundy po ostatnim i punktuje tylko ludzi', () => {
    let state: State = { ...start(), ms: 30_000 }
    state = naMecie(naMecie(state, 'p1', 1.2), 'p2', 0.1)
    expect(scores(poczekaj(state, 1800, []))).toBeNull()
    const wynik = scores(poczekaj(state, 2200, []))!
    expect(Object.keys(wynik)).toEqual(['p1', 'p2'])
    expect(wynik.p1).toBeGreaterThan(wynik.p2!)
  })

  test('na resztę czekamy dziewięć sekund, a kto dojechał, jest przed tymi z trasy', () => {
    let state: State = ustaw({ ...start(3), ms: 25_000 }, { p2: { d: 500 }, p3: { d: 600 } })
    state = naMecie(state, 'p1', 0)
    expect(scores(poczekaj(state, 8800))).toBeNull()
    const { p1, p2, p3 } = scores(poczekaj(state, 9100))!
    expect(p1!).toBeGreaterThan(p3!)
    expect(p3!).toBeGreaterThan(p2!)
  })

  test('kolejność: najpierw meta według czasu, potem droga', () => {
    const [a, b, c, d] = start().k
    const all = [
      { ...a!, d: 10 },
      { ...b!, d: 2100, done: 31 },
      { ...c!, d: 2090, done: 30 },
      { ...d!, d: 900 },
    ]
    expect(kolejnosc(all).map((k) => k.d)).toEqual([2090, 2100, 900, 10])
  })
})

describe('cały wyścig bez telefonów', () => {
  test.each([1, 5, 10])('trudność %i: czysty JSON, mały stan i wynik na czas', (difficulty) => {
    let state = init(gracze(4), difficulty, 11)
    let biggest = 0
    for (let ms = 0; ms < DURATION_MS && !scores(state); ms += 50) {
      const before = state
      const json = JSON.stringify(state)
      state = tick(state, 50)
      expect(JSON.stringify(before)).toBe(json)
      expect(JSON.parse(JSON.stringify(state))).toEqual(state)
      biggest = Math.max(biggest, JSON.stringify(state).length)
    }
    expect(Object.keys(scores(state)!)).toHaveLength(4)
    expect(biggest).toBeLessThan(4000)
    expect(state.k.filter((k) => k.bot).every((k) => k.done)).toBe(true)
  })

  test('to samo ziarno daje tę samą grę, inne inną', () => {
    const graj = (seed: number) => JSON.stringify(poczekaj(init(gracze(2), 5, seed), 12_000).k)
    expect(graj(3)).toBe(graj(3))
    expect(graj(3)).not.toBe(graj(4))
  })
})
