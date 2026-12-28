import type { SharedLogic } from '../../src/shared/minigame.ts'
import { BOARDS, HEIGHT, WIDTH, type Board, type Point } from './boards.ts'

export const DURATION_MS = 40_000
export const PLAY_MS = 36_000
export const FINALE_MS = 1500
/** Gdy ktoś wpadnie, reszta ma już tylko tyle czasu. */
export const CHASE_MS = 14_000
/** O tyle może się cofnąć strzał, który szedł przez sieć. */
export const GRACE_MS = 250
/** Krok fizyki. Przy największej prędkości krążek przesuwa się o ułamek promienia, więc nie przeskoczy bandy. */
export const STEP_MS = 5
export const RADIUS = 4.2
/** Połowa grubości bandy. */
export const WALL = 1.4
export const MAX_SHOT = 190
const MAX_SPEED = 230
const BOUNCE = 0.82
const REACH = RADIUS + WALL

// Krążki celowo się nie zderzają: każdy tor zależy tylko od własnego strzału, więc telefon liczy go
// dokładnie tak samo jak serwer i nic nie skacze przez opóźnienie sieci. Nikt też nikomu nie blokuje kufla.
export interface Puck {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  /** Do kiedy policzony jest ruch. */
  t: number
  /** Od kiedy stoi. */
  restAt: number
  shots: number
  /** Strzał, który czeka, aż krążek stanie. */
  next: Shot | null
  /** Kiedy wpadł do kufla albo null. */
  doneAt: number | null
  /** Licznik odbić i siła ostatniego, do dźwięku i efektów. */
  hits: number
  force: number
  bumped: boolean
}

export interface Shot {
  vx: number
  vy: number
  at: number
}

export interface State {
  board: number
  difficulty: number
  time: number
  pucks: Puck[]
  /** Koniec gry, jeśli wszyscy nie wpadną wcześniej. */
  deadline: number
  overAt: number | null
}

export const boardOf = (seed: number) => Math.abs(Math.trunc(seed)) % BOARDS.length

/** Kufel jest mniejszy i przyjmuje tylko wolniejsze krążki, im trudniej. */
export const cupOf = (difficulty: number) => ({
  radius: 7 - (difficulty - 1) * 0.32,
  speed: 135 - (difficulty - 1) * 8,
})

/** Środek tacy w danej chwili. Bez sinusa, bo ten na każdym telefonie zaokrągla się inaczej. */
export function trayAt(tray: Board['trays'][number], ms: number, difficulty: number): number {
  const period = 4200 - (difficulty - 1) * 220
  const turn = (ms / period + tray.phase) % 1
  const way = turn < 0.5 ? turn * 2 : 2 - turn * 2
  return tray.from + (tray.to - tray.from) * way * way * (3 - 2 * way)
}

/** Połowa długości tacy: im trudniej, tym dłuższa. */
export const trayHalf = (tray: Board['trays'][number], difficulty: number) => tray.half + (difficulty - 1) * 0.25

type Segment = readonly [ax: number, ay: number, bx: number, by: number]
const lines = (points: Point[]): Segment[] =>
  points.slice(1).map((point, i) => [points[i]![0], points[i]![1], point[0], point[1]])
const SEGMENTS = BOARDS.map(({ outline, walls }) => [...lines([...outline, outline[0]!]), ...walls.flatMap(lines)])

function nearest([ax, ay, bx, by]: Segment, x: number, y: number): [number, number] {
  const dx = bx - ax
  const dy = by - ay
  const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return [ax + dx * along, ay + dy * along]
}

/** Odpycha krążek od punktu (px, py) i odbija prędkość. `kick` to najmniejsza prędkość po odbijaku. */
function collide(puck: Puck, px: number, py: number, reach: number, kick = 0, wallVx = 0) {
  const dx = puck.x - px
  const dy = puck.y - py
  const square = dx * dx + dy * dy
  if (square >= reach * reach || square === 0) return
  const distance = Math.sqrt(square)
  const nx = dx / distance
  const ny = dy / distance
  puck.x = px + nx * reach
  puck.y = py + ny * reach
  const into = (puck.vx - wallVx) * nx + puck.vy * ny
  if (into >= 0) return
  const strong = kick > 0 && into < -6
  const out = strong ? Math.max(kick, -into) : -into * BOUNCE
  puck.vx += (out - into) * nx
  puck.vy += (out - into) * ny
  if (into < -6) {
    puck.hits++
    puck.force = Math.round(-into)
    puck.bumped = strong
  }
}

/** Liczy ruch krążka do chwili `until`. Zmienia podany obiekt, więc dostaje zawsze kopię. */
export function roll(puck: Puck, index: number, difficulty: number, until: number): Puck {
  const board = BOARDS[index]!
  const segments = SEGMENTS[index]!
  const cup = cupOf(difficulty)
  const dt = STEP_MS / 1000
  // Im trudniej, tym bardziej ślisko.
  const grip = 1 - (difficulty - 1) * 0.04
  while (puck.doneAt === null && puck.t + STEP_MS <= until) {
    const still = puck.vx === 0 && puck.vy === 0
    if (still && puck.next && puck.t >= puck.next.at) {
      puck.vx = puck.next.vx
      puck.vy = puck.next.vy
      puck.next = null
      puck.shots++
    } else if (still && !puck.next && board.trays.length === 0) {
      // Stoi i nic go nie ruszy.
      puck.t += Math.floor((until - puck.t) / STEP_MS) * STEP_MS
      break
    }
    puck.t += STEP_MS
    const speed = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy)
    if (speed > 0) {
      const wet = board.puddles.some(({ x, y, r }) => (puck.x - x) ** 2 + (puck.y - y) ** 2 < r * r)
      const slower = speed - (wet ? 90 + speed * 3 : (38 + speed * 0.95) * grip) * dt
      let factor = slower < 3 ? 0 : slower / speed
      for (const { x, y, w, h, dx, dy } of board.boosts) {
        if (puck.x < x || puck.x > x + w || puck.y < y || puck.y > y + h) continue
        puck.vx += dx * 620 * dt
        puck.vy += dy * 620 * dt
        factor = Math.max(factor, 0.99)
      }
      const fast = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy) * factor
      if (fast > MAX_SPEED) factor *= MAX_SPEED / fast
      puck.vx *= factor
      puck.vy *= factor
      puck.x += puck.vx * dt
      puck.y += puck.vy * dt
      if (factor === 0) puck.restAt = puck.t
    }
    for (const tray of board.trays) {
      if (Math.abs(puck.y - tray.y) > REACH + 1) continue
      const half = trayHalf(tray, difficulty)
      const x = trayAt(tray, puck.t, difficulty)
      const push = (x - trayAt(tray, puck.t - STEP_MS, difficulty)) / dt
      const near = Math.max(x - half, Math.min(x + half, puck.x))
      collide(puck, near, tray.y, REACH, 0, push)
    }
    if (puck.vx === 0 && puck.vy === 0) continue
    for (const bumper of board.bumpers) collide(puck, bumper.x, bumper.y, bumper.r + RADIUS, 105)
    // Bandy na końcu i dwa razy, bo w narożniku odpychają się dwie. Dzięki temu nic nie wypycha krążka na zewnątrz.
    for (let pass = 0; pass < 2; pass++) {
      for (const segment of segments) {
        const [ax, ay, bx, by] = segment
        // Szybkie odrzucenie dalekich band, bo to najczęstsze liczenie w grze.
        if (puck.x < Math.min(ax, bx) - REACH || puck.x > Math.max(ax, bx) + REACH) continue
        if (puck.y < Math.min(ay, by) - REACH || puck.y > Math.max(ay, by) + REACH) continue
        const [px, py] = nearest(segment, puck.x, puck.y)
        collide(puck, px, py, REACH)
      }
    }
    const cx = puck.x - board.cup[0]
    const cy = puck.y - board.cup[1]
    if (cx * cx + cy * cy < cup.radius * cup.radius) {
      if (puck.vx * puck.vx + puck.vy * puck.vy < cup.speed * cup.speed) {
        puck.doneAt = puck.t
        puck.x = board.cup[0]
        puck.y = board.cup[1]
        puck.vx = puck.vy = 0
        puck.next = null
      }
    }
  }
  return puck
}

const CELL = 2
const COLUMNS = WIDTH / CELL + 1
const ROWS = HEIGHT / CELL + 1
const fields = new Map<number, Float64Array>()

/** Długość najkrótszej drogi do kufla z każdego pola siatki. Tace się nie liczą, bo odjeżdżają. */
function field(index: number): Float64Array {
  const known = fields.get(index)
  if (known) return known
  const board = BOARDS[index]!
  const free = (x: number, y: number) =>
    SEGMENTS[index]!.every((segment) => {
      const [px, py] = nearest(segment, x, y)
      return (px - x) ** 2 + (py - y) ** 2 >= (REACH - 0.9) ** 2
    }) && board.bumpers.every((b) => (b.x - x) ** 2 + (b.y - y) ** 2 >= (b.r + RADIUS - 0.5) ** 2)
  const way = new Float64Array(COLUMNS * ROWS).fill(Infinity)
  const queue = [Math.round(board.cup[0] / CELL) + Math.round(board.cup[1] / CELL) * COLUMNS]
  way[queue[0]!] = 0
  // Zwykłe poprawianie sąsiadów, aż nic się nie skraca. Siatka jest mała i liczona raz na planszę.
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!
    const cx = cell % COLUMNS
    const cy = Math.floor(cell / COLUMNS)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || y < 0 || x >= COLUMNS || y >= ROWS) continue
        const longer = way[cell]! + CELL * (dx && dy ? Math.SQRT2 : 1)
        const to = x + y * COLUMNS
        if (longer >= way[to]! - 1e-9 || !free(x * CELL, y * CELL)) continue
        way[to] = longer
        queue.push(to)
      }
    }
  }
  fields.set(index, way)
  return way
}

/** Ile zostało do kufla, licząc drogą, a nie przez bandy. */
export function distance(index: number, x: number, y: number): number {
  const way = field(index)
  let best = Infinity
  const cx = Math.round(x / CELL)
  const cy = Math.round(y / CELL)
  for (let row = Math.max(0, cy - 2); row <= Math.min(ROWS - 1, cy + 2); row++) {
    for (let column = Math.max(0, cx - 2); column <= Math.min(COLUMNS - 1, cx + 2); column++) {
      const gap = Math.sqrt((column * CELL - x) ** 2 + (row * CELL - y) ** 2)
      best = Math.min(best, way[column + row * COLUMNS]! + gap)
    }
  }
  return best
}

/** Jaką część drogi krążek ma za sobą, od 0 do 99. */
export function progress(index: number, { x, y }: Pick<Puck, 'x' | 'y'>): number {
  const [teeX, teeY] = BOARDS[index]!.tee
  const share = 1 - distance(index, x, y) / distance(index, teeX, teeY)
  return Math.max(0, Math.min(99, Math.round(share * 100)))
}

function advance(state: State): State {
  const pucks = state.pucks.map((puck) => roll({ ...puck }, state.board, state.difficulty, state.time))
  const done = pucks.flatMap((puck) => puck.doneAt ?? [])
  const deadline = done.length ? Math.min(PLAY_MS, Math.min(...done) + CHASE_MS) : PLAY_MS
  const over = done.length === pucks.length || state.time >= deadline
  return { ...state, pucks, deadline, overAt: over ? state.time : null }
}

export const server = {
  init(players, difficulty, seed): State {
    const board = boardOf(seed)
    const [x, y] = BOARDS[board]!.tee
    const still = { vx: 0, vy: 0, t: 0, restAt: 0, shots: 0, next: null, doneAt: null, hits: 0, force: 0, bumped: false }
    return {
      board,
      difficulty,
      time: 0,
      pucks: players.map(({ id }) => ({ id, x, y, ...still })),
      deadline: PLAY_MS,
      overAt: null,
    }
  },

  input(raw, playerId, input): State {
    const state = raw as State
    if (state.overAt !== null || typeof input !== 'object' || input === null) return state
    const { vx, vy, at } = input as Partial<Shot>
    if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(at)) return state
    const shot = { vx: vx!, vy: vy! }
    const speed = Math.sqrt(shot.vx ** 2 + shot.vy ** 2)
    if (speed < 1 || speed > MAX_SHOT + 1) return state
    let changed = false
    const pucks = state.pucks.map((puck) => {
      if (puck.id !== playerId || puck.doneAt !== null || puck.next) return puck
      changed = true
      const still = puck.vx === 0 && puck.vy === 0
      const wanted = Math.round(Math.max(state.time - GRACE_MS, Math.min(state.time, at!)) / STEP_MS) * STEP_MS
      const from = still ? Math.max(puck.restAt, wanted) : wanted
      // Stojący krążek cofa się do chwili strzału z telefonu i dogania czas przy najbliższym kroku.
      return { ...puck, next: { ...shot, at: from }, t: still ? Math.min(puck.t, from) : puck.t }
    })
    return changed ? { ...state, pucks } : state
  },

  tick(raw, dtMs): State {
    const state = raw as State
    if (state.overAt !== null) return { ...state, time: state.time + dtMs }
    return advance({ ...state, time: state.time + dtMs })
  },

  /** Kto wpadł, ma ponad 1000 i tym więcej, im szybciej. Reszta od 0 do 99 za przebytą drogę. */
  scores(raw) {
    const { overAt, time, pucks, board } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    return Object.fromEntries(
      pucks.map((puck) => [
        puck.id,
        puck.doneAt === null ? progress(board, puck) : 1000 + Math.round((DURATION_MS - puck.doneAt) / 10),
      ]),
    )
  },
} satisfies SharedLogic
