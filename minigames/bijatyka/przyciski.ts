// Sześć przycisków na ekranie: lewy kciuk broni, prawy bije. Obraz jest zawsze poziomy:
// gdy telefon ma zablokowane obracanie, rysujemy go bokiem i tak samo liczymy dotyk.

import { INK, figura, kolo, ogranicz, tusz, type Plotno } from '../wozkowisko/pedzel.ts'
import { ZA_POZNO, mozna, type Akcja, type Walka, type Wejscie } from './walka.ts'

export type Przycisk = 'cios' | 'doskok' | 'podbicie' | 'super' | 'blok' | 'odskok'
interface Miejsce {
  id: Przycisk
  x: number
  y: number
  r: number
}

export const bokiem = (el: HTMLElement) => el.clientHeight > el.clientWidth

/** W, H: wymiary poziomego obrazu. */
export function rozklad(W: number, H: number): Miejsce[] {
  const u = ogranicz(Math.min(H / 350, W / 560), 0.68, 1.3)
  const m = (id: Przycisk, x: number, y: number, r: number): Miejsce => ({ id, x: x < 0 ? W + x * u : x * u, y: H - y * u, r: r * u })
  return [
    m('cios', -66, 60, 45), m('doskok', -156, 42, 35), m('podbicie', -48, 145, 33), m('super', -48, 218, 35),
    m('blok', 66, 60, 45), m('odskok', 156, 42, 35),
  ]
}

const WYGLAD: Record<Przycisk, { nazwa: string; kolor: string; znak: string }> = {
  cios: { nazwa: 'Cios', kolor: '#ff5a3c', znak: 'M-13-9H6Q13-9 13-2V4Q13 11 6 11H-13ZM-13-4H-20M-13 6H-20' },
  doskok: { nazwa: 'Mocny', kolor: '#ff9d1f', znak: 'M0-15L4-6 14-9 9 0 15 8 5 7 0 16-5 7-15 8-9 0-14-9-4-6Z' },
  podbicie: { nazwa: 'W górę', kolor: '#2f9bff', znak: 'M0-15L13 0H6V13H-6V0H-13Z' },
  super: { nazwa: 'Ulta', kolor: '#ffc928', znak: 'M0-16L5-5 17-4 8 4 11 15 0 9-11 15-8 4-17-4-5-5Z' },
  blok: { nazwa: 'Blok', kolor: '#2fc6bd', znak: 'M0-15L13-10V1Q12 11 0 16-12 11-13 1V-10Z' },
  odskok: { nazwa: 'Odskok', kolor: '#8a7bff', znak: 'M-15 0L0-13V-6H14V6H0V13Z' },
}

export interface Pulpit {
  /** Kiedy ostatnio wciśnięty, w ms. */
  wcisniete: Partial<Record<Przycisk, number>>
  trzymane: ReadonlySet<Przycisk>
  /** Przycisk, o którym mówi podpowiedź. */
  wskaz?: Przycisk
}

/** Czy przycisk przedłuża właśnie trwającą serię. */
const wCombo = (s: Walka, a: Akcja) => s.w[0].trafil && s.w[0].odTrafienia < 26 && s.w[1].seria > 0 && mozna(s.w[0], a)

export function malujPrzyciski(g: Plotno, W: number, H: number, s: Walka, p: Pulpit, zegar: number, spokoj: boolean, napisz: (text: string, x: number, y: number, px: number, c: string) => void) {
  const ja = s.w[0]
  const teraz = performance.now()
  const puls = spokoj ? 0.5 : (Math.sin(zegar / 3.2) + 1) / 2
  const odbij = mozna(ja, 'odbicie')
  for (const { id, x, y, r } of rozklad(W, H)) {
    const { nazwa, kolor, znak } = WYGLAD[id]
    const ult = id === 'super'
    const gotowy = ult && ja.pasek >= 100 && s.czas >= ZA_POZNO
    const breaker = id === 'odskok' && odbij
    const swieci = breaker || p.wskaz === id || (ult ? gotowy : id !== 'blok' && id !== 'odskok' && wCombo(s, id))
    const od = teraz - (p.wcisniete[id] ?? -999)
    const wcisk = p.trzymane.has(id) ? 0.9 : od < 120 ? 0.88 + 0.12 * (od / 120) : 1
    g.save()
    // Większy przycisk nie może wyjść za dolną krawędź
    g.translate(x, breaker ? y - r * 0.45 : y)
    g.scale((breaker ? 1.24 + puls * 0.1 : 1) * wcisk, (breaker ? 1.24 + puls * 0.1 : 1) * wcisk)
    if (od < 260 && !spokoj) {
      g.globalAlpha = 1 - od / 260
      g.strokeStyle = '#fff'
      g.lineWidth = 5
      g.beginPath()
      g.arc(0, 0, r + 6 + od / 9, 0, 7)
      g.stroke()
    }
    g.globalAlpha = swieci || !ult ? 0.96 : 0.8
    kolo(g, 0, 3, r + 3, INK, false)
    if (swieci) kolo(g, 0, 0, r + 6 + puls * 5, '#fff', false)
    kolo(g, 0, 0, r + 2, INK, false)
    kolo(g, 0, 0, r - 2, breaker ? '#ffc928' : ult && !gotowy ? '#40363a' : kolor, false)
    if (ult && !gotowy) {
      // Ładuje się jak zegar
      g.fillStyle = '#b0862a'
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, r - 2, -1.571, -1.571 + (ja.pasek / 100) * 6.283)
      g.fill()
    }
    g.fillStyle = '#ffffff40'
    g.beginPath()
    g.ellipse(-r * 0.2, -r * 0.5, r * 0.56, r * 0.25, -0.35, 0, 7)
    g.fill()
    if (breaker) napisz('ODBIJ!', 0, 0, r * 0.52, '#fff')
    else {
      g.save()
      g.translate(0, -r * 0.24)
      g.scale(r / 36, r / 36)
      g.lineJoin = g.lineCap = 'round'
      tusz(g, 4)
      figura(g, znak, '#fff')
      g.restore()
      napisz(nazwa, 0, r * 0.52, r * (nazwa.length > 5 ? 0.36 : 0.42), '#fff')
    }
    g.restore()
  }
}

/** Dotyk i klawiatura. `odbij` mówi, czy przycisk odskoku jest teraz przyciskiem wyrwania się. */
export function sterowanie(el: HTMLElement, poDotyku: () => void, odbij: () => boolean) {
  const palce = new Map<number, Przycisk>()
  const kolejka: Akcja[] = []
  const wcisniete: Pulpit['wcisniete'] = {}
  const trzymane = new Set<Przycisk>()
  const klawisze: Record<string, Przycisk> = { j: 'cios', k: 'doskok', i: 'podbicie', u: 'super', a: 'blok', s: 'odskok' }

  const nacisnij = (id: Przycisk) => {
    wcisniete[id] = performance.now()
    trzymane.add(id)
    if (id !== 'blok') kolejka.push(id === 'odskok' && odbij() ? 'odbicie' : id)
  }
  const dol = (e: PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    poDotyku()
    const obrot = bokiem(el)
    const [x, y] = obrot ? [e.offsetY, el.clientWidth - e.offsetX] : [e.offsetX, e.offsetY]
    const [W, H] = obrot ? [el.clientHeight, el.clientWidth] : [el.clientWidth, el.clientHeight]
    // Najbliższy przycisk, z zapasem na niecelny kciuk
    const [blisko] = rozklad(W, H).map((m) => ({ id: m.id, d: Math.hypot(m.x - x, m.y - y) / m.r })).sort((a, b) => a.d - b.d)
    if (!blisko || blisko.d > 1.5) return
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      /* palec już zniknął */
    }
    palce.set(e.pointerId, blisko.id)
    nacisnij(blisko.id)
  }
  const gora = (e: PointerEvent) => {
    const id = palce.get(e.pointerId)
    palce.delete(e.pointerId)
    if (id && ![...palce.values()].includes(id)) trzymane.delete(id)
  }
  const klawisz = (e: KeyboardEvent) => {
    const id = klawisze[e.key.toLowerCase()]
    if (!id || e.repeat) return
    if (e.type === 'keyup') trzymane.delete(id)
    else nacisnij(id)
  }
  const zgub = () => {
    palce.clear()
    trzymane.clear()
  }
  el.addEventListener('pointerdown', dol)
  el.addEventListener('pointerup', gora)
  el.addEventListener('pointercancel', gora)
  el.addEventListener('lostpointercapture', gora)
  addEventListener('keydown', klawisz)
  addEventListener('keyup', klawisz)
  addEventListener('blur', zgub)
  document.addEventListener('visibilitychange', zgub)

  return {
    wcisniete,
    trzymane,
    pobierz: (): Wejscie => ({ akcja: kolejka.shift() ?? null, trzyma: trzymane.has('blok') }),
    sprzataj() {
      el.removeEventListener('pointerdown', dol)
      el.removeEventListener('pointerup', gora)
      el.removeEventListener('pointercancel', gora)
      el.removeEventListener('lostpointercapture', gora)
      removeEventListener('keydown', klawisz)
      removeEventListener('keyup', klawisz)
      removeEventListener('blur', zgub)
      document.removeEventListener('visibilitychange', zgub)
    },
  }
}
