import { COLS, ROWS, type City } from './logic.ts'

// Nieruchome tło: barowy stół z góry, mata z planszą i rzeczy dookoła. Rysuje się raz, przy starcie
// i po zmianie rozmiaru. Jednostką jest pole planszy.

export type Ctx = CanvasRenderingContext2D
export const INK = '#17120e'
export const CORK = '#e3ad6c'

export const cx = (cell: number) => (cell % COLS) + 0.5
export const cy = (cell: number) => Math.floor(cell / COLS) + 0.5

export function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
export function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
}
export function inked(ctx: Ctx, fill: string, width = 0.05) {
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.stroke()
}

/** Stała „losowość” ozdób, zależna tylko od miejsca. */
export const speck = (a: number, b: number) => {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** Cień leży zawsze w prawo i w dół, bo lampa wisi z lewej u góry. */
export function shade(ctx: Ctx, x: number, y: number, r: number, power = 0.32) {
  ctx.fillStyle = `rgb(23 18 14 / ${power})`
  dot(ctx, x + r * 0.16, y + r * 0.24, r)
  ctx.fill()
}
/** Biały blik po lewej u góry okrągłej rzeczy. */
function glare(ctx: Ctx, x: number, y: number, r: number) {
  ctx.strokeStyle = 'rgb(255 255 255 / 0.8)'
  ctx.lineWidth = 0.055
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.42)
  ctx.stroke()
}

/** Kufel widziany z góry. */
function mug(ctx: Ctx, x: number, y: number, r: number, turn: number) {
  shade(ctx, x, y, r * 1.02)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  box(ctx, r * 0.7, -r * 0.3, r * 0.75, r * 0.6, r * 0.2)
  ctx.strokeStyle = INK
  ctx.lineWidth = r * 0.36
  ctx.stroke()
  ctx.strokeStyle = '#dfeaf5'
  ctx.lineWidth = r * 0.16
  ctx.stroke()
  ctx.restore()
  dot(ctx, x, y, r)
  inked(ctx, '#dfeaf5', 0.055)
  dot(ctx, x, y, r * 0.8)
  inked(ctx, '#ffb32e', 0.035)
  ctx.fillStyle = '#fffaf0'
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + turn
    dot(ctx, x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, r * 0.34)
    ctx.fill()
  }
  dot(ctx, x, y, r * 0.4)
  ctx.fill()
  ctx.fillStyle = '#e9dcc0'
  for (const [dx, dy, s] of [[0.2, 0.15, 0.1], [-0.15, 0.3, 0.07], [0.3, -0.25, 0.06]] as const) {
    dot(ctx, x + dx * r, y + dy * r, s * r)
    ctx.fill()
  }
  glare(ctx, x, y, r * 0.88)
}

/** Miska orzeszków. */
function nuts(ctx: Ctx, x: number, y: number, r: number) {
  shade(ctx, x, y, r * 1.02)
  dot(ctx, x, y, r)
  inked(ctx, '#d9483a', 0.055)
  dot(ctx, x, y, r * 0.78)
  inked(ctx, '#7d1f1a', 0.035)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4
    const far = r * (i ? 0.2 + (i % 3) * 0.14 : 0)
    ctx.beginPath()
    ctx.ellipse(x + Math.cos(a) * far, y + Math.sin(a) * far, r * 0.24, r * 0.15, a * 1.7, 0, Math.PI * 2)
    inked(ctx, i % 2 ? '#f0c27a' : '#dca055', 0.03)
  }
  glare(ctx, x, y, r * 0.89)
}

function cap(ctx: Ctx, x: number, y: number, r: number, color: string) {
  shade(ctx, x, y, r)
  ctx.beginPath()
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    ctx.lineTo(x + Math.cos(a) * r * (i % 2 ? 0.88 : 1.04), y + Math.sin(a) * r * (i % 2 ? 0.88 : 1.04))
  }
  ctx.closePath()
  inked(ctx, color, 0.045)
  dot(ctx, x, y, r * 0.62)
  ctx.strokeStyle = 'rgb(255 255 255 / 0.5)'
  ctx.lineWidth = 0.035
  ctx.stroke()
  glare(ctx, x, y, r * 0.45)
}

/** Leżący korek od wina. */
function cork(ctx: Ctx, x: number, y: number, turn: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  ctx.fillStyle = 'rgb(23 18 14 / 0.3)'
  box(ctx, -0.24, -0.06, 0.56, 0.26, 0.05)
  ctx.fill()
  box(ctx, -0.28, -0.13, 0.56, 0.26, 0.06)
  inked(ctx, CORK, 0.05)
  ctx.fillStyle = '#b9804a'
  ctx.fillRect(-0.24, 0.03, 0.48, 0.07)
  box(ctx, 0.15, -0.13, 0.13, 0.26, 0.05)
  inked(ctx, '#a8324a', 0.04)
  ctx.restore()
}

/** Okrągła podstawka pod dom albo kwadratowa pod sklep. */
function coaster(ctx: Ctx, x: number, y: number, square: boolean) {
  const outline = (r: number) => (square ? box(ctx, x - r, y - r, r * 2, r * 2, r * 0.3) : dot(ctx, x, y, r))
  ctx.save()
  ctx.translate(0.05, 0.08)
  outline(0.45)
  ctx.fillStyle = 'rgb(23 18 14 / 0.32)'
  ctx.fill()
  ctx.restore()
  outline(0.45)
  inked(ctx, '#f6e3bd', 0.05)
  outline(0.355)
  ctx.strokeStyle = '#c99f63'
  ctx.lineWidth = 0.035
  ctx.setLineDash([0.09, 0.07])
  ctx.stroke()
  ctx.setLineDash([])
}

/** Blat i rzeczy wokół maty. `left`, `top`, `right`, `bottom` to brzegi ekranu w polach planszy. */
export function drawTable(ctx: Ctx, left: number, top: number, right: number, bottom: number) {
  // Blat z desek
  const plank = 1.15
  for (let i = Math.floor(left / plank); i * plank < right; i++) {
    ctx.fillStyle = i % 2 ? '#d08a48' : '#c47d3c'
    ctx.fillRect(i * plank, top, plank + 0.02, bottom - top)
    ctx.strokeStyle = '#a9662f'
    ctx.lineCap = 'round'
    ctx.lineWidth = 0.05
    ctx.beginPath()
    for (let k = 0, y = top; y < bottom; k++, y += 1.6) {
      const x = (i + 0.2 + speck(i, k) * 0.6) * plank
      const from = y + speck(k, i) * 0.7
      ctx.moveTo(x, from)
      ctx.quadraticCurveTo(x + 0.12, from + 0.4, x, from + 0.8)
    }
    ctx.stroke()
    ctx.strokeStyle = '#6e3d1c'
    ctx.lineWidth = 0.05
    ctx.beginPath()
    ctx.moveTo(i * plank, top)
    ctx.lineTo(i * plank, bottom)
    ctx.stroke()
  }
  // Mokre ślady po kuflach
  ctx.strokeStyle = 'rgb(110 61 28 / 0.35)'
  ctx.lineWidth = 0.09
  for (const [x, y] of [[1.2, -1.7], [5.3, ROWS + 1.9], [-1.4, 5], [COLS + 1.5, 3]] as const) {
    dot(ctx, x, y, 0.55)
    ctx.stroke()
  }
  // Światło lampy
  const far = Math.max(right - left, bottom - top) * 0.62
  const light = ctx.createRadialGradient(COLS * 0.42, ROWS * 0.36, far * 0.25, COLS * 0.42, ROWS * 0.36, far)
  light.addColorStop(0, 'rgb(255 233 168 / 0.3)')
  light.addColorStop(0.55, 'rgb(255 233 168 / 0)')
  light.addColorStop(1, 'rgb(40 16 50 / 0.5)')
  ctx.fillStyle = light
  ctx.fillRect(left, top, right - left, bottom - top)

  // Rzeczy na stole. Na małym telefonie widać tylko te najbliżej maty.
  mug(ctx, 5.75, -0.72, 0.5, -0.5)
  cork(ctx, 4.72, -0.52, 0.5)
  cap(ctx, 2.75, -0.4, 0.2, '#2fd3c9')
  nuts(ctx, 3.1, -1.95, 0.62)
  cork(ctx, 4.6, -1.7, -0.5)
  cap(ctx, 6.3, -2.1, 0.24, '#ffc928')
  mug(ctx, 0.75, -2.75, 0.6, 2.6)
  cap(ctx, 0.4, ROWS + 0.55, 0.22, '#ffc928')
  cork(ctx, 6.55, ROWS + 0.6, -0.6)
  mug(ctx, 0.95, ROWS + 1.75, 0.6, 2.9)
  nuts(ctx, 6, ROWS + 2.1, 0.62)
  cap(ctx, 3.4, ROWS + 2.35, 0.22, '#ff3d8b')
  cork(ctx, 2.7, ROWS + 2, 0.9)
  for (const [x, y] of [[-1.3, 2], [COLS + 1.4, 6]] as const) mug(ctx, x, y, 0.65, x < 0 ? 3 : 0.2)
  for (const [x, y] of [[-1.4, 7], [COLS + 1.3, 1.4]] as const) nuts(ctx, x, y, 0.65)
}

/** Mata barowa, na której leży plansza, z przeszkodami i podstawkami pod przyszłe budynki. */
export function drawMat(ctx: Ctx, city: City) {
  ctx.fillStyle = 'rgb(23 18 14 / 0.35)'
  box(ctx, -0.02, 0.04, COLS + 0.2, ROWS + 0.2, 0.25)
  ctx.fill()
  box(ctx, -0.1, -0.1, COLS + 0.2, ROWS + 0.2, 0.25)
  inked(ctx, '#123a44', 0.07)
  ctx.save()
  box(ctx, -0.02, -0.02, COLS + 0.04, ROWS + 0.04, 0.2)
  ctx.clip()
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#1f5b66' : '#256873'
      ctx.fillRect(x - 0.02, y - 0.02, 1.04, 1.04)
      // Gumowe wypustki maty
      ctx.fillStyle = 'rgb(255 255 255 / 0.1)'
      for (const dx of [0.25, 0.5, 0.75])
        for (const dy of [0.25, 0.5, 0.75]) {
          dot(ctx, x + dx, y + dy, 0.035)
          ctx.fill()
        }
    }
  ctx.restore()

  for (const cell of city.park) {
    if (speck(cell, 4) < 0.5) mug(ctx, cx(cell) - 0.05, cy(cell), 0.34, speck(cell, 5) < 0.5 ? 0.5 : -0.5)
    else nuts(ctx, cx(cell), cy(cell), 0.4)
  }
  for (const { cell, kind } of city.buildings) coaster(ctx, cx(cell), cy(cell), kind === 'shop')
}
