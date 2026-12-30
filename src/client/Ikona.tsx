import type { ReactNode } from 'react'

const MUG = (
  <>
    <path d="M44 26h6q7 0 7 7v8q0 7-7 7h-6" fill="none" />
    <path d="M14 20h30v36H14Z" fill="var(--beer)" />
    <path d="M10 22q-2-10 8-10 4-8 13-4 12-2 14 6 4 6-2 9-8 4-14 0-9 5-19-1Z" fill="#fff" />
  </>
)

/** Po jednym rysunku na minigrę, w kwadracie 64×64. Bez wpisu gra dostaje kufel. */
const ICONS: Record<string, ReactNode> = {
  barman: (
    <>
      <path d="M10 40h44l-5 9H15Z" fill="var(--metal)" />
      <path d="M17 20h12l-2 20h-8ZM35 20h12l-2 20h-8Z" fill="#fff" />
      <path d="M18 29h10l-1 11h-8Z" fill="#ff4fa0" />
      <path d="M36 29h10l-1 11h-8Z" fill="#2fc6bd" />
    </>
  ),
  bijatyka: (
    <>
      <path d="M22 42h24v14H22Z" fill="var(--light)" />
      <path d="M16 42q-6-6-6-16Q10 8 30 8h8q17 0 17 17 0 12-7 17Z" fill="var(--red)" />
      <path d="M12 26q-1-9 8-9 8 0 9 8l1 8q-8 7-14 1Z" fill="var(--red)" />
      <path d="M22 49h24" />
    </>
  ),
  golf: (
    <>
      <ellipse cx="32" cy="50" rx="25" ry="9" fill="var(--good)" />
      <path d="M36 50V8" fill="none" />
      <path d="M36 9 56 17 36 26Z" fill="var(--red)" />
      <circle cx="20" cy="47" r="6" fill="#fff" />
    </>
  ),
  gorki: (
    <>
      <path d="M3 58V49q14-2 26-12t32-11v32Z" fill="var(--good)" />
      <g transform="rotate(-24 30 28)">
        <path d="M10 18h22v14H10ZM32 20h9l7 7v5H32Z" fill="var(--red)" />
        <circle cx="19" cy="34" r="6" fill="var(--metal)" />
        <circle cx="40" cy="34" r="6" fill="var(--metal)" />
      </g>
    </>
  ),
  kapsle: (
    <>
      <path d="m32 6 6 6 8-3 3 8 8 2-1 9 6 6-6 6 1 9-8 2-3 8-8-3-6 6-6-6-8 3-3-8-8-2 1-9-6-6 6-6-1-9 8-2 3-8 8 3Z" fill="var(--red)" />
      <circle cx="32" cy="34" r="14" fill="var(--light)" />
    </>
  ),
  kawalek: (
    <>
      <path d="M22 46V14l32-7v32" fill="none" />
      <path d="M22 14 54 7v10l-32 7Z" fill="var(--beer)" />
      <ellipse cx="15" cy="47" rx="9" ry="7" fill="var(--beer)" />
      <ellipse cx="47" cy="40" rx="9" ry="7" fill="var(--beer)" />
    </>
  ),
  klient: (
    <>
      <path d="M12 12h40v44H12Z" fill="var(--wood)" />
      <path d="M20 20h24v14H20Z" fill="var(--light)" />
      <circle cx="44" cy="44" r="3.5" fill="var(--beer)" />
      <path d="M4 56h56" />
    </>
  ),
  korki: (
    <>
      <path d="M8 36q0-6 6-7l5-11q1-4 6-4h14q5 0 6 4l5 11q6 1 6 7v13H8Z" fill="var(--blue)" />
      <path d="M21 20h22l4 9H17Z" fill="#dff1ff" />
      <circle cx="19" cy="49" r="7" fill="var(--metal)" />
      <circle cx="45" cy="49" r="7" fill="var(--metal)" />
    </>
  ),
  kostka: (
    <>
      <path d="M4 56h56" />
      <path d="M36 56l9-19 9 19Z" fill="var(--red)" />
      <path d="M14 12l24-5 5 24-24 5Z" fill="var(--blue)" />
      <path d="M23 18v3M32 16v3M23 28q5 3 9-2" stroke="#fff" />
      <path d="M4 26h6M6 38h8" />
    </>
  ),
  kurczak: (
    <>
      <path d="M27 12q-2-8 5-6 5-4 7 3 6 2 1 7Z" fill="var(--red)" />
      <path d="M12 38q0-26 21-26 20 0 20 24 0 20-20 20-21 0-21-18Z" fill="#fff" />
      <circle cx="38" cy="27" r="2.5" fill="var(--ink)" />
      <path d="m46 28 13 5-13 5Z" fill="var(--beer)" />
      <path d="M20 38q8 10 17 0" fill="none" />
    </>
  ),
  maskotka: (
    <>
      <path d="M44 25 59 7" stroke="var(--ink)" strokeWidth="10" />
      <path d="M44 25 59 7" stroke="var(--beer)" strokeWidth="4" />
      <circle cx="13" cy="19" r="8" fill="#ff7fb5" />
      <circle cx="43" cy="19" r="8" fill="#ff7fb5" />
      <path d="M5 38q0-24 23-24t23 24q0 21-23 21T5 38Z" fill="#ff7fb5" />
      <path d="m17 19 3 5 3-5M25 19l3 5 3-5M33 19l3 5 3-5M9 46l3 5 3-5M41 46l3 5 3-5" fill="none" stroke="#b8336f" strokeWidth="2.5" />
      <circle cx="18" cy="34" r="7.5" fill="#fff" strokeWidth="3" />
      <circle cx="38" cy="37" r="7.5" fill="#fff" strokeWidth="3" />
      <circle cx="20" cy="35" r="3.5" fill="var(--ink)" stroke="none" />
      <circle cx="36" cy="39" r="3.5" fill="var(--ink)" stroke="none" />
      <path d="M24 47h8l-4 4Z" fill="var(--ink)" />
    </>
  ),
  nalej: (
    <>
      <path d="M12 14h40l-5 44H17Z" fill="#fff" />
      <path d="M14 32h36l-3 26H17Z" fill="var(--beer)" />
      <path d="M6 28h52" stroke="var(--red)" strokeWidth="5" strokeDasharray="8 6" />
    </>
  ),
  noc: (
    <>
      <path d="M42 8A25 25 0 1 0 57 42 21 21 0 0 1 42 8Z" fill="var(--light)" />
      <path d="M44 20h12L44 32h12" fill="none" />
    </>
  ),
  szabla: (
    <>
      <path d="M20 34h12v6q8 3 8 11v9H12v-9q0-8 8-11Z" fill="var(--good)" />
      <path d="M22 13h12v11H22Z" fill="var(--bg)" transform="rotate(-20 28 18)" />
      <path d="M4 32Q34 33 54 12Q50 38 4 32Z" fill="#fff" />
      <path d="M46 8 60 20M54 12l6-7" />
    </>
  ),
  odlot: (
    <>
      <path d="M24 44Q6 46 4 24q6 5 9 3-1-6 1-9 4 8 10 8Z" fill="#fff" />
      <path d="M22 16h26v34H22Z" fill="var(--beer)" />
      <path d="M48 24h4q7 0 7 7v3q0 7-7 7h-4" fill="none" />
      <path d="M19 19q-2-9 7-9 5-5 11-2 12-1 13 7 0 6-8 5-10 4-23-1Z" fill="#fff" />
    </>
  ),
  otchlan: (
    <>
      <circle cx="32" cy="32" r="27" fill="var(--beer)" />
      <circle cx="32" cy="32" r="19" fill="var(--wall-dark)" />
      <path d="M17 32q15-15 30 0-15 15-30 0Z" fill="#fff" />
      <circle cx="32" cy="32" r="5" fill="var(--ink)" />
    </>
  ),
  rzut: (
    <>
      <path d="M14 26h36l-6 32H20Z" fill="var(--red)" />
      <ellipse cx="32" cy="26" rx="18" ry="6" fill="#fff" />
      <circle cx="46" cy="10" r="7" fill="#fff" />
    </>
  ),
  taca: (
    <>
      <ellipse cx="32" cy="50" rx="28" ry="8" fill="var(--metal)" />
      <g transform="translate(8 -6) scale(.8)">{MUG}</g>
    </>
  ),
  skrzynki: (
    <>
      <path d="M8 42h23v15H8ZM33 42h23v15H33Z" fill="var(--beer)" />
      <path d="M8 25h23v15H8Z" fill="var(--red)" />
      <path d="M36 21l22-5 3 14-22 5Z" fill="var(--good)" />
      <path d="M15 48h9M40 48h9M15 31h9M44 26l9-2" />
      <path d="M22 8q9-5 18 1M36 4l5 5-6 4" fill="none" />
    </>
  ),
  wieza: (
    <>
      <path d="M47 38h5q5 0 5 5v4q0 5-5 5h-5M43 15h5q5 0 5 5v3q0 5-5 5h-5" fill="none" />
      <path d="M13 34h34v24H13Z" fill="var(--beer)" />
      <path d="M17 10h26v20H17Z" fill="var(--beer)" />
      <path d="M13 34h34v7H13ZM17 8h26v7H17Z" fill="#fff" />
    </>
  ),
  wozkowisko: (
    <>
      <path d="M22 26V13h9v13" fill="var(--good)" />
      <path d="M36 26q0-12 8-12t8 12" fill="var(--red)" />
      <path d="M16 24h42l-6 20H21Z" fill="#fff" />
      <path d="M19 34h36M30 25l2 18M44 25l-2 18" />
      <path d="M4 14h8l10 38h30" fill="none" />
      <circle cx="25" cy="56" r="5" fill="var(--blue)" />
      <circle cx="47" cy="56" r="5" fill="var(--blue)" />
    </>
  ),
  nalot: (
    <>
      <path d="M20 44 12 40M19 51l-9 3M46 44l8-4M47 51l9 3M27 36l-5-8M39 36l5-8" fill="none" />
      <ellipse cx="33" cy="48" rx="14" ry="12" fill="#ff8a3c" />
      <path d="M33 42v17" />
      <circle cx="27" cy="41" r="4.5" fill="#fff" />
      <circle cx="39" cy="41" r="4.5" fill="#fff" />
      <path d="M6 7h20q6 0 9 3h11v9H35q-3 3-9 3H6z" fill="#1f8f4d" />
      <path d="M54 14h5" />
    </>
  ),
  zamowienie: (
    <>
      <path d="M13 6h38v52l-6-5-7 5-6-5-6 5-7-5-6 5Z" fill="#fff" />
      <path d="M21 18h22M21 28h22M21 38h13" />
    </>
  ),
  zdrowie: (
    <>
      <g transform="rotate(14 20 40) translate(-6 14) scale(.68)">{MUG}</g>
      <g transform="translate(64 0) scale(-1 1) rotate(14 20 40) translate(-6 14) scale(.68)">{MUG}</g>
      <path d="M32 3v8M20 5l4 7M44 5l-4 7" />
    </>
  ),
}

/** Znaczek minigry: na kole, w zapowiedzi i na ekranie czekania. */
export const Ikona = ({ id, className }: { id: string; className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 64 64"
    aria-hidden="true"
    stroke="var(--ink)"
    strokeWidth="4"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {ICONS[id] ?? MUG}
  </svg>
)
