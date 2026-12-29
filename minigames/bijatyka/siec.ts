// Telefon liczy walkę z wyprzedzeniem tym samym `krok`, co serwer, więc własny cios widać od razu.
// Każdy stan z serwera to nowy punkt wyjścia, a brakujące kroki liczą się od niego jeszcze raz.

import { rozpakuj, rozpakujEv, AKCJE } from './paczka.ts'
import { wejscie, type Pad, type Para, type Ruch, type TState } from './turniej.ts'
import { krok, type Walka, type Wejscie, type Zdarzenie } from './walka.ts'

/** O tyle kroków później działa własny ruch. Rywal dostaje dzięki temu więcej zamachu do zobaczenia. */
const OPOZNIENIE = 2
/** Tyle kroków zapasu chcemy mieć na serwerze. */
const ZAPAS = 3
/** Dalej nie zgadujemy, bo serwer najwyraźniej stanął. */
const NAJDALEJ = 45

interface Opcje {
  ja: string
  run: string
  handicap: number
  send(ruch: unknown): void
}

export interface Klatka {
  stan: TState
  /** Moja walka albo ta, którą oglądam. Gracz `kto[0]` jest po lewej. */
  s: Walka
  kto: [string, string]
  para: Para
  ev: Zdarzenie[]
  /** Kroki od początku walki; ujemne przed gongiem. */
  t: number
  /** Kroki do przodu względem serwera. */
  k: number
  moja: boolean
  widz: boolean
}

export function stworzKlienta({ ja, run, handicap, send }: Opcje) {
  let baza: TState | null = null
  let swieza = false
  let k = 0
  let reszta = 0
  let nr = 0
  let wyslano = -99
  let trzyma = false
  let moje: { nr: number; ruch: Ruch }[] = []
  let s: Walka | null = null
  let pady: [Pad, Pad] = [{ q: [], t: 0 }, { q: [], t: 0 }]
  let klucz = ''
  let pokazane: { co: string; k: number }[] = []
  let start = 0
  const poprawka = [{ x: 0, y: 0 }, { x: 0, y: 0 }]

  function wyslij(akcja: number, na: number) {
    wyslano = na
    nr++
    const ruch: Ruch = [na, akcja, +trzyma]
    moje.push({ nr, ruch })
    send({ k: na, a: akcja, t: +trzyma, n: nr, r: run, h: handicap })
  }

  function nowe(ev: Zdarzenie[], kiedy: number, cel: Zdarzenie[]) {
    for (const e of ev) {
      const co = `${e.typ}|${e.kto}|${e.co ?? ''}|${e.n ?? ''}`
      if (pokazane.some((p) => p.co === co && Math.abs(p.k - kiedy) <= 14)) continue
      pokazane.push({ co, k: kiedy })
      cel.push(e)
    }
  }

  /** Która walka jest na ekranie: moja, a gdy się skończyła, to któraś z trwających. */
  function wybierz(b: TState) {
    const moja = b.pary.find((p) => p.kto.includes(ja)) ?? b.pary[0]!
    if (!moja.kon || b.k < moja.kon + 80) return moja
    const teraz = b.pary.find((p) => p.kto.join() + b.runda === klucz)
    if (teraz && teraz !== moja && (!teraz.kon || b.k < teraz.kon + 60)) return teraz
    return b.pary.find((p) => !p.kon) ?? teraz ?? moja
  }

  return {
    stan(nowy: TState) {
      if (baza && nowy.k <= baza.k) return
      baza = nowy
      swieza = true
    },

    /** `dt` w krokach. `pobierz` oddaje gesty od ostatniego pytania. */
    klatka(dt: number, pobierz: () => Wejscie): Klatka | null {
      if (!baza) return null
      const b = baza
      const g = b.g[ja]
      if (!k) k = b.k + 8
      const jestem = g?.run === run
      start += dt
      const widz = !jestem && start > 60

      // Zegar telefonu biegnie trochę szybciej albo wolniej, aż ruchy dochodzą na czas
      const brak = widz ? b.k + 3 - k : jestem ? ZAPAS - g.luz : 0
      if (brak > 14) reszta += brak - ZAPAS
      const tempo = 1 + Math.max(-0.06, Math.min(0.12, brak * 0.02))
      reszta += dt * tempo

      const para = wybierz(b)
      const nowyKlucz = para.kto.join() + b.runda
      const zmiana = nowyKlucz !== klucz
      if (zmiana) {
        klucz = nowyKlucz
        pokazane = []
        for (const p of poprawka) p.x = p.y = 0
        s = null
      }
      const ev: Zdarzenie[] = []
      const moj = para.kto.indexOf(ja)

      if (swieza || !s) {
        const bylo = s?.w.map(({ x, y }) => ({ x, y }))
        for (const e of para.ev) if (e[0]! > b.k - 36 && (!zmiana || e[0]! > b.k - 6)) nowe([rozpakujEv(e)], e[0]!, ev)
        s = rozpakuj(para)
        moje = moje.filter((m) => m.nr > (g?.nr ?? 0) || m.ruch[0] > b.k)
        pady = para.kto.map((id, i): Pad => ({
          t: b.g[id]!.t,
          q: i === moj && jestem ? moje.map((m) => [...m.ruch] as Ruch) : b.g[id]!.q.map((r) => [...r] as Ruch),
        })) as [Pad, Pad]
        for (let f = b.k + 1; f <= k; f++) policz(f)
        if (bylo && !zmiana)
          s.w.forEach((w, i) => {
            const p = poprawka[i]!
            p.x = Math.max(-90, Math.min(90, p.x + bylo[i]!.x - w.x))
            p.y = Math.max(-90, Math.min(90, p.y + bylo[i]!.y - w.y))
          })
        swieza = false
      }

      while (reszta >= 1) {
        reszta--
        if (k >= b.k + NAJDALEJ) {
          reszta = 0
          break
        }
        k++
        if (!widz) {
          const w = pobierz()
          const na = k + OPOZNIENIE
          const akcja = AKCJE.indexOf(w.akcja ?? null)
          if (akcja > 0 || !!w.trzyma !== trzyma) {
            trzyma = !!w.trzyma
            wyslij(akcja, na)
            if (moj >= 0) pady[moj]!.q.push([na, akcja, +trzyma])
          } else if (na - wyslano >= 9) wyslij(0, na)
        }
        policz(k)
      }
      for (const p of poprawka) {
        p.x *= 0.8 ** dt
        p.y *= 0.8 ** dt
      }
      pokazane = pokazane.filter((p) => p.k > k - 90)

      function policz(f: number) {
        if (f < para.od || !s) return
        krok(s, [wejscie(pady[0], f), wejscie(pady[1], f)])
        nowe(s.ev, f, ev)
      }

      const lustro = moj === 1
      const w = s.w.map((one, i) => ({ ...one, x: (one.x + poprawka[i]!.x) * (lustro ? -1 : 1), y: Math.max(0, one.y + poprawka[i]!.y), vx: one.vx * (lustro ? -1 : 1) }))
      const strona = (i: 0 | 1) => (lustro ? 1 - i : i) as 0 | 1
      return {
        stan: b,
        para,
        kto: lustro ? [para.kto[1], para.kto[0]] : para.kto,
        s: { ...s, w: (lustro ? [w[1], w[0]] : w) as Walka['w'], kinoKto: strona(s.kinoKto), wygral: s.wygral < 0 ? -1 : strona(s.wygral as 0 | 1) },
        ev: lustro ? ev.map((e) => ({ ...e, kto: strona(e.kto), x: -e.x })) : ev,
        t: k - para.od,
        k,
        moja: moj >= 0,
        widz,
      }
    },
  }
}
