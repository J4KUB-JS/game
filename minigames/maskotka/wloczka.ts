// Włóczka: kolory, pojedyncze oczko, kłębek i szydełko.

import { INK, figura, kolo, obrazek, tusz, type Plotno } from '../wozkowisko/pedzel.ts'

/** Włóczka gracza i jej jasny odcień, w kolejności z `COLORS`. */
export const KOLORY: [string, string][] = [
  ['#3f5cff', '#a9c1ff'],
  ['#e23a20', '#ffd0a6'],
  ['#f3efe6', '#8fd4f0'],
  ['#4a4252', '#ffc928'],
  ['#ff5a9e', '#ffe0ec'],
  ['#1e9a50', '#c3ec8a'],
  ['#8b43ec', '#e0c2ff'],
  ['#25c4ba', '#fff3b8'],
]

export const ciemniej = (hex: string, ile: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - ile))).join()})`
}

/** Jeden splot w polu 40×36 ze środkiem w zerze. */
export function oczko(g: Plotno, kolor: string) {
  obrazek(g, `oczko ${kolor}`, true, [-24, -24, 48, 48], (q) => {
    const cien = ciemniej(kolor, 0.36)
    q.fillStyle = cien
    q.fillRect(-20.5, -18.5, 41, 37)
    const petla = (d: string, w = 11) => {
      q.strokeStyle = INK
      q.lineWidth = w + 5
      q.stroke(new Path2D(d))
      q.strokeStyle = kolor
      q.lineWidth = w
      q.stroke(new Path2D(d))
      // Skręcone nitki
      q.save()
      q.strokeStyle = cien
      q.lineWidth = 1.6
      q.setLineDash([2, 5])
      q.stroke(new Path2D(d))
      q.restore()
    }
    petla('M-12-9Q-12 6 0 12')
    petla('M12-9Q12 6 0 12')
  })
}

/** Kłębek o promieniu 40. `obrot` kręci nitkami, gdy maskotka rośnie. */
export function klebek(g: Plotno, i: number, obrot: number) {
  g.save()
  g.lineCap = g.lineJoin = 'round'
  kolo(g, 0, 5, 45, INK, false)
  kolo(g, 0, 0, 45, INK, false)
  kolo(g, 0, 0, 40, KOLORY[i]![0], false)
  g.beginPath()
  g.arc(0, 0, 40, 0, 7)
  g.clip()
  g.rotate(obrot)
  g.lineWidth = 4
  for (let n = 0; n < 3; n++) {
    g.rotate(2.1)
    g.strokeStyle = n === 1 ? KOLORY[i]![1] : ciemniej(KOLORY[i]![0], 0.32)
    g.beginPath()
    for (const d of [-20, -9, 2, 13]) {
      g.moveTo(-44, d)
      g.quadraticCurveTo(0, d + 22, 44, d)
    }
    g.stroke()
  }
  g.rotate(-6.3 - obrot)
  g.fillStyle = '#ffffff40'
  g.beginPath()
  g.ellipse(-14, -20, 13, 7, -0.6, 0, 7)
  g.fill()
  g.restore()
}

/** Szydełko. Czubek w zerze, rączka idzie w górę w prawo. */
export function szydelko(g: Plotno, raczka: string) {
  g.save()
  g.lineJoin = g.lineCap = 'round'
  g.rotate(0.5)
  tusz(g, 5)
  figura(g, 'M-6-3Q-8 7 1 7 8 6 7-4L8-70H-3L-3-13Q1-10 0-5-2-1-6-3Z', '#e9edf2')
  figura(g, 'M4-14V-64', null)
  g.fillStyle = raczka
  g.beginPath()
  g.roundRect(-9, -150, 23, 84, 10)
  g.fill()
  g.stroke()
  g.fillStyle = '#ffffff73'
  g.fillRect(-4, -140, 5, 58)
  g.restore()
}
