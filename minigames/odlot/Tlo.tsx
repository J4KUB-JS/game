import { memo } from 'react'
import css from './odlot.module.css'

/** Co tyle jednostek świata powtarza się sala za trasą. */
export const HALL = 124
/** Co tyle powtarza się lada pod trasą. */
export const COUNTER = 31

/** Szerokość jednego odcinka sali w jednostkach rysunku: 6 na jednostkę świata. */
const PART = HALL * 6
const GLASS = ['#1f7f5c', '#a13a72', '#2a8d92', '#b1862f', '#96332f', '#6650b8']
const count = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Półka z butelkami, szklankami i beczułkami. */
const Shelf = ({ x, y, n, shift }: { x: number; y: number; n: number; shift: number }) => (
  <g transform={`translate(${x} ${y})`}>
    {count(n).map((i) => {
      const kind = (i * 3 + shift) % 7
      return (
        <g key={i} transform={`translate(${22 + i * 36} 0)`}>
          {kind === 2 ? (
            <>
              <path fill="#8d93bd" d="M-12-30h24l-3 30H-9z" />
              <path fill="#b9762c" d="M-11-19h22L9 0H-9z" />
            </>
          ) : kind === 5 ? (
            <>
              <rect fill="#7d4a2c" x="-15" y="-34" width="30" height="34" rx="9" />
              <path fill="#777b98" d="M-15-26h30v5h-30zM-15-12h30v5h-30z" />
            </>
          ) : (
            <>
              <path fill={GLASS[(i * 5 + shift) % GLASS.length]} d={`M-5 ${-46 - kind * 3}H5v${16 + kind * 2}c0 6 6 8 6 15V0h-22v-15c0-7 6-9 6-15z`} />
              <rect fill="#c9bddc" x="-11" y="-16" width="22" height="8" />
            </>
          )}
          <path stroke="#fff" opacity="0.35" strokeWidth="3" strokeLinecap="round" d="M-6-7v-13" />
        </g>
      )
    })}
    <rect fill="#7d4a2c" width={n * 36 + 8} height="11" />
    <rect fill="#a06a3d" width={n * 36 + 8} height="4" />
  </g>
)

/** Lampa na kablu i jej światło na ścianie. */
const Lamp = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 74)`}>
    <path fill="var(--light)" opacity="0.13" d="M-22 0h44l84 560h-212z" />
    <path stroke="var(--ink)" strokeWidth="4" d="M0-110v80" />
    <ellipse fill="var(--light)" cy="1" rx="16" ry="9" />
    <path fill="#16804a" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" d="M-32 0q2-30 32-32Q30-30 32 0z" />
    <path fill="none" stroke="#fff" opacity="0.55" strokeWidth="4" strokeLinecap="round" d="M-20-9q3-10 12-13" />
  </g>
)

/** Okno na wieczorne miasto. */
const Window = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 178)`}>
    <rect fill="#7d4a2c" x="-9" y="-9" width="168" height="218" rx="6" />
    <rect fill="#1f2358" width="150" height="200" />
    <path fill="#3a3a86" d="M0 118h150v82H0z" />
    <circle fill="#f1dc9f" cx="106" cy="46" r="19" />
    <circle fill="#1f2358" cx="98" cy="40" r="16" />
    <path fill="#fff4cf" opacity="0.8" d="M24 30h4v4h-4zM56 62h3v3h-3zM42 96h4v4h-4zM128 92h3v3h-3zM70 22h3v3h-3z" />
    <path fill="#2a2763" d="M0 200v-64h34v-22l20-14 20 14v44h28v-30h48v72z" />
    <path fill="#e0a64c" d="M10 150h8v11h-8zM46 122h8v11h-8zM46 146h8v11h-8zM112 142h8v11h-8zM130 142h8v11h-8zM112 166h8v11h-8zM84 172h8v11h-8z" />
    <path fill="#a06a3d" d="M71 0h8v200h-8zM0 96h150v8H0z" />
    <rect fill="#a06a3d" x="-16" y="207" width="182" height="12" rx="4" />
  </g>
)

/** Obraz z kuflem w ramie. */
const Picture = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect fill="#7d4a2c" width="84" height="98" rx="5" />
    <rect fill="#5b3d86" x="9" y="9" width="66" height="80" />
    <path fill="none" stroke="#c08436" strokeWidth="6" d="M52 42h11v24H52" />
    <path fill="#c08436" d="M26 36h28v40H26z" />
    <path fill="#d9cfe6" d="M23 38q-3-10 8-11 9-8 17 0 11 0 9 11z" />
  </g>
)

/** Sala za ladą. Rysunek stoi, w bok jedzie tylko cała warstwa, a jej prawy koniec powtarza początek. */
export const Tlo = memo(function Tlo() {
  return (
    <svg className={css.obraz} viewBox={`0 -72 ${PART * 1.5} 678`} aria-hidden="true">
      {[0, PART].map((start) => (
        <g key={start} transform={`translate(${start} 0)`}>
          <rect fill="var(--wall)" y="-72" width={PART + 1} height="678" />
          {count(PART / 62).map((i) => (
            <rect key={i} fill="var(--wall-dark)" x={i * 62 + 15} y="-72" width="31" height="678" />
          ))}
          <Shelf x={26} y={262} n={9} shift={1} />
          <Shelf x={26} y={376} n={9} shift={4} />
          <Window x={420} />
          <Picture x={626} y={226} />

          {/* Boazeria i stoliki pod ścianą */}
          <rect fill="#2a1647" y="450" width={PART + 1} height="160" />
          <rect fill="#4c2f73" y="444" width={PART + 1} height="9" />
          {count(8).map((i) => (
            <rect key={i} fill="none" stroke="#3a2260" strokeWidth="5" x={i * 93 + 12} y="470" width="69" height="150" rx="3" />
          ))}
          {[130, 505].map((x) => (
            <g key={x} transform={`translate(${x} 0)`} fill="#1b0f30">
              <path d="M-62 508H62v11H8v90H-8v-90h-54zM-104 540h36v9h-6l5 60h-8l-6-60h-6l-6 60h-8l5-60h-6zM68 540h36v9h-6l5 60h-8l-6-60h-6l-6 60h-8l5-60h-6z" />
              <path fill="#8a5a2a" d="M-14 484h20v24h-20z" />
              <path fill="#b8add0" d="M-17 486q0-9 8-9 6-5 11 0 8 0 8 9z" />
            </g>
          ))}

          {[124, 372, 620].map((x) => (
            <Lamp key={x} x={x} />
          ))}
          {/* Belka pod sufitem */}
          <rect fill="#7d4a2c" y="-72" width={PART + 1} height="50" />
          <path fill="#a06a3d" d={`M0-72h${PART + 1}v7H0zM0-34h${PART + 1}v4H0z`} />
          <path stroke="var(--ink)" strokeWidth="4" d={`M0-22h${PART + 1}`} />
        </g>
      ))}
    </svg>
  )
})

/** Lada zalana piwem. Kto w nią wpadnie, ten się rozbija. Zero to wysokość 98,4 jednostki świata. */
export const Lada = memo(function Lada() {
  const waves = 'q15.5 -13 31 0'.repeat(15)
  return (
    <svg className={css.obraz} viewBox="0 -9 465 309" aria-hidden="true">
      <rect fill="var(--wood-dark)" y="6" width="465" height="300" />
      {count(7).map((i) => (
        <path key={i} stroke="var(--wood-deep)" strokeWidth="4" d={`M${i * 77.5 + 38} 46v260`} />
      ))}
      <rect fill="rgb(23 18 14 / 0.28)" y="44" width="465" height="10" />
      <rect fill="var(--wood)" stroke="var(--ink)" strokeWidth="5" x="-5" y="12" width="475" height="32" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${i * 155} 0)`}>
          <path
            fill="var(--beer)"
            stroke="var(--ink)"
            strokeWidth="4"
            strokeLinejoin="round"
            d="M-4 14h163v8h-22q-8 0-8 9v20q0 9-9 9t-9-9V34q0-11-10-11H75q-8 0-8 8v4q0 8-8 8t-8-8v-5q0-8-9-8H-4z"
          />
          <path stroke="#fff" opacity="0.7" strokeWidth="4" strokeLinecap="round" d="M117 34v14M56 29v5" />
        </g>
      ))}
      <path fill="var(--beer)" d={`M0 0${waves}V20H0z`} />
      <path fill="none" stroke="var(--ink)" strokeWidth="5" d={`M0 0${waves}`} />
      <path fill="none" stroke="var(--foam)" strokeWidth="4" d={`M0 5${waves}`} />
    </svg>
  )
})
