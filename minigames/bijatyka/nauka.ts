// Podpowiedzi w pierwszej walce. Zawsze jedna naraz, z migającym przyciskiem, i tylko taka, która teraz pomaga.

import type { Przycisk } from './przyciski.ts'
import type { Walka, Zdarzenie } from './walka.ts'

export interface Podpowiedz {
  text: string
  przycisk: Przycisk
}

export function stworzNauke() {
  const umie = { cios: 0, final: 0, wGore: 0, lot: 0, blok: 0, przelamanie: 0 }
  let obrywa = 0
  let zablokowane = 0
  return {
    zdarzenia(ev: Zdarzenie[]) {
      for (const e of ev) {
        if (e.typ === 'trafienie' && !e.kto) {
          zablokowane = 0
          if (e.co === 'cios') umie[e.n === 3 ? 'final' : 'cios']++
          if (e.co === 'podbicie') umie.wGore++
          if (e.co === 'powietrze') umie.lot++
        }
        if (e.typ === 'trafienie' && e.kto) obrywa++
        if (e.typ === 'blok' && e.kto) zablokowane++
        if ((e.typ === 'blok' || e.typ === 'kontra') && !e.kto) umie.blok++
        if (e.typ === 'przelamanie' && !e.kto) umie.przelamanie++
      }
    },
    podpowiedz(s: Walka): Podpowiedz | null {
      const [ja, on] = s.w
      if (s.koniec || s.kino || ja.seria || ja.st === 'super') return null
      if (zablokowane > 1 && !umie.przelamanie) return { text: 'Blokuje! Mocny łamie blok', przycisk: 'doskok' }
      if (on.st === 'leci' && on.y > 25 && !on.n && !umie.lot) return { text: 'Leci! Bij dalej', przycisk: 'cios' }
      if (obrywa > 3 && !umie.blok) return { text: 'Przytrzymaj blok', przycisk: 'blok' }
      if (umie.cios < 2) return { text: 'Stukaj Cios', przycisk: 'cios' }
      if (!umie.final) return on.seria > 1 ? { text: 'Teraz Mocny!', przycisk: 'doskok' } : { text: 'Cios, Cios, Mocny', przycisk: 'cios' }
      if (!umie.wGore) return { text: 'W górę i bij w locie', przycisk: 'podbicie' }
      return null
    },
  }
}
