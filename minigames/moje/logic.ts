// Zasady „Moje!”: bieganie, noszenie, kradzież i szarża. Czyste funkcje na zwykłym JSON, gotowe dla serwera.

import type { MinigamePlayer } from '../../src/shared/minigame.ts'

export const SW = 400
export const SH = 600
export const GRA_S = 50
export const FINAL_S = 40
export const LEGENDA_S = 38
export const WYNIK_S = 5
export const MIEJSC = 4
export const KRADZIEZ_S = 0.75
const BIEG = 138
const NIESIE = 98
const SZARZA = 430
const SZARZA_S = 0.2
export const SZARZA_CO = 1
const OGLUSZENIE = 1.3
const SPOKOJ = 1.1
const R = 17

/** Fanty od najtańszego. `ile` to punkty na sekundę. */
export const FANTY = [
  { nazwa: 'Kaczka Prezes', kogo: 'Kaczkę Prezes', ile: 1, szansa: 30 },
  { nazwa: 'Kebab Zbyszek', kogo: 'Kebaba Zbyszka', ile: 2, szansa: 26 },
  { nazwa: 'Krasnal Mirek', kogo: 'Krasnala Mirka', ile: 3, szansa: 20 },
  { nazwa: 'Karp Halina', kogo: 'Karpia Halinę', ile: 4, szansa: 13 },
  { nazwa: 'Toster Grażyna', kogo: 'Toster Grażynę', ile: 6, szansa: 7 },
  { nazwa: 'Kula Disco', kogo: 'Kulę Disco', ile: 9, szansa: 4 },
  { nazwa: 'Złoty Gołąb', kogo: 'Złotego Gołębia', ile: 15, szansa: 0 },
] as const
export const LEGENDA = 6

export interface Fant {
  n: number
  typ: number
  x: number
  y: number
  vx: number
  vy: number
  /** Kto niesie. */
  h: string | null
  /** Na czyim stoliku leży i na którym miejscu. */
  b: string | null
  m: number
  /** Komu go zabrano, dopóki nie trafi na stolik. */
  skad: string | null
  /** Kto rzucił: wpada tylko do jego stolika. */
  rzut: string | null
  /** Tyle sekund nikt go nie złapie. */
  z: number
}
export interface Biegacz {
  id: string
  x: number
  y: number
  /** Kierunek z kciuka, długość do 1. */
  kx: number
  ky: number
  /** W którą stronę patrzy, długość 1. */
  px: number
  py: number
  vx: number
  vy: number
  szarza: number
  co: number
  lezy: number
  spokoj: number
  p: number
  /** Którego fanta szarpie i jak daleko jest, od 0 do 1. */
  kradnie: { n: number; ile: number } | null
}
export type Typ = 'jest' | 'legenda' | 'wzial' | 'alarm' | 'kradnie' | 'moje' | 'bec' | 'odzyskal' | 'szarza' | 'rzut' | 'pudlo' | 'wypadl'
export interface Zdarzenie {
  n: number
  t: number
  typ: Typ
  kto: string
  kogo: string
  co: number
  x: number
  y: number
}
export interface State {
  t: number
  los: number
  nr: number
  nastepny: number
  g: Biegacz[]
  f: Fant[]
  z: Zdarzenie[]
}

export const niesiony = (s: State, id: string) => s.f.find((f) => f.h === id)
export const naStoliku = (s: State, id: string) => s.f.filter((f) => f.b === id)
export const mnoznik = (t: number) => (t >= FINAL_S ? 2 : 1)
/** Kaczki nikt nie kradnie, więc każdemu zawsze coś kapie. */
export const doKradziezy = (s: State, id: string) => naStoliku(s, id).filter((f) => f.typ > 0)
export const cena = (f: Fant) => FANTY[f.typ]!.ile

export const STOL_W = 96
export const STOL_H = 122
/** Środek stolika: po kolei lewa i prawa ściana, wiersze równo w pionie. */
export function stolik(i: number, n: number) {
  const wierszy = Math.ceil(n / 2)
  const wiersz = Math.floor(i / 2)
  const krok = Math.min(190, SH / wierszy)
  return { x: i % 2 ? SW - 54 : 54, y: SH / 2 + (wiersz - (wierszy - 1) / 2) * krok }
}
export const miejsce = (i: number, n: number, m: number) => {
  const s = stolik(i, n)
  return { x: s.x + (m % 2 ? 22 : -22), y: s.y + (m < 2 ? -14 : 36) }
}
const w = (i: number, n: number, x: number, y: number) => {
  const s = stolik(i, n)
  return Math.abs(x - s.x) < STOL_W / 2 + 4 && Math.abs(y - s.y) < STOL_H / 2 + 4
}

export function init(players: MinigamePlayer[], _difficulty: number, seed: number): State {
  const s: State = {
    t: 0, los: seed >>> 0, nr: 0, nastepny: 1.2, f: [], z: [],
    g: players.map(({ id }, i) => {
      const { x, y } = stolik(i, players.length)
      const bok = i % 2 ? -1 : 1
      return { id, x: x + bok * 76, y, kx: 0, ky: 0, px: bok, py: 0, vx: 0, vy: 0, szarza: 0, co: 0, lezy: 0, spokoj: 0, p: 0, kradnie: null }
    }),
  }
  players.forEach(({ id }, i) => {
    s.f.push({ n: ++s.nr, typ: 0, ...miejsce(i, players.length, 0), vx: 0, vy: 0, h: null, b: id, m: 0, skad: null, rzut: null, z: 0 })
  })
  for (let i = 0; i < Math.ceil(players.length / 2) + 1; i++) pojaw(s)
  return s
}

function losuj(s: State) {
  s.los = (s.los + 0x6d2b79f5) >>> 0
  let t = s.los
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
function zdarz(s: State, typ: Typ, kto: string, x: number, y: number, co = -1, kogo = '') {
  s.z.push({ n: ++s.nr, t: s.t, typ, kto, kogo, co, x, y })
}
function pojaw(s: State, typ = -1) {
  if (typ < 0) {
    // Im dalej w grze, tym częściej coś drogiego
    const wagi = FANTY.map(({ szansa }, i) => szansa * (1 + (s.t / GRA_S) * i * 0.7))
    let los = losuj(s) * wagi.reduce((a, b) => a + b, 0)
    typ = wagi.findIndex((waga) => (los -= waga) < 0)
    if (typ < 0) typ = 0
  }
  const f: Fant = { n: ++s.nr, typ, x: SW / 2, y: SH / 2, vx: 0, vy: 0, h: null, b: null, m: 0, skad: null, rzut: null, z: 0.5 }
  if (typ !== LEGENDA) {
    // Najdalej od pozostałych z kilku miejsc, żeby nie leżały na kupie
    let naj = -1
    for (let i = 0; i < 5; i++) {
      const [x, y] = [150 + losuj(s) * 100, 50 + losuj(s) * (SH - 100)]
      const d = Math.min(999, ...s.f.filter((o) => !o.b).map((o) => Math.hypot(o.x - x, o.y - y)))
      if (d > naj) [naj, f.x, f.y] = [d, x, y]
    }
  }
  s.f.push(f)
  zdarz(s, typ === LEGENDA ? 'legenda' : 'jest', '', f.x, f.y, typ)
}

function wyrzuc(f: Fant, vx: number, vy: number, z = 0.35) {
  Object.assign(f, { h: null, b: null, vx, vy, z })
}

/** Kładzie na stoliku. Pełny stolik wymienia najtańszego fanta, jeśli nowy jest lepszy. */
function poloz(s: State, i: number, f: Fant) {
  const g = s.g[i]!
  const moje = naStoliku(s, g.id)
  let m = [0, 1, 2, 3].find((k) => !moje.some((o) => o.m === k))
  if (m === undefined) {
    const najtanszy = moje.reduce((a, b) => (cena(b) < cena(a) ? b : a))
    if (cena(najtanszy) >= cena(f)) return false
    m = najtanszy.m
    const bok = i % 2 ? -1 : 1
    najtanszy.rzut = null
    wyrzuc(najtanszy, bok * 330, (losuj(s) - 0.5) * 160)
    zdarz(s, 'wypadl', g.id, najtanszy.x, najtanszy.y, najtanszy.typ)
  }
  zdarz(s, 'moje', g.id, f.x, f.y, f.typ, f.skad && f.skad !== g.id ? f.skad : '')
  Object.assign(f, { h: null, b: g.id, m, skad: null, rzut: null, vx: 0, vy: 0, z: 0, ...miejsce(i, s.g.length, m) })
  return true
}

function trafienie(s: State, kto: Biegacz, cel: Biegacz) {
  const f = niesiony(s, cel.id)
  Object.assign(cel, { lezy: OGLUSZENIE, spokoj: OGLUSZENIE + SPOKOJ, vx: kto.px * 420, vy: kto.py * 420, szarza: 0, kradnie: null })
  kto.szarza = 0
  zdarz(s, 'bec', kto.id, cel.x, cel.y, f ? f.typ : -1, cel.id)
  if (!f) return
  if (f.skad === kto.id) {
    // Właściciel odbił swoje: fant sam wraca na stolik
    f.h = null
    f.skad = null
    if (poloz(s, s.g.indexOf(kto), f)) {
      s.z.pop()
      zdarz(s, 'odzyskal', kto.id, cel.x, cel.y, f.typ, cel.id)
      return
    }
  }
  wyrzuc(f, -kto.px * 60 + (losuj(s) - 0.5) * 160, -kto.py * 60 + (losuj(s) - 0.5) * 160)
}

export function input(state: State, id: string, move: unknown): State {
  const { k, s: stuk } = (move ?? {}) as { k?: unknown; s?: unknown }
  const i = state.g.findIndex((g) => g.id === id)
  if (i < 0 || state.t >= GRA_S) return state
  const s = structuredClone(state)
  const g = s.g[i]!
  if (Array.isArray(k) && k.length === 2 && k.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    const [x, y] = k as [number, number]
    const d = Math.max(1, Math.hypot(x, y))
    g.kx = x / d
    g.ky = y / d
  }
  if (stuk && g.lezy <= 0 && g.szarza <= 0) {
    if (Math.hypot(g.kx, g.ky) > 0.1) {
      const d = Math.hypot(g.kx, g.ky)
      g.px = g.kx / d
      g.py = g.ky / d
    }
    const f = niesiony(s, id)
    if (f) {
      f.rzut = id
      wyrzuc(f, g.px * 460, g.py * 460, 0.4)
      zdarz(s, 'rzut', id, g.x, g.y, f.typ)
    } else if (g.co <= 0) {
      g.szarza = SZARZA_S
      g.co = SZARZA_CO
      g.kradnie = null
      zdarz(s, 'szarza', id, g.x, g.y)
    }
  }
  return s
}

export function tick(state: State, dtMs: number): State {
  const s = structuredClone(state)
  // Długi krok, na przykład po przycięciu, liczymy na raty
  for (let zostalo = dtMs / 1000; zostalo > 1e-6; zostalo -= 0.025) krok(s, Math.min(0.025, zostalo))
  s.z = s.z.filter((z) => s.t - z.t < 1)
  return s
}

function krok(s: State, dt: number) {
  const przed = s.t
  s.t += dt
  if (przed >= GRA_S) return
  const n = s.g.length

  for (const g of s.g) {
    g.co = Math.max(0, g.co - dt)
    g.lezy = Math.max(0, g.lezy - dt)
    g.spokoj = Math.max(0, g.spokoj - dt)
    g.x += g.vx * dt
    g.y += g.vy * dt
    g.vx *= Math.exp(-7 * dt)
    g.vy *= Math.exp(-7 * dt)
    if (g.lezy > 0) continue
    if (g.szarza > 0) {
      g.szarza = Math.max(0, g.szarza - dt)
      g.x += g.px * SZARZA * dt
      g.y += g.py * SZARZA * dt
      const cel = s.g.find((o) => o !== g && o.spokoj <= 0 && Math.hypot(o.x - g.x, o.y - g.y) < R * 2.1)
      if (cel) trafienie(s, g, cel)
      continue
    }
    const sila = Math.hypot(g.kx, g.ky)
    if (sila < 0.1) continue
    const v = niesiony(s, g.id) ? NIESIE : BIEG
    g.x += g.kx * v * dt
    g.y += g.ky * v * dt
    g.px = g.kx / sila
    g.py = g.ky / sila
  }
  // Gracze lekko się rozpychają
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      const [p, q] = [s.g[a]!, s.g[b]!]
      const [dx, dy] = [q.x - p.x, q.y - p.y]
      const d = Math.hypot(dx, dy) || 0.01
      const za = (R * 1.5 - d) / 2
      if (za <= 0) continue
      p.x -= (dx / d) * za * 0.4
      p.y -= (dy / d) * za * 0.4
      q.x += (dx / d) * za * 0.4
      q.y += (dy / d) * za * 0.4
    }
  for (const g of s.g) {
    g.x = Math.min(SW - R, Math.max(R, g.x))
    g.y = Math.min(SH - R, Math.max(R, g.y))
  }

  for (const f of s.f) {
    if (f.b) continue
    f.z = Math.max(0, f.z - dt)
    const h = f.h && s.g.find((g) => g.id === f.h)
    if (h) {
      f.x = h.x
      f.y = h.y
      const i = s.g.indexOf(h)
      if (w(i, n, h.x, h.y)) poloz(s, i, f)
      continue
    }
    f.x += f.vx * dt
    f.y += f.vy * dt
    f.vx *= Math.exp(-4.5 * dt)
    f.vy *= Math.exp(-4.5 * dt)
    if (f.x < R || f.x > SW - R) f.vx *= -0.6
    if (f.y < R || f.y > SH - R) f.vy *= -0.6
    f.x = Math.min(SW - R, Math.max(R, f.x))
    f.y = Math.min(SH - R, Math.max(R, f.y))
    const i = f.rzut ? s.g.findIndex((g) => g.id === f.rzut) : -1
    if (i >= 0 && w(i, n, f.x, f.y)) poloz(s, i, f)
  }

  s.g.forEach((g, i) => {
    if (g.lezy > 0 || niesiony(s, g.id)) {
      g.kradnie = null
      return
    }
    const blisko = s.f.find((f) => !f.h && !f.b && f.z <= 0 && Math.hypot(f.x - g.x, f.y - g.y) < 28)
    if (blisko) {
      Object.assign(blisko, { h: g.id, rzut: null, vx: 0, vy: 0 })
      if (blisko.skad === g.id) blisko.skad = null
      g.kradnie = null
      zdarz(s, 'wzial', g.id, g.x, g.y, blisko.typ)
      return
    }
    const j = s.g.findIndex((o, k) => k !== i && w(k, n, g.x, g.y) && doKradziezy(s, o.id).length > 0)
    if (j < 0 || g.szarza > 0) {
      g.kradnie = null
      return
    }
    const ofiara = s.g[j]!
    const cel = doKradziezy(s, ofiara.id)
      .map((f) => ({ f, d: Math.hypot(f.x - g.x, f.y - g.y) }))
      .reduce((a, b) => (b.d < a.d ? b : a))
    if (cel.d > 34) {
      g.kradnie = null
      return
    }
    if (g.kradnie?.n !== cel.f.n) {
      if (!g.kradnie) zdarz(s, 'alarm', g.id, g.x, g.y, cel.f.typ, ofiara.id)
      g.kradnie = { n: cel.f.n, ile: 0 }
    }
    g.kradnie.ile += dt / KRADZIEZ_S
    if (g.kradnie.ile < 1) return
    Object.assign(cel.f, { b: null, h: g.id, skad: ofiara.id })
    g.kradnie = null
    zdarz(s, 'kradnie', g.id, g.x, g.y, cel.f.typ, ofiara.id)
  })

  for (const f of s.f) {
    const g = f.b && s.g.find((o) => o.id === f.b)
    if (g) g.p += cena(f) * mnoznik(s.t) * dt
  }

  if (przed < LEGENDA_S && s.t >= LEGENDA_S) pojaw(s, LEGENDA)
  s.nastepny -= dt
  if (s.nastepny <= 0) {
    s.nastepny = 5.2 / (n + 0.5) + 0.5
    if (s.f.filter((f) => !f.b && !f.h).length < Math.ceil(n / 2) + 2) pojaw(s)
  }
}

export const punkty = (s: State) => Object.fromEntries(s.g.map((g) => [g.id, Math.round(g.p)]))
export const scores = (s: State) => (s.t >= GRA_S + WYNIK_S ? punkty(s) : null)
