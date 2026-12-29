import { mozna, ruchTeraz, type Akcja, type Walka, type Wejscie } from './walka.ts'

export interface Bot {
  czeka: number
  blokDo: number
  widzialAtak: string
  reakcja: number
  dalej: boolean
}
export const nowyBot = (): Bot => ({ czeka: 50, blokDo: 0, widzialAtak: '', reakcja: -1, dalej: true })

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Prowadzi wojownika `i`. `poziom` od 1 do 10, `los` zwraca liczbę od 0 do 1. */
export function mysl(s: Walka, i: 0 | 1, b: Bot, poziom: number, los: () => number): Wejscie {
  const q = (poziom - 1) / 9
  const ja = s.w[i]
  const on = s.w[1 - i]!
  if (s.koniec || s.kino > 0) return {}
  const luka = Math.abs(on.x - ja.x)
  const wolny = ja.st === 'stoi' || ja.st === 'blok'

  // Zauważa nowy atak i po chwili się zasłania albo odskakuje
  const atak = on.st === 'cios' || on.st === 'doskok' || on.st === 'podbicie' ? on.st + on.n : ''
  if (atak !== b.widzialAtak) {
    b.widzialAtak = atak
    b.reakcja = atak && los() < mix(0.3, 0.8, q) ? Math.round(mix(12, 3, q)) : -1
  }
  if (b.reakcja >= 0 && --b.reakcja < 0 && wolny) {
    if (atak === 'doskok0' && los() < mix(0.2, 0.7, q)) return { akcja: los() < 0.5 ? 'odskok' : 'cios' }
    b.blokDo = Math.round(mix(16, 30, los()))
  }

  // Wyrywa się z długiej serii
  if (ja.seria >= 4 && on.odTrafienia === 3 && mozna(ja, 'odbicie') && los() < mix(0.05, 0.4, q)) return { akcja: 'odbicie' }

  // Trafił, więc ciągnie serię
  if (ja.trafil && ja.odTrafienia === 4) b.dalej = los() < mix(0.5, 0.97, q)
  if (ja.trafil && ja.odTrafienia === 7 && b.dalej) {
    if (ja.pasek >= 100 && los() < mix(0.15, 0.6, q)) return { akcja: 'super' }
    if (ja.st === 'cios' && ja.n < 3) {
      const r = los()
      return { akcja: ja.n > 0 && r < 0.3 ? 'podbicie' : ja.n > 0 && r < 0.55 ? 'doskok' : 'cios' }
    }
    if (ja.st === 'podbicie' || (ja.st === 'powietrze' && ja.n < 2)) return { akcja: 'cios' }
    if (ja.st === 'doskok') return { akcja: los() < 0.35 ? 'podbicie' : 'cios' }
  }

  // Rywal macha w powietrze albo skończył bić w blok: kara
  const ruch = ruchTeraz(on)
  if (ruch && wolny && ja.stun <= 0 && luka < 180 && on.t === ruch.start + ruch.akt + 4 && (on.st !== 'cios' || on.n === 3 || !on.trafil) && los() < mix(0.15, 0.9, q)) {
    b.blokDo = 0
    return { akcja: los() < mix(0.1, 0.5, q) ? 'podbicie' : 'cios' }
  }

  if (b.blokDo > 0) {
    b.blokDo--
    return { trzyma: true }
  }
  if (!wolny || on.st === 'lezy' || on.st === 'leci') return {}
  if (on.st === 'zgluszony' && b.czeka > 6) b.czeka = Math.round(mix(14, 3, q))
  if (--b.czeka > 0) return {}
  b.czeka = Math.round(mix(58, 13, q) * mix(0.6, 1.4, los()))
  const r = los()
  let akcja: Akcja | null
  if (ja.pasek >= 100 && r < mix(0.1, 0.35, q)) akcja = 'super'
  else if (on.st === 'blok' && on.t > 12) akcja = r < mix(0.35, 0.8, q) ? 'doskok' : 'cios'
  else if (luka > 175) akcja = r < 0.5 ? 'doskok' : null
  else if (r < 0.5) akcja = 'cios'
  else if (r < 0.65) akcja = 'podbicie'
  else if (r < 0.79) akcja = 'doskok'
  else if (r < 0.88) akcja = 'odskok'
  else {
    b.blokDo = Math.round(mix(18, 40, los()))
    return { trzyma: true }
  }
  return { akcja }
}
