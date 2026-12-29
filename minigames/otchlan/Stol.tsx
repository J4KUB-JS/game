import { memo, type Ref } from 'react'
import css from './otchlan.module.css'

const TEETH = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * 2 * Math.PI
  const radius = i % 2 ? 15 : 18
  return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`
}).join(' ')

/** Blat z góry. Kufel rysuje `<canvas>` nad nim, a przy zanurzeniu cały blat rośnie razem z kuflem. */
export const Stol = memo(function Stol({ ref }: { ref: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className={css.stol} viewBox="0 0 360 590" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect fill="var(--wood)" x="-400" y="-400" width="1160" height="1400" />
      <ellipse fill="#fff" opacity="0.13" cx="150" cy="250" rx="235" ry="300" />
      {[-68, 20, 108, 196, 284, 372].map((x) => (
        <path key={x} className={css.deska} d={`M${x}-400V1000`} />
      ))}
      <path
        className={css.sloj}
        d="M52 6q8 40-2 84M66 470q-9 50 3 116M150 20q10 24 2 56M136 500q8 30-1 70M240 8q-9 40 2 80M228 480q10 48-2 100M318 30q8 26 0 66M330 478q-8 34 2 60M262 520q-5 30 2 60"
      />
      <path className={css.sloj} d="M168 556q0-13 9-13t9 13-9 13-9-13z" />
      <circle className={css.slad} cx="292" cy="34" r="43" />
      <path className={css.slad} d="M24 560a44 44 0 0 1 74-34" />
      <g transform="translate(298 64) rotate(20)">
        <circle fill="var(--ink)" opacity="0.28" cx="4" cy="6" r="18" />
        <polygon className={css.ink} fill="var(--good)" points={TEETH} />
        <circle fill="none" stroke="#fff" strokeWidth="3" r="9" />
      </g>
      {/* Podstawka pod kufel */}
      <g transform="translate(302 522) rotate(-14)">
        <rect fill="var(--ink)" opacity="0.28" x="-20" y="-17" width="46" height="46" rx="9" />
        <rect className={css.ink} fill="var(--foam)" x="-23" y="-23" width="46" height="46" rx="9" />
        <path fill="var(--ink)" opacity="0.12" d="M12-21h2q7 0 7 7v28q0 7-7 7h-28q-7 0-7-5 30 2 33-37z" />
        <circle fill="none" stroke="var(--red)" strokeWidth="3" r="14" />
        <path fill="var(--beer)" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" d="M-6-6H5V7H-6ZM5-3h4v7H5" />
      </g>
    </svg>
  )
})
