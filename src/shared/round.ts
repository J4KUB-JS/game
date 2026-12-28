import { ROUNDS } from './config.ts'
import type { Minigame } from './minigame.ts'

/** Kolejność wieczoru: lobby → (wheel → play → result) × ROUNDS → podium. Fazy zmienia tylko serwer. */
export type Phase = 'lobby' | 'wheel' | 'play' | 'result' | 'podium'

/** Stawki w kolejności pól na kole. give: przegrany nie pije, a zwycięzca rozdaje dwa łyki. */
export const STAKES = ['sip', 'twoSips', 'task', 'give'] as const
export type Stake = (typeof STAKES)[number]

/** Minigry, które szkielet umie dziś poprowadzić. Pozostałe układy i tryb shared to krok 6. */
export const playable = (games: Minigame[]) =>
  games.filter((game) => game.mode === 'local' && game.layouts.includes('ffa'))

/** Od 1 w pierwszej rundzie do 10 w ostatniej. */
export const difficultyOf = (round: number) => Math.round(1 + ((round - 1) * 9) / (ROUNDS - 1))

export interface Entry {
  id: string
  /** null: nie oddał wyniku, więc jest ostatni. */
  score: number | null
  noAlcohol: boolean
}

export interface Verdict {
  gained: number
  sips: number
  hasTask: boolean
  gives: boolean
}

/** Rozstrzyga rundę: kto pije, kto robi zadanie, kto rozdaje i ile punktów dostaje każdy grający. */
export function settle(entries: Entry[], stake: Stake): Map<string, Verdict> {
  const scores = entries.map((entry) => entry.score ?? -Infinity)
  const worst = Math.min(...scores)
  const best = Math.max(...scores)
  // Jedna osoba nie ma z kim przegrać.
  const contest = entries.length > 1

  return new Map(
    entries.map(({ id, noAlcohol }, i) => {
      const score = scores[i]!
      // Gdy remisują wszyscy, nie ma zwycięzcy, więc przy „give” dwa łyki pije każdy.
      const loses = contest && score === worst && (stake !== 'give' || worst === best)
      const hasTask = loses && (noAlcohol || stake === 'task')
      return [id, {
        gained: scores.filter((other) => other < score).length,
        sips: !loses || hasTask ? 0 : stake === 'sip' ? 1 : 2,
        hasTask,
        gives: contest && stake === 'give' && score === best && worst !== best,
      }]
    }),
  )
}
