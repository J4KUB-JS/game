import { memo, useId } from 'react'
import { CELLS, COLS, ROWS, isStool, xOf, yOf, type Power } from './logic.ts'
import css from './butelki.module.css'

// Rysunki planszy. Jedno pole ma 10 na 10 jednostek.
export const SIZE = 10
const at = (cell: number) => `translate(${xOf(cell) * SIZE + SIZE / 2} ${yOf(cell) * SIZE + SIZE / 2})`
const ALL = Array.from({ length: CELLS }, (_, cell) => cell)

/** Sala wokół planszy: podłoga baru i światło lampy. Stoi nieruchomo. */
export const Hall = memo(function Hall() {
  const id = useId()
  return (
    <svg className={css.hall} viewBox="0 0 100 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id={`${id}p`} width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="var(--floor)" />
          <path fill="var(--floor-dark)" d="M0 0h10v10H0zM10 10h10v10H10z" />
        </pattern>
        <radialGradient id={`${id}l`} cx="50" cy="78" r="95" gradientUnits="userSpaceOnUse">
          <stop offset="0.3" stopColor="#8fa8ff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#8fa8ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="180" fill={`url(#${id}p)`} />
      <rect width="100" height="180" fill={`url(#${id}l)`} />
    </svg>
  )
})

/** Deski parkietu i stołki. Rysuje się raz. */
export const Floor = memo(function Floor() {
  const wide = COLS * SIZE
  const tall = ROWS * SIZE
  return (
    <g>
      <rect x="-1" y="1.6" width={wide + 2} height={tall + 2} rx="3" className={css.shade} />
      <rect x="-1.2" y="-1.2" width={wide + 2.4} height={tall + 2.4} rx="3" className={css.rim} />
      <rect width={wide} height={tall} rx="2" className={css.floor} />
      {ALL.filter((cell) => (xOf(cell) + yOf(cell)) % 2 === 0).map((cell) => (
        <rect key={cell} x={xOf(cell) * SIZE} y={yOf(cell) * SIZE} width={SIZE} height={SIZE} className={css.tile} />
      ))}
      {ALL.filter((cell) => (cell * 7) % 5 < 2).map((cell) => (
        <path key={cell} d={`M${xOf(cell) * SIZE + 2} ${yOf(cell) * SIZE + 3 + (cell % 4)}q3-1 6 0`} className={css.grain} />
      ))}
      {ALL.filter(isStool).map((cell) => (
        <g key={cell} transform={at(cell)}>
          <ellipse cx="0.6" cy="1.3" rx="4.8" ry="4.6" className={css.shade} />
          <circle r="4.4" className={css.stool} />
          <circle r="3.1" className={css.cushion} />
          <path d="M2.5 1.7a3.1 3.1 0 0 1-3.6 1.2q2.6-.5 3.6-1.2z" className={css.shade} />
          <path d="M-1.9-.8q.5-1.3 1.8-1.4" className={css.shine} />
        </g>
      ))}
    </g>
  )
})

/** Skrzynka z piwem widziana z góry. */
export const Crate = memo(function Crate({ cell }: { cell: number }) {
  return (
    <g transform={at(cell)}>
      <rect x="-4" y="-3.2" width="9" height="8.8" rx="1.4" className={css.shade} />
      <rect x="-4.4" y="-4.4" width="8.8" height="8.8" rx="1.4" className={css.crate} />
      <path d="M-3.7 3.5h7.4M3.5-3.7v7.4" className={css.crateDark} />
      <path d="M-3.5 1.5v-4q0-1 1-1h4" className={css.crateShine} />
      {[-1.9, 1.9].map((x) =>
        [-1.9, 1.9].map((y) => (
          <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
            <circle r="1.45" className={css.cap} />
            <path d="M-.7-.2q.1-.5.6-.6" className={css.capShine} />
          </g>
        )),
      )}
    </g>
  )
})

export const Bottle = memo(function Bottle({ cell, color, fuse }: { cell: number; color: string; fuse: number }) {
  return (
    <g transform={at(cell)}>
      <ellipse cy="4" rx="3.2" ry="1" className={css.shade} />
      <g className={css.bottle} style={{ animationDuration: `${fuse}ms` }}>
        <g className={css.shake}>
          <path d="M-1.2-5h2.4v2.6q1.8 1 1.8 2.8V3.2q0 1-1 1h-4q-1 0-1-1V.4q0-1.8 1.8-2.8z" className={css.glass} />
          <path d="M1.3-2q1.3 1 1.3 2.4v2.8q0 .6-.6.6h-1z" className={css.shade} />
          <rect x="-1.5" y="-5.6" width="3" height="1.4" rx=".5" className={css.cork} />
          <rect x="-3" y="0" width="6" height="2.6" style={{ fill: color }} className={css.label} />
          <path d="M-2-.9q.2-.8 1-1.2" className={css.shine} />
        </g>
      </g>
    </g>
  )
})

/** Piana na wszystkich polach naraz: najpierw czarny kontur, potem biel, więc pola się zlewają. */
export const Splash = memo(function Splash({ cells }: { cells: number[] }) {
  return (
    <g className={css.splash}>
      {[css.foamInk, css.foam].map((look, i) => (
        <g key={i} className={look}>
          {cells.map((cell) => (
            <g key={cell} transform={at(cell)}>
              <circle r={i ? 5 : 5.8} />
              <circle cx="3.4" cy="-3" r={i ? 2 : 2.8} />
              <circle cx="-3.4" cy="3" r={i ? 2 : 2.8} />
            </g>
          ))}
        </g>
      ))}
    </g>
  )
})

const ICONS: Record<Power, string> = {
  // Krzyż ze strzałkami, butelka i but.
  piana: 'M0-3.2l1.4 1.6h-.8v1h1v-.8L3.2 0 1.6 1.4v-.8h-1v1h.8L0 3.2-1.4 1.6h.8v-1h-1v.8L-3.2 0l1.6-1.4v.8h1v-1h-.8z',
  butelka: 'M-.7-3.2H.7v1.6q1.1.6 1.1 1.8v2.2q0 .7-.7.7h-2.2q-.7 0-.7-.7V.2q0-1.2 1.1-1.8z',
  buty: 'M-2.4-2.8h2.6v2.6L3 1.1q.4.3.4 1.6h-5.8z',
}
export const PowerIcon = ({ kind }: { kind: Power }) => <path d={ICONS[kind]} className={css.icon} />

export const Prize = memo(function Prize({ cell, kind }: { cell: number; kind: Power }) {
  return (
    <g transform={at(cell)}>
      <g className={css.prize}>
        <ellipse cx=".5" cy="1.2" rx="4.1" ry="4" className={css.shade} />
        <circle r="4" className={css.coin} />
        <path d="M-2.9-1.1q.8-1.8 2.6-2" className={css.shine} />
        <PowerIcon kind={kind} />
      </g>
    </g>
  )
})
