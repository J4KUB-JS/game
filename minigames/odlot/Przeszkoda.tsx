import { memo } from 'react'
import { THICK } from './logic.ts'
import css from './odlot.module.css'

/** Zygzak prądu wzdłuż rury. */
const spark = (half: number, high: number) => {
  const count = Math.max(4, Math.round(half / 1.6))
  return Array.from({ length: count + 1 }, (_, i) => {
    const y = i === 0 || i === count ? 0 : i % 2 ? high : -high
    return `${(-half + (2 * half * i) / count).toFixed(2)},${y}`
  }).join(' ')
}

/** Neon: dwie lampy, a między nimi prąd. Jasna rura rozbija dokładnie tam, gdzie ją widać. */
export const Neon = memo(function Neon({ half, broken }: { half: number; broken: boolean }) {
  const long = half + 6
  return (
    <svg
      className={`${css.neon} ${broken ? css.broken : ''}`}
      viewBox={`${-long} -6 ${2 * long} 12`}
      style={{ left: `${-long}cqh`, top: '-6cqh', width: `${2 * long}cqh`, height: '12cqh' }}
      aria-hidden="true"
    >
      <path className={css.halo} d={`M${-half} 0H${half}`} strokeWidth={THICK * 2 + 4} />
      <path stroke="var(--ink)" d={`M${-half} 0H${half}`} strokeWidth={THICK * 2 + 1.4} />
      <path stroke="#19c3ee" d={`M${-half} 0H${half}`} strokeWidth={THICK * 2} />
      <polyline className={css.volt} points={spark(half, 1.1)} />
      <polyline className={`${css.volt} ${css.second}`} points={spark(half, -1.1)} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * half} 0) scale(${side} 1)`}>
          <rect className={css.ink} fill="var(--metal)" x="-2.2" y="-3" width="3.6" height="6" rx="0.9" />
          <path fill="var(--metal-dark)" d="M-1.8 1h2.8v1.5h-2.8z" />
          <circle className={css.ink} fill="var(--red)" cx="2.4" r="2.7" />
          <path fill="none" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" d="M1.3-.9q.4-.8 1.3-.8" />
        </g>
      ))}
    </svg>
  )
})

/** Złoty kapsel do złapania. */
export const Kapsel = memo(function Kapsel() {
  return (
    <svg className={css.cap} viewBox="-5 -5 10 10" aria-hidden="true">
      <circle fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="1.3 1" r="3.3" />
      <circle className={css.ink} fill="var(--bg)" r="2.9" />
      <circle fill="none" stroke="var(--beer-dark)" strokeWidth="0.6" r="1.8" />
      <path stroke="#fff" strokeWidth="0.8" strokeLinecap="round" fill="none" d="M-1.7-.7q.3-1 1.3-1.2" />
    </svg>
  )
})

/** Korek od szampana lecący w lewo, za nim smuga. */
export const Korek = memo(function Korek() {
  return (
    <svg className={css.cork} viewBox="-8 -6 26 12" aria-hidden="true">
      <path fill="#fff" opacity="0.75" d="M5-2.4 17-1 9 0l8 1.4L5 2.6z" />
      <path className={css.ink} fill="var(--wood)" d="M-1-2.6h6v5.2h-6z" />
      <path fill="var(--wood-dark)" d="M-.6 1h5.2v1.2H-.6zM1.5-1.6h1v1h-1z" />
      <path className={css.ink} fill="var(--red)" d="M-1-3.4h-1.6q-3.6 0-3.6 3.4t3.6 3.4H-1z" />
      <path stroke="#fff" strokeWidth="0.8" strokeLinecap="round" fill="none" d="M-4.6-.8q.4-1.3 1.8-1.4" />
    </svg>
  )
})

/** Plecak odrzutowy z dwóch puszek. Gracz ma go za plecami. */
export const Plecak = memo(function Plecak() {
  return (
    <svg className={css.pack} viewBox="0 0 12 14" aria-hidden="true">
      {[0.8, 5.6].map((x) => (
        <g key={x}>
          <path className={css.ink} fill="var(--metal-dark)" d={`M${x + 1} 10h3l.8 3h-4.6z`} />
          <rect className={css.ink} fill="var(--metal)" x={x} y="1" width="5" height="9.6" rx="1.3" />
          <path fill="var(--red)" d={`M${x + 0.4} 4h4.2v3.6h-4.2z`} />
          <path stroke="#fff" strokeWidth="0.7" strokeLinecap="round" d={`M${x + 1.3} 2.6v5.6`} />
        </g>
      ))}
    </svg>
  )
})
