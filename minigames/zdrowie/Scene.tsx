import { memo } from 'react'
import { TOASTS, isHit, type Grade } from './logic.ts'
import css from './zdrowie.module.css'

// Rysunek w SVG: gość za barem wyciąga kufel, a kółko pokazuje, kiedy stuknąć.

const INK = 'var(--ink)'
export const WIDTH = 360
export const HEIGHT = 600
/** Tu spotykają się kufle. */
export const MEET = { x: 180, y: 420 }
/** Promień małego kółka. */
const TARGET = 46

interface Props {
  /** Numer gościa. */
  guest: number
  /** 0: kufel daleko, 1: zetknięcie. */
  part: number
  grade: Grade | null
  /** Stuknięcie teraz byłoby trafieniem. */
  open: boolean
  /** Gość tylko udawał i właśnie cofa kufel. */
  tease: boolean
  streak: number
  golden: boolean
  sleeve: string
  /** Pokaż palec, dopóki gracz pierwszy raz nie trafi. */
  teach: boolean
}

export function Scene({ guest, part, grade, open, tease, streak, golden, sleeve, teach }: Props) {
  const hit = grade !== null && isHit(grade)
  const near = Math.min(1, part)
  // Kufel gościa jedzie po łuku z góry, a mój czeka tuż obok miejsca spotkania.
  const his = hit
    ? { x: 268, y: 392, turn: -12 }
    : grade === 'late'
      ? { x: 304, y: 296, turn: 40 }
      : { x: 268 + (1 - part) * 118, y: 392 - Math.sin((1 - near) * Math.PI * 0.5) * 92, turn: -12 - (1 - part) * 34 }
  const mine = hit ? { x: 92, y: 392, turn: 12 } : grade === 'early' || grade === 'fooled' ? { x: 74, y: 452, turn: 74 } : { x: 62, y: 398, turn: 4 }
  return (
    <svg className={css.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {(hit || golden || streak >= 3) && (
        <g className={css.rays}>
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d="M0 0L-36-900H36Z" transform={`rotate(${(i * 360) / 14})`} fill="var(--bg)" opacity={hit ? 0.42 : 0.2} />
          ))}
        </g>
      )}
      <g key={guest} className={css.arrive}>
        <Guest number={guest} mood={tease ? 'fooled' : grade} close={near > 0.55} />
      </g>
      <Counter />
      <g className={css.mine} style={{ transform: `translate(${mine.x}px, ${mine.y}px) rotate(${mine.turn}deg)` }}>
        <Mug sleeve={sleeve} hand="#fff" golden={golden} empty={grade === 'early' || grade === 'fooled'} />
      </g>
      <g
        key={`m${guest}`}
        className={grade ? css.mine : ''}
        style={{ transform: `translate(${his.x}px, ${his.y}px) rotate(${his.turn}deg) scaleX(-1)` }}
      >
        <Mug sleeve={GUESTS[guest % GUESTS.length]!.shirt} hand={GUESTS[guest % GUESTS.length]!.skin} golden={golden} empty={grade === 'late'} />
      </g>
      {(grade === 'early' || grade === 'fooled') && (
        <path className={css.spill} d="M96 500q-30 6-14 18t70 7 78-9-20-19-62-3-52 6Z" fill="var(--beer)" stroke={INK} strokeWidth="5" />
      )}
      {!grade && part > 0 && <Ring part={part} open={open} tease={tease} teach={teach} />}
      {(grade === 'early' || grade === 'late') && <Gap part={part} />}
      {hit && <circle className={css.wave} cx={MEET.x} cy={MEET.y} r="54" fill="none" stroke="#fff" strokeWidth="9" />}
    </svg>
  )
}

/** Promień dużego kółka. Po zetknięciu kurczy się dalej, więc spóźnienie też widać. */
const radius = (part: number) => TARGET + (1 - part) * 150

/** Po pudle: kółko zatrzymane w chwili stuknięcia i czerwony pas, czyli o ile się nie zgadzało. */
function Gap({ part }: { part: number }) {
  const r = radius(part)
  return (
    <g fill="none">
      <circle cx={MEET.x} cy={MEET.y} r={(r + TARGET) / 2} stroke="#ff3b1f" strokeWidth={Math.abs(r - TARGET)} opacity="0.45" />
      <circle cx={MEET.x} cy={MEET.y} r={TARGET} stroke={INK} strokeWidth="15" />
      <circle cx={MEET.x} cy={MEET.y} r={TARGET} stroke="#fff" strokeWidth="8" />
      <circle cx={MEET.x} cy={MEET.y} r={r} stroke={INK} strokeWidth="13" />
      <circle cx={MEET.x} cy={MEET.y} r={r} stroke="#ffc928" strokeWidth="7" />
    </g>
  )
}

/** Duże kółko kurczy się do małego. Gdy się pokryją, kufle się stykają. */
function Ring({ part, open, tease, teach }: { part: number; open: boolean; tease: boolean; teach: boolean }) {
  const r = radius(part)
  return (
    <g fill="none">
      <circle cx={MEET.x} cy={MEET.y} r={TARGET} stroke={INK} strokeWidth="15" opacity="0.8" />
      <circle cx={MEET.x} cy={MEET.y} r={TARGET} stroke={open ? '#5dff8f' : '#fff'} strokeWidth="8" />
      <circle cx={MEET.x} cy={MEET.y} r={r} stroke={INK} strokeWidth="13" opacity={Math.min(0.8, part * 2)} />
      <circle data-testid="zdrowie-kolo" cx={MEET.x} cy={MEET.y} r={r} stroke={open ? '#5dff8f' : tease ? '#ff3d8b' : '#ffc928'} strokeWidth="7" opacity={Math.min(1, part * 3)} />
      {teach && (
        <path
          d="M170 484Q154 466 156 454q8-4 14 6V422q0-8 8-8t8 8v24q18 0 20 12 0 14-8 26Z"
          transform={`translate(0 ${open ? 0 : 26})`}
          fill="#fff"
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
      )}
    </g>
  )
}

const BOTTLES = ['#1f9d63', '#ff3d8b', '#2fd3c9', '#ffc928', '#d92b12', '#7a5be0']

/** Ściana z półkami stoi na osobnej warstwie, więc kufle i kółko nie każą rysować jej od nowa. */
export const Room = memo(function Room() {
  return (
    <svg className={`${css.svg} ${css.still}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect x="-300" y="-500" width="960" height="1200" fill="var(--wall)" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={-300 + i * 80} y="-500" width="40" height="1200" fill="var(--wall-dark)" />
      ))}
      {[86, 206, 326].map((y, row) => (
        <g key={y}>
          {Array.from({ length: 26 }, (_, i) => {
            const h = 42 + ((i * 7 + row) % 3) * 9
            return (
              <g key={i} transform={`translate(${-282 + i * 36} ${y})`}>
                <path d={`M-5 ${-h}h10v13c0 7 6 8 6 16V0h-22v${29 - h}c0-8 6-9 6-16z`} fill={BOTTLES[(i * 5 + row) % 6]} />
                <path d={`M-6 -10V${34 - h}`} stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
                <rect x="-10" y="-19" width="20" height="9" fill="#fff" opacity="0.6" />
              </g>
            )
          })}
          <rect x="-300" y={y} width="960" height="11" fill="var(--wood-dark)" stroke={INK} strokeWidth="3" />
        </g>
      ))}
      <rect x="-300" y="-500" width="960" height="1200" fill="var(--wall-dark)" opacity="0.35" />
      <path d="M150-500h60l210 1000H-60Z" fill="var(--light)" opacity="0.18" />
    </svg>
  )
})

const Counter = memo(function Counter() {
  return (
    <g>
      <rect x="-300" y="510" width="960" height="190" fill="var(--wood-dark)" />
      {[-90, -16, 58, 132, 206, 280, 354, 428].map((x) => (
        <path key={x} d={`M${x} 513v190`} stroke="var(--wood-deep)" strokeWidth="4" />
      ))}
      <rect x="-300" y="512" width="960" height="12" fill={INK} opacity="0.28" />
      <rect x="-300" y="482" width="960" height="30" fill="var(--wood)" stroke={INK} strokeWidth="5" />
      <path d="M-300 490H660" stroke="#fff" strokeWidth="3" opacity="0.35" />
    </g>
  )
})

const GUESTS = [
  { skin: '#f0a07c', shirt: '#fff', hair: '#7a3b12', cut: 'short', tash: true, beard: false },
  { skin: '#ffd2b0', shirt: '#ff3d8b', hair: '#d92b12', cut: 'bun', tash: false, beard: false },
  { skin: '#8d5534', shirt: '#2fd3c9', hair: '#17120e', cut: 'bald', tash: false, beard: true },
  { skin: '#ffd2b0', shirt: '#1f9d4d', hair: '#e8e2f0', cut: 'long', tash: false, beard: false },
  { skin: '#c98254', shirt: '#ffc928', hair: '#17120e', cut: 'curly', tash: true, beard: false },
] as const

const Guest = memo(function Guest({ number, mood, close }: { number: number; mood: Grade | null; close: boolean }) {
  const { skin, shirt, hair, cut, tash, beard } = GUESTS[number % GUESTS.length]!
  const happy = mood === 'perfect' || mood === 'good' || mood === 'fooled' || mood === 'dodged'
  const sad = mood === 'early' || mood === 'late'
  const mouth = happy ? 'M154 312h52q-4 26-26 26t-26-26Z' : sad ? 'M164 328q16-14 32 0' : close ? 'M162 312h36q0 22-18 22t-18-22Z' : 'M162 316q18 14 36 0'
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      {cut === 'long' && <path d="M114 290q-8-92 66-92t66 92l8 76H106Z" fill={hair} />}
      <path d="M84 500q0-134 70-146h52q70 12 70 146Z" fill={shirt} />
      <path d="M152 352q28 34 56 0" fill={skin} />
      <g className={mood === null ? (close ? css.shouting : css.breathing) : ''}>
        {cut === 'bun' && <circle cx="180" cy="192" r="24" fill={hair} />}
        <circle cx="122" cy="284" r="13" fill={skin} />
        <circle cx="238" cy="284" r="13" fill={skin} />
        <path d="M124 272q0-60 56-60t56 60v26q0 56-56 56t-56-56Z" fill={skin} />
        {beard && <path d="M124 292q10 14 28 12 28-10 56 0 18 2 28-12v16q-4 60-56 60t-56-60Z" fill={hair} />}
        {cut !== 'bald' && (
          <path
            d={
              cut === 'curly'
                ? 'M118 270q-20-16-4-34-2-22 22-24 12-22 34-12 20-14 36 4 24-4 26 20 22 12 10 32 2 12-6 14-10-6-14-22-42 10-84 0-6 18-20 22Z'
                : 'M120 268q-6-70 60-70t60 70q-14-4-18-26-40 10-84 0-4 22-18 26Z'
            }
            fill={hair}
          />
        )}
        {happy ? (
          <path d="M144 280q10-14 20 0M196 280q10-14 20 0" fill="none" />
        ) : sad ? (
          <path d="M144 270l18 8-18 8M216 270l-18 8 18 8" fill="none" />
        ) : (
          <>
            <circle cx="154" cy="278" r="10" fill="#fff" strokeWidth="4" />
            <circle cx="206" cy="278" r="10" fill="#fff" strokeWidth="4" />
            <circle cx={close ? 154 : 157} cy="280" r="4.5" fill={INK} stroke="none" />
            <circle cx={close ? 206 : 209} cy="280" r="4.5" fill={INK} stroke="none" />
          </>
        )}
        <path d={mouth} fill={happy || (close && !sad) ? '#7d1404' : 'none'} />
        {mood === 'fooled' && <path d="M168 330q0 20 12 20t12-20Z" fill="#ff3d8b" />}
        {tash && <path d="M180 300q-10-8-22 0t-24-4q8 18 26 16 14-2 20-8 6 6 20 8 18 2 26-16-12 12-24 4t-22 0Z" fill={hair} strokeWidth="4" />}
      </g>
    </g>
  )
})

/** Początek układu to górna część szkła, żeby kufel obracał się w dłoni. */
const Mug = memo(function Mug({ sleeve, hand, golden, empty }: { sleeve: string; hand: string; golden: boolean; empty: boolean }) {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" transform="scale(1.12) translate(-14 -40)">
      <path d="M-396 524L-12 92l30 26L-352 556Z" fill={sleeve} />
      <path d="M28 40H16a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h12" fill="none" strokeWidth="13" />
      <path d="M28 40H16a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h12" fill="none" stroke={golden ? '#ffc928' : '#fff'} strokeWidth="5" />
      <path d="M28 24h62v74a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10z" fill={empty ? '#e9dff2' : golden ? '#ffe45c' : 'var(--beer)'} />
      {!empty && <path d="M74 27h14v70q0 8-8 8h-6Z" fill={golden ? 'var(--bg)' : 'var(--beer-dark)'} stroke="none" />}
      <path d="M46 42v50M59 42v50M72 42v50" stroke={empty ? '#c9bcd6' : 'var(--beer-dark)'} strokeWidth="4" strokeLinecap="round" />
      <path d="M37 42v34" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
      {!empty && <path d="M22 28a12 12 0 0 1 14-16 15 15 0 0 1 27-2 14 14 0 0 1 24 6 9 9 0 0 1 8 14q-8 8-16 2-6 12-14 0-12 8-20 0-12 6-23-4z" fill="#fff" />}
      <path d="M-14 92Q-22 50 4 44q18-2 18 8 6 2 4 12 4 4 0 12 0 10-10 14L10 108Z" fill={hand} />
      <path d="M8 56h16M8 68h18M8 80h14" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  )
})

/** Osiem kropek toastów: trafione, zepsute i te, które zostały. */
export function Marks({ results, current }: { results: boolean[]; current: number }) {
  return (
    <svg className={css.marks} viewBox="0 0 168 24" role="img" aria-label={`Toast ${Math.min(current + 1, TOASTS)} z ${TOASTS}`}>
      {Array.from({ length: TOASTS }, (_, i) => {
        const done = results[i]
        const last = i === TOASTS - 1
        return (
          <g key={i} transform={`translate(${i * 21 + 10} 12)`} stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle r={i === current ? 9.5 : 7.5} fill={done === undefined ? (last ? '#ffc928' : '#fff') : done ? '#1f9d4d' : 'var(--red)'} />
            {done !== undefined && <path d={done ? 'M-3 0l2 3 4-6' : 'M-3-3l6 6M3-3l-6 6'} stroke="#fff" strokeWidth="2.5" fill="none" />}
          </g>
        )
      })}
    </svg>
  )
}
