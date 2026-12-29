import { way, type Grade, type Toast } from './logic.ts'

// Podgląd dla widza. Plan toastów widz liczy sam z ziarna, więc obraz to zegar i wyniki.

export interface Result {
  grade: Grade
  gain: number
  /** Pomyłka w ms, ujemna przed zetknięciem. */
  error: number
  /** Gdzie był kufel, gdy zapadł wynik. Kółko zostaje w tym miejscu i pokazuje, ile zabrakło. */
  part: number
}

export interface Obraz {
  ms: number
  /** Utrudnienie grającego: od niego zależy, kiedy kółka są zielone. */
  h: number
  /** Wyniki po kolei: numer oceny, pomyłka w ms i punkty. */
  r: [grade: number, error: number, gain: number][]
}

const GRADES: Grade[] = ['perfect', 'good', 'early', 'late', 'fooled', 'dodged']

export const pack = (ms: number, h: number, results: Result[]): Obraz => ({
  ms: Math.round(ms),
  h,
  r: results.map(({ grade, error, gain }) => [GRADES.indexOf(grade), Math.round(error), gain]),
})

/** Co widać w chwili `ms`: numer toastu i wyniki, które już wtedy zapadły. */
export function unpack({ r }: Obraz, toasts: Toast[], ms: number): { index: number; results: Result[] } {
  const found = toasts.findIndex((toast) => ms < toast.end)
  const results: Result[] = []
  for (const [i, [grade, error, gain]] of r.entries()) {
    const toast = toasts[i]
    if (!toast || toast.meet + error > ms) break
    results.push({ grade: GRADES[grade] ?? 'late', error, gain, part: way(toast, toast.meet + error) })
  }
  return { index: found < 0 ? toasts.length - 1 : found, results }
}
