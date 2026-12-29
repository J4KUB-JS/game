// Plansze turnieju: kto z kim, tabela między rundami i podium na koniec.

import type { Mood } from '../wspolne/Postac.tsx'
import { INK, kolo, ogranicz, wielokat, type Plotno, type Punkt } from '../wozkowisko/pedzel.ts'
import { malujTwarz } from '../wozkowisko/postacie.ts'
import { malujWojownika, type Poza } from './postac.ts'

export interface Zawodnik {
  /** Miejsce koloru w COLORS. */
  i: number
  imie: string
  ja: boolean
  /** Wynik każdej skończonej walki: 2 wygrana, 1 remis, 0 przegrana. */
  pkt: number
}
export interface Karta {
  /** Zasłania całą walkę. */
  pelna: boolean
  /** Plansza przed walką. `t` to kroki od jej początku, `zostalo` do gongu. */
  kontra?: { t: number; zostalo: number; tytul: string; my: [Zawodnik, Zawodnik]; sciaga: boolean }
  /** Pasek z miejscami wszystkich. */
  tabela?: Zawodnik[]
  podium?: { t: number; gracze: Zawodnik[] }
  /** Podpowiedź pod paskami albo, po walce, napis na dole. */
  dopisek?: { text: string; kolor: string; dol?: boolean }
}

interface Pedzle {
  g: Plotno
  W: number
  H: number
  zegar: number
  spokoj: boolean
  napisz(text: string, x: number, y: number, px: number, c: string, align?: CanvasTextAlign): void
  smuga(i: number): string
}

const ZLOTO = '#ffc928'
const GOTOWY: Poza = { x: 0, y: 0, kat: 0.1, sx: 1, sy: 1, przod: [48, -66, 1.5], tyl: [26, -50, 1.2], nogaP: [24, 0], nogaT: [-24, 0], mina: 'effort' }
const RADOSC: Poza = { x: 0, y: 0, kat: 0, sx: 1, sy: 1, przod: [44, -132, 1.5], tyl: [-40, -128, 1.5], nogaP: [20, 0], nogaT: [-20, 0], mina: 'happy' }
const wyrzut = (t: number) => 1 - (1 - ogranicz(t)) ** 3

export function malujKarte(p: Pedzle, k: Karta) {
  if (k.kontra) kontra(p, k.kontra)
  if (k.podium) podium(p, k.podium)
  if (k.tabela) pasek(p, k.tabela)
  if (k.dopisek) p.napisz(k.dopisek.text, p.W / 2, k.dopisek.dol ? p.H - 26 : Math.min(104, p.H * 0.31), Math.min(23, (p.W * 0.9) / k.dopisek.text.length), k.dopisek.kolor)
}

function buzia({ g, smuga }: Pedzle, x: number, y: number, r: number, z: Zawodnik, mina: Mood) {
  kolo(g, x, y, r + 5, z.ja ? ZLOTO : '#fff', false)
  kolo(g, x, y, r + 2.5, INK, false)
  kolo(g, x, y, r, smuga(z.i), false)
  g.save()
  g.translate(x, y + 2)
  g.scale(r / 26, r / 26)
  g.lineCap = g.lineJoin = 'round'
  malujTwarz(g, z.i, mina, false)
  g.restore()
}

/** Wszyscy w kolejności miejsc, pod każdym punkty. */
function pasek(p: Pedzle, gracze: Zawodnik[]) {
  const { g, W, H, napisz } = p
  const krok = Math.min(66, (W - 16) / gracze.length)
  const y = H - 36
  g.fillStyle = '#071d24e6'
  g.fillRect(0, H - 72, W, 72)
  gracze.forEach((z, n) => {
    const x = W / 2 + (n - (gracze.length - 1) / 2) * krok
    buzia(p, x, y - 8, 14, z, n ? 'ok' : 'happy')
    napisz(`${z.pkt} pkt`, x, y + 25, 13, z.ja ? ZLOTO : '#fff')
  })
}

function kontra(p: Pedzle, { t, zostalo, tytul, my, sciaga }: NonNullable<Karta['kontra']>) {
  const { g, W, H, spokoj, napisz, smuga, zegar } = p
  const wjazd = spokoj ? 1 : wyrzut(t / 14)
  const wyjazd = spokoj ? +(zostalo < 6) : ogranicz((14 - zostalo) / 14) ** 2
  const bok = (1 - wjazd + wyjazd) * W * 0.75
  if (wyjazd >= 1) return
  // Dwa pola przecięte ukośnie, każde w kolorze swojego gracza
  const pola: Punkt[][] = [
    [[-W, -9], [W * 0.58, -9], [W * 0.42, H + 9], [-W, H + 9]],
    [[W * 0.58, -9], [W * 2, -9], [W * 2, H + 9], [W * 0.42, H + 9]],
  ]
  for (const i of [0, 1] as const) {
    g.save()
    g.translate(i ? bok : -bok, 0)
    wielokat(g, pola[i]!, smuga(my[i].i))
    g.beginPath()
    for (const [x, y] of pola[i]!) g.lineTo(x, y)
    g.clip()
    g.fillStyle = '#ffffff33'
    for (let n = 0; n < 14; n++) {
      const x = ((n * 137 + (spokoj ? 0 : zegar * 9)) % (W + 240)) - 120
      g.fillRect(i ? W - x : x, ((n * 71) % 100) * H * 0.01, 130, 3 + (n % 3) * 3)
    }
    g.translate(i ? W * 0.79 : W * 0.21, H * 0.9)
    const q = Math.min(H / 200, W / 330)
    g.scale(i ? -q : q, q)
    malujWojownika(g, my[i].i, GOTOWY, i === 1, null)
    g.restore()
  }
  g.save()
  g.globalAlpha = wjazd * (1 - wyjazd)
  for (const [c, w] of [[INK, 20], ['#fff', 11]] as const) {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    g.moveTo(W * 0.58, -9)
    g.lineTo(W * 0.42, H + 9)
    g.stroke()
  }
  for (const i of [0, 1] as const) napisz(my[i].imie, W * (i ? 0.78 : 0.2), H * 0.2, Math.min(H * 0.1, (W * 0.5) / Math.max(5, my[i].imie.length)), '#fff')
  napisz(tytul, W / 2, H * 0.085, Math.min(H * 0.095, (W * 0.9) / tytul.length), '#fff')
  if (t > 8) {
    const pop = 1 + (1 - ogranicz((t - 8) / 9)) * 1.6
    g.translate(W / 2, H * 0.46)
    g.scale(pop, pop)
    g.rotate(-0.1)
    napisz('kontra', 0, 0, H * 0.15, ZLOTO)
  }
  g.restore()
  if (sciaga && wjazd * (1 - wyjazd) > 0.9) {
    // Trzy przepisy na combo, zanim zacznie się pierwsza walka
    g.fillStyle = '#071d24f2'
    g.fillRect(0, H - 74, W, 74)
    const px = Math.min(17, W / 36)
    napisz('Cios + Cios + Mocny', W * 0.25, H - 52, px, '#fff')
    napisz('W górę + Cios + Mocny', W * 0.75, H - 52, px, '#fff')
    napisz('Obrywasz? ODBIJ! wyrywa z combo raz na walkę', W / 2, H - 21, px, ZLOTO)
  }
}

function podium(p: Pedzle, { t, gracze }: NonNullable<Karta['podium']>) {
  const { g, W, H, spokoj, napisz, smuga, zegar } = p
  const wjazd = spokoj ? 1 : wyrzut(t / 16)
  const mistrz = gracze[0]!
  g.save()
  g.translate(0, (wjazd - 1) * H)
  g.fillStyle = '#071d24'
  g.fillRect(0, -H, W, H * 2 + 2)
  // Promienie za mistrzem
  const cx = W * 0.25
  for (let n = 0; n < 12; n++) {
    const a = (n / 12) * 6.283 + (spokoj ? 0 : zegar / 160)
    wielokat(g, [[cx, H * 0.6], [cx + Math.cos(a) * W, H * 0.6 + Math.sin(a) * W], [cx + Math.cos(a + 0.26) * W, H * 0.6 + Math.sin(a + 0.26) * W]] as Punkt[], smuga(mistrz.i))
  }
  wielokat(g, [[W * 0.54, -H], [W + 9, -H], [W + 9, H + 9], [W * 0.46, H + 9]] as Punkt[], '#071d24')
  g.save()
  g.translate(cx, H * 0.93 - (spokoj ? 0 : Math.abs(Math.sin(zegar / 9)) * 18))
  g.scale(H / 215, H / 215)
  malujWojownika(g, mistrz.i, RADOSC, false, null)
  g.restore()
  const tytul = mistrz.ja ? 'Wygrywasz turniej!' : `Mistrz: ${mistrz.imie}`
  napisz(tytul, W * 0.25, H * 0.1, Math.min(H * 0.1, (W * 0.8) / tytul.length), ZLOTO)
  const wys = Math.min(H * 0.17, (H - 24) / gracze.length)
  const lewo = W * 0.55
  gracze.forEach((z, n) => {
    const x = lewo + (1 - (spokoj ? 1 : wyrzut((t - 14 - (gracze.length - n) * 5) / 12))) * W
    const y = H / 2 + wys * (n - (gracze.length - 1) / 2)
    if (z.ja) {
      g.fillStyle = '#ffc92840'
      g.fillRect(x - 4, y - wys / 2 + 1, W * 0.44, wys - 2)
    }
    napisz(String(n + 1), x + 12, y, Math.min(24, wys * 0.6), n ? '#fff' : ZLOTO)
    buzia(p, x + 46, y, Math.min(17, wys * 0.33), z, n ? (n === gracze.length - 1 ? 'hit' : 'ok') : 'happy')
    napisz(z.imie, x + 74, y, Math.min(18, wys * 0.5, (W * 0.3) / z.imie.length), '#fff', 'left')
    napisz(`${z.pkt} pkt`, W * 0.97 + x - lewo, y, Math.min(18, wys * 0.5), '#fff', 'right')
  })
  g.restore()
}
