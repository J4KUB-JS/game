export const ROOM_NAME = 'game'
/** Wersja gry przy opiniach w bazie. Podnieś ją przy każdym wydaniu. */
export const VERSION = '3.5'
export const MAX_PLAYERS = 8
export const MAX_NAME_LENGTH = 12

/** Bez liter i cyfr, które łatwo pomylić przy przepisywaniu z cudzego ekranu. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUWXYZ'
export const CODE_LENGTH = 4

/** Tyle czeka pokój, z którego wszyscy zniknęli, np. zablokowali telefony. */
export const EMPTY_ROOM_MS = 30 * 60_000

/** Bez dwóch osób przy telefonach nie ma rundy. */
export const MIN_PLAYERS = 2

/** Koło kręci się 3 s (Wheel.tsx), reszta to przerwa na przeczytanie wyniku i rozmowę. */
export const WHEEL_MS = { short: 5_500, long: 10_000 }
/** Odliczanie 3, 2, 1 w MinigameStage. */
export const COUNTDOWN_MS = 3_000
/** Zapas na wolny telefon i sieć, zanim serwer zamknie minigrę bez wyniku. */
export const GRACE_MS = 2_000
/** Przez tyle przycisk „Dalej” nie działa, żeby nikt nie przeklikał wyniku. */
export const RESULT_MIN_MS = 2_000
/** Po tym czasie można iść dalej, nawet gdy ktoś nie wypił albo nie wybrał sabotażu. */
export const SKIP_MS = 60_000

/** Największy obraz podglądu, jaki serwer przekaże widzom. */
export const FRAME_MAX_BYTES = 2048

/** Kolory graczy; numer w stanie to miejsce na tej liście. */
export const COLORS = [
  { name: 'niebieski', bg: '#1f3bff', ink: '#fff' },
  { name: 'czerwony', bg: '#d92b12', ink: '#fff' },
  { name: 'biały', bg: '#fff', ink: '#17120e' },
  { name: 'czarny', bg: '#17120e', ink: '#fff' },
  { name: 'różowy', bg: '#ff3d8b', ink: '#17120e' },
  { name: 'zielony', bg: '#0b7a3b', ink: '#fff' },
  { name: 'fioletowy', bg: '#7a2be0', ink: '#fff' },
  { name: 'turkusowy', bg: '#2fd3c9', ink: '#17120e' },
] as const

/** Powody odmowy wejścia i zamknięcia połączenia, własne kody gry. */
export const Reason = {
  ROOM_FULL: 4101,
  BAD_NAME: 4102,
  BAD_KEY: 4103,
  /** Ten sam gracz wszedł z innej karty. */
  TAKEN_OVER: 4104,
} as const
