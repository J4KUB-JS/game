import { seededRandom } from '../../src/shared/random.ts'

export const DURATION_MS = 28_000
export const TOASTS = 8
/** W tym miejscu drogi kufel gościa zatrzymuje się i cofa, gdy toast był na niby. */
export const TRICK_AT = 0.62
/** Tyle trwa pokazanie wyniku, zanim podejdzie następny gość. */
export const PAUSE_MS = 650

export interface Toast {
  /** Kiedy kufel rusza i kiedy dotyka kufla gracza, w ms od początku gry. */
  start: number
  meet: number
  end: number
  /** Gość tylko udaje: kufel cofa się w pół drogi i nie wolno stuknąć. */
  trick: boolean
  /** Numer gościa, do rysunku. */
  guest: number
}

/** Największa pomyłka w ms, która jeszcze jest trafieniem. */
export function windowMs(difficulty: number, handicap: number): number {
  return (210 - (difficulty - 1) * 12) * (1 - handicap * 0.35)
}

/** Plan gry. Na wszystkich telefonach kufle ruszają razem, więc cały stół stuka się w tej samej chwili. */
export function plan(seed: number, difficulty: number): Toast[] {
  const random = seededRandom(seed)
  const tricks = Math.round((difficulty - 1) / 3)
  const total = TOASTS + tricks
  // Na niby nie jest ani pierwszy toast, ani ostatni, i nigdy dwa z rzędu.
  const places = new Set<number>()
  while (places.size < tricks) {
    const at = 2 + Math.floor(random() * (total - 3))
    if (!places.has(at - 1) && !places.has(at + 1)) places.add(at)
  }
  let start = 300
  return Array.from({ length: total }, (_, i) => {
    // Pierwszy kufel zawsze jedzie powoli, żeby zrozumieć grę. Potem coraz szybciej.
    const base = i === 0 ? 1900 : (1450 - (difficulty - 1) * 85) * (1.1 - (0.25 * i) / total)
    const travel = Math.round(base * (i === 0 ? 1 : 0.9 + random() * 0.25))
    const meet = start + travel
    const toast = { start, meet, end: meet + PAUSE_MS + 250, trick: places.has(i), guest: i }
    start = toast.end + Math.round(random() * 250)
    return toast
  })
}

/** Czy oszust już zawrócił. Od tej chwili widać, że to ściema. */
export const turned = (toast: Toast, ms: number) => toast.trick && ms > toast.start + TRICK_AT * (toast.meet - toast.start)

/** Czy stuknięcie w tej chwili jest trafieniem. Wtedy, i tylko wtedy, kółka są zielone. */
export const isOpen = (toast: Toast, ms: number, window: number) => !toast.trick && Math.abs(ms - toast.meet) <= window

/** Ocena toastu, przy którym gracz nie stuknął, albo null, gdy jeszcze może stuknąć. */
export function missed(toast: Toast, ms: number, window: number): Grade | null {
  if (toast.trick) return ms > toast.meet ? 'dodged' : null
  return ms > toast.meet + window ? 'late' : null
}

/** Jak daleko jest kufel gościa: 0 na początku, 1 przy zetknięciu. Oszust dojeżdża do połowy i wraca. */
export function way(toast: Toast, ms: number): number {
  const part = Math.max(0, (ms - toast.start) / (toast.meet - toast.start))
  if (!toast.trick || part <= TRICK_AT) return Math.min(1.25, part)
  return Math.max(0, TRICK_AT - (part - TRICK_AT) * 3)
}

export type Grade = 'perfect' | 'good' | 'early' | 'late' | 'fooled' | 'dodged'

/** Ocena stuknięcia. `error` to pomyłka w ms, ujemna przed zetknięciem. */
export function grade(toast: Toast, error: number, window: number): Grade {
  if (toast.trick) return 'fooled'
  if (Math.abs(error) > window) return error < 0 ? 'early' : 'late'
  return Math.abs(error) <= window * 0.35 ? 'perfect' : 'good'
}

export const isHit = (result: Grade) => result === 'perfect' || result === 'good'

/** Ile trafień z rzędu jest na końcu listy. Przejrzany oszust serii nie przerywa, ale też jej nie przedłuża. */
export function streakOf(grades: Grade[]): number {
  const real = grades.filter((g) => g !== 'dodged')
  return real.length - 1 - real.findLastIndex((g) => !isHit(g))
}

/** Punkty za toast. `streak` to trafienia z rzędu przed nim, a ostatni toast liczy się podwójnie. */
export function points(result: Grade, error: number, window: number, streak: number, last: boolean): number {
  if (result === 'dodged') return 30
  if (result === 'fooled') return -50
  if (!isHit(result)) return 0
  const exact = Math.round(100 - 60 * (Math.abs(error) / window))
  return (exact + 15 * Math.min(streak, 6)) * (last ? 2 : 1)
}
