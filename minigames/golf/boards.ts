// Plansze mają 100 jednostek szerokości i 140 wysokości. (0, 0) to lewy górny róg.
export const WIDTH = 100
export const HEIGHT = 140

export type Point = readonly [x: number, y: number]

export interface Board {
  name: string
  tee: Point
  cup: Point
  /** Zamknięty obrys. */
  outline: Point[]
  /** Bandy w środku: łamane. */
  walls: Point[][]
  /** Odbijaki: oddają krążek szybciej, niż wpadł. */
  bumpers: { x: number; y: number; r: number }[]
  /** Kałuże piwa: mocno hamują. */
  puddles: { x: number; y: number; r: number }[]
  /** Pasy przyspieszające w kierunku (dx, dy). */
  boosts: { x: number; y: number; w: number; h: number; dx: number; dy: number }[]
  /** Tace jeżdżące w poziomie: środek od `from` do `to`, `half` to połowa długości. */
  trays: { y: number; from: number; to: number; half: number; phase: number }[]
}

const FRAME: Point[] = [[16, 3], [84, 3], [97, 16], [97, 124], [84, 137], [16, 137], [3, 124], [3, 16]]
const nothing = { walls: [], bumpers: [], puddles: [], boosts: [], trays: [] }

/** Punkty łuku, zaokrąglone, żeby każdy telefon i serwer miały identyczne liczby. */
function arc(x: number, y: number, r: number, from: number, to: number, parts: number): Point[] {
  return Array.from({ length: parts + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / parts) * Math.PI) / 180
    return [Math.round((x + r * Math.cos(angle)) * 100) / 100, Math.round((y + r * Math.sin(angle)) * 100) / 100]
  })
}

export const BOARDS: Board[] = [
  {
    ...nothing,
    name: 'Zygzak',
    tee: [20, 119],
    cup: [18, 20],
    outline: FRAME,
    // Skosy przy zakrętach działają jak bandy: dobry strzał sam skręca.
    walls: [
      [[3, 102], [66, 102]],
      [[97, 70], [34, 70]],
      [[3, 38], [66, 38]],
      [[97, 84], [83, 70]],
      [[3, 56], [17, 70 - 32]],
    ],
  },
  {
    ...nothing,
    name: 'Ślimak',
    tee: [18, 124],
    cup: [51, 56],
    outline: FRAME,
    walls: [[[3, 111], [73, 111], [73, 29], [28, 29], [28, 84]], [[3, 97], [17, 111]], [[73, 97], [59, 111]]],
  },
  {
    ...nothing,
    name: 'Flipper',
    tee: [50, 124],
    cup: [50, 18],
    outline: FRAME,
    walls: [[[34, 30], [50, 38], [66, 30]], [[3, 104], [18, 112]], [[97, 104], [82, 112]]],
    bumpers: [
      { x: 28, y: 88, r: 6 },
      { x: 72, y: 88, r: 6 },
      { x: 50, y: 70, r: 7 },
      { x: 21, y: 52, r: 5 },
      { x: 79, y: 52, r: 5 },
    ],
  },
  {
    ...nothing,
    name: 'Kelnerzy',
    tee: [50, 124],
    cup: [50, 17],
    outline: FRAME,
    walls: [
      [[3, 100], [28, 100]],
      [[72, 100], [97, 100]],
      [[3, 68], [20, 68]],
      [[80, 68], [97, 68]],
      [[3, 36], [28, 36]],
      [[72, 36], [97, 36]],
    ],
    trays: [
      { y: 100, from: 38, to: 62, half: 9, phase: 0 },
      { y: 68, from: 34, to: 66, half: 13, phase: 0.4 },
      { y: 36, from: 38, to: 62, half: 9, phase: 0.7 },
    ],
  },
  {
    ...nothing,
    name: 'Rozlane piwo',
    tee: [22, 122],
    cup: [50, 17],
    outline: FRAME,
    // Środkiem krótko, ale wąsko. Bokiem szeroko, ale przez piwo.
    walls: [
      [[42, 98], [42, 44]],
      [[58, 98], [58, 44]],
      [[34, 106], [42, 98]],
      [[66, 106], [58, 98]],
      // Daszek przed kuflem: ze skrótu trzeba jeszcze wyjść bokiem.
      [[24, 32], [66, 32]],
      [[3, 104], [22, 104]],
    ],
    puddles: [
      { x: 22, y: 78, r: 14 },
      { x: 78, y: 78, r: 14 },
      { x: 80, y: 32, r: 9 },
    ],
  },
  {
    ...nothing,
    name: 'Rakieta',
    tee: [26, 124],
    cup: [87, 124],
    outline: [...arc(50, 50, 47, 180, 360, 14), [97, 137], [3, 137]],
    walls: [[[50, 137], [50, 50]], [[97, 111], [77, 111]]],
    bumpers: [{ x: 74, y: 72, r: 5 }],
    puddles: [{ x: 74, y: 98, r: 10 }],
    boosts: [{ x: 14, y: 72, w: 24, h: 20, dx: 0, dy: -1 }],
  },
]
