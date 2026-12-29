import { memo, type ReactNode } from 'react'
import { TALL, type Style, type Track } from './maps.ts'
import { spikeSize } from './logic.ts'
import css from './kostka.module.css'

/** Mapa rysuje się kawałkami tej szerokości, bo cała naraz jest za ciężka dla telefonu. */
export const CHUNK = 12
/** Ile kratek widać nad i pod podłogą. */
export const ABOVE = 9.5
/** Rysuje się więcej, niż widać w środku: na wysokim telefonie świat ciągnie się w górę i w dół. */
const ROOF = 15
const DEEP = 9

const at = (track: Track, x: number) => ((x % track.length) + track.length) % track.length
const top = (y: number) => -y - 1

/** Kostka lodu w kolorze gracza. Bok ma jedną kratkę. W locie otwiera buzię. */
export const Kostka = memo(function Kostka({ bg, ink }: { bg: string; ink: string }) {
  return (
    <svg className={css.cube} viewBox="-50 -50 100 100" aria-hidden="true">
      <rect x="-46" y="-46" width="92" height="92" rx="17" fill={bg} stroke="var(--ink)" strokeWidth="9" />
      <path fill="#fff" opacity=".38" d="M-41-29q0-12 12-12h58q12 0 12 12l-10 5q0-7-7-7h-48q-7 0-7 7v48q0 7 7 7l-5 10q-12 0-12-12z" />
      <path fill="#17120e" opacity=".22" d="M41 29q0 12-12 12h-58l5-10h48q7 0 7-7v-48l10-5z" />
      <path fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" d="M-34-20v-5q0-9 9-9h7M-7-34h2" />
      <path fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" d="M31 12 22 21l3 8M-29 30l7-6" />
      <circle cx="-10" cy="-7" r="13" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
      <circle cx="21" cy="-7" r="13" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
      <circle cx="-6" cy="-6" r="6" fill="#17120e" />
      <circle cx="25" cy="-6" r="6" fill="#17120e" />
      <circle cx="-4" cy="-9" r="2" fill="#fff" />
      <circle cx="27" cy="-9" r="2" fill="#fff" />
      <path className={css.smile} stroke={ink} d="M-9 19q15 14 29 0" />
      <ellipse className={css.wow} cx="6" cy="22" rx="8" ry="9" />
    </svg>
  )
})

/** Kolec to odłamek szkła: ciemna i jasna ścianka z błyskiem. */
const Kolec = ({ x, y, hang, tall, half }: { x: number; y: number; hang: boolean; tall: number; half: number }) => {
  // Rysunek jest trochę większy od tego, co naprawdę kłuje, żeby pudło nigdy nie wyglądało niesprawiedliwie.
  const high = Math.min(1, tall + 0.32)
  const wide = 0.32 + half * 0.8
  return (
    <g transform={`translate(${x + 0.5} ${hang ? -y - 1 : -y}) scale(1 ${hang ? -1 : 1})`}>
      <path className={css.aura} d={`M${-wide} 0 0 ${-high} ${wide} 0z`} />
      <path className={css.spike} d={`M${-wide} 0 0 ${-high} ${wide} 0z`} />
      <path fill="#fff" opacity=".45" d={`M${-wide + 0.1}-.04 0 ${-high + 0.12} -.04-.04z`} />
      <path fill="#17120e" opacity=".28" d={`M.12-.04 0 ${-high + 0.12} ${wide - 0.1}-.04z`} />
      <path className={css.glint} d={`M-.1-.14 -.03 ${-high * 0.55}`} />
    </g>
  )
}

/** Ta sama liczba dla tego samego miejsca, żeby wzór nie skakał między kawałkami. */
const mix = (a: number, b: number) => (((a * 73 + b * 151) % 97) + 97) % 97

/** Wnętrze skrzyni, inne na każdej mapie. Kratka ma róg w (0, 0). */
function Wypelnienie({ style, seed }: { style: Style; seed: number }) {
  switch (style) {
    case 'lada':
      // Skrzynka z butelkami
      return (
        <>
          <path fill="#5b3115" d="M.12.16h.76v.68H.12z" />
          {[0.27, 0.5, 0.73].map((x, i) => (
            <path key={x} fill={['#39b36a', '#d9812c', '#c23a6b'][(i + seed) % 3]} d={`M${x - 0.03}.2h.06v.14q.06.04.06.12v.38h-.18V.46q0-.08.06-.12z`} />
          ))}
          <path fill="var(--box)" d="M0 .52h1v.2H0z" />
          <path fill="#fff" opacity=".22" d="M0 .52h1v.05H0z" />
          <path fill="#17120e" opacity=".5" d="M.36.58h.28v.08H.36z" />
        </>
      )
    case 'piwnica':
      // Dno beczki
      return (
        <>
          <circle cx=".5" cy=".5" r=".45" fill="#2a1a10" />
          <circle cx=".5" cy=".5" r=".41" fill="#a9662f" />
          <path stroke="#6e3d1c" strokeWidth=".035" d="M.3.14v.72M.5.09v.82M.7.14v.72" />
          <circle cx=".5" cy=".5" r=".37" fill="none" stroke="#929daa" strokeWidth=".07" />
          <path fill="none" stroke="#fff" strokeWidth=".04" strokeLinecap="round" opacity=".6" d="M.2.36Q.28.2.44.16" />
          <circle cx=".5" cy=".62" r=".07" fill="#2a1a10" />
        </>
      )
    case 'neon':
      return (
        <>
          <path fill="#17051f" opacity=".55" d="M.1.1h.8v.8H.1z" />
          <path fill="none" stroke="#ff7ae0" strokeWidth=".16" opacity=".25" d="M.22.22h.56v.56H.22z" />
          <path fill="none" stroke="#ffb8f0" strokeWidth=".05" d="M.22.22h.56v.56H.22z" />
          <path fill="none" stroke="#5ff2ff" strokeWidth=".05" strokeLinecap="round" d={seed % 2 ? 'M.36.36.64.64M.64.36.36.64' : 'M.5.34v.32M.34.5h.32'} />
        </>
      )
    case 'kafle':
      return (
        <>
          <path fill="#fff" opacity=".9" d="M.07.07h.86v.86H.07z" />
          <path fill="var(--box)" d="M.5.14.86.5.5.86.14.5z" />
          <path fill="var(--sky)" d="M.5.32.68.5.5.68.32.5z" />
          <path fill="#fff" d="M.07.07h.2l-.2.2z" />
        </>
      )
    case 'kurtyna':
      // Głośnik
      return (
        <>
          <path fill="#2a0d10" d="M.05.05h.9v.9h-.9z" />
          <circle cx=".5" cy=".5" r=".37" fill="var(--box)" />
          <circle cx=".5" cy=".5" r=".28" fill="#17120e" />
          <circle cx=".5" cy=".5" r=".2" fill="#4a1a1a" />
          <circle cx=".5" cy=".5" r=".09" fill="var(--edge)" />
          <path fill="none" stroke="#fff" strokeWidth=".04" strokeLinecap="round" opacity=".5" d="M.22.4Q.28.24.42.2" />
        </>
      )
  }
}

/** Jedna kolumna podłogi od zera w dół. `gx` to jej numer w świecie. */
function Podloga({ style, x, gx }: { style: Style; x: number; gx: number }) {
  const base = <path fill="var(--ground)" d={`M${x - 0.01} 0h1.02v${DEEP}h-1.02z`} />
  switch (style) {
    case 'lada':
      return (
        <>
          {base}
          <path fill="#fff" opacity=".2" d={`M${x - 0.01} 0h1.02v.5h-1.02z`} />
          <path fill="none" stroke="#17120e" strokeWidth=".05" strokeLinecap="round" opacity=".3" d={`M${x + 0.1} ${0.2 + (mix(gx, 1) % 3) * 0.08}h.55`} />
          <path fill="#17120e" opacity=".45" d={`M${x - 0.01}.5h1.02v.16h-1.02z`} />
          {gx % 2 === 0 && <path fill="#17120e" opacity=".22" d={`M${x + 0.12} 1h1.76v${DEEP}h-1.76z`} />}
          {gx % 2 === 0 && <path fill="none" stroke="#fff" strokeWidth=".05" opacity=".18" d={`M${x + 0.3} 3.5V1.2h1.4`} />}
          <path fill="#ffc928" d={`M${x - 0.01} 2h1.02v.17h-1.02z`} />
          <path fill="#fff" opacity=".6" d={`M${x - 0.01} 2.03h1.02v.05h-1.02z`} />
          {gx % 4 === 0 && <path fill="#b98a2a" d={`M${x - 0.1} 1.9h.2v.4h-.2z`} />}
        </>
      )
    case 'piwnica':
      return (
        <>
          {base}
          {Array.from({ length: 7 }, (_, row) => {
            const shift = row % 2 ? 0.5 : 0
            const wide = (gx + row) % 2 === 0
            return wide ? (
              <path key={row} fill={mix(gx, row) % 3 ? '#fff' : '#17120e'} opacity={0.05 + (mix(gx, row) % 5) * 0.025} stroke="none" d={`M${x + 0.05 + shift - 0.5} ${0.22 + row * 0.8}h1.7q.15 0 .15.15v.45q0 .1-.1.1h-1.75z`} />
            ) : null
          })}
          <path fill="#5fae5a" d={`M${x - 0.01} 0h1.02v${0.16 + (mix(gx, 3) % 4) * 0.05}q-.25.14-.5 0t-.52 0z`} />
        </>
      )
    case 'neon':
      return (
        <>
          {base}
          <path fill="none" stroke="var(--edge)" strokeWidth=".04" opacity=".45" d={`M${x} 0v${DEEP}`} />
          {[0.8, 1.7, 2.8, 4.1, 5.6, 7.3].map((y, i) => (
            <path key={y} fill="none" stroke="#ff3fc0" strokeWidth=".05" opacity={0.7 - i * 0.09} d={`M${x} ${y}h1.01`} />
          ))}
        </>
      )
    case 'kafle':
      return (
        <>
          {base}
          {Array.from({ length: 6 }, (_, row) => (
            <path key={row} fill={(gx + row) % 2 ? '#fff' : '#17120e'} opacity={((gx + row) % 2 ? 0.3 : 0.18) / (1 + row * 0.35)} d={`M${x} ${row}h1.01v1.01h-1.01z`} />
          ))}
        </>
      )
    case 'kurtyna':
      return (
        <>
          {base}
          <path fill="#17120e" opacity=".2" d={`M${x + 0.5} .5 ${x + 1} 1.3 ${x + 0.5} 2.1 ${x} 1.3zM${x + 0.5} 2.1 ${x + 1} 2.9 ${x + 0.5} 3.7 ${x} 2.9zM${x + 0.5} 3.7 ${x + 1} 4.5 ${x + 0.5} 5.3 ${x} 4.5zM${x + 0.5} 5.3 ${x + 1} 6.1 ${x + 0.5} 6.9 ${x} 6.1z`} />
          <circle cx={x + 0.5} cy="1.3" r=".12" fill="var(--edge)" opacity=".8" />
          <circle cx={x + 0.5} cy="2.9" r=".12" fill="var(--edge)" opacity=".5" />
          <path fill="var(--edge)" d={`M${x} 0h1.01v.18l-.17.24-.16-.24-.17.24-.17-.24-.17.24-.17-.24z`} />
        </>
      )
  }
}

export const Kawalek = memo(function Kawalek({ track, index, handicap }: { track: Track; index: number; handicap: number }) {
  const from = index * CHUNK
  const cell = (x: number, y: number) => (from + x < 0 ? '.' : (track.cells[at(track, from + x)]![y] ?? '.'))
  const hole = (x: number) => cell(x, 0) === '_'
  const flipped = (x: number) => from + x >= 0 && track.flipped[at(track, from + x)]!
  const columns = Array.from({ length: CHUNK }, (_, x) => x)
  const rows = Array.from({ length: TALL }, (_, y) => y)
  const size = spikeSize(handicap)
  const { style } = track.map.look
  return (
    <svg className={css.chunk} viewBox={`0 ${-ROOF} ${CHUNK} ${ROOF + DEEP}`} aria-hidden="true">
      {columns.map((x) => (
        <g key={x}>
          {!hole(x) && (
            <>
              <Podloga style={style} x={x} gx={from + x} />
              <path className={css.lip} d={`M${x - 0.02} .05h1.04`} />
              <path className={css.edge} d={`M${x - 0.02} .05h1.04`} />
              {hole(x - 1) && <path className={css.lip} d={`M${x + 0.05} 0v${DEEP}`} />}
              {hole(x + 1) && <path className={css.lip} d={`M${x + 0.95} 0v${DEEP}`} />}
              {hole(x - 1) && <path className={css.edge} d={`M${x + 0.05} 0v${DEEP}`} />}
              {hole(x + 1) && <path className={css.edge} d={`M${x + 0.95} 0v${DEEP}`} />}
            </>
          )}
          {hole(x) && (
            <>
              <path className={css.pit} d={`M${x - 0.01} 1.8q.25-.3.5 0t.52 0V${DEEP}h-1.03z`} />
              <path fill="#ec8d14" opacity=".6" d={`M${x - 0.01} 3.4h1.03V${DEEP}h-1.03z`} />
              <circle cx={x + 0.3} cy={2.5 + (mix(from + x, 2) % 5) * 0.2} r=".09" fill="#fff" opacity=".7" />
              <circle cx={x + 0.7} cy={3.1 + (mix(from + x, 5) % 6) * 0.3} r=".12" fill="#fff" opacity=".45" />
              <path className={css.wave} d={`M${x} 1.8q.25-.3.5 0t.5 0`} />
            </>
          )}
          {flipped(x) && (
            <g transform={`translate(0 ${-TALL}) scale(1 -1)`}>
              <Podloga style={style} x={x} gx={from + x} />
              <path className={css.lip} d={`M${x - 0.02} .05h1.04`} />
              <path className={css.edge} d={`M${x - 0.02} .05h1.04`} />
            </g>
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
                <g transform={`translate(${x} ${top(y)})`}>
                  <Wypelnienie style={style} seed={mix(from + x, y)} />
                </g>
                <path className={css.lip} d={[open(0, 1) ? `M${x - 0.02} ${top(y) + 0.05}h1.04` : '', open(0, -1) && y > 0 ? `M${x - 0.02} ${top(y) + 0.95}h1.04` : '', open(-1, 0) ? `M${x + 0.05} ${top(y)}v1` : '', open(1, 0) ? `M${x + 0.95} ${top(y)}v1` : ''].join('')} />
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
                <path fill="none" stroke="var(--ink)" strokeWidth=".22" strokeLinejoin="round" d="M-.42 0Q-.38-.3 0-.3T.42 0z" />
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

const across = (step: number, total = 200) => Array.from({ length: Math.ceil(total / step) }, (_, i) => i * step)
const BOTTLES = ['#1f9d63', '#d6417f', '#2fb8b0', '#e0ab22', '#b93220', '#7a5be0']

/** Rysunek ma szerokość 200 i powtarza się bez szwu. Zero to linia podłogi, w górę idą liczby ujemne. */
const Scena = ({ id, children }: { id: string; children: ReactNode }) => (
  <svg className={css.scenery} viewBox="0 -125 300 125" aria-hidden="true">
    <g id={id}>{children}</g>
    <use href={`#${id}`} x="200" />
  </svg>
)

const Polka = ({ y, shift }: { y: number; shift: number }) => (
  <g transform={`translate(0 ${y})`}>
    {across(12.5).map((x, i) => {
      const kind = (i * 3 + shift) % 5
      const color = BOTTLES[(i * 5 + shift) % 6]
      return (
        <g key={x} transform={`translate(${x + 6} 0)`}>
          {kind === 1 ? (
            <path fill="#c9d6ee" opacity=".3" d="M-4-10h8L3 0h-6z" />
          ) : kind === 3 ? (
            <path fill="#e9c08a" opacity=".35" d="M-4.5-11h9q1.5 5.5 0 11h-9q-1.5-5.5 0-11z" />
          ) : (
            <>
              <path fill={color} opacity=".42" d={`M-1.5 ${-18 - kind}h3v6q3 1.5 3 5V0h-9v-7q0-3.5 3-5z`} />
              <path fill="#fff" opacity=".22" d="M-3.5-6h7v3.5h-7z" />
            </>
          )}
        </g>
      )
    })}
    <path fill="var(--wood-dark)" opacity=".55" d="M0 0h200v3H0z" />
    <path fill="#000" opacity=".25" d="M0 3h200v2H0z" />
  </g>
)

/** Dalszy plan, inny na każdej mapie. Bez konturów i ciemniejszy od trasy, żeby nie mylił się z przeszkodami. */
export const Tlo = memo(function Tlo({ style }: { style: Style }) {
  switch (style) {
    case 'lada':
      return (
        <Scena id="kostka-tlo">
          {across(20).map((x) => (
            <path key={x} fill="var(--far)" opacity=".5" d={`M${x}-180h10V0h-10z`} />
          ))}
          <Polka y={-26} shift={0} />
          <Polka y={-56} shift={2} />
          <Polka y={-86} shift={4} />
          <Polka y={-116} shift={1} />
        </Scena>
      )
    case 'piwnica':
      return (
        <Scena id="kostka-tlo">
          {across(20).map((x) =>
            across(10, 180).map((y, row) => (
              <path key={`${x}/${y}`} fill="#fff" opacity={0.025 + (mix(x, y) % 4) * 0.012} d={`M${x + (row % 2) * 10 + 0.6} ${-y - 9.4}h18.8v8.8h-18.8z`} />
            )),
          )}
          {across(50).map((x, i) => (
            <g key={x} transform={`translate(${x + 25} 0)`}>
              <path fill="#000" opacity=".3" d="M-20 0v-46q0-20 20-20t20 20V0z" />
              <path fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="6 1.2" opacity=".13" d="M-21.5 0v-46q0-21.5 21.5-21.5T21.5-46V0" />
              {(i % 2 ? [[0, -9]] : [[-9, -9], [9, -9], [0, -25]]).map(([bx, by]) => (
                <g key={bx} transform={`translate(${bx} ${by})`} opacity=".5">
                  <circle r="8.6" fill="#6e3d1c" />
                  <circle r="7" fill="#8a5528" />
                  <path stroke="#5b3115" strokeWidth=".8" d="M-3-6.3V6.3M0-7V7M3-6.3V6.3" />
                  <circle r="7" fill="none" stroke="#7d8a86" strokeWidth="1.2" />
                </g>
              ))}
            </g>
          ))}
        </Scena>
      )
    case 'neon':
      return (
        <Scena id="kostka-tlo">
          {([[0, 22, 58], [20, 18, 88], [37, 26, 46], [62, 16, 104], [77, 24, 66], [100, 20, 52], [119, 17, 94], [135, 27, 60], [161, 18, 110], [178, 22, 72]] as const).map(([x, wide, high], i) => (
            <g key={x}>
              <path fill={i % 2 ? '#1c0630' : '#2a0a42'} d={`M${x} 0v${-high}h${wide}V0z`} />
              <path stroke="#ff3fc0" strokeWidth=".7" opacity=".5" d={`M${x} ${-high}h${wide}`} />
              {across(5, high - 8).map((y, row) => (
                <path key={y} stroke={row % 3 ? '#ffd873' : '#5ff2ff'} strokeWidth="2" opacity=".32" strokeDasharray={['2 6', '2 3 2 9', '2 12'][(row + i) % 3]} d={`M${x + 3} ${-y - 5}h${wide - 6}`} />
              ))}
            </g>
          ))}
          {across(14).map((x) => (
            <circle key={x} cx={x + (mix(x, 1) % 9)} cy={-112 - (mix(x, 4) % 60)} r={0.5 + (mix(x, 2) % 3) * 0.3} fill="#fff" opacity=".6" />
          ))}
        </Scena>
      )
    case 'kafle':
      // Cały bar wisi do góry nogami.
      return (
        <Scena id="kostka-tlo">
          {across(10).map((x) => (
            <path key={x} stroke="#fff" strokeWidth=".4" opacity=".09" d={`M${x}-180V0`} />
          ))}
          {across(10, 180).map((y) => (
            <path key={y} stroke="#fff" strokeWidth=".4" opacity=".09" d={`M0 ${-y}h200`} />
          ))}
          <g transform="scale(1 -1)">
            <g transform="translate(0 76)">
              <Polka y={0} shift={3} />
            </g>
            <g transform="translate(0 124)">
              <Polka y={0} shift={1} />
            </g>
            {[30, 130].map((x) => (
              <g key={x} transform={`translate(${x} 58)`} opacity=".5">
                <path fill="#0d1c40" d="M-22-26h44v4h-44zM-3-22h6V0h-6zM-13-4h26v4h-26zM30-16h14v3H30zM31-13h2.5V0H31zM40.5-13H43V0h-2.5z" />
                <path fill="#ffb32e" opacity=".7" d="M-14-37h9v11h-9z" />
                <path fill="#ff8fb0" opacity=".7" d="M6-37h10l-4 5v4h2v2H8v-2h2v-4z" />
              </g>
            ))}
          </g>
        </Scena>
      )
    case 'kurtyna':
      return (
        <Scena id="kostka-tlo">
          {across(12.5).map((x, i) => (
            <g key={x}>
              <path fill="#8d1f2c" opacity=".55" d={`M${x}-180h12.5V0Q${x + 6.25}-4 ${x} 0z`} />
              <path fill="#000" opacity=".22" d={`M${x + 8}-180h4.5V0l-4.5-2z`} />
              <path fill="#fff" opacity=".07" d={`M${x + 2}-180h2.5V${i % 2 ? -3 : -4}h-2.5z`} />
            </g>
          ))}
          {/* Zegar dochodzi do zamknięcia. */}
          {[50, 150].map((x) => (
            <g key={x} transform={`translate(${x} -46)`} opacity=".72">
              <circle r="17" fill="#3d1410" />
              <circle r="15" fill="none" stroke="#d9a93a" strokeWidth="1.8" />
              <circle r="13" fill="#e8c9a0" />
              {across(30, 360).map((degrees) => (
                <path key={degrees} stroke="#3d1410" strokeWidth="1.2" d="M0-12v2.5" transform={`rotate(${degrees})`} />
              ))}
              <path stroke="#3d1410" strokeWidth="1.8" strokeLinecap="round" d="M0 0-2.5-6.5M0 0-1-10.5" />
              <circle r="1.4" fill="#b93220" />
            </g>
          ))}
        </Scena>
      )
  }
})

const Lampa = ({ x, y, color, shade }: { x: number; y: number; color: string; shade: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path fill={color} opacity=".12" d={`M-9 1h18l16 ${-y}h-50z`} />
    <path stroke="#17120e" strokeWidth=".9" d="M0-120V-9" />
    <ellipse fill={color} cy=".5" rx="5.5" ry="3" />
    <path fill={shade} stroke="#17120e" strokeWidth="1.2" strokeLinejoin="round" d="M-10 0Q-9-9.5 0-10 9-9.5 10 0z" />
    <path fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".5" d="M-6.5-3q.8-3.5 4-4.5" />
  </g>
)

/** Neonowy napis: gruba blada kreska świeci, cienka jest żarówką. */
const Neon = ({ x, y, color, d }: { x: number; y: number; color: string; d: string }) => (
  <g transform={`translate(${x} ${y})`} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
    <path strokeWidth="5" opacity=".18" d={d} />
    <path strokeWidth="2.4" opacity=".5" d={d} />
    <path strokeWidth=".9" stroke="#fff" opacity=".85" d={d} />
  </g>
)

/** Bliższy plan nad trasą: lampy, latarnie, neony. Przesuwa się szybciej niż dalszy. */
export const Blizej = memo(function Blizej({ style }: { style: Style }) {
  return (
    <Scena id="kostka-blizej">
      {style === 'lada' && [30, 80, 130, 180].map((x, i) => <Lampa key={x} x={x} y={-78} color="#ffe9a8" shade={i % 2 ? 'var(--red)' : 'var(--good)'} />)}
      {style === 'piwnica' &&
        [25, 92, 158].map((x) => (
          <g key={x} transform={`translate(${x} -76)`}>
            <circle r="22" fill="#ffb347" opacity=".1" />
            <circle r="12" fill="#ffb347" opacity=".16" />
            <path stroke="#17120e" strokeWidth="1.1" strokeDasharray="2.4 1" d="M0-110V-9" />
            <path fill="#ffd873" d="M-4.5-5h9V6h-9z" />
            <path fill="#ff8a2a" d="M0-3.5q3.5 4 0 7.5-3.5-3.5 0-7.5z" />
            <path fill="none" stroke="#17120e" strokeWidth="1.4" strokeLinejoin="round" d="M-5-5H5V6H-5zM-3-5q0-4 3-4t3 4M-6.5 6.7h13" />
          </g>
        ))}
      {style === 'neon' && (
        <>
          <Neon x={28} y={-74} color="#ffb32e" d="M-8-8H5V10H-8zM5-4h4q3 0 3 3v4q0 3-3 3H5M-9-8q-2-5 3-5 3-4 7-1 5-1 5 4" />
          <Neon x={82} y={-82} color="#5ff2ff" d="M-11-9H11L0 3zM0 3v10M-6 13H6M4-9l6-7" />
          <Neon x={134} y={-72} color="#ff4fc4" d="M-17-7v14h5q4 0 4-3.5T-12 0h-5 4q4 0 4-3.5T-13-7zM-4 7 1-7 6 7M-2 2H4M10 7V-7h5q4 0 4 3.5T15 0h-5 4l5 7" />
          <Neon x={182} y={-84} color="#8dff6a" d="M0-11 3-3.5l8 .5-6 5 2 8L0 5.5-7 10l2-8-6-5 8-.5z" />
        </>
      )}
      {style === 'kafle' &&
        [22, 66, 112, 160].map((x, i) => (
          // Krople kapią do góry.
          <g key={x} transform={`translate(${x} ${-84 - (i % 2) * 8})`} opacity=".8">
            <path fill="#cfe4ff" opacity=".5" d="M-7 8 -5.5-8h11L7 8z" />
            <path fill="#ffb32e" d="M-6.2 0-5.5-8h11L6.2 0z" />
            <path fill="none" stroke="#17120e" strokeWidth="1.3" strokeLinejoin="round" d="M-7 8-5.5-8h11L7 8z" />
            <path fill="#ffb32e" d="M0-22q2.5 3 0 5.5-2.5-2.5 0-5.5zM4-32q1.8 2.5 0 4.5-1.8-2 0-4.5z" />
          </g>
        ))}
      {style === 'kurtyna' && (
        <>
          <path fill="none" stroke="#17120e" strokeWidth=".9" d="M0-84Q25-70 50-84T100-84 150-84 200-84" />
          {across(10).map((x, i) => {
            const y = -84 + (Math.floor(x / 50) % 2 ? -1 : 1) * 7 * (1 - ((x % 50) / 25 - 1) ** 2)
            return (
              <g key={x} transform={`translate(${x} ${y + 3})`}>
                <circle r="5" fill={i % 2 ? '#ffd21f' : '#ff7a3c'} opacity=".25" />
                <circle r="2.2" fill={i % 2 ? '#ffe98a' : '#ffa36a'} stroke="#17120e" strokeWidth=".7" />
              </g>
            )
          })}
        </>
      )}
    </Scena>
  )
})
