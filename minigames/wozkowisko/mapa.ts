import type { Tor } from './typy.ts'

/** Dłuższy bok mapy w jednostkach rysunku. */
export const MAPA = 100
/**
 * Jak mocno zakręt wygina mapę. Przy tej wartości tor nie przecina sam siebie,
 * a resztę obrotu, której brakuje do pełnego koła, rozkładamy po równo na całą trasę.
 */
const WYGIECIE = 0.006

export interface Mapa {
  w: number
  h: number
  /** Zamknięta ścieżka SVG. */
  sciezka: string
  /** Miejsce na mapie i kierunek jazdy w radianach, 0 to w górę. `d` może być z dowolnego okrążenia. */
  gdzie(d: number): { x: number; y: number; kat: number }
}

/** Tor widziany z góry. Zakręty są prawdziwe, tylko łagodniejsze, żeby okrążenie było zamkniętą pętlą. */
export function narysujMape({ T, N, wrap }: Tor): Mapa {
  const suma = T.reduce((razem, { c }) => razem + c, 0)
  const reszta = (Math.sign(suma) * 2 * Math.PI - suma * WYGIECIE) / N
  let kat = 0
  let x = 0
  let y = 0
  const droga = T.map(({ c }) => {
    const punkt = [x, y] as const
    kat += c * WYGIECIE + reszta
    x += Math.sin(kat)
    y -= Math.cos(kat)
    return punkt
  })
  // Koniec okrążenia ma trafić w jego początek.
  const petla = droga.map(([a, b], i) => [a - (x * i) / N, b - (y * i) / N] as const)
  const xs = petla.map(([a]) => a)
  const ys = petla.map(([, b]) => b)
  const [lewo, gora] = [Math.min(...xs), Math.min(...ys)]
  const skala = MAPA / Math.max(Math.max(...xs) - lewo, Math.max(...ys) - gora)
  const punkty = petla.map(([a, b]) => [(a - lewo) * skala, (b - gora) * skala] as const)
  const punkt = (i: number) => punkty[wrap(i)]!
  return {
    w: (Math.max(...xs) - lewo) * skala,
    h: (Math.max(...ys) - gora) * skala,
    sciezka: `M${punkty.filter((_, i) => i % 8 === 0).map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`,
    gdzie(d) {
      const i = Math.floor(d)
      const [ax, ay] = punkt(i)
      const [bx, by] = punkt(i + 1)
      const [cx, cy] = punkt(i - 6)
      const [ex, ey] = punkt(i + 6)
      return { x: ax + (bx - ax) * (d - i), y: ay + (by - ay) * (d - i), kat: Math.atan2(ex - cx, cy - ey) }
    },
  }
}
