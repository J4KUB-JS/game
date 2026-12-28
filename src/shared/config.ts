export const ROOM_NAME = 'game'
export const MAX_PLAYERS = 8
export const MAX_NAME_LENGTH = 12

/** Bez liter i cyfr, które łatwo pomylić przy przepisywaniu z cudzego ekranu. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUWXYZ'
export const CODE_LENGTH = 4

/** Tyle czeka pokój, z którego wszyscy zniknęli, np. zablokowali telefony. */
export const EMPTY_ROOM_MS = 30 * 60_000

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
