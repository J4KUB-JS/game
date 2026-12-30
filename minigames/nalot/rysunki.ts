import { DOORS, HEIGHT, KINDS, WIDTH, type Kind, type Power, type Table } from './logic.ts'

const INK = '#17120e'
type Ctx = CanvasRenderingContext2D

const shape = (ctx: Ctx, fill: string | null, width: number, draw: () => void, stroke = INK) => {
  ctx.beginPath()
  draw()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (width) {
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
}
const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, angle = 0) => {
  ctx.moveTo(x + Math.cos(angle) * rx, y + Math.sin(angle) * rx)
  ctx.ellipse(x, y, rx, ry, angle, 0, 7)
}
const eyes = (ctx: Ctx, x: number, y: number, r: number, white = '#fff') => {
  for (const side of [-1, 1]) {
    shape(ctx, white, r * 0.45, () => oval(ctx, x, y * side, r, r))
    shape(ctx, INK, 0, () => oval(ctx, x + r * 0.3, y * side * 0.95, r * 0.45, r * 0.45))
  }
}

/** Szkodnik z góry, głową w prawo. Klatka 0 albo 1: nogi albo skrzydła. */
const PICTURES: Record<Kind, (ctx: Ctx, frame: number) => void> = {
  karaluch(ctx, frame) {
    const wag = frame ? 0.09 : -0.09
    shape(ctx, null, 0.075, () => {
      for (const side of [-1, 1]) {
        for (const [i, x] of [-0.18, 0, 0.17].entries()) {
          const swing = (i % 2 ? wag : -wag) * side
          ctx.moveTo(x, side * 0.18)
          ctx.lineTo(x + swing, side * 0.36)
          ctx.lineTo(x + swing * 1.8 - 0.04, side * 0.45)
        }
        ctx.moveTo(0.34, side * 0.07)
        ctx.quadraticCurveTo(0.52, side * 0.1, 0.6, side * (0.24 + wag / 2))
      }
    })
    shape(ctx, '#ff8a3c', 0.075, () => oval(ctx, -0.06, 0, 0.36, 0.25))
    shape(ctx, '#d95f1e', 0, () => oval(ctx, -0.1, 0.08, 0.28, 0.12))
    shape(ctx, null, 0.045, () => {
      ctx.moveTo(-0.4, 0)
      ctx.lineTo(0.12, 0)
      ctx.moveTo(0.12, -0.2)
      ctx.quadraticCurveTo(0.02, 0, 0.12, 0.2)
    })
    shape(ctx, '#ffd9a8', 0, () => oval(ctx, -0.12, -0.12, 0.12, 0.035))
    eyes(ctx, 0.26, 0.11, 0.095)
  },
  mucha(ctx, frame) {
    for (const side of [-1, 1]) {
      ctx.globalAlpha = 0.85
      shape(ctx, '#e6fbff', 0.05, () => oval(ctx, -0.14, side * 0.27, 0.3, 0.13, side * (frame ? 0.95 : 0.4)))
      ctx.globalAlpha = 1
    }
    shape(ctx, '#7b5cff', 0.075, () => oval(ctx, -0.04, 0, 0.27, 0.19))
    shape(ctx, null, 0.05, () => {
      ctx.moveTo(-0.14, -0.17)
      ctx.lineTo(-0.14, 0.17)
    }, '#4a2fd0')
    eyes(ctx, 0.19, 0.12, 0.115, '#ff5a6e')
  },
  szczur(ctx, frame) {
    const wag = frame ? 0.13 : -0.13
    shape(ctx, null, 0.12, () => {
      ctx.moveTo(-0.42, 0)
      ctx.quadraticCurveTo(-0.66, wag, -0.86, -wag)
    })
    shape(ctx, null, 0.06, () => {
      ctx.moveTo(-0.42, 0)
      ctx.quadraticCurveTo(-0.66, wag, -0.86, -wag)
    }, '#ff9fb2')
    for (const side of [-1, 1]) {
      shape(ctx, '#ffb4c2', 0.06, () => oval(ctx, 0.2 + wag * side * 0.5, side * 0.33, 0.1, 0.07))
      shape(ctx, '#ffb4c2', 0.06, () => oval(ctx, -0.3 - wag * side * 0.5, side * 0.33, 0.1, 0.07))
    }
    shape(ctx, '#a9b4c9', 0.08, () => {
      ctx.moveTo(0.62, 0)
      ctx.bezierCurveTo(0.42, -0.24, 0.1, -0.36, -0.2, -0.35)
      ctx.bezierCurveTo(-0.56, -0.32, -0.56, 0.32, -0.2, 0.35)
      ctx.bezierCurveTo(0.1, 0.36, 0.42, 0.24, 0.62, 0)
    })
    shape(ctx, '#7f8ba5', 0, () => oval(ctx, -0.16, 0.17, 0.27, 0.13))
    for (const side of [-1, 1]) shape(ctx, '#ffb4c2', 0.06, () => oval(ctx, 0.12, side * 0.25, 0.13, 0.11))
    eyes(ctx, 0.36, 0.1, 0.075)
    shape(ctx, '#ff6d8a', 0.045, () => oval(ctx, 0.61, 0, 0.065, 0.065))
  },
  krol(ctx, frame) {
    // Czerwony płaszcz, a na głowie korona z kapsli
    shape(ctx, '#d92b3c', 0.09, () => {
      ctx.moveTo(0.15, -0.6)
      ctx.quadraticCurveTo(-0.8, -0.95, -1.12, -0.5 + (frame ? 0.08 : 0))
      ctx.quadraticCurveTo(-0.95, -0.2, -1.12, 0.02)
      ctx.quadraticCurveTo(-0.95, 0.25, -1.12, 0.5 - (frame ? 0.08 : 0))
      ctx.quadraticCurveTo(-0.8, 0.95, 0.15, 0.6)
      ctx.closePath()
    })
    ctx.save()
    ctx.scale(1.65, 1.65)
    PICTURES.szczur(ctx, frame)
    ctx.restore()
    shape(ctx, '#fff', 0.07, () => oval(ctx, 0.02, 0, 0.16, 0.62))
    shape(ctx, '#ffd21f', 0.08, () => {
      ctx.moveTo(0.12, -0.36)
      ctx.lineTo(0.52, -0.42)
      ctx.lineTo(0.36, -0.19)
      ctx.lineTo(0.62, 0)
      ctx.lineTo(0.36, 0.19)
      ctx.lineTo(0.52, 0.42)
      ctx.lineTo(0.12, 0.36)
      ctx.closePath()
    })
    shape(ctx, '#ff4f7e', 0.05, () => oval(ctx, 0.24, 0, 0.09, 0.09))
  },
}

export const POWER_COLOR: Record<Power, string> = { trojka: '#ff8a1f', wiatrak: '#21c8ff', seria: '#ff4fa0', fala: '#ffd21f', przebicie: '#8a5cff', tarcza: '#12a150', lod: '#7fdcff', pomocnik: '#ff6a3d' }
function badge(ctx: Ctx, power: Power) {
  shape(ctx, '#fff', 0, () => oval(ctx, 0, 0, 0.47, 0.47))
  shape(ctx, POWER_COLOR[power], 0.075, () => oval(ctx, 0, 0, 0.4, 0.4))
  const line = (width: number, color: string) =>
    shape(ctx, null, width, () => {
      if (power === 'trojka') {
        for (const angle of [-0.55, 0, 0.55]) {
          ctx.moveTo(Math.sin(angle) * 0.08, 0.2 - Math.cos(angle) * 0.08)
          ctx.lineTo(Math.sin(angle) * 0.42, 0.2 - Math.cos(angle) * 0.42)
        }
      } else if (power === 'wiatrak') {
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * 2 * Math.PI
          ctx.moveTo(Math.cos(angle) * 0.1, Math.sin(angle) * 0.1)
          ctx.lineTo(Math.cos(angle) * 0.25, Math.sin(angle) * 0.25)
        }
      } else if (power === 'seria') {
        for (const y of [-0.12, 0.03, 0.18]) {
          ctx.moveTo(-0.16, y + 0.03)
          ctx.lineTo(0, y - 0.1)
          ctx.lineTo(0.16, y + 0.03)
        }
      } else if (power === 'przebicie') {
        ctx.moveTo(-0.25, 0)
        ctx.lineTo(0.24, 0)
        ctx.moveTo(0.1, -0.14)
        ctx.lineTo(0.24, 0)
        ctx.lineTo(0.1, 0.14)
        ctx.moveTo(-0.06, -0.2)
        ctx.lineTo(-0.06, 0.2)
      } else if (power === 'tarcza') {
        ctx.moveTo(0, -0.22)
        ctx.lineTo(0.19, -0.14)
        ctx.quadraticCurveTo(0.19, 0.13, 0, 0.23)
        ctx.quadraticCurveTo(-0.19, 0.13, -0.19, -0.14)
        ctx.closePath()
      } else if (power === 'lod') {
        for (let i = 0; i < 3; i++) {
          const angle = (i / 3) * Math.PI + Math.PI / 2
          ctx.moveTo(Math.cos(angle) * 0.25, Math.sin(angle) * 0.25)
          ctx.lineTo(-Math.cos(angle) * 0.25, -Math.sin(angle) * 0.25)
        }
      } else if (power === 'pomocnik') {
        ctx.moveTo(0, -0.2)
        ctx.lineTo(0, 0.2)
        ctx.moveTo(-0.2, 0)
        ctx.lineTo(0.2, 0)
      } else {
        ctx.moveTo(-0.12, -0.1)
        ctx.lineTo(-0.12, 0.2)
        ctx.lineTo(0.1, 0.2)
        ctx.lineTo(0.1, -0.1)
        ctx.moveTo(-0.17, -0.13)
        ctx.lineTo(0.15, -0.13)
        ctx.moveTo(0.11, -0.02)
        ctx.quadraticCurveTo(0.24, 0.05, 0.11, 0.12)
      }
    }, color)
  line(0.16, INK)
  line(0.075, '#fff')
}

/** Obrazki rysują się raz, a w każdej klatce tylko się je stawia. */
export function sprites(unit: number) {
  const paint = (size: number, draw: (ctx: Ctx) => void, glow = '') => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.ceil(size * unit)
    const ctx = canvas.getContext('2d')!
    ctx.scale(unit, unit)
    ctx.translate(size / 2, size / 2)
    ctx.lineJoin = ctx.lineCap = 'round'
    draw(ctx)
    if (glow) {
      // Sama sylwetka w jednym kolorze: biała miga po trafieniu, a niebieska to lód.
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = glow
      ctx.fillRect(-size, -size, size * 2, size * 2)
    }
    return { canvas, size }
  }
  const kinds = Object.keys(KINDS) as Kind[]
  const room = (kind: Kind) => (kind === 'krol' ? 3.4 : 2)
  return {
    enemy: Object.fromEntries(kinds.map((kind) => [kind, [0, 1].map((frame) => paint(room(kind), (ctx) => PICTURES[kind](ctx, frame)))])) as Record<Kind, Picture[]>,
    white: Object.fromEntries(kinds.map((kind) => [kind, paint(room(kind), (ctx) => PICTURES[kind](ctx, 0), '#fff')])) as Record<Kind, Picture>,
    ice: Object.fromEntries(kinds.map((kind) => [kind, paint(room(kind), (ctx) => PICTURES[kind](ctx, 0), '#9fe6ff')])) as Record<Kind, Picture>,
    dark: Object.fromEntries(kinds.map((kind) => [kind, paint(room(kind), (ctx) => PICTURES[kind](ctx, 0), '#12081f')])) as Record<Kind, Picture>,
    /** Mały kufel do pomocy. */
    helper: paint(1, (ctx) => {
      shape(ctx, null, 0.17, () => oval(ctx, 0.24, 0.05, 0.12, 0.12))
      shape(ctx, null, 0.06, () => oval(ctx, 0.24, 0.05, 0.12, 0.12), '#ffb32e')
      shape(ctx, '#ffb32e', 0.07, () => ctx.roundRect(-0.22, -0.18, 0.44, 0.44, 0.07))
      shape(ctx, '#fff', 0.06, () => ctx.roundRect(-0.27, -0.3, 0.54, 0.18, 0.09))
      for (const x of [-0.09, 0.09]) shape(ctx, '#17120e', 0, () => oval(ctx, x, 0.02, 0.045, 0.06))
    }),
    badge: Object.fromEntries((Object.keys(POWER_COLOR) as Power[]).map((power) => [power, paint(1.1, (ctx) => badge(ctx, power))])) as Record<Power, Picture>,
    cork: paint(0.7, (ctx) => {
      shape(ctx, '#ffe0a8', 0.07, () => ctx.roundRect(-0.17, -0.11, 0.34, 0.22, 0.06))
      shape(ctx, '#d99a52', 0, () => ctx.roundRect(-0.14, 0, 0.17, 0.08, 0.02))
    }),
  }
}
export interface Picture { canvas: HTMLCanvasElement; size: number }

/** Sala: podłoga z desek, światło lampy, ściany z drzwiami i stoły. Rysuje się raz. */
export function drawRoom(ctx: Ctx, view: { left: number; top: number; right: number; bottom: number }, tables: Table[], random: () => number) {
  ctx.lineJoin = ctx.lineCap = 'round'
  const wide = view.right - view.left
  const tall = view.bottom - view.top
  ctx.fillStyle = '#331c55'
  ctx.fillRect(view.left, view.top, wide, tall)

  // Tapeta w pasy
  ctx.fillStyle = 'rgb(255 255 255 / 0.045)'
  for (let x = Math.floor(view.left) - 1; x < view.right; x += 0.8) ctx.fillRect(x, view.top, 0.4, tall)

  // Podłoga
  for (let column = 0; column < WIDTH; column++) {
    let y = -random() * 3
    while (y < HEIGHT) {
      const long = 2.4 + random() * 2
      ctx.fillStyle = ['#3a5a8c', '#35527f', '#3f6296'][Math.floor(random() * 3)]!
      const [from, to] = [Math.max(0, y), Math.min(HEIGHT, y + long)]
      ctx.fillRect(column, from, 1, to - from)
      ctx.fillStyle = 'rgb(23 18 14 / 0.35)'
      ctx.fillRect(column, from, 1, 0.05)
      for (const x of [0.2, 0.8]) shape(ctx, 'rgb(23 18 14 / 0.4)', 0, () => oval(ctx, column + x, from + 0.18, 0.035, 0.035))
      shape(ctx, null, 0.03, () => {
        ctx.moveTo(column + 0.35, from + 0.5)
        ctx.quadraticCurveTo(column + 0.55, from + long / 2, column + 0.35, Math.min(to, from + long - 0.4))
      }, 'rgb(255 255 255 / 0.09)')
      y += long
    }
    ctx.fillStyle = 'rgb(23 18 14 / 0.35)'
    ctx.fillRect(column, 0, 0.05, HEIGHT)
  }
  const lamp = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 0.5, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.62)
  lamp.addColorStop(0, 'rgb(190 225 255 / 0.4)')
  lamp.addColorStop(0.55, 'rgb(150 190 255 / 0.12)')
  lamp.addColorStop(1, 'rgb(20 8 50 / 0.45)')
  ctx.fillStyle = lamp
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // Dywan na środku
  ctx.save()
  ctx.translate(WIDTH / 2, HEIGHT / 2)
  shape(ctx, 'rgb(10 5 25 / 0.3)', 0, () => ctx.roundRect(-2.35, -3.25, 4.8, 6.7, 0.5))
  shape(ctx, '#7a3b8f', 0.08, () => ctx.roundRect(-2.4, -3.35, 4.8, 6.7, 0.5))
  shape(ctx, null, 0.12, () => ctx.roundRect(-2.12, -3.07, 4.24, 6.14, 0.36), '#c98be0')
  shape(ctx, '#6a3180', 0, () => ctx.roundRect(-1.85, -2.8, 3.7, 5.6, 0.25))
  for (let row = -2; row <= 2; row++) {
    for (let column = -1; column <= 1; column++) {
      const size = (row + column) % 2 ? 0.2 : 0.36
      shape(ctx, (row + column) % 2 ? '#8f4ba6' : '#7f3f96', 0, () => {
        ctx.moveTo(column * 1.15, row * 1.1 - size)
        ctx.lineTo(column * 1.15 + size, row * 1.1)
        ctx.lineTo(column * 1.15, row * 1.1 + size)
        ctx.lineTo(column * 1.15 - size, row * 1.1)
      })
    }
  }
  for (const side of [-1, 1]) {
    shape(ctx, null, 0.07, () => {
      for (let i = 0; i < 16; i++) {
        ctx.moveTo(-2.1 + i * 0.28, side * 3.38)
        ctx.lineTo(-2.1 + i * 0.28, side * 3.56)
      }
    }, '#e8c8f2')
  }
  ctx.restore()

  // Ściany: listwa dookoła, a w niej cztery przejścia
  shape(ctx, null, 0.62, () => ctx.rect(-0.25, -0.25, WIDTH + 0.5, HEIGHT + 0.5))
  shape(ctx, null, 0.46, () => ctx.rect(-0.25, -0.25, WIDTH + 0.5, HEIGHT + 0.5), '#a9662f')
  shape(ctx, null, 0.1, () => ctx.rect(-0.36, -0.36, WIDTH + 0.72, HEIGHT + 0.72), '#d08a48')
  for (const { x, y, dx, dy } of DOORS) {
    ctx.save()
    ctx.translate(x + dx * 0.65, y + dy * 0.65)
    ctx.rotate(Math.atan2(dy, dx))
    ctx.fillStyle = '#1a0d2e'
    ctx.fillRect(-0.36, -0.95, 0.68, 1.9)
    for (const side of [-1, 1]) {
      shape(ctx, '#d08a48', 0.08, () => ctx.roundRect(-0.4, side * 1.02 - 0.13, 0.8, 0.26, 0.08))
    }
    ctx.restore()
  }

  for (const { x, y, r } of tables) {
    shape(ctx, 'rgb(10 5 25 / 0.4)', 0, () => oval(ctx, x + 0.08, y + 0.17, r * 1.02, r * 0.98))
    shape(ctx, '#a9662f', 0.09, () => oval(ctx, x, y, r, r))
    shape(ctx, '#d08a48', 0, () => oval(ctx, x - 0.02, y - 0.04, r * 0.86, r * 0.84))
    shape(ctx, null, 0.045, () => {
      for (const part of [-0.42, 0, 0.42]) {
        const half = Math.sqrt(Math.max(0, 0.8 - part * part)) * r * 0.9
        ctx.moveTo(x - half, y + part * r)
        ctx.lineTo(x + half, y + part * r)
      }
    }, '#a9662f')
    // Kufel widziany z góry
    const size = r * 0.36
    shape(ctx, null, 0.13, () => oval(ctx, x + size * 1.25, y, size * 0.45, size * 0.45))
    shape(ctx, null, 0.05, () => oval(ctx, x + size * 1.25, y, size * 0.45, size * 0.45), '#d3dae2')
    shape(ctx, '#fffaf0', 0.07, () => oval(ctx, x, y, size, size))
    shape(ctx, '#ffdf9a', 0, () => oval(ctx, x + size * 0.25, y + size * 0.25, size * 0.4, size * 0.3))
  }
}

/**
 * Drzwi w ruchu. `open` od 0 do 1 i trochę dalej, bo skrzydła się bujają. Zanim ktoś wejdzie, z progu
 * bije światło, a w ciemności świecą oczy.
 */
export function drawDoor(ctx: Ctx, index: number, open: number, waiting: number, boss: boolean, time: number) {
  const { x, y, dx, dy } = DOORS[index]!
  ctx.save()
  ctx.translate(x + dx * 0.65, y + dy * 0.65)
  ctx.rotate(Math.atan2(dy, dx))
  const wide = Math.min(1, Math.max(0, open))
  if (wide > 0.02) {
    const far = boss ? 4.2 : 2.8
    const light = ctx.createLinearGradient(0, 0, far, 0)
    const color = boss ? '255 60 60' : '255 221 120'
    light.addColorStop(0, `rgb(${color} / ${0.75 * wide})`)
    light.addColorStop(1, `rgb(${color} / 0)`)
    shape(ctx, light as unknown as string, 0, () => {
      ctx.moveTo(-0.3, -0.85)
      ctx.lineTo(far, -0.85 - far * 0.38 * wide)
      ctx.lineTo(far, 0.85 + far * 0.38 * wide)
      ctx.lineTo(-0.3, 0.85)
    })
  }
  if (waiting && time % 900 > 90) {
    const many = boss ? 1 : Math.min(3, waiting)
    const size = boss ? 0.17 : 0.09
    for (let i = 0; i < many; i++) {
      const spot = (i - (many - 1) / 2) * 0.55
      for (const side of [-1, 1]) {
        shape(ctx, boss ? '#ff4f5e' : '#fff', 0, () => oval(ctx, -0.12, spot + side * size * 1.3, size, size))
        shape(ctx, INK, 0, () => oval(ctx, -0.12 + size * 0.35, spot + side * size * 1.3, size * 0.45, size * 0.45))
      }
    }
  }
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(0.24, side * 0.9)
    ctx.rotate(side * open * 1.3)
    const top = side > 0 ? -0.86 : 0
    shape(ctx, '#ffb32e', 0.075, () => ctx.roundRect(-0.1, top, 0.2, 0.86, 0.05))
    shape(ctx, null, 0.04, () => {
      for (const part of [0.22, 0.43, 0.64]) {
        ctx.moveTo(-0.06, top + part)
        ctx.lineTo(0.06, top + part)
      }
    }, '#a9662f')
    ctx.restore()
  }
  ctx.restore()
}

export const SPLAT: Record<Kind, string> = { karaluch: '#ff8a3c', mucha: '#9d86ff', szczur: '#c3ccdd', krol: '#ffd21f' }
/** Plama zostaje na podłodze do końca gry. */
export function drawSplat(ctx: Ctx, x: number, y: number, kind: Kind, random: () => number) {
  if (x < 0.3 || y < 0.3 || x > WIDTH - 0.3 || y > HEIGHT - 0.3) return
  const size = KINDS[kind].size
  ctx.globalAlpha = 0.3
  shape(ctx, SPLAT[kind], 0, () => {
    oval(ctx, x, y, size * 0.75, size * 0.65)
    for (let i = 0; i < 6; i++) {
      const [angle, far] = [random() * 7, size * (0.8 + random() * 0.8)]
      oval(ctx, x + Math.cos(angle) * far, y + Math.sin(angle) * far, 0.05 + random() * 0.09, 0.05 + random() * 0.07)
    }
  })
  ctx.globalAlpha = 1
}
