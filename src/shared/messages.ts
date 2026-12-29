import type { DevAction } from './dev.ts'
import type { OpinionDraft } from './opinie.ts'
import type { Hit } from './sabotage.ts'
import type { Settings } from './settings.ts'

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
  /** Zmiana ustawień w lobby, tylko od gospodarza. */
  settings: Partial<Settings>
  /** „Zaczynamy” w lobby. */
  start: null
  /** Wynik minigry, więcej znaczy lepiej. Liczy się pierwszy w rundzie. */
  score: number
  /** Sabotaż od zwycięzcy na następną rundę. null cofa wybór, 'skip' to „odpuszczam”. */
  sabotage: Pick<Hit, 'target' | 'sabotage'> | 'skip' | null
  /** Zwycięzca oddaje karę tej osobie. */
  give: string
  /** „Zrobione”: przegrany wypił albo zrobił zadanie. */
  claim: null
  /** „Widziałem”: zwycięzca potwierdza karę tej osoby. */
  confirm: string
  /** Ruch gracza we wspólnej minigrze (`shared`). Co w nim jest, wie tylko minigra. */
  input: unknown
  /** Kto nie gra, obstawia drużynę: 0 albo 1. Do końca odliczania typ można zmienić. */
  bet: number
  /** Podgląd gry `local`: id gracza, którego telefon chce oglądać, albo null. */
  watch: string | null
  /** Podgląd gry `local`: obraz grającego jako JSON, do FRAME_MAX_BYTES. */
  frame: string
  /** „Dalej” po wyniku. Działa, gdy stół zrobił swoje albo minęło SKIP_MS. */
  next: null
  /** „Rewanż” na podium. */
  rematch: null
  /** Opinia o skończonej grze, tylko na ekranie wyniku. Pusta kasuje poprzednią. */
  opinia: OpinionDraft
  /** Pytanie o opinie. Serwer odpowiada wiadomością `opinie` z listą `Opinion[]`, tak samo po zapisie. */
  opinie: null
  /** Tryb dev, patrz dev.ts. Serwer odpowiada wiadomością `dev` z `DevMessage`. */
  dev: DevAction
}

/** Wiadomość `frame` od serwera: obraz oglądanego gracza. Dostają ją tylko jego widzowie. */
export interface FrameMessage {
  id: string
  /** JSON z gry, serwer go nie czyta. */
  frame: string
}
