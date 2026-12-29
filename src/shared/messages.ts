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
  /** Podgląd gry `local`: id gracza, którego telefon chce oglądać, albo null. */
  watch: string | null
  /** Podgląd gry `local`: obraz grającego jako JSON, do FRAME_MAX_BYTES. */
  frame: string
  /** „Dalej” po wyniku. */
  next: null
  /** „Rewanż” na podium. */
  rematch: null
}

/** Wiadomość `frame` od serwera: obraz oglądanego gracza. Dostają ją tylko jego widzowie. */
export interface FrameMessage {
  id: string
  /** JSON z gry, serwer go nie czyta. */
  frame: string
}
