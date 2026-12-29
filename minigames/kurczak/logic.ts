import { seededRandom } from '../../src/shared/random.ts'

/** Tyle trwa samo granie, reszta czasu szkieletu to chwila na napis końcowy. */
export const PLAY_MS = 33_000
export const DURATION_MS = 35_000
export const COLS = 5
export const START_COL = 2
export const HOP_MS = 120
const STUN_MS = 1000
/** Więcej skoków na zapas nie zbieramy, żeby kurczak nie biegł dalej sam. */
const QUEUE = 3
const STEP_MS = 8
/** Tyle ostatnich skoków i potrąceń pamięta gra. Widz ogląda ją z opóźnieniem, więc sam bieżący stan mu nie wystarczy. */
const TRAIL = 4
const KNOCKS = 2
/** Pół szerokości kurczaka i zapas na zderzaku, w polach. Oba mniejsze niż na rysunku, na korzyść gracza. */
const BODY = 0.2
const BUMPER = 0.12

export type Move = 'up' | 'down' | 'left' | 'right'
export type Vehicle = 'taxi' | 'scooter' | 'keg' | 'bus'

export interface Pavement {
  kind: 'pavement'
  /** Kolumny zajęte przez donice i skrzynki. */
  blocked: number[]
}

export interface Lane {
  kind: 'lane'
  vehicle: Vehicle
  dir: 1 | -1
  /** Pola na sekundę. */
  speed: number
  /** Układ aut powtarza się co tyle pól. */
  period: number
  offset: number
  /** Lewe krawędzie i długości aut w jednym okresie. */
  cars: { at: number; len: number }[]
}

export type Row = Pavement | Lane

export interface Street {
  rows: Row[]
  /** 0 to trudność 1, 1 to trudność 10. */
  level: number
  random: () => number
}

const VEHICLES: Record<Vehicle, { len: number; speed: number }> = {
  taxi: { len: 1.8, speed: 1 },
  scooter: { len: 1.15, speed: 1.3 },
  keg: { len: 0.95, speed: 1.1 },
  bus: { len: 3.4, speed: 0.75 },
}
const KINDS = Object.keys(VEHICLES) as Vehicle[]

export function makeStreet(seed: number, difficulty: number): Street {
  const start: Row = { kind: 'pavement', blocked: [] }
  return { rows: [start, { ...start }], level: (difficulty - 1) / 9, random: seededRandom(seed) }
}

/** Rząd ulicy. Dalsze rzędy dobudowują się zawsze po kolei, więc na każdym telefonie są takie same. */
export function rowAt(street: Street, row: number): Row {
  if (row < 0) return { kind: 'pavement', blocked: [] }
  while (street.rows.length <= row) addBlock(street)
  return street.rows[row]!
}

/** Kilka jezdni i chodnik za nimi. */
function addBlock({ rows, level, random }: Street) {
  const between = (from: number, to: number) => from + random() * (to - from)
  const fewest = 1 + Math.round(level * 2)
  const most = 2 + Math.round(level * 3)
  const lanes = fewest + Math.floor(random() * (most - fewest + 1))
  let last = rows.findLast((row) => row.kind === 'lane')

  for (let i = 0; i < lanes; i++) {
    const free = KINDS.filter((kind) => kind !== last?.vehicle)
    const vehicle = free[Math.floor(random() * free.length)]!
    const { len, speed: factor } = VEHICLES[vehicle]
    const speed = (2 + level * 2.1) * factor * between(0.8, 1.2)
    const shortest = 1.9 - level * 1.18
    const cars: Lane['cars'] = []
    let period = 0
    for (let n = 3 + Math.floor(random() * 3); n > 0; n--) {
      cars.push({ at: period, len })
      period += len + speed * shortest * between(1, 2.3)
    }
    last = { kind: 'lane', vehicle, dir: random() < 0.5 ? 1 : -1, speed, period, offset: random() * period, cars }
    rows.push(last)
  }

  const before = rows.findLast((row) => row.kind === 'pavement')
  rows.push({ kind: 'pavement', blocked: obstacles(before?.blocked ?? [], level, random) })
  if (random() < 0.7 - level * 0.6) rows.push({ kind: 'pavement', blocked: [] })
}

function obstacles(before: number[], level: number, random: () => number): number[] {
  const blocked = new Set<number>()
  for (let n = Math.floor(random() * 2 + level * 1.2); n > 0; n--) blocked.add(Math.floor(random() * COLS))
  // Z każdego wolnego kawałka poprzedniego chodnika musi być droga prosto przed siebie.
  let open = false
  for (let col = 0; col <= COLS; col++) {
    const wall = col === COLS || before.includes(col)
    if (!wall) open ||= !blocked.has(col)
    else {
      if (!open && col > 0 && !before.includes(col - 1)) return []
      open = false
    }
  }
  return [...blocked].sort()
}

export function isFree(street: Street, row: number, col: number): boolean {
  if (row < 0 || col < 0 || col >= COLS) return false
  const at = rowAt(street, row)
  return at.kind === 'lane' || !at.blocked.includes(col)
}

const mod = (value: number, by: number) => ((value % by) + by) % by

/** O ile układ aut jest przesunięty w danej chwili. Zależy tylko od czasu. */
export const shift = (lane: Lane, trafficMs: number) => mod(lane.offset + (lane.dir * lane.speed * trafficMs) / 1000, lane.period)

/** Czy kurczak stojący środkiem w `x` dotyka auta. */
export function isHit(street: Street, row: number, x: number, trafficMs: number): boolean {
  const lane = rowAt(street, row)
  if (lane.kind !== 'lane') return false
  const from = shift(lane, trafficMs)
  return lane.cars.some(({ at, len }) => mod(x + BODY - (from + at + BUMPER), lane.period) < len - 2 * BUMPER + 2 * BODY)
}

export interface Hop {
  fromRow: number
  fromCol: number
  row: number
  col: number
  move: Move
  start: number
}

export interface Knock {
  at: number
  row: number
  x: number
  /** Dokąd odrzuciło kurczaka. */
  backRow: number
  backCol: number
}

export interface Game {
  street: Street
  /** Czas gry w milisekundach. */
  t: number
  /** Handicap przyspiesza zegar ruchu, ale ulica jest ta sama, tylko auta szybsze. */
  pace: number
  /** Lider skacze wolniej i dłużej leży. */
  hopMs: number
  stunMs: number
  row: number
  col: number
  hop: Hop | null
  queue: Move[]
  best: number
  bestAt: number
  hits: number
  hitAt: number
  hitRow: number
  hitX: number
  stunUntil: number
  /** Ostatnie skoki i potrącenia, dla widza. */
  trail: Hop[]
  knocks: Knock[]
}

export function newGame(seed: number, difficulty: number, handicap: number): Game {
  return {
    street: makeStreet(seed, difficulty),
    t: 0,
    pace: 1 + handicap * 0.35,
    hopMs: HOP_MS * (1 + handicap * 0.4),
    stunMs: STUN_MS * (1 + handicap * 0.5),
    row: 0,
    col: START_COL,
    hop: null,
    queue: [],
    best: 0,
    bestAt: 0,
    hits: 0,
    hitAt: -Infinity,
    hitRow: 0,
    hitX: 0,
    stunUntil: 0,
    trail: [],
    knocks: [],
  }
}

/** Ruch gracza w chwili `now`. */
export function press(game: Game, move: Move, now: number) {
  step(game, now)
  if (game.t >= PLAY_MS) return
  // Stuknięcie tuż przed końcem ogłuszenia też się liczy.
  if (game.stunUntil - game.t > 200) return
  if (game.queue.length < QUEUE) game.queue.push(move)
  startHop(game)
}

function startHop(game: Game) {
  if (game.hop || game.t < game.stunUntil) return
  const move = game.queue.shift()
  if (!move) return
  const row = game.row + (move === 'up' ? 1 : move === 'down' ? -1 : 0)
  const col = game.col + (move === 'right' ? 1 : move === 'left' ? -1 : 0)
  const free = isFree(game.street, row, col)
  // Zajęte pole: podskok w miejscu.
  game.hop = { fromRow: game.row, fromCol: game.col, row: free ? row : game.row, col: free ? col : game.col, move, start: game.t }
  game.trail = [...game.trail, game.hop].slice(-TRAIL)
}

/** Doprowadza grę do chwili `now`, małymi krokami, więc wolny telefon niczego nie przeskoczy. */
export function step(game: Game, now: number) {
  const end = Math.min(now, PLAY_MS)
  while (game.t < end) {
    const landing = game.hop ? game.hop.start + game.hopMs : Infinity
    const waking = game.stunUntil > game.t ? game.stunUntil : Infinity
    game.t = Math.min(end, (Math.floor(game.t / STEP_MS) + 1) * STEP_MS, landing, waking)
    if (game.t < game.stunUntil) continue
    if (game.hop && game.t >= landing) land(game)
    startHop(game)
    const { row, x } = place(game)
    if (isHit(game.street, row, x, game.t * game.pace)) knock(game, row, x)
  }
}

/** Rząd i miejsce, w którym kurczaka można teraz trafić. Rząd zmienia się w połowie skoku. */
function place({ hop, row, col, t, hopMs }: Game): { row: number; x: number } {
  if (!hop) return { row, x: col }
  const part = (t - hop.start) / hopMs
  return { row: part < 0.5 ? hop.fromRow : hop.row, x: hop.fromCol + (hop.col - hop.fromCol) * part }
}

function land(game: Game) {
  game.row = game.hop!.row
  game.col = game.hop!.col
  game.hop = null
  if (game.row > game.best) {
    game.best = game.row
    game.bestAt = game.t
  }
}

function knock(game: Game, row: number, x: number) {
  Object.assign(game, { hits: game.hits + 1, hitAt: game.t, hitRow: row, hitX: x, stunUntil: game.t + game.stunMs, hop: null, queue: [] })
  let back = Math.max(0, row - 3)
  while (rowAt(game.street, back).kind === 'lane') back--
  const near = Array.from({ length: COLS }, (_, col) => col).filter((col) => isFree(game.street, back, col))
  game.row = back
  game.col = near.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]!
  game.knocks = [...game.knocks, { at: game.t, row, x, backRow: back, backCol: game.col }].slice(-KNOCKS)
}

/** Najpierw najdalszy rząd, potem kto był w nim wcześniej, co do milisekundy. */
export function score({ best, bestAt }: Game): number {
  return best === 0 ? 0 : best * 100_000 + Math.round(PLAY_MS - bestAt)
}

const SWIPE_PX = 22

/**
 * Kierunek przesunięcia albo null, gdy to jeszcze stuknięcie. Długość liczy się z ruchu palca po ekranie,
 * bo pod trzęsawką pole ucieka spod nieruchomego palca, a bok z `offsetX`, bo lustro odwraca pole.
 */
export function gesture(screenX: number, screenY: number, fieldX: number, released = false): Move | null {
  if (Math.hypot(screenX, screenY) < SWIPE_PX) return null
  if (Math.abs(screenY) >= Math.abs(screenX)) return screenY > 0 ? 'down' : 'up'
  if (Math.abs(fieldX) < 10 && !released) return null
  return fieldX > 0 ? 'right' : 'left'
}
