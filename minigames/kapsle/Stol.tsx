import { memo, useId, type Ref } from 'react'
import { TABLE } from './logic.ts'
import css from './kapsle.module.css'

/** Podłoga baru widziana z góry, stołki wokół stołu i światło lampy. */
export const Podloga = memo(function Podloga() {
  const id = useId()
  return (
    <g>
      <defs>
        <pattern id={`${id}p`} width="56" height="56" patternUnits="userSpaceOnUse">
          <rect width="56" height="56" fill="var(--floor)" />
          <path fill="var(--floor-dark)" d="M0 0h28v28H0zM28 28h28v28H28z" />
        </pattern>
        <radialGradient id={`${id}l`} cx="0" cy="-10" r="190" gradientUnits="userSpaceOnUse">
          <stop offset="0.45" stopColor="#8fa8ff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#8fa8ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-600" y="-600" width="1200" height="1200" fill={`url(#${id}p)`} />
      <circle className={css.lamp} r="190" cy="-10" fill={`url(#${id}l)`} />
      {[[78, -140], [-78, -140], [-84, 142], [84, 142], [172, 0], [-172, 0], [0, -196], [0, 200]].map(([x, y]) => (
        <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
          <ellipse className={css.shadow} cx="5" cy="9" rx="28" ry="27" />
          <circle className={css.stool} r="26" />
          <circle className={css.seat} r="19" />
          <path className={css.seatShine} d="M-12-5q3-8 11-9" />
        </g>
      ))}
    </g>
  )
})

/** Drewniany blat. Promień kół z `data-r` ustawia ruch gry: promień stołu plus podana poprawka. */
export const Stol = memo(function Stol({ ref }: { ref: Ref<SVGGElement> }) {
  const id = useId()
  return (
    <g ref={ref}>
      <circle className={css.start} r={TABLE} />
      <circle className={css.tableShadow} cx="7" cy="17" data-r="2" />
      <circle className={css.side} cy="9" data-r="0" />
      <clipPath id={id}>
        <circle data-r="0" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect fill="var(--wood)" x="-110" y="-110" width="220" height="220" />
        {[-104, -52, 0, 52].map((x) => (
          <rect key={x} fill="#c47d3c" x={x} y="-110" width="26" height="220" />
        ))}
        <path className={css.gapLine} d="M-78-110v220M-52-110v220M-26-110v220M0-110v220M26-110v220M52-110v220M78-110v220" />
        <path className={css.grain} d="M-66-60q5 18 0 40M-40 20q-5 20 1 42M-13-80q5 18 0 36M14 30q-4 16 1 40M39-50q5 16-1 38M66 10q-5 18 0 34M-90-10q4 14 0 30M90-30q-4 14 0 30" />
        <circle className={css.stain} cx="-38" cy="-34" r="14" />
        <circle className={css.stain} cx="44" cy="40" r="14" />
        <circle className={css.stain} cx="34" cy="30" r="14" />
      </g>
      <circle className={css.rimShine} data-r="-5" />
      <circle className={css.rim} data-r="0" />
    </g>
  )
})
