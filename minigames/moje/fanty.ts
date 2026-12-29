// Siedem żywych fantów. Każdy stoi stopami w zerze i mieści się w polu 60×64.

import { INK, elipsa, figura, kolo, linie, obrazek, tusz, wielokat, type Plotno } from '../wozkowisko/pedzel.ts'

const ZLOTO = '#ffc928'

function oczy(g: Plotno, y: number, rozstaw = 7, r = 5.5) {
  for (const s of [-1, 1]) {
    kolo(g, s * rozstaw, y, r, '#fff')
    kolo(g, s * rozstaw + 1.5, y + 0.5, r * 0.45, INK, false)
  }
}
const nogi = (g: Plotno, x: number, od: number, kolor = INK) => linie(g, kolor, 4, [[-x, od, -x, -1, -x - 5, -1], [x, od, x, -1, x + 5, -1]])

const RYSUNKI: ((g: Plotno) => void)[] = [
  // Kaczka Prezes, w krawacie i cylindrze
  (g) => {
    figura(g, 'M-24-20Q-28-4-8-3H10Q26-4 24-20 18-14 8-16-8-26-24-20Z', ZLOTO)
    kolo(g, 4, -30, 14, ZLOTO)
    figura(g, 'M15-31L30-28 16-22Z', '#ff7a1a')
    kolo(g, 9, -33, 4, '#fff')
    kolo(g, 10, -33, 2, INK, false)
    figura(g, 'M-8-42H16M-4-42V-56H12V-42Z', '#3a3140')
    figura(g, 'M-1-17L5-17 4-13 7-4 2-1-3-4 0-13Z', '#d92b12')
  },
  // Kebab Zbyszek
  (g) => {
    nogi(g, 7, -10)
    figura(g, 'M-17-42Q0-50 17-42L10-8Q0-3-10-8Z', '#e9b872')
    figura(g, 'M-19-40Q-22-50-12-50-8-58 0-53 9-59 13-50 22-50 19-40 10-34 0-38-10-34-19-40Z', '#5dbb46')
    kolo(g, -7, -47, 5, '#d92b12')
    kolo(g, 8, -46, 5, '#d92b12')
    figura(g, 'M-14-26L12-14', null)
    oczy(g, -29, 6, 5)
    figura(g, 'M-7-19Q0-13 7-19Q3-22 0-19-3-22-7-19Z', '#4a2a18')
  },
  // Krasnal Mirek w okularach przeciwsłonecznych
  (g) => {
    figura(g, 'M-15-24H15L18-3H-18Z', '#1f3bff')
    kolo(g, 0, -28, 13, '#ffcfa3')
    figura(g, 'M-14-27Q-16-6 0-5 16-6 14-27 0-18-14-27Z', '#fff')
    figura(g, 'M-16-33Q0-40 16-33L3-62Z', '#e0182d')
    figura(g, 'M-14-32H14L11-24H3L0-28-3-24H-11Z', INK, false)
    linie(g, '#fff', 2, [[-9, -30, -6, -27], [5, -30, 8, -27]])
    figura(g, 'M-5-16Q0-12 5-16', null)
  },
  // Karp Halina z czerwoną szminką
  (g) => {
    figura(g, 'M-4-8L-18 0-10-14ZM4-8L18 0 10-14Z', '#ff9a2e')
    figura(g, 'M0-60Q20-46 18-26 16-6 0-6-16-6-18-26-20-46 0-60Z', '#6fae9b')
    figura(g, 'M-17-32Q-30-34-28-20-22-22-16-22ZM17-32Q30-34 28-20 22-22 16-22Z', '#ff9a2e')
    figura(g, 'M-10-14Q0-20 10-14Q0-8-10-14Z', '#cfe8dd', false)
    oczy(g, -39, 8, 6)
    figura(g, 'M-11-26Q-5-33 0-29 5-33 11-26 0-16-11-26Z', '#ff2f5e')
    figura(g, 'M-7-26Q0-23 7-26', null)
    linie(g, INK, 2.5, [[-14, -45, -18, -49], [14, -45, 18, -49]])
  },
  // Toster Grażyna z lokami z tostów
  (g) => {
    nogi(g, 12, -8)
    for (const x of [-9, 9]) figura(g, `M${x - 8}-38V-54Q${x - 9}-61 ${x}-61 ${x + 9}-61 ${x + 8}-54V-38Z`, '#e0a052')
    figura(g, 'M-24-34Q-24-42-16-42H16Q24-42 24-34V-14Q24-7 17-7H-17Q-24-7-24-14Z', '#ff7fb5')
    figura(g, 'M-18-36H-8', null)
    oczy(g, -27, 8, 6)
    figura(g, 'M-9-17Q0-8 9-17Z', '#7a1430')
    linie(g, INK, 5, [[24, -28, 30, -28]])
  },
  // Kula Disco
  (g) => {
    nogi(g, 8, -10)
    kolo(g, 0, -33, 25, '#b9c6ff')
    g.save()
    g.beginPath()
    g.arc(0, -33, 23, 0, 7)
    g.clip()
    const kolory = ['#ff7fd1', '#8ff0ff', '#fff', '#c9a7ff', '#ffe66b']
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      g.fillStyle = kolory[(x * 2 + y * 3) % 5]!
      g.fillRect(-24 + x * 8.2, -57 + y * 8.2, 7, 7)
    }
    g.restore()
    figura(g, 'M-19-40H19L16-29H3L0-34-3-29H-16Z', INK, false)
    linie(g, '#fff', 2.5, [[-12, -37, -8, -32], [7, -37, 11, -32]])
    figura(g, 'M-8-22Q0-14 8-22', null)
  },
  // Złoty Gołąb w koronie
  (g) => {
    nogi(g, 6, -8, '#c96a00')
    figura(g, 'M-20-30Q-24-6 2-6 26-8 22-30L34-36 20-40Q14-24 0-26Z', '#ffb300')
    figura(g, 'M-18-22Q-14-46 0-48 16-46 15-28 14-10-2-10-16-10-18-22Z', ZLOTO)
    figura(g, 'M-14-22Q-4-12 8-20 4-32-6-30Z', '#ffe27a')
    oczy(g, -37, 7, 5.5)
    figura(g, 'M-5-31H5L0-23Z', '#ff7a1a')
    wielokat(g, [[-13, -47], [-15, -62], [-6, -54], [0, -65], [6, -54], [15, -62], [13, -47]], '#fff2a8')
    kolo(g, 0, -51, 3, '#e0182d', false)
  },
]

/** Fant stojący w (0, 0). Żywy: buja się, a przy upadku się rozpłaszcza. */
export function fant(g: Plotno, typ: number, zegar: number, n: number, skala = 1, zgniot = 0) {
  const takt = zegar * (typ === 5 ? 9 : 6) + n * 1.7
  g.save()
  g.scale(skala * (1 + zgniot + Math.sin(takt * 2) * 0.03), skala * (1 - zgniot - Math.sin(takt * 2) * 0.03))
  g.rotate(Math.sin(takt) * 0.1)
  obrazek(g, `moje fant ${typ}`, false, [-38, -70, 76, 76], (p) => {
    p.lineJoin = p.lineCap = 'round'
    tusz(p, 4)
    RYSUNKI[typ]!(p)
  })
  g.restore()
}
