import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { stworzKlienta, type Klatka } from './siec.ts'
import { BOT, DURATION_MS, dlugoscWalki, ileRund, init, input, scores, tick, WSTEP, type TState } from './turniej.ts'
import type { Akcja, Wejscie, Zdarzenie } from './walka.ts'

const osoby = (n: number): MinigamePlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Gracz ${i + 1}`, bg: '#fff', ink: '#000', team: i }))

function doKonca(s: TState, co?: (s: TState) => void) {
  for (let ms = 0; ms < DURATION_MS && !scores(s); ms += 50) {
    s = tick(s, 50)
    co?.(s)
  }
  return s
}

test.each([2, 3, 4, 5, 6, 7, 8])('przy %i osobach wygrany gra dalej, a na końcu każdy ma inne miejsce', (n) => {
  for (const seed of [1, 2, 3, 4]) {
    let runda = 0
    const s = doKonca(init(osoby(n), 10, seed), (s) => {
      if (s.runda === runda || s.faza === 'final') return
      runda = s.runda
      const walczy = s.pary.flatMap(({ kto }) => kto)
      expect(new Set(walczy).size).toBe(walczy.length)
      expect(walczy.filter((id) => id !== BOT)).toHaveLength(n)
      if (runda === 1) return
      // O tytuł gra dokładnie tylu, żeby dalej nikomu nie brakowało pary
      const dalej = s.grupy[0]!
      expect(dalej).toHaveLength(2 ** (ileRund(n) - runda + 1))
      const poprzednia = s.drabina[runda - 2]!
      const wygrani = poprzednia.map((m) => m.kto[m.wygral]!).filter((id) => id !== BOT)
      expect(dalej).toEqual(expect.arrayContaining(wygrani))
      expect(dalej.filter((id) => !wygrani.includes(id)).sort()).toEqual([...s.szansa].sort())
      // Druga szansa trafia do przegranego, któremu najmniej zabrakło
      const odpadli = poprzednia.flatMap(({ kto }) => kto).filter((id) => id !== BOT && !dalej.includes(id))
      for (const id of s.szansa) for (const inny of odpadli) expect(s.g[id]!.roznica).toBeGreaterThanOrEqual(s.g[inny]!.roznica)
    })
    expect(s.faza).toBe('final')
    expect(s.runda).toBe(ileRund(n))
    const final = s.drabina.at(-1)![0]!
    const wynik = scores(s)!
    expect(Object.keys(wynik).sort()).toEqual(osoby(n).map(({ id }) => id))
    expect(new Set(Object.values(wynik)).size).toBe(n)
    expect(wynik[final.kto[final.wygral]!]).toBe(n)
    expect(wynik[final.kto[1 - final.wygral]!]).toBe(n - 1)
  }
})

test('walki są tak długie, na ile pozwala limit gry', () => {
  expect(dlugoscWalki(4) / 60).toBeGreaterThan(13)
  expect(dlugoscWalki(8, 60_000) / 60).toBeGreaterThan(13)
  expect(dlugoscWalki(4, 60_000) / 60).toBe(16)
})

test('zepsute ruchy nic nie psują', () => {
  const s = init(osoby(2), 5, 1)
  for (const zly of [null, 7, 'x', {}, { k: 'a', n: 1, r: 'z' }, { k: 1.5, n: 1, r: 'z' }, [1, 2]]) expect(input(s, 'p1', zly)).toBe(s)
  expect(input(s, 'obcy', { k: 1, a: 1, t: 0, n: 1, r: 'z' })).toBe(s)
  const po = input(s, 'p1', { k: 9e9, a: 99, t: 1, n: 1, r: 'z', h: 5 })
  expect(po.g.p1!.q).toEqual([[60, 0, 1]])
  expect(po.g.p1!.moc).toBe(1)
  expect(s.g.p1!.q).toEqual([])
})

/** Serwer i dwa telefony na wspólnym zegarze, opóźnienie w jedną stronę plus szarpanie. */
function stol(lag: number, drganie = 0) {
  let s = init(osoby(2), 5, 4)
  let teraz = 0
  const kolejka: { at: number; id: string; zrob(): void }[] = []
  const poczta = (id: string, zrob: () => void) => {
    // Sieć nie zmienia kolejności
    const ostatni = Math.max(0, ...kolejka.filter((q) => q.id === id).map(({ at }) => at))
    kolejka.push({ at: Math.max(ostatni, teraz + lag + ((teraz * 7919) % 97) / 97 * drganie), id, zrob })
  }
  const telefony = ['p1', 'p2'].map((id) => {
    const tel = { id, wej: {} as Wejscie, ev: [] as { t: number; e: Zdarzenie }[], f: null as Klatka | null, siec: null as unknown as ReturnType<typeof stworzKlienta> }
    tel.siec = stworzKlienta({ ja: id, run: `r${id}`, handicap: 0, send: (r) => poczta(`${id}>`, () => (s = input(s, id, JSON.parse(JSON.stringify(r))))) })
    return tel
  })
  return {
    telefony,
    get s() {
      return s
    },
    mijaj(ms: number, kazda = () => {}) {
      for (const do_ = teraz + ms; teraz < do_; teraz += 5) {
        if (teraz % 50 === 0) {
          s = tick(s, 50)
          const json = JSON.stringify(s)
          for (const tel of telefony) poczta(`>${tel.id}`, () => tel.siec.stan(JSON.parse(json) as TState))
        }
        for (const q of kolejka.filter(({ at }) => at <= teraz)) {
          kolejka.splice(kolejka.indexOf(q), 1)
          q.zrob()
        }
        if (teraz % 15 === 0)
          for (const tel of telefony) {
            tel.f = tel.siec.klatka(0.9, () => {
              const { akcja, trzyma } = tel.wej
              tel.wej = { trzyma }
              return { akcja, trzyma }
            })
            for (const e of tel.f?.ev ?? []) tel.ev.push({ t: teraz, e })
          }
        kazda()
      }
    },
  }
}

test.each([[20, 0], [70, 30], [120, 60]])('przy opóźnieniu %i ms własny cios rusza od razu, a rywal widzi to samo trafienie raz', (lag, drganie) => {
  const st = stol(lag, drganie)
  st.mijaj((WSTEP / 60) * 1000 + 1200)
  const [a, b] = st.telefony as [(typeof st.telefony)[0], (typeof st.telefony)[0]]
  expect(st.s.g.p1!.luz).toBeGreaterThan(0)
  a.ev = []
  b.ev = []
  a.wej = { akcja: 'cios' as Akcja }
  let ruszyl = 0
  let ms = 0
  st.mijaj(900, () => {
    ms += 5
    if (!ruszyl && a.f!.s.w[0].st === 'cios') ruszyl = ms
  })
  expect(ruszyl).toBeGreaterThan(0)
  expect(ruszyl).toBeLessThan(100)
  for (const tel of [a, b]) expect(tel.ev.filter(({ e }) => e.typ === 'trafienie')).toHaveLength(1)
  // Każdy widzi siebie po lewej
  expect(a.f!.s.w[1].hp).toBeLessThan(100)
  expect(b.f!.s.w[0].hp).toBeCloseTo(a.f!.s.w[1].hp, 1)
  expect(b.f!.s.w[0].x).toBeLessThan(b.f!.s.w[1].x)
})

test('kto tylko ogląda cudzym okiem, nie steruje i nie przyspiesza zegara', () => {
  const st = stol(50)
  const widz = stworzKlienta({ ja: 'p1', run: 'widz', handicap: 0, send: () => {} })
  let f: Klatka | null = null
  st.mijaj(4000, () => {
    widz.stan(st.s)
    f = widz.klatka(0.3, () => ({ akcja: 'cios' }))
  })
  expect(f!.widz).toBe(true)
  expect(Math.abs(f!.k - st.s.k)).toBeLessThan(12)
})

test('milczący telefon zastępuje bot, a kto wróci, od razu przejmuje awatara', () => {
  let s = init(osoby(2), 5, 1)
  for (let i = 0; i < 70; i++) s = tick(s, 50)
  expect(s.g.p1!.bot).not.toBeNull()
  s = tick(input(s, 'p1', { k: s.k + 2, a: 0, t: 1, n: 1, r: 'z' }), 50)
  expect(s.g.p1!.bot).toBeNull()
  expect(s.g.p1!.t).toBe(1)
})
