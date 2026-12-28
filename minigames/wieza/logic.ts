import { seededRandom } from '../../src/shared/random.ts'

// Szerokości i pozycje są w procentach szerokości pola, więc każdy telefon gra na tym samym.
export const DURATION_MS = 30_000
/** Tuż przed końcem czasu oddajemy wynik sami, bo szkielet uznałby gracza za bezczynnego. */
export const LIMIT_MS = DURATION_MS - 700
/** Taki błąd liczy się jako idealne trafienie: kufel się nie zwęża. */
export const PERFECT = 1.5
export const PERFECT_BONUS = 0.5
/** Węższy skrawek nie ustoi. */
export const MIN_WIDTH = 2

export interface Mug {
  /** Lewa krawędź. */
  x: number
  width: number
}

export interface Landing {
  /** To, co zostało na wieży, albo null przy pudle. */
  mug: Mug | null
  /** Odcięty kawałek albo null. */
  cut: Mug | null
  perfect: boolean
}

/** Beczka na dole. Lider dostaje węższą, a z nią węższe kufle. */
export function base(handicap: number): Mug {
  const width = 42 * (1 - handicap * 0.35)
  return { x: (100 - width) / 2, width }
}

/** Czy kolejny kufel rusza z prawej strony. Tak samo u wszystkich graczy. */
export function sides(seed: number): (index: number) => boolean {
  const random = seededRandom(seed)
  const drawn: boolean[] = []
  return (index) => {
    while (drawn.length <= index) drawn.push(random() < 0.5)
    return drawn[index]!
  }
}

/** Prędkość w procentach pola na sekundę. Rośnie też z każdym postawionym kuflem. */
export function speed(difficulty: number, placed: number): number {
  return (32 + (difficulty - 1) * 13) * (1 + placed * 0.04)
}

/** Lewa krawędź kufla, który jeździ od ściany do ściany. */
export function position(ms: number, width: number, unitsPerSecond: number, fromRight: boolean): number {
  const range = 100 - width
  const way = ((ms / 1000) * unitsPerSecond) % (2 * range)
  const x = way <= range ? way : 2 * range - way
  return fromRight ? range - x : x
}

export function land(top: Mug, x: number): Landing {
  const { width } = top
  const offset = x - top.x
  if (Math.abs(offset) <= PERFECT) return { mug: { ...top }, cut: null, perfect: true }
  const left = width - Math.abs(offset)
  if (left < MIN_WIDTH) return { mug: null, cut: null, perfect: false }
  return {
    mug: { x: Math.max(x, top.x), width: left },
    cut: { x: offset > 0 ? top.x + width : x, width: Math.abs(offset) },
    perfect: false,
  }
}

export const points = (placed: number, perfects: number) => placed + perfects * PERFECT_BONUS
