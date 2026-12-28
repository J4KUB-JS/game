import { PENALTY, TOASTS } from './logic.ts'
import css from './zdrowie.module.css'

// Rysunek baru w SVG. Barman krzyczy toasty, a gracz stuka się z nim kuflem.

const INK = 'var(--ink)'

/** wait: cisza, shout: toast na ekranie, hit: trafiony, early: falstart, late: przegapiony. */
export type Mood = 'wait' | 'shout' | 'hit' | 'early' | 'late'

export function Bar({ mood, lines, color }: { mood: Mood; lines: string[]; color: string }) {
  const bad = mood === 'early' || mood === 'late'
  return (
    <svg className={css.bar} viewBox="0 0 360 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect x="-200" y="-400" width="760" height="1000" fill={bad ? '#8f1d0c' : '#4a2a63'} />
      {mood === 'hit' && (
        <g className={css.rays}>
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d="M0 0L-34-620H34Z" transform={`rotate(${(i * 360) / 14})`} fill="#ffc928" opacity="0.4" />
          ))}
        </g>
      )}
      <Shelf />
      <Barman mood={mood} />
      <rect x="-200" y="452" width="760" height="24" fill="#eaa663" stroke={INK} strokeWidth="5" />
      <rect x="-200" y="476" width="760" height="130" fill="#b96d2e" stroke={INK} strokeWidth="5" />
      {[-60, 30, 120, 210, 300, 390].map((x) => (
        <path key={x} d={`M${x} 479v130`} stroke="#8f4f1c" strokeWidth="4" />
      ))}
      <g className={`${css.mug} ${css[mood]}`}>
        <Mug color={color} empty={mood === 'early'} />
      </g>
      <g className={`${css.mug} ${css.his} ${css[mood]}`}>
        <Mug color="#fff" empty={mood === 'late'} />
      </g>
      {mood === 'early' && <path className={css.puddle} d="M52 470q-26 6-12 16t60 6 66-8-18-16-52-2-44 4Z" fill="#f29a1f" stroke={INK} strokeWidth="4" />}
      <Bubble key={lines.join()} mood={mood} lines={lines} />
    </svg>
  )
}

function Bubble({ mood, lines }: { mood: Mood; lines: string[] }) {
  const quiet = mood === 'wait'
  const fill = quiet ? '#6a4289' : mood === 'hit' ? 'var(--blue)' : mood === 'shout' ? '#fff' : 'var(--red)'
  const ink = mood === 'shout' ? INK : '#fff'
  return (
    <g className={css.bubble}>
      <path
        d={quiet ? 'M100 142q0-30 30-30h100q30 0 30 30t-30 30h-32l-16 20-12-20h-40q-30 0-30-30Z' : 'M32 118q0-46 46-46h204q46 0 46 46v32q0 46-46 46h-76l-22 30-14-30H78q-46 0-46-46Z'}
        fill={fill}
        stroke={INK}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <text className={css.text} fill={ink} data-testid="zdrowie-text">
        {quiet ? (
          <tspan x="180" y="152" fontSize="28">
            {lines[0]}
          </tspan>
        ) : (
          lines.map((line, i) => (
            <tspan key={i} x="180" y={i === 0 ? 125 : 176} fontSize={mood === 'shout' ? 50 : i === 0 ? 48 : 27}>
              {line}
            </tspan>
          ))
        )}
      </text>
    </g>
  )
}

/** Półka z butelkami za barem. */
function Shelf() {
  const bottles = [
    [-52, '#2fd3c9', 74],
    [-18, '#ff3d8b', 58],
    [14, '#1f9d4d', 84],
    [48, '#ffc928', 62],
    [284, '#ff3d8b', 80],
    [318, '#ffc928', 60],
    [350, '#2fd3c9', 78],
    [384, '#1f9d4d', 56],
  ] as const
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
      {bottles.map(([x, fill, h]) => (
        <path key={x} d={`M${x} 366v${-h * 0.6}q0-8 8-12v${-h * 0.3}h10v${h * 0.3}q8 4 8 12v${h * 0.6}Z`} fill={fill} />
      ))}
      <path d="M-200 366h284v12h-284ZM276 366h284v12H276Z" fill="#b96d2e" />
    </g>
  )
}

function Barman({ mood }: { mood: Mood }) {
  const mouth = {
    wait: 'M166 356h28',
    shout: 'M160 350h40q0 26-20 26t-20-26Z',
    hit: 'M158 350h44q-4 22-22 22t-22-22Z',
    early: 'M164 364q16-14 32 0',
    late: 'M162 354q18 14 36 0',
  }[mood]
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M92 470q2-76 58-84h60q56 8 58 84Z" fill="#fff" />
      <path d="M118 470l18-78 44 40 44-40 18 78Z" fill="#17120e" />
      <path d="M180 402l-24-12v26ZM180 402l24-12v26Z" fill="var(--red)" />
      <g className={mood === 'shout' ? css.shouting : mood === 'wait' ? css.breathing : ''}>
        <circle cx="122" cy="324" r="13" fill="#f0a07c" />
        <circle cx="238" cy="324" r="13" fill="#f0a07c" />
        <path d="M124 312q0-60 56-60t56 60v26q0 50-56 50t-56-50Z" fill="#f0a07c" />
        <path d="M120 306q-4-66 60-66t60 66q-14-4-18-26-40 10-84 0-4 22-18 26Z" fill="#7a3b12" />
        {mood === 'hit' ? (
          <path d="M144 318q10-14 20 0M196 318q10-14 20 0" fill="none" />
        ) : mood === 'early' ? (
          <path d="M144 308l18 8-18 8M216 308l-18 8 18 8" fill="none" />
        ) : (
          <g className={mood === 'wait' ? css.looking : ''}>
            <circle cx="154" cy="316" r={mood === 'shout' ? 11 : 9} fill="#fff" strokeWidth="4" />
            <circle cx="206" cy="316" r={mood === 'shout' ? 11 : 9} fill="#fff" strokeWidth="4" />
            <circle className={css.pupil} cx="154" cy="317" r="4" fill={INK} stroke="none" />
            <circle className={css.pupil} cx="206" cy="317" r="4" fill={INK} stroke="none" />
          </g>
        )}
        <path d={mouth} fill={mood === 'shout' || mood === 'hit' ? '#7d1404' : 'none'} />
        <path d="M180 338q-10-8-22 0t-24-4q8 18 26 16 14-2 20-8 6 6 20 8 18 2 26-16-12 12-24 4t-22 0Z" fill="#7a3b12" strokeWidth="4" />
      </g>
    </g>
  )
}

/** Kontur jest zawsze czarny, a kolor gracza to rękaw i pasek, więc kufel widać na każdym tle. */
function Mug({ color, empty }: { color: string; empty: boolean }) {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path d="M-90 176L-8 92l26 24L-60 206Z" fill={color} />
      <path d="M28 40H16a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h12" fill="none" strokeWidth="13" />
      <path d="M28 40H16a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h12" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M28 26h62v68a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10z" fill={empty ? '#e9dff2' : '#f29a1f'} />
      <path d="M40 40v48" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
      <path d="M28 58h62v20H28z" fill={color} strokeWidth="4" />
      {!empty && <path d="M22 28a12 12 0 0 1 14-16 15 15 0 0 1 27-2 14 14 0 0 1 24 6 9 9 0 0 1 8 14z" fill="#fff" />}
      {/* Palce na uchu */}
      <path d="M-14 92Q-22 50 4 44q18-2 18 8 6 2 4 12 4 4 0 12 0 10-10 14L10 108Z" fill="#f0a07c" />
      <path d="M8 56h16M8 68h18M8 80h14" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  )
}

/** Trzy małe kufle: co już było, który toast teraz i co zostało. */
export function Marks({ costs, current }: { costs: number[]; current: number }) {
  return (
    <svg className={css.marks} viewBox="0 0 104 34" role="img" aria-label={`Toast ${current + 1} z ${TOASTS}`}>
      {Array.from({ length: TOASTS }, (_, i) => {
        const cost = costs[i]
        const good = cost !== undefined && cost < PENALTY
        return (
          <g key={i} transform={`translate(${i * 34 + 3} ${i === current ? 1 : 5})`} stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 8h4a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-4" fill="none" stroke="#fff" />
            <path d="M1 2h19v23H1Z" fill={cost === undefined ? '#fff' : good ? '#1f9d4d' : 'var(--red)'} />
            {cost !== undefined && <path d={good ? 'M6 14l3 4 6-8' : 'M6 9l9 9M15 9l-9 9'} fill="none" stroke="#fff" strokeWidth="3" />}
          </g>
        )
      })}
    </svg>
  )
}
