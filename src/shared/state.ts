import { schema, t, type SchemaType } from '@colyseus/schema'
import type { Layout } from './minigame.ts'
import type { Level, Phase, Stake } from './round.ts'
import type { SabotageId } from './sabotage.ts'
import { DEFAULT_SETTINGS, type Breaks, type Shots } from './settings.ts'

export const Player = schema({
  name: t.string(),
  /** Miejsce na liście COLORS. */
  color: t.number(),
  /** Zamiast szota dostaje zadanie. */
  noAlcohol: t.boolean(),
  /** Bieżące połączenie gracza. Puste, gdy telefon jest rozłączony; miejsce wtedy czeka. */
  sessionId: t.string(),
  /** Gra w tej rundzie. Kto dołączył w trakcie, czeka na następną. */
  playing: t.boolean().default(false),
  /** Drużyna w tej rundzie, jak w kontrakcie minigry. Bez znaczenia, gdy `playing` jest fałszem. */
  team: t.number().default(0),
  /** Ile rund wieczoru zagrał i ile razy był sam na resztę. Koło wybiera tych, którzy mają mniej. */
  plays: t.number().default(0),
  solos: t.number().default(0),
  /** Obstawiona drużyna. -1: nie obstawia. */
  bet: t.number().default(-1),
  /** Oddał już wynik w tej rundzie. */
  done: t.boolean().default(false),
  /** Ktoś ogląda jego grę `local`, więc telefon ma wysyłać obrazy. */
  watched: t.boolean().default(false),
  /** Punkty wieczoru i ile z nich dała ostatnia runda. */
  points: t.number().default(0),
  gained: t.number().default(0),
  /** Rozstrzygnięcie ostatniej rundy: czy pije szota, robi zadanie albo rozdaje. */
  shots: t.number().default(0),
  hasTask: t.boolean().default(false),
  gives: t.boolean().default(false),
  /** Wygrał ostatnią rundę, więc wybiera sabotaż na następną. */
  won: t.boolean().default(false),
  /** Ostatnia kara to był szot, więc przy ustawieniu „co kilka rund” następna będzie zadaniem. */
  justDrank: t.boolean().default(false),
  /** Przegrany kliknął „Zrobione”, a zwycięzca „Widziałem”. */
  claimed: t.boolean().default(false),
  confirmed: t.boolean().default(false),
  /** Zwycięzca wybrał sabotaż albo odpuścił. */
  picked: t.boolean().default(false),
  /** Utrudnienie lidera od 0 do 1 w tej rundzie, patrz `handicapOf`. */
  handicap: t.number().default(0),
}, 'Player')
export type Player = SchemaType<typeof Player>

/** Pola opisuje `Hit` w sabotage.ts. */
export const HitState = schema({
  target: t.string(),
  sabotage: t.string<SabotageId>(),
  by: t.string(),
}, 'Hit')

/**
 * Stan pokoju. Colyseus sam rozsyła zmiany do wszystkich telefonów.
 * Tuż po wejściu, zanim dojdzie pierwszy stan, `players` na telefonie jeszcze nie istnieje.
 */
export const GameState = schema({
  /** Klucz to stałe id gracza, to samo po powrocie do gry. */
  players: t.map(Player),
  /** Ustawienia pokoju, patrz settings.ts. */
  rounds: t.number().default(DEFAULT_SETTINGS.rounds),
  shots: t.string<Shots>().default(DEFAULT_SETTINGS.shots),
  duels: t.boolean().default(DEFAULT_SETTINGS.duels),
  breaks: t.string<Breaks>().default(DEFAULT_SETTINGS.breaks),
  level: t.string<Level>().default(DEFAULT_SETTINGS.level),
  /** Komu zwycięzca oddał karę przy stawce „give”. */
  gift: t.string().default(''),
  phase: t.string<Phase>().default('lobby'),
  /** Numer rundy od 1, w lobby 0. */
  round: t.number().default(0),
  /** Wylosowana minigra, układ, stawka i treść zadania tej rundy. */
  gameId: t.string().default(''),
  layout: t.string<Layout>().default('ffa'),
  /** Kto nie gra, może teraz obstawiać. */
  betsOpen: t.boolean().default(false),
  stake: t.string<Stake>().default('shot'),
  task: t.string().default(''),
  difficulty: t.number().default(1),
  seed: t.number().default(0),
  /** Id wybierającego → sabotaż. Na ekranie wyniku to wybór na następną rundę, od koła do końca minigry działa. */
  hits: t.map(HitState),
  /** Stan wspólnej minigry jako JSON. Pusty poza grą `shared` i w trakcie odliczania. */
  shared: t.string().default(''),
}, 'GameState')
export type GameState = SchemaType<typeof GameState>
