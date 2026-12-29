import { useSyncExternalStore } from 'react'

const KEY = 'gra.dev'
const TAPS = 5
const TAPS_MS = 3_000

/** null: zwykła gra. Pusty: pytamy o kod. Zostaje do zamknięcia karty, więc przeżywa odświeżenie strony. */
let code: string | null = null
try {
  code = sessionStorage.getItem(KEY)
} catch {
  // bez pamięci trzeba podać kod jeszcze raz
}
const listeners = new Set<() => void>()

export function setDevCode(next: string | null) {
  code = next
  try {
    if (next) sessionStorage.setItem(KEY, next)
    else sessionStorage.removeItem(KEY)
  } catch {
    // jak wyżej
  }
  listeners.forEach((listener) => listener())
}

export const useDevCode = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => code,
  )

let taps: number[] = []
/** Pięć szybkich stuknięć w kod pokoju otwiera pytanie o kod trybu dev. */
export function tapForDev() {
  const now = Date.now()
  taps = [...taps.filter((at) => now - at < TAPS_MS), now]
  if (taps.length < TAPS) return
  taps = []
  if (code === null) setDevCode('')
}

let lastError = ''
export const getLastError = () => lastError
window.addEventListener('error', (event) => (lastError = event.message))
window.addEventListener('unhandledrejection', (event) => (lastError = String(event.reason?.message ?? event.reason)))
