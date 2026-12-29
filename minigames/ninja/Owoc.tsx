import { memo } from 'react'
import type { Kind } from './logic.ts'
import css from './ninja.module.css'

/** Skórka, jej cień i miąższ. Kolor soku to kolor miąższu. */
export const JUICE: Record<Kind, string> = {
  cytryna: '#ffe45c',
  limonka: '#a6e34b',
  pomarancza: '#ffa63d',
  grejpfrut: '#ff6f7d',
  butelka: '#fffaf0',
  zloty: '#fff3a0',
  bomba: '#17120e',
}
const SKIN: Partial<Record<Kind, [light: string, dark: string]>> = {
  cytryna: ['#ffd91f', '#e0a90b'],
  limonka: ['#4db82e', '#2f8a1d'],
  pomarancza: ['#ff8f1f', '#d9680a'],
  grejpfrut: ['#ff9b5c', '#e06a34'],
}

/** Cząstki cytrusa w przekroju. */
const SLICES = Array.from({ length: 8 }, (_, i) => {
  const point = (degrees: number, radius: number) =>
    `${(Math.cos((degrees * Math.PI) / 180) * radius).toFixed(2)} ${(Math.sin((degrees * Math.PI) / 180) * radius).toFixed(2)}`
  const from = i * 45 + 4
  return `M${point(from + 18.5, 1)}L${point(from, 6.3)}Q${point(from + 18.5, 7.3)} ${point(from + 37, 6.3)}Z`
}).join('')

function Whole({ kind }: { kind: Kind }) {
  if (kind === 'bomba') {
    return (
      <>
        <path className={css.fuse} d="M3-7.5q2-4 5.5-2.5" />
        <circle className={css.spark} cx="8.8" cy="-10" r="2" />
        <rect className={css.ink} x="-.4" y="-9.4" width="5" height="4" rx="1" fill="#5b5f73" transform="rotate(22)" />
        <circle className={css.ink} r="8" fill="#2e3042" />
        <path fill="#1c1d2a" d="M6.9-1.9A7.2 7.2 0 0 1-5 5.2 9.4 9.4 0 0 0 6.9-1.9z" />
        <path className={css.shine} d="M-5-1.5q.4-2.4 2.6-3.4" />
        <path className={css.cross} d="M-2.6-1.4 2.6 3.8M2.6-1.4-2.6 3.8" />
      </>
    )
  }
  if (kind === 'butelka') {
    return (
      <>
        <path className={css.ink} fill="#2f9e55" d="M-2-11.5h4v5.2q3.4 1.4 3.4 5V9.4q0 1.8-1.8 1.8h-7.2q-1.8 0-1.8-1.8v-10.7q0-3.6 3.4-5z" />
        <path fill="#1f7a3e" d="M2.4-5.2Q4.6-3.8 4.6-1.2V9.2q0 1.2-1.2 1.2H1.2q1.6-7 1.2-15.6z" />
        <path className={css.ink} fill="var(--light)" d="M-5.4.4H5.4v6H-5.4z" />
        <path className={css.ink} fill="var(--red)" d="M-2.6-13.2h5.2v2.6h-5.2z" />
        <path className={css.shine} d="M-3.4-2.6q.3-1.5 1.4-2.2" />
        <path fill="var(--red)" d="M0 1.4 1 3h1.8L1.4 4.2 2 5.8 0 4.8l-2 1 .6-1.6L-2.8 3H-1z" />
      </>
    )
  }
  if (kind === 'zloty') {
    return (
      <>
        <path className={css.ink} fill="#3da33a" d="M-1-7.6Q-6.4-9-6-12.6q3 .2 4 2-.6-3 1.8-4.8 2.6 1.8 2 4.8 1.2-1.8 4.4-2Q6.4-9 1-7.6z" />
        <ellipse className={css.ink} rx="6.8" ry="8.4" cy="1" fill="#ffd21f" />
        <path stroke="#d99a08" strokeWidth=".9" d="M-5.8-3 3.8 7.4M-6.4 2 .6 9M-3-6.4 6.2 3.4M5.8-3-3.8 7.4M6.4 2-.6 9M3-6.4-6.2 3.4" />
        <path className={css.shine} d="M-4-2.4q.6-2.2 2.2-3" />
      </>
    )
  }
  const [light, dark] = SKIN[kind]!
  return (
    <>
      {kind === 'cytryna' ? (
        <path className={css.ink} fill={light} d="M-11 0q2-1 3-3.2Q-5-7.6 0-7.6t8 4.4Q9-1 11 0 9 1 8 3.2 5 7.6 0 7.6T-8 3.2Q-9 1-11 0z" />
      ) : (
        <circle className={css.ink} r={kind === 'grejpfrut' ? 9 : 8} fill={light} />
      )}
      <path fill={dark} d="M6.9-1.9A7 7 0 0 1-4.8 5 9.4 9.4 0 0 0 6.9-1.9z" />
      {[[-1, 1.5], [2.5, -3], [-3.5, -.5], [1.8, 2.8]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r=".6" fill={dark} />
      ))}
      <path className={css.shine} d="M-4.8-2q.5-2 2.4-2.8" />
      {kind === 'pomarancza' && <path className={css.ink} fill="#3da33a" d="M0-7.4q.6-3.6 5-3.4-.4 3.6-5 3.4z" />}
    </>
  )
}

/** Przekrój: miąższ widać dopiero po cięciu. */
function Inside({ kind }: { kind: Kind }) {
  const skin = SKIN[kind]
  if (!skin) return <Whole kind={kind} />
  return (
    <>
      <circle className={css.ink} r="8.2" fill={skin[0]} />
      <circle r="7" fill="#fff6dc" />
      <path fill={JUICE[kind]} d={SLICES} />
    </>
  )
}

/** Rzucony owoc, butelka albo bomba. Środek jest w (0, 0). */
export const Owoc = memo(function Owoc({ kind }: { kind: Kind }) {
  return (
    <svg className={css.item} viewBox="-15 -15 30 30" aria-hidden="true">
      {(kind === 'zloty' || kind === 'bomba') && <circle r="13" className={kind === 'zloty' ? css.glow : css.threat} />}
      <Whole kind={kind} />
    </svg>
  )
})

/** Połówka po cięciu poziomym. `side` -1 to górna, 1 dolna. */
export const Polowka = memo(function Polowka({ kind, side }: { kind: Kind; side: 1 | -1 }) {
  return (
    <svg className={css.item} viewBox="-15 -15 30 30" aria-hidden="true" style={{ clipPath: side < 0 ? 'inset(0 0 50% 0)' : 'inset(50% 0 0 0)' }}>
      <Inside kind={kind} />
      <path stroke="var(--ink)" strokeWidth="1.4" d="M-8.6 0H8.6" />
    </svg>
  )
})

/** Wielki arbuz na finał. Każde cięcie zostawia na nim czerwoną szramę. */
export const Arbuz = memo(function Arbuz({ scars }: { scars: number[] }) {
  return (
    <svg className={css.melon} viewBox="-27 -27 54 54" aria-hidden="true">
      <circle className={css.ink} r="25" fill="#3da33a" />
      {[-17, -9, 0, 9, 17].map((x) => (
        <path key={x} fill="none" stroke="#1f6e28" strokeWidth="3" strokeLinejoin="round" d={`M${x * 0.5}-23.5 ${x - 1.5}-12 ${x + 1.5} 0 ${x - 1.5} 12 ${x * 0.5} 23.5`} />
      ))}
      <path className={css.shine} style={{ strokeWidth: 2.4 }} d="M-18-7q2-7 8-10.5" />
      {scars.map((angle, i) => (
        <g key={i} transform={`rotate(${angle}) translate(0 ${((i * 11) % 27) - 13})`}>
          <path fill="#fff6dc" stroke="var(--ink)" strokeWidth="1" d="M-16 0Q0-5.5 16 0 0 5.5-16 0z" />
          <path fill="#ff4a4a" d="M-13 0Q0-3.6 13 0 0 3.6-13 0z" />
          <path stroke="var(--ink)" strokeWidth="1.3" strokeLinecap="round" d="M-6 0h.8M0-.4h.8M6 .2h.8" />
        </g>
      ))}
    </svg>
  )
})
