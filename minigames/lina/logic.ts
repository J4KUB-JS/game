import type { SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

/** Zapas ponad PLAY_MS i finał, bo zegar serwera może się lekko spóźniać. */
export const DURATION_MS = 32_000
export const PLAY_MS = 28_000
export const FINALE_MS = 1300
/** Ostatnie sekundy, w których każde pociągnięcie liczy się podwójnie. */
export const RUSH_MS = 6000
/** Tyle po uderzeniu serwer czeka na stuknięcia, które idą przez sieć. */
export const GRACE_MS = 400
/** Różnica w parze, przy której stuknięcie jest wspólne. */
export const TOGETHER_MS = 60
/** Lina przeciągnięta o tyle kończy grę. */
export const WIN = 100
/** O tyle najwyżej mocniej ciągnie para, która jest o krok od porażki. */
export const COMEBACK = 1.5
const FIRST_MS = 1500
const MAX_STREAK = 5

export interface Beat {
  at: number
  /** Złote uderzenie ciągnie dwa razy mocniej. */
  gold: boolean
}

export interface Tap {
  beat: number
  /** O ile ms za późno (plus) albo za wcześnie (minus). */
  off: number
  /** 1 idealnie, 0.6 dobrze, 0 obok. */
  quality: number
}

export interface Pull {
  force: number
  together: boolean
}

export interface State {
  players: { id: string; team: number }[]
  difficulty: number
  seed: number
  time: number
  /** Numer pierwszego nierozliczonego uderzenia. */
  next: number
  /** Stuknięcia czekające na rozliczenie: numer uderzenia, potem gracz. */
  taps: Record<string, Record<string, Tap>>
  /** Od -WIN (wygrywa drużyna 0) do WIN (wygrywa drużyna 1). */
  rope: number
  /** Wspólne stuknięcia z rzędu, dla każdej drużyny. */
  streaks: number[]
  /** Ostatnie rozliczone uderzenie. `taps` mówi, kto jak stuknął. */
  last: { beat: number; pulls: Pull[]; taps: Record<string, Tap> } | null
  /** Kiedy gra się skończyła albo null. */
  overAt: number | null
}

/** Rytm przyspiesza w trakcie gry. Ten sam dla wszystkich, liczony z ziarna. */
export function makeBeats(difficulty: number, seed: number): Beat[] {
  const random = seededRandom(seed)
  const slow = 900 - (difficulty - 1) * 50
  const beats: Beat[] = []
  let golden = 0
  for (let at = FIRST_MS; at <= PLAY_MS - GRACE_MS; ) {
    const i = beats.length
    // W każdej szóstce jedno uderzenie jest złote, ale nigdy pierwsze.
    if (i % 6 === 0) golden = i + 1 + Math.floor(random() * 5)
    beats.push({ at, gold: i === golden })
    at += Math.round(slow * Math.max(0.7, 1 - i * 0.01))
  }
  return beats
}

/** Ile ms wolno się pomylić. Lider ma mniej. */
export function tolerance(difficulty: number, handicap: number): number {
  return (190 - (difficulty - 1) * 12.5) * (1 - handicap * 0.35)
}

/** Ocenia telefon gracza, więc opóźnienie sieci nie psuje rytmu. Null, gdy żadne uderzenie nie jest blisko. */
export function judge(beats: Beat[], ms: number, window: number): Tap | null {
  let beat = 0
  for (let i = 1; i < beats.length; i++) {
    if (Math.abs(beats[i]!.at - ms) < Math.abs(beats[beat]!.at - ms)) beat = i
  }
  const off = Math.round(ms - beats[beat]!.at)
  if (Math.abs(off) > 450) return null
  const quality = Math.abs(off) <= window * 0.4 ? 1 : Math.abs(off) <= window ? 0.6 : 0
  return { beat, off, quality }
}

/** Siła pary. Jeden ciągnący niewiele wskóra, a wspólne stuknięcia z rzędu dokładają coraz więcej. */
export function pull(taps: (Tap | undefined)[], streak: number): Pull {
  const hits = taps.filter((tap): tap is Tap => !!tap && tap.quality > 0)
  if (hits.length === 0) return { force: 0, together: false }
  const average = hits.reduce((sum, tap) => sum + tap.quality, 0) / hits.length
  if (hits.length < taps.length) return { force: 2 * average, together: false }
  const offs = hits.map((tap) => tap.off)
  const together = Math.max(...offs) - Math.min(...offs) <= TOGETHER_MS
  return { force: 6 * average * (together ? 1.5 : 1) + (together ? Math.min(streak, MAX_STREAK) * 0.6 : 0), together }
}

// Rytm jest zawsze taki sam dla pary trudność i ziarno, więc liczymy go raz.
let cached = { key: '', beats: [] as Beat[] }
function beatsOf({ difficulty, seed }: State): Beat[] {
  const key = `${difficulty}/${seed}`
  if (cached.key !== key) cached = { key, beats: makeBeats(difficulty, seed) }
  return cached.beats
}

function settle(state: State, beat: Beat): State {
  const taps = state.taps[state.next] ?? {}
  const pulls = [0, 1].map((team) => {
    const pair = state.players.filter((player) => player.team === team)
    const pulled = pull(pair.map((player) => taps[player.id]), state.streaks[team]!)
    const behind = Math.max(0, team === 0 ? state.rope : 0 - state.rope) / WIN
    return { ...pulled, force: pulled.force * (1 + COMEBACK * behind) }
  })
  const boost = (beat.gold ? 2 : 1) * (beat.at >= PLAY_MS - RUSH_MS ? 2 : 1)
  const moved = state.rope + (pulls[1]!.force - pulls[0]!.force) * boost
  const rope = Math.max(-WIN, Math.min(WIN, moved))
  const { [state.next]: _, ...rest } = state.taps
  return {
    ...state,
    taps: rest,
    next: state.next + 1,
    rope,
    streaks: pulls.map((p, team) => (p.together ? state.streaks[team]! + 1 : 0)),
    last: { beat: state.next, pulls, taps },
    overAt: Math.abs(rope) >= WIN ? state.time : null,
  }
}

/** Rozlicza po kolei uderzenia, na które już wszyscy odpowiedzieli albo minął na nie czas. */
function advance(state: State): State {
  const beats = beatsOf(state)
  while (state.overAt === null && state.next < beats.length) {
    const beat = beats[state.next]!
    const everyone = Object.keys(state.taps[state.next] ?? {}).length === state.players.length
    if (!everyone && state.time < beat.at + GRACE_MS) break
    state = settle(state, beat)
  }
  return state.overAt === null && state.time >= PLAY_MS ? { ...state, overAt: state.time } : state
}

function isTap(input: unknown): input is Tap {
  if (typeof input !== 'object' || input === null) return false
  const { beat, off, quality } = input as Partial<Tap>
  return Number.isInteger(beat) && Number.isFinite(off) && Number.isFinite(quality)
}

export const server = {
  init(players, difficulty, seed): State {
    return {
      players: players.map(({ id, team }) => ({ id, team })),
      difficulty,
      seed,
      time: 0,
      next: 0,
      taps: {},
      rope: 0,
      streaks: [0, 0],
      last: null,
      overAt: null,
    }
  },

  input(raw, playerId, input): State {
    const state = raw as State
    if (state.overAt !== null || !isTap(input)) return state
    if (!state.players.some((player) => player.id === playerId)) return state
    const { beat, off } = input
    const target = beatsOf(state)[beat]
    // Liczy się pierwsze stuknięcie na uderzenie, więc walenie na oślep nic nie daje.
    if (!target || beat < state.next || target.at > state.time + 1000 || state.taps[beat]?.[playerId]) return state
    const tap = { beat, off, quality: Math.max(0, Math.min(1, input.quality)) }
    return advance({ ...state, taps: { ...state.taps, [beat]: { ...state.taps[beat], [playerId]: tap } } })
  },

  tick(raw, dtMs): State {
    const state = raw as State
    return advance({ ...state, time: state.time + dtMs })
  },

  scores(raw) {
    const { overAt, time, players, rope } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    const lead = Math.round(rope)
    return Object.fromEntries(players.map(({ id, team }) => [id, team === 1 ? lead : 0 - lead]))
  },
} satisfies SharedLogic
