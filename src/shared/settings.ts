import { LEVELS, type Level, type Stake } from './round.ts'

/** Ile gier ma wieczór. */
export const ROUND_CHOICES = [6, 9, 12, 18] as const
/** spaced: kto wypił, przy następnej przegranej dostaje zadanie. every: szot za każdą przegraną. none: same zadania. */
export const SHOT_CHOICES = ['spaced', 'every', 'none'] as const
export type Shots = (typeof SHOT_CHOICES)[number]
/** Jak długo stoi koło między grami. */
export const BREAK_CHOICES = ['short', 'long'] as const
export type Breaks = (typeof BREAK_CHOICES)[number]
export const LEVEL_CHOICES = Object.keys(LEVELS) as Level[]

/** Ustawienia pokoju. Zmienia je w lobby ten, kto założył pokój. */
export interface Settings {
  rounds: number
  shots: Shots
  /** Czy przy trzech i więcej osobach wypadają pojedynki. */
  duels: boolean
  breaks: Breaks
  level: Level
}

export const DEFAULT_SETTINGS: Settings = { rounds: 12, shots: 'spaced', duels: true, breaks: 'long', level: 'rising' }

const oneOf = <T>(choices: readonly T[], value: unknown, fallback: T): T =>
  choices.includes(value as T) ? (value as T) : fallback

/** Bierze z telefonu tylko to, co jest poprawne. Reszta zostaje bez zmian. */
export function cleanSettings(current: Settings, change: unknown): Settings {
  const { rounds, shots, duels, breaks, level } = (change ?? {}) as Partial<Record<keyof Settings, unknown>>
  return {
    rounds: oneOf<number>(ROUND_CHOICES, rounds, current.rounds),
    shots: oneOf(SHOT_CHOICES, shots, current.shots),
    duels: typeof duels === 'boolean' ? duels : current.duels,
    breaks: oneOf(BREAK_CHOICES, breaks, current.breaks),
    level: oneOf(LEVEL_CHOICES, level, current.level),
  }
}

/** Czy ten gracz przy przegranej robi zadanie, a nie pije. */
export const getsTask = (shots: Shots, noAlcohol: boolean, justDrank: boolean) =>
  noAlcohol || shots === 'none' || (shots === 'spaced' && justDrank)

/** Cztery pola koła. Każde ma równą szansę, więc szot wypada najczęściej. */
export const wheelFor = (shots: Shots): readonly Stake[] =>
  shots === 'none' ? ['task', 'give', 'task', 'give'] : ['shot', 'task', 'shot', 'give']
