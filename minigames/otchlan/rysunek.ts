import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { RISE_MS, SHUT_MS, metres, type Dive, type Game } from './logic.ts'

export interface Bubble {
  angle: number
  /** Odległość w głąb: 0 to szyba, 3 to dno. */
  z: number
  dir: 1 | -1
  size: number
}

interface Scene {
  game: Game
  dive: Dive
  /** performance.now(), tylko do ozdób. */
  time: number
  /** Droga w głąb tunelu, w pierścieniach. */
  travel: number
  bubbles: Bubble[]
  me: MinigamePlayer
  font: string
  calm: boolean
  shake: number
  flash: number
}

const INK = '#17120e'
const TAU = 2 * Math.PI
const RINGS = 11
const FAKE_MS = 480
/** Przy takim powiększeniu brzeg kufla jest już daleko za ekranem. */
export const RIM_GONE = 4

/** Kolor piwa na danej głębokości. */
const LAYERS: [number, [number, number, number]][] = [
  [0, [244, 158, 34]],
  [60, [158, 78, 22]],
  [140, [78, 38, 48]],
  [240, [34, 26, 74]],
  [400, [14, 10, 34]],
  [900, [4, 3, 10]],
]

const clamp = (x: number, from = 0, to = 1) => Math.min(to, Math.max(from, x))

function beer(depth: number, light = 1) {
  const found = LAYERS.findIndex(([from]) => from > depth)
  const i = found < 0 ? LAYERS.length - 1 : found
  const [a, top] = LAYERS[Math.max(0, i - 1)]!
  const [b, low] = LAYERS[i]!
  const t = clamp((depth - a) / (b - a || 1))
  return `rgb(${top.map((c, k) => Math.min(255, Math.round((c + (low[k]! - c) * t) * light))).join(' ')})`
}

const path = (d: string) => (typeof Path2D === 'undefined' ? undefined : new Path2D(d))
type Shape = [d: Path2D | undefined, fill?: string]
const KEY: Shape[] = [[path('M0-34A20 20 0 1 0 .1-34ZM0-22A8 8 0 1 1-.1-22Z'), '#ffc928']]
const TEETH = path('M0 6V46M0 30H14M0 44H12')
const PHOTO: Shape[] = [
  [path('M-32-38H32V38H-32Z'), '#fff'],
  [path('M-23-29H23V15H-23Z'), '#7fd6ff'],
  [path('M0-22A9 9 0 1 0 .1-22ZM-15 15Q-13-2 0-2T15 15Z'), '#5c6475'],
]
const HAND = path('M-9 38Q-25 20-23 8q8-4 14 6V-28q0-8 8-8t8 8V-2q18 0 20 12 0 16-8 28Z')

/** To, co mija się po drodze w dół, w kolejności głębokości. */
const THINGS: { name: string; key?: boolean; shapes: Shape[] }[] = [
  { name: 'klucze z 2019', key: true, shapes: KEY },
  { name: 'niewysłana wiadomość', shapes: [[path('M-38-25H38V25H-38Z'), '#fff'], [path('M-38-25L0 6 38-25')]] },
  { name: 'druga skarpetka', shapes: [[path('M-14-40H16V4L34 22Q38 40 18 40-2 38-14 14ZM-14-26H16'), '#ff3d8b']] },
  { name: '„oddzwonię za chwilę”', shapes: [[path('M0-34A34 34 0 1 0 .1-34Z'), '#fff'], [path('M0-18V0L13 9')]] },
  { name: 'ktoś, kogo znaliście', shapes: PHOTO },
  { name: 'plany od poniedziałku', shapes: [[path('M-27-38H27V38H-27Z'), '#fff'], [path('M-15-20H15M-15-4H15M-15 12H4')]] },
  { name: 'marzenie z podstawówki', shapes: [[path('M0-38L11-13 38-11 17 7 24 34 0 19-24 34-17 7-38-11-11-13Z'), '#ffc928']] },
  { name: 'to, co było między wami', shapes: [[path('M0 34Q-42 4-34-18-22-38 0-16 22-38 34-18 42 4 0 34ZM4-20L-6-4 6 4-3 18'), '#d92b12']] },
  { name: 'spokój', key: true, shapes: KEY },
  { name: 'ty, jakieś dziesięć lat temu', shapes: PHOTO },
]

/** Cała klatka. Zwraca powiększenie kufla, żeby blat pod spodem rósł razem z nim. Rozmiar bierze z elementu, więc pod sabotażami i po obrocie telefonu zgadza się sama. */
export function draw(pen: CanvasRenderingContext2D, scene: Scene) {
  const { canvas } = pen
  const density = Math.min(2, window.devicePixelRatio || 1)
  const W = canvas.clientWidth
  const H = canvas.clientHeight
  if (!W || !H) return 1
  if (canvas.width !== Math.round(W * density) || canvas.height !== Math.round(H * density)) {
    canvas.width = Math.round(W * density)
    canvas.height = Math.round(H * density)
  }
  const { game, time, shake } = scene
  const run = game.ms - game.since
  const back = game.phase === 'rise' ? 1 - clamp(run / RISE_MS) : 0
  const depth = game.phase === 'down' ? metres(run) : game.phase === 'shut' ? game.last : game.last * back ** 2
  const place = { W, H, x: W / 2, y: H * 0.46, far: Math.hypot(W, H) / 2 }

  pen.setTransform(density, 0, 0, density, 0, 0)
  pen.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
  pen.lineJoin = pen.lineCap = 'round'
  const cover = (fill: string | CanvasGradient) => {
    pen.fillStyle = fill
    pen.fillRect(-40, -40, W + 80, H + 80)
  }
  // Brzeg kufla odsuwa się, gdy gracz się zanurza, i wraca, gdy wypływa.
  const rim = game.phase === 'top' ? 1 : game.phase === 'down' ? 1 + clamp(run / 550) ** 2 * 3.2 : game.phase === 'rise' ? 1 + back ** 2 * 3.2 : 9
  const mugOut = rim < RIM_GONE
  pen.save()
  if (mugOut) {
    // Poza kuflem płótno jest przezroczyste i widać blat.
    pen.clearRect(-40, -40, W + 80, H + 80)
    pen.beginPath()
    pen.arc(place.x, place.y, mugRadius(place) * rim, 0, TAU)
    pen.clip()
  }
  cover(beer(depth))
  tunnel(pen, scene, place, depth)
  bubbles(pen, scene, place)
  pen.restore()
  if (game.phase === 'down' || game.phase === 'shut') {
    const warn = eye(pen, scene, place, game.phase === 'down' ? run : game.lastMs)
    if (game.phase === 'shut') cover(`rgb(0 0 0 / ${0.75 * clamp(1 - run / SHUT_MS)})`)
    else things(pen, scene, place, run)
    // Alarm: dwie płaskie czerwone ramy zaciskają się od brzegów ekranu.
    if (warn > 0) {
      for (const [size, alpha] of [[0.05, 0.3], [0.14, 0.3]] as const) {
        const inset = W * (size + 0.06 * warn)
        const frame = new Path2D()
        frame.rect(-40, -40, W + 80, H + 80)
        // Starszy Safari nie zna roundRect: wtedy czerwienieje cały ekran, a gra idzie dalej.
        frame.roundRect?.(inset, inset, W - 2 * inset, H - 2 * inset, W * 0.22)
        pen.fillStyle = `rgb(217 43 18 / ${alpha + 0.3 * warn})`
        pen.fill(frame, 'evenodd')
      }
    }
  }
  if (mugOut) mug(pen, scene, place, rim)
  if (scene.flash > 0.02) cover(`rgb(255 255 255 / ${scene.flash})`)
  return rim
}

interface Place {
  W: number
  H: number
  /** Środek kufla. */
  x: number
  y: number
  far: number
}

const mugRadius = ({ W, H }: Place) => Math.min(W * 0.385, H * 0.3)

function tunnel(pen: CanvasRenderingContext2D, { travel, time, calm }: Scene, { x, y, far }: Place, depth: number) {
  const sway = calm ? 0 : clamp(depth / 50)
  const shift = ((travel % 1) + 1) % 1
  for (let i = 0; i <= RINGS; i++) {
    const z = (RINGS - i + 1 - (1 - shift)) / RINGS
    const near = 1 - z
    const r = far * 1.25 * (1 / (near * 5 + 0.18) - 0.17)
    if (r < 4 || near < 0) continue
    const wobble = calm ? 0 : Math.sin(i * 2.4 + time / 900) * 0.03
    pen.beginPath()
    pen.ellipse(x + Math.sin(time / 1100 + near * 3) * 18 * near * sway, y + Math.cos(time / 1300 + near * 3) * 14 * near * sway, r * (1 + wobble), r * (1 - wobble), 0, 0, TAU)
    pen.fillStyle = beer(depth * (1 + near * 0.8) + near * 90, 1.18 - near * 0.75)
    pen.fill()
    pen.lineWidth = clamp(r / 45, 1, 7)
    pen.strokeStyle = 'rgb(23 18 14 / 0.55)'
    pen.stroke()
    // Światło z lewej góry: jasny łuk na każdym pierścieniu, ciemny po drugiej stronie.
    const cx = x + Math.sin(time / 1100 + near * 3) * 18 * near * sway
    const cy = y + Math.cos(time / 1300 + near * 3) * 14 * near * sway
    // W głębi pierścienie są tak ciasne, że światło by się zlało.
    if (r < far * 0.14) continue
    pen.lineWidth = clamp(r / 16, 1, 16)
    for (const [from, color] of [[3.4, 'rgb(255 233 168 / 0.2)'], [0.2, 'rgb(23 18 14 / 0.2)']] as const) {
      pen.beginPath()
      pen.arc(cx, cy, r * 0.93, from, from + 1.35)
      pen.strokeStyle = color
      pen.stroke()
    }
  }
}

function bubbles(pen: CanvasRenderingContext2D, scene: Scene, { x, y, far }: Place) {
  pen.lineWidth = 3
  pen.strokeStyle = INK
  for (const { angle, z, size } of scene.bubbles) {
    const r = far * (1 / (z * 2 + 0.4) - 0.35)
    if (r < 0) continue
    pen.beginPath()
    const bx = x + Math.cos(angle) * r
    const by = y + Math.sin(angle) * r
    const br = size * clamp(1.4 - z * 0.5, 0.3, 2)
    pen.arc(bx, by, br, 0, TAU)
    pen.fillStyle = '#ffd98a'
    pen.fill()
    pen.stroke()
    pen.beginPath()
    pen.arc(bx - br * 0.3, by - br * 0.3, br * 0.32, 0, TAU)
    pen.fillStyle = '#fff'
    pen.fill()
  }
}

/** Połowa szerokości oka: rośnie, im dłużej się patrzy. */
const eyeSize = ({ W, H }: Place, run: number) => Math.min(W * 0.46, H * 0.3) * (0.16 + 0.84 * clamp(run / 6500) ** 0.75)

/** Zwraca, jak blisko jest mrugnięcie: 0 spokój, 1 już. */
function eye(pen: CanvasRenderingContext2D, { game, dive, time, me }: Scene, place: Place, run: number): number {
  const er = eyeSize(place, run)
  const shut = game.phase === 'shut'
  const left = dive.blink - run
  const warn = !shut && left < dive.lead ? clamp(1 - left / dive.lead) : 0
  const alarm = !shut && left < dive.lead

  pen.save()
  pen.translate(place.x, place.y)
  if (shut) {
    const wide = er * 0.58
    const lid = new Path2D(`M${-er * 1.13} 0Q0 ${-wide * 2.5} ${er * 1.13} 0Q0 ${wide * 2.4} ${-er * 1.13} 0Z`)
    pen.lineWidth = clamp(er * 0.055, 3, 9)
    pen.strokeStyle = INK
    pen.fillStyle = '#7a3b6e'
    pen.fill(lid)
    pen.save()
    pen.clip(lid)
    pen.fillStyle = '#a2578f'
    pen.beginPath()
    pen.ellipse(-er * 0.25, -wide * 0.5, er * 0.8, wide * 0.7, -0.2, 0, TAU)
    pen.fill()
    pen.restore()
    pen.stroke(lid)
    pen.lineWidth = clamp(er * 0.08, 5, 13)
    pen.beginPath()
    pen.moveTo(-er * 1.02, er * 0.02)
    pen.quadraticCurveTo(0, er * 0.62, er * 1.02, er * 0.02)
    for (let i = -3; i <= 3; i++) {
      const u = i / 4
      const y = er * 0.3 * (1 - u * u)
      pen.moveTo(u * er, y)
      pen.lineTo(u * er * 1.14, y + er * 0.2)
    }
    pen.stroke()
    pen.restore()
    return 0
  }

  let open = clamp(run * 0.0022)
  if (alarm) open *= 0.82 - 0.25 * warn + Math.sin(time / 13) * 0.13
  let look = 0
  for (const at of dive.fakes) {
    const t = (run - at) / FAKE_MS
    if (t <= 0 || t >= 1) continue
    look = Math.sin(t * Math.PI) * (at % 2 ? 0.55 : -0.55)
    open *= 1 - 0.22 * Math.sin(t * Math.PI)
  }

  pen.fillStyle = alarm ? 'rgb(255 59 31 / 0.2)' : 'rgb(255 201 40 / 0.12)'
  for (const size of [1.75, 1.4]) {
    pen.beginPath()
    pen.ellipse(0, 0, er * size, er * size * 0.8, 0, 0, TAU)
    pen.fill()
  }

  const h = er * 0.72 * open
  const almond = new Path2D(`M${-er} 0Q0 ${-h * 2} ${er} 0Q0 ${h * 2} ${-er} 0Z`)
  // Powieka trzyma kształt, gdy oko się przymyka, więc widać, że mruga.
  const wide = er * 0.72 * Math.max(open, clamp(run * 0.0022) * 0.8)
  const lid = new Path2D(`M${-er * 1.13} 0Q0 ${-wide * 2.5} ${er * 1.13} 0Q0 ${wide * 2.4} ${-er * 1.13} 0Z`)
  const edge = clamp(er * 0.055, 3, 9)
  lashes(pen, er, wide * 1.22, edge * 1.3)
  pen.lineWidth = edge
  pen.strokeStyle = INK
  pen.fillStyle = alarm ? '#a81f3a' : '#7a3b6e'
  pen.fill(lid)
  pen.save()
  pen.clip(lid)
  pen.fillStyle = alarm ? '#d4405a' : '#a2578f'
  pen.beginPath()
  pen.ellipse(-er * 0.3, -wide * 0.55, er * 0.75, wide * 0.55, -0.25, 0, TAU)
  pen.fill()
  pen.restore()
  pen.stroke(lid)
  pen.fillStyle = alarm ? '#ffd2c4' : '#fffaf0'
  pen.fill(almond)
  pen.save()
  pen.clip(almond)
  // Cień powieki u góry i po prawej
  pen.fillStyle = 'rgb(67 40 107 / 0.25)'
  pen.beginPath()
  pen.rect(-er, -er, er * 2, er * 2)
  pen.ellipse(-er * 0.08, h * 0.22, er * 0.95, h * 1.02, 0, 0, TAU, true)
  pen.fill()
  pen.strokeStyle = '#d92b12'
  pen.lineWidth = er * 0.018 + warn * 2
  pen.beginPath()
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1
    const y = (i - 4.5) * er * 0.09
    pen.moveTo(side * er, y * 0.4)
    pen.quadraticCurveTo(side * er * 0.75, y * 1.6, side * er * (0.62 - warn * 0.12), y + Math.sin(i * 9) * er * 0.07)
  }
  pen.stroke()

  pen.translate(look * er, 0)
  const iris = er * 0.44
  const disc = (r: number, fill: string, dy = 0) => {
    pen.beginPath()
    pen.arc(0, dy, r, 0, TAU)
    pen.fillStyle = fill
    pen.fill()
  }
  disc(iris + er * 0.03, INK)
  disc(iris, alarm ? '#d92b12' : '#ec8d14')
  pen.save()
  pen.clip()
  pen.translate(-iris * 0.2, -iris * 0.16)
  disc(iris * 0.98, alarm ? '#ff6a3c' : '#ffb32e')
  pen.restore()
  pen.strokeStyle = alarm ? '#a81908' : '#a85a10'
  pen.lineWidth = er * 0.02
  pen.beginPath()
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + time / 6000
    pen.moveTo(Math.cos(a) * iris * 0.55, Math.sin(a) * iris * 0.55)
    pen.lineTo(Math.cos(a) * iris * 0.92, Math.sin(a) * iris * 0.92)
  }
  pen.stroke()
  const pupil = iris * (alarm ? 0.34 : 0.56 + Math.sin(time / 700) * 0.04)
  disc(pupil, '#050308')
  // W źrenicy odbija się patrzący gracz, w swoim kolorze.
  const seen = clamp((run - 1500) / 1500)
  if (seen > 0 && !alarm) {
    pen.globalAlpha = seen * 0.75
    disc(pupil * 0.3, me.bg, -pupil * 0.12)
    pen.beginPath()
    pen.ellipse(0, pupil * 0.68, pupil * 0.55, pupil * 0.45, 0, Math.PI, TAU)
    pen.fill()
    pen.lineWidth = pupil * 0.04
    pen.strokeStyle = 'rgb(255 255 255 / 0.5)'
    pen.stroke()
    pen.globalAlpha = 1
  }
  pen.beginPath()
  pen.arc(-iris * 0.32, -iris * 0.36, iris * 0.17, 0, TAU)
  pen.fillStyle = '#fff'
  pen.fill()
  pen.restore()

  pen.strokeStyle = INK
  pen.lineWidth = edge
  pen.stroke(almond)
  pen.restore()
  return alarm ? Math.max(0.01, warn) : 0
}

/** Rzęsy wyrastają spod powieki, dlatego rysują się przed nią. */
function lashes(pen: CanvasRenderingContext2D, er: number, h: number, width: number) {
  pen.strokeStyle = INK
  pen.lineWidth = width
  pen.beginPath()
  for (let i = -3; i <= 3; i++) {
    const u = i / 4
    const y = -h * (1 - u * u)
    pen.moveTo(u * er, y * 0.9)
    pen.lineTo(u * er * 1.2, y - er * 0.17 * (1 - Math.abs(u) * 0.4))
  }
  pen.stroke()
}

function things(pen: CanvasRenderingContext2D, { time, font }: Scene, place: Place, run: number) {
  const { W, H, x, y } = place
  THINGS.forEach(({ name, key, shapes }, i) => {
    const t = (run / 1000 - (0.45 + i * 0.62)) / 1.45
    if (t <= 0 || t >= 1) return
    const s = 0.18 + t * t * 1.3
    const above = i % 2 === 1
    // Na przemian nad okiem i pod nim, żeby nie zasłaniało ani oka, ani podpisu.
    const gap = eyeSize(place, run) * 0.72 + 34 + t * 70
    const px = x + (i % 4 < 2 ? 1 : -1) * W * (0.1 + t * 0.2)
    const py = clamp(y + (above ? -gap - 56 * s : gap + 30 * s), 100, H - 170 - 56 * s)
    pen.save()
    pen.globalAlpha = clamp(t * 6) * clamp((1 - t) * 4)
    pen.translate(px, py)
    pen.save()
    pen.rotate(Math.sin(time / 500 + i) * 0.25 + t)
    pen.scale(s, s)
    if (key && TEETH) {
      pen.lineWidth = 15
      pen.strokeStyle = INK
      pen.stroke(TEETH)
      pen.lineWidth = 7
      pen.strokeStyle = '#ffc928'
      pen.stroke(TEETH)
    }
    pen.lineWidth = 5
    pen.strokeStyle = INK
    for (const [shape, fill] of shapes) {
      if (fill) {
        pen.fillStyle = fill
        pen.fill(shape!)
        pen.save()
        pen.clip(shape!)
        pen.fillStyle = 'rgb(23 18 14 / 0.17)'
        pen.beginPath()
        pen.rect(-60, -60, 120, 120)
        pen.ellipse(-14, -12, 40, 46, 0, 0, TAU, true)
        pen.fill()
        pen.restore()
      }
      pen.stroke(shape!)
    }
    pen.restore()
    pen.font = `${Math.round(14 + s * 3)}px ${font}`
    pen.textAlign = 'center'
    pen.lineWidth = 5
    pen.strokeStyle = INK
    pen.fillStyle = '#fff'
    const half = pen.measureText(name).width / 2 + 10
    const dx = clamp(px, half, Math.max(half, W - half)) - px
    pen.strokeText(name, dx, 56 * s + 14)
    pen.fillText(name, dx, 56 * s + 14)
    pen.restore()
  })
}

const FOAM = Array.from({ length: 26 }, (_, i) => ({ angle: (i / 26) * TAU, size: 0.8 + ((i * 7) % 10) * 0.04 }))

/** Kufel z góry: cień na blacie, ucho, szkło, piana i podpowiedź z palcem. */
function mug(pen: CanvasRenderingContext2D, { game, time, calm }: Scene, { W, H, x, y }: Place, rim: number) {
  const r = mugRadius({ W, H, x, y, far: 0 }) * rim
  pen.save()
  pen.translate(x, y)
  // Cień po prawej, światło pada z lewej góry. Środek zostaje pusty, tam jest już piwo.
  pen.save()
  pen.beginPath()
  pen.rect(-W, -H, W * 2, H * 2)
  pen.arc(0, 0, r * 1.1, 0, TAU, true)
  pen.clip()
  const ear = new Path2D(`M${r * 0.95} ${-r * 0.36}C${r * 1.62} ${-r * 0.4} ${r * 1.62} ${r * 0.4} ${r * 0.95} ${r * 0.36}`)
  pen.fillStyle = pen.strokeStyle = 'rgb(23 18 14 / 0.28)'
  pen.beginPath()
  pen.arc(r * 0.08, r * 0.11, r * 1.17, 0, TAU)
  pen.fill()
  pen.save()
  pen.rotate(0.86)
  for (const [width, color] of [[0.2 * r + 10, INK], [0.2 * r, '#d3dae2']] as const) {
    pen.lineWidth = width
    pen.strokeStyle = color
    pen.stroke(ear)
  }
  pen.lineWidth = r * 0.06
  pen.strokeStyle = '#929daa'
  pen.translate(-r * 0.035, r * 0.035)
  pen.stroke(ear)
  pen.restore()
  pen.restore()

  const circle = (width: number, stroke: string, from = 0, to = TAU, at = 1.07) => {
    pen.beginPath()
    pen.arc(0, 0, r * at, from, to)
    pen.lineWidth = width
    pen.strokeStyle = stroke
    pen.stroke()
  }
  circle(r * 0.15 + 10, INK)
  circle(r * 0.15, '#d3dae2')
  pen.lineCap = 'butt'
  circle(r * 0.07, '#929daa', -0.7, 2.3, 1.11)
  pen.lineCap = 'round'
  circle(r * 0.045, '#fff', 3.5, 4.5)
  circle(r * 0.045, '#fff', 4.68, 4.74)

  const turn = calm ? 0 : time / 8700
  // Trzy przejścia po całej pianie: kontur, cień, światło przesunięte w lewo do góry.
  for (const [fill, grow, shift] of [[INK, 5, 0], ['#e6d6bd', 0, 0], ['#fffaf0', -r * 0.018, -r * 0.022]] as const) {
    pen.fillStyle = fill
    pen.beginPath()
    for (const { angle, size } of FOAM) {
      const fx = Math.cos(angle + turn) * r * 0.9 + shift
      const fy = Math.sin(angle + turn) * r * 0.9 + shift
      const fr = r * 0.125 * size + grow
      pen.moveTo(fx + fr, fy)
      pen.arc(fx, fy, fr, 0, TAU)
    }
    pen.fill()
  }

  if (game.phase === 'top' && game.overAt === null && HAND) {
    const pulse = calm ? 0.4 : (time / 1500) % 1
    pen.globalAlpha = 1 - pulse
    pen.lineWidth = 7
    pen.strokeStyle = '#fff'
    pen.beginPath()
    pen.arc(0, 0, r * (0.15 + pulse * 0.5), 0, TAU)
    pen.stroke()
    pen.globalAlpha = 1
    pen.translate(0, calm ? 0 : Math.sin(time / 260) * 6)
    pen.scale(1.5, 1.5)
    pen.lineWidth = 5
    pen.strokeStyle = INK
    pen.fillStyle = '#fff'
    pen.fill(HAND)
    pen.stroke(HAND)
  }
  pen.restore()
}
