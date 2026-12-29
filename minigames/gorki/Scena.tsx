import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { wstrzas } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { Backdrop, Bits, HORIZON, drawWorld, type Camera } from './draw.ts'
import { CAR, heightAt, type Ride, type Terrain } from './logic.ts'
import { M, paintAll, type Pictures } from './rysunki.ts'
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

/** Ruch ozdób, którego nie ma w fizyce: beczka na pace i nadwozie na resorach. W pikselach rysunku auta. */
interface Loose {
  barrel: number
  barrelSpeed: number
  sag: number
  sagSpeed: number
  squat: number
  /** Ile kół wisi w powietrzu, wygładzone od 0 do 1. */
  hang: number
  dust: number
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/** Cały rysunek gry: świat na płótnie, a auto nad nim jako warstwy przesuwane przez `transform`. */
export function Scena({ ref, terrain, bg, ink, mood }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const car = useRef<HTMLDivElement>(null)
  const chassis = useRef<HTMLDivElement>(null)
  const barrel = useRef<HTMLDivElement>(null)
  const wheels = useRef<(HTMLDivElement | null)[]>([])
  const springs = useRef<(HTMLDivElement | null)[]>([])
  const size = useRef({ width: 0, height: 0, density: 1 })
  const art = useRef<Pictures>(null)
  const behind = useRef<HTMLDivElement>(null)
  const back = useRef<Backdrop>(null)
  const camera = useRef<Camera & { at: number }>(null)
  const seen = useRef<Ride>(null)
  const bits = useRef(new Bits())
  const loose = useRef<Loose>({ barrel: 0, barrelSpeed: 0, sag: 0, sagSpeed: 0, squat: 0, hang: 0, dust: 0 })
  const calm = useRef(false)

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const read = () => void (calm.current = query.matches)
    read()
    query.addEventListener('change', read)
    const element = canvas.current!
    let alive = true
    const fit = () => {
      const density = Math.min(2, window.devicePixelRatio || 1)
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      size.current = { width, height, density }
      element.width = Math.round(width * density)
      element.height = Math.round(height * density)
      art.current = paintAll(width, height, density)
      back.current = new Backdrop(art.current, width, height, behind.current!)
    }
    fit()
    // Napisy na obrazkach potrzebują czcionki gry.
    if (!document.fonts.check(`20px 'Titan One'`)) void document.fonts.load(`20px 'Titan One'`).then(() => alive && fit())
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== size.current.width || element.clientHeight !== size.current.height) fit()
    })
    observer.observe(element)
    return () => {
      alive = false
      observer.disconnect()
      query.removeEventListener('change', read)
    }
  }, [])

  /** Kurz, iskry i wstrząs: to, co zmieniło się od poprzedniej klatki. */
  function react(ride: Ride, last: Ride, dt: number) {
    const cloud = bits.current
    const back = ride.x - CAR.axle * Math.cos(ride.angle)
    if (ride.crashes > last.crashes) {
      const element = root.current!
      element.classList.remove(wstrzas)
      void element.offsetWidth
      element.classList.add(wstrzas)
    }
    if (calm.current) return
    for (const i of ride.caps.slice(last.caps.length)) {
      const cap = terrain.caps[i]!
      cloud.points(cap.x, cap.y + 1.9)
      cloud.burst('chip', 8, cap.x, cap.y, 5, 0.5, 0.12)
    }
    if (ride.crashes > last.crashes) {
      cloud.burst('spark', 18, ride.x, heightAt(terrain, ride.x) + 0.2, 9, 0.8, 0.17)
      cloud.burst('dust', 10, ride.x, heightAt(terrain, ride.x) + 0.2, 3, 0.9, 0.5)
    }
    if (last.air > 0.3 && ride.air === 0 && ride.crash === 0)
      for (const side of [-1, 1]) cloud.burst('dust', 5, ride.x + side * CAR.axle, heightAt(terrain, ride.x + side * CAR.axle) + 0.1, 2.6, 0.7, 0.36)
    const state = loose.current
    if (ride.rear > 0 && Math.abs(ride.vx) > 1.5) state.dust += dt * (6 + Math.abs(ride.vx))
    while (state.dust > 1) {
      state.dust--
      cloud.add('dust', back - 0.3, heightAt(terrain, back) + 0.12, ride.vx * 0.25, 0.5 + Math.random() * 0.9, 0.55, 0.2 + Math.random() * 0.14)
    }
  }

  /** Beczka leci swobodnie i odbija się od paki, a nadwozie siada na resorach. */
  function shakeLoose(ride: Ride, last: Ride, dt: number) {
    const state = loose.current
    if (calm.current || !dt) return
    const jolt = clamp(ride.crash > 0 ? 0 : ride.vy - last.vy, -3, 3)
    state.barrelSpeed = clamp(state.barrelSpeed - (jolt + 10.5 * dt) * M, -220, 130)
    state.barrel += state.barrelSpeed * dt
    if (state.barrel <= 0) {
      state.barrel = 0
      state.barrelSpeed = state.barrelSpeed < -30 ? -state.barrelSpeed * 0.45 : 0
    } else if (state.barrel > 15) {
      state.barrel = 15
      state.barrelSpeed = 0
    }
    state.sagSpeed += jolt * 26 - (state.sag * 260 + state.sagSpeed * 13) * dt
    state.sag = clamp(state.sag + state.sagSpeed * dt, -4, 6)
    const push = ride.air > 0 || ride.crash > 0 ? 0 : clamp((ride.vx - last.vx) / dt, -9, 9)
    state.squat += (push * 0.55 - state.squat) * (1 - Math.exp(-dt * 9))
    state.hang += ((ride.air > 0 ? 1 : 0) - state.hang) * (1 - Math.exp(-dt * 14))
  }

  useImperativeHandle(ref, () => ({
    draw(ride, ahead) {
      const { width, height, density } = size.current
      const ctx = canvas.current?.getContext('2d')
      if (!ctx || !art.current || !back.current) return
      const x = ride.x + ride.vx * ahead
      const angle = ride.angle + ride.spin * ahead
      // Na dachu kabina wystaje dalej niż w fizyce, więc auto leży trochę wyżej.
      const y = ride.y + ride.vy * ahead + (ride.crash > 0 ? Math.max(0, -Math.cos(angle)) * 0.55 : 0)

      // Kamera oddala się przy prędkości i miękko goni auto w pionie.
      const now = performance.now()
      const last = camera.current
      const dt = last ? Math.min(0.05, (now - last.at) / 1000) : 0
      const blend = last ? 1 - Math.exp(-(now - last.at) / 220) : 1
      const wanted = width / (11.5 + Math.min(4, Math.abs(ride.vx) * 0.28))
      const scale = last ? last.scale + (wanted - last.scale) * blend * 0.4 : wanted
      const level = last ? last.y + (y - last.y) * blend : y
      camera.current = { x: x + (width * 0.2) / scale, y: level, scale, at: now }

      react(ride, seen.current ?? ride, dt)
      shakeLoose(ride, seen.current ?? ride, dt)
      seen.current = ride

      ctx.setTransform(density, 0, 0, density, 0, 0)
      drawWorld(ctx, width, height, camera.current, terrain, ride, art.current, back.current, bits.current, dt, calm.current ? 0 : now / 1000, calm.current)

      const { barrel: hop, sag, squat, hang } = loose.current
      const left = width / 2 + (x - camera.current.x) * scale
      const top = height * HORIZON - (y - level) * scale
      car.current!.style.transform = `translate(${left}px, ${top}px) rotate(${-angle}rad) scale(${scale / M})`
      chassis.current!.style.transform = `translate(0, ${sag}px) rotate(${-squat}deg)`
      barrel.current!.style.transform = `translate(0, ${-hop}px) rotate(${-hop * 0.7}deg)`
      for (const [i, depth] of [ride.rear, ride.front].entries()) {
        const side = i ? 1 : -1
        // W locie koła opadają, przy lądowaniu chowają się w nadkola.
        const wheel = -(CAR.wheelY + Math.min(depth, 0.35)) * M + hang * 5
        wheels.current[i]!.style.transform = `translate(${side * CAR.axle * M}px, ${wheel}px) rotate(${-ride.roll}rad)`
        springs.current[i]!.style.transform = `translate(${side * CAR.axle * M}px, ${sag - 6}px) scaleY(${Math.max(0.3, (wheel + 6 - sag) / 30)})`
      }
    },
  }))

  return (
    <div ref={root} className={css.scene}>
      <div ref={behind} className={css.canvas} />
      <canvas ref={canvas} className={css.canvas} />
      <div ref={car} className={css.car}>
        <svg className={css.beam} viewBox="0 0 190 120">
          <defs>
            <linearGradient id="gorki-snop">
              <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.75" />
              <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path fill="url(#gorki-snop)" d="M0 44 190 0v120L0 58z" />
        </svg>
        {[0, 1].map((i) => (
          <div key={i} ref={(node) => void (springs.current[i] = node)} className={css.spring}>
            <svg viewBox="-12 0 24 30">
              <path fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinejoin="round" d="M-6 1 6 6-6 12 6 18-6 24 6 29" />
              <path fill="none" stroke="var(--metal)" strokeWidth="3" strokeLinejoin="round" d="M-6 1 6 6-6 12 6 18-6 24 6 29" />
            </svg>
          </div>
        ))}
        <div ref={chassis} className={css.part}>
          <div ref={barrel} className={css.part}>
            <Barrel />
          </div>
          <Body bg={bg} ink={ink} mood={mood} />
        </div>
        {[0, 1].map((i) => (
          <div key={i} ref={(node) => void (wheels.current[i] = node)} className={css.wheel}>
            <Wheel />
          </div>
        ))}
      </div>
    </div>
  )
}

const Barrel = () => (
  <svg className={css.body} viewBox="-100 -100 200 200" strokeLinejoin="round" strokeLinecap="round">
    <path fill="var(--wood)" d="M-61-36q22-7 44 0 5 15 0 31-22 6-44 0-5-16 0-31z" />
    <path fill="var(--wood-dark)" d="M-63-15h47l-1 10q-22 6-44 0z" />
    <path fill="none" stroke="var(--wood-deep)" strokeWidth="2" d="M-62-26h44M-63-15h46" />
    <path fill="var(--metal)" stroke="var(--ink)" strokeWidth="2.5" d="M-55-38h6q-3 17 0 35h-6q-4-18 0-35zM-29-38h6q4 17 0 35h-6q3-18 0-35z" />
    <path fill="none" stroke="#fff" strokeWidth="3" opacity="0.7" d="M-45-34h11" />
    <path fill="none" stroke="var(--ink)" strokeWidth="4" d="M-61-36q22-7 44 0 5 15 0 31-22 6-44 0-5-16 0-31z" />
  </svg>
)

/** Kabina jest otwarta z boku, żeby było widać całą minę gracza. */
const Body = ({ bg, ink, mood }: { bg: string; ink: string; mood: Mood }) => (
  <svg className={css.body} viewBox="-100 -100 200 200" stroke="var(--ink)" strokeLinejoin="round" strokeLinecap="round">
    <path fill="#ffd98a" strokeWidth="4" d="M-14 0v-62h41L42-12V0z" />
    <path fill="#eba94e" stroke="none" d="M-12-2v-58h7v58z" />
    <svg x="-17" y="-67" width="56" height="67" overflow="visible" stroke="none">
      <Postac bg={bg} ink={ink} mood={mood} />
    </svg>
    <path fill="none" strokeWidth="4" d="M42-8 35-17M30-13l10-8" />
    {/* Dach, tylna ściana kabiny i słupek przedniej szyby. */}
    <path fill={bg} strokeWidth="4" d="M-20-62q0-7 7-7h37q6 0 8 5l2 5h-54z" />
    <path fill={bg} strokeWidth="4" d="M-20-60h8V0h-8z" />
    <path fill="none" strokeWidth="8" d="M31-59 45-11" />
    <path fill="none" stroke={bg} strokeWidth="3" d="M31-58 44-12" />
    {/* Paka, drzwi i maska. */}
    <path fill={bg} strokeWidth="4" d="M-66-11h52l3 1h50q22 1 26 11 3 6 2 15h-14a19 19 0 0 0-36 0h-34a19 19 0 0 0-36 0h-13z" />
    <path fill="#17120e" stroke="none" opacity="0.22" d="M-64 6H65l1 8H54a19 19 0 0 0-38 0h-32a19 19 0 0 0-38 0h-10z" />
    <path fill="none" stroke="#fff" strokeWidth="3" opacity="0.65" d="M-61-6h38M47-5q8 1 10 5M-12-64h20" />
    <path fill="none" strokeWidth="2.5" d="M-13-9v21M29-9V6M-3-1h7" />
    <path fill="var(--metal)" strokeWidth="3" d="M58 9h11v7H58zM-70 9h9v7h-9z" />
    <path fill="#ff5a3c" strokeWidth="2.5" d="M-67-6h6v9h-6z" />
    <circle fill="#fff6d2" strokeWidth="3" cx="62" cy="2" r="5.5" />
  </svg>
)

const Wheel = () => (
  <svg viewBox="-20 -20 40 40" stroke="var(--ink)">
    <circle fill="#3a3440" strokeWidth="3.5" r="16.5" />
    <circle fill="none" stroke="#5c5468" strokeWidth="2.5" strokeDasharray="4 5" r="13" />
    <circle fill="var(--metal)" strokeWidth="2.5" r="8.5" />
    <path strokeWidth="2.5" d="M0-8V8M-7-4 7 4M-7 4 7-4" />
    <circle fill="#fff" strokeWidth="2" r="2.8" />
  </svg>
)
