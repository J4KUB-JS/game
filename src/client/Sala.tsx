import { memo } from 'react'
import css from './sala.module.css'

const LAMPS = [
  [30, 40, '#d92b12'],
  [90, 56, '#1f3bff'],
  [150, 62, '#fffaf0'],
  [210, 62, '#12a150'],
  [270, 56, '#d92b12'],
  [330, 40, '#fffaf0'],
] as const

/** Sylwetki na półce: [x, szerokość, wysokość, szyjka]. */
const BOTTLES = [
  [14, 22, 54, 9],
  [44, 28, 40, 12],
  [80, 20, 62, 8],
  [250, 20, 60, 8],
  [278, 30, 42, 13],
  [318, 22, 56, 9],
] as const

/** Ściana baru za ekranami między grami. Nieruchoma, więc telefon rysuje ją raz. */
export const Sala = memo(function Sala() {
  return (
    <div className={css.sala} aria-hidden="true">
      <svg className={css.gora} viewBox="0 0 360 90" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
        <path d="M-4 14Q180 76 364 14" fill="none" />
        {LAMPS.map(([x, y, color]) => (
          <g key={x} transform={`translate(${x} ${y - 14})`}>
            <circle cy="16" r="17" fill="#fff" opacity="0.35" stroke="none" />
            <rect x="-5" y="-2" width="10" height="8" fill="var(--ink)" />
            <path d="M-8 14a8 9 0 0 1 16 0q0 9-8 12-8-3-8-12Z" fill={color} />
            <path d="M-4 13v4" stroke="#fff" strokeLinecap="round" opacity="0.8" />
          </g>
        ))}
      </svg>
      <svg className={css.dol} viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice">
        <g fill="#efb011">
          {BOTTLES.map(([x, w, h, neck]) => (
            <path
              key={x}
              d={`M${x} 90V${90 - h + 16}q0-6 ${(w - neck) / 2}-8V${90 - h - 10}h${neck}v18q${(w - neck) / 2} 2 ${(w - neck) / 2} 8V90Z`}
            />
          ))}
          <path d="M0 90h360v9H0z" />
        </g>
        <path d="M0 128h360v62H0z" fill="var(--wood-dark)" />
        <path d="M58 150v40M130 150v40M202 150v40M274 150v40M346 150v40" stroke="var(--wood-deep)" strokeWidth="3" />
        <path d="M-6 118h372v24H-6z" fill="var(--wood)" stroke="var(--ink)" strokeWidth="4" />
        <path d="M0 124h360" stroke="#e8ab6c" strokeWidth="4" />
      </svg>
    </div>
  )
})
