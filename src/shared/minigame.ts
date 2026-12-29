import type { ComponentType } from 'react'

// KONTRAKT MINIGRY. Zmiana w tym pliku to osobny PR, na który zgadza się cała trójka.

/** ffa: każdy na każdego, duel: 1 na 1, 2v2: dwie pary, 1vRest: jeden na resztę. */
export type Layout = 'ffa' | 'duel' | '2v2' | '1vRest'

export interface MinigamePlayer {
  id: string
  name: string
  /** Kolory gracza gotowe do CSS: tło i napis na nim. */
  bg: string
  ink: string
  /** Numer drużyny. ffa i duel: każdy ma inny. 2v2: 0 lub 1. 1vRest: 0 to samotny, 1 to reszta. */
  team: number
}

export interface Minigame {
  /** Nazwa folderu w `minigames/`. */
  id: string
  name: string
  /** Jedno zdanie na ekran zasady. */
  rule: string
  layouts: Layout[]
  /** Od ilu osób przy stole ta gra ma sens. Bez tego pola wystarczy tyle, ile wymaga układ. */
  minPlayers?: number
  /** Po tym czasie szkielet kończy grę. Najwyżej 60 000, zwykle do 40 000. */
  durationMs: number
  /** local: każdy gra u siebie. shared: wspólne pole, stan liczy serwer. */
  mode: 'local' | 'shared'
  View: ComponentType<ViewProps>
  /** Tylko dla `shared`. */
  server?: SharedLogic
}

export interface ViewProps {
  me: MinigamePlayer
  players: MinigamePlayer[]
  /** Od 1 (łatwo) do 10 (ledwo wykonalne). */
  difficulty: number
  /** Od 0 do 1. Lider wieczoru dostaje więcej i ma mieć trudniej. */
  handicap: number
  /** To samo losowanie na każdym telefonie, patrz `seededRandom`. */
  seed: number
  /** Wspólny stan, tylko `shared`. */
  state?: unknown
  /** Ruch gracza do serwera, tylko `shared`. */
  send(input: unknown): void
  /**
   * Wynik gracza, tylko `local`. Więcej znaczy lepiej. Liczy się pierwsze wywołanie.
   * Kto nie odda wyniku przed końcem czasu, jest ostatni.
   */
  finish(score: number): void
  /**
   * Podgląd, tylko `local`. Gra oddaje tu mały obraz swojego stanu (zwykły JSON, do 1 KB),
   * gdy coś się zmieni. Może wołać co klatkę: szkielet sam wysyła kilka razy na sekundę.
   */
  share?(frame: unknown): void
  /**
   * Podgląd, tylko `local`. Gdy jest, ekran należy do widza: rysuje ten obraz zamiast własnej gry,
   * nie przyjmuje dotyku i nie woła `finish` ani `share`. null: obraz jeszcze nie przyszedł.
   */
  frame?: unknown
}

/** Logika wspólnego pola. Czyste funkcje, a stan to zwykły JSON: bez klas, Map i funkcji. */
export interface SharedLogic {
  init(players: MinigamePlayer[], difficulty: number, seed: number): unknown
  input(state: unknown, playerId: string, input: unknown): unknown
  tick(state: unknown, dtMs: number): unknown
  /** Wyniki wszystkich graczy albo null, gdy gra trwa. Po `durationMs` musi już zwracać wyniki. */
  scores(state: unknown): Record<string, number> | null
}
