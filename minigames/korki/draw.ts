import { CELLS, COLS, ROWS, STEP_MS, carPose, isLinked, isRoad, mateAt, neighbors, type Building, type Game } from './logic.ts'
import { CORK, INK, box, cx, cy, dot, drawMat, inked, speck, type Ctx } from './stol.ts'

// Rysunek planszy w jednostkach pola: jedno pole ma bok 1. Domy, sklepy i auta są gotowymi obrazkami,
// a drogi mają własny canvas, który zmienia się tylko razem z drogami.

/** Tyle pól ruchoma warstwa wystaje poza planszę, żeby napisy przy brzegu się nie ucinały. */
export const BLEED = 0.5
/** Kolor i kształt towaru: pizza, kostka lodu, kapsel, gwiazda, serce. */
const COLORS = ['#ff5d4a', '#56c5ff', '#ffd83d', '#74e07a', '#ff92dc']
const DARK = ['#c93a2b', '#2f93d1', '#dba51d', '#3faa50', '#d75fb1']
/** Tyle przed pojawieniem się budynku jego działka zaczyna migać. */
const NOTICE_MS = 1400

/** Krótkie efekty. Czas w ms z performance.now(). */
export interface Effects {
  pops: { cell: number; at: number }[]
  /** Kiedy pole dostało drogę, do błysku pod palcem. */
  built: Map<number, number>
  /** Droga pod palcem, od budynku `start`. `ok`: po puszczeniu palca zostanie. */
  draft: { start: Building; path: number[]; ok: boolean } | null
  /** Rysunek, który niczego nie połączył i właśnie znika. */
  failed: { path: number[]; at: number } | null
  /** Trasa podpowiedzi, dopóki gracz nie narysuje pierwszej drogi. */
  hint: number[] | null
}

/** Gotowe obrazki w gęstości ekranu. Po zmianie rozmiaru robi się nowy zestaw. */
export class Sprites {
  private readonly ready = new Map<string, HTMLCanvasElement>()
  constructor(private readonly scale: number) {}

  /** Obrazek o boku `size` pól ze środkiem w bieżącym zerze. */
  put(ctx: Ctx, key: string, size: number, paint: (ctx: Ctx) => void) {
    let image = this.ready.get(key)
    if (!image) {
      image = document.createElement('canvas')
      image.width = image.height = Math.ceil(size * this.scale)
      const inside = image.getContext('2d')!
      inside.scale(image.width / size, image.height / size)
      inside.translate(size / 2, size / 2)
      paint(inside)
      this.ready.set(key, image)
    }
    ctx.drawImage(image, -size / 2, -size / 2, size, size)
  }
}

/** Kształt towaru. Każdy kolor ma inny, więc kolorów nie trzeba rozróżniać. */
function symbol(ctx: Ctx, color: number, x: number, y: number, r: number) {
  ctx.beginPath()
  if (color === 0) {
    ctx.moveTo(x, y + r)
    ctx.lineTo(x - r, y - r * 0.75)
    ctx.lineTo(x + r, y - r * 0.75)
  } else if (color === 1) ctx.rect(x - r * 0.82, y - r * 0.82, r * 1.64, r * 1.64)
  else if (color === 2) ctx.arc(x, y, r * 0.95, 0, Math.PI * 2)
  else if (color === 3)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2
      const d = i % 2 ? r * 0.5 : r * 1.15
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    }
  else {
    ctx.moveTo(x, y + r)
    ctx.bezierCurveTo(x - r * 2, y - r * 0.2, x - r * 0.8, y - r * 1.5, x, y - r * 0.4)
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 2, y - r * 0.2, x, y + r)
  }
  ctx.closePath()
  inked(ctx, COLORS[color]!, r * 0.28)
}

/** Plansza, która się nie zmienia. */
export const drawGround = (ctx: Ctx, game: Game) => drawMat(ctx, game.city)

/** Drogi z korka: kontur, jasny brzeg, korek z kropkami i przerywana linia. */
export function drawRoads(ctx: Ctx, game: Game) {
  ctx.clearRect(0, 0, COLS, ROWS)
  const doors = new Set(game.buildings.map((b) => b.cell))
  const path = new Path2D()
  const lines = new Path2D()
  for (let cell = 0; cell < CELLS; cell++) {
    if (!isRoad(game, cell)) continue
    path.moveTo(cx(cell), cy(cell))
    path.lineTo(cx(cell) + 0.001, cy(cell)) // pojedyncze pole też ma być widoczne
    for (const next of neighbors(cell)) {
      if (!(isRoad(game, next) && next > cell) && !doors.has(next)) continue
      path.moveTo(cx(cell), cy(cell))
      path.lineTo(cx(next), cy(next))
      lines.moveTo(cx(cell), cy(cell))
      lines.lineTo(cx(next), cy(next))
    }
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [color, width] of [[INK, 0.74], ['#fbe0b3', 0.64], [CORK, 0.54]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  ctx.fillStyle = '#b9804a'
  for (let cell = 0; cell < CELLS; cell++) {
    if (!isRoad(game, cell)) continue
    for (let i = 0; i < 6; i++) {
      dot(ctx, cx(cell) + (speck(cell, i) - 0.5) * 0.42, cy(cell) + (speck(i + 9, cell) - 0.5) * 0.42, 0.018 + speck(i, cell) * 0.02)
      ctx.fill()
    }
  }
  ctx.strokeStyle = '#8a5a2b'
  ctx.lineWidth = 0.045
  ctx.lineCap = 'butt'
  ctx.setLineDash([0.14, 0.11])
  ctx.lineDashOffset = -0.055
  ctx.stroke(lines)
  ctx.setLineDash([])
}

function paintCar(ctx: Ctx, color: number, full: boolean, stop: boolean) {
  ctx.fillStyle = 'rgb(23 18 14 / 0.3)'
  box(ctx, -0.1, -0.17, 0.26, 0.43, 0.08)
  ctx.fill()
  if (stop) {
    ctx.fillStyle = 'rgba(255, 42, 18, 0.75)'
    dot(ctx, 0, 0.2, 0.14)
    ctx.fill()
  }
  box(ctx, -0.12, -0.21, 0.24, 0.42, 0.08)
  inked(ctx, COLORS[color]!, 0.045)
  ctx.fillStyle = DARK[color]!
  ctx.fillRect(0.05, -0.15, 0.045, 0.31)
  box(ctx, -0.085, -0.12, 0.17, 0.08, 0.025)
  ctx.fillStyle = INK
  ctx.fill()
  ctx.fillStyle = '#bfe6ff'
  ctx.fillRect(-0.06, -0.105, 0.05, 0.035)
  ctx.fillStyle = '#fff3c4'
  ctx.fillRect(-0.09, -0.195, 0.05, 0.035)
  ctx.fillRect(0.04, -0.195, 0.05, 0.035)
  if (full) {
    box(ctx, -0.08, -0.015, 0.16, 0.16, 0.03)
    inked(ctx, '#fff', 0.035)
  }
}

function paintBuilding(ctx: Ctx, { kind, color }: Building) {
  const main = COLORS[color]!
  ctx.fillStyle = 'rgb(23 18 14 / 0.3)'
  ctx.beginPath()
  ctx.ellipse(0.07, 0.42, 0.42, 0.09, 0, 0, Math.PI * 2)
  ctx.fill()
  if (kind === 'house') {
    // Dom: korek pod kolorowym daszkiem
    box(ctx, -0.33, -0.12, 0.66, 0.55, 0.05)
    inked(ctx, '#f3cd95', 0.055)
    ctx.fillStyle = CORK
    ctx.fillRect(0.2, -0.08, 0.1, 0.48)
    ctx.beginPath()
    ctx.moveTo(-0.46, -0.03)
    ctx.lineTo(-0.24, -0.43)
    ctx.lineTo(0.24, -0.43)
    ctx.lineTo(0.46, -0.03)
    ctx.closePath()
    inked(ctx, main, 0.06)
    ctx.beginPath()
    ctx.moveTo(0.43, -0.06)
    ctx.lineTo(0.22, -0.4)
    ctx.lineTo(0.1, -0.4)
    ctx.lineTo(0.22, -0.06)
    ctx.fillStyle = DARK[color]!
    ctx.fill()
    ctx.strokeStyle = 'rgb(255 255 255 / 0.7)'
    ctx.lineWidth = 0.045
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-0.33, -0.12)
    ctx.lineTo(-0.21, -0.34)
    ctx.stroke()
    symbol(ctx, color, 0, 0.19, 0.16)
    return
  }
  box(ctx, -0.42, -0.2, 0.84, 0.63, 0.05)
  inked(ctx, '#fff', 0.055)
  ctx.fillStyle = '#cbd3e6'
  ctx.fillRect(0.3, -0.1, 0.09, 0.5)
  box(ctx, -0.33, 0.13, 0.38, 0.21, 0.03)
  inked(ctx, '#ffd873', 0.04)
  box(ctx, 0.12, 0.11, 0.18, 0.32, 0.03)
  inked(ctx, '#6e3d1c', 0.04)
  // Markiza w paski i okrągły szyld odróżniają sklep od domu.
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.roundRect(-0.475 + i * 0.19, -0.17, 0.19, 0.24, [0, 0, 0.09, 0.09])
    inked(ctx, i % 2 ? '#fff' : main, 0.035)
  }
  dot(ctx, 0, -0.25, 0.27)
  inked(ctx, '#fff', 0.055)
  symbol(ctx, color, 0, -0.25, 0.155)
}

/** Mały rozbryzg „+1”, w tym samym stylu co wspólny okrzyk. */
function paintPlus(ctx: Ctx) {
  ctx.beginPath()
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const r = i % 2 ? 0.38 : 0.53
    ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 0.85)
  }
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 0.17
  ctx.stroke()
  inked(ctx, '#12a150', 0.055)
  ctx.rotate(-0.09)
  ctx.scale(0.46 / 40, 0.46 / 40)
  ctx.font = "400 40px 'Titan One', 'Figtree Variable', sans-serif"
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 11
  ctx.strokeStyle = INK
  ctx.strokeText('+1', 0, 1)
  ctx.fillStyle = '#fff'
  ctx.fillText('+1', 0, 1)
}

function paintAlarm(ctx: Ctx) {
  dot(ctx, 0, 0, 0.18)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 0.12
  ctx.stroke()
  inked(ctx, '#d92b12', 0.045)
  ctx.fillStyle = '#fff'
  box(ctx, -0.03, -0.11, 0.06, 0.13, 0.02)
  ctx.fill()
  dot(ctx, 0, 0.085, 0.034)
  ctx.fill()
}

/** Wszystko, co się rusza. Stół i drogi leżą na osobnych warstwach pod spodem. Bez `sprites` rysuje kształty wprost. */
export function draw(ctx: Ctx, game: Game, effects: Effects, now: number, calm: boolean, sprites?: Sprites) {
  const time = game.steps * STEP_MS
  ctx.clearRect(-BLEED, -BLEED, COLS + 2 * BLEED, ROWS + 2 * BLEED)

  const put = (key: string, x: number, y: number, size: number, scale: number, paint: (ctx: Ctx) => void, angle = 0) => {
    ctx.save()
    ctx.translate(x, y)
    if (angle) ctx.rotate(angle)
    if (scale !== 1) ctx.scale(scale, scale)
    if (sprites) sprites.put(ctx, key, size, paint)
    else paint(ctx)
    ctx.restore()
  }

  for (const [cell, at] of effects.built) {
    const age = (now - at) / 220
    if (age >= 1) effects.built.delete(cell)
    else {
      ctx.globalAlpha = 1 - age
      ctx.fillStyle = '#fff6df'
      dot(ctx, cx(cell), cy(cell), 0.28)
      ctx.fill()
      ctx.globalAlpha = 1
    }
  }

  for (const car of game.cars) {
    if (car.phase !== 'toShop' && car.phase !== 'toHome') continue
    const { x, y, angle } = carPose(car)
    const { color } = game.buildings[car.house]!
    const { loaded } = car
    const stop = car.wait > 0.3
    put(`auto ${color} ${loaded} ${stop}`, x, y, 0.8, 1, (c) => paintCar(c, color, loaded, stop), angle)
  }

  if (effects.failed) {
    const age = (now - effects.failed.at) / 350
    if (age >= 1) effects.failed = null
    else drawDraft(ctx, effects.failed.path, '#ff4a34', '#fff', 1 - age * age)
  }
  if (effects.draft) {
    const { path, ok } = effects.draft
    drawDraft(ctx, path, ok ? CORK : '#fff', ok ? '#fff' : INK, 1)
  }

  // Działka, na której zaraz coś stanie.
  for (const next of game.city.buildings.slice(game.buildings.length)) {
    if (next.at > time + NOTICE_MS) break
    ctx.globalAlpha = calm ? 0.7 : 0.6 + 0.4 * Math.sin(now / 90)
    put(`znak ${next.color}`, cx(next.cell), cy(next.cell), 0.7, 1, (c) => symbol(c, next.color, 0, 0, 0.22))
    ctx.globalAlpha = 1
  }

  for (const building of game.buildings) {
    const { cell, kind, color } = building
    const age = (time - building.at) / 300
    const pop = effects.pops.find((p) => p.cell === cell)
    let scale = 1
    if (!calm) {
      if (age < 1 && building.at > 0) scale = 0.3 + age * (1.9 - 1.2 * age)
      else if (pop) scale = 1 + 0.22 * Math.max(0, 1 - (now - pop.at) / 220)
    }
    // Dom bez drogi woła o połączenie. Gdy palec rysuje, woła tylko to, do czego ma dojechać.
    const { draft } = effects
    if (draft ? mateAt(game, draft.start, cell) : kind === 'house' && !isLinked(game, building)) {
      ctx.globalAlpha = calm ? 0.8 : 0.55 + 0.45 * Math.sin(now / 160)
      dot(ctx, cx(cell), cy(cell), 0.57)
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.17
      ctx.stroke()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 0.09
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    put(`${kind} ${color}`, cx(cell), cy(cell), 1.24, scale, (c) => paintBuilding(c, building))
  }

  // Klakson nad autem, które stoi dłużej: korek ma być widać z daleka.
  for (const car of game.cars) {
    if (car.wait < 0.6 || (car.phase !== 'toShop' && car.phase !== 'toHome')) continue
    const { x, y } = carPose(car)
    put('klakson', x, y - 0.3 - (calm ? 0 : Math.abs(Math.sin(now / 110)) * 0.06), 0.6, 0.85, paintAlarm)
  }

  effects.pops = effects.pops.filter((pop) => now - pop.at < 750)
  for (const { cell, at } of effects.pops) {
    const age = (now - at) / 750
    const x = cx(cell)
    const y = cy(cell)
    if (!calm)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + cell
        const reach = 0.3 + 0.75 * (1 - (1 - age) ** 3)
        ctx.globalAlpha = Math.min(1, (1 - age) * 2)
        put('okruch', x + Math.cos(a) * reach, y + Math.sin(a) * reach + age * age * 0.5, 0.24, 1, (c) => {
          box(c, -0.05, -0.08, 0.1, 0.16, 0.02)
          inked(c, CORK, 0.025)
        }, a + age * 7)
      }
    const grow = calm ? 1 : Math.min(1, age * 7) * (1 + 0.25 * Math.max(0, 1 - age * 4))
    ctx.globalAlpha = Math.min(1, (1 - age) * 3)
    put('plus', Math.min(COLS - 0.4, Math.max(0.4, x)), Math.max(0.3, y - 0.4 - (calm ? 0 : age * 0.45)), 1.5, grow, paintPlus)
    ctx.globalAlpha = 1
  }

  if (effects.hint) drawHint(ctx, effects.hint, now, calm)
}

/** Droga pod palcem. Ciemny kontur i jasny brzeg odcinają ją od maty i od gotowych dróg. */
function drawDraft(ctx: Ctx, path: number[], color: string, edge: string, alpha: number) {
  ctx.globalAlpha = alpha
  ctx.beginPath()
  for (const cell of path) ctx.lineTo(cx(cell), cy(cell))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [tone, width] of [[INK, 0.76], [edge, 0.66], [color, 0.5]] as const) {
    ctx.strokeStyle = tone
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** Kropki i palec na trasie z pierwszego domu do sklepu. */
function drawHint(ctx: Ctx, route: number[], now: number, calm: boolean) {
  ctx.beginPath()
  for (const cell of route) ctx.lineTo(cx(cell), cy(cell))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([0.001, 0.26])
  for (const [color, width] of [[INK, 0.2], ['#ffc928', 0.13]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.setLineDash([])
  if (calm) return
  const place = Math.min(1, ((now / 1300) % 1) * 1.25) * (route.length - 1)
  const i = Math.min(route.length - 2, Math.floor(place))
  const part = place - i
  dot(ctx, cx(route[i]!) * (1 - part) + cx(route[i + 1]!) * part, cy(route[i]!) * (1 - part) + cy(route[i + 1]!) * part, 0.24)
  inked(ctx, '#fff')
}
