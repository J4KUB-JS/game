import { memo } from 'react'
import { TALL, type Track } from './maps.ts'
import { spikeSize } from './logic.ts'
import css from './kostka.module.css'

/** Mapa rysuje się kawałkami tej szerokości, bo cała naraz jest za ciężka dla telefonu. */
export const CHUNK = 12
/** Ile kratek widać nad i pod podłogą. */
export const ABOVE = 9.5
export const BELOW = 3

const at = (track: Track, x: number) => ((x % track.length) + track.length) % track.length
const top = (y: number) => -y - 1

/** Kostka lodu w kolorze gracza. Bok ma jedną kratkę. */
export const Kostka = memo(function Kostka({ bg, ink, dead }: { bg: string; ink: string; dead?: boolean }) {
  return (
    <svg className={css.cube} viewBox="-50 -50 100 100" aria-hidden="true">
      <rect x="-46" y="-46" width="92" height="92" rx="15" fill={bg} stroke="var(--ink)" strokeWidth="9" />
      <path fill="#fff" opacity=".32" d="M-41-30q0-11 11-11h60q-55 8-61 63h-10z" />
      <path fill="#17120e" opacity=".16" d="M41 30q0 11-11 11h-60q55-8 61-63h10z" />
      <path fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".85" d="M-33-18v-6q0-9 9-9h9" />
      {dead ? (
        <path fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round" d="M-22-14l14 14m0-14-14 14M10-14l14 14m0-14-14 14M-14 24q14-12 28 0" />
      ) : (
        <>
          <circle cx="-10" cy="-6" r="12" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
          <circle cx="22" cy="-6" r="12" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
          <circle cx="-6" cy="-5" r="5.5" fill="#17120e" />
          <circle cx="26" cy="-5" r="5.5" fill="#17120e" />
          <path fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round" d="M-10 21q16 13 31 0" />
        </>
      )}
    </svg>
  )
})

const Kolec = ({ x, y, hang, tall, half }: { x: number; y: number; hang: boolean; tall: number; half: number }) => {
  // Rysunek jest trochę większy od tego, co naprawdę kłuje, żeby pudło nigdy nie wyglądało niesprawiedliwie.
  const high = Math.min(1, tall + 0.32)
  const wide = 0.32 + half * 0.8
  return (
    <g transform={`translate(${x + 0.5} ${hang ? -y - 1 : -y}) scale(1 ${hang ? -1 : 1})`}>
      <path className={css.spike} d={`M${-wide} 0 0 ${-high} ${wide} 0z`} />
      <path className={css.spikeLight} d={`M${-wide * 0.55}-.1-.02 ${-high * 0.72} .04-.1z`} />
    </g>
  )
}

export const Kawalek = memo(function Kawalek({ track, index, handicap }: { track: Track; index: number; handicap: number }) {
  const from = index * CHUNK
  const cell = (x: number, y: number) => (from + x < 0 ? '.' : (track.cells[at(track, from + x)]![y] ?? '.'))
  const hole = (x: number) => cell(x, 0) === '_'
  const flipped = (x: number) => from + x >= 0 && track.flipped[at(track, from + x)]!
  const columns = Array.from({ length: CHUNK }, (_, x) => x)
  const rows = Array.from({ length: TALL }, (_, y) => y)
  const size = spikeSize(handicap)
  return (
    <svg className={css.chunk} viewBox={`0 ${-ABOVE} ${CHUNK} ${ABOVE + BELOW}`} aria-hidden="true">
      {columns.map((x) => (
        <g key={x}>
          {!hole(x) && (
            <>
              <path className={css.floor} d={`M${x - 0.01} 0h1.02v${BELOW}h-1.02z`} />
              {(from + x) % 2 === 0 && <path className={css.shade} d={`M${x} .25h1v${BELOW}h-1z`} />}
              <path className={css.edge} d={`M${x - 0.02} .04h1.04`} />
              {hole(x - 1) && <path className={css.edge} d={`M${x + 0.04} 0v${BELOW}`} />}
              {hole(x + 1) && <path className={css.edge} d={`M${x + 0.96} 0v${BELOW}`} />}
            </>
          )}
          {hole(x) && (
            <>
              <path className={css.pit} d={`M${x - 0.01} ${BELOW - 1.2}q.25-.3.5 0t.52 0v1.3h-1.02z`} />
              <path className={css.wave} d={`M${x} ${BELOW - 1.2}q.25-.3.5 0t.5 0`} />
            </>
          )}
          {flipped(x) && (
            <>
              <path className={css.floor} d={`M${x - 0.01} ${-ABOVE}h1.02v${ABOVE - TALL}h-1.02z`} />
              <path className={css.edge} d={`M${x - 0.02} ${-TALL - 0.04}h1.04`} />
            </>
          )}
        </g>
      ))}
      {columns.flatMap((x) =>
        rows.map((y) => {
          const kind = cell(x, y)
          const key = `${x}/${y}`
          if (kind === '#') {
            const open = (dx: number, dy: number) => cell(x + dx, y + dy) !== '#'
            return (
              <g key={key}>
                <path className={css.box} d={`M${x - 0.01} ${top(y) - 0.01}h1.02v1.02h-1.02z`} />
                <path className={css.plank} d={`M${x + 0.2} ${top(y) + 0.2}h.6v.6h-.6z`} />
                {open(0, 1) && <path className={css.edge} d={`M${x - 0.02} ${top(y) + 0.05}h1.04`} />}
                {open(0, -1) && y > 0 && <path className={css.edge} d={`M${x - 0.02} ${top(y) + 0.95}h1.04`} />}
                {open(-1, 0) && <path className={css.edge} d={`M${x + 0.05} ${top(y)}v1`} />}
                {open(1, 0) && <path className={css.edge} d={`M${x + 0.95} ${top(y)}v1`} />}
              </g>
            )
          }
          if (kind === '^' || kind === 'v') return <Kolec key={key} x={x} y={y} hang={kind === 'v'} {...size} />
          if (kind === 'p') {
            return (
              <g key={key} transform={`translate(${x + 0.5} ${-y})`}>
                <path className={css.pad} d="M-.46 0Q-.4-.34 0-.34T.46 0z" />
                <path className={css.beam} d="M-.3-.45V-1.1M0-.5V-1.5M.3-.45V-1.1" />
              </g>
            )
          }
          if (kind === 'o') {
            return (
              <g key={key} transform={`translate(${x + 0.5} ${-y - 0.5})`}>
                <circle className={css.halo} r=".78" />
                <circle className={css.orb} r=".42" />
                <circle r=".14" cx="-.13" cy="-.13" fill="#fff" />
              </g>
            )
          }
          return null
        }),
      )}
      {columns.map((x) => {
        const kind = cell(x, 0)
        if (kind !== 'u' && kind !== 'd') return null
        const color = kind === 'u' ? '#ffe45c' : '#5fd4ff'
        return (
          <g key={`portal-${x}`} transform={`translate(${x + 0.5} ${-TALL / 2})`}>
            <ellipse rx=".62" ry="4" fill={color} opacity=".35" />
            <ellipse rx=".5" ry="3.85" fill="none" stroke="var(--ink)" strokeWidth=".34" />
            <ellipse rx=".5" ry="3.85" fill="none" stroke={color} strokeWidth=".17" />
            <path className={css.arrows} stroke={color} transform={`scale(1 ${kind === 'u' ? 1 : -1})`} d="M-.28 1.7 0 1.35.28 1.7M-.28.5 0 .15.28.5M-.28-.7 0-1.05.28-.7" />
          </g>
        )
      })}
    </svg>
  )
})

/** Dalszy plan: półki z butelkami. Przesuwa się wolniej niż trasa. */
export const Tlo = memo(function Tlo() {
  const shelf = (y: number, shift: number) => (
    <g transform={`translate(${shift} ${y})`}>
      <path d="M0 0h200v4H0z" />
      {[8, 27, 40, 66, 82, 108, 121, 147, 166, 184].map((x, i) =>
        i % 3 === 1 ? (
          <path key={x} d={`M${x} 0v-20h13v5h6v10h-6v5z`} />
        ) : i % 3 === 2 ? (
          <path key={x} d={`M${x + 3} 0v-2h4v-9l-7-10h18l-7 10v9h4v2z`} />
        ) : (
          <path key={x} d={`M${x} 0v-17q0-5 4-7v-10h5v10q4 2 4 7v17z`} />
        ),
      )}
    </g>
  )
  return (
    <svg className={css.far} viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true">
      {[0, 200].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          {shelf(42, 0)}
          {shelf(92, 0)}
          {shelf(142, 0)}
        </g>
      ))}
    </svg>
  )
})
