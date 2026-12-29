import { memo } from 'react'
import { GATE_WIDTH, HEIGHT } from './logic.ts'
import css from './odlot.module.css'

const W = GATE_WIDTH

/**
 * Kran od góry i wysoka szklanka od dołu. (0, 0) to lewa krawędź i środek przejścia.
 * Kontur mieści się w szerokości bramy, więc rozbija dokładnie to, co widać.
 */
export const Obstacle = memo(function Obstacle({ gap, broken }: { gap: number; broken: boolean }) {
  const half = gap / 2
  return (
    <svg className={`${css.obstacle} ${broken ? css.broken : ''}`} viewBox={`-2 -${HEIGHT + 10} 16 ${2 * HEIGHT + 20}`} aria-hidden="true">
      <g className={css.tap} transform={`translate(0 ${-half})`}>
        <rect className={css.ink} fill="var(--metal)" x="2" y="-130" width={W - 4} height="126" />
        <path fill="var(--metal-dark)" d="M7.4-130h2.2V-6H7.4z" />
        <path className={css.shine} d="M3.9-130v112" />
        {[-62, -36].map((y) => (
          <g key={y}>
            <rect className={css.ink} fill="var(--metal-dark)" x="1.1" y={y} width={W - 2.2} height="4.4" rx="1" />
            <path className={css.shine} d={`M3 ${y + 1.7}h2.6`} />
          </g>
        ))}
        {/* Drewniana rączka */}
        <path className={css.ink} fill="var(--wood)" d="M4.4-10 3.4-23q0-3 2.6-3t2.6 3L7.6-10z" />
        <path fill="var(--wood-dark)" d="M6.5-10.4 7-25.2q1.2.5 1.2 2.4l-.9 12.4z" />
        <path className={css.shine} d="M4.7-22.5l.3 5" />
        {/* Wylewka */}
        <rect className={css.ink} fill="var(--metal)" x="1.2" y="-11.4" width={W - 2.4} height="7" rx="1.4" />
        <path fill="var(--metal-dark)" d="M8-11h1.4q1 0 1 1v5H8z" />
        <rect className={css.ink} fill="var(--metal-dark)" x="0.45" y="-5.2" width={W - 0.9} height="4.75" rx="1.2" />
        <path className={css.shine} d="M2.6-9.4v2.6M2.4-3h3.4" />
      </g>
      <g className={css.glass} transform={`translate(0 ${half})`}>
        <path className={css.ink} fill="#dcebf7" d={`M.5 3h${W - 1}l-.5 127H1z`} />
        <path fill="var(--beer)" d="M1.9 5h8.2v125H1.9z" />
        <path fill="var(--beer-dark)" d="M7.9 5h2.2v125H7.9z" />
        <path className={css.shine} d="M3.3 10v22M3.3 36v5" />
        {[13, 21, 30, 38, 49, 60].map((y, i) => (
          <circle key={y} fill="var(--foam)" opacity="0.85" cx={5 + ((i * 3) % 4)} cy={y} r={i % 2 ? 0.6 : 0.85} />
        ))}
        <path
          className={css.ink}
          fill="var(--foam)"
          d={`M.45 5.4V2.4Q.45.45 2.4.45h${W - 4.8}q1.95 0 1.95 1.95v3q-1 2.2-2.6.6-.4 4.6-2.2 4.6T5.4 6.3Q3.9 8.4 2.9 6.3 1.4 7.4.45 5.4z`}
        />
        <path fill="#e6d9c2" d="M8.6 1.1h1.2q1.1 0 1.1 1.2v2.9q-.8 1.3-1.8.1z" />
        <path stroke="#fff" strokeWidth="1" strokeLinecap="round" d="M2.4 2.4h2.4" />
      </g>
    </svg>
  )
})

/** Bąbelek do złapania. */
export const Bubble = memo(function Bubble() {
  return (
    <svg className={css.bubble} viewBox="-5 -5 10 10" aria-hidden="true">
      <circle fill="var(--beer)" r="3.6" />
      <path fill="var(--beer-dark)" d="M1.8-3.1a3.6 3.6 0 0 1-4.3 5.7A4.6 4.6 0 0 0 1.8-3.1z" />
      <circle className={css.ink} fill="none" r="3.6" />
      <path stroke="#fff" strokeWidth="1" strokeLinecap="round" fill="none" d="M-2.1-.6q.2-1.4 1.6-1.7M1.4 1.5h.01" />
    </svg>
  )
})
