// Włóczka: kolory szalików, pojedyncze oczka, kłębek, szydełko i kot.

import { INK, elipsa, figura, kolo, obrazek, tusz, wielokat, type Plotno } from '../wozkowisko/pedzel.ts'
import type { Oczko } from './logika.ts'

/** Dwa kolory pasków na szaliku, w kolejności z `COLORS`. */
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
export const pasek = (i: number, rzad: number) => KOLORY[i]![Math.floor(rzad / 2) % 2]!

const ciemniej = (hex: string, ile: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - ile))).join()})`
}

/** Jeden splot w polu 40×36 ze środkiem w zerze. */
export function oczko(g: Plotno, kolor: string, o: Oczko, rodzaj: 'o' | 's' | '=' | '.') {
  if (o === -1) return dziura(g)
  obrazek(g, `oczko ${kolor} ${o === 3} ${rodzaj}`, true, [-24, -24, 48, 48], (q) => {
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
    if (rodzaj === '.') petla('M-11 6a11 8 0 1 1 22 0a11 8 0 1 1-22 0', 6)
    else if (rodzaj === 'o') {
      petla('M-12-9Q-12 6 0 12')
      petla('M12-9Q12 6 0 12')
    } else {
      petla('M-12-11Q8 0-12 12')
      petla('M12-11Q-8 0 12 12')
      petla('M-9 0H9', 5)
    }
    if (o === 3) {
      q.fillStyle = '#ffffffd9'
      for (const x of [-12, 12]) {
        q.beginPath()
        q.ellipse(x, -8, 2.6, 5, 0, 0, 7)
        q.fill()
      }
    }
  })
}

function dziura(g: Plotno) {
  obrazek(g, 'dziura', true, [-24, -24, 48, 48], (q) => {
    q.fillStyle = '#2a1622'
    q.beginPath()
    q.ellipse(0, 0, 19, 16, 0, 0, 7)
    q.fill()
    q.strokeStyle = '#ffffff59'
    q.lineWidth = 2.5
    q.stroke(new Path2D('M-17-5q7 5 5 12M17-6q-8 4-4 13M-4-15q1 6 7 6'))
  })
}

/** Kłębek o promieniu 40. `obrot` kręci nitkami, gdy szalik rośnie. */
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

/** Mały haczyk, znak zaczepki. Około 40 na 40. */
export function haczyk(g: Plotno, kolor: string) {
  g.save()
  g.lineCap = g.lineJoin = 'round'
  for (const [c, w] of [[INK, 13], [kolor, 7]] as const) {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    g.moveTo(4, -17)
    g.lineTo(4, 5)
    g.arc(-5, 5, 9, 0, 2.7)
    g.stroke()
  }
  g.restore()
}

/** Kot w biegu, w prawo, łapami na zerze. Długi na około 150. */
export function kot(g: Plotno, faza: number) {
  g.save()
  g.lineCap = g.lineJoin = 'round'
  const skok = Math.abs(Math.sin(faza)) * 14
  g.translate(0, -skok)
  const RUDY = '#ff9a2e'
  const lapa = (x: number, k: number) => {
    for (const [c, w] of [[INK, 19], [RUDY, 10]] as const) {
      g.strokeStyle = c
      g.lineWidth = w
      g.beginPath()
      g.moveTo(x, -34)
      g.quadraticCurveTo(x + k * 9, -18, x + k * 26, -6 + skok * 0.6)
      g.stroke()
    }
  }
  const s = Math.sin(faza * 2)
  lapa(-34, -s)
  lapa(38, -s)
  for (const [c, w] of [[INK, 21], [RUDY, 12]] as const) {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    g.moveTo(-44, -50)
    g.bezierCurveTo(-80, -50, -70, -100 - s * 8, -98, -92 + s * 10)
    g.stroke()
  }
  tusz(g, 5)
  elipsa(g, 0, -46, 54, 25, RUDY)
  g.strokeStyle = '#d96a10'
  g.lineWidth = 6
  g.beginPath()
  for (const x of [-26, -8, 10]) {
    g.moveTo(x, -68)
    g.lineTo(x + 3, -54)
  }
  g.stroke()
  lapa(-24, s)
  lapa(46, s)
  tusz(g, 5)
  figura(g, 'M38-92 42-118 60-102 76-102 94-118 98-92Z', RUDY)
  elipsa(g, 68, -80, 31, 26, RUDY)
  for (const x of [58, 82]) {
    kolo(g, x, -84, 8, '#fff', false)
    kolo(g, x + 2, -83, 5, INK, false)
  }
  wielokat(g, [[66, -72], [76, -72], [71, -66]], '#ff5a7a')
  tusz(g, 3)
  g.stroke(new Path2D('M71-66q-5 7-10 2M71-66q5 7 10 2M44-74 26-78M44-68 28-64M98-74 114-78M98-68 112-64'))
  g.restore()
}
