// Wspólny stan pokoju: serwer pilnuje czasu, zbiera rzędy i części od wszystkich i ocenia maskotki.

import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { NAJWEZEJ, REWIA_S, RZEDOW, SZYCIE_DO, SZYCIE_OD, ZAPAS_S, ocena, robotka, wybierz, type Wzor } from './logika.ts'

/** Szerokości rzędów od dołu i miejsca przyszytych części w kolejności ze wzoru. */
export interface Robotka {
  r: number[]
  c: [number, number][]
}
/** Telefon zawsze wysyła całość, więc zgubiony ruch naprawia następny. */
export type Ruch = Robotka

export interface State {
  t: number
  wzor: Wzor
  gracze: Record<string, Robotka>
  /** Kiedy zaczyna się rewia. null: jeszcze robimy. */
  rewia: number | null
  proc: Record<string, number> | null
}

export const init = (players: MinigamePlayer[], _difficulty: number, seed: number): State => ({
  t: 0,
  wzor: wybierz(seed),
  gracze: Object.fromEntries(players.map(({ id }) => [id, { r: [], c: [] }])),
  rewia: null,
  proc: null,
})

const liczba = (x: unknown, od: number, dokad: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(dokad, Math.max(od, x)) : null)

/** Do zrobionych rzędów i części można tylko dokładać, nigdy ich zmieniać ani wyprzedzać czasu. */
export function input(state: State, id: string, move: unknown): State {
  const moja = state.gracze[id]
  const { r, c } = (move ?? {}) as Partial<Record<keyof Ruch, unknown>>
  if (!moja || state.rewia !== null || !Array.isArray(r) || !Array.isArray(c)) return state
  const rzedy = [...moja.r]
  // Telefon może być ułamek sekundy przed serwerem
  const wolno = robotka(state.t + 0.5).n
  for (let i = rzedy.length; i < Math.min(r.length, wolno); i++) {
    const w = liczba(r[i], NAJWEZEJ, 1)
    if (w === null) return state
    rzedy.push(w)
  }
  const czesci = [...moja.c]
  if (rzedy.length === RZEDOW && state.t + 0.5 >= SZYCIE_OD)
    for (let i = czesci.length; i < Math.min(c.length, state.wzor.czesci.length); i++) {
      const para: unknown = c[i]
      const x = liczba(Array.isArray(para) ? para[0] : null, -1.1, 1.1)
      const y = liczba(Array.isArray(para) ? para[1] : null, 0, 1.2)
      if (x === null || y === null) return state
      czesci.push([x, y])
    }
  return { ...state, gracze: { ...state.gracze, [id]: { r: rzedy, c: czesci } } }
}

export function tick(state: State, dtMs: number): State {
  const t = Math.round((state.t + dtMs / 1000) * 1000) / 1000
  if (state.rewia !== null) return { ...state, t }
  const wszyscy = Object.values(state.gracze).every(({ c }) => c.length === state.wzor.czesci.length)
  if (!wszyscy && t < SZYCIE_DO + ZAPAS_S) return { ...state, t }
  const proc = Object.fromEntries(
    Object.entries(state.gracze).map(([id, { r, c }]) => [id, ocena(state.wzor, { rzedy: r, czesci: c.map(([x, y], i) => ({ co: state.wzor.czesci[i]!.co, x, y })) })]),
  )
  // Chwila, żeby ostatni nacieszył się gotową maskotką
  return { ...state, t, rewia: t + (wszyscy ? 0.9 : 0.1), proc }
}

export const scores = ({ t, rewia, proc }: State) => (rewia !== null && t >= rewia + REWIA_S ? proc : null)
