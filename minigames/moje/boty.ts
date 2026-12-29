// Udawani gracze do prototypu. Każdy ma charakter: jeden zbiera, inny woli kraść.

import { MIEJSC, SH, cena, naStoliku, niesiony, stolik, type State } from './logic.ts'

export interface Bot {
  id: string
  /** Od 0 do 1: refleks i celność. */
  q: number
  /** Od 0 do 1: jak bardzo woli kraść. */
  zlodziej: number
  mysli: number
  cel: number | null
  kat: number
  los(): number
}
export const stworzBota = (id: string, q: number, los = Math.random): Bot => ({ id, q, zlodziej: los(), mysli: los() * 0.5, cel: null, kat: 0, los })

/** Ruch bota w tej chwili albo null, gdy leży. */
export function ruchBota(b: Bot, s: State, dt: number): { k: [number, number]; s?: 1 } | null {
  const i = s.g.findIndex((g) => g.id === b.id)
  const g = s.g[i]!
  if (g.lezy > 0) return null
  const ku = (x: number, y: number, stuk = false) => {
    const d = Math.hypot(x - g.x, y - g.y)
    const kat = Math.atan2(y - g.y, x - g.x) + b.kat * Math.min(1, d / 120)
    const sila = d < 6 ? 0 : 0.72 + b.q * 0.28
    return { k: [Math.cos(kat) * sila, Math.sin(kat) * sila] as [number, number], ...(stuk && { s: 1 as const }) }
  }
  b.mysli -= dt
  const mysli = b.mysli <= 0
  if (mysli) {
    b.mysli = 0.45 - b.q * 0.25 + b.los() * 0.2
    b.kat = (b.los() - 0.5) * (0.9 - b.q * 0.6)
  }

  const dom = stolik(i, s.g.length)
  const moje = naStoliku(s, b.id)
  const mam = niesiony(s, b.id)
  if (mam) {
    const pelno = moje.length >= MIEJSC && moje.every((f) => cena(f) >= cena(mam))
    return pelno ? { k: [i % 2 ? -1 : 1, 0], s: 1 } : ku(dom.x, dom.y)
  }

  // Ktoś mnie okrada albo ucieka z moim
  const wrog = s.g.find((o) => {
    if (o.id === b.id || o.spokoj > 0) return false
    return niesiony(s, o.id)?.skad === b.id || (o.kradnie && s.f.find((f) => f.n === o.kradnie!.n)?.b === b.id)
  })
  if (wrog && Math.hypot(wrog.x - g.x, wrog.y - g.y) < 110 + b.q * 230) {
    const d = Math.hypot(wrog.x - g.x, wrog.y - g.y)
    return ku(wrog.x, wrog.y, mysli && d < 95 && g.co <= 0)
  }
  // Po drodze można też stuknąć kogoś z fantem
  const obok = s.g.find((o) => o.id !== b.id && o.spokoj <= 0 && niesiony(s, o.id) && Math.hypot(o.x - g.x, o.y - g.y) < 85)
  if (obok && mysli && g.co <= 0 && b.los() < 0.15 + b.q * 0.3) return ku(obok.x, obok.y, true)

  const cel = s.f.find((f) => f.n === b.cel && !f.h && f.b !== b.id)
  if (!cel || (mysli && b.los() < 0.3)) {
    const minimum = moje.length >= MIEJSC ? Math.min(...moje.map(cena)) : 0
    let naj = 0
    b.cel = null
    for (const f of s.f) {
      if (f.h || f.b === b.id || cena(f) <= minimum || (f.b && !f.typ)) continue
      const strach = f.b ? 0.35 + b.zlodziej * 0.75 : 1
      const wart = ((cena(f) + 1.5) * strach * (0.7 + b.los() * 0.6)) / (90 + Math.hypot(f.x - g.x, f.y - g.y))
      if (wart > naj) [naj, b.cel] = [wart, f.n]
    }
  }
  const f = s.f.find((o) => o.n === b.cel)
  if (f) return ku(f.x, f.y)
  return ku(200, SH / 2 + Math.sin(s.t + i * 2) * 180)
}
