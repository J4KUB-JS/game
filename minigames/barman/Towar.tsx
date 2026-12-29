import { memo, type ReactNode } from 'react'
import type { Kind } from './logic.ts'
import css from './barman.module.css'

const INK = '#17120e'
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const PRETZEL = 'M34 84Q66 62 78 42 86 18 66 17 50 18 50 40 50 18 34 17 14 18 22 42 34 62 66 84'
const SHOTS = ['#ff3d8b', '#2fd3c9', '#ffc928', '#ff3d8b', '#2fd3c9']

const kufel = (
  <>
    <path d="M66 42h9q13 0 13 13v12q0 13-13 13h-9" stroke={INK} strokeWidth="18" fill="none" />
    <path d="M62 42h13q13 0 13 13v12q0 13-13 13H62" stroke="#dfeaf5" strokeWidth="8" fill="none" />
    <path d="M12 26h56v56q0 10-10 10H22q-10 0-10-10z" fill="var(--beer)" />
    <path d="M55 26h13v56q0 10-10 10h-3z" fill="var(--beer-dark)" />
    <path d="M12 82h56q0 10-10 10H22q-10 0-10-10z" fill="#dfeaf5" />
    <path d="M23 46v26" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
    <path d="M12 26h56v56q0 10-10 10H22q-10 0-10-10z" fill="none" {...line} />
    <path d="M10 34Q0 22 12 14 18 4 30 9 41-1 51 9 65 5 68 17q10 9 1 17-7 6-13 0-2 14-8 14t-7-13q-8 6-14 0-8 6-17-1z" fill="var(--foam)" {...line} />
    <path d="M17 20q3-6 9-5" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.35" />
  </>
)

/** Beczka leży w poprzek. `w` to długość rysunku. */
const beczka = (w: number) => (
  <>
    <path d={`M14 4H${w - 14}q11 29 0 58H14Q3 33 14 4z`} fill="var(--wood)" />
    <path d={`M8 45H${w - 8}q-2 10-6 17H14Q9 55 8 45z`} fill="var(--wood-dark)" />
    <path d={`M10 21h${w - 20}M9 45h${w - 18}`} stroke="var(--wood-deep)" strokeWidth="3" />
    <path d={`M${w * 0.32} 13h${w * 0.36}`} stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.6" />
    {[w * 0.16, w * 0.84 - 13].map((x) => (
      <g key={x}>
        <rect x={x} y="3" width="13" height="60" fill="var(--metal)" />
        <rect x={x} y="44" width="13" height="19" fill="var(--metal-dark)" />
        <rect x={x} y="3" width="13" height="60" fill="none" {...line} strokeWidth="4" />
      </g>
    ))}
    <path d={`M14 4H${w - 14}q11 29 0 58H14Q3 33 14 4z`} fill="none" {...line} />
  </>
)

/** Srebrna taca z kieliszkami. */
const taca = (w: number, glasses: number) => (
  <>
    <rect x="3" y="20" width={w - 6} height="48" rx="24" fill="var(--metal-dark)" {...line} />
    <rect x="3" y="14" width={w - 6} height="46" rx="23" fill="var(--metal)" {...line} />
    <rect x="15" y="23" width={w - 30} height="28" rx="14" fill="#b9c2cc" />
    <path d={`M20 27q5-5 13-5h${w * 0.24}`} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
    {SHOTS.slice(0, glasses).map((color, i) => (
      <g key={i} transform={`translate(${((i + 0.5) / glasses) * (w - 40) + 20} 0)`}>
        <path d="M-13 3h26l-4 41H-9z" fill="#eaf3fb" />
        <path d="M-11.5 16h23L9 42H-9z" fill={color} />
        <path d="M-6 20l1 13" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
        <path d="M-13 3h26l-4 41H-9z" fill="none" {...line} strokeWidth="4" />
      </g>
    ))}
  </>
)

const precel = (
  <>
    <path d={PRETZEL} stroke={INK} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d={PRETZEL} stroke="#a9561a" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d={PRETZEL} transform="translate(-1.5 -2)" stroke="#cf7a2c" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M22 34l3 5M50 27l2-5M78 34l-4 5M27 62l5-3M73 62l-5-3M50 58v5" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </>
)

const pizza = (
  <>
    <circle cx="50" cy="50" r="44" fill="#d98a35" {...line} />
    <path d="M81 19a44 44 0 0 1-62 62 40 40 0 0 0 62-62z" fill="#b8651f" />
    <circle cx="50" cy="50" r="33" fill="#ffd94f" />
    <path d="M73 27a33 33 0 0 1-46 46 36 36 0 0 0 46-46z" fill="#f2bd2e" />
    <path d="M50 17v66M21 34l58 32M79 34 21 66" stroke="#d98a35" strokeWidth="3" />
    {[[36, 32], [64, 36], [70, 60], [46, 68], [29, 54]].map(([x, y]) => (
      <g key={x}>
        <circle cx={x} cy={y} r="8" fill="#d92b12" stroke={INK} strokeWidth="3" />
        <circle cx={x! - 2} cy={y! - 3} r="2" fill="#fff" opacity="0.7" />
      </g>
    ))}
  </>
)

const korek = (
  <>
    <path d="M30 6q20-9 40 0l-4 34q-1 8 6 14 8 8 8 20 0 20-30 20T20 74q0-12 8-20 7-6 6-14z" fill="#e0ae6c" {...line} />
    <path d="M58 6q6 0 10 2l-4 32q-1 9 6 16 7 8 7 18 0 15-22 17 9-18 2-34-3-9-1-20z" fill="#bd8545" />
    <path d="M27 72q23 12 46 0M34 40h32" stroke="var(--metal)" strokeWidth="7" strokeLinecap="round" />
    <path d="M41 14v16" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
  </>
)

/** Rysunek rzeczy, którą rzuca barman. Wypełnia szerokość rodzica, `maly` jest krótszy, na przyciski. */
export const Towar = memo(function Towar({ kind, maly }: { kind: Kind; maly?: boolean }) {
  const [w, h, art]: [number, number, ReactNode] =
    kind === 'kufel'
      ? [100, 95, kufel]
      : kind === 'beczka'
        ? [maly ? 104 : 172, 66, beczka(maly ? 104 : 172)]
        : kind === 'taca'
          ? [maly ? 110 : 268, 71, taca(maly ? 110 : 268, maly ? 2 : 5)]
          : [100, 100, kind === 'precel' ? precel : kind === 'pizza' ? pizza : korek]
  return (
    <div className={`${css.towar} ${css[kind]}`}>
      <i />
      <svg className={!maly && (kind === 'precel' || kind === 'pizza') ? css.spin : ''} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {art}
      </svg>
    </div>
  )
})
