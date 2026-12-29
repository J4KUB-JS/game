import { memo, type CSSProperties } from 'react'
import { isBill, type Tray, type Vector } from './logic.ts'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import css from './taca.module.css'

// Rysunek w SVG: na tacę patrzymy z góry i trochę z ukosa, tak jak na stół w Rzucie do kubka.

const INK = 'var(--ink)'
export const WIDTH = 360
export const HEIGHT = 500
const CENTER = { x: 180, y: 232 }
const R = 150
const OVAL = 0.8
/** O ile opada brzeg w pełni przechylonej tacy. */
const DIP = 46

/** Punkt tacy na rysunku. Brzeg, w który taca się przechyla, opada w dół ekranu. */
export function spot({ x, y }: Vector, tilt: Vector): Vector {
  return { x: CENTER.x + x * R, y: CENTER.y + y * R * OVAL + (x * tilt.x + y * tilt.y) * DIP }
}

export interface Drop {
  id: number
  at: Vector
  v: Vector
  tilt: Vector
}

/** Zebrany napiwek: skąd leci do sumy, dokąd, i gdzie napisać, ile był wart. */
export interface Gain {
  id: number
  at: Vector
  sum: Vector
  label: Vector
  bill: boolean
  text: string
}

/** Spadło za tacę, więc leci pod nią, a nie przed nią. */
const isBehind = ({ at }: Drop) => at.y < -0.2

/** Gdzie na podłodze rozbije się szkło. Zawsze tam, gdzie plamy nie zasłoni taca, ręka ani brzeg ekranu. */
export function splash(drop: Drop): Vector {
  const from = spot(drop.at, drop.tilt)
  const speed = Math.hypot(drop.v.x, drop.v.y) || 1
  let x = Math.max(48, Math.min(WIDTH - 48, from.x + (drop.v.x / speed) * 30))
  if (isBehind(drop)) return { x, y: from.y - 74 }
  if (Math.abs(x - CENTER.x) < 88) x = CENTER.x + (x < CENTER.x ? -88 : 88)
  return { x, y: Math.min(HEIGHT - 72, from.y + (drop.v.y / speed) * 30 + 86) }
}

interface Props {
  tray: Tray
  size: number
  tip: Vector
  me: { bg: string; ink: string }
  mood: Mood
  drop: Drop | null
  gain: Gain | null
}

export function Scene({ tray, size, tip, me, mood, drop, gain }: Props) {
  const { tilt, risk } = tray
  const glass = spot(tray.at, tilt)
  const coin = spot(tip, tilt)
  const behind = drop !== null && isBehind(drop)
  // Kufel zasłania napiwek leżący tuż za nim, więc wtedy prześwituje.
  const hides = Math.abs(coin.x - glass.x) < 34 && glass.y - coin.y > 6 && glass.y - coin.y < 84
  // Taca to koło, które przechył rozciąga i pochyla, więc cały blat rysuje jedna macierz.
  const plane = `matrix(1 ${(tilt.x * DIP) / R} 0 ${OVAL + (tilt.y * DIP) / R} ${CENTER.x} ${CENTER.y})`
  const r = size * R
  return (
    <svg className={css.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <ellipse cx={CENTER.x + 26} cy={CENTER.y + 116} rx={r * 0.95} ry={r * 0.6} fill={INK} opacity="0.28" />
      {/* Kelner niesie tacę nad głową: rękaw w kolorze gracza, biała rękawiczka. */}
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M156 460L158 372h44l2 88Z" fill={me.bg} />
        <path d="M190 376h11l2 84h-13Z" fill={INK} stroke="none" opacity="0.22" />
        <path d="M148 356h64v24h-64Z" fill="var(--metal)" />
        <path d="M146 358q-28-40-40-90h148q-12 50-40 90Z" fill="#fff" />
        <path d="M150 342q-14-22-22-46M180 346v-40" fill="none" strokeWidth="3" strokeLinecap="round" />
      </g>
      <svg x="122" y="386" width="116" height="139" overflow="visible">
        <Postac bg={me.bg} ink={me.ink} mood={mood} />
      </svg>
      {behind && <Falling key={`d${drop.id}`} drop={drop} />}
      <g transform={`translate(0 11) ${plane}`}>
        <circle r={r} fill="var(--metal-dark)" stroke={INK} strokeWidth="6" />
      </g>
      <g transform={plane}>
        <circle r={r} fill="#eef2f6" stroke={INK} strokeWidth="6" />
        <circle r={r * 0.87} fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
        <path d={`M${-r * 0.7} ${-r * 0.25}A${r * 0.75} ${r * 0.75} 0 0 1 ${-r * 0.1} ${-r * 0.73}`} fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
        <path d={`M${r * 0.6} ${r * 0.42}A${r * 0.75} ${r * 0.75} 0 0 1 ${r * 0.3} ${r * 0.67}`} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
        {risk && <circle className={css.risk} r={r * 0.95} fill="none" stroke="var(--red)" strokeWidth="13" />}
      </g>
      {/* Co jest bliżej gracza, przykrywa to, co dalej. */}
      {coin.y <= glass.y && <Tip key={`t${tray.tip}`} at={coin} bill={isBill(tray.tip)} />}
      {tray.down === 0 && (
        <g key={`g${tray.falls}`} transform={`translate(${glass.x} ${glass.y})`}>
          <g className={`${css.land} ${hides ? css.clear : ''}`}>
            <Pint tilt={tilt} v={tray.v} scared={risk} />
          </g>
        </g>
      )}
      {coin.y > glass.y && <Tip key={`t${tray.tip}`} at={coin} bill={isBill(tray.tip)} />}
      {drop && !behind && <Falling key={`d${drop.id}`} drop={drop} />}
      {gain && (
        <g key={`p${gain.id}`}>
          <g transform={`translate(${gain.at.x} ${gain.at.y})`}>
            <g className={css.fly} style={{ '--x': `${gain.sum.x - gain.at.x}px`, '--y': `${gain.sum.y - gain.at.y}px` } as CSSProperties} stroke={INK} strokeWidth="4" strokeLinejoin="round">
              <Money bill={gain.bill} />
            </g>
          </g>
          <text className={css.gain} x={gain.label.x} y={gain.label.y} style={gain.bill ? { fill: '#7dffa8', fontSize: 40 } : undefined}>
            {gain.text}
          </text>
        </g>
      )}
    </svg>
  )
}

/** Kafelek podłogi ma 72 na 58, więc wzór powtarza się co 116, a stoliki co osiem takich pasów. */
const LAP = 928
const TABLES = [
  [-28, 90],
  [394, 330],
  [-34, 560],
  [398, 790],
] as const

/**
 * Podłoga jedzie w dół, bo kelner idzie przed siebie między stolikami. Rysuje się raz, a przesuwa ją CSS
 * na osobnej warstwie: dwa takie same okrążenia jedno nad drugim, więc zapętlenia nie widać.
 */
export const Floor = memo(function Floor({ still }: { still: boolean }) {
  return (
    <svg className={css.floor} viewBox={`0 0 ${WIDTH} ${2 * LAP}`} style={still ? { animationPlayState: 'paused' } : undefined} aria-hidden="true">
      <defs>
        <pattern id="taca-kafle" width="144" height="116" patternUnits="userSpaceOnUse">
          <path d="M0 0h72v58h72v58H72V58H0Z" fill="var(--floor)" />
        </pattern>
      </defs>
      <rect width={WIDTH} height={2 * LAP} fill="var(--floor-dark)" />
      <rect width={WIDTH} height={2 * LAP} fill="url(#taca-kafle)" />
      {[-LAP, 0, LAP].map((lap) =>
        TABLES.map(([x, y]) => (
          <g key={`${lap}:${y}`} transform={`translate(${x} ${y + lap})`} stroke={INK} strokeWidth="5">
            <ellipse cx="8" cy="22" rx="82" ry="62" fill={INK} stroke="none" opacity="0.25" />
            <ellipse cy="9" rx="78" ry="60" fill="var(--wood-deep)" />
            <ellipse rx="78" ry="60" fill="var(--wood)" />
            <ellipse rx="67" ry="51" fill="var(--wood-dark)" stroke="none" opacity="0.55" />
            <path d="M-34-43v86M0-51V51M34-43v86" fill="none" strokeWidth="3" opacity="0.45" />
            <ellipse cx={x < 0 ? 46 : -46} cy="6" rx="13" ry="10" fill="none" stroke="var(--wood-deep)" strokeWidth="3" opacity="0.6" />
          </g>
        )),
      )}
    </svg>
  )
})

function Tip({ at, bill }: { at: Vector; bill: boolean }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <ellipse className={css.pulse} rx="34" ry="27" fill="none" stroke={bill ? '#1f9d4d' : '#e09a00'} strokeWidth="4" />
      <ellipse cy="3" rx={bill ? 34 : 20} ry={bill ? 15 : 13} fill={INK} opacity="0.3" />
      <g className={css.tip} stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <Money bill={bill} />
      </g>
    </g>
  )
}

function Money({ bill }: { bill: boolean }) {
  return (
    <>
      {bill ? (
        <>
          <path d="M-34-18q17-9 34 0t34 0v24q-17 9-34 0t-34 0Z" fill="#37c46b" />
          <ellipse cy="-6" rx="9" ry="8" fill="#e8ffd9" strokeWidth="3" />
          <text className={css.sign} y="-1.5" fontSize="12">
            ×3
          </text>
        </>
      ) : (
        <>
          <ellipse cy="-2" rx="20" ry="16" fill="#e09a00" />
          <ellipse cy="-8" rx="20" ry="16" fill="var(--bg)" />
          <ellipse cy="-8" rx="13" ry="10" fill="none" stroke="#e09a00" strokeWidth="2.5" />
          <text className={css.sign} y="-3" fontSize="13">
            zł
          </text>
        </>
      )}
    </>
  )
}

/** Kufel z góry i z ukosa. Początek układu to środek dna. */
function Pint({ tilt, v, scared }: { tilt: Vector; v: Vector; scared: boolean }) {
  const lean = Math.max(-16, Math.min(16, tilt.x * 11))
  // Piwo zostaje w tyle za ruchem i chlupie.
  const slosh = { x: Math.max(-5, Math.min(5, -v.x * 3.5)), y: Math.max(-4, Math.min(4, -v.y * 3)) }
  return (
    <g>
      <ellipse cx="7" cy="5" rx="25" ry="17" fill={INK} opacity="0.3" />
      <g className={scared ? css.scared : ''}>
        <g transform={`rotate(${lean})`} stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <path d="M26-44h9q13 0 13 13v9q0 13-13 13h-11" fill="none" strokeWidth="13" />
          <path d="M26-44h9q13 0 13 13v9q0 13-13 13h-11" fill="none" stroke="#fff" strokeWidth="5" />
          <path d="M-28-56L-22 2A22 14 0 0 0 22 2L28-56Z" fill="var(--beer)" />
          <path d="M14-46h13L22 2q-4 7-13 10Z" fill="var(--beer-dark)" stroke="none" />
          <path d="M-16-32l4 28M0-28v30M16-32l-4 28" stroke="var(--beer-dark)" strokeWidth="4" strokeLinecap="round" />
          <path d="M-22-34l3 24" stroke="#ffe0a0" strokeWidth="5" strokeLinecap="round" />
          <ellipse cy="-56" rx="28" ry="20" fill="#e9dff2" />
          <g transform={`translate(${slosh.x} ${slosh.y - 58})`} strokeWidth="4">
            <path d="M-23 3q-6-10 4-14 2-9 13-7 8-7 16 0 12-1 12 8 8 6 1 13-2 9-13 8-9 7-18 1-12 1-15-9Z" fill="#fff" />
            <path d="M-8-6q5-5 10 0M6 4q4 3 8-1" fill="none" stroke="#d8cbb0" strokeWidth="3" strokeLinecap="round" />
          </g>
          <path d="M-28-56A28 20 0 0 0 28-56" fill="none" />
        </g>
      </g>
    </g>
  )
}

/** Spadający kufel leci dalej w tę stronę, w którą się ześlizgnął. */
function Falling({ drop }: { drop: Drop }) {
  const from = spot(drop.at, drop.tilt)
  const to = splash(drop)
  const x = to.x - from.x
  const y = to.y - from.y
  return (
    <g transform={`translate(${from.x} ${from.y})`}>
      <g className={css.fall} style={{ '--x': `${x}px`, '--y': `${y}px`, '--turn': `${drop.v.x < 0 ? -230 : 230}deg` } as CSSProperties}>
        <Pint tilt={{ x: 0, y: 0 }} v={drop.v} scared={false} />
      </g>
      <g transform={`translate(${x} ${y})`}>
        <g className={css.splat} stroke={INK} strokeWidth="4" strokeLinejoin="round">
          <path d="M-46 2q-10-14 10-18 4-14 24-9 18-12 32 2 22-2 20 13 14 10-6 18-8 13-28 7-18 9-30-2-20 1-22-11Z" fill="var(--beer)" />
          <path d="M-26-6l12-12 4 16ZM8 6l16-8 2 14ZM20-20l10-4-2 12Z" fill="#fff" />
        </g>
      </g>
    </g>
  )
}
