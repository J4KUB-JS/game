import { memo, type ReactNode } from 'react'
import { COLORS } from '../../src/shared/config.ts'
import css from './wspolne.module.css'

export type Mood = 'ok' | 'effort' | 'happy' | 'hit' | 'scared'

const INK = '#17120e'
const TEETH = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * 2 * Math.PI
  const radius = i % 2 ? 38 : 46
  return `${50 + radius * Math.cos(angle)},${52 + radius * Math.sin(angle)}`
}).join(' ')
const GRAPES = [[24, 34], [76, 34], [50, 28], [35, 58], [65, 58], [50, 80]] as const

interface Character {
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
        <path d="M72 42h10a13 13 0 0 1 13 13v12a13 13 0 0 1-13 13h-10v-11h7a5 5 0 0 0 5-5v-6a5 5 0 0 0-5-5h-7z" />
        <rect x="16" y="26" width="60" height="70" rx="9" />
        <path fill="#fff" d="M16 40a13 13 0 0 1 2-25 16 16 0 0 1 28-8 15 15 0 0 1 26 7 13 13 0 0 1 4 26q-8 8-15 0-8 10-16 0-8 9-15 0-7 6-14 0z" />
      </>
    ),
    face: [46, 62, 0.95],
  },
  {
    name: 'Butelka',
    body: (
      <>
        <path d="M41 0h18v24c0 12 17 14 17 32v32a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V56c0-18 17-20 17-32z" />
        <rect fill="#ffe45c" x="37" y="-8" width="26" height="13" rx="3" />
      </>
    ),
    extra: <path d="M33 58v26" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.6" />,
    face: [52, 62, 0.86],
  },
  {
    name: 'Piana',
    body: <path d="M26 94a19 19 0 0 1-9-36 21 21 0 0 1 17-31 22 22 0 0 1 37 0 21 21 0 0 1 14 31 19 19 0 0 1-11 36z" />,
    extra: <path d="M30 38q4-8 12-7M75 78q6-3 5-10" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.35" />,
    face: [50, 60, 1.05],
  },
  {
    name: 'Kapsel',
    body: <polygon points={TEETH} />,
    extra: <circle cx="50" cy="52" r="31" fill="none" stroke="#ffe45c" strokeWidth="4" />,
    face: [50, 50, 0.92],
  },
  {
    name: 'Koktajl',
    body: (
      <>
        <path d="M66 20 78-6" fill="none" />
        <path fill="#ffe45c" d="M56-2A24 24 0 0 1 98 12z" />
        <path d="M4 16h92L57 66v20h16v10H27V86h16V66z" />
      </>
    ),
    face: [50, 33, 0.8],
  },
  {
    name: 'Ogórek',
    body: (
      <>
        <path fill="#8fe06a" d="M50 4q-2-14 14-14-1 12-14 14z" />
        <rect x="24" y="2" width="52" height="94" rx="26" />
      </>
    ),
    extra: (
      <g fill="#8fe06a">
        <circle cx="36" cy="22" r="3.5" />
        <circle cx="60" cy="16" r="3.5" />
        <circle cx="35" cy="74" r="3.5" />
        <circle cx="52" cy="84" r="3.5" />
        <circle cx="65" cy="72" r="3.5" />
      </g>
    ),
    face: [50, 44, 0.88],
  },
  {
    name: 'Winogrono',
    body: (
      <>
        <path fill="#8fe06a" d="M50 14q4-24 32-20 0 20-32 20z" />
        {GRAPES.map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="18" />
        ))}
      </>
    ),
    extra: <path d="M15 29q3-5 8-5M41 21q3-5 8-5" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" />,
    face: [50, 46, 0.98],
  },
  {
    name: 'Kostka',
    body: <rect x="13" y="20" width="74" height="74" rx="13" transform="rotate(-7 50 57)" />,
    extra: (
      <g transform="rotate(-7 50 57)" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M24 46V34q0-4 4-4h14M52 30h4" />
        <path d="M77 70v10q0 5-5 5h-6" opacity="0.7" />
      </g>
    ),
    face: [51, 58, 1],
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
          <circle cx={x + (big ? 0 : 2)} cy="-2" r={big ? 3 : 5} fill={INK} />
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
export const Postac = memo(function Postac({ bg, ink, mood = 'ok' }: Props) {
  const { body, extra, face, name } = characterOf(bg)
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
})

/** Imię na tabliczce w kolorze gracza. */
export const Imie = ({ bg, ink, me, children }: { bg: string; ink: string; me?: boolean; children: ReactNode }) => (
  <span className={`${css.imie} ${me ? css.ja : ''}`} style={{ background: bg, color: ink }}>
    {children}
  </span>
)
