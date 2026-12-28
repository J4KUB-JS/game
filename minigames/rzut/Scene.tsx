import { memo, type ReactNode } from 'react'
import { BALL, BALL_RADIUS, OVAL, THROWS, isHit, type Point } from './logic.ts'
import css from './rzut.module.css'

// Rysunki w SVG. Jedna szerokość pola rzutu to 100 jednostek, a bar i stół wychodzą poza nie aż do krawędzi ekranu.

const INK = 'var(--ink)'
/** Dalszy i bliższy brzeg blatu. Najmocniejszy rzut spada tuż przed dalszym. */
const FAR = 3
const NEAR = 167
const BOTTLES = ['#1f9d63', '#ff3d8b', '#2fd3c9', '#ffc928', '#d92b12', '#7a5be0']

function Shelf({ y, shift }: { y: number; shift: number }) {
  return (
    <g>
      {Array.from({ length: 34 }, (_, i) => {
        const h = 13 + ((i * 7 + shift) % 3) * 3
        return (
          <g key={i} transform={`translate(${-150 + i * 12} ${y})`}>
            <path fill={BOTTLES[(i * 5 + shift) % BOTTLES.length]} d={`M-1.7 ${-h}h3.4v4.4c0 2.3 2 2.7 2 5.4V0h-7.4v${-h + 9.8}c0-2.7 2-3.1 2-5.4z`} />
            <rect x="-3.4" y="-6.4" width="6.8" height="3" fill="#fff" opacity="0.55" />
          </g>
        )
      })}
      <rect x="-200" y={y} width="500" height="3.6" fill="var(--wood-dark)" stroke={INK} strokeWidth="1" />
    </g>
  )
}

/** Bar w głębi: ściana, półki i światło lampy. Nie zależy od gry, więc rysuje się raz. */
export const Room = memo(function Room() {
  return (
    <g>
      <rect fill="var(--wall)" x="-200" y="-300" width="500" height="320" />
      {Array.from({ length: 19 }, (_, i) => (
        <rect key={i} fill="var(--wall-dark)" x={-195 + i * 26} y="-300" width="13" height="320" />
      ))}
      <Shelf y={-46} shift={1} />
      <Shelf y={-16} shift={4} />
      <path d="M36-300h28L128 6H-28z" fill="var(--light)" opacity="0.18" />
    </g>
  )
})

/** Deski rozchodzą się w stronę gracza, bo na stół patrzymy z ukosa. */
const board = (x: number) => [50 + (x - 50) * 0.86, 50 + (x - 50) * 1.14]

/** Blat na całą szerokość ekranu i linia rzutu w kolorze gracza. */
export const Table = memo(function Table({ team }: { team: string }) {
  return (
    <g>
      <rect fill="var(--wood)" x="-200" y={FAR} width="500" height={NEAR - FAR} />
      {Array.from({ length: 9 }, (_, i) => {
        const [a, b] = board(-142 + i * 48)
        const [c, d] = board(-118 + i * 48)
        return <path key={i} fill="#c47d3c" d={`M${a} ${FAR}H${c}L${d} ${NEAR}H${b}z`} />
      })}
      {Array.from({ length: 17 }, (_, i) => {
        const [a, b] = board(-142 + i * 24)
        return <path key={i} d={`M${a} ${FAR}L${b} ${NEAR}`} stroke="var(--wood-dark)" strokeWidth="1.1" />
      })}
      <ellipse cx="50" cy="58" rx="66" ry="56" fill="var(--light)" opacity="0.2" />
      <g fill="none" stroke="var(--wood-dark)" strokeWidth="1.1" strokeLinecap="round">
        <path d="M-8 28q3 9 0 18M10 40q3 9 0 18M37 92q3 12-1 24M62 18q2 7 0 14M88 66q3 14 0 28M15 100q3 8 0 16M69 128q3 6 0 12M106 34q3 9 0 20M30 14q2 6 0 12M46 142q3 6 0 14" />
        {/* Mokre ślady po kuflach. */}
        <ellipse cx="86" cy="108" rx="9" ry="7.2" strokeWidth="1.6" opacity="0.6" strokeDasharray="42 6" />
        <ellipse cx="93" cy="101" rx="9" ry="7.2" strokeWidth="1.6" opacity="0.6" strokeDasharray="30 8" />
        <ellipse cx="8" cy="80" rx="8" ry="6.4" strokeWidth="1.6" opacity="0.6" strokeDasharray="22 5" />
      </g>
      {/* Dalszy brzeg ze światłem, bliższy z grubością blatu. */}
      <path d={`M-200 ${FAR}H300`} stroke={INK} strokeWidth="1.8" />
      <path d={`M-200 ${FAR + 2.4}H300`} stroke="#eab274" strokeWidth="1.6" />
      <rect fill="var(--wood-dark)" x="-200" y={NEAR} width="500" height="200" stroke={INK} strokeWidth="1.8" />
      <rect fill={INK} opacity="0.28" x="-200" y={NEAR + 1} width="500" height="4" />
      <path d={`M-200 ${NEAR - 2.6}H300`} stroke="#eab274" strokeWidth="1.6" />
      <path d="M-200 121H300" stroke={INK} strokeWidth="5.6" />
      <path d="M-200 121H300" stroke={team} strokeWidth="2.6" />
      <path d="M-200 120.3H300" stroke="#fff" strokeWidth="0.7" opacity="0.5" />
      <ellipse cx={BALL.x * 100} cy={BALL.y * 100 + 3} rx="11" ry="8" fill="var(--wood-dark)" opacity="0.75" />
    </g>
  )
})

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
  const [side, dark, inside] = golden ? ['var(--bg)', '#e09a00', '#a86f00'] : ['var(--red)', '#a81d08', '#7d1404']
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
          <ellipse cy={h * 0.14} rx={w * 0.84} ry={h * 0.8} fill="var(--beer)" />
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
          {/* Światło z lewej, cień własny po prawej. */}
          <path d={`M${w * 0.6} ${deep * 0.12 + h * 0.76}L${w * 0.42} ${deep * 0.94 + h * 0.52}L${w * 0.64} ${deep * 0.9 + h * 0.2}L${w * 0.93} ${deep * 0.12 + h * 0.3}Z`} fill={INK} opacity="0.2" />
          <path d={`M${-w * 0.7} ${deep * 0.2 + h * 0.68}L${-w * 0.56} ${deep * 0.76 + h * 0.52}`} stroke="#fff" strokeWidth={w * 0.1} strokeLinecap="round" opacity="0.75" />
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
        <circle r="5.5" fill={color} stroke={INK} strokeWidth="1.7" />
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
        const fill = score === undefined ? (last ? '#ffe89a' : '#fff') : isHit(score) ? 'var(--good)' : 'var(--red)'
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
