// Drobne narzędzia do rysowania na płótnie. Nic tu nie dotyka DOM przy imporcie: pamięć podręczna zapełnia się przy pierwszym użyciu.

export type Plotno = CanvasRenderingContext2D
export type Punkt = readonly [x: number, y: number]

export const INK = '#17120e'
export const KROJ = '"Titan One"'
const PELNY = 2 * Math.PI

export const ogranicz = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const miedzy = (a: number, b: number, t: number) => a + (b - a) * t

const sciezki = new Map<string, Path2D>()
export function sciezka(d: string) {
  let gotowa = sciezki.get(d)
  if (!gotowa) sciezki.set(d, (gotowa = new Path2D(d)))
  return gotowa
}

/** Obrys tuszem o tej grubości, dla wszystkiego, co rysuje się dalej. */
export function tusz(g: Plotno, grubosc = 4.5) {
  g.strokeStyle = INK
  g.lineWidth = grubosc
}

/** Ścieżka SVG z wypełnieniem i bieżącym obrysem. */
export function figura(g: Plotno, d: string, kolor: string | null, obrys = true) {
  const p = sciezka(d)
  if (kolor) {
    g.fillStyle = kolor
    g.fill(p)
  }
  if (obrys) g.stroke(p)
}

export function elipsa(g: Plotno, x: number, y: number, rx: number, ry: number, kolor: string, obrys = true, obrot = 0) {
  g.beginPath()
  g.ellipse(x, y, rx, ry, obrot, 0, PELNY)
  g.fillStyle = kolor
  g.fill()
  if (obrys) g.stroke()
}

export const kolo = (g: Plotno, x: number, y: number, r: number, kolor: string, obrys = true) => elipsa(g, x, y, r, r, kolor, obrys)

/** Łamane jednym pociągnięciem. Każda to punkty po kolei: x, y, x, y… */
export function linie(g: Plotno, kolor: string, grubosc: number, lamane: number[][]) {
  g.strokeStyle = kolor
  g.lineWidth = grubosc
  g.beginPath()
  for (const l of lamane) {
    g.moveTo(l[0]!, l[1]!)
    for (let i = 2; i < l.length; i += 2) g.lineTo(l[i]!, l[i + 1]!)
  }
  g.stroke()
}

export function wielokat(g: Plotno, punkty: Punkt[], kolor: string) {
  g.beginPath()
  punkty.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fillStyle = kolor
  g.fill()
}

/** Pole obrazka w jednostkach rysunku. */
export type Pole = readonly [x: number, y: number, w: number, h: number]

const obrazki = new Map<string, HTMLCanvasElement>()
/** Maluje raz do pamięci, potem to jeden `drawImage` zamiast kilkunastu ścieżek. Duży wystarcza dla wózka tuż przed kamerą, mały dla dalekich. */
export function obrazek(g: Plotno, klucz: string, duzy: boolean, pole: Pole, maluj: (g: Plotno) => void) {
  const [x, y, w, h] = pole
  const pelny = klucz + (duzy ? ' duży' : ' mały')
  let gotowy = obrazki.get(pelny)
  if (!gotowy) {
    const skala = duzy ? 2.2 : 0.7
    gotowy = document.createElement('canvas')
    gotowy.width = w * skala
    gotowy.height = h * skala
    const p = gotowy.getContext('2d')!
    p.scale(skala, skala)
    p.translate(-x, -y)
    p.lineJoin = p.lineCap = 'round'
    tusz(p, 6)
    maluj(p)
    obrazki.set(pelny, gotowy)
  }
  g.drawImage(gotowy, x, y, w, h)
}
