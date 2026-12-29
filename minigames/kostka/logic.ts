import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { MAPS, TALL, buildTrack, type Track } from './maps.ts'

export const DURATION_MS = 49_000
export const PLAY_MS = 45_000
const FINALE_MS = 2800
/** Tyle leży po wywrotce, zanim ruszy od nowa. */
export const CRASH_MS = 520

/** Fizyka idzie stałymi krokami, więc na każdym telefonie jest taka sama. */
export const STEPS = 120
export const SPEED = 10.4
const DX = SPEED / STEPS
const GRAVITY = 97.5 / STEPS / STEPS
const JUMP = 20.5 / STEPS
const PAD = 27.7 / STEPS
const MAX_FALL = 27 / STEPS

export interface Cube {
  /** Lewy dolny róg w kratkach. */
  x: number
  y: number
  v: number
  /** 1: spada w dół, -1: spada w górę. */
  down: 1 | -1
  ground: boolean
  held: boolean
  /** Palec dotknął i jeszcze niczego nie zrobił: tylko taki dotyk działa na kulę. */
  fresh: boolean
  dead: boolean
}

export const newCube = (): Cube => ({ x: 0, y: 0, v: 0, down: 1, ground: true, held: false, fresh: false, dead: false })

/** Cała gra chodzi szybciej na trudnym i na każdym następnym okrążeniu, a skok ma zawsze tę samą długość. */
export const paceOf = (difficulty: number, lap: number) => (0.96 + difficulty * 0.032) * Math.min(1.5, 1.1 ** lap)

/** Jak szeroko i wysoko kłuje kolec. U lidera kolce są większe. */
export const spikeSize = (handicap: number) => ({ half: 0.16 + handicap * 0.08, tall: 0.58 + handicap * 0.14 })

const columnAt = (track: Track, x: number) => track.cells[((x % track.length) + track.length) % track.length]!
const floorAt = (track: Track, x: number) => x < 0 || columnAt(track, x)[0] !== '_'

/** Jeden krok fizyki. Zmienia kostkę w miejscu, bo woła się go 120 razy na sekundę. */
export function step(track: Track, cube: Cube, handicap = 0): '' | 'jump' | 'pad' | 'orb' | 'flip' | 'land' | 'dead' {
  if (cube.dead) return 'dead'
  let event: ReturnType<typeof step> = ''
  if (cube.ground && cube.held) {
    cube.v = JUMP * cube.down
    cube.fresh = false
    event = 'jump'
  }
  const wasGround = cube.ground
  const old = cube.y
  cube.ground = false
  cube.x += DX
  cube.v = Math.max(-MAX_FALL, Math.min(MAX_FALL, cube.v - GRAVITY * cube.down))
  cube.y += cube.v
  const { x } = cube
  const falling = cube.v * cube.down <= 0

  const stand = (y: number) => {
    cube.y = y
    cube.v = 0
    cube.ground = true
  }
  const from = Math.floor(x + 0.08)
  const to = Math.floor(x + 0.92)
  if (cube.down === 1) {
    if (falling && old >= -0.05 && cube.y <= 0 && (floorAt(track, from) || floorAt(track, to))) stand(0)
  } else if (falling && cube.y >= TALL - 1) stand(TALL - 1)

  for (let column = from; column <= to && column >= 0; column++) {
    const cells = columnAt(track, column)
    for (let row = Math.max(0, Math.floor(cube.y)); row <= Math.min(TALL - 1, Math.floor(cube.y + 0.999)); row++) {
      if (cells[row] !== '#') continue
      if (cube.down === 1 && falling && old >= row + 0.7) stand(row + 1)
      else if (cube.down === -1 && falling && old + 1 <= row + 0.3) stand(row - 1)
      // Na jedną skrzynię kostka wjeżdża sama. O dwie, jedna na drugiej, już się rozbija.
      else if (cube.down === 1 ? old >= row - 0.05 && cells[row + 1] !== '#' : old <= row + 0.05 && cells[row - 1] !== '#') {
        if (falling) stand(row + cube.down)
      }
      else if (x + 0.7 > column && x + 0.3 < column + 1 && cube.y + 0.7 > row && cube.y + 0.3 < row + 1) cube.dead = true
    }
  }
  const { half, tall } = spikeSize(handicap)
  for (let column = from; column <= to && column >= 0; column++) {
    const cells = columnAt(track, column)
    for (let row = Math.max(0, Math.floor(cube.y) - 1); row <= Math.min(TALL - 1, Math.floor(cube.y) + 1); row++) {
      const cell = cells[row]!
      if (cell === '^' || cell === 'v') {
        const low = cell === '^' ? row : row + 1 - tall
        if (x + 0.9 > column + 0.5 - half && x + 0.1 < column + 0.5 + half && cube.y + 0.92 > low && cube.y + 0.08 < low + tall) cube.dead = true
      } else if (cell === 'p' && cube.y < row + 0.5 && x + 0.5 > column) {
        cube.v = PAD * cube.down
        cube.ground = false
        event = 'pad'
      } else if (cell === 'o' && cube.fresh && Math.hypot(x - column, cube.y - row) < 1.15) {
        cube.v = JUMP * cube.down
        cube.fresh = false
        cube.ground = false
        event = 'orb'
      }
    }
  }
  const middle = columnAt(track, Math.floor(x + 0.5))[0]
  const down = middle === 'u' ? -1 : middle === 'd' ? 1 : cube.down
  if (down !== cube.down) {
    cube.down = down
    cube.ground = false
    event = 'flip'
  }
  if (cube.y < -2.5 || cube.y > TALL + 3) cube.dead = true
  if (cube.dead) return 'dead'
  return event || (cube.ground && !wasGround ? 'land' : '')
}

export interface Run {
  id: string
  team: number
  /** Gdzie jest teraz i jaki ma rekord, w kratkach. */
  x: number
  y: number
  down: 1 | -1
  /** Jedzie, a nie leży po wywrotce. */
  go: boolean
  best: number
  /** Kiedy ustawił rekord: przy co do ułamka równym wygrywa ten, kto był tam pierwszy. */
  bestAt: number
  tries: number
  /** Znak telefonu, który tym steruje. Widz pozna po nim, że nie gra. */
  key: number
}
export interface State {
  time: number
  difficulty: number
  seed: number
  runs: Run[]
  over: boolean
}
export type Input = Pick<Run, 'x' | 'y' | 'down' | 'go' | 'tries' | 'key'>

export const mapOf = (seed: number) => Math.abs(Math.floor(seed)) % MAPS.length
let cached: { key: string; track: Track } | null = null
export function trackOf({ difficulty, seed }: Pick<State, 'difficulty' | 'seed'>): Track {
  const key = `${difficulty}/${mapOf(seed)}`
  if (cached?.key !== key) cached = { key, track: buildTrack(mapOf(seed), difficulty) }
  return cached.track
}
export const teamBest = (runs: Run[], team: number) =>
  runs.reduce((sum, run) => sum + (run.team === team ? Math.floor(run.best) : 0), 0)

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    return { time: 0, difficulty, seed, runs: players.map(({ id, team }) => ({ id, team, x: 0, y: 0, down: 1, go: true, best: 0, bestAt: 0, tries: 1, key: 0 })), over: false }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (state.over || !input || typeof input !== 'object') return state
    const { x, y, down, go, tries, key } = input as Record<string, unknown>
    if (!isNumber(x) || !isNumber(y) || !isNumber(tries) || !isNumber(key) || x < 0 || tries < 1) return state
    // Dalej, niż pozwala czas, dojechać się nie da.
    const limit = ((state.time + 700) / 1000) * SPEED * paceOf(state.difficulty, 0) * 1.35
    const spot = Math.min(x, limit)
    return {
      ...state,
      runs: state.runs.map((run) =>
        run.id !== playerId
          ? run
          : {
              ...run,
              x: spot,
              y: Math.max(-3, Math.min(TALL + 3, y)),
              down: down === -1 ? -1 : 1,
              go: go === true,
              tries: Math.floor(tries),
              key,
              ...(spot > run.best ? { best: spot, bestAt: state.time } : {}),
            },
      ),
    }
  },

  tick(raw: unknown, dtMs: number): State {
    const state = raw as State
    const time = state.time + dtMs
    return { ...state, time, over: time >= PLAY_MS }
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, runs } = raw as State
    if (time < PLAY_MS + FINALE_MS) return null
    // Liczy się każdy ułamek kratki, a szybkość rozstrzyga tylko zupełny remis.
    const exact = (team: number) => runs.reduce((sum, run) => sum + (run.team === team ? run.best : 0), 0)
    const early = (team: number) => Math.min(...runs.filter((run) => run.team === team).map(({ bestAt }) => 1 - bestAt / (PLAY_MS * 2)))
    return Object.fromEntries(runs.map(({ id, team }) => [id, exact(team) + (exact(team) ? early(team) * 0.005 : 0)]))
  },
} satisfies SharedLogic
