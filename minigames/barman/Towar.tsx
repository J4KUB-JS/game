import { memo } from 'react'
import shared from '../wspolne/wspolne.module.css'
import type { Kind } from './logic.ts'
import css from './barman.module.css'

const INK = '#17120e'
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const PRETZEL = 'M34 84Q66 62 78 42 86 18 66 17 50 18 50 40 50 18 34 17 14 18 22 42 34 62 66 84'

/** Rysunek rzeczy, którą rzuca barman. Wypełnia rodzica. */
export const Towar = memo(function Towar({ kind }: { kind: Kind }) {
  if (kind === 'kufel') return <div className={`${css.glass} ${shared.kufel}`} />
  if (kind === 'beczka') return <div className={`${css.barrel} ${shared.beczka}`} />
  if (kind === 'taca') {
    return (
      <div className={css.tray}>
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    )
  }
  return (
    <svg className={`${css.drawing} ${kind === 'korek' ? '' : css.spin}`} viewBox="0 0 100 100" aria-hidden="true">
      {kind === 'precel' && (
        <>
          <path d={PRETZEL} stroke={INK} strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d={PRETZEL} stroke="#b8651f" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M22 34l3 5M50 27l2-5M78 34l-4 5M27 62l5-3M73 62l-5-3M50 58v5" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      {kind === 'pizza' && (
        <>
          <circle cx="50" cy="50" r="43" fill="#d98a35" {...line} />
          <circle cx="50" cy="50" r="33" fill="#ffd94f" />
          <path d="M50 17v66M21 34l58 32M79 34 21 66" stroke="#d98a35" strokeWidth="3" />
          {[[36, 32], [64, 36], [70, 60], [46, 68], [29, 54]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="8" fill="#d92b12" stroke={INK} strokeWidth="3" />
          ))}
        </>
      )}
      {kind === 'korek' && (
        <>
          <path d="M30 6q20-9 40 0l-4 34q-1 8 6 14 8 8 8 20 0 20-30 20T20 74q0-12 8-20 7-6 6-14z" fill="#e0ae6c" {...line} />
          <path d="M27 72q23 12 46 0M34 40h32" stroke="#ffe45c" strokeWidth="7" strokeLinecap="round" />
          <path d="M42 16v14M57 18v9" stroke="#a06a2c" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
})
