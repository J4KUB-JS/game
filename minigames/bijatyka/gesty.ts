import type { Akcja, Wejscie } from './walka.ts'

const PROG = 26
const TRZYMANIE_MS = 130

/**
 * Cały ekran to jeden pad: stuknięcie, przeciągnięcie w cztery strony i przytrzymanie.
 * Zwraca funkcję, która oddaje to, co wydarzyło się od ostatniego kroku.
 */
export function gesty(el: HTMLElement, poDotyku: () => void) {
  const palce = new Map<number, { x: number; y: number; t: number; gest: boolean }>()
  const kolejka: Akcja[] = []
  const strzalki: Record<string, Akcja> = { ArrowRight: 'doskok', ArrowLeft: 'odskok', ArrowUp: 'podbicie', ArrowDown: 'super', ' ': 'cios', x: 'cios' }
  let klawisz = false

  const dol = (e: PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      /* palec już zniknął */
    }
    palce.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), gest: false })
    poDotyku()
  }
  const ruch = (e: PointerEvent) => {
    const p = palce.get(e.pointerId)
    if (!p || p.gest) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (Math.hypot(dx, dy) < PROG) return
    // Gest liczy się w trakcie ruchu, bez czekania na podniesienie palca
    p.gest = true
    kolejka.push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'doskok' : 'odskok') : dy < 0 ? 'podbicie' : 'super')
  }
  const gora = (e: PointerEvent) => {
    const p = palce.get(e.pointerId)
    palce.delete(e.pointerId)
    if (p && !p.gest && performance.now() - p.t < TRZYMANIE_MS + 70) kolejka.push('cios')
  }
  const anuluj = (e: PointerEvent) => palce.delete(e.pointerId)
  const wcisnij = (e: KeyboardEvent) => {
    if (e.key === 'Shift') klawisz = true
    const a = strzalki[e.key]
    if (!a || e.repeat || (e.target as HTMLElement).tagName === 'BUTTON') return
    e.preventDefault()
    kolejka.push(a)
  }
  const pusc = (e: KeyboardEvent) => {
    if (e.key === 'Shift') klawisz = false
  }
  const zgub = () => {
    palce.clear()
    klawisz = false
  }
  el.addEventListener('pointerdown', dol)
  el.addEventListener('pointermove', ruch)
  el.addEventListener('pointerup', gora)
  el.addEventListener('pointercancel', anuluj)
  addEventListener('keydown', wcisnij)
  addEventListener('keyup', pusc)
  addEventListener('blur', zgub)

  return {
    pobierz: (): Wejscie => ({ akcja: kolejka.shift() ?? null, trzyma: klawisz || [...palce.values()].some((p) => !p.gest) }),
    wyczysc: () => (kolejka.length = 0),
    sprzataj() {
      el.removeEventListener('pointerdown', dol)
      el.removeEventListener('pointermove', ruch)
      el.removeEventListener('pointerup', gora)
      el.removeEventListener('pointercancel', anuluj)
      removeEventListener('keydown', wcisnij)
      removeEventListener('keyup', pusc)
      removeEventListener('blur', zgub)
    },
  }
}
