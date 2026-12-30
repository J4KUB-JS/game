import { memo } from 'react'
import type { Kind } from './logic.ts'
import css from './szabla.module.css'

/** Kolor szkła na odłamkach i napoju na plamie po stłuczeniu. */
export const GLASS: Record<Kind, string> = { piwo: '#a4571c', wino: '#1f7a45', lemoniada: '#ff8fb0', szampan: '#2f8f4a', mleko: '#ffffff' }
export const JUICE: Record<Kind, string> = { piwo: '#ffb32e', wino: '#b3204a', lemoniada: '#ff6f9c', szampan: '#ffe28a', mleko: '#ffffff' }

const SHADES: Record<Kind, [string, string, string]> = {
  piwo: ['#d98a3c', '#a4571c', '#6b330c'],
  wino: ['#4bb176', '#1f7a45', '#0c4526'],
  lemoniada: ['#ffc4d6', '#ff8fb0', '#e0557f'],
  szampan: ['#6cc678', '#2f8f4a', '#15552a'],
  mleko: ['#ffffff', '#f4f1ee', '#c9ccd8'],
}

/** Wspólne kolory i wycinki. Wystarczy narysować raz na ekranie. */
export const Farby = memo(function Farby() {
  return (
    <svg className={css.paints} aria-hidden="true">
      <defs>
        {Object.entries(SHADES).map(([name, [light, main, dark]]) => (
          <linearGradient key={name} id={`szabla-${name}`}>
            <stop offset="0" stopColor={light} />
            <stop offset=".4" stopColor={main} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
        ))}
        <clipPath id="szabla-czubek">
          <path d="M-20-30H20V-9.4L-20-7z" />
        </clipPath>
        <clipPath id="szabla-reszta">
          <path d="M-20 30H20V-9.4L-20-7z" />
        </clipPath>
        <clipPath id="szabla-stluczona-gora">
          <path d="M-20-30H20V3L5 6 2.5 2-.5 6.5-3 3-6 7H-20z" />
        </clipPath>
        <clipPath id="szabla-stluczony-dol">
          <path d="M-20 30H20V3L5 6 2.5 2-.5 6.5-3 3-6 7H-20z" />
        </clipPath>
      </defs>
    </svg>
  )
})

type Look = 'boi' | 'ulga' | 'zly'
/** Butelki boją się szabli, a po otwarciu oddychają z ulgą. */
const Buzia = ({ look, y = 6 }: { look: Look; y?: number }) => (
  <g transform={`translate(0 ${y})`}>
    {look === 'ulga' ? (
      <path className={css.line} d="M-3.8.2q1.3-1.8 2.6 0M1.2.2q1.3-1.8 2.6 0" />
    ) : (
      <>
        <circle className={css.eye} cx="-2.5" r="2" />
        <circle className={css.eye} cx="2.5" r="2" />
        <circle cx="-2.5" cy={look === 'boi' ? -0.7 : 0.3} r=".9" fill="#17120e" />
        <circle cx="2.5" cy={look === 'boi' ? -0.7 : 0.3} r=".9" fill="#17120e" />
      </>
    )}
    {look === 'zly' && <path className={css.line} d="M-4.7-2.9-1-1.5M4.7-2.9 1-1.5" />}
    {look === 'boi' ? (
      <ellipse className={css.mouth} cy="3.8" rx="1.2" ry="1.4" />
    ) : look === 'ulga' ? (
      <path className={css.mouth} d="M-2.2 2.7h4.4q0 2.6-2.2 2.6T-2.2 2.7z" />
    ) : (
      <path className={css.line} d="M-1.7 4.3q1.7-1.8 3.4 0" />
    )}
  </g>
)

/** Cała butelka. Środek jest w (0, 0), szyjka idzie do góry, a szabla ścina ją nad ramionami. */
function Whole({ kind, look }: { kind: Kind; look: Look }) {
  const glass = `url(#szabla-${kind})`
  switch (kind) {
    case 'piwo':
      return (
        <>
          <path className={css.ink} fill={glass} d="M-2.5-14h5v7q4.5 2 4.5 6.5V13q0 2-2 2h-10q-2 0-2-2V-.5q0-4.5 4.5-6.5z" />
          <path className={css.ink} fill="var(--bg)" d="M-7 1.5H7V12H-7z" />
          <path fill="var(--red)" d="M-6.4 10.2H6.4v1.3H-6.4z" />
          <path className={css.gloss} d="M-4.8-.8q.2-2.7 2.7-4M-1.1-12v4" />
          <path className={css.ink} fill="var(--red)" d="M-3.2-16.5h6.4l.7 3h-7.8z" />
          <path className={css.line} d="M-1.2-15.6v1.2M1.2-15.6v1.2" />
        </>
      )
    case 'wino':
      return (
        <>
          <path className={css.ink} fill={glass} d="M-2.3-14h4.6v8.5q4.4.6 4.4 4.5V13q0 2-2 2h-9.4q-2 0-2-2V-1q0-3.9 4.4-4.5z" />
          <path className={css.ink} fill="var(--foam)" d="M-6.7 1H6.7v11.5H-6.7z" />
          <path fill="#b3204a" d="M-6 1.7H6v1H-6zM-6 10.8H6v1H-6z" />
          <path className={css.ink} fill="#b3204a" d="M-2.6-13h5.2v5h-5.2z" />
          <path className={css.gloss} d="M-4.7-.8q0-2 1.5-2.6" />
          <path className={css.ink} fill="var(--wood)" d="M-1.9-17h3.8v4h-3.8z" />
        </>
      )
    case 'lemoniada':
      return (
        <>
          <path className={css.ink} fill={glass} d="M-2.7-13h5.4v5.5q5.3 2.5 5.3 8V12.5q0 2.5-2.5 2.5h-11q-2.5 0-2.5-2.5V.5q0-5.5 5.3-8z" />
          <circle className={css.ink} cy="6" r="6.3" fill="#fff" />
          <circle cx="-5.6" cy="-.2" r=".8" fill="#fff" opacity=".8" />
          <circle cx="5.7" cy="-1.2" r=".6" fill="#fff" opacity=".8" />
          <circle cx="4.2" cy="-3" r=".8" fill="#fff" opacity=".8" />
          <path className={css.gloss} d="M-5.6-2.2q.5-2 2.4-3.4" />
          <path className={css.line} d="M-3.4-9.5-3.2-14M3.4-9.5 3.2-14" />
          <path className={css.ink} fill="#fff" d="M-3.3-16.3q3.3-2 6.6 0v2.8h-6.6z" />
        </>
      )
    case 'szampan':
      return (
        <>
          <path className={css.ink} fill={glass} d="M-2.8-14h5.6q0 6 3.2 8.5 2.5 2 2.5 5.5v12.5q0 2.5-2.5 2.5h-12q-2.5 0-2.5-2.5V0q0-3.5 2.5-5.5 3.2-2.5 3.2-8.5z" />
          <path className={css.ink} fill="var(--bg)" d="M-3-14.5h6q0 5 2.5 7.5-2.8 1.8-5.5 1.8T-5.5-7q2.5-2.5 2.5-7.5z" />
          <path fill="#fff" opacity=".65" d="M-1.8-13.3h1q-.2 3.5-2 6-.8-.2-1.2-.4 2-2.3 2.2-5.6z" />
          <path className={css.ink} fill="var(--light)" d="M-8.5 1.3H8.5V12H-8.5z" />
          <path fill="none" stroke="var(--beer-dark)" strokeWidth=".8" d="M-7.3 2.5H7.3v8.3H-7.3z" />
          <path className={css.ink} fill="var(--wood)" d="M-2.3-14.5v-2.2q-1.4-.3-1.4-1.9 0-1.5 1.5-1.5h4.4q1.5 0 1.5 1.5 0 1.6-1.4 1.9v2.2z" />
        </>
      )
    case 'mleko':
      return (
        <>
          <path className={css.ink} fill={glass} d="M-4-13.5h8v4.5q4 2.5 4 7V12.5q0 2.5-2.5 2.5h-11q-2.5 0-2.5-2.5V-2q0-4.5 4-7z" />
          <path fill="#2a2630" d="M-7.3-1.5q3-1.8 4.3.5T-5.5 2q-1.3.3-1.9-.3zM7.3 9.5Q4 8 3.5 11T6 14.3q1.3-.2 1.3-1.8zM1-7.5q2.6-1.3 4.2 1T5-3.7 2.2-4.5 1-7.5z" />
          <path className={css.ink} fill="#4a8cff" d="M-4.9-17h9.8l.6 4h-11z" />
          <path className={css.line} d="M-2-16v2M0-16v2M2-16v2" />
          <Buzia look="zly" y={4} />
        </>
      )
  }
}
const Pelna = ({ kind, look }: { kind: Kind; look: Look }) => (
  <>
    <Whole kind={kind} look={look} />
    {kind !== 'mleko' && <Buzia look={look} y={5.5} />}
  </>
)

/** Lecąca butelka. Mleko ma czerwoną obwódkę, a szampan jasną. */
export const Butelka = memo(function Butelka({ kind }: { kind: Kind }) {
  return (
    <svg className={css.item} viewBox="-20 -20 40 40" aria-hidden="true">
      {kind === 'mleko' && <ellipse rx="14" ry="19" className={css.threat} />}
      {kind === 'szampan' && <ellipse rx="14" ry="20" className={css.glow} />}
      <Pelna kind={kind} look="boi" />
    </svg>
  )
})

/** Ścięty czubek z korkiem. */
export const Czubek = memo(function Czubek({ kind }: { kind: Kind }) {
  return (
    <svg className={css.item} viewBox="-20 -20 40 40" aria-hidden="true">
      <g clipPath="url(#szabla-czubek)">
        <Whole kind={kind} look="boi" />
      </g>
      <path className={css.line} d="M-3-8 3-8.4" />
    </svg>
  )
})

/** Otwarta butelka: z szyjki bije piana i pcha ją jak rakietę. */
export const Otwarta = memo(function Otwarta({ kind }: { kind: Kind }) {
  return (
    <svg className={css.item} viewBox="-20 -20 40 40" aria-hidden="true">
      <g className={css.jet}>
        <path className={css.ink} fill="var(--foam)" d="M-2-7Q-3-15-7-20q-4-2-2-6 0-5 5-4 4-5 8-1 6-2 6 3 3 4-2 7-4 6-5 14z" />
        <path fill="none" stroke={JUICE[kind]} strokeWidth="1.6" strokeLinecap="round" d="M-.6-10q-.4-6-3-11M1.2-11q0-6 2.8-11" />
      </g>
      <g clipPath="url(#szabla-reszta)">
        <Pelna kind={kind} look="ulga" />
      </g>
      <ellipse className={css.ink} cy="-8" rx="2.9" ry="1.1" fill="var(--foam)" />
    </svg>
  )
})

export const Stluczona = memo(function Stluczona({ kind, side }: { kind: Kind; side: 1 | -1 }) {
  return (
    <svg className={css.item} viewBox="-20 -20 40 40" aria-hidden="true">
      <g clipPath={`url(#szabla-${side < 0 ? 'stluczona-gora' : 'stluczony-dol'})`}>
        <Whole kind={kind} look="boi" />
      </g>
      <path className={css.line} d="M7 5.6 5 6 2.5 2-.5 6.5-3 3-6 7" />
    </svg>
  )
})

/** Wielki szampan na finał. `press` od 0 do 1: jak bardzo rozsadza go od środka. */
export const Olbrzym = memo(function Olbrzym({ press, open }: { press: number; open?: boolean }) {
  return (
    <svg className={css.giant} viewBox="-30 -52 60 104" aria-hidden="true">
      {!open && (
        <g className={press > 0.4 ? css.tremble : ''}>
          <path className={css.thick} fill="var(--wood)" d="M-5-36v-5q-4-1-4-5t4-4H5q4 0 4 4t-4 5v5z" />
          <path fill="#fff" opacity=".35" d="M-5.5-48.5H0q-4 1.5-4 5z" />
          <path className={css.wire} d="M-7-42 5-36M7-42-5-36M-8-46H8" />
        </g>
      )}
      <path className={css.thick} fill="url(#szabla-szampan)" d="M-7-37H7q0 17 9 24 7 6 7 16v39q0 7-7 7h-32q-7 0-7-7V3q0-10 7-16 9-7 9-24z" />
      <path className={css.thick} fill="var(--bg)" d="M-7.5-38h15q0 13 6 20-6 5-13.5 5T-13.5-18q6-7 6-20z" />
      <path fill="#fff" opacity=".6" d="M-4.5-35.5h2.5q-.5 10-5 16.5l-2.5-1.5q4.5-6 5-15z" />
      <path fill="#fff" opacity=".45" d="M-18.5 2q.5-7 5.5-10l1.5 2q-3.5 3-4 8z" />
      <path className={css.thick} fill="var(--light)" d="M-23 8H23V42H-23z" />
      <path fill="none" stroke="var(--beer-dark)" strokeWidth="1.4" d="M-20 11H20V39H-20z" />
      {/* Im więcej wstrząśnięć, tym czerwieńsza i bardziej nadęta twarz. */}
      <ellipse cx="0" cy="25" rx="18.5" ry="12.5" fill="var(--red)" opacity={open ? 0 : press * 0.75} />
      <g transform={`translate(0 20) scale(${2.3 + press * 0.7})`}>
        {open ? (
          <Buzia look="ulga" y={1} />
        ) : press > 0.4 ? (
          <>
            <circle className={css.eye} cx="-2.5" r="2.2" />
            <circle className={css.eye} cx="2.5" r="2.2" />
            <circle cx="-2" r=".6" fill="#17120e" />
            <circle cx="2" r=".6" fill="#17120e" />
            <ellipse cx="-3.3" cy="4" rx="1.7" ry="1.5" fill="#ff8a6e" />
            <ellipse cx="3.3" cy="4" rx="1.7" ry="1.5" fill="#ff8a6e" />
            <path className={css.line} d="M-1.2 4q.6-.8 1.2 0t1.2 0" />
          </>
        ) : (
          <Buzia look="boi" y={0} />
        )}
      </g>
    </svg>
  )
})
export const WielkiKorek = memo(function WielkiKorek() {
  return (
    <svg className={css.item} viewBox="-20 -20 40 40" aria-hidden="true">
      <path className={css.thick} fill="var(--wood)" d="M-5 9V-1q-4-1-4-5t4-4H5q4 0 4 4T5-1V9z" />
      <path className={css.wire} d="M-7-2 5 6M7-2-5 6" />
    </svg>
  )
})

/** Szabla: czubek w (0, 0), rękojeść na dole w kolorze gracza. */
export const Szabla = memo(function Szabla({ color }: { color: string }) {
  return (
    <svg className={css.sabre} viewBox="-6 -2 28 52" aria-hidden="true">
      <path className={css.ink} fill="var(--metal)" d="M0 0Q12 10 12.5 34l-4 .5Q8 16 0 0z" />
      <path fill="#fff" d="M2.5 4.5Q10 14 11 33l-1.2.2Q9.3 16 2.5 4.5z" />
      <path className={css.ink} fill={color} d="M8.8 36h4l1.2 11h-4.5z" />
      <path className={css.guard} d="M16 35q5 7-2.5 12.5" />
      <path className={css.ink} fill="var(--bg)" d="M5 33.5h12.5v3H5z" />
    </svg>
  )
})

/** Sala szermiercza w barze: proporce, lampy, skrzyżowane szable i portret generała Kufla. */
export const Sala = memo(function Sala() {
  return (
    <svg className={css.hall} viewBox="0 0 100 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path fill="var(--wall)" d="M-60 0h220v200H-60z" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} fill="var(--wall-dark)" opacity=".55" d={`M${-54 + i * 18} 0h9v200h-9z`} />
      ))}
      {[18, 82].map((x) => (
        <path key={x} fill="var(--light)" opacity=".1" d={`M${x - 9} 62h18l26 138H${x - 35}z`} />
      ))}
      {/* Boazeria */}
      <path fill="var(--wood-deep)" d="M-60 152h220v60H-60z" />
      <path fill="var(--wood-dark)" d="M-60 150h220v4H-60z" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} fill="#5b3115" d={`M${-56 + i * 18} 159h12v40h-12z`} />
      ))}
      {/* Portret generała między skrzyżowanymi szablami */}
      <g transform="translate(50 100)" opacity=".85">
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path fill="#8d86b8" d="M-33 28Q0 12 31-32 6 0-35 24z" />
            <path fill="none" stroke="#b98a2a" strokeWidth="2.5" strokeLinecap="round" d="M-37 21-30 32M-36 27l-6 5" />
          </g>
        ))}
        <ellipse fill="#b98a2a" rx="21" ry="25" />
        <ellipse fill="#2a1a48" rx="17.5" ry="21.5" />
        <path fill="#6c5ba6" d="M-8-8H8v20H-8zM8-4h3q3 0 3 4v4q0 4-3 4H8v-3h2q1 0 1-1V-0q0-1-1-1H8z" />
        <path fill="#cfc6e6" d="M-9-6q-3-5 2-7 3-4 7-2 5-2 7 2 5 2 2 7-4 2-9 1t-9-1z" />
        <path fill="#2f2350" d="M-12-13q12-7 24 0l-2-6q-10-6-20 0z" />
        <circle cx="0" cy="-19" r="1.5" fill="#d9a93a" />
        <circle cx="-3" cy="-1" r="1" fill="#2a1a48" />
        <circle cx="4" cy="-1" r="1" fill="#2a1a48" />
        <path fill="#3b2a62" d="M.5 3q-4-2-6 .5T-10 2q1 5 5 4.5T.5 5q1.5 2 5 1.5T11 2q-2.5 3.5-4.5 1.5T.5 3z" />
        <path fill="#d9a93a" d="M-5 9.5h2v2h-2zM-1 9.5h2v2h-2zM3 9.5h2v2h-2z" />
      </g>
      {/* Lampy */}
      {[18, 82].map((x) => (
        <g key={x} transform={`translate(${x} 60)`}>
          <path stroke="var(--ink)" strokeWidth="1" d="M0-60V-8" />
          <ellipse fill="var(--light)" cy=".5" rx="5" ry="3" />
          <path fill="var(--good)" stroke="var(--ink)" strokeWidth="1.2" strokeLinejoin="round" d="M-9.5 0Q-9-9 0-9.5 9-9 9.5 0z" />
        </g>
      ))}
      {/* Proporce */}
      <path fill="none" stroke="var(--ink)" strokeWidth=".8" d="M-30 40Q-5 56 20 42 50 58 80 42q25 14 50-2" />
      {[-12, -2, 8, 28, 38, 48, 58, 68, 90, 100, 110].map((x, i) => {
        const y = 48 + (x > 20 && x < 80 ? 2 - Math.abs(x - 50) / 7 : 0)
        return <path key={x} fill={['#d92b12', '#ffc928', '#fffaf0'][i % 3]} opacity=".9" d={`M${x - 3.5} ${y}h7l-3.5 8z`} />
      })}
    </svg>
  )
})

/** Mleko na szybie. */
export const Mleko = memo(function Mleko() {
  return (
    <svg className={css.milk} viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#fff" stroke="#c9ccd8" strokeWidth="1.5" d="M-5-5H105V80q-4 8-7 0t-7 12v28q-4 8-8 0V88q-5-10-9 2v18q-4 7-8 0V94q-5-9-9 4v38q-5 9-9 0V96q-4-9-9 0v14q-4 7-7 0V88q-5-9-9 3v30q-4 8-8 0V92q-4-11-8-2T-5 84z" />
      <path className={css.moo} d="M36 34h28M38 34q-8-10-14-4 0 8 10 10M62 34q8-10 14-4 0 8-10 10" />
      <path fill="#2a2630" d="M38 38q12-8 24 0l-2 16q-10 6-20 0z" />
      <ellipse cx="50" cy="56" rx="13" ry="8" fill="#ffb3c4" />
      <circle cx="45" cy="56" r="1.8" fill="#2a2630" />
      <circle cx="55" cy="56" r="1.8" fill="#2a2630" />
      <circle cx="44.5" cy="44" r="2.6" fill="#fff" />
      <circle cx="55.5" cy="44" r="2.6" fill="#fff" />
      <circle cx="45" cy="44.5" r="1.2" fill="#2a2630" />
      <circle cx="55" cy="44.5" r="1.2" fill="#2a2630" />
    </svg>
  )
})
