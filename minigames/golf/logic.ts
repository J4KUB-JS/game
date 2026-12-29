import type { SharedLogic } from '../../src/shared/minigame.ts'
import { BOARDS, HEIGHT, WIDTH, type Board, type Point } from './boards.ts'

export const DURATION_MS = 40_000
/** Po tym czasie nic już się nie toczy. */
export const PLAY_MS = 37_000
export const FINALE_MS = 1500
export const MAX_ROUNDS = 8
/** Tyle po końcu celowania serwer czeka na strzały, które idą przez sieć. */
export const GRACE_MS = 250
/** Zapowiedź startu krążków, żeby wszystkie telefony zdążyły się o nim dowiedzieć. */
const READY_MS = 200
/** Najdłuższe toczenie w jednej turze. */
export const ROLL_MS = 4000
/** Chwila na zobaczenie, gdzie kto stanął. */
const PAUSE_MS = 250
/** Krok fizyki. Przy największej prędkości krążek przesuwa się o ułamek promienia, więc nie przeskoczy bandy. */
export const STEP_MS = 5
export const RADIUS = 4.2
/** Połowa grubości bandy. */
export const WALL = 1.4
export const MAX_SHOT = 190
const MAX_SPEED = 230
const BOUNCE = 0.82
const REACH = RADIUS + WALL

// Gra idzie turami. Najpierw wszyscy celują, a plansza stoi. Potem wszystkie krążki ruszają razem.
// Wszystkie strzały są znane przed startem, więc każdy telefon sam liczy to samo co serwer.
// Krążki zderzają się ze sobą. W pierwszej turze jeszcze nie, bo wszyscy startują z tego samego miejsca.
export interface Puck {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  /** Do której chwili zegara planszy policzony jest ruch. */
  t: number
  /** Uderzenia. Przegapiona tura też się liczy. */
  strokes: number
  /** Wycelowany strzał na tę turę. */
  aim: Shot | null
  /** Kiedy, według zegara planszy, wpadł do kufla albo null. */
  doneAt: number | null
  /** Po ilu ms swojej ostatniej tury wpadł. Rozstrzyga remis. */
  doneIn: number
  /** Licznik odbić i siła ostatniego, do dźwięku i efektów. */
  hits: number
  force: number
  bumped: boolean
  /** Ile razy i kto ostatnio trącił ten krążek. */
  knocks: number
  knockedBy: string | null
}

export interface Shot {
  vx: number
  vy: number
}

export interface State {
  board: number
  difficulty: number
  time: number
  /** Numer tury, od 1. */
  round: number
  /** W czasie toczenia to stan z chwili startu, już z prędkościami. */
  pucks: Puck[]
  /** Zegar planszy na początku tury. Idzie tylko wtedy, gdy krążki się toczą, więc tace czekają na strzał. */
  clock: number
  /** Do kiedy można celować. */
  aimUntil: number
  /** Kiedy krążki ruszają i jak długo się toczą. Null, gdy trwa celowanie. */
  launchAt: number | null
  rollMs: number
  overAt: number | null
}

/** Ile czasu na celowanie. Pierwsza tura jest dłuższa, żeby obejrzeć planszę. */
export const aimMs = (difficulty: number, round: number) => 4300 - (difficulty - 1) * 130 + (round === 1 ? 1500 : 0)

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

const isStill = (puck: Puck) => puck.vx === 0 && puck.vy === 0

/** Jeden krok ruchu krążka po planszy, bez pozostałych krążków. */
function step(puck: Puck, index: number, difficulty: number) {
  const board = BOARDS[index]!
  const dt = STEP_MS / 1000
  puck.t += STEP_MS
  const speed = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy)
  if (speed > 0) {
    const wet = board.puddles.some(({ x, y, r }) => (puck.x - x) ** 2 + (puck.y - y) ** 2 < r * r)
    const slower = speed - (wet ? 90 + speed * 3 : 38 + speed * 0.95) * dt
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
  }
  for (const tray of board.trays) {
    if (Math.abs(puck.y - tray.y) > REACH + 1) continue
    const half = trayHalf(tray, difficulty)
    const x = trayAt(tray, puck.t, difficulty)
    const push = (x - trayAt(tray, puck.t - STEP_MS, difficulty)) / dt
    const near = Math.max(x - half, Math.min(x + half, puck.x))
    collide(puck, near, tray.y, REACH, 0, push)
  }
  if (isStill(puck)) return
  for (const bumper of board.bumpers) collide(puck, bumper.x, bumper.y, bumper.r + RADIUS, 105)
  // Bandy na końcu, żeby nic nie wypychało krążka na zewnątrz.
  bounce(puck, index)
  const cup = cupOf(difficulty)
  const cx = puck.x - board.cup[0]
  const cy = puck.y - board.cup[1]
  if (cx * cx + cy * cy < cup.radius * cup.radius && puck.vx * puck.vx + puck.vy * puck.vy < cup.speed * cup.speed) {
    puck.doneAt = puck.t
    puck.x = board.cup[0]
    puck.y = board.cup[1]
    puck.vx = puck.vy = 0
  }
}

/** Odbicie od band. Dwa razy, bo w narożniku odpychają dwie. */
function bounce(puck: Puck, index: number) {
  for (let pass = 0; pass < 2; pass++) {
    for (const segment of SEGMENTS[index]!) {
      const [ax, ay, bx, by] = segment
      // Szybkie odrzucenie dalekich band, bo to najczęstsze liczenie w grze.
      if (puck.x < Math.min(ax, bx) - REACH || puck.x > Math.max(ax, bx) + REACH) continue
      if (puck.y < Math.min(ay, by) - REACH || puck.y > Math.max(ay, by) + REACH) continue
      const [px, py] = nearest(segment, puck.x, puck.y)
      collide(puck, px, py, REACH)
    }
  }
}

/** Liczy ruch jednego krążka do chwili `until`, jakby był sam na planszy. Zmienia podany obiekt. */
export function roll(puck: Puck, index: number, difficulty: number, until: number): Puck {
  while (puck.doneAt === null && puck.t + STEP_MS <= until) {
    if (isStill(puck) && BOARDS[index]!.trays.length === 0) {
      // Stoi i nic go nie ruszy.
      puck.t += Math.floor((until - puck.t) / STEP_MS) * STEP_MS
      break
    }
    step(puck, index, difficulty)
  }
  return puck
}

/** Tura w toku: krążki i pary, które jeszcze przez siebie przenikają. */
export interface Turn {
  t: number
  pucks: Puck[]
  passing: Set<string>
}

const pairKey = (i: number, j: number) => `${i}/${j}`
const touching = (a: Puck, b: Puck) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < 4 * RADIUS * RADIUS

/** Początek toczenia. Kto stoi na kimś, najpierw musi się rozejść, bo inaczej krążki by się rozstrzeliły. */
export function startTurn({ pucks, clock }: Pick<State, 'pucks' | 'clock'>): Turn {
  const passing = new Set<string>()
  pucks.forEach((a, i) =>
    pucks.slice(i + 1).forEach((b, k) => {
      if (touching(a, b)) passing.add(pairKey(i, i + 1 + k))
    }),
  )
  return { t: clock, pucks: pucks.map((puck) => ({ ...puck })), passing }
}

/** Zderzenie dwóch równie ciężkich krążków: wymieniają się prędkością wzdłuż linii środków. */
function clash(a: Puck, b: Puck): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const distance = Math.sqrt(dx * dx + dy * dy)
  if (distance === 0) return false
  const nx = dx / distance
  const ny = dy / distance
  const gap = (2 * RADIUS - distance) / 2
  a.x -= nx * gap
  a.y -= ny * gap
  b.x += nx * gap
  b.y += ny * gap
  const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
  if (into <= 0) return true
  const swap = (into * (1 + BOUNCE)) / 2
  a.vx -= swap * nx
  a.vy -= swap * ny
  b.vx += swap * nx
  b.vy += swap * ny
  if (into > 12) {
    for (const [one, other] of [[a, b], [b, a]] as const) {
      one.knocks++
      one.knockedBy = other.id
      one.force = Math.round(into)
    }
  }
  return true
}

/** Liczy ruch wszystkich krążków do chwili `until`, razem ze zderzeniami. Zmienia podany obiekt. */
export function rollAll(turn: Turn, index: number, difficulty: number, until: number, solo = false): Turn {
  const { pucks, passing } = turn
  while (turn.t + STEP_MS <= until) {
    turn.t += STEP_MS
    for (const puck of pucks) if (puck.doneAt === null) step(puck, index, difficulty)
    if (solo) continue
    for (let i = 0; i < pucks.length; i++) {
      for (let j = i + 1; j < pucks.length; j++) {
        const a = pucks[i]!
        const b = pucks[j]!
        if (a.doneAt !== null || b.doneAt !== null) continue
        const close = touching(a, b)
        if (passing.has(pairKey(i, j))) {
          if (!close) passing.delete(pairKey(i, j))
        } else if (close && clash(a, b)) {
          bounce(a, index)
          bounce(b, index)
        }
      }
    }
  }
  return turn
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

const moving = (puck: Puck) => puck.doneAt === null && !isStill(puck)

/** Start tury: wszyscy naraz, a z góry wiadomo, kiedy ostatni krążek stanie. */
function launch(state: State): State {
  const pucks = state.pucks.map((puck) =>
    puck.doneAt !== null
      ? puck
      : { ...puck, ...(puck.aim ?? { vx: 0, vy: 0 }), t: state.clock, strokes: puck.strokes + 1, aim: null },
  )
  const turn = startTurn({ ...state, pucks })
  let rollMs = 0
  do {
    rollMs += 100
    rollAll(turn, state.board, state.difficulty, state.clock + rollMs, state.round === 1)
  } while (rollMs < ROLL_MS && turn.pucks.some(moving))
  return { ...state, pucks, launchAt: state.time + READY_MS, rollMs }
}

/** Koniec tury: krążki stają tam, dokąd dojechały. */
function settle(state: State): State {
  const clock = state.clock + state.rollMs
  const turn = rollAll(startTurn(state), state.board, state.difficulty, clock, state.round === 1)
  const pucks = turn.pucks.map((puck, i) => ({
    ...puck,
    vx: 0,
    vy: 0,
    doneIn: puck.doneAt !== null && state.pucks[i]!.doneAt === null ? puck.doneAt - state.clock : puck.doneIn,
  }))
  const left = pucks.filter((puck) => puck.doneAt === null).length
  const round = state.round + 1
  const aimUntil = state.time + aimMs(state.difficulty, round)
  // Gdy został jeden, i tak jest ostatni, więc nikt nie czeka na jego kolejne próby.
  const over =
    left === 0 ||
    (left === 1 && pucks.length > 1) ||
    round > MAX_ROUNDS ||
    aimUntil + GRACE_MS + READY_MS + ROLL_MS + PAUSE_MS > PLAY_MS
  return { ...state, pucks, clock, round: over ? state.round : round, aimUntil, launchAt: null, overAt: over ? state.time : null }
}

/** Kto wpadł, ma co najmniej 100: po 100 za każde zaoszczędzone uderzenie. Przy tylu samo liczy się, kto wpadł w turze wcześniej. */
export const cupScore = ({ strokes, doneIn }: Puck) => 100 * (MAX_ROUNDS + 1 - strokes) + 99 - Math.min(99, Math.floor(doneIn / 41))

export const server = {
  init(players, difficulty, seed): State {
    const board = boardOf(seed)
    const [x, y] = BOARDS[board]!.tee
    const still = { vx: 0, vy: 0, t: 0, strokes: 0, aim: null, doneAt: null, doneIn: 0, hits: 0, force: 0, bumped: false, knocks: 0, knockedBy: null }
    return {
      board,
      difficulty,
      time: 0,
      round: 1,
      pucks: players.map(({ id }) => ({ id, x, y, ...still })),
      clock: 0,
      aimUntil: aimMs(difficulty, 1),
      launchAt: null,
      rollMs: 0,
      overAt: null,
    }
  },

  input(raw, playerId, input): State {
    const state = raw as State
    if (state.overAt !== null || state.launchAt !== null || typeof input !== 'object' || input === null) return state
    const { vx, vy, round } = input as Partial<Shot & { round: number }>
    // Numer tury chroni przed strzałem, który przez sieć dotarł dopiero w następnej.
    if (round !== state.round || !Number.isFinite(vx) || !Number.isFinite(vy)) return state
    const speed = Math.sqrt(vx! ** 2 + vy! ** 2)
    if (speed < 1 || speed > MAX_SHOT + 1) return state
    if (!state.pucks.some((puck) => puck.id === playerId && puck.doneAt === null)) return state
    // Do startu można celować od nowa: liczy się ostatni strzał.
    return { ...state, pucks: state.pucks.map((puck) => (puck.id === playerId ? { ...puck, aim: { vx: vx!, vy: vy! } } : puck)) }
  },

  tick(raw, dtMs): State {
    const before = raw as State
    const state = { ...before, time: before.time + dtMs }
    if (state.overAt !== null) return state
    if (state.launchAt !== null) return state.time >= state.launchAt + state.rollMs + PAUSE_MS ? settle(state) : state
    const everyone = state.pucks.every((puck) => puck.doneAt !== null || puck.aim)
    return everyone || state.time >= state.aimUntil + GRACE_MS ? launch(state) : state
  },

  /** Kto nie wpadł, ma od 0 do 99 za przebytą drogę. */
  scores(raw) {
    const { overAt, time, pucks, board } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    return Object.fromEntries(
      pucks.map((puck) => [puck.id, puck.doneAt === null ? progress(board, puck) : cupScore(puck)]),
    )
  },
} satisfies SharedLogic
