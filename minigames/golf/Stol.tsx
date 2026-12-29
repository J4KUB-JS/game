import { memo, useId, type ReactNode } from 'react'
import { BOARDS, HEIGHT, WIDTH, type Point } from './boards.ts'
import { cupOf } from './logic.ts'
import css from './golf.module.css'

const path = (points: readonly Point[]) => points.map(([x, y]) => `${x},${y}`).join(' ')

/** Ząbkowany kapsel o promieniu 10. */
const TEETH = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * Math.PI * 2
  const radius = i % 2 ? 9 : 10.4
  return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`
}).join(' ')

/** Kępki piany na piwie, w częściach promienia kufla. */
const FOAM = [[-0.5, -0.18, 0.24], [-0.34, -0.46, 0.26], [0.02, -0.5, 0.24], [0.36, -0.42, 0.21], [-0.46, 0.18, 0.19], [-0.12, -0.2, 0.2], [0.2, -0.26, 0.15], [0.46, 0.32, 0.1], [0.12, 0.42, 0.07]] as const

const Layer = ({ still, children }: { still?: boolean; children: ReactNode }) => (
  <svg className={`${css.layer} ${still ? css.still : ''}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
    {children}
  </svg>
)

const Stolek = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse className={css.shadow} cx="2" cy="4" rx="13" ry="12.5" />
    <circle className={css.stool} r="12" />
    <circle className={css.seat} r="8.8" />
    <path className={css.shine} strokeWidth="1.5" d="M-5.5-2.5q1.3-3.6 5-4" />
  </g>
)

/** Podkładka z odciskiem kufla. */
const Podkladka = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect className={css.shadow} x="-4.6" y="-4" width="10.4" height="10.4" rx="1.6" />
    <rect className={css.mat} x="-5" y="-5" width="10" height="10" rx="1.6" />
    <circle className={css.matRing} r="3.2" />
  </g>
)

/** Podłoga, stołki, blat, sukno, bandy i przeszkody. Rysuje się raz i nic się tu nie rusza. */
export const Stol = memo(function Stol({ index, difficulty }: { index: number; difficulty: number }) {
  const id = useId()
  const { name, outline, walls, bumpers, puddles, boosts, cup, tee } = BOARDS[index]!
  const { radius } = cupOf(difficulty)
  const [x, y] = cup
  const closed = path([...outline, outline[0]!])
  const bands = [...walls.map(path), closed]
  return (
    <Layer still>
      <defs>
        <pattern id={`${id}f`} width="28" height="28" patternUnits="userSpaceOnUse">
          <rect width="28" height="28" fill="var(--floor)" />
          <path fill="var(--floor-dark)" d="M0 0h14v14H0zM14 14h14v14H14z" />
        </pattern>
        <pattern id={`${id}s`} width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="20" height="20" fill="#2fa56f" />
          <rect width="10" height="20" fill="#2a9a66" />
        </pattern>
        <radialGradient id={`${id}l`} cx={WIDTH / 2} cy="58" r="104" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="#ffe9a8" stopOpacity="0.1" />
          <stop offset="1" stopColor="#0d2b2a" stopOpacity="0.3" />
        </radialGradient>
        <radialGradient id={`${id}o`} cx={WIDTH / 2} cy="70" r="170" gradientUnits="userSpaceOnUse">
          <stop offset="0.45" stopColor="#8fa8ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#8fa8ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <polygon points={closed} />
        </clipPath>
      </defs>

      <rect x="-600" y="-400" width="1300" height="1000" fill={`url(#${id}f)`} />
      <circle cx={WIDTH / 2} cy="70" r="170" fill={`url(#${id}o)`} />
      {[[14, -29], [50, -33], [86, -29], [14, 171], [50, 175], [86, 171], [-24, 20], [-24, 70], [-24, 120], [124, 20], [124, 70], [124, 120]].map(([sx, sy]) => (
        <Stolek key={`${sx},${sy}`} x={sx!} y={sy!} />
      ))}

      {/* Blat stołu wokół pola */}
      <rect className={css.shadow} x="0" y="-5" width="106" height="164" rx="9" />
      <rect className={css.side} x="-3.5" y="-9" width="107" height="164" rx="9" />
      <rect className={css.top} x="-3.5" y="-13" width="107" height="164" rx="9" />
      <path className={css.gap} d="M-3 -5.5H103M-3 143H103" />
      <path className={css.grain} d="M12-9.5q14-1.6 26 0M58-8.6q12 1.8 25 0M20 147q16-1.8 30 0M64 146.4q10 1.6 22 0M1 40q1.2 14 0 30M99.4 60q-1.2 15 0 28" />
      <path className={css.topShine} d="M3-10.8H97" />
      <Podkladka x={7} y={4} turn={-14} />
      <circle className={css.matRing} cx="93" cy="4" r="4.4" />
      {/* „Rakieta” nie ma ściętych rogów na dole, więc nie ma tam miejsca na podkładkę. */}
      {outline.length === 8 && (
        <>
          <Podkladka x={93} y={136} turn={12} />
          <circle className={css.matRing} cx="7" cy="135" r="4.4" />
        </>
      )}
      <g transform="translate(50 146.8)">
        <rect className={css.plate} x={-name.length * 1.45 - 4} y="-3" width={name.length * 2.9 + 8} height="6" rx="1.6" />
        <text className={css.plateText}>{name}</text>
      </g>

      {/* Sukno */}
      <polygon points={closed} fill={`url(#${id}s)`} />
      <polygon points={closed} fill={`url(#${id}l)`} />
      <g clipPath={`url(#${id}c)`}>
        {bands.map((points, i) => (
          <polyline key={i} points={points} className={css.wallShadow} />
        ))}
      </g>
      <circle cx={tee[0]} cy={tee[1]} r="7.5" className={css.tee} />

      {puddles.map((puddle) => (
        <g key={`${puddle.x},${puddle.y}`} transform={`translate(${puddle.x} ${puddle.y}) scale(${puddle.r / 10})`}>
          <path className={css.beerEdge} d="M-10 0C-11-7-4-11 1-10 8-11 11-5 10 0 12 6 6 11 0 10-6 12-11 6-10 0z" />
          <path className={css.beer} d="M-8.4 0C-9.2-5.6-3.6-9.2 1-8.4 6.8-9 9.2-4 8.4 0 10 5 5 9 0 8.4-5 10-9.4 5-8.4 0z" />
          <path className={css.beerDark} d="M8.4 0C10 5 5 9 0 8.4-3 9.3-6 8-7.6 5.6-2 7.6 6 6.6 8.4 0z" />
          <path className={css.shine} strokeWidth="1.3" d="M-5.4-3.4q1.6-2.8 5-3" />
          <g fill="#fff">
            <circle cx="3" cy="3" r="1.3" />
            <circle cx="-3.4" cy="2.4" r="0.9" />
            <circle cx="5" cy="-2.6" r="0.8" />
            <circle cx="-0.4" cy="-1" r="0.6" />
          </g>
        </g>
      ))}
      {boosts.map((boost) => (
        <rect key={boost.x} x={boost.x} y={boost.y} width={boost.w} height={boost.h} rx="3" className={css.boost} />
      ))}

      {/* Kufel widziany z góry: ucho, szkło i piwo z pianą */}
      <g transform={`translate(${x} ${y})`}>
        <ellipse className={css.shadow} cx="1.4" cy="2.2" rx={radius + 1} ry={radius + 0.8} />
        <g transform={`scale(${x > 80 ? -1 : 1} 1)`}>
          <path className={css.handleInk} d={`M${radius - 0.8}-2.7h2.8a2.7 2.7 0 0 1 0 5.4h-2.8`} />
          <path className={css.handle} d={`M${radius - 0.8}-2.7h2.8a2.7 2.7 0 0 1 0 5.4h-2.8`} />
        </g>
        <circle className={css.cup} r={radius} />
        <circle className={css.gold} r={radius * 0.76} />
        <g fill="var(--foam)">
          {FOAM.map(([fx, fy, size]) => (
            <circle key={`${fx},${fy}`} cx={fx * radius} cy={fy * radius} r={size * radius} />
          ))}
        </g>
        <path className={css.shine} strokeWidth="1" d={`M${-radius * 0.86}-1a${radius * 0.88} ${radius * 0.88} 0 0 1 ${radius * 0.5}${-radius * 0.62}`} />
      </g>

      {/* Drewniane bandy */}
      {bands.map((points, i) => (
        <polyline key={`i${i}`} points={points} className={css.wallInk} />
      ))}
      {bands.map((points, i) => (
        <polyline key={`w${i}`} points={points} className={css.wall} />
      ))}
      {bands.map((points, i) => (
        <polyline key={`s${i}`} points={points} className={css.wallShine} />
      ))}

      {bumpers.map((bumper) => (
        <g key={`${bumper.x},${bumper.y}`} transform={`translate(${bumper.x} ${bumper.y}) scale(${bumper.r / 10})`}>
          <ellipse className={css.shadow} cx="2" cy="3.4" rx="10.4" ry="10" />
          <polygon className={css.bumper} points={TEETH} />
          <circle className={css.bumperTop} r="6" />
          <path className={css.star} d="M0-4 1.2-1.4 4-1.2 1.9.7 2.6 3.5 0 2-2.6 3.5-1.9.7-4-1.2-1.2-1.4z" />
        </g>
      ))}
    </Layer>
  )
})

/** Ruchome ozdoby pola: osobna warstwa, żeby tło nie rysowało się od nowa. */
export const Ozdoby = memo(function Ozdoby({ index, difficulty }: { index: number; difficulty: number }) {
  const { boosts, cup } = BOARDS[index]!
  const { radius } = cupOf(difficulty)
  return (
    <Layer>
      {boosts.map((boost) => (
        <g key={boost.x} transform={`translate(${boost.x} ${boost.y})`}>
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${boost.w / 2 - 6} ${7 + i * 5.5}l6-5 6 5`} className={css.chevron} style={{ animationDelay: `${(2 - i) * 150}ms` }} />
          ))}
        </g>
      ))}
      <circle cx={cup[0]} cy={cup[1]} r={radius + 2.4} className={css.beacon} />
      <g transform={`translate(${cup[0]} ${cup[1]})`}>
        <path className={css.poleInk} d="M0 0V-16" />
        <path className={css.pole} d="M0 0V-16" />
        <path className={css.flag} d="M.4-16.4q4-1.6 6 .6t5.4.2q-1.4 3 0 6-3 1.6-5.4-.2t-6 .6z" />
      </g>
    </Layer>
  )
})
