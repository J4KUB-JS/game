import { seededRandom } from '../../src/shared/random.ts'

// Obrazki rysowane raz, przy starcie i zmianie rozmiaru ekranu. W każdej klatce są już tylko przesuwane.

export const INK = '#17120e'
export const LIGHT = '#ffe9a8'
export const YELLOW = '#ffc928'
export const DISPLAY = `'Gra L', 'Titan One', sans-serif`
/** Tyle pikseli rysunku przypada na metr trasy. */
export const M = 40

type Ctx = CanvasRenderingContext2D
export interface Picture {
  image: HTMLCanvasElement
  width: number
  height: number
  /** Punkt, którym obrazek stoi na ziemi. */
  x: number
  y: number
}

function picture(width: number, height: number, x: number, y: number, density: number, paint: (ctx: Ctx) => void): Picture {
  const image = document.createElement('canvas')
  image.width = Math.round(width * density)
  image.height = Math.round(height * density)
  const ctx = image.getContext('2d')!
  ctx.scale(density, density)
  ctx.lineJoin = ctx.lineCap = 'round'
  paint(ctx)
  return { image, width, height, x, y }
}

function shape(ctx: Ctx, path: string, fill: string | null, line = 0, color = INK) {
  const path2d = new Path2D(path)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill(path2d)
  }
  if (line) {
    ctx.lineWidth = line
    ctx.strokeStyle = color
    ctx.stroke(path2d)
  }
}
function dot(ctx: Ctx, x: number, y: number, radius: number, fill: string, line = 0) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, 7)
  ctx.fillStyle = fill
  ctx.fill()
  if (line) {
    ctx.lineWidth = line
    ctx.strokeStyle = INK
    ctx.stroke()
  }
}
function glow(ctx: Ctx, x: number, y: number, radius: number, alpha: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, `rgba(255, 233, 168, ${alpha})`)
  light.addColorStop(1, 'rgba(255, 233, 168, 0)')
  ctx.fillStyle = light
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

/** Szerokość powtarzalnego kafla planu i jego wysokość nad linią, od której plan jest jednolity. */
export const TILE = 960
export const RISE = 230

export interface Plan {
  /** Kafel powtórzony na szerokość ekranu, z jednolitym kolorem aż do dołu. */
  strip: Picture
  /** Jaka część ruchu kamery przesuwa ten plan. */
  speed: number
  /** Dolna krawędź kafla jako część wysokości ekranu. */
  base: number
}

/** Wzgórze, które na końcu kafla spotyka się ze swoim początkiem. */
const wave = (x: number, mid: number, a: number, b: number, shift: number) => {
  const at = (x / TILE) * 2 * Math.PI
  return RISE - mid - Math.sin(at * 2 + shift) * a - Math.sin(at * 5 + shift * 2) * b
}
function hill(ctx: Ctx, line: (x: number) => number, color: string, rim: string) {
  ctx.beginPath()
  ctx.moveTo(-10, RISE + 4)
  for (let x = -10; x <= TILE + 10; x += 6) ctx.lineTo(x, line(x))
  ctx.lineTo(TILE + 10, RISE + 4)
  ctx.fillStyle = color
  ctx.fill()
  ctx.beginPath()
  for (let x = -10; x <= TILE + 10; x += 6) ctx.lineTo(x, line(x) + 3)
  ctx.lineWidth = 6
  ctx.strokeStyle = rim
  ctx.stroke()
}

function city(ctx: Ctx) {
  const random = seededRandom(11)
  for (const [color, tall, step] of [['#3d3a8f', 150, 46], ['#2d2a74', 96, 38]] as const)
    for (let x = 4; x < TILE - 50; x += step + random() * 14) {
      const width = 28 + Math.floor(random() * 3) * 9
      const top = RISE - tall * (0.45 + random() * 0.55) - 30
      const roof = random()
      ctx.fillStyle = color
      ctx.fillRect(x, top, width, RISE)
      if (roof < 0.3) shape(ctx, `M${x - 2} ${top}l${width / 2 + 2}-16 ${width / 2 + 2} 16z`, color)
      else if (roof < 0.5) ctx.fillRect(x + width / 2 - 1.5, top - 20, 3, 20)
      for (let wy = top + 9; wy < RISE - 40; wy += 13)
        for (let wx = x + 6; wx < x + width - 7; wx += 9)
          if (random() < 0.3) {
            ctx.fillStyle = random() < 0.75 ? '#ffc95a' : '#8e86dc'
            ctx.fillRect(wx, wy, 4.5, 7)
          }
    }
  hill(ctx, (x) => wave(x, 44, 12, 5, 1), '#2b2f74', '#373d8a')
}

function pine(ctx: Ctx, x: number, y: number, size: number, dark: string, light: string) {
  const s = size
  ctx.fillStyle = INK
  ctx.fillRect(x - s * 0.05, y - s * 0.16, s * 0.1, s * 0.2)
  shape(ctx, `M${x} ${y - s}l${s * 0.24} ${s * 0.36}h${-s * 0.1}l${s * 0.17} ${s * 0.5}h${-s * 0.62}l${s * 0.17} ${-s * 0.5}h${-s * 0.1}z`, dark)
  shape(ctx, `M${x} ${y - s}l${-s * 0.24} ${s * 0.36}h${s * 0.1}l${-s * 0.17} ${s * 0.5}h${s * 0.18}z`, light)
}
function cottage(ctx: Ctx, x: number, y: number) {
  glow(ctx, x + 14, y - 8, 34, 0.3)
  shape(ctx, `M${x} ${y + 8}v-24h36v24z`, '#22275f')
  shape(ctx, `M${x - 5} ${y - 15}l23-17 23 17z`, '#5a3a7e')
  shape(ctx, `M${x + 6} ${y - 10}h8v9h-8zM${x + 21} ${y - 10}h8v9h-8z`, YELLOW)
}

function fields(ctx: Ctx) {
  const random = seededRandom(5)
  const line = (x: number) => wave(x, 78, 26, 9, 2.4)
  for (let x = 20; x < TILE - 20; x += 24 + random() * 70) pine(ctx, x, line(x) + 5, 26 + random() * 22, '#223d72', '#2b4c86')
  hill(ctx, line, '#2a4a82', '#36609a')
  for (const x of [150, 470, 800]) cottage(ctx, x, line(x + 18))
}

function woods(ctx: Ctx) {
  const random = seededRandom(23)
  const line = (x: number) => wave(x, 52, 24, 8, 4.2)
  for (let x = 24; x < TILE - 24; x += 18 + random() * 62) pine(ctx, x, line(x) + 7, 44 + random() * 38, '#18454f', '#1f5a62')
  hill(ctx, line, '#1f5a5e', '#2b7270')
}

function sky(width: number, height: number, density: number): Picture {
  return picture(width, height, 0, 0, density, (ctx) => {
    ctx.fillStyle = '#262260'
    ctx.fillRect(0, 0, width, height)
    // Szerokie, płaskie pasy łuny nad miastem.
    for (const [y, color] of [[0.2, '#2e2a72'], [0.33, '#3b3488'], [0.43, '#51409c']] as const) {
      ctx.beginPath()
      ctx.ellipse(width * 0.55, height * (y + 0.6), width * 1.5, height * 0.6, 0, 0, 7)
      ctx.fillStyle = color
      ctx.fill()
    }
    const random = seededRandom(3)
    for (let i = 0; i < 46; i++) {
      ctx.globalAlpha = 0.35 + random() * 0.6
      dot(ctx, random() * width, random() * height * 0.36, 0.7 + random() * 1.1, '#fff')
    }
    ctx.globalAlpha = 1
    const x = width * 0.8
    const y = height * 0.13
    glow(ctx, x, y, 92, 0.42)
    dot(ctx, x, y, 29, '#ffd977', 0)
    dot(ctx, x - 4, y - 3, 25, '#fff0bd', 0)
    for (const [dx, dy, r] of [[-11, 4, 5], [7, -9, 4], [6, 10, 6], [-6, -13, 2.5]] as const) dot(ctx, x + dx, y + dy, r, '#ffdf8e')
  })
}

const TEETH = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * 2 * Math.PI
  const radius = i % 2 ? 15.5 : 19
  return `${i ? 'L' : 'M'}${(22 + radius * Math.cos(angle)).toFixed(1)} ${(22 + radius * Math.sin(angle)).toFixed(1)}`
}).join('')

export type Prop = 'lamp' | 'fence' | 'bush' | 'pine' | 'arrow' | 'crates'

/** Wszystkie obrazki gry dla danego rozmiaru ekranu. */
export function paintAll(width: number, height: number, density: number) {
  const props: Record<Prop, Picture> = {
    lamp: picture(190, 230, 80, 222, density, (ctx) => {
      // Snop światła jest płaski, tylko klosz ma łunę.
      const beam = ctx.createLinearGradient(0, 40, 0, 222)
      beam.addColorStop(0, 'rgba(255, 233, 168, 0.5)')
      beam.addColorStop(1, 'rgba(255, 233, 168, 0.06)')
      ctx.fillStyle = beam
      ctx.fill(new Path2D('M108 42h24l54 180H54z'))
      glow(ctx, 120, 38, 40, 0.7)
      shape(ctx, 'M80 222V46q0-24 24-24h12', null, 11)
      shape(ctx, 'M80 220V46q0-24 24-24h12', null, 4.5, '#7f8bb8')
      shape(ctx, 'M72 224v-16h16v16z', '#5d6794', 3.5)
      shape(ctx, 'M108 36a12 9 0 0 0 24 0z', '#fff6d2', 3)
      shape(ctx, 'M102 36q2-18 18-18t18 18z', '#3d4a86', 4)
      shape(ctx, 'M109 29q3-6 9-6', null, 3, '#8d9ad2')
    }),
    fence: picture(150, 52, 6, 48, density, (ctx) => {
      shape(ctx, 'M4 20h142v7H4zM4 35h142v7H4z', '#8a5a9a', 3)
      for (let x = 6; x < 146; x += 27) {
        shape(ctx, `M${x} 50V12l7-8 7 8v38z`, '#a873b0', 3)
        shape(ctx, `M${x + 10} 48V11l3 3v34z`, '#7c4f8c')
      }
    }),
    bush: picture(80, 50, 40, 44, density, (ctx) => {
      shape(ctx, 'M8 48a14 14 0 0 1 5-25 17 17 0 0 1 28-13 17 17 0 0 1 26 13 13 13 0 0 1 5 25z', '#1f8a55', 4)
      shape(ctx, 'M44 46q20-4 20-22 10 4 8 14 0 6-6 8z', '#166b44')
      shape(ctx, 'M19 26q3-9 12-10', null, 4, '#5cc484')
    }),
    pine: picture(110, 170, 55, 164, density, (ctx) => {
      shape(ctx, 'M48 166v-24h14v24z', '#6e3d1c', 4)
      shape(ctx, 'M55 6 82 52H70l24 42H78l24 50H8l24-50H16l24-42H28z', '#1f8a55', 4.5)
      shape(ctx, 'M55 10l25 40H67l24 42H75l23 50H66q10-70-11-132z', '#166b44')
      shape(ctx, 'M48 28l-9 16M41 64 30 84', null, 4.5, '#5cc484')
    }),
    arrow: picture(110, 100, 46, 96, density, (ctx) => {
      shape(ctx, 'M42 98V40h9v58z', '#a9662f', 3.5)
      shape(ctx, 'M6 10h70l24 20-24 20H6z', '#d08a48', 4.5)
      shape(ctx, 'M8 42h70l12-9-12 16H8z', '#a9662f')
      ctx.font = `25px ${DISPLAY}`
      ctx.fillStyle = '#fffaf0'
      ctx.strokeStyle = INK
      ctx.lineWidth = 6
      ctx.textBaseline = 'middle'
      ctx.strokeText('BAR', 16, 30)
      ctx.fillText('BAR', 16, 30)
    }),
    crates: picture(84, 80, 42, 76, density, (ctx) => {
      for (const [x, y] of [[4, 44], [42, 44], [22, 12]] as const) {
        shape(ctx, `M${x} ${y}h37v32h-37z`, '#d08a48', 3.5)
        shape(ctx, `M${x + 2} ${y + 21}h33v9h-33z`, '#a9662f')
        shape(ctx, `M${x + 11} ${y + 12}h15`, null, 6)
      }
      for (const x of [27, 36, 45]) shape(ctx, `M${x} 12V4h5v8z`, '#1f8a55', 2.5)
    }),
  }
  const plans: Plan[] = [
    { paint: city, below: '#2b2f74', speed: 0.04, base: 0.6 },
    { paint: fields, below: '#2a4a82', speed: 0.12, base: 0.66 },
    { paint: woods, below: '#1f5a5e', speed: 0.3, base: 0.68 },
  ].map(({ paint, below, speed, base }) => {
    // Daleki plan jest miękki, więc wystarczy mu mniejsza gęstość i mniej pamięci.
    const soft = Math.min(density, 1.5)
    const tile = picture(TILE, RISE, 0, RISE, soft, paint)
    const tall = Math.ceil(height * (1 - base)) + 40 + RISE
    const strip = picture(TILE + width, tall, 0, 0, soft, (ctx) => {
      ctx.fillStyle = below
      ctx.fillRect(0, RISE - 1, TILE + width, tall)
      for (const x of [0, TILE]) ctx.drawImage(tile.image, x, 0, TILE, RISE)
    })
    return { speed, base, strip }
  })

  return {
    sky: sky(width, height, density),
    plans,
    props,
    clouds: [0.9, 0.6].map((size) => picture(150 * size, 50 * size, 0, 0, density, (ctx) => {
      ctx.scale(size, size)
      shape(ctx, 'M12 44a12 12 0 0 1 6-23 19 19 0 0 1 33-9 22 22 0 0 1 40 4 16 16 0 0 1 28 6 11 11 0 0 1 12 22z', '#6a5ab8')
      shape(ctx, 'M18 44q60-2 92-20 10-2 14 2 16 4 7 18z', '#5648a2')
    })),
    /** Cel jazdy: bar na własnym wzgórzu, cały w światłach. */
    bar: picture(240, 170, 120, 150, density, (ctx) => {
      glow(ctx, 120, 84, 84, 0.55)
      shape(ctx, 'M0 170q50-42 86-42h68q36 0 86 42z', '#1f5a5e')
      shape(ctx, 'M74 132V76h92v56z', '#7a4a9c', 3.5)
      shape(ctx, 'M140 78h24v52h-24z', '#5d3580')
      shape(ctx, 'M64 78l12-24h88l12 24z', '#d92b12', 3.5)
      shape(ctx, 'M84 88h22v18H84zM134 88h22v18h-22z', LIGHT, 3)
      shape(ctx, 'M95 88v18M145 88v18', null, 2.5)
      shape(ctx, 'M111 132v-36h18v36z', YELLOW, 3)
      shape(ctx, 'M86 24h68v26H86z', '#d08a48', 3.5)
      ctx.font = `20px ${DISPLAY}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#fffaf0'
      ctx.strokeStyle = INK
      ctx.lineWidth = 5
      ctx.strokeText('BAR', 120, 38)
      ctx.fillText('BAR', 120, 38)
      for (let i = 0; i < 9; i++) dot(ctx, 68 + i * 13, 81 + Math.sin((i / 8) * Math.PI) * 4, 2.6, i % 2 ? '#ff7ac0' : '#fff6d2', 1.2)
    }),
    cap: picture(44, 44, 22, 22, density, (ctx) => {
      shape(ctx, `${TEETH}z`, YELLOW, 4)
      dot(ctx, 22, 22, 11.5, '#fff3c4', 2.5)
      shape(ctx, 'M22 13.500l2.700 5.500 6 .9-4.400 4.200 1 6-5.300-2.800-5.300 2.800 1-6-4.400-4.200 6-.9z', '#e8551f')
      shape(ctx, 'M9 17q2-5 6-7', null, 3, '#fff')
    }),
    sign: picture(76, 104, 38, 100, density, (ctx) => {
      shape(ctx, 'M34 102V40h8v62z', '#929daa', 3.5)
      shape(ctx, 'M12 6h52q8 0 8 8v24q0 8-8 8H12q-8 0-8-8V14q0-8 8-8z', '#fff', 4.5)
      shape(ctx, 'M13 11h50q4 0 4 4v22q0 4-4 4H13q-4 0-4-4V15q0-4 4-4z', '#12a150')
    }),
    /** Co leży w ziemi pod drogą: kamienie, butelka i kość. */
    buried: [
      picture(40, 30, 20, 15, density, (ctx) => {
        shape(ctx, 'M5 20 10 7l14-3 11 9-3 12H10z', '#7a5a86', 3)
        shape(ctx, 'M24 6l9 8-3 9H18z', '#64486f')
      }),
      picture(60, 34, 30, 17, density, (ctx) => {
        shape(ctx, 'M6 9h26q6 0 9 4h13v9H41q-3 4-9 4H6z', '#1f8a55', 3)
        shape(ctx, 'M12 12h14v10H12z', LIGHT)
      }),
      picture(56, 32, 28, 16, density, (ctx) => {
        shape(ctx, 'M13 12a6 6 0 1 0-5 8 6 6 0 1 0 8 3l24-4a6 6 0 1 0 5-8 6 6 0 1 0-8-3z', '#e6d8e8', 3)
      }),
    ],
  }
}
export type Pictures = ReturnType<typeof paintAll>
