import type { SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

// Pola mają numery: rząd razy COLS plus kolumna. Pole 0 to lewy górny róg.
export const COLS = 9
export const ROWS = 11
export const CELLS = COLS * ROWS
/** Zapas ponad PLAY_MS i finał, bo zegar serwera może się lekko spóźniać. */
export const DURATION_MS = 38_000
export const PLAY_MS = 34_000
export const FINALE_MS = 2300
/** Tyle serwer czeka z oceną trafienia na ruchy, które idą przez sieć. */
export const GRACE_MS = 200
/** Jak długo piana leży na polach. */
export const FOAM_MS = 450
export const STUN_MS = 1600
/** Tyle po ocknięciu się gracza nie da się oblać znowu. */
export const SAFE_MS = 1000
/** Ostrzeżenie przed zalaniem kolejnego pierścienia pól i odstęp między nimi. */
export const FLOOD_WARN_MS = 2000
export const FLOOD_GAP_MS = 4500
export const FLOOD_RINGS = 2
/** Oblanie rywala daje więcej, niż kosztuje bycie oblanym, więc opłaca się atakować. */
export const HIT_POINTS = 10
export const LOSS = 5
export const MAX_RANGE = 5
export const MAX_BOTTLES = 4
export const MAX_BOOTS = 2

export type Power = 'piana' | 'butelka' | 'buty'
const POWERS: Power[] = ['piana', 'butelka', 'buty']

export interface Move {
  at: number
  /** Ile trwa całe przejście. */
  ms: number
  from: number
  to: number
  /** Jaką część drogi gracz ma już za sobą na początku. Przy zawracaniu w pół kroku nie zaczyna od środka pola. */
  skip: number
}

export interface Runner {
  id: string
  team: number
  /** Ostatnie przejścia z pola na pole, żeby dało się sprawdzić, gdzie gracz był chwilę temu. */
  moves: Move[]
  /** Zmienia się, gdy serwer przestawił gracza. Telefon bierze wtedy pozycję z serwera. */
  warp: number
  range: number
  bottles: number
  boots: number
  points: number
  stunUntil: number
  safeUntil: number
}

export interface Bottle {
  id: number
  owner: string
  cell: number
  range: number
  from: number
  boomAt: number
}

export interface Foam {
  id: number
  owner: string
  at: number
  cells: number[]
}

export interface State {
  difficulty: number
  time: number
  /** Do której chwili ocenione są trafienia. */
  judged: number
  runners: Runner[]
  crates: number[]
  /** Co jest w skrzynkach: numer pola i rzecz. */
  loot: Record<string, Power>
  powers: { cell: number; kind: Power }[]
  bottles: Bottle[]
  foams: Foam[]
  /** Ile pierścieni od brzegu jest już zalanych. */
  rings: number
  /** Licznik butelek i zdarzeń. */
  n: number
  /** Ostatnie oblania, do efektów. `by` to null, gdy winna jest powódź albo własna butelka. */
  events: { n: number; id: string; by: string | null; cell: number; flood: boolean }[]
  overAt: number | null
}

export type Input = { to: number; ms: number; at: number; skip: number } | { drop: true; at: number }

export const xOf = (cell: number) => cell % COLS
export const yOf = (cell: number) => Math.floor(cell / COLS)
export const cellOf = (x: number, y: number) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : y * COLS + x)
/** Barowe stołki stoją na polach o nieparzystej kolumnie i rzędzie. Nic ich nie rusza. */
export const isStool = (cell: number) => xOf(cell) % 2 === 1 && yOf(cell) % 2 === 1
export const ringOf = (cell: number) => Math.min(xOf(cell), yOf(cell), COLS - 1 - xOf(cell), ROWS - 1 - yOf(cell))
export const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
/** Sąsiednie pole w danym kierunku albo -1 za brzegiem. */
export const next = (cell: number, [dx, dy]: readonly [number, number]) => cellOf(xOf(cell) + dx, yOf(cell) + dy)

/** Pola startowe: najpierw rogi, potem środki boków. */
const STARTS = [cellOf(0, 0), cellOf(8, 10), cellOf(8, 0), cellOf(0, 10), cellOf(4, 0), cellOf(4, 10), cellOf(0, 5), cellOf(8, 5)]

/** Od postawienia do wybuchu. Im trudniej, tym krócej. */
export const fuse = (difficulty: number) => 2300 - (difficulty - 1) * 90
/** Tyle przed wybuchem pola, na które poleci piana, robią się czerwone. */
export const warning = (difficulty: number) => 1500 - (difficulty - 1) * 110
/** Przejście o jedno pole. */
export const stepMs = (boots: number, handicap = 0) => Math.round((195 - boots * 25) * (1 + handicap * 0.3))
export const floodAt = (difficulty: number, ring: number) =>
  PLAY_MS - 10_000 - (difficulty - 1) * 400 + ring * FLOOD_GAP_MS

/** Na którym polu ktoś jest w danej chwili. W połowie przejścia jest już na następnym. */
export function cellAt({ moves }: Pick<Runner, 'moves'>, time: number): number {
  const move = moves.findLast(({ at }) => at <= time) ?? moves[0]!
  return along(move, time) >= 0.5 ? move.to : move.from
}

/** Jaka część przejścia jest już za graczem, od 0 do 1. */
export const along = ({ at, ms, skip }: Move, time: number) =>
  ms ? Math.max(0, Math.min(1, skip + (time - at) / ms)) : 1

type Field = Pick<State, 'crates' | 'bottles' | 'rings'>
export const isWall = (cell: number, rings: number) => cell < 0 || isStool(cell) || ringOf(cell) < rings
export const canEnter = ({ crates, bottles, rings }: Field, cell: number) =>
  !isWall(cell, rings) && !crates.includes(cell) && !bottles.some((bottle) => bottle.cell === cell)

/** Pola, na które poleci piana: krzyż do ściany albo do pierwszej skrzynki, razem z nią. */
export function blast({ crates, rings }: Pick<State, 'crates' | 'rings'>, center: number, range: number): number[] {
  const cells = [center]
  for (const direction of DIRECTIONS) {
    let cell = center
    for (let i = 0; i < range; i++) {
      cell = next(cell, direction)
      if (isWall(cell, rings)) break
      cells.push(cell)
      if (crates.includes(cell)) break
    }
  }
  return cells
}

const far = (a: number, b: number) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b))

/** Pola wokół startu są wolne, żeby zawsze było gdzie uciec przed własną pierwszą butelką. W tłoku tylko te konieczne. */
function nearStart(cell: number, start: number, crowded: boolean): boolean {
  if (!crowded) return far(cell, start) <= 3
  const aside = Math.abs(xOf(cell) - xOf(start)) === 1 && Math.abs(yOf(cell) - yOf(start)) === 2
  return far(cell, start) <= 2 || aside
}

/** Pierwszy krok najkrótszej drogi do pola `goal`, a gdy tam nie da się dojść, do najbliższego mu pola. -1, gdy lepiej stać. */
export function stepTowards(field: Field, from: number, goal: number): number {
  const seen = new Set([from])
  let best = { gap: far(from, goal), first: -1 }
  let edge = [{ cell: from, first: -1 }]
  while (edge.length && best.gap > 0) {
    const wider: typeof edge = []
    for (const spot of edge) {
      for (const direction of DIRECTIONS) {
        const cell = next(spot.cell, direction)
        if (seen.has(cell) || !canEnter(field, cell)) continue
        seen.add(cell)
        const first = spot.first < 0 ? cell : spot.first
        wider.push({ cell, first })
        if (far(cell, goal) < best.gap) best = { gap: far(cell, goal), first }
      }
    }
    edge = wider
  }
  return best.first
}

/** Skrzynki i ich zawartość. Lewa i prawa połowa są takie same, żeby nikt nie miał lepszego miejsca. */
function stack(starts: number[], random: () => number): Pick<State, 'crates' | 'loot'> {
  const crowded = starts.length > 4
  const crates: number[] = []
  const loot: State['loot'] = {}
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x <= (COLS - 1) / 2; x++) {
      const pair = [...new Set([cellOf(x, y), cellOf(COLS - 1 - x, y)])]
      const crate = random() < (crowded ? 0.85 : 0.62)
      const prize = random() < 0.55 ? POWERS[Math.floor(random() * POWERS.length)] : undefined
      if (!crate || isStool(pair[0]!)) continue
      if (pair.some((cell) => starts.some((start) => nearStart(cell, start, crowded)))) continue
      crates.push(...pair)
      if (prize) for (const cell of pair) loot[cell] = prize
    }
  }
  return { crates, loot }
}

const note = (state: State, event: Omit<State['events'][number], 'n'>): State => ({
  ...state,
  n: state.n + 1,
  events: [...state.events, { n: state.n, ...event }].slice(-10),
})
const change = (state: State, id: string, patch: (runner: Runner) => Partial<Runner>): State => ({
  ...state,
  runners: state.runners.map((runner) => (runner.id === id ? { ...runner, ...patch(runner) } : runner)),
})

/** Wybuchy, na które przyszedł czas. Piana odpala też butelki, na które trafi. */
function explode(state: State): State {
  for (;;) {
    const bottle = state.bottles.filter(({ boomAt }) => boomAt <= state.time).sort((a, b) => a.boomAt - b.boomAt || a.id - b.id)[0]
    if (!bottle) return state
    const cells = blast(state, bottle.cell, bottle.range)
    const broken = state.crates.filter((cell) => cells.includes(cell))
    state = {
      ...state,
      bottles: state.bottles
        .filter((other) => other !== bottle)
        .map((other) => (cells.includes(other.cell) ? { ...other, boomAt: Math.min(other.boomAt, bottle.boomAt) } : other)),
      foams: [...state.foams, { id: bottle.id, owner: bottle.owner, at: bottle.boomAt, cells }],
      crates: state.crates.filter((cell) => !broken.includes(cell)),
      powers: [...state.powers, ...broken.flatMap((cell) => (state.loot[cell] ? [{ cell, kind: state.loot[cell] }] : []))],
    }
    state = change(state, bottle.owner, ({ points }) => ({ points: points + broken.length }))
  }
}

/** Najbliższe pole, na którym da się stanąć po zalaniu brzegów. */
function dryCell(cell: number, rings: number): number {
  let best = -1
  for (let to = 0; to < CELLS; to++) if (!isWall(to, rings) && (best < 0 || far(cell, to) < far(cell, best))) best = to
  return best
}

function knock(state: State, id: string, at: number, cell: number, moved: boolean): State {
  return change(state, id, ({ moves, warp }) => {
    const late = moves.at(-1)!.at > at
    return {
      moves: [{ at, ms: 0, from: cell, to: cell, skip: 0 }],
      // Telefon sam przewiduje oblanie, więc przestawiamy go tylko wtedy, gdy zdążył pobiec dalej.
      warp: warp + (late || moved ? 1 : 0),
      stunUntil: at + STUN_MS,
      safeUntil: at + STUN_MS + SAFE_MS,
    }
  })
}

/** Piwo zalewa brzegi: zabiera skrzynki i butelki, a graczy znosi do środka. */
function flood(state: State): State {
  while (state.rings < FLOOD_RINGS && state.time >= floodAt(state.difficulty, state.rings)) {
    const rings = state.rings + 1
    const dry = (cell: number) => ringOf(cell) >= rings
    const swept = state.runners.filter((runner) => !dry(cellAt(runner, state.time)))
    const landing = swept.map((runner) => dryCell(cellAt(runner, state.time), rings))
    state = {
      ...state,
      rings,
      crates: state.crates.filter((cell) => dry(cell) && !landing.includes(cell)),
      bottles: state.bottles.filter(({ cell }) => dry(cell)),
      powers: state.powers.filter(({ cell }) => dry(cell)),
    }
    swept.forEach(({ id }, i) => {
      state = knock(state, id, state.time, landing[i]!, true)
      state = change(state, id, ({ points }) => ({ points: points - LOSS }))
      state = note(state, { id, by: null, cell: landing[i]!, flood: true })
    })
  }
  return state
}

/** Kto stał w pianie. Ocenia z opóźnieniem, żeby zdążyły dojść ruchy z telefonów. */
function judge(state: State): State {
  const until = state.time - GRACE_MS
  for (let at = state.judged + 25; at <= until; at += 25) {
    state = { ...state, judged: at }
    for (const { id, team, safeUntil } of state.runners) {
      if (at < safeUntil) continue
      const cell = cellAt(state.runners.find((runner) => runner.id === id)!, at)
      const foam = state.foams.find((one) => {
        if (at < one.at || at >= one.at + FOAM_MS || !one.cells.includes(cell)) return false
        // Piana partnera nic nie robi, własna tak.
        return one.owner === id || state.runners.find((runner) => runner.id === one.owner)?.team !== team
      })
      if (!foam) continue
      const by = foam.owner === id ? null : foam.owner
      state = change(knock(state, id, at, cell, false), id, ({ points }) => ({ points: points - LOSS }))
      if (by) state = change(state, by, ({ points }) => ({ points: points + HIT_POINTS }))
      state = note(state, { id, by, cell, flood: false })
    }
  }
  return { ...state, foams: state.foams.filter(({ at }) => at + FOAM_MS + GRACE_MS + 50 > state.time) }
}

function collect(state: State): State {
  for (const power of state.powers) {
    const lucky = state.runners.find((runner) => runner.stunUntil <= state.time && cellAt(runner, state.time) === power.cell)
    if (!lucky) continue
    state = change({ ...state, powers: state.powers.filter((one) => one !== power) }, lucky.id, ({ range, bottles, boots }) =>
      power.kind === 'piana'
        ? { range: Math.min(MAX_RANGE, range + 1) }
        : power.kind === 'butelka'
          ? { bottles: Math.min(MAX_BOTTLES, bottles + 1) }
          : { boots: Math.min(MAX_BOOTS, boots + 1) },
    )
  }
  return state
}

export const server = {
  init(players, difficulty, seed): State {
    const random = seededRandom(seed)
    const starts = players.map((_, i) => STARTS[i % STARTS.length]!)
    return {
      difficulty,
      time: 0,
      judged: 0,
      runners: players.map(({ id, team }, i) => ({
        id,
        team,
        moves: [{ at: 0, ms: 0, from: starts[i]!, to: starts[i]!, skip: 0 }],
        warp: 0,
        range: 2,
        bottles: 1,
        boots: 0,
        points: 0,
        stunUntil: 0,
        safeUntil: 0,
      })),
      ...stack(starts, random),
      powers: [],
      bottles: [],
      foams: [],
      rings: 0,
      n: 1,
      events: [],
      overAt: null,
    }
  },

  input(raw, playerId, input): State {
    const state = raw as State
    if (state.overAt !== null || typeof input !== 'object' || input === null) return state
    const runner = state.runners.find(({ id }) => id === playerId)
    const { at, to, ms, drop, skip } = input as { at?: unknown; to?: unknown; ms?: unknown; drop?: unknown; skip?: unknown }
    if (!runner || !Number.isFinite(at)) return state
    const last = runner.moves.at(-1)!
    // Liczy się chwila na telefonie gracza, ale cofnąć się można tylko o czas podróży przez sieć.
    const when = Math.max(state.time - GRACE_MS, Math.min(state.time, at as number))
    if (when < runner.stunUntil) return state

    if (drop === true) {
      const cell = cellAt(runner, when)
      if (state.bottles.filter(({ owner }) => owner === playerId).length >= runner.bottles) return state
      if (!canEnter(state, cell)) return state
      const bottle = { id: state.n, owner: playerId, cell, range: runner.range, from: when, boomAt: when + fuse(state.difficulty) }
      return { ...state, n: state.n + 1, bottles: [...state.bottles, bottle] }
    }

    if (!Number.isInteger(to) || !Number.isFinite(ms) || (to as number) < 0 || (to as number) >= CELLS) return state
    const target = to as number
    if (target === last.to) return state
    // Butelek tu nie sprawdzamy: ktoś mógł ją postawić, zanim telefon się o niej dowiedział.
    if (far(last.to, target) !== 1 || isWall(target, state.rings) || state.crates.includes(target)) {
      return change(state, playerId, ({ warp }) => ({ warp: warp + 1 }))
    }
    // Zacząć w pół drogi można tylko przy zawracaniu.
    const part = target === last.from && Number.isFinite(skip) ? Math.max(0, Math.min(1, skip as number)) : 0
    const move = { at: Math.max(last.at, when), ms: Math.max(90, Math.min(500, ms as number)), from: last.to, to: target, skip: part }
    // Zostają ruchy z ostatniej sekundy i jeden wcześniejszy.
    const old = runner.moves.findLastIndex((one) => one.at <= state.time - 1000)
    return change(state, playerId, ({ moves }) => ({ moves: [...moves.slice(Math.max(0, old)), move] }))
  },

  tick(raw, dtMs): State {
    const before = raw as State
    let state = { ...before, time: before.time + dtMs }
    if (state.overAt !== null) return state
    state = collect(judge(flood(explode(state))))
    return state.time >= PLAY_MS ? { ...state, overAt: state.time } : state
  },

  /** Punkty drużyny: 10 za oblanie rywala, minus 5 za bycie oblanym albo zniesionym, 1 za skrzynkę. */
  scores(raw) {
    const { overAt, time, runners } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    return Object.fromEntries(runners.map(({ id, team }) => [id, teamPoints(runners, team)]))
  },
} satisfies SharedLogic

export const teamPoints = (runners: Runner[], team: number) =>
  runners.reduce((sum, runner) => sum + (runner.team === team ? runner.points : 0), 0)
