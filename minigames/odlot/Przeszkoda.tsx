import { memo } from 'react'
import { GATE_WIDTH, HEIGHT } from './logic.ts'
import css from './odlot.module.css'

const W = GATE_WIDTH

/** Wysoki kufel od dołu i kran od góry. (0, 0) to lewa krawędź i środek przejścia. */
export const Obstacle = memo(function Obstacle({ gap, broken }: { gap: number; broken: boolean }) {
  const half = gap / 2
  return (
    <g className={broken ? css.broken : ''}>
      <g className={css.tap}>
        <rect x="1.5" y={-half - HEIGHT} width={W - 3} height={HEIGHT - 5} className={css.metal} />
        <path d={`M4 ${-half - HEIGHT}V${-half - 6}`} className={css.shine} />
        <rect x="0" y={-half - 6} width={W} height="6" rx="1.4" className={css.cap} />
      </g>
      <g className={css.glass}>
        <rect x="0.6" y={half + 2} width={W - 1.2} height={HEIGHT} className={css.beer} />
        <path d={`M3 ${half + 8}v${HEIGHT}`} className={css.shine} />
        {[14, 23, 35, 44, 58].map((y, i) => (
          <circle key={y} cx={5.5 + ((i * 3) % 5)} cy={half + y} r="0.8" fill="#fff" />
        ))}
        <path
          d={`M0 ${half + 6}V${half + 2}Q0 ${half} 2 ${half}H${W - 2}Q${W} ${half} ${W} ${half + 2}V${half + 6}q-2 2.6-4 0-2 2.6-4 0-2 2.6-4 0z`}
          className={css.foam}
        />
      </g>
    </g>
  )
})
