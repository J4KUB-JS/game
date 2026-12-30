import { memo, type ReactNode } from 'react'
import { COLORS } from '../../src/shared/config.ts'
import css from './wspolne.module.css'

export type Mood = 'ok' | 'effort' | 'happy' | 'hit' | 'scared'

const INK = '#17120e'
const ray = (i: number, many: number, radius: number) => {
  const angle = (i / many) * 2 * Math.PI
  return `${Math.round((50 + radius * Math.cos(angle)) * 10) / 10} ${Math.round((52 + radius * Math.sin(angle)) * 10) / 10}`
}
/** Karbowany brzeg kapsla i zagięcia blachy. */
const TEETH = `M${Array.from({ length: 21 }, (_, i) => `${ray(i - 0.5, 21, 40)}Q${ray(i, 21, 54)} ${ray(i + 0.5, 21, 40)}`).join('L')}z`
const PLEATS = Array.from({ length: 21 }, (_, i) => `M${ray(i + 0.5, 21, 40)}L${ray(i + 0.5, 21, 35)}`).join('')
/** Drobne grona wokół dużego, na którym jest twarz. */
const GRAPES = [[22, 34], [78, 34], [36, 24], [64, 24], [17, 55], [83, 55], [29, 73], [71, 73], [50, 84]] as const

export interface Character {
  name: string
  /** Sylwetka. Kolor i obrys dziedziczy z góry, żeby dało się ją narysować też jako białą obwódkę. */
  body: ReactNode
  /** Ozdoby na wierzchu, już bez obwódki. */
  extra?: ReactNode
  /** Środek twarzy i jej wielkość. */
  face: [x: number, y: number, size: number]
}

/** Po jednej postaci na kolor gracza, w kolejności z `COLORS`. Każda ma inną sylwetkę, nie tylko kolor. */
const CHARACTERS: Character[] = [
  {
    name: 'Kufel',
    body: (
      <>
        <path d="M72 40h9a14 14 0 0 1 14 14v14a14 14 0 0 1-14 14h-9V70h6a5 5 0 0 0 5-5v-8a5 5 0 0 0-5-5h-6z" />
        <path d="M14 28h64l-3 60a8 8 0 0 1-8 8H25a8 8 0 0 1-8-8z" />
        <path fill="#fff" d="M14 41a13 13 0 0 1 3-26A16 16 0 0 1 45 6a15 15 0 0 1 27 7 14 14 0 0 1 6 27q-5 4-9 1v9a5.5 5.5 0 0 1-11 0v-7q-6 6-13 1-7 5-13 0v3a5 5 0 0 1-10 0v-4q-4 1-8-1z" />
      </>
    ),
    extra: (
      <>
        <path d="M19 84h54l-.4 5a5 5 0 0 1-5 4.5H25a5 5 0 0 1-5-4.5z" fill="#fff" opacity="0.4" />
        <path d="M75 46l-2 36h-8l1-29q5-1 5-7z" fill="#17120e" opacity="0.2" />
        <path d="M23 56l1 22" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.75" />
        <path d="M81 46q8 1 8 9" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.7" />
        <path d="M24 27q1-6 7-6M50 16q5-4 10 0M58 31q6 2 10-3" stroke="#17120e" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.25" />
      </>
    ),
    face: [46, 65, 0.92],
  },
  {
    name: 'Butelka',
    body: (
      <>
        <path d="M40 0h20v20c0 14 17 17 17 35v33a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8V55c0-18 17-21 17-35z" />
        <path fill="#ffe45c" d="M38-14h24l4 13-4 3-4-2-4 3-4-3-4 3-4-3-4 2-4-3z" />
      </>
    ),
    extra: (
      <>
        <path d="M42.5 12h15v9q0 4 2 7H40.5q2-3 2-7z" fill="#fff3d6" />
        <path d="M25.5 48.5h49v37h-49z" fill="#17120e" opacity="0.28" />
        <path d="M25.5 47h49M25.5 86h49" stroke="#fff3d6" strokeWidth="4.5" fill="none" />
        <path d="M44-8h9" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M37 31q-6 5-7 12" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.75" />
        <path d="M65 34q8 7 8 12h-6q0-6-4-10z" fill="#17120e" opacity="0.22" />
      </>
    ),
    face: [50, 65, 0.86],
  },
  {
    name: 'Piana',
    body: (
      <>
        <path fill="#ffb02e" d="M17 52h66v38a6 6 0 0 1-6 6H23a6 6 0 0 1-6-6z" />
        <path d="M17 74a5.5 5.5 0 0 1-5-6v-6A17 17 0 0 1 8 31 18 18 0 0 1 24 13a19 19 0 0 1 28-9 19 19 0 0 1 28 9 18 18 0 0 1 13 19 17 17 0 0 1-5 30v13a5.5 5.5 0 0 1-11 0v-7q-7 5-13 1v4a5 5 0 0 1-10 0v-3q-8 4-15-1v9a5.5 5.5 0 0 1-11 0v-6q-5 3-11 2z" />
      </>
    ),
    extra: (
      <>
        <path d="M89 35q3 14-8 20-12 5-22 3 17-3 21-17 6-1 9-6z" fill="#17120e" opacity="0.13" />
        <path d="M75 80h5v9q0 4-4 4h-7q5-4 6-13z" fill="#17120e" opacity="0.18" />
        <path d="M17 32q0-9 9-11M42 12q6-4 12-1" stroke="#17120e" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.3" />
        <circle cx="79" cy="28" r="4.5" fill="none" stroke="#17120e" strokeWidth="3" opacity="0.3" />
        <circle cx="70" cy="18" r="3" fill="none" stroke="#17120e" strokeWidth="2.5" opacity="0.3" />
        <circle cx="19" cy="52" r="3.5" fill="none" stroke="#17120e" strokeWidth="2.5" opacity="0.3" />
        <path d="M23 82v5" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8" />
        <circle cx="45" cy="86" r="2.8" fill="#fff" opacity="0.85" />
        <circle cx="57" cy="81" r="2.3" fill="#fff" opacity="0.85" />
        <circle cx="66" cy="88" r="2.3" fill="#fff" opacity="0.85" />
      </>
    ),
    face: [50, 41, 1],
  },
  {
    name: 'Kapsel',
    body: <path d={TEETH} />,
    extra: (
      <>
        <path d={PLEATS} stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.4" />
        <circle cx="50" cy="52" r="33" fill="#fff" opacity="0.13" />
        <circle cx="50" cy="52" r="33" fill="none" stroke="#ffe45c" strokeWidth="4" />
        <path d="M25 41q4-10 14-14" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.8" />
        <path d="M50 23l2.4 4.800 5.300.8-3.800 3.700.9 5.300-4.800-2.5-4.800 2.5.9-5.300-3.800-3.700 5.300-.8z" fill="#ffe45c" />
      </>
    ),
    face: [50, 56, 0.88],
  },
  {
    name: 'Koktajl',
    body: (
      <>
        <path fill="#ffe45c" d="M61 12A22 22 0 1 1 97 20z" />
        <path fill="#d9f1ff" d="M46 58h8v26q17 2 17 12H29q0-10 17-12z" />
        <path fill="#d9f1ff" d="M2 10h96L56 65H44z" />
        <path d="M11 21h78L55 65H45z" />
      </>
    ),
    extra: (
      <>
        <path d="M80 13l-9-12M81 12L83-3M83 13l10-9" stroke="#ff9d1e" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M79 24h7L55 62h-4z" fill="#17120e" opacity="0.18" />
        <path d="M23 28l9 12" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.8" />
        <path d="M9 15.5h50" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
      </>
    ),
    face: [50, 35, 0.78],
  },
  {
    name: 'Ogórek',
    body: (
      <>
        <path d="M22 14Q14 46 25 76q6 20 25 20t25-20q11-30 3-62z" />
        <ellipse fill="#dcf2a0" cx="50" cy="9" rx="28" ry="13" />
      </>
    ),
    extra: (
      <>
        <ellipse cx="50" cy="9" rx="20" ry="7.5" fill="#f3fbcf" />
        <path d="M39 8l3 1M47 5l1 2.5M57 5l-1 2.5M62 9l-3 .5M44 13l2-1.5M55 13l-1-2" stroke="#8fae3a" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M75 26q5 26-5 49-5 14-18 16 9-10 13-26 4-18 3-37z" fill="#17120e" opacity="0.2" />
        <path d="M27 31q-2 9-1 17" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.65" />
        <g fill="#8fe06a">
          <circle cx="41" cy="30" r="3.5" />
          <circle cx="63" cy="33" r="3" />
          <circle cx="31" cy="66" r="3.5" />
          <circle cx="70" cy="62" r="3" />
          <circle cx="42" cy="81" r="3.5" />
          <circle cx="58" cy="78" r="3" />
        </g>
      </>
    ),
    face: [49, 50, 0.88],
  },
  {
    name: 'Winogrono',
    body: (
      <>
        <path fill="#a9662f" d="M46 14l-3-22 9-3 3 25z" />
        <path fill="#5cc247" d="M52 9q0-10 9-11 2-10 13-8 8-5 14 2 9 3 5 12 0 9-10 9-7 7-15 2-11 3-16-6z" />
        {GRAPES.map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="14" />
        ))}
        <circle cx="50" cy="51" r="25" />
      </>
    ),
    extra: (
      <>
        <path d="M58 6q14-5 27-4M71 4l3-7M73 4l5 6" stroke="#17120e" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.45" />
        <path d="M15 32q1-5 6-6M31 18q3-3 6-2M60 17q3-2 6-1M10 53q0-5 5-6M22 72q0-4 4-6M43 83q1-4 5-5M31 42q3-9 11-11" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.75" />
        <path d="M89 32q1 9-8 12M94 53q1 9-8 12M81 74q-1 7-8 8M61 86q-2 7-9 8M72 53q-1 15-14 20" stroke="#17120e" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.28" />
      </>
    ),
    face: [50, 52, 0.9],
  },
  {
    name: 'Kostka',
    body: (
      <>
        <path fill="#d6fffb" d="M10 25L27 6q2-3 6-3h54q8 0 5 6L77 25z" />
        <path fill="#189e98" d="M76 25L91 6q4-2 4 4v54q0 4-3 7L76 92z" />
        <rect x="8" y="23" width="70" height="73" rx="9" />
      </>
    ),
    extra: (
      <>
        <path d="M32 10h22M62 10h6" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M17 50V37q0-5 5-5h16M47 32h4" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" fill="none" />
        <path d="M69 76v6q0 5-5 5h-9" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.7" />
        <path d="M62 30l-4 8 6 5-3 7M17 80l8-4 5 5" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.75" />
        <path d="M85 28v26" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.4" />
      </>
    ),
    face: [42, 61, 0.98],
  },
]

/** Ta sama postać w każdej grze, bo wynika z koloru gracza. */
export const characterOf = (bg: string) => CHARACTERS[Math.max(0, COLORS.findIndex((color) => color.bg === bg))]!

function Face({ mood, ink }: { mood: Mood; ink: string }) {
  const line = { stroke: ink, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const
  if (mood === 'hit') {
    return (
      <g {...line}>
        <path d="M-21-8l11 11M-10-8l-11 11M10-8 21 3M21-8 10 3" />
        <path d="M-10 19q5-7 10 0t10 0" />
      </g>
    )
  }
  if (mood === 'effort') {
    return (
      <g {...line}>
        <path d="M-21-9-9-3l-12 6M21-9 9-3l12 6" />
        <rect x="-12" y="12" width="24" height="11" rx="4" fill="#fff" stroke={INK} strokeWidth="4" />
        <path d="M-4 12v11M4 12v11" stroke={INK} strokeWidth="3" />
      </g>
    )
  }
  if (mood === 'happy') {
    return (
      <g {...line}>
        <path d="M-22 1q6-12 12 0M10 1q6-12 12 0" />
        <path d="M-12 10h24q-1 15-12 15T-12 10z" fill="#d92b12" stroke={INK} strokeWidth="4" />
      </g>
    )
  }
  const big = mood === 'scared'
  return (
    <g>
      {[-13, 13].map((x) => (
        <g key={x} className={big ? undefined : css.blink}>
          <circle cx={x} cy="-3" r={big ? 12 : 10} fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx={x + (big ? 0 : 2)} cy="-2" r={big ? 3 : 5.5} fill={INK} />
          {!big && <circle cx={x} cy="-4" r="1.8" fill="#fff" />}
        </g>
      ))}
      {big ? <ellipse cy="18" rx="5" ry="6" {...line} fill={INK} /> : <path d="M-9 14q9 10 18 0" {...line} />}
    </g>
  )
}

interface Props {
  bg: string
  ink: string
  mood?: Mood
}

/** Postać gracza. Wielkość nadaje rodzic, rysunek wypełnia jego szerokość. */
export const Postac = memo(function Postac({ bg, ...look }: Props) {
  return <Rysunek character={characterOf(bg)} bg={bg} {...look} />
})

export function Rysunek({ character, bg, ink, mood = 'ok' }: Props & { character: Character }) {
  const { body, extra, face, name } = character
  const [x, y, size] = face
  return (
    <svg className={css.postac} viewBox="-6 -20 112 134" role="img" aria-label={name}>
      <ellipse cx="50" cy="107" rx="34" ry="6" fill={INK} opacity="0.22" />
      <g className={mood === 'ok' ? css.bob : undefined}>
        <g fill="#fff" stroke="#fff" strokeWidth="16" strokeLinejoin="round">
          {body}
        </g>
        <path d="M38 92v13h-7M62 92v13h7" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <g fill={bg} stroke={INK} strokeWidth="5" strokeLinejoin="round">
          {body}
        </g>
        {extra}
        <g transform={`translate(${x} ${y}) scale(${size})`}>
          <Face mood={mood} ink={ink} />
        </g>
      </g>
    </svg>
  )
}

/** Imię na tabliczce w kolorze gracza. */
export const Imie = ({ bg, ink, me, children }: { bg: string; ink: string; me?: boolean; children: ReactNode }) => (
  <span className={`${css.imie} ${me ? css.ja : ''}`} style={{ background: bg, color: ink }}>
    {children}
  </span>
)
