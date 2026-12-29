import { memo } from 'react'
import css from './zamowienie.module.css'

const BOTTLES = ['#1f9d63', '#ff3d8b', '#2fd3c9', '#ffc928', '#d92b12', '#7a5be0']

const Shelf = ({ y, shift }: { y: number; shift: number }) => (
  <g>
    {Array.from({ length: 40 }, (_, i) => {
      const round = (i * 5 + shift) % 4 === 0
      return (
        <g key={i} transform={`translate(${-420 + i * 33} ${y})`}>
          {round ? (
            <path fill={BOTTLES[(i + shift) % 6]} d="M-4-38h8v12q10 4 10 15 0 11-9 11h-10q-9 0-9-11 0-11 10-15z" />
          ) : (
            <path fill={BOTTLES[(i * 5 + shift) % 6]} d={`M-4-${46 + ((i * 3) % 3) * 7}h8v16q6 4 6 13V0h-20v-${17 + ((i * 3) % 3) * 7}q0-9 6-13z`} />
          )}
          <path className={css.bottleShine} d="M-5-6v-12" />
        </g>
      )
    })}
    <rect className={css.shelf} x="-500" y={y} width="1400" height="10" />
  </g>
)

/** Ściana baru za gośćmi: półki, lampa i jej światło. Nie zależy od gry, więc rysuje się raz. */
export const Sala = memo(function Sala() {
  return (
    <svg className={css.wall} viewBox="0 0 360 240" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect fill="var(--wall)" x="-500" y="-600" width="1400" height="860" />
      {Array.from({ length: 18 }, (_, i) => (
        <rect key={i} fill="var(--wall-dark)" x={-500 + i * 80} y="-600" width="40" height="860" />
      ))}
      <Shelf y={-150} shift={3} />
      <Shelf y={-50} shift={1} />
      <Shelf y={62} shift={2} />
      <Shelf y={160} shift={5} />
      <path className={css.cone} d="M64-600h40l130 860h-300z" />
    </svg>
  )
})
