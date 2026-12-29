import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

export const DURATION_MS = 38_500
/** Do tej chwili lecą butelki, potem wjeżdża wielki szampan. */
const PLAY_MS = 30_000
export const SHAKE_AT = 31_000
export const SHAKE_MS = 3400
const OVER_MS = 35_400
const FINALE_MS = 2600

/** Świat ma 100 na 150 jednostek, y rośnie w dół. */
export const WIDTH = 100
export const HEIGHT = 150
/** Butelki wyskakują spod piany na dole ekranu. */
const BELOW = HEIGHT + 20

/** Salwa honorowa: trzy szeregi butelek, każdy do ścięcia jednym machnięciem. */
export const SALVOS = [10_500, 21_000] as const
export const SALVO_MS = 2800
export const ROW = 5

export const BREAK_LOSS = 10
export const MILK_LOSS = 40
/** Co tyle korków bez wpadki rośnie mnożnik. */
export const STREAK_STEP = 5
export const MAX_TIMES = 4
/** Tyle spóźnienia przez sieć serwer jeszcze uznaje. */
const LATE_MS = 700
/** Częściej nie da się wstrząsnąć. */
export const SHAKE_GAP = 80

export const DRINKS = ['piwo', 'wino', 'lemoniada'] as const
export type Drink = (typeof DRINKS)[number]
export type Kind = Drink | 'szampan' | 'mleko'

export interface Throw {
  kind: Kind
  start: number
  life: number
  x: number
  /** O ile w bok przeleci. */
  drift: number
  /** Jak wysoko doleci. */
  peak: number
  /** Przechył w najwyższym punkcie, w stopniach. Zero to szyjka prosto do góry. */
  lean: number
  /** Obroty w stopniach na sekundę. */
  spin: number
  /** Mleko tylko dla graczy z takim utrudnieniem albo większym. */
  extra: number
}

export interface Hand {
  id: string
  team: number
  points: number
  /** Załatwione butelki, które jeszcze mogłyby być w powietrzu. */
  done: number[]
  opened: number
  broken: number
  /** Korki bez żadnej wpadki po drodze. */
  streak: number
  /** Do tej chwili oczy są zalane mlekiem. */
  stun: number
  shakes: number
  shakeAt: number
}

export interface State {
  time: number
  difficulty: number
  seed: number
  hands: Hand[]
  over: boolean
}

/** `at` to czas gry na telefonie. Dzięki niemu serwer liczy to samo co telefon. */
export type Input = { cut: number; neck: boolean; clean: boolean; at: number } | { shake: true; at: number }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export function makeThrows(difficulty: number, seed: number): Throw[] {
  const random = seededRandom(seed)
  const level = difficulty - 1
  const between = (low: number, high: number) => low + random() * (high - low)
  const throws: Throw[] = []
  const life = 2600 - level * 90
  const drink = () => DRINKS[Math.floor(random() * DRINKS.length)]!

  function toss(kind: Kind, start: number, x: number, extra = 0) {
    throws.push({
      kind,
      start,
      life: life * between(0.92, 1.08) * (kind === 'szampan' ? 0.85 : 1),
      x,
      // Zawsze w stronę środka, żeby nic nie uciekło za brzeg.
      drift: (x < WIDTH / 2 ? 1 : -1) * between(2, 14),
      peak: between(34, 84),
      lean: between(-1, 1) * (18 + level * 9),
      spin: between(-1, 1) * (30 + level * 16),
      extra,
    })
  }
  const salvo = (start: number) => {
    const kind = drink()
    const slope = between(5, 9) * (random() < 0.5 ? -1 : 1)
    const middle = between(52, 66)
    for (let i = 0; i < ROW; i++) {
      throws.push({ kind, start, life: 2100 - level * 50, x: 14 + i * 18, drift: 0, peak: middle + slope * (i - 2), lean: 0, spin: 0, extra: 0 })
    }
  }

  let wave = 0
  for (let at = 700; at < PLAY_MS - life; wave++) {
    const start = SALVOS.find((one) => at > one - life * 0.85 && at < one + SALVO_MS)
    if (start) {
      for (let i = 0; i < 3; i++) salvo(start + i * 900)
      at = start + SALVO_MS + 700
      continue
    }
    const part = at / PLAY_MS
    // Każda butelka z fali leci swoim torem, więc szyjki się nie zasłaniają.
    const lanes = [14, 32, 50, 68, 86].map((x) => ({ x: x + between(-3, 3), order: random() })).sort((a, b) => a.order - b.order)
    const lane = () => lanes.pop()!.x
    const count = Math.min(4, 1 + Math.floor(random() * 1.6) + Math.round(part * 1.4 + level * 0.12))
    const special = wave > 1 ? random() : 1
    for (let i = 0; i < count; i++) toss(i === 0 && special < 0.2 ? 'szampan' : drink(), at + i * between(60, 220), lane())
    if (wave > 1) {
      if (random() < 0.26 + level * 0.06) toss('mleko', at + between(0, 300), lane())
      // Lider wieczoru dostaje mleko, którego inni nie widzą.
      else if (random() < 0.8) toss('mleko', at + between(0, 400), lane(), between(0.1, 1))
    }
    at += (1700 - level * 60) * (1 - part * 0.35)
  }
  return throws.sort((a, b) => a.start - b.start)
}

let cached: { key: string; throws: Throw[] } | null = null
/** Butelki wynikają z ziarna, więc nie trzeba ich wysyłać. */
export function throwsOf({ difficulty, seed }: Pick<State, 'difficulty' | 'seed'>): Throw[] {
  const key = `${difficulty}/${seed}`
  if (cached?.key !== key) cached = { key, throws: makeThrows(difficulty, seed) }
  return cached.throws
}

export const flying = (one: Throw, time: number) => time >= one.start && time <= one.start + one.life

/** Gdzie na rysunku butelki są szyjka i brzuch, licząc od środka. */
export const NECK = -10.5
const BELLY = 5.5
export function poseOf(one: Throw, time: number) {
  const part = (time - one.start) / one.life
  const x = one.x + one.drift * part
  const y = BELOW - (BELOW - one.peak) * 4 * part * (1 - part)
  const angle = one.lean + (one.spin * (time - one.start - one.life / 2)) / 1000
  const way = (angle * Math.PI) / 180
  const along = (far: number) => ({ x: x - Math.sin(way) * far, y: y + Math.cos(way) * far })
  return { x, y, angle, neck: along(NECK), belly: along(BELLY) }
}
export const seesMilk = (one: Throw, handicap: number) => handicap >= one.extra

/** W którym miejscu odcinka (od 0 do 1) palec wchodzi w koło. `null`, gdy je omija. */
export function entry(px: number, py: number, reach: number, ax: number, ay: number, bx: number, by: number): number | null {
  const [dx, dy, fx, fy] = [bx - ax, by - ay, ax - px, ay - py]
  const inside = fx * fx + fy * fy - reach * reach
  if (inside <= 0) return 0
  const a = dx * dx + dy * dy
  const b = fx * dx + fy * dy
  const root = b * b - a * inside
  if (!a || root < 0) return null
  const part = (-b - Math.sqrt(root)) / a
  return part >= 0 && part <= 1 ? part : null
}

/** Co trafiła szabla: szyjkę czy brzuch. Liczy się to, czego dotknęła najpierw. */
export function hitOf(one: Throw, time: number, handicap: number, ax: number, ay: number, bx: number, by: number) {
  const { neck, belly, angle } = poseOf(one, time)
  const milk = one.kind === 'mleko'
  const top = entry(neck.x, neck.y, milk ? 5 : 8.8 - handicap * 2, ax, ay, bx, by)
  const low = entry(belly.x, belly.y, milk ? 6 : 5.2, ax, ay, bx, by)
  if (top === null && low === null) return null
  const way = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI
  // Idealnie znaczy w poprzek szyjki.
  const off = Math.abs((((way - angle) % 180) + 270) % 180 - 90)
  const isNeck = top !== null && (low === null || top <= low)
  return { neck: isNeck, clean: isNeck && off < 22, part: isNeck ? top! : low! }
}

export const stunMs = (difficulty: number) => 700 + difficulty * 50
export const timesOf = (streak: number) => Math.min(MAX_TIMES, 1 + Math.floor(streak / STREAK_STEP))
export const worth = (kind: Kind, clean: boolean, streak: number) => ((kind === 'szampan' ? 30 : 10) + (clean ? 5 : 0)) * timesOf(streak)

/** Jeden ruch gracza. Telefon i serwer liczą go tak samo. */
export function act(hand: Hand, throws: Throw[], difficulty: number, input: Input): Hand {
  const { at } = input
  if (at < hand.stun) return hand
  if ('shake' in input) {
    if (at < SHAKE_AT || at > SHAKE_AT + SHAKE_MS || at - hand.shakeAt < SHAKE_GAP) return hand
    return { ...hand, points: hand.points + 5, shakes: hand.shakes + 1, shakeAt: at }
  }
  const one = throws[input.cut]
  if (!one || !flying(one, at) || hand.done.includes(input.cut)) return hand
  const done = [...hand.done.filter((i) => throws[i]!.start + throws[i]!.life > at - LATE_MS * 2), input.cut]
  if (one.kind === 'mleko') return { ...hand, done, points: Math.max(0, hand.points - MILK_LOSS), streak: 0, stun: at + stunMs(difficulty) }
  if (!input.neck) return { ...hand, done, points: Math.max(0, hand.points - BREAK_LOSS), streak: 0, broken: hand.broken + 1 }
  const streak = hand.streak + 1
  return { ...hand, done, streak, points: hand.points + worth(one.kind, input.clean, streak), opened: hand.opened + 1 }
}

export const newHand = (id: string, team: number): Hand => ({
  id, team, points: 0, done: [], opened: 0, broken: 0, streak: 0, stun: 0, shakes: 0, shakeAt: 0,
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
    const { at, cut, neck, clean, shake } = input as Record<string, unknown>
    if (!isNumber(at)) return state
    const time = clamp(at, state.time - LATE_MS, state.time + LATE_MS)
    const move: Input | null = shake === true ? { shake, at: time } : isNumber(cut) ? { cut, neck: neck === true, clean: clean === true, at: time } : null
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
