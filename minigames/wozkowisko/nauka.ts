import { poziom } from './fizyka.ts'
import type { Znak } from './siec.ts'
import type { Przedmiot, Scena, Tor } from './typy.ts'

/** Co robi przedmiot, zanim gracz użyje go pierwszy raz. */
const CO_ROBI: Record<Przedmiot, string> = {
  kebab: 'Stuknij: turbo!',
  piwo: 'Stuknij: rozlej za sobą!',
  kapsel: 'Stuknij: rzuć w rywala!',
  ochrona: 'Stuknij: naślij na lidera!',
}

/** Czego gracz już próbował. Pamięta do odświeżenia strony, żeby w kolejnej rundzie nie uczyć go od nowa. */
const umie = { skret: false, drift: false, przedmiot: new Set<Przedmiot>(), skok: false, unik: false }

/** Nauka przez robienie: jedna podpowiedź naraz, aż do pierwszego dobrego ruchu. */
export function stworzNauke(tor: Tor) {
  let steered = 0
  let itemFor = 0
  let praise: { text: string; till: number } | null = null
  let last = 0

  return {
    /** Dopóki nikt nie skręcił, drążek sam pokazuje, jak się rusza. */
    get demo() {
      return !umie.skret
    },
    znak(typ: Znak, czym?: Przedmiot) {
      if (typ === 'zoom' && !umie.drift) {
        umie.drift = true
        praise = { text: 'Tak się to robi!', till: performance.now() + 900 }
      }
      if (typ === 'use' && czym) umie.przedmiot.add(czym)
      if (typ === 'trick') umie.skok = true
      if (typ === 'dodge') umie.unik = true
    },
    podpowiedz({ me, t }: Scena, finger: boolean, danger: boolean, now: number): { text: string; good?: boolean } | null {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (me.done || t <= 0) return null
      if (praise && praise.till > now) return { text: praise.text, good: true }
      if (!umie.skret) {
        if (finger && Math.abs(me.steer) > 0.25) steered += dt
        if (steered < 0.45) return { text: finger ? 'Przesuwaj kciuk na boki' : 'Połóż kciuk i przesuwaj' }
        umie.skret = true
        praise = { text: 'Świetnie!', till: now + 600 }
      }
      if (me.spin > 0) return null
      if (!umie.unik && danger && !me.drift) return { text: 'Odbij w bok!' }
      if (!umie.skok) {
        if (me.air > 0) return { text: 'Machnij kciukiem!' }
        if (tor.JUMP.some((jump) => tor.gap(jump, me.d) > 0 && tor.gap(jump, me.d) < 55)) return { text: 'Skok! W locie machnij w bok' }
      }
      if (!umie.drift) {
        if (me.drift) return { text: poziom(me.charge) ? 'Teraz puść kciuk!' : 'Trzymaj…' }
        const { c } = tor.at(me.d + 14)
        if (Math.abs(c) > 1.6) return { text: `Mocno w ${c > 0 ? 'prawo' : 'lewo'} i trzymaj!` }
      }
      if (me.item && !umie.przedmiot.has(me.item)) {
        itemFor += dt
        if (itemFor < 12) return { text: CO_ROBI[me.item] }
      }
      return null
    },
  }
}
