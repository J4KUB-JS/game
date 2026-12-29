// Rysunek maskotki: rzędy oczek owinięte dookoła, żeby wyglądała na okrągłą, i przyszyte części.

import { INK, elipsa, figura, kolo, tusz, type Plotno } from '../wozkowisko/pedzel.ts'
import { PROMIEN, RZEDOW, WYSOKOSC, type Czesc, type Maskotka, type Rodzaj } from './logika.ts'
import { KOLORY, ciemniej, oczko } from './wloczka.ts'

export const RZAD_H = WYSOKOSC / RZEDOW
export const yRzedu = (i: number) => -(i + 0.5) * RZAD_H

function pasek(g: Plotno, w: number, y: number, h: number, kolor: string, od = -1, dokad = 1) {
  g.fillStyle = kolor
  g.beginPath()
  g.roundRect(w * od, y - h / 2, w * (dokad - od), h, Math.min(h / 2, w))
  g.fill()
}

/** Jeden rząd: oczka przy brzegach są węższe, bo zawijają się do tyłu. `ile` to zrobiona część od lewej. */
export function rzad(g: Plotno, i: number, szer: number, kolor: string, ile = 1, przesun = 0) {
  const w = szer * PROMIEN
  const y = yRzedu(i)
  g.save()
  if (ile < 1) {
    g.beginPath()
    g.rect(-w - 20, y - 40, (2 * w + 20) * ile + 14, 80)
    g.clip()
  }
  pasek(g, w, y, RZAD_H + 5, ciemniej(kolor, 0.36))
  const n = Math.max(3, Math.round((Math.PI * w) / 21))
  const krok = Math.PI / n
  for (let k = 0; k <= n; k++) {
    const kat = -Math.PI / 2 + (k + ((i % 2) / 2 + przesun) % 1) * krok
    const c = Math.cos(kat)
    if (kat > Math.PI / 2 || c < 0.16) continue
    g.save()
    g.translate(Math.sin(kat) * w * 0.97, y)
    g.scale(((w * krok) / 40) * c * 1.06, (RZAD_H / 36) * 1.12)
    oczko(g, kolor)
    g.restore()
  }
  g.restore()
}

/** Maskotka stoi na (0, 0). `drga` rusza źrenicami. */
export function maluj(g: Plotno, m: Maskotka, i: number, drga = 0) {
  const kolor = KOLORY[i]![0]
  g.save()
  g.lineJoin = g.lineCap = 'round'
  for (const [c, d] of [['#fff', 9], [INK, 5]] as const) m.rzedy.forEach((w, r) => pasek(g, w * PROMIEN + d, yRzedu(r), RZAD_H + 5 + d * 2, c))
  m.rzedy.forEach((w, r) => rzad(g, r, w, kolor))
  // Miękki cień z boku i światło z góry
  m.rzedy.forEach((w, r) => {
    const p = w * PROMIEN
    g.fillStyle = '#17120e2b'
    g.fillRect(p * 0.62, yRzedu(r) - RZAD_H / 2, p * 0.36, RZAD_H)
    g.fillStyle = '#ffffff1f'
    g.fillRect(-p * 0.7, yRzedu(r) - RZAD_H / 2, p * 0.4, RZAD_H)
  })
  for (const c of m.czesci) {
    g.save()
    g.translate(c.x * PROMIEN, -c.y * WYSOKOSC)
    czesc(g, c, i, drga)
    g.restore()
  }
  g.restore()
}

/** Część ze środkiem w zerze. Skrzydło i ucho odbijają się w tę stronę, po której są. */
export function czesc(g: Plotno, { co, x }: Pick<Czesc, 'co' | 'x'>, i: number, drga = 0) {
  const [kolor, jasny] = KOLORY[i]!
  const bok = x < 0 ? -1 : 1
  tusz(g, 5)
  g.lineJoin = g.lineCap = 'round'
  const rysuj: Record<Rodzaj, () => void> = {
    oko() {
      kolo(g, 0, 0, 20, '#fff')
      kolo(g, Math.sin(drga) * 7, 5 + Math.cos(drga * 1.3) * 3, 9.5, INK, false)
      kolo(g, Math.sin(drga) * 7 - 3, 2 + Math.cos(drga * 1.3) * 3, 3, '#fff', false)
    },
    nos() {
      elipsa(g, 0, 0, 22, 15, INK)
      elipsa(g, -6, -5, 6, 3.5, '#ffffffb3', false)
      g.beginPath()
      g.moveTo(0, 14)
      g.lineTo(0, 26)
      g.stroke()
    },
    ucho() {
      kolo(g, 0, 0, 37, '#fff', false)
      kolo(g, 0, 0, 30, kolor)
      kolo(g, 0, 3, 16, jasny, false)
    },
    uszysko() {
      g.rotate(bok * 0.16)
      elipsa(g, 0, 0, 28, 68, '#fff', false)
      elipsa(g, 0, 0, 21, 61, kolor)
      elipsa(g, 0, 6, 10, 42, jasny, false)
    },
    dziob() {
      figura(g, 'M-38 0Q0-34 38 0 0 30-38 0Z', '#ff9a2e')
      figura(g, 'M-32 0Q0 9 32 0', null)
    },
    skrzydlo() {
      g.scale(bok, 1)
      figura(g, 'M-26-34Q34-34 44 34 18 44 6 32-6 40-14 24-30 24-26-34Z', '#fff')
      figura(g, 'M-20-28Q28-28 37 28 18 36 8 24-4 32-10 17-24 17-20-28Z', jasny)
    },
    usmiech() {
      figura(g, 'M-34-10Q0 34 34-10Q0 4-34-10Z', '#b3203a')
      figura(g, 'M-16 8Q0 0 16 8 0 20-16 8Z', '#ff7a90', false)
    },
    kokarda() {
      for (const s of [-1, 1]) {
        g.save()
        g.scale(s, 1)
        figura(g, 'M2 0Q20-34 46-24 52 0 46 24 20 32 2 0Z', '#ff3d8b')
        g.restore()
      }
      kolo(g, 0, 0, 11, '#ffc928')
    },
    marchewka() {
      figura(g, 'M-10-13Q-16 0-10 13L52 6Q58 0 52-3Z', '#ff7a1a')
      figura(g, 'M8-9V-1M24 7V0', null)
    },
    guzik() {
      kolo(g, 0, 0, 17, '#ffc928')
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]] as const) kolo(g, a, b, 2.6, INK, false)
    },
    uszko() {
      figura(g, `M-34 22Q${bok * 14}-62 ${bok * 20}-46 L34 22Q0 34-34 22Z`, '#fff', false)
      figura(g, `M-27 20Q${bok * 12}-50 ${bok * 17}-38 L27 20Q0 28-27 20Z`, kolor)
      figura(g, `M-12 15Q${bok * 8}-22 ${bok * 11}-18 L13 15Q0 19-12 15Z`, jasny, false)
    },
    ryjek() {
      elipsa(g, 0, 0, 36, 26, '#ff9ec4')
      elipsa(g, -12, 0, 6, 9, INK, false)
      elipsa(g, 12, 0, 6, 9, INK, false)
    },
    kwiatek() {
      for (let k = 0; k < 5; k++) kolo(g, Math.sin(k * 1.257) * 17, -Math.cos(k * 1.257) * 17, 13, '#ff3d8b')
      kolo(g, 0, 0, 11, '#ffc928')
    },
    wisienka() {
      figura(g, 'M2-20Q4-44 22-52', null)
      kolo(g, 0, 0, 24, '#e0182d')
      elipsa(g, -8, -9, 6, 4, '#ffffffb3', false, -0.6)
    },
    kropka() {
      elipsa(g, 0, 0, 27, 22, '#fff')
    },
  }
  rysuj[co]()
}
