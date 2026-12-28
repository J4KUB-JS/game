import { CENTER, type Tray } from './logic.ts'
import css from './taca.module.css'

// Rysunek w SVG. Pełna taca ma 270 jednostek szerokości, więc x szkła mnoży się przez 135.

const INK = 'var(--ink)'
const HALF = 135
const MAX_TILT = 1.3

export function Scene({ tray, half, color }: { tray: Tray; half: number; color: string }) {
  const angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, tray.tilt)) * 16
  const danger = Math.abs(tray.x) > half * 0.6
  const calm = Math.abs(tray.x) <= CENTER
  return (
    <svg className={css.svg} viewBox="0 0 360 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {/* Ręka kelnera w rękawie koloru gracza. */}
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M148 600V318h64V600Z" fill={color} />
        <path d="M142 296h76v26h-76Z" fill="#fff" />
        <circle cx="180" cy="309" r="4" fill={INK} stroke="none" />
      </g>
      <g transform={`rotate(${angle} 180 250)`}>
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M150 298q-14-20-32-42 4-10 16-4l18 12-4-24h64l-4 24 18-12q12-6 16 4-18 22-32 42Z" fill="#fff" />
          <path d="M166 246v16M180 246v20M194 246v16" strokeWidth="4" />
          <path d={`M${180 - half * HALF} 222h${half * HALF * 2}l-14 20H${194 - half * HALF}Z`} fill="#c9d3dc" />
          <path d={`M${190 - half * HALF} 229h${half * HALF * 1.1}`} stroke="#fff" strokeWidth="4" />
          <rect x={180 - half * HALF - 6} y="215" width={half * HALF * 2 + 12} height="10" rx="5" fill="#eef2f5" />
          {/* Podstawka: szkło trzymane na niej buduje serię. */}
          <rect className={calm && !tray.fallen ? css.glow : ''} x={180 - CENTER * HALF - 14} y="209" width={CENTER * HALF * 2 + 28} height="9" rx="4" fill="#ffc928" />
        </g>
        <g transform={`translate(${180 + tray.x * HALF} 209)`}>
          <g className={tray.fallen ? (tray.x < 0 ? css.left : css.right) : ''}>
            <Glass angle={angle} speed={tray.v} mood={tray.fallen ? 'scream' : danger ? 'scared' : 'happy'} />
          </g>
        </g>
      </g>
    </svg>
  )
}

function Glass({ angle, speed, mood }: { angle: number; speed: number; mood: 'happy' | 'scared' | 'scream' }) {
  // Piwo zostaje w poziomie, gdy szkło się przechyla, a przy ruchu chlupie.
  const surface = -angle - Math.max(-1, Math.min(1, speed)) * 14
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <clipPath id="taca-szklo">
        <path d="M-32-108H32L25 0H-25Z" />
      </clipPath>
      <path d="M-32-108H32L25 0H-25Z" fill="#e9dff2" />
      <g clipPath="url(#taca-szklo)">
        <g transform={`rotate(${surface} 0 -82)`} stroke="none">
          <rect x="-80" y="-82" width="160" height="150" fill="#f29a1f" />
          <rect x="-80" y="-94" width="160" height="17" fill="#fff" />
          {[-24, -6, 14, 28].map((x, i) => (
            <circle key={x} cx={x} cy={-78 + (i % 2) * 3} r="7" fill="#fff" />
          ))}
        </g>
        <path d="M-20-66l4 52" stroke="#ffe0a0" strokeWidth="6" />
      </g>
      <path d="M-32-108H32L25 0H-25Z" fill="none" />
      {mood === 'happy' ? (
        <path d="M-9-48q9 10 18 0" fill="none" strokeWidth="4" />
      ) : (
        <ellipse cy="-40" rx={mood === 'scream' ? 9 : 6} ry={mood === 'scream' ? 13 : 6} fill="#7d1404" strokeWidth="4" />
      )}
      {[-11, 11].map((x) => (
        <g key={x} strokeWidth="3">
          <circle cx={x} cy="-60" r={mood === 'happy' ? 6 : 8} fill="#fff" />
          <circle cx={x + Math.max(-3, Math.min(3, speed * 6))} cy="-59" r="2.8" fill={INK} stroke="none" />
        </g>
      ))}
    </g>
  )
}
