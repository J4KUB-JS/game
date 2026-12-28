import type { ReactNode } from 'react'
import { BALL, BALL_RADIUS, OVAL, THROWS, isHit, type Point } from './logic.ts'
import css from './rzut.module.css'

// Rysunki w SVG. Jedna szerokość stołu to 100 jednostek.

const INK = 'var(--ink)'

export function Table({ team, golden }: { team: string; golden: boolean }) {
  const [wood, plank, light] = golden ? ['#4a2a63', '#38204d', '#6a4289'] : ['#d98a45', '#b96d2e', '#eaa663']
  return (
    <g>
      <rect x="1.5" y="1.5" width="97" height="157" rx="9" fill={wood} stroke={INK} strokeWidth="3" />
      {[25, 50, 75].map((x) => (
        <path key={x} d={`M${x} 3v154`} stroke={plank} strokeWidth="1.2" />
      ))}
      {[
        [10, 40, 18],
        [36, 96, 26],
        [61, 22, 14],
        [87, 70, 30],
        [15, 118, 16],
        [66, 128, 12],
      ].map(([x, y, length]) => (
        <path key={x} d={`M${x} ${y}q3 ${length! / 2} 0 ${length}`} fill="none" stroke={light} strokeWidth="1.4" strokeLinecap="round" />
      ))}
      {/* Mokre ślady po kuflach. */}
      <g fill="none" stroke={light} strokeWidth="1.5">
        <ellipse cx="82" cy="112" rx="9" ry="7.5" strokeDasharray="34 6" />
        <ellipse cx="17" cy="84" rx="8" ry="6.5" strokeDasharray="22 5" />
      </g>
      {/* Linia rzutu w kolorze gracza. */}
      <path d="M3 121h94" stroke={INK} strokeWidth="5" />
      <path d="M3 121h94" stroke={team} strokeWidth="2.6" />
      <ellipse cx={BALL.x * 100} cy={BALL.y * 100 + 3} rx="10" ry="8" fill={plank} />
    </g>
  )
}

export function Hint() {
  return (
    <g className={css.hint} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {[114, 106, 98].map((y) => (
        <path key={y} d={`M44 ${y}l6-6 6 6`} />
      ))}
    </g>
  )
}

interface CupProps {
  at: Point
  r: number
  golden: boolean
  hit: boolean
  /** Piłka w środku: nad piwem, ale za przednią ścianką. */
  children: ReactNode
}

export function Cup({ at, r, golden, hit, children }: CupProps) {
  const w = r * 100
  const h = w * OVAL
  const deep = w * 1.5
  const [side, dark, inside] = golden ? ['#ffc928', '#e09a00', '#a86f00'] : ['#d92b12', '#a81d08', '#7d1404']
  const rim = Math.max(1.4, w * 0.13)
  /** Pas ścianki między dwiema wysokościami, od 0 przy brzegu do 1 przy dnie. */
  const band = (from: number, to: number) => {
    const wide = (t: number) => w * (1 - 0.3 * t)
    const a = wide(from)
    const b = wide(to)
    return `M${-a} ${deep * from}A${a} ${a * OVAL} 0 0 0 ${a} ${deep * from}L${b} ${deep * to}A${b} ${b * OVAL} 0 0 1 ${-b} ${deep * to}Z`
  }
  return (
    <g transform={`translate(${at.x * 100} ${at.y * 100})`}>
      <g className={css.enter}>
        {golden && (
          <g className={css.rays}>
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M0 0L-4-40H4Z" transform={`rotate(${i * 30})`} fill="#ffc928" opacity="0.35" />
            ))}
          </g>
        )}
        <ellipse cx={w * 0.25} cy={deep + h * 0.3} rx={w * 0.95} ry={h * 0.75} fill={INK} opacity="0.25" />
        <g className={hit ? css.wobble : ''}>
          <ellipse data-testid="rzut-kubek" rx={w} ry={h} fill={inside} />
          <ellipse cy={h * 0.14} rx={w * 0.84} ry={h * 0.8} fill="#f29a1f" />
          <path d={`M${-w * 0.55} ${h * 0.1}a${w * 0.6} ${h * 0.55} 0 0 1 ${w * 0.5} ${-h * 0.5}`} fill="none" stroke="#ffe0a0" strokeWidth={w * 0.09} strokeLinecap="round" />
          {[
            [0.35, 0.3, 0.13],
            [0.52, 0.05, 0.08],
            [-0.3, 0.5, 0.1],
          ].map(([x, y, size]) => (
            <circle key={x} cx={w * x!} cy={h * y!} r={w * size!} fill="#fff" />
          ))}
          {hit && <ellipse className={css.ring} rx={w * 0.8} ry={h * 0.75} fill="none" stroke="#fff" strokeWidth="2" />}
          {children}
          <path d={band(0, 1)} fill={side} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d={band(0.4, 0.62)} fill="#fff" />
          <path d={band(0.84, 0.99)} fill={dark} />
          <ellipse rx={w} ry={h} fill="none" stroke={INK} strokeWidth={rim + 2} />
          <ellipse rx={w} ry={h} fill="none" stroke="#fff" strokeWidth={rim} />
        </g>
      </g>
    </g>
  )
}

interface BallProps {
  at: Point
  up: number
  color: string
  fire: boolean
  shadow: boolean
  /** Od 0 do 1: jak głęboko piłka jest już w kubku. */
  sunk: number
  spin: number
}

export function Ball({ at, up, color, fire, shadow, sunk, spin }: BallProps) {
  const size = BALL_RADIUS * 100 * (1 + Math.max(0, up) * 1.8) * (1 - sunk * 0.35)
  if (sunk === 1) return null
  if (!shadow) {
    // W kubku początkiem układu jest środek otworu, a piłka tonie prosto w dół.
    return <circle cy={-up * 60} r={size} fill={color} stroke={INK} strokeWidth="1.4" />
  }
  const x = at.x * 100
  const y = at.y * 100
  return (
    <g>
      <ellipse cx={x} cy={y + 4} rx={5 - up * 5} ry={3.4 - up * 4} fill={INK} opacity="0.3" />
      <g transform={`translate(${x} ${y - up * 100}) scale(${size / 5.5})`}>
        {fire && <path className={css.flame} d="M-7 1C-8-6-3-8-4-14 1-11 2-9 3-12 7-7 8-4 7 1 6 9-6 9-7 1Z" fill="#f25a12" stroke={INK} strokeWidth="1.2" />}
        <circle r="5.5" fill={color} stroke={INK} strokeWidth="1.4" />
        <path d="M-5 0Q0 3 5 0" fill="none" stroke={INK} strokeWidth="0.9" opacity="0.5" transform={`rotate(${spin})`} />
        <circle cx="-1.8" cy="-2" r="1.3" fill="#fff" />
      </g>
    </g>
  )
}

/** Pięć małych kubków: co już było, który teraz i co zostało. */
export function Marks({ scores, current }: { scores: number[]; current: number }) {
  return (
    <svg className={css.marks} viewBox="0 0 150 32" role="img" aria-label={`Rzut ${current + 1} z ${THROWS}`}>
      {Array.from({ length: THROWS }, (_, i) => {
        const score = scores[i]
        const last = i === THROWS - 1
        const fill = score === undefined ? (last ? '#ffe89a' : '#fff') : isHit(score) ? '#1f9d4d' : '#17120e'
        return (
          <g key={i} transform={`translate(${i * 30 + 4} ${i === current ? 2 : 5})`} stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 1h20l-3 23H4Z" fill={fill} />
            {score === undefined ? (
              last && (
                <text className={css.double} x="11" y="17">
                  ×2
                </text>
              )
            ) : isHit(score) ? (
              <path d="M7 12l3 4 6-8" fill="none" stroke="#fff" strokeWidth="3" />
            ) : (
              <path d="M7 8l8 8M15 8l-8 8" stroke="#fff" />
            )}
          </g>
        )
      })}
    </svg>
  )
}
