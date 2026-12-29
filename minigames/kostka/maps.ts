// Mapy układane ręcznie z kawałków. Każdy kawałek zaczyna się i kończy na podłodze,
// więc można je dowolnie łączyć. Ostatni wiersz to poziom podłogi.
//
//   #  skrzynia: można na niej stanąć, z boku zabija
//   ^  kolec, a i b to kolce dopiero od trudności 4 i 7
//   v  kolec z góry, A i B jak wyżej
//   _  dziura w podłodze
//   p  sprężyna: wybija sama, wysoko
//   o  kula: stuknij w locie, żeby skoczyć jeszcze raz
//   u  portal: odtąd spada się w górę, d: z powrotem na podłogę

const PARTS = {
  start: ['...........^.........^........'],
  kolce: ['......^........a^........^^b......'],
  rytm: ['......^....^....^....a....^.......'],
  podwojne: ['......^^........^^........^^a......'],
  schodki: [
    '................###............',
    '...........###..###............',
    '......###aa###aa###......^.....',
  ],
  murek: [
    '..................^..............',
    '......####....########....####...',
    '......####bbbb########bbbb####...',
  ],
  dziury: ['......___......___......____......'],
  slupy: ['......___##___##___##___..........'],
  wyspy: [
    '...........##.....##..................',
    '......___##_____##_____##___..........',
  ],
  skrzynki: ['......##.....a....##...^...##.......'],
  tunel: [
    '......########.......#######........',
    '......vvvvvvvv.......vvvvvvv........',
    '....................................',
    '...^..............^..............^..',
  ],
  sprezyna: [
    '..........#####...............',
    '..........#####...............',
    '......p...#####......^........',
  ],
  sprezyny: [
    '....................................',
    '......p_____......p_____......a.....',
  ],
  wieza: [
    '..................#####............',
    '..................#####............',
    '..............p...#####............',
    '..........#####...#####............',
    '......p...#####...#####.......^....',
  ],
  kula: [
    '.........o..............o..........',
    '...................................',
    '......_______........_______.......',
  ],
  kule: [
    '.........o...o....................',
    '..................................',
    '......___________.........^^......',
  ],
  kulaMur: [
    '........o......................',
    '.............####..............',
    '......^^^^^^^####........^.....',
  ],
  // W tych kawałkach pierwszy wiersz to sufit, a ostatni podłoga.
  sufit: [
    '....u............v.........Av........d.........',
    '....u................................d.........',
    '....................^..........................',
  ],
  sufitDziury: [
    '....u...........###......v.......###.....d.........',
    '....u....................................d.........',
    '....u..______________________________....d.........',
  ],
  portale: [
    '....u.......v......d..........u..........v.....d.........',
    '....u..............d..........u................d.........',
    '..........................a..............................',
  ],
} satisfies Record<string, string[]>

export type Part = keyof typeof PARTS

export type Style = 'lada' | 'piwnica' | 'neon' | 'kafle' | 'kurtyna'
export interface GameMap {
  name: string
  /** Wygląd: motyw rysunków, tło, dalszy plan, podłoga, skrzynie, krawędzie i kolce. */
  look: { style: Style; glow: string; spike: string; sky: string; far: string; floor: string; box: string; edge: string }
  /** Melodia: krok w skali dla każdej szesnastki, -1 to cisza. */
  tune: number[]
  root: number
  parts: Part[]
}

export const MAPS: GameMap[] = [
  {
    name: 'Kontuar',
    look: { style: 'lada', glow: '#ffb32e', spike: '#39b36a', sky: '#43286b', far: '#331c55', floor: '#a9662f', box: '#d08a48', edge: '#ffe9a8' },
    tune: [0, -1, 2, 4, -1, 2, 5, -1, 4, -1, 2, 0, -1, 1, 2, -1],
    root: 220,
    parts: ['start', 'kolce', 'schodki', 'dziury', 'podwojne', 'murek', 'rytm'],
  },
  {
    name: 'Piwnica',
    look: { style: 'piwnica', glow: '#ff9d3c', spike: '#d9a35a', sky: '#1f4a4a', far: '#163636', floor: '#4b5a57', box: '#6e8f80', edge: '#c8f5d8' },
    tune: [0, 0, -1, 3, -1, 0, 5, -1, 3, 3, -1, 1, -1, 0, -1, 2],
    root: 174.6,
    parts: ['start', 'slupy', 'sprezyna', 'wyspy', 'tunel', 'skrzynki', 'sprezyny'],
  },
  {
    name: 'Neony',
    look: { style: 'neon', glow: '#ff3fc0', spike: '#ff4f9a', sky: '#3a0f52', far: '#260838', floor: '#24104a', box: '#b0268c', edge: '#5ff2ff' },
    tune: [4, -1, 2, -1, 5, 4, -1, 2, 7, -1, 5, -1, 4, 2, 0, -1],
    root: 246.9,
    parts: ['start', 'kula', 'podwojne', 'kulaMur', 'tunel', 'kule', 'rytm'],
  },
  {
    name: 'Do góry nogami',
    look: { style: 'kafle', glow: '#8fd0ff', spike: '#ffd21f', sky: '#1d3a7a', far: '#142a5c', floor: '#2f4f9e', box: '#4f86e8', edge: '#ffffff' },
    tune: [0, 2, 4, -1, 7, -1, 4, 2, 5, -1, 4, -1, 2, 1, -1, 0],
    root: 196,
    parts: ['start', 'sufit', 'podwojne', 'sufitDziury', 'rytm', 'portale'],
  },
  {
    name: 'Ostatnie zamówienie',
    look: { style: 'kurtyna', glow: '#ff6a2a', spike: '#d3dae2', sky: '#6b1a24', far: '#4a0f18', floor: '#7a2b18', box: '#e0592a', edge: '#ffd21f' },
    tune: [0, 0, 3, -1, 0, 5, -1, 3, 0, 0, 7, -1, 5, 3, 1, -1],
    root: 164.8,
    parts: ['start', 'wieza', 'kulaMur', 'sufit', 'wyspy', 'rytm', 'sprezyny'],
  },
]

/** Wysokość świata w kratkach. Sufit działa tylko między portalami. */
export const TALL = 8

export interface Track {
  map: GameMap
  length: number
  /** Kratki kolumnami, od podłogi w górę. */
  cells: string[]
  /** Kolumny, w których spada się w górę. */
  flipped: boolean[]
}

export function buildTrack(index: number, difficulty: number): Track {
  const map = MAPS[index]!
  const cells: string[] = []
  for (const name of map.parts) {
    const rows: string[] = PARTS[name]
    const width = Math.max(...rows.map((row) => row.length))
    const flip = rows.some((row) => row.includes('u'))
    for (let x = 0; x < width; x++) {
      const column = Array.from({ length: TALL }, (_, y) => {
        // Kawałki z sufitem liczy się od góry, a tylko ostatni wiersz to podłoga.
        const row = flip ? (y === 0 ? rows.length - 1 : TALL - 1 - y < rows.length - 1 ? TALL - 1 - y : -1) : rows.length - 1 - y
        let cell = rows[row]?.[x] ?? '.'
        if ('aA'.includes(cell)) cell = difficulty < 4 ? '.' : cell === 'a' ? '^' : 'v'
        if ('bB'.includes(cell)) cell = difficulty < 7 ? '.' : cell === 'b' ? '^' : 'v'
        return cell
      })
      const portal = rows.map((row) => row[x]).find((cell) => cell === 'u' || cell === 'd')
      cells.push(portal ? portal.repeat(TALL) : column.join(''))
    }
  }
  let up = false
  const flipped = cells.map((column) => {
    if (column[0] === 'u') up = true
    if (column[0] === 'd') up = false
    return up
  })
  return { map, length: cells.length, cells, flipped }
}
