import type { OpinionDraft } from './opinie.ts'
import type { Hit } from './sabotage.ts'

/** Co telefon podaje przy wejściu do pokoju. */
export interface JoinOptions {
  /** Tajny klucz telefonu. Po nim serwer poznaje, że gracz wraca. Nigdy nie trafia do stanu pokoju. */
  key: string
  name: string
  noAlcohol: boolean
}

/** Wiadomości od telefonu do serwera. */
export interface ClientMessages {
  color: number
  noAlcohol: boolean
  /** „Zaczynamy” w lobby. */
  start: null
  /** Wynik minigry, więcej znaczy lepiej. Liczy się pierwszy w rundzie. */
  score: number
  /** Sabotaż od zwycięzcy na następną rundę. null cofa wybór. */
  sabotage: Pick<Hit, 'target' | 'sabotage'> | null
  /** Ruch gracza we wspólnej minigrze (`shared`). Co w nim jest, wie tylko minigra. */
  input: unknown
  /** Kto nie gra, obstawia drużynę: 0 albo 1. Do końca odliczania typ można zmienić. */
  bet: number
  /** „Dalej” po wyniku. */
  next: null
  /** „Rewanż” na podium. */
  rematch: null
  /** Opinia o skończonej grze, tylko na ekranie wyniku. Pusta kasuje poprzednią. */
  opinia: OpinionDraft
  /** Pytanie o opinie. Serwer odpowiada wiadomością `opinie` z listą `Opinion[]`, tak samo po zapisie. */
  opinie: null
}
