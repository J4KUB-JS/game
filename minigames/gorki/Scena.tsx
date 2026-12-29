import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { drawWorld, type Camera } from './draw.ts'
import { CAR, type Ride, type Terrain } from './logic.ts'
import css from './gorki.module.css'

export interface SceneHandle {
  /** Rysuje jazdę w chwili o `ahead` sekund późniejszej niż ostatni krok fizyki. */
  draw(ride: Ride, ahead: number): void
}

interface Props {
  ref: Ref<SceneHandle>
  terrain: Terrain
  bg: string
  ink: string
  mood: Mood
}

/** Tyle pikseli rysunku auta przypada na metr. */
const M = 40

/** Cały rysunek gry: teren na płótnie, a auto nad nim jako warstwy przesuwane przez `transform`. */
export function Scena({ ref, terrain, bg, ink, mood }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const car = useRef<HTMLDivElement>(null)
  const rear = useRef<HTMLDivElement>(null)
  const front = useRef<HTMLDivElement>(null)
  const size = useRef({ width: 0, height: 0, density: 1 })
  const camera = useRef<Camera & { at: number }>(null)

  useEffect(() => {
    const element = canvas.current!
    const fit = () => {
      const density = Math.min(2, window.devicePixelRatio || 1)
      size.current = { width: element.clientWidth, height: element.clientHeight, density }
      element.width = Math.round(element.clientWidth * density)
      element.height = Math.round(element.clientHeight * density)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useImperativeHandle(ref, () => ({
    draw(ride, ahead) {
      const { width, height, density } = size.current
      const ctx = canvas.current?.getContext('2d')
      if (!ctx || !width) return
      const x = ride.x + ride.vx * ahead
      const y = ride.y + ride.vy * ahead
      const angle = ride.angle + ride.spin * ahead

      // Kamera oddala się przy prędkości i miękko goni auto w pionie.
      const now = performance.now()
      const last = camera.current
      const blend = last ? 1 - Math.exp(-(now - last.at) / 220) : 1
      const wanted = width / (12.5 + Math.min(4, Math.abs(ride.vx) * 0.28))
      const scale = last ? last.scale + (wanted - last.scale) * blend * 0.4 : wanted
      const level = last ? last.y + (y - last.y) * blend : y
      camera.current = { x: x + (width * 0.2) / scale, y: level, scale, at: now }

      ctx.setTransform(density, 0, 0, density, 0, 0)
      drawWorld(ctx, width, height, camera.current, terrain, ride)

      const left = width / 2 + (x - camera.current.x) * scale
      const top = height * 0.5 - (y - level) * scale
      car.current!.style.transform = `translate(${left}px, ${top}px) rotate(${-angle}rad) scale(${scale / M})`
      const wheel = (element: HTMLDivElement, side: number, depth: number) => {
        const lift = CAR.wheelY + Math.min(depth, 0.35)
        element.style.transform = `translate(${side * CAR.axle * M}px, ${-lift * M}px) rotate(${-ride.roll}rad)`
      }
      wheel(rear.current!, -1, ride.rear)
      wheel(front.current!, 1, ride.front)
    },
  }))

  return (
    <div className={css.scene}>
      <canvas ref={canvas} className={css.canvas} />
      <div ref={car} className={css.car}>
        <svg className={css.body} viewBox="-100 -100 200 200">
          <g stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
            <rect fill="var(--wood)" x="-60" y="-35" width="46" height="34" rx="9" />
            <path fill="none" d="M-49-34v32M-25-34v32" />
            <path fill="none" strokeWidth="5" d="M-9-4v-36H20" />
            <svg x="-8" y="-61" width="48" height="57" overflow="visible">
              <Postac bg={bg} ink={ink} mood={mood} />
            </svg>
            <path fill="none" strokeWidth="5" d="M40-8 32-32" />
            <path fill={bg} d="M-64-10h54l4 4h44l20 5q6 2 6 8v8h-128z" />
            <circle fill="var(--light)" cx="59" cy="5" r="4.5" />
          </g>
        </svg>
        {[rear, front].map((wheel, i) => (
          <div key={i} ref={wheel} className={css.wheel}>
            <svg viewBox="-20 -20 40 40">
              <circle fill="#2c2624" stroke="var(--ink)" strokeWidth="3" r="16.5" />
              <circle fill="var(--metal)" stroke="var(--ink)" strokeWidth="2.5" r="8" />
              <path stroke="var(--ink)" strokeWidth="2.5" d="M-8 0H8M0-8V8" />
            </svg>
          </div>
        ))}
      </div>
    </div>
  )
}
