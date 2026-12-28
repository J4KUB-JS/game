import { memo, useId, type CSSProperties } from 'react'
import css from './lina.module.css'

const BULBS = ['#ffe9a8', '#ff8fb4', '#8ff0dc', '#ffe9a8', '#b9a4ff']

/** Okno baru: ciepłe światło, półka i cienie gości w środku. */
function Okno({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 62)`}>
      <rect className={css.ink} fill="var(--wood-dark)" x="-5" y="-5" width="96" height="70" rx="5" />
      <rect fill="var(--light)" width="86" height="58" />
      <path fill="#ffd56b" d="M0 34h86v24H0z" />
      <g transform={flip ? 'translate(86 0) scale(-1 1)' : undefined} fill="#8a4a2c">
        <circle cx="22" cy="32" r="9" />
        <path d="M8 58q0-15 14-15t14 15z" />
        <circle cx="60" cy="36" r="8" />
        <path d="M47 58q0-13 13-13t13 13z" />
        <path d="M35 42h9v11h-9zM44 45h4v5h-4z" />
      </g>
      <path fill="#fff" opacity="0.5" d="M8 0h12L4 26V6zM28 0h6L4 48v-9z" />
      <path className={css.inkThin} d="M43 0v58M0 22h86" />
      <rect className={css.inkThin} width="86" height="58" />
      <rect className={css.ink} fill="var(--wood)" x="-9" y="59" width="104" height="10" rx="3" />
    </g>
  )
}

/** Ściana baru, bruk i światło z okien. Nic się tu nie rusza, więc rysuje się raz. */
export const Podworko = memo(function Podworko() {
  const id = useId()
  return (
    <svg className={css.yard} viewBox="0 0 360 600" aria-hidden="true">
      <defs>
        <pattern id={`${id}b`} width="44" height="28" patternUnits="userSpaceOnUse">
          <rect width="44" height="28" fill="var(--wall-dark)" />
          <rect x="1" y="1" width="42" height="12" rx="2" fill="var(--wall)" />
          <rect x="-21" y="15" width="42" height="12" rx="2" fill="#4b2f76" />
          <rect x="23" y="15" width="42" height="12" rx="2" fill="#4b2f76" />
        </pattern>
        <pattern id={`${id}k`} width="76" height="52" patternUnits="userSpaceOnUse">
          <rect width="76" height="52" fill="var(--floor-dark)" />
          <rect x="2" y="2" width="34" height="22" rx="8" fill="var(--floor)" />
          <rect x="40" y="2" width="34" height="22" rx="8" fill="#304173" />
          <rect x="-17" y="28" width="34" height="22" rx="8" fill="#304173" />
          <rect x="21" y="28" width="34" height="22" rx="8" fill="#273560" />
          <rect x="59" y="28" width="34" height="22" rx="8" fill="#304173" />
        </pattern>
        <linearGradient id={`${id}s`} x2="0" y2="1">
          <stop offset="0" stopColor="#ffd56b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffd56b" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="-900" y="-600" width="2160" height="742" fill={`url(#${id}b)`} />
      <rect x="-900" y="140" width="2160" height="1800" fill={`url(#${id}k)`} />

      {/* Piętro, widać je tylko na wysokich ekranach */}
      {[34, 236].map((x) => (
        <g key={x} transform={`translate(${x} -78)`}>
          <rect className={css.ink} fill="var(--wood-dark)" x="-4" y="-4" width="94" height="58" rx="4" />
          <rect className={css.inkThin} style={{ fill: '#241640' }} width="86" height="50" />
          <path fill="#fff" opacity="0.14" d="M10 0h16L6 30V8z" />
          <path className={css.inkThin} d="M43 0v50" />
        </g>
      ))}

      {/* Światło z okien i drzwi na bruku */}
      <g fill={`url(#${id}s)`}>
        <path d="M34 146h86l26 190H-34z" />
        <path d="M240 146h86l68 190H214z" />
        <path d="M150 146h60l44 250H106z" />
      </g>

      <Okno x={34} />
      <Okno x={240} flip />
      {/* Otwarte drzwi */}
      <rect className={css.ink} fill="var(--wood-dark)" x="144" y="50" width="72" height="94" rx="5" />
      <rect fill="var(--light)" x="152" y="58" width="56" height="84" />
      <path fill="#ffd56b" d="M152 104h56v38h-56z" />
      <path className={css.ink} fill="var(--wood)" d="M208 58l22 8v84l-22-8z" />
      <circle cx="224" cy="106" r="2.6" fill="var(--ink)" />

      {/* Szyld z kuflem */}
      <g transform="translate(272 27)">
        <rect className={css.ink} fill="var(--wood)" x="-44" y="-17" width="88" height="34" rx="8" />
        <text className={css.sign} x="12">
          BAR
        </text>
        <g className={css.inkThin}>
          <path d="M-18-4h5v10h-5" />
          <path style={{ fill: 'var(--beer)' }} d="M-33-7h15V11h-15z" />
          <path style={{ fill: 'var(--foam)' }} d="M-35-6q-1-7 6-6 4-4 7 0 6-1 5 6z" />
        </g>
      </g>
      <rect className={css.ink} fill="var(--metal-dark)" x="-900" y="138" width="2160" height="10" />

      {/* Lampki */}
      <path className={css.wire} d="M-240-14Q-120 26 0-10 90 24 180-10 270 24 360-10 480 26 600-14" />
      {[[-60, 5], [18, -3], [52, 5], [90, 8], [128, 5], [232, 5], [270, 8], [308, 5], [342, -3], [420, 5]].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="11" fill={BULBS[i % 5]} opacity="0.25" />
          <rect x="-2.5" y="-3" width="5" height="5" fill="var(--ink)" />
          <circle className={css.bulb} cy="5" r="4.6" fill={BULBS[i % 5]} />
        </g>
      ))}
    </svg>
  )
})

/** Kałuża błota na środku podwórka: tu ląduje przegrana para. */
export const Kaluza = memo(function Kaluza() {
  return (
    <svg className={css.puddle} viewBox="-170 -62 340 124" aria-hidden="true">
      <path fill="rgb(23 18 14 / 0.3)" d="M-160 6C-172-26-120-34-92-40-60-60-20-46 12-50 60-60 96-46 122-34 164-28 168 0 156 20 140 44 96 40 68 50 30 62-10 52-44 56-90 60-150 44-160 6z" />
      <path className={css.ink} fill="#5a3518" d="M-154 0C-164-28-116-34-90-40-60-56-20-44 12-48 58-56 92-44 118-34 158-26 160-2 150 16 134 38 94 36 66 44 30 56-10 46-44 50-88 54-146 38-154 0z" />
      <path fill="#7b4b24" d="M-138-2C-144-22-108-26-84-31-56-44-20-34 12-38 54-44 86-34 108-26 142-19 142-4 132 9 116 27 84 26 60 32 28 42-8 34-42 37-80 40-130 28-138-2z" />
      <path className={css.mudShine} d="M-112-10q14-13 40-15M-60-29q14-4 26-3M64 22q28-3 42-12M-20 27q16 3 30 0" />
      <path fill="#ffd56b" opacity="0.35" d="M-40-18q36-9 76 0-12 9-38 9t-38-9zM-22 0q22-5 46 0-10 6-23 6t-23-6z" />
    </svg>
  )
})

const GUESTS = [
  { skin: '#f3b58a', hair: '#7a3b1d', shirt: '#2a9d8f', cut: 'M12 24q-2-19 18-19t18 19q-5-9-18-9t-18 9z' },
  { skin: '#8d5534', hair: '#22150f', shirt: '#e58a2f', cut: 'M11 27Q6 3 30 4t19 23q-3-12-8-12-12 3-23 0-4 2-7 12z' },
  { skin: '#ffd0a8', hair: '#e2711d', shirt: '#7a5be0', cut: 'M11 34Q5 5 30 5t19 29q-6-5-6-16-13 0-20-5-5 6-6 9 0 8-6 12z' },
  { skin: '#c98557', hair: '#3a2350', shirt: '#c04a72', cut: 'M13 20q2-15 17-15t17 15q-8-5-17-5t-17 5z' },
  { skin: '#f0a987', hair: '#d9d2c5', shirt: '#4c7d3a', cut: 'M12 25q-1-20 18-20t18 20q-4-2-5-9-13 4-26 0-1 7-5 9z' },
]

/** Kufel w górze. */
const Toast = () => (
  <g transform="translate(55 9) rotate(12)">
    <path className={css.inkThin} d="M8-1h6v11H8" />
    <path className={css.inkThin} style={{ fill: 'var(--beer)' }} d="M-7-5H8v18H-7z" />
    <path className={css.inkThin} style={{ fill: 'var(--foam)' }} d="M-9-3q-2-8 6-7 4-5 8 0 7-1 5 7z" />
  </g>
)

/** Gość z publiczności: z przodu przy ścianie, tyłem przy dolnym brzegu. */
const Gosc = ({ look, tyl, mug, style }: { look: number; tyl?: boolean; mug?: boolean; style: CSSProperties }) => {
  const { skin, hair, shirt, cut } = GUESTS[look % GUESTS.length]!
  return (
    <svg className={css.guest} viewBox="0 -8 68 98" style={style} aria-hidden="true">
      {!tyl && <ellipse cx="30" cy="87" rx="22" ry="4" fill="rgb(23 18 14 / 0.35)" />}
      <path className={css.arm} d="M46 60Q58 46 54 26" />
      <path style={{ stroke: shirt }} className={css.sleeve} d="M46 60Q58 46 54 26" />
      {mug ? <Toast /> : <circle className={css.inkThin} style={{ fill: skin }} cx="54" cy="22" r="6" />}
      <path className={css.guestInk} fill={shirt} d="M8 86V64q0-17 22-17t22 17v22z" />
      <path fill="rgb(23 18 14 / 0.18)" d="M42 50q10 4 10 14v22H42z" />
      <path className={css.guestInk} fill={skin} d="M12 28q0-22 18-22t18 22q0 24-18 24T12 28z" />
      {tyl ? (
        <path className={css.guestInk} fill={hair} d="M10 30Q6 3 30 3t20 27q-1 14-9 16-11 4-22 0-8-2-9-16z" />
      ) : (
        <>
          <path className={css.guestInk} fill={hair} d={cut} />
          <circle cx="23" cy="29" r="2.6" fill="var(--ink)" />
          <circle cx="37" cy="29" r="2.6" fill="var(--ink)" />
          <path className={css.inkThin} style={{ fill: '#a32a1c' }} d="M23 36h14q-1 9-7 9t-7-9z" />
        </>
      )}
    </svg>
  )
}

/** Publiczność przy ścianie i z boków liny. */
export const Publicznosc = memo(function Publicznosc() {
  return (
    <div className={css.sides}>
      {[
        { look: 0, left: -9, top: 2, mug: true },
        { look: 2, left: 27, top: -5 },
        { look: 1, right: -9, top: 2 },
        { look: 4, right: 27, top: -5, mug: true },
        { look: 3, left: -16, top: 40 },
        { look: 0, right: -16, top: 40, mug: true },
      ].map(({ look, mug, top, ...at }, i) => (
        <Gosc key={i} look={look} mug={mug} style={{ ...at, top: `${top}%`, animationDelay: `${-i * 170}ms` }} />
      ))}
    </div>
  )
})

/** Dół podwórka: skrzynki, beczka i widzowie tyłem do nas. */
export const Dol = memo(function Dol() {
  return (
    <div className={css.bottom}>
      <svg className={css.props} viewBox="0 0 360 200" aria-hidden="true">
        <ellipse cx="42" cy="112" rx="50" ry="9" fill="rgb(23 18 14 / 0.35)" />
        <ellipse cx="322" cy="112" rx="42" ry="9" fill="rgb(23 18 14 / 0.35)" />
        {/* Skrzynka z butelkami */}
        <g transform="translate(4 40)">
          {[12, 30, 48, 66].map((x) => (
            <path key={x} className={css.inkThin} style={{ fill: '#1f9d63' }} d={`M${x - 4}-16h8v10q5 4 5 12v14h-18V6q0-8 5-12z`} />
          ))}
          <rect className={css.ink} fill="var(--wood)" y="6" width="78" height="64" rx="4" />
          <path fill="var(--wood-dark)" d="M2 26h74v5H2zM2 47h74v5H2z" />
          <rect className={css.inkThin} style={{ fill: 'var(--wood-deep)' }} x="27" y="12" width="24" height="9" rx="4" />
        </g>
        {/* Beczka */}
        <g transform="translate(322 74)">
          <path className={css.ink} fill="var(--wood-dark)" d="M-28-36h56q12 36 0 72h-56q-12-36 0-72z" />
          <path fill="var(--wood)" d="M-26-34h22q-5 34 0 68h-22q-10-34 0-68z" />
          <path className={css.staves} d="M-12-35q-6 35 0 70M10-35q6 35 0 70" />
          <path className={css.ink} fill="var(--metal)" d="M-32-23h64l2 11h-68zM-34 12h68l-2 11h-64z" />
          <ellipse className={css.ink} fill="var(--wood)" cy="-36" rx="28" ry="8" />
        </g>
      </svg>
      {[
        { look: 1, left: '-3%', mug: true },
        { look: 2, left: '17%' },
        { look: 4, left: '39%', mug: true },
        { look: 3, left: '61%' },
        { look: 0, left: '81%', mug: true },
      ].map(({ look, mug, left }, i) => (
        <Gosc key={left} tyl look={look} mug={mug} style={{ left, bottom: i % 2 ? -34 : -22, animationDelay: `${-i * 230}ms` }} />
      ))}
    </div>
  )
})
