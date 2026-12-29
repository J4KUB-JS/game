import { memo } from 'react'
import css from './shaker.module.css'

const BODY = 'M-12.5-6 -9.6 23.5Q-9.3 27 0 27T9.6 23.5L12.5-6z'
const DOME = 'M-12-11Q-11.5-20.5-5.5-22H5.5Q11.5-20.5 12-11z'
const CAP = 'M-5.5-22V-27.5Q-5.5-30 0-30T5.5-27.5V-22z'

/** Wspólne kolory. Wystarczy narysować raz na ekranie. */
export const Farby = memo(function Farby() {
  return (
    <svg className={css.paints} aria-hidden="true">
      <defs>
        <linearGradient id="shaker-metal">
          <stop offset="0" stopColor="#8b97a8" />
          <stop offset=".16" stopColor="#f7fbff" />
          <stop offset=".34" stopColor="#c3cedb" />
          <stop offset=".62" stopColor="#dfe7ef" />
          <stop offset=".84" stopColor="#8593a5" />
          <stop offset="1" stopColor="#5d6a7c" />
        </linearGradient>
        <linearGradient id="shaker-zar" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffd21f" />
          <stop offset=".35" stopColor="#ff6a1a" />
          <stop offset="1" stopColor="#e0200c" />
        </linearGradient>
      </defs>
    </svg>
  )
})

/** Shaker z buźką. `level` 0 spokojny, 1 nerwowy, 2 zaraz wybuchnie. Czerwień ustawia zmienna `--heat`. */
export const Shaker = memo(function Shaker({ level }: { level: number }) {
  return (
    <svg className={css.shaker} viewBox="-22 -34 44 68" aria-hidden="true">
      {level > 0 && (
        <g className={css.steam}>
          <circle cx="-15" cy="-13" r="4" />
          <circle cx="15" cy="-14" r="4.5" />
          <circle cx="-17" cy="-21" r="3" />
          <circle cx="17" cy="-23" r="3.3" />
        </g>
      )}
      {level > 1 && (
        <path className={css.spray} d="M-13-8-20-13M13-8 20-13M-13-10-17-19M13-10 17-19" />
      )}
      <g className={css.ink}>
        <path d={BODY} fill="url(#shaker-metal)" />
        <path d={DOME} fill="url(#shaker-metal)" />
        <path d={CAP} fill="url(#shaker-metal)" />
      </g>
      <g className={css.hot}>
        <path d={BODY} />
        <path d={DOME} />
        <path d={CAP} />
      </g>
      <path className={css.ink} d="M-13.5-11.5h27v5.5h-27z" fill="#e7edf4" />
      <path fill="#a4b0bf" d="M-12.5-8.5h25v1.8h-25z" />
      <path fill="none" stroke="var(--ink)" strokeWidth=".8" opacity=".45" d="M-9.5 20.5Q0 23.5 9.5 20.5M-4.5-24.5h9" />
      <path fill="#fff" opacity=".9" d="M-9.8-3.5h2.6L-6 17.5h-1.9zM-8.5-13.5q.3-3.5 2.5-5l1 .9q-1.5 1.6-1.6 4.1z" />
      {/* Buźka */}
      <circle className={css.ink} cx="-4.3" cy="4" r={level ? 3.6 : 3} fill="#fff" />
      <circle className={css.ink} cx="4.7" cy="4" r={level ? 3.6 : 3} fill="#fff" />
      <circle cx={level ? -4.3 : -3.7} cy="4.3" r={level > 1 ? 0.9 : 1.4} />
      <circle cx={level ? 4.7 : 5.3} cy="4.3" r={level > 1 ? 0.9 : 1.4} />
      {level === 0 && <path className={css.line} d="M-3 10.5q3.2 3.2 6.4 0" />}
      {level === 1 && <path className={css.line} d="M-3.6 12q1.2-1.8 2.5 0t2.5 0 2.5 0" />}
      {level > 1 && (
        <>
          <path className={css.line} d="M-8.5-1.8-2.5.8M9-1.8 3 .8" />
          <path className={css.ink} fill="#5b0d0d" d="M-4.5 10h9.4q.6 6.5-4.7 6.5T-4.5 10z" />
          <path fill="#fff" d="M-3.3 10.7h7v1.6h-7z" />
        </>
      )}
      {level > 0 && <path className={css.ink} style={{ strokeWidth: 1 }} fill="#7cd6ff" d="M9.5 6.5q2.6 3.4 0 4.8-2.6-1.4 0-4.8z" />}
    </svg>
  )
})

const SPLAT = Array.from({ length: 26 }, (_, i) => {
  const angle = (i / 26) * 2 * Math.PI
  const radius = i % 2 ? 26 : 40 + ((i * 7) % 9)
  return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`
}).join(' ')

/** Wybuch piany. Środek jest w (0, 0). */
export const Wybuch = memo(function Wybuch() {
  return (
    <svg className={css.boom} viewBox="-50 -50 100 100" aria-hidden="true">
      <polygon className={css.ink} points={SPLAT} fill="var(--red)" />
      <polygon points={SPLAT} fill="var(--bg)" transform="scale(.78)" />
      <path className={css.ink} fill="var(--foam)" d="M-18 6a10 10 0 0 1 2-17 12 12 0 0 1 20-6 11 11 0 0 1 17 9 10 10 0 0 1-3 17 11 11 0 0 1-17 6 11 11 0 0 1-19-9z" />
    </svg>
  )
})

/** Piana spływająca po ekranie temu, komu wybuchło w rękach. */
export const Piana = memo(function Piana() {
  return (
    <svg className={css.foam} viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
      <path fill="var(--foam)" stroke="var(--ink)" strokeWidth="1.2" d="M-2-2H102V30q-4 9-9 1-3-6-7 0v14q-4 8-8 0V28q-5-8-10 1v22q-4 7-8 0V30q-6-8-10 0v9q-4 7-8 0V29q-6-7-10 1v18q-4 8-8 0V28q-5-7-9 0v9q-4 7-8 0V29q-4-5-9 1z" />
      <g fill="#fff" stroke="var(--ink)" strokeWidth=".6" opacity=".8">
        <circle cx="14" cy="13" r="4" />
        <circle cx="46" cy="9" r="5" />
        <circle cx="77" cy="15" r="4.5" />
      </g>
    </svg>
  )
})
