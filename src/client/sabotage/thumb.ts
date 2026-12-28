import { seededRandom } from '../../shared/random.ts'

export interface Spot {
  /** Środek opuszka w procentach pola gry. */
  x: number
  y: number
  /** Obrót w stopniach: dodatni to kciuk z lewej krawędzi, ujemny z prawej, bliski zera z dołu. */
  angle: number
}

/** Miejsca dobrane tak, że nasada kciuka zawsze wychodzi poza ekran. */
export const SPOTS: Spot[] = [
  { x: 40, y: 26, angle: 68 },
  { x: 62, y: 32, angle: -68 },
  { x: 52, y: 50, angle: 8 },
  { x: 42, y: 64, angle: 76 },
  { x: 60, y: 68, angle: -60 },
  { x: 32, y: 54, angle: 20 },
]

/** Kolejne miejsca kciuka. Nigdy dwa razy z rzędu to samo, także po zapętleniu listy. */
export function thumbPath(seed: number): Spot[] {
  const random = seededRandom(seed)
  const path = [...SPOTS]
  for (let i = path.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[path[i], path[j]] = [path[j]!, path[i]!]
  }
  return path
}
