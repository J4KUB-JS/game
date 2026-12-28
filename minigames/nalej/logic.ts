import { seededRandom } from '../../src/shared/random.ts'

export const GLASSES = 3
/** Przelany kufel. Tyle milimetrów kosztuje też najgorszy możliwy błąd. */
export const OVERFLOW = 60

/** Wysokości kresek w milimetrach, kufel ma ich 100. Te same dla wszystkich graczy. */
export function targets(seed: number): number[] {
  const random = seededRandom(seed)
  return Array.from({ length: GLASSES }, () => 50 + Math.round(random() * 40))
}

/** Ile piwa jest w kuflu po tylu milisekundach trzymania. Leje się coraz szybciej. */
export function level(heldMs: number, difficulty: number, handicap: number): number {
  const seconds = heldMs / 1000
  const speed = (22 + (difficulty - 1) * 5) * (1 + handicap * 0.4)
  return speed * seconds * (1 + seconds * 0.35)
}

/** O ile milimetrów gracz się pomylił. */
export function miss(poured: number, target: number): number {
  if (poured > 100) return OVERFLOW
  return Math.min(OVERFLOW, Math.round(Math.abs(poured - target)))
}
