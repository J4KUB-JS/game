import { END_MS, type Drink, type Game } from './logic.ts'

/** Obraz dla widza. Taca, zamówienia i fazy, które wynikają z czasu, widz liczy sam. */
export interface Obraz extends Pick<Game, 'phase' | 'until' | 'order' | 'length' | 'at' | 'drinks' | 'tapped'> {
  t: number
  held: Drink | null
}

export const obraz = ({ phase, until, order, length, at, drinks, tapped }: Game, held: Drink | null, now: number): Obraz => ({
  t: Math.round(now),
  phase,
  // Po końcu gry `until` jest nieskończone, a tego JSON nie przenosi.
  until: Math.min(END_MS, Math.round(until)),
  order,
  length,
  at,
  drinks,
  tapped,
  held,
})

/** Stan gry do narysowania. `since` i `last` służą tylko do liczenia wyniku, a tego widz nie robi. */
export const odtworz = ({ phase, until, order, length, at, drinks, tapped }: Obraz): Game => ({
  phase,
  until,
  order,
  length,
  at,
  drinks,
  tapped,
  since: 0,
  last: 0,
})

/**
 * Czas gry grającego odtworzony u widza. Najszybciej dostarczony obraz wyznacza zegar, więc spóźnione go nie cofają.
 * Podobny zegar mają `rzut`, `wieza` i `kurczak`, bo minigra nie sięga poza swój folder.
 */
export function zegar(t?: number) {
  let offset = Infinity
  const dostroj = (ms: number) => {
    offset = Math.min(offset, performance.now() - ms)
  }
  if (t !== undefined) dostroj(t)
  return {
    dostroj,
    /** Przed pierwszym obrazem stoi na zerze. */
    teraz: () => (offset === Infinity ? 0 : Math.max(0, performance.now() - offset)),
  }
}
