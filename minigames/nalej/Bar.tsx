import { memo } from 'react'
import css from './nalej.module.css'

const BOTTLES = ['#1f9d63', '#ff3d8b', '#2fd3c9', '#ffc928', '#d92b12', '#7a5be0']

function Shelf({ y, shift }: { y: number; shift: number }) {
  return (
    <g>
      {Array.from({ length: 44 }, (_, i) => {
        const x = -590 + i * 36
        const tall = (i * 7 + shift) % 3
        const h = 40 + tall * 9
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path
              fill={BOTTLES[(i * 5 + shift) % BOTTLES.length]}
              d={`M-5 ${-h}h10v13c0 7 6 8 6 16V-2h-22v${-h + 31}c0-8 6-9 6-16z`}
            />
            <path className={css.shine} d={`M-6 -10V${-h + 34}`} />
            <rect className={css.etiquette} x="-10" y="-19" width="20" height="9" />
          </g>
        )
      })}
      <rect className={css.board} x="-900" y={y} width="2160" height="11" />
    </g>
  )
}

/** Ściana baru, półki, lampy, rura z kranami i lada. Nic z tego nie zależy od gry, więc rysuje się raz. */
export const Bar = memo(function Bar({ bg }: { bg: string }) {
  return (
    <g>
      <rect fill="var(--wall)" x="-900" y="-1200" width="2160" height="1700" />
      {Array.from({ length: 28 }, (_, i) => (
        <rect key={i} fill="var(--wall-dark)" x={-880 + i * 80} y="-1200" width="40" height="1700" />
      ))}
      <Shelf y={-176} shift={2} />
      <Shelf y={-50} shift={1} />
      <Shelf y={196} shift={4} />
      <Shelf y={322} shift={0} />
      {Array.from({ length: 24 }, (_, i) => (
        <g key={i} transform={`translate(${-900 + i * 90} 0)`}>
          <rect className={css.cabinet} y="362" width="90" height="90" />
          <circle className={css.knob} cx={i % 2 ? 14 : 76} cy="400" r="4" />
        </g>
      ))}
      <path className={css.cone} d="M150-40h60l190 500h-440z" />

      {/* Rura z kranami */}
      <g className={css.ink}>
        <rect fill="var(--metal)" x="-900" y="66" width="2160" height="24" />
      </g>
      <path className={css.metalShine} d="M-900 73H1260" />
      {[20, 340].map((x) => (
        <Tap key={x} x={x} color="var(--wood-dark)" />
      ))}
      <Tap x={180} color={bg} />

      {/* Lada */}
      <rect fill="var(--wood-dark)" x="-900" y="500" width="2160" height="1200" />
      {Array.from({ length: 30 }, (_, i) => (
        <path key={i} className={css.plank} d={`M${-870 + i * 74} 506V1700`} />
      ))}
      <rect className={css.ink} fill="var(--wood)" x="-900" y="446" width="2160" height="56" />
      <path className={css.woodShine} d="M-900 455H1260" />
      <path className={css.grain} d="M-40 478q50-9 96 0t90 2M206 488q60-8 120-1t90-3M-10 492h60M300 470h48" />
      <rect fill="rgb(23 18 14 / 0.28)" x="-900" y="505" width="2160" height="13" />
    </g>
  )
})

const Tap = ({ x, color }: { x: number; color: string }) => (
  <g className={css.ink} transform={`translate(${x} 0)`}>
    <path fill={color} d="M-12 46-16 6q0-12 16-12T16 6l-4 40z" />
    <path className={css.shine} d="M-8 8l3 26" />
    <rect fill="var(--metal-dark)" x="-9" y="46" width="18" height="16" />
    <rect fill="var(--metal)" x="-22" y="58" width="44" height="40" rx="9" />
    <path fill="var(--metal-dark)" d="M-11 98h22v24l-4 10h-14l-4-10z" />
    <path className={css.shine} d="M-14 67v20" />
  </g>
)
