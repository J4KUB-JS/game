import type { Point } from './logic.ts'

export interface Flight {
  from: Point
  to: Point
  at: number
}

/** Obraz dla widza. Kubki, punkty rzutu i lot piłki widz liczy sam. */
export interface Obraz {
  t: number
  held: Point | null
  flight: Flight | null
  scores: number[]
}

const short = ({ x, y }: Point): Point => ({ x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 })

/** `to` i `at` idą bez zaokrąglania, bo z nich liczą się punkty, a mają wyjść co do jednego takie same. */
export const obraz = (now: number, held: Point | null, flight: Flight | null, scores: number[]): Obraz => ({
  t: Math.round(now),
  held: held && short(held),
  flight: flight && { ...flight, from: short(flight.from) },
  scores,
})

/** Widz ogląda grę z takim opóźnieniem, żeby następny obraz zdążył przyjść, zanim będzie potrzebny. */
export const LAG_MS = 160

/**
 * Czas gry grającego odtworzony u widza. Najszybciej dostarczony obraz wyznacza zegar, więc spóźnione go nie cofają.
 * Ten sam zegar mają `rzut`, `wieza`, `zamowienie` i `kurczak`, bo minigra nie sięga poza swój folder.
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
    teraz: () => (offset === Infinity ? 0 : Math.max(0, performance.now() - offset - LAG_MS)),
  }
}
