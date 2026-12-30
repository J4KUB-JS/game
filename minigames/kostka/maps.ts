// Mapy układane ręcznie z kawałków. Każdy kawałek zaczyna się i kończy na podłodze,
// więc można je dowolnie łączyć. Ostatni wiersz to poziom podłogi.
//
//   #  skrzynia: na jedną kostka wjeżdża sama, o dwie, jedna na drugiej, się rozbija
//   ^  kolec, a i b to kolce dopiero od trudności 3 i 6
//   v  kolec z góry, A i B jak wyżej
//   _  dziura w podłodze
//   p  sprężyna: wybija sama, wysoko
//   o  kula: stuknij w locie, żeby skoczyć jeszcze raz
//   u  portal: odtąd spada się w górę, d: z powrotem na podłogę

const PARTS = {
  start: ['...........^.........^........'],
  kolce: ['......^........a^........^^b......'],
  rytm: ['......^......^......^......a......^.......'],
  podwojne: ['......^^........^^........^^.......'],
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
  slupy: ['......__###___###__###___..........'],
  wyspy: [
    '...........###....###.................',
    '......__###____###____###__...........',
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
    '.......______.........______.......',
  ],
  kule: [
    '.........o...o....................',
    '..................................',
    '......___________.........^^......',
  ],
  kulaMur: [
    '........o......................',
    '......^^^^^^.####........^.....',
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
  potrojne: ['......b^^.......^^.......^^b.......'],
  slupki: ['......__#___#___#__........'],
  zwisy: [
    '..........vv.........vv..........',
    '.................................',
    '......^........^^.......^........',
  ],
  portale: [
    '....u.......v......d..........u..........v.....d.........',
    '....u..............d..........u................d.........',
    '..........................a..............................',
  ],
} satisfies Record<string, string[]>

export type Part = keyof typeof PARTS

export type Style = 'zachod' | 'piwnica' | 'neon' | 'chmury' | 'pieklo'
export interface GameMap {
  name: string
  /** Wygląd: motyw rysunków, niebo od góry do podłogi, łuna, jasna krawędź i to, co chlupie w dziurach. */
  look: { style: Style; sky: string[]; glow: string; edge: string; liquid: string }
  /** Melodia: krok w skali dla każdej szesnastki, -1 to cisza. */
  tune: number[]
  root: number
  parts: Part[]
}

export const MAPS: GameMap[] = [
  {
    name: 'Kontuar',
    look: { style: 'zachod', sky: ['#40206e', '#b23c7e', '#ff8b54', '#ffd98a'], glow: '#fff0a8', edge: '#fff0c4', liquid: '#ffab1f' },
    tune: [0, -1, 2, 4, -1, 2, 5, -1, 4, -1, 2, 0, -1, 1, 2, -1],
    root: 220,
    parts: ['start', 'kolce', 'schodki', 'dziury', 'potrojne', 'murek', 'rytm', 'podwojne'],
  },
  {
    name: 'Piwnica',
    look: { style: 'piwnica', sky: ['#0b2830', '#17544f', '#4aa585', '#c4efa0'], glow: '#eaffb0', edge: '#c8ffb8', liquid: '#f2a71b' },
    tune: [0, 0, -1, 3, -1, 0, 5, -1, 3, 3, -1, 1, -1, 0, -1, 2],
    root: 174.6,
    parts: ['start', 'slupy', 'sprezyna', 'wyspy', 'tunel', 'slupki', 'skrzynki', 'sprezyny'],
  },
  {
    name: 'Neony',
    look: { style: 'neon', sky: ['#0b0530', '#3a0f78', '#b52aa8', '#ff8ac4'], glow: '#ff3fc0', edge: '#4ff0ff', liquid: '#ff3fa8' },
    tune: [4, -1, 2, -1, 5, 4, -1, 2, 7, -1, 5, -1, 4, 2, 0, -1],
    root: 246.9,
    parts: ['start', 'kula', 'potrojne', 'kulaMur', 'zwisy', 'tunel', 'kule', 'rytm'],
  },
  {
    name: 'Do góry nogami',
    look: { style: 'chmury', sky: ['#3f9cf5', '#7cc8ff', '#bfe8ff', '#fff4dc'], glow: '#ffffff', edge: '#ffffff', liquid: '#ffb32e' },
    tune: [0, 2, 4, -1, 7, -1, 4, 2, 5, -1, 4, -1, 2, 1, -1, 0],
    root: 196,
    parts: ['start', 'sufit', 'potrojne', 'sufitDziury', 'slupki', 'portale'],
  },
  {
    name: 'Ostatnie zamówienie',
    look: { style: 'pieklo', sky: ['#1c0616', '#651022', '#dc3f1e', '#ffb542'], glow: '#ffd24a', edge: '#ffd06a', liquid: '#ff5a14' },
    tune: [0, 0, 3, -1, 0, 5, -1, 3, 0, 0, 7, -1, 5, 3, 1, -1],
    root: 164.8,
    parts: ['start', 'wieza', 'kulaMur', 'sufit', 'wyspy', 'potrojne', 'slupki', 'sprezyny'],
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
    const full = Math.max(...rows.map((row) => row.length))
    // Im trudniej, tym mniej pustej drogi na oddech między kawałkami.
    const used = Math.max(...rows.map((row) => row.replace(/\.+$/, '').length))
    const width = Math.max(used + 4, full - (difficulty < 3 ? 2 : difficulty < 6 ? 4 : 5))
    const flip = rows.some((row) => row.includes('u'))
    for (let x = 0; x < width; x++) {
      const column = Array.from({ length: TALL }, (_, y) => {
        // Kawałki z sufitem liczy się od góry, a tylko ostatni wiersz to podłoga.
        const row = flip ? (y === 0 ? rows.length - 1 : TALL - 1 - y < rows.length - 1 ? TALL - 1 - y : -1) : rows.length - 1 - y
        let cell = rows[row]?.[x] ?? '.'
        if ('aA'.includes(cell)) cell = difficulty < 3 ? '.' : cell === 'a' ? '^' : 'v'
        if ('bB'.includes(cell)) cell = difficulty < 6 ? '.' : cell === 'b' ? '^' : 'v'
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
