import { memo } from 'react'
import css from './barman.module.css'

const GLASS = ['#1f9d63', '#ff3d8b', '#2fd3c9', '#ffc928', '#d92b12', '#7a5be0']
const LEFT = -900
const WIDE = 2160
const across = (step: number) => Array.from({ length: Math.ceil(WIDE / step) }, (_, i) => LEFT + i * step)

const Wall = () => (
  <>
    <rect fill="var(--wall)" x={LEFT} y="-600" width={WIDE} height="800" />
    {across(80).map((x) => (
      <rect key={x} fill="var(--wall-dark)" x={x + 20} y="-600" width="40" height="800" />
    ))}
  </>
)

/** Za barmanem: półka z butelkami, a pod nią blat z beczkami i szkłem. Dół rysunku styka się z ladą. */
const Zaplecze = () => (
  <>
    <Wall />
    <path fill="var(--light)" opacity="0.16" d="M150-60h60l130 190H20z" />
    {across(36).map((x, i) => (
      <g key={x} transform={`translate(${x + 18} 66)`}>
        <path fill={GLASS[(i * 5) % GLASS.length]} d={`M-5 ${-46 - (i % 3) * 8}H5v${16 + (i % 2) * 4}c0 6 6 8 6 15V0h-22v-15c0-7 6-9 6-15z`} />
        <rect fill="#fff" opacity="0.55" x="-11" y="-16" width="22" height="9" />
        <path className={css.blik} d="M-6-7v-12" />
      </g>
    ))}
    <rect className={css.cienki} fill="var(--wood-dark)" x={LEFT} y="66" width={WIDE} height="10" />
    <rect fill="#2a1647" x={LEFT} y="78" width={WIDE} height="60" />
    {across(120).map((x) => (
      <g key={x}>
        <rect className={css.cienki} fill="var(--wood)" x={x + 8} y="86" width="44" height="40" rx="10" />
        <path fill="var(--metal-dark)" d={`M${x + 9} 94h42v5h-42z`} />
        <path fill="#cfe3f5" opacity="0.6" d={`M${x + 64} 92h20l-3 30h-14zM${x + 90} 92h20l-3 30h-14z`} />
        <path fill="var(--beer)" opacity="0.8" d={`M${x + 65} 103h18l-2 19h-14z`} />
      </g>
    ))}
  </>
)

/** Przed barmanem: sala z oknem na nocne miasto, stolikami i stołkami. */
const Sala = () => (
  <>
    <Wall />
    {across(180).map((x) => (
      <g key={x}>
        <rect className={css.kontur} fill="#2b2f78" x={x + 40} y="-40" width="100" height="84" rx="6" />
        <path fill="#1f2259" d={`M${x + 43} 41V14h20V2h22v18h18V6h20v14h14v21z`} />
        <path fill="#ffc65a" d={`M${x + 69} 8h5v6h-5zM${x + 78} 18h5v6h-5zM${x + 109} 12h5v6h-5zM${x + 50} 22h5v6h-5z`} />
        <path className={css.kontur} d={`M${x + 90}-40v84`} />
      </g>
    ))}
    <rect className={css.kontur} fill="var(--floor)" x={LEFT} y="58" width={WIDE} height="80" />
    {across(120).map((x) => (
      <g key={x} transform={`translate(${x + 60} 0)`}>
        <path fill="var(--floor-dark)" d="M-60 60h60v18h-60zM0 78h60v30H0z" />
        {[-52, 52].map((side) => (
          <g key={side}>
            <path className={css.kontur} fill="#8c2a3b" d={`M${side - 17} 80v6a17 7 0 0 0 34 0v-6z`} />
            <ellipse className={css.kontur} fill="#b3394a" cx={side} cy="80" rx="17" ry="7" />
          </g>
        ))}
        <path className={css.kontur} fill="var(--wood-dark)" d="M-32 72v7a32 11 0 0 0 64 0v-7z" />
        <ellipse className={css.kontur} fill="var(--wood)" cy="72" rx="32" ry="11" />
        <path fill="var(--beer)" stroke="var(--ink)" strokeWidth="3" d="M-7 56H7v14H-7z" />
        <path fill="var(--foam)" stroke="var(--ink)" strokeWidth="3" d="M-9 57q-2-8 5-7 4-5 8 0 7-1 5 7z" />
      </g>
    ))}
  </>
)

/** Pas baru w głębi, nad ladą. Rysuje się raz. */
export const Glab = memo(function Glab({ sala }: { sala: boolean }) {
  return (
    <svg className={css.glab} viewBox={`0 0 360 ${sala ? 98 : 118}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {sala ? <Sala /> : <Zaplecze />}
    </svg>
  )
})

/** Lada z góry: cztery tory z desek. Rozciąga się na całe pole, więc brzegi torów zgadzają się z grą. */
export const Blat = memo(function Blat() {
  return (
    <svg className={css.blat} viewBox="0 0 360 400" preserveAspectRatio="none" aria-hidden="true">
      {[0, 90, 180, 270].map((x, i) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect fill={i % 2 ? '#c47d3c' : 'var(--wood)'} width="90" height="400" />
          <path fill="#fff" opacity="0.09" d="M0 0h45v400H0z" />
          <path stroke="var(--wood-dark)" strokeWidth="2" opacity="0.7" d="M45 0v400" />
          <path className={css.sloj} d={i % 2 ? 'M16 30q7 34 0 70M29 150q-6 30 1 62M60 60q7 30 0 58M74 250q-7 34 0 72M18 300q6 26 0 60' : 'M22 90q-7 34 0 70M12 250q6 30 0 62M64 20q-6 30 1 52M75 150q6 30 0 60M60 290q-7 34 1 74'} />
          <ellipse className={css.sloj} cx={i % 2 ? 62 : 24} cy={i % 2 ? 180 : 210} rx="6" ry="13" />
        </g>
      ))}
      <g fill="none" stroke="var(--wood-dark)" strokeWidth="4" opacity="0.4">
        <circle cx="66" cy="126" r="20" />
        <circle cx="302" cy="226" r="20" />
        <circle cx="288" cy="214" r="20" />
      </g>
      <path stroke="var(--wood-deep)" strokeWidth="5" d="M90 0v400M180 0v400M270 0v400" />
      <path stroke="#eab274" strokeWidth="2" d="M94 0v400M184 0v400M274 0v400" />
    </svg>
  )
})
