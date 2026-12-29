import { heightAt, type Ride, type Terrain } from './logic.ts'

export interface Camera {
  /** Środek kadru w metrach. */
  x: number
  y: number
  /** Piksele na metr. */
  scale: number
}

const INK = '#17120e'
const SIGN_EVERY = 50
/** Metr trasy, od którego liczy się dystans. */
const ZERO = 6

/** Noc, pagórki w tle, droga, tabliczki co 50 metrów i kapsle. Prosty rysunek do wymiany. */
export function drawWorld(ctx: CanvasRenderingContext2D, width: number, height: number, camera: Camera, terrain: Terrain, ride: Ride) {
  const { scale } = camera
  const toX = (x: number) => width / 2 + (x - camera.x) * scale
  const toY = (y: number) => height * 0.5 - (y - camera.y) * scale

  ctx.fillStyle = '#2b1c4d'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#ffe9a8'
  ctx.beginPath()
  ctx.arc(width * 0.8, height * 0.14, 24, 0, 7)
  ctx.fill()
  for (const [speed, base, color] of [[0.12, 0.42, '#38265f'], [0.3, 0.5, '#46307a']] as const) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let px = 0; px <= width + 12; px += 12) {
      const at = (px + camera.x * scale * speed) / 90
      ctx.lineTo(px, height * base + Math.sin(at) * 26 + Math.sin(at * 2.3) * 12)
    }
    ctx.lineTo(width, height)
    ctx.fill()
  }

  const from = camera.x - width / 2 / scale - 1
  const to = camera.x + width / 2 / scale + 1
  ctx.font = `15px 'Gra L', 'Titan One', sans-serif`
  ctx.textAlign = 'center'
  for (let sign = Math.max(1, Math.ceil((from - ZERO) / SIGN_EVERY)); sign * SIGN_EVERY + ZERO < to; sign++) {
    const px = toX(sign * SIGN_EVERY + ZERO)
    const py = toY(heightAt(terrain, sign * SIGN_EVERY + ZERO))
    ctx.fillStyle = INK
    ctx.fillRect(px - 2.5, py - 54, 5, 56)
    ctx.fillRect(px - 25, py - 80, 50, 28)
    ctx.fillStyle = '#fff'
    ctx.fillRect(px - 22, py - 77, 44, 22)
    ctx.fillStyle = INK
    ctx.fillText(String(sign * SIGN_EVERY), px, py - 61)
  }

  // Droga: ziemia, jasny asfalt i kontur jedną linią.
  ctx.beginPath()
  for (let x = from; x <= to; x += 0.25) ctx.lineTo(toX(x), toY(heightAt(terrain, x)))
  ctx.lineWidth = 16
  ctx.lineJoin = 'round'
  ctx.strokeStyle = INK
  ctx.stroke()
  ctx.lineTo(width + 40, height + 40)
  ctx.lineTo(-40, height + 40)
  ctx.closePath()
  ctx.fillStyle = '#223056'
  ctx.fill()
  ctx.beginPath()
  for (let x = from; x <= to; x += 0.25) ctx.lineTo(toX(x), toY(heightAt(terrain, x)) + 5)
  ctx.lineWidth = 9
  ctx.strokeStyle = '#929daa'
  ctx.stroke()

  for (let i = 0; i < terrain.caps.length; i++) {
    const cap = terrain.caps[i]!
    if (cap.x < from || ride.caps.includes(i)) continue
    if (cap.x > to) break
    ctx.beginPath()
    ctx.arc(toX(cap.x), toY(cap.y), 11, 0, 7)
    ctx.fillStyle = '#ffc928'
    ctx.fill()
    ctx.lineWidth = 3.5
    ctx.strokeStyle = INK
    ctx.stroke()
  }
}
