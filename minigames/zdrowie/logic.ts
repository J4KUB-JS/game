import { seededRandom } from '../../src/shared/random.ts'

export const TOASTS = 3
/** Koszt falstartu i przegapienia, gorszy od każdej celnej reakcji. */
export const PENALTY = 2000
/** Najdłuższy czas na reakcję. Tyle miejsca ma sygnał w każdej rundzie, także gdy okno jest krótsze. */
export const MAX_WINDOW_MS = 1500
export const PAUSE_MS = 1100

export const SIGNAL = 'ZDROWIE!'
const EASY = ['RAZIE!', 'ZAPAS!', 'ZAKUPY!', 'SPACER!', 'WAKACJE!']
const HARD = ['ZDROWE!', 'ZDRÓWKO!', 'ZDROJE!', 'ZDROWIU!', 'ZDROWIA!']

const SLOT_MS = 700
const DECOY_MS = 450
const FIRST_SLOT_MS = 600

export interface Toast {
  /** Kiedy od początku gry zaczyna się runda, pokazuje się sygnał i kończy runda. */
  start: number
  signal: number
  end: number
  decoys: { at: number; word: string }[]
}

/** Ile czasu jest na stuknięcie po sygnale. */
export function windowMs(difficulty: number, handicap: number): number {
  return (MAX_WINDOW_MS - (difficulty - 1) * 105) * (1 - handicap * 0.2)
}

/**
 * Plan całej gry. Sygnały są na wszystkich telefonach w tych samych chwilach,
 * a lider dostaje tylko więcej zmyłek pomiędzy nimi.
 */
export function plan(seed: number, difficulty: number, handicap: number): Toast[] {
  const random = seededRandom(seed)
  const words = difficulty + handicap * 3 >= 6 ? HARD : EASY
  const wanted = Math.round((difficulty - 1) / 3 + handicap * 2)
  let start = 0
  return Array.from({ length: TOASTS }, () => {
    const wait = 2000 + random() * 3500
    const slots = Array.from({ length: Math.floor((wait - FIRST_SLOT_MS) / SLOT_MS) }, (_, i) => ({
      at: start + FIRST_SLOT_MS + i * SLOT_MS,
      order: random(),
      word: words[Math.floor(random() * words.length)]!,
    }))
    const decoys = slots
      .sort((a, b) => a.order - b.order)
      .slice(0, wanted)
      .sort((a, b) => a.at - b.at)
      .map(({ at, word }) => ({ at, word }))
    const toast = { start, signal: start + wait, end: start + wait + MAX_WINDOW_MS + PAUSE_MS, decoys }
    start = toast.end
    return toast
  })
}

/** Słowo na ekranie w danej chwili albo null, gdy trzeba czekać. */
export function wordAt(toast: Toast, ms: number, window: number): string | null {
  if (ms >= toast.signal) return ms < toast.signal + window ? SIGNAL : null
  return toast.decoys.find(({ at }) => ms >= at && ms < at + DECOY_MS)?.word ?? null
}

/** Pochwała za reakcję. */
export function praise(ms: number): string {
  return ms < 280 ? 'Błyskawica!' : ms < 400 ? 'Ale refleks!' : ms < 600 ? 'Szybko!' : 'Zdążone!'
}

/** Wynik gry: im mniejsza suma czasów, tym lepiej. */
export function total(costs: number[]): number {
  return -costs.reduce((a, b) => a + b, 0)
}
