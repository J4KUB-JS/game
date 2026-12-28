import { CELLS, COLS, ROWS, STEP_MS, carPose, isLinked, isRoad, mateAt, neighbors, type Building, type Game } from './logic.ts'

// Cały rysunek jest w jednostkach pola planszy: jedno pole ma bok 1.

const INK = '#17120e'
const CORK = '#dca566'
/** Kolor i kształt towaru: pizza, kostka lodu, kapsel, gwiazda, serce. */
const COLORS = ['#ff5d4a', '#56c5ff', '#ffd83d', '#74e07a', '#ff92dc']
const FONT = "'Titan One', 'Figtree Variable', sans-serif"
/** Tyle przed pojawieniem się budynku jego działka zaczyna migać. */
const NOTICE_MS = 1400

type Ctx = CanvasRenderingContext2D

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

const cx = (cell: number) => (cell % COLS) + 0.5
const cy = (cell: number) => Math.floor(cell / COLS) + 0.5

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
}
function inked(ctx: Ctx, fill: string, width = 0.05) {
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = width
  ctx.stroke()
}
function label(ctx: Ctx, text: string, x: number, y: number, size: number, fill: string, stroke = INK) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 40, size / 40)
  ctx.font = `400 40px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 10
  ctx.strokeStyle = stroke
  ctx.strokeText(text, 0, 0)
  ctx.fillStyle = fill
  ctx.fillText(text, 0, 0)
  ctx.restore()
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
  ctx.lineJoin = 'round'
  inked(ctx, COLORS[color]!, r * 0.28)
}

/** Tło, które się nie zmienia: trawa nocą, park i puste działki. */
export function drawGround(ctx: Ctx, game: Game) {
  const { park, buildings } = game.city
  ctx.fillStyle = '#35306b'
  ctx.fillRect(0, 0, COLS, ROWS)
  ctx.fillStyle = '#3e397a'
  for (let cell = 0; cell < CELLS; cell++) {
    box(ctx, (cell % COLS) + 0.04, Math.floor(cell / COLS) + 0.04, 0.92, 0.92, 0.16)
    ctx.fill()
  }

  for (const cell of park) {
    box(ctx, cx(cell) - 0.47, cy(cell) - 0.47, 0.94, 0.94, 0.2)
    ctx.fillStyle = '#1d6650'
    ctx.fill()
    for (const [dx, dy, r] of [[-0.18, 0.12, 0.2], [0.18, 0.18, 0.17], [0.06, -0.18, 0.22]] as const) {
      dot(ctx, cx(cell) + dx, cy(cell) + dy, r)
      inked(ctx, '#2f9a6b', 0.04)
    }
  }
  ctx.setLineDash([0.12, 0.1])
  ctx.strokeStyle = '#a9a3e6'
  ctx.lineWidth = 0.045
  for (const { cell } of buildings) {
    box(ctx, cx(cell) - 0.36, cy(cell) - 0.36, 0.72, 0.72, 0.1)
    ctx.stroke()
  }
  ctx.setLineDash([])
}

function drawRoads(ctx: Ctx, game: Game) {
  const doors = new Set(game.buildings.map((b) => b.cell))
  ctx.beginPath()
  for (let cell = 0; cell < CELLS; cell++) {
    if (!isRoad(game, cell)) continue
    ctx.moveTo(cx(cell), cy(cell))
    ctx.lineTo(cx(cell) + 0.001, cy(cell)) // pojedynczy klocek też ma być widoczny
    for (const next of neighbors(cell)) {
      if (!(isRoad(game, next) && next > cell) && !doors.has(next)) continue
      ctx.moveTo(cx(cell), cy(cell))
      ctx.lineTo(cx(next), cy(next))
    }
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = INK
  ctx.lineWidth = 0.68
  ctx.stroke()
  ctx.strokeStyle = CORK
  ctx.lineWidth = 0.57
  ctx.stroke()
  ctx.strokeStyle = '#a56d35'
  ctx.lineWidth = 0.04
  ctx.setLineDash([0.1, 0.15])
  ctx.stroke()
  ctx.setLineDash([])
}

function drawCar(ctx: Ctx, game: Game, car: Game['cars'][number]) {
  const { x, y, angle } = carPose(car)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  if (car.wait > 0.3) {
    ctx.fillStyle = '#ff2a12'
    dot(ctx, 0, 0.2, 0.13)
    ctx.fill()
  }
  box(ctx, -0.105, -0.19, 0.21, 0.38, 0.07)
  inked(ctx, COLORS[game.buildings[car.house]!.color]!, 0.045)
  ctx.fillStyle = INK
  ctx.fillRect(-0.07, -0.11, 0.14, 0.06)
  if (car.loaded) {
    box(ctx, -0.075, -0.02, 0.15, 0.15, 0.03)
    inked(ctx, '#fff', 0.03)
  }
  ctx.restore()
}

function drawBuilding(ctx: Ctx, building: Building) {
  const color = COLORS[building.color]!
  if (building.kind === 'house') {
    box(ctx, -0.31, -0.12, 0.62, 0.52, 0.05)
    inked(ctx, '#fff3d1')
    ctx.beginPath()
    ctx.moveTo(-0.43, -0.08)
    ctx.lineTo(0, -0.46)
    ctx.lineTo(0.43, -0.08)
    ctx.closePath()
    ctx.lineJoin = 'round'
    inked(ctx, color)
    symbol(ctx, building.color, 0, 0.16, 0.17)
    return
  }
  box(ctx, -0.42, -0.36, 0.84, 0.78, 0.07)
  inked(ctx, '#fff')
  symbol(ctx, building.color, 0, 0.15, 0.2)
  // Markiza w paski odróżnia sklep od domu.
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.roundRect(-0.46 + i * 0.184, -0.44, 0.184, 0.3, [0, 0, 0.09, 0.09])
    inked(ctx, i % 2 ? '#fff' : color, 0.035)
  }
}

export function draw(ctx: Ctx, game: Game, effects: Effects, now: number, calm: boolean) {
  const time = game.steps * STEP_MS
  drawRoads(ctx, game)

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

  if (effects.failed) {
    const age = (now - effects.failed.at) / 350
    if (age >= 1) effects.failed = null
    else drawDraft(ctx, effects.failed.path, '#ff5d4a', 1 - age)
  }
  if (effects.draft) drawDraft(ctx, effects.draft.path, effects.draft.ok ? CORK : '#fff', effects.draft.ok ? 1 : 0.6)

  for (const car of game.cars) if (car.phase === 'toShop' || car.phase === 'toHome') drawCar(ctx, game, car)

  // Działka, na której zaraz coś stanie.
  for (const next of game.city.buildings.slice(game.buildings.length)) {
    if (next.at > time + NOTICE_MS) break
    ctx.globalAlpha = calm ? 0.6 : 0.5 + 0.35 * Math.sin(now / 90)
    symbol(ctx, next.color, cx(next.cell), cy(next.cell), 0.2)
    ctx.globalAlpha = 1
  }

  for (const building of game.buildings) {
    const { cell, kind } = building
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
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 0.07
      ctx.globalAlpha = calm ? 0.8 : 0.55 + 0.45 * Math.sin(now / 160)
      dot(ctx, cx(cell), cy(cell), 0.56)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    ctx.save()
    ctx.translate(cx(cell), cy(cell))
    ctx.scale(scale, scale)
    drawBuilding(ctx, building)
    ctx.restore()
  }

  // Klakson nad autem, które stoi dłużej: korek ma być widać z daleka.
  for (const car of game.cars) {
    if (car.wait < 0.6 || (car.phase !== 'toShop' && car.phase !== 'toHome')) continue
    const { x, y } = carPose(car)
    label(ctx, '!', x, y - 0.26 - (calm ? 0 : Math.abs(Math.sin(now / 110)) * 0.06), 0.36, '#fff', '#d92b12')
  }

  effects.pops = effects.pops.filter((pop) => now - pop.at < 750)
  for (const { cell, at } of effects.pops) {
    const age = (now - at) / 750
    const x = cx(cell)
    const y = cy(cell)
    if (!calm)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + cell
        const far = 0.3 + 0.75 * (1 - (1 - age) ** 3)
        ctx.save()
        ctx.translate(x + Math.cos(a) * far, y + Math.sin(a) * far + age * age * 0.5)
        ctx.rotate(a + age * 7)
        ctx.globalAlpha = Math.min(1, (1 - age) * 2)
        box(ctx, -0.05, -0.08, 0.1, 0.16, 0.02)
        inked(ctx, CORK, 0.025)
        ctx.restore()
      }
    ctx.globalAlpha = Math.min(1, (1 - age) * 3)
    label(ctx, '+1', Math.min(COLS - 0.4, Math.max(0.4, x)), Math.max(0.3, y - 0.35 - (calm ? 0 : age * 0.55)), 0.58, '#fff')
    ctx.globalAlpha = 1
  }

  if (effects.hint) drawHint(ctx, effects.hint, now, calm)
}

function drawDraft(ctx: Ctx, path: number[], color: string, alpha: number) {
  ctx.globalAlpha = alpha
  ctx.beginPath()
  for (const cell of path) ctx.lineTo(cx(cell), cy(cell))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = INK
  ctx.lineWidth = 0.6
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 0.48
  ctx.stroke()
  ctx.globalAlpha = 1
}

/** Kropki i palec na trasie z pierwszego domu do sklepu. */
function drawHint(ctx: Ctx, route: number[], now: number, calm: boolean) {
  ctx.beginPath()
  for (const cell of route) ctx.lineTo(cx(cell), cy(cell))
  ctx.strokeStyle = '#ffc928'
  ctx.lineWidth = 0.14
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([0.001, 0.26])
  ctx.stroke()
  ctx.setLineDash([])
  if (calm) return
  const place = Math.min(1, ((now / 1300) % 1) * 1.25) * (route.length - 1)
  const i = Math.min(route.length - 2, Math.floor(place))
  const part = place - i
  dot(ctx, cx(route[i]!) * (1 - part) + cx(route[i + 1]!) * part, cy(route[i]!) * (1 - part) + cy(route[i + 1]!) * part, 0.24)
  inked(ctx, '#fff')
}
