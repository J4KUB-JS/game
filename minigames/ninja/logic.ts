import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

export const DURATION_MS = 38_500
/** Do tej chwili lecą rzuty, potem wjeżdża wielki arbuz. */
const PLAY_MS = 30_000
export const MELON_AT = 31_000
export const MELON_MS = 3400
const OVER_MS = 35_000
const FINALE_MS = 2800

/** Świat ma 100 na 150 jednostek, y rośnie w dół. */
export const WIDTH = 100
export const HEIGHT = 150
/** Rzuty startują pod ekranem. */
const BELOW = HEIGHT + 14

/** Dwa razy w grze sypią się same owoce, bez bomb. */
export const STORMS = [11_000, 21_500] as const
export const STORM_MS = 2600

/** Najdłuższa przerwa między cięciami w jednym kombo. */
const COMBO_MS = 380
export const COMBO_FROM = 3
export const BOMB_LOSS = 40
/** Tyle spóźnienia przez sieć serwer jeszcze uznaje. */
const LATE_MS = 700
export const MELON_X = 50
export const MELON_Y = 72
export const MELON_R = 25
/** Arbuza nie da się ciąć częściej. */
export const MELON_GAP = 80

export const FRUITS = ['cytryna', 'limonka', 'pomarancza', 'grejpfrut', 'butelka'] as const
export type Fruit = (typeof FRUITS)[number]
export type Kind = Fruit | 'zloty' | 'bomba'

export interface Throw {
  kind: Kind
  start: number
  life: number
  x: number
  /** O ile w bok przeleci. */
  drift: number
  /** Jak wysoko doleci. */
  peak: number
  /** Obroty w stopniach na sekundę. */
  spin: number
  /** Bomba tylko dla graczy z takim utrudnieniem albo większym. */
  extra: number
}

export interface Hand {
  id: string
  team: number
  points: number
  /** Pocięte rzuty, które jeszcze mogłyby być w powietrzu. */
  done: number[]
  cuts: number
  /** Ostatnie cięcie: numer ruchu palca, chwila i ile owoców z rzędu. */
  swipe: number
  last: number
  combo: number
  best: number
  /** Do tej chwili nóż jest zablokowany po bombie. */
  stun: number
  melon: number
  melonAt: number
}

export interface State {
  time: number
  difficulty: number
  seed: number
  hands: Hand[]
  over: boolean
}

/** `at` to czas gry na telefonie. Dzięki niemu serwer liczy to samo co telefon. */
export type Input = { cut: number; swipe: number; at: number } | { melon: true; at: number }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export function makeThrows(difficulty: number, seed: number): Throw[] {
  const random = seededRandom(seed)
  const level = difficulty - 1
  const between = (low: number, high: number) => low + random() * (high - low)
  const throws: Throw[] = []
  const life = 2500 - level * 95

  function toss(kind: Kind, start: number, extra = 0) {
    const x = between(16, WIDTH - 16)
    throws.push({
      kind,
      start,
      life: life * between(0.92, 1.08) * (kind === 'zloty' ? 0.8 : 1),
      x,
      // Zawsze w stronę środka, żeby nic nie uciekło za brzeg.
      drift: (x < WIDTH / 2 ? 1 : -1) * between(4, 34),
      peak: between(26, 74),
      spin: between(90, 260) * (random() < 0.5 ? -1 : 1),
      extra,
    })
  }
  const fruit = () => FRUITS[Math.floor(random() * FRUITS.length)]!

  let wave = 0
  for (let at = 900; at < PLAY_MS - life; wave++) {
    const storm = STORMS.find((start) => at > start - life * 0.75 && at < start + STORM_MS)
    if (storm) {
      for (let ms = 0; ms < STORM_MS; ms += 190 - level * 4) toss(fruit(), storm + ms)
      at = storm + STORM_MS + 900
      continue
    }
    const part = at / PLAY_MS
    const count = Math.min(6, 1 + Math.floor(random() * 2) + Math.round(part * (1.5 + level * 0.18) + level * 0.1))
    for (let i = 0; i < count; i++) toss(fruit(), at + i * between(40, 170))
    if (wave > 1) {
      const danger = 0.22 + level * 0.06
      if (random() < danger) toss('bomba', at + between(0, 260))
      if (random() < danger - 0.45) toss('bomba', at + between(200, 500))
      if (random() < 0.16) toss('zloty', at + between(100, 400))
      // Lider wieczoru dostaje bomby, których inni nie widzą.
      if (random() < 0.7) toss('bomba', at + between(0, 400), between(0.1, 1))
    }
    at += (1750 - level * 45) * (1 - part * 0.35)
  }
  return throws.sort((a, b) => a.start - b.start)
}

let cached: { key: string; throws: Throw[] } | null = null
/** Rzuty wynikają z ziarna, więc nie trzeba ich wysyłać. */
export function throwsOf({ difficulty, seed }: Pick<State, 'difficulty' | 'seed'>): Throw[] {
  const key = `${difficulty}/${seed}`
  if (cached?.key !== key) cached = { key, throws: makeThrows(difficulty, seed) }
  return cached.throws
}

export const flying = (one: Throw, time: number) => time >= one.start && time <= one.start + one.life
export function spotOf(one: Throw, time: number): { x: number; y: number } {
  const part = (time - one.start) / one.life
  return { x: one.x + one.drift * part, y: BELOW - (BELOW - one.peak) * 4 * part * (1 - part) }
}
/** Owoc łapie się trochę szerzej, niż go widać, a bomba trochę węziej. */
export const reachOf = (kind: Kind, handicap: number) => (kind === 'bomba' ? 6.2 : 10 - handicap * 2)
export const seesBomb = (one: Throw, handicap: number) => handicap >= one.extra

/** Najkrótsza droga od punktu do odcinka, który przeciął palec. */
export function distance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay]
  const length = dx * dx + dy * dy
  const part = length ? clamp(((px - ax) * dx + (py - ay) * dy) / length, 0, 1) : 0
  return Math.hypot(px - ax - dx * part, py - ay - dy * part)
}

export const stunMs = (difficulty: number) => 600 + difficulty * 40
/** Od trzeciego owocu w jednym ruchu każdy następny jest wart więcej. */
export const worth = (kind: Kind, combo: number) => (kind === 'zloty' ? 50 : 10) + (combo >= COMBO_FROM ? 5 * (combo - 1) : 0)

/** Jeden ruch gracza. Telefon i serwer liczą go tak samo. */
export function act(hand: Hand, throws: Throw[], difficulty: number, input: Input): Hand {
  const { at } = input
  if (at < hand.stun) return hand
  if ('melon' in input) {
    if (at < MELON_AT || at > MELON_AT + MELON_MS || at - hand.melonAt < MELON_GAP) return hand
    return { ...hand, points: hand.points + 5, melon: hand.melon + 1, melonAt: at }
  }
  const one = throws[input.cut]
  if (!one || !flying(one, at) || hand.done.includes(input.cut)) return hand
  const done = [...hand.done.filter((i) => throws[i]!.start + throws[i]!.life > at - LATE_MS * 2), input.cut]
  if (one.kind === 'bomba') {
    return { ...hand, done, points: Math.max(0, hand.points - BOMB_LOSS), combo: 0, stun: at + stunMs(difficulty) }
  }
  const combo = input.swipe === hand.swipe && at - hand.last <= COMBO_MS ? hand.combo + 1 : 1
  return {
    ...hand,
    done,
    combo,
    points: hand.points + worth(one.kind, combo),
    cuts: hand.cuts + 1,
    swipe: input.swipe,
    last: at,
    best: Math.max(hand.best, combo),
  }
}

export const newHand = (id: string, team: number): Hand => ({
  id, team, points: 0, done: [], cuts: 0, swipe: -1, last: 0, combo: 0, best: 0, stun: 0, melon: 0, melonAt: 0,
})
export const teamPoints = (hands: Hand[], team: number) =>
  hands.reduce((sum, hand) => sum + (hand.team === team ? hand.points : 0), 0)

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    return { time: 0, difficulty, seed, hands: players.map(({ id, team }) => newHand(id, team)), over: false }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (state.over || !input || typeof input !== 'object') return state
    const { at, cut, swipe, melon } = input as Record<string, unknown>
    if (!isNumber(at)) return state
    const time = clamp(at, state.time - LATE_MS, state.time + LATE_MS)
    const move: Input | null = melon === true ? { melon, at: time } : isNumber(cut) && isNumber(swipe) ? { cut, swipe, at: time } : null
    if (!move) return state
    const throws = throwsOf(state)
    return { ...state, hands: state.hands.map((hand) => (hand.id === playerId ? act(hand, throws, state.difficulty, move) : hand)) }
  },

  tick(raw: unknown, dtMs: number): State {
    const state = raw as State
    const time = state.time + dtMs
    return { ...state, time, over: time >= OVER_MS }
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, hands } = raw as State
    if (time < OVER_MS + FINALE_MS) return null
    return Object.fromEntries(hands.map(({ id, team }) => [id, teamPoints(hands, team)]))
  },
} satisfies SharedLogic
