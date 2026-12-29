import { DISPLAY, INK, M, RISE, TILE, YELLOW, type Picture, type Pictures, type Prop } from './rysunki.ts'
import { CAP_POINTS, heightAt, type Ride, type Terrain } from './logic.ts'

export interface Camera {
  /** Środek kadru w metrach. */
  x: number
  y: number
  /** Piksele na metr. */
  scale: number
}

/** Na tej części wysokości ekranu jedzie auto. */
export const HORIZON = 0.53
const SIGN_EVERY = 50
/** Metr trasy, od którego liczy się dystans. */
const ZERO = 6
/** Rozstaw ozdób przy drodze w metrach. */
const PROP_EVERY = 5.5

type Kind = 'dust' | 'spark' | 'chip' | 'points'
interface Bit {
  kind: Kind
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
}

/** Kurz, iskry i punkty. Żyją w metrach trasy, więc zostają za autem. */
export class Bits {
  private list: Bit[] = []

  add(kind: Kind, x: number, y: number, vx: number, vy: number, life: number, size: number) {
    if (this.list.length < 70) this.list.push({ kind, x, y, vx, vy, age: 0, life, size })
  }
  burst(kind: Kind, count: number, x: number, y: number, speed: number, life: number, size: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * (0.08 + 0.84 * Math.random())
      const pace = speed * (0.5 + Math.random() * 0.7)
      this.add(kind, x, y, Math.cos(angle) * pace, Math.sin(angle) * pace, life * (0.7 + Math.random() * 0.5), size * (0.7 + Math.random() * 0.6))
    }
  }
  points(x: number, y: number) {
    this.add('points', x, y, 1.5, 2.2, 0.9, 0.95)
  }

  draw(ctx: CanvasRenderingContext2D, dt: number, toX: (x: number) => number, toY: (y: number) => number, scale: number) {
    this.list = this.list.filter((bit) => (bit.age += dt) < bit.life)
    for (const bit of this.list) {
      const t = bit.age / bit.life
      const solid = bit.kind === 'spark' || bit.kind === 'chip'
      if (solid) bit.vy -= 11 * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      const x = toX(bit.x)
      const y = toY(bit.y)
      // Iskry maleją, a kurz i punkty bledną.
      const size = bit.size * scale * (solid ? 1 - t * t : 1)
      ctx.globalAlpha = solid ? 1 : bit.kind === 'dust' ? 0.75 * (1 - t) : Math.min(1, (1 - t) * 3)
      if (bit.kind === 'dust') {
        ctx.fillStyle = '#d9c9e6'
        ctx.beginPath()
        ctx.arc(x, y, size * (0.5 + t), 0, 7)
        ctx.fill()
      } else if (bit.kind === 'points') {
        ctx.font = `${Math.round(size)}px ${DISPLAY}`
        ctx.lineWidth = 7
        ctx.strokeStyle = INK
        ctx.strokeText(`+${CAP_POINTS}`, x, y)
        ctx.fillStyle = '#fff'
        ctx.fillText(`+${CAP_POINTS}`, x, y)
      } else {
        const long = bit.kind === 'spark' ? 0.05 : 0.02
        ctx.lineWidth = size + 4 * (1 - t)
        ctx.strokeStyle = INK
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - bit.vx * long * scale, y + bit.vy * long * scale)
        ctx.stroke()
        ctx.lineWidth = size
        ctx.strokeStyle = bit.kind === 'spark' ? '#fff3c4' : YELLOW
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }
}

/** Stała liczba od 0 do 1 dla danego miejsca trasy. */
const noise = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}
function propAt(i: number): Prop | null {
  if (i === 2) return 'arrow'
  if (i % 4 === 0) return 'lamp'
  const pick = noise(i, 1)
  return pick < 0.3 ? 'fence' : pick < 0.52 ? 'bush' : pick < 0.72 ? 'pine' : pick < 0.8 ? 'crates' : pick < 0.86 ? 'arrow' : null
}

const put = (ctx: CanvasRenderingContext2D, { image, width, height, x, y }: Picture, px: number, py: number, size: number) =>
  ctx.drawImage(image, px - x * size, py - y * size, width * size, height * size)

/**
 * Tło: niebo, chmury i trzy plany to gotowe obrazki w osobnych warstwach. W każdej klatce zmienia się tylko ich
 * `transform`, więc telefon ich nie rysuje od nowa.
 */
export class Backdrop {
  constructor(private art: Pictures, private width: number, private height: number, parent: HTMLElement) {
    const { sky, clouds, plans } = art
    for (const { image, width: w, height: h } of [sky, ...clouds, ...plans.map((plan) => plan.strip)]) {
      image.style.cssText = `position:absolute;top:0;left:0;width:${w}px;height:${h}px;will-change:transform`
    }
    parent.replaceChildren(sky.image, ...clouds.map((cloud) => cloud.image), ...plans.map((plan) => plan.strip.image))
  }

  move(camera: Camera, time: number, calm: boolean) {
    const { width, height } = this
    const travel = calm ? 0 : camera.x * 28
    const span = width + 160
    for (const [i, [x, y, speed]] of ([[0.2, 0.17, 5], [0.75, 0.27, 3]] as const).entries()) {
      const at = (((width * x - time * speed - travel * 0.02) % span) + span) % span
      this.art.clouds[i]!.image.style.transform = `translate(${at - 150}px, ${height * y}px)`
    }
    this.art.plans.forEach(({ strip, speed }, i) => {
      strip.image.style.transform = `translate(${-((travel * speed) % TILE)}px, ${this.bottom(i, camera, calm) - RISE}px)`
    })
  }

  /** Dalekie plany schodzą w dół, gdy auto wjeżdża wysoko, ale tylko trochę. */
  bottom(i: number, camera: Camera, calm: boolean) {
    return this.height * this.art.plans[i]!.base + (calm ? 0 : 26 * Math.tanh(camera.y / 14)) * (0.3 + i * 0.35)
  }
}

/** Bar w oddali, ozdoby przy drodze, droga, kapsle i drobinki. `time` w sekundach stoi, gdy ruch jest ograniczony. */
export function drawWorld(
  ctx: CanvasRenderingContext2D, width: number, height: number, camera: Camera, terrain: Terrain, ride: Ride,
  art: Pictures, back: Backdrop, bits: Bits, dt: number, time: number, calm: boolean,
) {
  const { scale } = camera
  const toX = (x: number) => width / 2 + (x - camera.x) * scale
  const toY = (y: number) => height * HORIZON - (y - camera.y) * scale
  const ground = (x: number) => toY(heightAt(terrain, x))
  back.move(camera, time, calm)
  ctx.clearRect(0, 0, width, height)

  // Bar rośnie i zbliża się przez całą trasę.
  const near = calm ? 0 : 1 - Math.exp(-Math.max(0, camera.x - ZERO) / 260)
  put(ctx, art.bar, width * (0.84 - 0.16 * near), back.bottom(2, camera, calm) - 66, 0.5 + 0.4 * near)

  const left = camera.x - width / 2 / scale
  const right = camera.x + width / 2 / scale
  const size = scale / M
  for (let i = Math.max(1, Math.floor((left - 5) / PROP_EVERY)); i * PROP_EVERY < right + 4; i++) {
    const prop = propAt(i)
    const x = i * PROP_EVERY + (prop === 'lamp' ? 0 : noise(i, 2) * 2)
    if (!prop || Math.abs(((x - ZERO + SIGN_EVERY / 2) % SIGN_EVERY) - SIGN_EVERY / 2) < 2.5 && x > 20) continue
    if (prop === 'fence') {
      // Płot kładzie się wzdłuż zbocza.
      ctx.save()
      ctx.translate(toX(x), ground(x))
      ctx.rotate(Math.atan2(ground(x + 3.4) - ground(x), 3.4 * scale))
      put(ctx, art.props.fence, 0, 3, size)
      ctx.restore()
    } else put(ctx, art.props[prop], toX(x), ground(x) + 3, size * (prop === 'pine' ? 0.75 + noise(i, 3) * 0.5 : 1))
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = ctx.lineCap = 'round'
  for (let sign = Math.max(1, Math.ceil((left - 2 - ZERO) / SIGN_EVERY)); sign * SIGN_EVERY + ZERO < right + 2; sign++) {
    const x = sign * SIGN_EVERY + ZERO
    put(ctx, art.sign, toX(x), ground(x) + 3, size * 1.15)
    ctx.font = `${Math.round(25 * size * 1.15)}px ${DISPLAY}`
    ctx.fillStyle = '#fff'
    ctx.fillText(String(sign * SIGN_EVERY), toX(x), ground(x) + 3 - 73 * size * 1.15)
  }

  // Ziemia od góry: droga, trawa z ząbkami, dwa tony gleby. Punkty leżą zawsze w tych samych metrach, więc nic nie drga.
  const first = Math.floor(left / 2) * 2 - 2
  const points: [px: number, py: number][] = []
  for (let x = first; x <= right + 3; x += 0.25) points.push([toX(x), ground(x)])
  /** Pas ziemi od `offset` w dół. Kończy się tuż pod górą następnego, żeby nie malować ekranu kilka razy. */
  const layer = (color: string, offset: number, teeth: number, every: number, depth: number) => {
    ctx.beginPath()
    points.forEach(([px, py], i) => {
      if (i % every === 0) ctx.lineTo(px, py + (offset + ((first * 4 + i) / every) % 2 * teeth) * size)
    })
    if (depth) for (let i = points.length - 1; i >= 0; i -= 4) ctx.lineTo(points[i]![0], points[i]![1] + (offset + depth) * size)
    else {
      ctx.lineTo(width + 60, height + 40)
      ctx.lineTo(-60, height + 40)
    }
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  const line = (color: string, thick: number, offset: number) => {
    ctx.beginPath()
    for (const [px, py] of points) ctx.lineTo(px, py + offset * size)
    ctx.lineWidth = thick * size
    ctx.strokeStyle = color
    ctx.stroke()
  }
  layer('#2fa564', 0, 0, 1, 46)
  layer('#1f8052', 36, 5, 1, 24)
  layer(INK, 48, 7, 1, 16)
  layer('#5a3a63', 52, 7, 1, 95)
  layer('#472c52', 128, 10, 8, 0)
  for (let i = Math.floor(left / 1.9); i * 1.9 < right + 1; i++) {
    const x = i * 1.9 + noise(i, 4)
    const kind = noise(i, 5)
    put(ctx, art.buried[kind < 0.78 ? 0 : kind < 0.9 ? 1 : 2]!, toX(x), ground(x) + (92 + noise(i, 6) * 130) * size, size * (0.7 + noise(i, 7) * 0.6))
  }
  line(INK, 27, 12)
  line('#59649a', 19, 12)
  line('#aab6e6', 5, 4)
  ctx.beginPath()
  for (let x = Math.floor(left / 2) * 2; x < right + 1; x += 2) {
    ctx.moveTo(toX(x), ground(x) + 14 * size)
    ctx.lineTo(toX(x + 0.5), ground(x + 0.5) + 14 * size)
    ctx.lineTo(toX(x + 0.9), ground(x + 0.9) + 14 * size)
  }
  ctx.lineWidth = 4 * size
  ctx.strokeStyle = YELLOW
  ctx.stroke()

  for (let i = 0; i < terrain.caps.length; i++) {
    const cap = terrain.caps[i]!
    if (cap.x < left - 1 || ride.caps.includes(i)) continue
    if (cap.x > right + 1) break
    ctx.save()
    ctx.translate(toX(cap.x), toY(cap.y + Math.sin(time * 3 + i) * 0.08))
    ctx.rotate(Math.sin(time * 1.7 + i) * 0.25)
    put(ctx, art.cap, 0, 0, size * 0.95)
    ctx.restore()
  }
  bits.draw(ctx, dt, toX, toY, scale)
}
