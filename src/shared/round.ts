/** Kolejność wieczoru: lobby → (wheel → play → result) × liczba gier → podium. Fazy zmienia tylko serwer. */
export type Phase = 'lobby' | 'wheel' | 'play' | 'result' | 'podium'

/** shot: przegrany pije szota. give: przegrany ma spokój, a zwycięzca wybiera, kto pije. */
export const STAKES = ['shot', 'task', 'give'] as const
export type Stake = (typeof STAKES)[number]

/** Trudność w pierwszej i ostatniej rundzie wieczoru dla każdego poziomu. */
export const LEVELS = { rising: [1, 10], easy: [1, 4], medium: [4, 7], hard: [7, 10] } as const
export type Level = keyof typeof LEVELS

export function difficultyOf(round: number, rounds: number, level: Level = 'rising') {
  const [from, to] = LEVELS[level]
  return Math.round(from + ((round - 1) * (to - from)) / (rounds - 1))
}

export interface Entry {
  id: string
  /** null: nie oddał wyniku, więc jest ostatni. */
  score: number | null
  /** W tej rundzie nie pije, więc przegrana to zadanie. Patrz `getsTask`. */
  noAlcohol: boolean
}

export interface Verdict {
  gained: number
  /** 0 albo 1: w jednej rundzie nikt nie pije więcej. */
  shots: number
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
      // Gdy remisują wszyscy, nie ma zwycięzcy, więc przy „give” pije każdy.
      const loses = contest && score === worst && (stake !== 'give' || worst === best)
      const hasTask = loses && (noAlcohol || stake === 'task')
      return [id, {
        gained: scores.filter((other) => other < score).length,
        shots: loses && !hasTask ? 1 : 0,
        hasTask,
        gives: contest && stake === 'give' && score === best && worst !== best,
      }]
    }),
  )
}
