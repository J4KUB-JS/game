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
  golf: (
    <>
      <ellipse cx="32" cy="50" rx="25" ry="9" fill="var(--good)" />
      <path d="M36 50V8" fill="none" />
      <path d="M36 9 56 17 36 26Z" fill="var(--red)" />
      <circle cx="20" cy="47" r="6" fill="#fff" />
    </>
  ),
  kapsle: (
    <>
      <path d="m32 6 6 6 8-3 3 8 8 2-1 9 6 6-6 6 1 9-8 2-3 8-8-3-6 6-6-6-8 3-3-8-8-2 1-9-6-6 6-6-1-9 8-2 3-8 8 3Z" fill="var(--red)" />
      <circle cx="32" cy="34" r="14" fill="var(--light)" />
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
  kurczak: (
    <>
      <path d="M27 12q-2-8 5-6 5-4 7 3 6 2 1 7Z" fill="var(--red)" />
      <path d="M12 38q0-26 21-26 20 0 20 24 0 20-20 20-21 0-21-18Z" fill="#fff" />
      <circle cx="38" cy="27" r="2.5" fill="var(--ink)" />
      <path d="m46 28 13 5-13 5Z" fill="var(--beer)" />
      <path d="M20 38q8 10 17 0" fill="none" />
    </>
  ),
  lina: (
    <>
      <path d="M3 32h58" stroke="var(--ink)" strokeWidth="15" />
      <path d="M3 32h58" stroke="var(--wood)" strokeWidth="8" />
      <path d="m12 28 6 8M46 28l6 8" strokeWidth="3" />
      <path d="M25 22h14v26l-7-6-7 6Z" fill="var(--red)" />
    </>
  ),
  nalej: (
    <>
      <path d="M12 14h40l-5 44H17Z" fill="#fff" />
      <path d="M14 32h36l-3 26H17Z" fill="var(--beer)" />
      <path d="M6 28h52" stroke="var(--red)" strokeWidth="5" strokeDasharray="8 6" />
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
  wieza: (
    <>
      <path d="M47 38h5q5 0 5 5v4q0 5-5 5h-5M43 15h5q5 0 5 5v3q0 5-5 5h-5" fill="none" />
      <path d="M13 34h34v24H13Z" fill="var(--beer)" />
      <path d="M17 10h26v20H17Z" fill="var(--beer)" />
      <path d="M13 34h34v7H13ZM17 8h26v7H17Z" fill="#fff" />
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
