import { memo } from 'react'
import type { Kind } from './logic.ts'
import css from './ninja.module.css'

export type Cuttable = Kind | 'arbuz'

/** Kolor soku. */
export const JUICE: Record<Cuttable, string> = {
  cytryna: '#ffe45c',
  limonka: '#a6e34b',
  pomarancza: '#ffa63d',
  grejpfrut: '#ff6f7d',
  butelka: '#fffaf0',
  zloty: '#ffd83d',
  bomba: '#17120e',
  arbuz: '#ff4a4a',
}

/** Kula: jasno z lewej od góry, ciemno z prawej od dołu. */
const BALLS: Record<string, [string, string, string]> = {
  cytryna: ['#fff27d', '#ffd51f', '#e29a06'],
  limonka: ['#b4ee55', '#56bf2c', '#23801f'],
  pomarancza: ['#ffc163', '#ff9420', '#d85c06'],
  grejpfrut: ['#ffc98a', '#ff9358', '#dd4f3f'],
  zloty: ['#fff3a0', '#ffc91c', '#d98704'],
  bomba: ['#747a96', '#343748', '#14151e'],
  arbuz: ['#74d45a', '#3aa53a', '#1b6b2b'],
  miazsz: ['#ff7a6e', '#ff4a4a', '#e02c3c'],
}

/** Wspólne kolory i wycinki. Wystarczy narysować raz na ekranie. */
export const Farby = memo(function Farby() {
  return (
    <svg className={css.paints} aria-hidden="true">
      <defs>
        {Object.entries(BALLS).map(([name, [light, main, dark]]) => (
          <radialGradient key={name} id={`ninja-${name}`} cx=".36" cy=".3" r=".78">
            <stop offset="0" stopColor={light} />
            <stop offset=".5" stopColor={main} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
        <linearGradient id="ninja-szklo">
          <stop offset="0" stopColor="#58c97b" />
          <stop offset=".45" stopColor="#2b9a50" />
          <stop offset="1" stopColor="#12592d" />
        </linearGradient>
        <clipPath id="ninja-gora">
          <path d="M-40-40H40V0H-40z" />
        </clipPath>
        <clipPath id="ninja-dol">
          <path d="M-40 0H40V40H-40z" />
        </clipPath>
        <clipPath id="ninja-stluczona-gora">
          <path d="M-40-40H40V0H5L2.6 2.2.4-.8-2 1.8-4 -.6-6 0H-40z" />
        </clipPath>
        <clipPath id="ninja-stluczony-dol">
          <path d="M-40 40H40V0H5L2.6 2.2.4-.8-2 1.8-4 -.6-6 0H-40z" />
        </clipPath>
        <clipPath id="ninja-ananas">
          <ellipse rx="6.8" ry="8.4" cy="1" />
        </clipPath>
        <clipPath id="ninja-kula">
          <circle r="25" />
        </clipPath>
      </defs>
    </svg>
  )
})

const paint = (name: string) => `url(#ninja-${name})`

/** Pory na skórce: ciemna kropka z jasnym brzegiem. */
const PORES = [[-3.4, 1.2], [-1, 3.8], [2.2, 1.6], [4.4, -1.8], [1.4, -2.6], [4.2, 3.2], [-5, -1.4], [-1.6, -5], [2.6, -5.4], [-3.6, 4.6], [1, 6]] as const
const Pores = ({ color, size = 1 }: { color: string; size?: number }) => (
  <g transform={`scale(${size})`}>
    {PORES.map(([x, y]) => (
      <g key={x}>
        <circle cx={x + 0.25} cy={y + 0.3} r=".5" fill="#fff" opacity=".35" />
        <circle cx={x} cy={y} r=".45" fill={color} />
      </g>
    ))}
  </g>
)
/** Błysk na skórce i odbite światło od dołu. */
const Gloss = ({ size = 1 }: { size?: number }) => (
  <g transform={`scale(${size})`}>
    <path fill="#fff" opacity=".9" d="M-5.4-1.6Q-5-5.2-1.6-6-1.3-5-2.8-4.1-4.3-3.2-4.5-1.5-5-.9-5.4-1.6z" />
    <circle cx="-4.6" cy=".7" r=".65" fill="#fff" opacity=".9" />
    <path fill="none" stroke="#fff" strokeWidth=".9" strokeLinecap="round" opacity=".4" d="M1.2 6.7Q5 5.8 6.4 2.2" />
  </g>
)
const Leaf = () => (
  <>
    <path className={css.ink} fill="#4cb944" d="M.4-7.4Q1-12.2 7.6-12.4 7.4-6.9.4-7.4z" />
    <path fill="none" stroke="#1f6e28" strokeWidth=".8" strokeLinecap="round" d="M1.6-8.2 5.8-11M3.5-9.5 3.7-11M4-9.8 5.6-9.3" />
  </>
)

/** Cały owoc. Cytryna i limonka stoją czubkiem do góry, więc przekrój w poprzek jest okrągły. */
function Whole({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'cytryna':
      return (
        <>
          <path className={css.ink} fill={paint(kind)} d="M0-11.6Q1.7-11.4 2.2-9.2 7.8-6.8 7.8 0T2.2 9.2Q1.7 11.4 0 11.6-1.7 11.4-2.2 9.2-7.8 6.8-7.8 0T-2.2-9.2Q-1.7-11.4 0-11.6z" />
          <Pores color="#c98a06" />
          <Gloss />
        </>
      )
    case 'limonka':
      return (
        <>
          <path className={css.ink} fill={paint(kind)} d="M0-9.8Q1.5-9.6 2-8.3 7.7-6.3 7.7 0T2 8.3Q1.5 9.6 0 9.8-1.5 9.6-2 8.3-7.7 6.3-7.7 0T-2-8.3Q-1.5-9.6 0-9.8z" />
          <Pores color="#1f6e1c" />
          <Gloss />
        </>
      )
    case 'pomarancza':
      return (
        <>
          <circle className={css.ink} r="8.4" fill={paint(kind)} />
          <Pores color="#b84c04" />
          <Gloss />
          <Leaf />
          <path fill="#2c7a2a" stroke="var(--ink)" strokeWidth=".8" strokeLinejoin="round" d="M0-8.6 1.4-7.3 2.3-6 .6-6.2 0-4.9-.6-6.2-2.3-6-1.4-7.3z" />
        </>
      )
    case 'grejpfrut':
      return (
        <>
          <ellipse className={css.ink} rx="9.6" ry="9" fill={paint(kind)} />
          <ellipse cx="3" cy="3.4" rx="4.6" ry="3.6" fill="#ff5a5f" opacity=".35" />
          <Pores color="#c4472f" size={1.12} />
          <Gloss size={1.12} />
          <path stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" d="M0-8.2.6-9.9" />
        </>
      )
    case 'zloty':
      return (
        <>
          <path className={css.ink} fill="#2f8f34" d="M-1-6.4Q-7-6.4-7.6-10.6-3.6-11.2-1-6.4zM1-6.4Q7-6.4 7.6-10.6 3.6-11.2 1-6.4z" />
          <path className={css.ink} fill="#54c04a" d="M0-6.4Q-4.4-9-3.6-13.2-1.8-12.4-1-11-.9-13.8 0-15.4.9-13.8 1-11 1.8-12.4 3.6-13.2 4.4-9 0-6.4z" />
          <path fill="none" stroke="#1f6e28" strokeWidth=".8" strokeLinecap="round" d="M0-8V-12.4M-1.4-8.4-2.3-10.8M1.4-8.4 2.3-10.8" />
          <ellipse className={css.ink} rx="6.8" ry="8.4" cy="1" fill={paint(kind)} />
          <g clipPath="url(#ninja-ananas)">
            <path fill="none" stroke="#b86c02" strokeWidth=".9" d="M-10-3 4 11M-10-8 9 11M-7-10 10 7M-2-10 10 2M10-3-4 11M10-8-9 11M7-10-10 7M2-10-10 2" />
            <path stroke="#fff6b8" strokeWidth="1" strokeLinecap="round" d="M0-5v.6M0 0v.6M0 5v.6M-4.8 0v.6M4.8 0v.6M-2.5-2.5v.6M2.5-2.5v.6M-2.5 2.5v.6M2.5 2.5v.6M-2.5 7v.4M2.5 7v.4" />
          </g>
          <ellipse className={css.ink} style={{ fill: 'none' }} rx="6.8" ry="8.4" cy="1" />
          <path fill="#fff" opacity=".9" d="M-4.7-.4Q-4.6-4.4-1.7-5.3-1.5-4.3-2.5-3.5-3.7-2.5-3.7-.4-4.2.3-4.7-.4z" />
        </>
      )
    case 'butelka':
      return (
        <>
          <path className={css.ink} fill={paint('szklo')} d="M-2-11.5h4v5q3.6 1.5 3.6 5.3V10q0 1.9-1.9 1.9h-7.4q-1.9 0-1.9-1.9V-1.2q0-3.8 3.6-5.3z" />
          <path fill="#f6b22c" opacity=".55" d="M-4.7-1.5H4.7V10q0 1-1 1h-7.4q-1 0-1-1z" />
          <path fill="#fff" opacity=".5" d="M-1.3-9.5h.9v3.8h-.9z" />
          <path className={css.ink} fill="var(--light)" d="M-5.6.6H5.6v6.8H-5.6z" />
          <path fill="var(--bg)" d="M-5 1.4H5v1.1H-5zM-5 5.6H5v1.1H-5z" />
          <path fill="var(--red)" d="M0 1.5.9 3.2l1.9.2-1.4 1.3.4 1.9L0 5.7l-1.8.9.4-1.9-1.4-1.3 1.9-.2z" />
          <path className={css.ink} fill="var(--red)" d="M-2.5-13.4h5l.6 2.9H-3.1z" />
          <path stroke="var(--ink)" strokeWidth=".7" d="M-1-12.6v1.4M1-12.6v1.4" />
          <path fill="#fff" opacity=".85" d="M-4.3-1.2Q-4.2-3.3-2.7-4.3-2.3-3.5-3-2.6-3.4-2-3.4-1.2z" />
          <path fill="#fff" opacity=".6" d="M-4.3 8.3h.9v1.8h-.9z" />
        </>
      )
    case 'bomba':
      return (
        <>
          <path className={css.rope} d="M2.6-8q2-4.6 6.2-3" />
          <path className={css.fuse} d="M2.6-8q2-4.6 6.2-3" />
          <path className={css.spark} d="M9-15 10.2-12.5 12.8-13 11.3-10.8 12.8-8.8 10.2-9.2 9-6.8 8-9.2 5.4-8.8 6.9-10.8 5.4-13 8-12.5z" />
          <circle className={css.ink} r="8.6" fill={paint(kind)} />
          <rect className={css.ink} x="-2.8" y="-10.4" width="5.6" height="3.2" rx=".9" fill="#8a90a8" transform="rotate(16)" />
          <path className={css.cross} style={{ stroke: '#17120e', strokeWidth: 3.8 }} d="M-3-1.8 3 4.2M3-1.8-3 4.2" />
          <path className={css.cross} d="M-3-1.8 3 4.2M3-1.8-3 4.2" />
          <Gloss size={1.05} />
        </>
      )
  }
}

/** Cząstki cytrusa. Koło ma promień 1, a rysunek spłaszcza się potem do przekroju. */
const point = (degrees: number, radius: number) =>
  `${(Math.cos((degrees * Math.PI) / 180) * radius).toFixed(3)} ${(Math.sin((degrees * Math.PI) / 180) * radius).toFixed(3)}`
const SLICES = Array.from({ length: 8 }, (_, i) => {
  const from = i * 45 + 3
  return `M${point(from + 19.5, 0.13)}L${point(from, 0.86)}Q${point(from + 19.5, 1.02)} ${point(from + 39, 0.86)}Z`
}).join('')
/** Jasne pęcherzyki soku w cząstkach. */
const PULP = Array.from({ length: 8 }, (_, i) => `M${point(i * 45 + 16, 0.42)}L${point(i * 45 + 12, 0.68)}M${point(i * 45 + 29, 0.5)}L${point(i * 45 + 31, 0.76)}`).join('')

const FACE: Partial<Record<Kind, { rx: number; skin: string; pith: string; flesh: string; pulp: string }>> = {
  cytryna: { rx: 7.8, skin: '#ffd51f', pith: '#fffbe0', flesh: '#ffe03d', pulp: '#fff7ae' },
  limonka: { rx: 7.7, skin: '#4fb52c', pith: '#f3ffd6', flesh: '#9bdc3c', pulp: '#d6f79a' },
  pomarancza: { rx: 8.4, skin: '#ff9420', pith: '#fff1cf', flesh: '#ff9d2e', pulp: '#ffd088' },
  grejpfrut: { rx: 9.6, skin: '#ff9358', pith: '#ffeadb', flesh: '#ff5468', pulp: '#ffa3ab' },
  zloty: { rx: 6.8, skin: '#e59a0a', pith: '#ffe04a', flesh: '#ffd021', pulp: '#fff3a0' },
}

/** Rzucony owoc, butelka albo bomba. Środek jest w (0, 0). */
export const Owoc = memo(function Owoc({ kind }: { kind: Kind }) {
  return (
    <svg className={css.item} viewBox="-15 -15 30 30" aria-hidden="true">
      {(kind === 'zloty' || kind === 'bomba') && <circle r="14" className={kind === 'zloty' ? css.glow : css.threat} />}
      <Whole kind={kind} />
    </svg>
  )
})

/** Połówka: skórka z zewnątrz i mokry przekrój. `side` -1 to górna, 1 dolna. */
export const Polowka = memo(function Polowka({ kind, side }: { kind: Kind; side: 1 | -1 }) {
  const face = FACE[kind]
  if (!face) {
    return (
      <svg className={css.item} viewBox="-15 -15 30 30" aria-hidden="true">
        <g clipPath={`url(#ninja-${side < 0 ? 'stluczona-gora' : 'stluczony-dol'})`}>
          <Whole kind={kind} />
        </g>
        <path fill="none" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" d="M5.6 0H5L2.6 2.2.4-.8-2 1.8-4-.6-5.6 0" />
      </svg>
    )
  }
  const { rx, skin, pith, flesh, pulp } = face
  return (
    <svg className={css.item} viewBox="-15 -15 30 30" aria-hidden="true">
      <g clipPath={`url(#ninja-${side < 0 ? 'gora' : 'dol'})`}>
        <Whole kind={kind} />
      </g>
      <ellipse className={css.ink} rx={rx} ry={rx * 0.56} fill={skin} />
      <g transform={`scale(${rx - 1.3} ${(rx - 1.3) * 0.56})`}>
        <circle r="1" fill={pith} />
        {kind === 'zloty' ? (
          <>
            <circle r=".86" fill={flesh} />
            <path stroke={pulp} strokeWidth=".09" strokeLinecap="round" d={PULP} />
            <circle r=".3" fill={pith} stroke="#e59a0a" strokeWidth=".07" />
          </>
        ) : (
          <>
            <path fill={flesh} d={SLICES} />
            <path stroke={pulp} strokeWidth=".09" strokeLinecap="round" d={PULP} />
          </>
        )}
        <path fill="none" stroke="#fff" strokeWidth=".12" strokeLinecap="round" opacity=".9" d="M-.72-.3Q-.55-.62-.2-.74" />
      </g>
    </svg>
  )
})

/** Cięcie na arbuzie: kąt i odległość od środka. */
export interface Scar {
  n: number
  angle: number
  off: number
}
const RIND = [-20, -11.5, 0, 11.5, 20]
const Rind = () => (
  <>
    <path className={css.ink} fill="none" style={{ strokeWidth: 2.6, strokeLinecap: 'round' }} d="M0-24Q-1-28 3-30" />
    <circle className={css.ink} style={{ strokeWidth: 1.8 }} r="25" fill={paint('arbuz')} />
    <g clipPath="url(#ninja-kula)">
      {RIND.map((x) => (
        <path key={x} fill="#14592a" d={`M0-26Q${x * 1.1 - 1}-20 ${x - 2}-13L${x - 3.4}-9 ${x - 1.4}-6 ${x - 3.2}-1 ${x - 1.2} 3 ${x - 3} 8 ${x - 1.5} 13Q${x * 1.1 - 1} 20 0 26 ${x * 1.1 + 2} 20 ${x + 2} 13L${x + 3.2} 9 ${x + 1.4} 5 ${x + 3.4} 0 ${x + 1.5}-4 ${x + 3}-9 ${x + 2}-13Q${x * 1.1 + 2}-20 0-26z`} />
      ))}
      <path fill="#0d3d1d" opacity=".35" d="M20-18Q28 6 8 25H30V-18z" />
    </g>
    <circle className={css.ink} style={{ strokeWidth: 1.8, fill: 'none' }} r="25" />
    <path fill="#fff" opacity=".85" d="M-18.5-5Q-17-15-7.5-19-6.5-16.5-10.5-13.5-15-10-15.5-4.5-17-2.5-18.5-5z" />
    <circle cx="-16.2" cy="1.5" r="1.7" fill="#fff" opacity=".85" />
  </>
)
const Seed = ({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path fill="#2a1410" d="M0-1.5Q1.3.3 0 1.3-1.3.3 0-1.5z" />
    <circle cx="-.25" cy=".2" r=".25" fill="#fff" />
  </g>
)

/** Wielki arbuz na finał. Rozcięcie zostaje dokładnie tam, gdzie przejechał palec. */
export const Arbuz = memo(function Arbuz({ scars }: { scars: Scar[] }) {
  return (
    <svg className={css.melon} viewBox="-27 -27 54 54" aria-hidden="true">
      <Rind />
      <g clipPath="url(#ninja-kula)">
        {scars.map(({ n, angle, off }) => {
          const half = Math.sqrt(24 * 24 - off * off)
          const lens = (wide: number, tall: number) => `M${-wide} 0Q0 ${-tall} ${wide} 0 0 ${tall}${-wide} 0z`
          return (
            <g key={n} transform={`rotate(${angle}) translate(0 ${off})`}>
              <g className={css.gash}>
                <path fill="#e9ffd0" stroke="var(--ink)" strokeWidth="1.1" d={lens(half, 8)} />
                <path fill={paint('miazsz')} d={lens(half - 2.5, 5.6)} />
                <Seed x={-half * 0.42} y={0} turn={80} />
                <Seed x={0} y={0.4} turn={95} />
                <Seed x={half * 0.4} y={-0.2} turn={85} />
              </g>
            </g>
          )
        })}
      </g>
    </svg>
  )
})

const SEEDS = Array.from({ length: 11 }, (_, i) => {
  const angle = (i / 11) * 2 * Math.PI
  const far = i % 2 ? 0.68 : 0.5
  return { x: Math.cos(angle) * 21 * far, y: Math.sin(angle) * 11.5 * far, turn: (angle * 180) / Math.PI + 90 }
})
export const PolowkaArbuza = memo(function PolowkaArbuza({ side }: { side: 1 | -1 }) {
  return (
    <svg className={css.melon} viewBox="-27 -27 54 54" aria-hidden="true">
      <g clipPath={`url(#ninja-${side < 0 ? 'gora' : 'dol'})`}>
        <Rind />
      </g>
      <ellipse className={css.ink} style={{ strokeWidth: 1.8 }} rx="25" ry="14" fill="#3aa53a" />
      <ellipse rx="23.2" ry="12.7" fill="#e9ffd0" />
      <ellipse rx="21" ry="11.3" fill={paint('miazsz')} />
      {SEEDS.map((seed) => (
        <Seed key={seed.turn} {...seed} />
      ))}
      <path fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".8" d="M-16.5-4Q-13-8-6-9.3" />
    </svg>
  )
})

/** Odłamek: trójkątny plaster ze skórką. */
export const Plaster = memo(function Plaster() {
  return (
    <svg className={css.wedge} viewBox="-10 -10 20 20" aria-hidden="true">
      <path className={css.ink} fill="#3aa53a" d="M-8.5 3.5 0-9 8.5 3.5Q0 10.5-8.5 3.5z" />
      <path fill="#e9ffd0" d="M-7 3 0-7.6 7 3Q0 8.4-7 3z" />
      <path fill={paint('miazsz')} d="M-5.9 2.2 0-7 5.9 2.2Q0 6.3-5.9 2.2z" />
      <Seed x={-1.8} y={1} />
      <Seed x={2} y={0.8} />
      <Seed x={0} y={-2.6} />
    </svg>
  )
})
