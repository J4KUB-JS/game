import { memo } from 'react'
import css from './noc.module.css'

const BOTTLES = ['#1f9d63', '#ff3d8b', '#2fd3c9', '#ffc928', '#d92b12', '#7a5be0']
const STARS = [[20, 218, 1.6], [31, 262, 1.3], [74, 252, 1.8], [52, 216, 1.2]] as const
const HOUSES = 'M8 300V281H20V270H33V284H45V262H57V277H69V268H79V300Z'
const HOURS = 'M0-21V-16M21 0H16M0 21V16M-21 0H-16'

const Shelf = ({ y, shift }: { y: number; shift: number }) => (
  <g>
    {Array.from({ length: 34 }, (_, i) => {
      const h = 40 + ((i * 7 + shift) % 3) * 9
      return (
        <g key={i} transform={`translate(${-430 + i * 36} ${y})`}>
          <path fill={BOTTLES[(i * 5 + shift) % BOTTLES.length]} d={`M-5 ${-h}h10v13c0 7 6 8 6 16V-1h-22v${-h + 30}c0-8 6-9 6-16z`} />
          <path className={css.shine} d={`M-6-10V${-h + 34}`} />
        </g>
      )
    })}
    <rect fill="var(--wood-dark)" x="-900" y={y} width="2160" height="10" />
    <rect fill="var(--wood-deep)" x="-900" y={y + 7} width="2160" height="4" />
  </g>
)

/** Ten sam bar po zamknięciu: ciemne półki, noc w oknie, zegar na drugiej i jedna lampa. Stoi w miejscu, więc rysuje się raz. */
export const Tlo = memo(function Tlo() {
  return (
    <svg className={css.tlo} viewBox="0 0 360 340" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect fill="var(--wall)" x="-900" y="-1200" width="2160" height="1560" />
      {Array.from({ length: 28 }, (_, i) => (
        <rect key={i} fill="var(--wall-dark)" x={-880 + i * 80} y="-1200" width="40" height="1560" />
      ))}
      <Shelf y={-108} shift={3} />
      <Shelf y={4} shift={1} />
      <Shelf y={116} shift={4} />
      {/* Po zamknięciu świeci tylko jedna lampa, reszta baru jest przygaszona. */}
      <rect fill="#141a3a" opacity="0.5" x="-900" y="-1200" width="2160" height="1560" />

      {/* Lampa */}
      <path fill="var(--light)" opacity="0.13" d="M154 26H206L372 340H-12Z" />
      <path fill="var(--light)" opacity="0.13" d="M162 26H198L306 340H54Z" />
      <path className={css.ink} d="M180-1200V6" />
      <g className={css.ink} transform="translate(180 6) scale(0.62) translate(-180 -6)">
        <circle fill="var(--light)" cx="180" cy="40" r="11" />
        <path fill="#1e9c4d" d="M168 4H192Q196 16 222 38H138Q164 16 168 4Z" />
      </g>
      <path className={css.shine} d="M175 12Q172 17 167 20" />

      {/* Okno */}
      <g>
        <rect className={css.ink} fill="var(--wood)" x="1" y="195" width="85" height="112" rx="5" />
        <rect fill="#1c2450" x="8" y="202" width="71" height="98" />
        <circle fill="#fff2b8" cx="58" cy="228" r="14" />
        <circle fill="#1c2450" cx="64" cy="223" r="12" />
        {STARS.map(([x, y, r]) => (
          <circle key={x} fill="#fff" cx={x} cy={y} r={r} />
        ))}
        <path fill="#10142f" d={HOUSES} />
        <path stroke="#ffc928" strokeWidth="4" d="M25 278v4M50 270v4M63 284v4" />
        <path stroke="var(--ink)" strokeWidth="9" d="M43.5 202V300M8 251H79" />
        <path stroke="var(--wood)" strokeWidth="4" d="M43.5 200V302M6 251H81" />
        <rect className={css.ink} fill="none" x="8" y="202" width="71" height="98" />
        <rect className={css.ink} fill="var(--wood-dark)" x="-5" y="303" width="97" height="10" rx="3" />
      </g>

      {/* Zegar */}
      <g transform="translate(316 236)">
        <circle className={css.ink} fill="var(--wood-dark)" r="33" />
        <circle className={css.ink} fill="#fff" r="25" />
        <path fill="var(--metal)" d="M13-19.500A23.5 23.5 0 0 1-13 19.5 30 30 0 0 0 13-19.500Z" opacity="0.7" />
        <path className={css.ink} d={HOURS} />
        <path className={css.ink} d="M0 0 10-6" />
        <path className={css.ink} d="M0 0V-15" />
        <path className={css.shine} d="M-29-7A30 30 0 0 1-14-26" />
      </g>

      {/* Lada. Tablica stoi oparta o jej front. */}
      <rect fill="var(--wood-dark)" x="-900" y="338" width="2160" height="900" />
      {Array.from({ length: 30 }, (_, i) => (
        <path key={i} stroke="var(--wood-deep)" strokeWidth="4" d={`M${-874 + i * 74} 352V1240`} />
      ))}
      <rect className={css.ink} fill="var(--wood)" x="-900" y="326" width="2160" height="24" />
      <path stroke="#fff" opacity="0.4" strokeWidth="3" d="M-900 331H1260" />
    </svg>
  )
})
