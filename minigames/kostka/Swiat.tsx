import { memo, type CSSProperties, type ReactNode } from 'react'
import { TALL, type Style, type Track } from './maps.ts'
import { spikeSize } from './logic.ts'
import css from './kostka.module.css'

/** Mapa rysuje się kawałkami tej szerokości, bo cała naraz jest za ciężka dla telefonu. */
export const CHUNK = 12
/** Ile kratek widać nad i pod podłogą. */
export const ABOVE = 9.5
/** Rysuje się więcej, niż widać w środku: na wysokim telefonie świat ciągnie się w górę i w dół. */
const ROOF = 15
const DEEP = 9

const at = (track: Track, x: number) => ((x % track.length) + track.length) % track.length
/** Ta sama liczba dla tego samego miejsca, żeby wzór nie skakał między kawałkami. */
const mix = (a: number, b: number) => (((a * 73 + b * 151) % 97) + 97) % 97
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Kostka lodu w kolorze gracza. Bok ma jedną kratkę. W locie otwiera buzię. */
export const Kostka = memo(function Kostka({ bg, ink }: { bg: string; ink: string }) {
  return (
    <svg className={css.cube} viewBox="-50 -50 100 100" aria-hidden="true">
      <rect x="-50" y="-50" width="100" height="100" rx="21" fill="none" stroke="#fff" strokeWidth="5" />
      <rect x="-46" y="-46" width="92" height="92" rx="17" fill={bg} stroke="var(--ink)" strokeWidth="9" />
      <path fill="#fff" opacity=".38" d="M-41-29q0-12 12-12h58q12 0 12 12l-10 5q0-7-7-7h-48q-7 0-7 7v48q0 7 7 7l-5 10q-12 0-12-12z" />
      <path fill="#17120e" opacity=".22" d="M41 29q0 12-12 12h-58l5-10h48q7 0 7-7v-48l10-5z" />
      <path fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" d="M-34-20v-5q0-9 9-9h7M-7-34h2" />
      <path fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" d="M31 12 22 21l3 8M-29 30l7-6" />
      <g className={css.eyes}>
        <circle cx="-10" cy="-7" r="13" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
        <circle cx="21" cy="-7" r="13" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
        <circle cx="-6" cy="-6" r="6" fill="#17120e" />
        <circle cx="25" cy="-6" r="6" fill="#17120e" />
        <circle cx="-4" cy="-9" r="2" fill="#fff" />
        <circle cx="27" cy="-9" r="2" fill="#fff" />
      </g>
      <path className={css.smile} stroke={ink} d="M-9 19q15 14 29 0" />
      <ellipse className={css.wow} cx="6" cy="22" rx="8" ry="9" />
    </svg>
  )
})

/** Przejścia kolorów każdej mapy: podłoga, skrzynie, kolce, wnętrze dziury i trzy plany tła, od góry w dół. */
const SHADES: Record<Style, Record<'floor' | 'box' | 'spike' | 'pit' | 'far' | 'mid' | 'close', [string, string]>> = {
  zachod: {
    floor: ['#c8702f', '#4a1d2e'], box: ['#ffc56b', '#d9772f'], spike: ['#ffffff', '#ff4f7e'], pit: ['#5a1f3a', '#2c1030'],
    far: ['#f08a78', '#ffb36b'], mid: ['#b8487c', '#ec7c63'], close: ['#5e2468', '#a8406a'],
  },
  piwnica: {
    floor: ['#3f6f63', '#12302f'], box: ['#c98a4b', '#7d4a26'], spike: ['#e6fff0', '#4fc48c'], pit: ['#123634', '#081a1c'],
    far: ['#3f9a86', '#8fd49a'], mid: ['#226660', '#46a083'], close: ['#113f43', '#246e61'],
  },
  neon: {
    floor: ['#3a0f6e', '#0a0420'], box: ['#3b1280', '#15063a'], spike: ['#ffffff', '#ff3fa8'], pit: ['#1c0745', '#0a0420'],
    far: ['#7b2ab0', '#ff6ab8'], mid: ['#4b1490', '#b02aa6'], close: ['#1d0850', '#5a1688'],
  },
  chmury: {
    floor: ['#8fd3ff', '#2f6fd0'], box: ['#f2fbff', '#8ccdf7'], spike: ['#ffffff', '#ff5a8a'], pit: ['#3f86dc', '#2456ad'],
    far: ['#d3f0ff', '#ffffff'], mid: ['#ffffff', '#e4f6ff'], close: ['#ffffff', '#c4e6fb'],
  },
  pieklo: {
    floor: ['#4a1a22', '#14060c'], box: ['#5c2430', '#260c16'], spike: ['#ffffff', '#ffb02e'], pit: ['#2a0810', '#12040a'],
    far: ['#c23a22', '#ff9a3a'], mid: ['#7a1a22', '#dc4a22'], close: ['#2c0a18', '#8a1e20'],
  },
}

/** Wspólne przejścia kolorów. Wystarczy narysować raz na ekranie. */
export const Farby = memo(function Farby({ style }: { style: Style }) {
  const shades = SHADES[style]
  const ramp = (id: string, [from, to]: [string, string], y1: number, y2: number) => (
    <linearGradient key={id} id={`kostka-${id}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y1} y2={y2}>
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  )
  return (
    <svg className={css.paints} aria-hidden="true">
      <defs>
        {ramp('floor', shades.floor, 0, 7)}
        {ramp('box', shades.box, -5, 0)}
        {ramp('spike', shades.spike, -0.95, 0)}
        {ramp('pit', shades.pit, 0, 3)}
        {ramp('far', shades.far, -90, 0)}
        {ramp('mid', shades.mid, -80, 0)}
        {ramp('close', shades.close, -60, 0)}
        <linearGradient id="kostka-glow" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="3.2">
          <stop offset="0" stopColor="var(--glow)" stopOpacity=".75" />
          <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
})

/** Kolec: kryształ z trzech odłamków, jasny na czubku. */
const Kolec = ({ x, y, hang, tall, half }: { x: number; y: number; hang: boolean; tall: number; half: number }) => {
  // Rysunek jest trochę większy od tego, co naprawdę kłuje, żeby pudło nigdy nie wyglądało niesprawiedliwie.
  const high = Math.min(1, tall + 0.34)
  const wide = 0.34 + half * 0.8
  return (
    <g transform={`translate(${x + 0.5} ${hang ? -y - 1 : -y}) scale(1 ${hang ? -1 : 1})`}>
      <path className={css.spike} d={`M${-wide} 0 0 ${-high} ${wide} 0z`} />
      <path fill="#17120e" opacity=".2" d={`M.06-.05 0 ${-high + 0.16} ${wide - 0.12}-.05z`} />
      <path fill="#fff" opacity=".6" d={`M${-wide + 0.13}-.06-.02 ${-high + 0.2}-.14-.06z`} />
    </g>
  )
}

/** Cała skrzynia naraz, od lewego górnego rogu, więc wzór nie rwie się na kratkach. */
function Blok({ style, w, h, seed }: { style: Style; w: number; h: number; seed: number }) {
  const body = <rect className={css.block} x=".06" y=".06" width={w - 0.12} height={h - 0.12} rx=".16" />
  const shine = <path fill="none" stroke="#fff" strokeWidth=".09" strokeLinecap="round" opacity=".75" d={`M.3.24H${w - 0.34}`} />
  switch (style) {
    case 'zachod':
      // Drewniana skrzynia: deski, listwy po bokach i gwoździe
      return (
        <>
          {body}
          {upTo(h * 2 - 1).map((i) => (
            <path key={i} stroke="#8a3f1c" strokeWidth=".06" opacity=".55" d={`M.14 ${(i + 1) / 2}H${w - 0.14}`} />
          ))}
          {w > 1 && <path stroke="#a9521f" strokeWidth=".2" opacity=".55" strokeLinecap="round" d={`M.5 ${h - 0.3} ${w - 0.5}.3`} />}
          <path fill="#b35a22" stroke="#17120e" strokeWidth=".07" d={`M.1.1h.3v${h - 0.2}h-.3zM${w - 0.4}.1h.3v${h - 0.2}h-.3z`} />
          {upTo(h).flatMap((i) => [0.25, w - 0.25].map((x) => <circle key={`${i}/${x}`} cx={x} cy={i + 0.5} r=".06" fill="#ffe3a8" />))}
          {shine}
        </>
      )
    case 'piwnica':
      // Beczki ustawione jedna przy drugiej
      return (
        <>
          {upTo(h).flatMap((row) =>
            upTo(w).map((x) => (
              <g key={`${row}/${x}`} transform={`translate(${x} ${row})`}>
                <path className={css.block} d="M.12.06h.76q.12.44 0 .88H.12q-.12-.44 0-.88z" />
                <path stroke="#6b3a1a" strokeWidth=".05" opacity=".7" d="M.34.1v.8M.5.1v.8M.66.1v.8" />
                <path fill="#c9d6d2" stroke="#17120e" strokeWidth=".04" d="M.07.2h.86v.13H.07zM.07.67h.86V.8H.07z" />
                <path stroke="#fff" strokeWidth=".07" strokeLinecap="round" opacity=".6" d="M.22.42v.16" />
              </g>
            )),
          )}
        </>
      )
    case 'neon':
      // Ciemna płyta z neonową ramką
      return (
        <>
          <rect x="-.08" y="-.08" width={w + 0.16} height={h + 0.16} rx=".28" fill="var(--edge)" opacity=".22" />
          {body}
          <path fill="var(--edge)" opacity=".16" d={`M.1.1H${w - 0.1}V${Math.min(h - 0.1, 0.7)}H.1z`} />
          <rect x=".17" y=".17" width={w - 0.34} height={h - 0.34} rx=".1" fill="none" stroke="var(--edge)" strokeWidth=".12" />
          <rect x=".17" y=".17" width={w - 0.34} height={h - 0.34} rx=".1" fill="none" stroke="#fff" strokeWidth=".035" />
          <path stroke="#ff5ac8" strokeWidth=".07" strokeLinecap="round" opacity=".85" d={upTo(Math.max(1, Math.floor(w * 1.4))).map((i) => `M${0.45 + i * 0.6} ${h - 0.36}l.24-.3`).join('')} />
        </>
      )
    case 'chmury':
      // Bryła lodu z bąbelkami
      return (
        <>
          {body}
          <path fill="#fff" opacity=".6" d={`M.55.14h.4L.14 ${Math.min(h - 0.2, 1.1)}V.62zM1.15.14h.16L.14 ${Math.min(h - 0.12, 1.5)}v-.2z`} />
          {upTo(w * h).map((i) => (
            <circle key={i} cx={0.4 + (mix(seed + i, 3) / 97) * (w - 0.8)} cy={0.45 + (mix(seed + i, 7) / 97) * (h - 0.8)} r={0.06 + (i % 3) * 0.025} fill="none" stroke="#fff" strokeWidth=".05" />
          ))}
          <path fill="none" stroke="#5aaee8" strokeWidth=".09" strokeLinecap="round" opacity=".7" d={`M.3 ${h - 0.24}H${w - 0.26}V.5`} />
        </>
      )
    case 'pieklo':
      // Zwęglony głaz, w szczelinach żar
      return (
        <>
          {body}
          <path fill="none" stroke="#ff5a1c" strokeWidth=".16" strokeLinejoin="round" opacity=".45" d={upTo(w).map((x) => `M${x + 0.2} ${h - 0.12}l.22-.34-.1-.24.3-.2`).join('')} />
          <path fill="none" stroke="#ffd06a" strokeWidth=".06" strokeLinejoin="round" d={upTo(w).map((x) => `M${x + 0.2} ${h - 0.12}l.22-.34-.1-.24.3-.2`).join('')} />
          <path fill="none" stroke="#ff8a3a" strokeWidth=".1" strokeLinecap="round" d={`M.26.22H${w - 0.26}`} />
        </>
      )
  }
}

/** Zwisający brzeg mchu i piany. Zaczyna się i kończy na tej samej wysokości, więc kawałki pasują do siebie. */
const MOSS = `L0 .5${upTo(12).map((i) => `q.25 ${0.28 + (mix(i, 2) % 3) * 0.13}.5 0t.5 0`).join('')}`
const FOAM = `L0 .5${upTo(8).map((i) => `q.38 ${0.45 + (i % 3) * 0.22}.75 0t.75 0`).join('')}`
/** Podłoga na cały kawałek mapy naraz: 12 kratek w bok, zero to jej wierzch. */
const Podloga = memo(function Podloga({ style }: { style: Style }) {
  const base = <path fill="url(#kostka-floor)" d={`M-.02 0h12.04v${DEEP}h-12.04z`} />
  switch (style) {
    case 'zachod':
      return (
        <>
          {base}
          {[0.55, 1.75, 3, 4.3, 5.7, 7.2].map((y, row) => (
            <g key={y} opacity={1 - row * 0.12}>
              {row % 2 === 0 && <path fill="#ffb870" opacity=".13" d={`M-.02 ${y}h12.04v${1.2 + row * 0.05}h-12.04z`} />}
              <path stroke="#2c1030" strokeWidth=".09" opacity=".55" d={`M-.02 ${y + 1.2 + row * 0.05}h12.04`} />
              <path fill="none" stroke="#2c1030" strokeWidth=".06" strokeLinecap="round" opacity=".32" d={`M${0.5 + row} ${y + 0.45}h2.4q.5-.28 1 0t1 0h1.6M${8.3 - row * 0.7} ${y + 0.85}h3`} />
              <circle cx={[3, 9, 5, 10, 2, 7][row]} cy={y + 0.78} r=".14" fill="none" stroke="#2c1030" strokeWidth=".06" opacity=".35" />
            </g>
          ))}
          <path fill="#ffc56b" d="M-.02 0h12.04v.55h-12.04z" />
          <path fill="#fff0c4" d="M-.02.08h12.04v.12h-12.04z" />
          <path fill="#2c1030" opacity=".45" d="M-.02.55h12.04v.18h-12.04z" />
        </>
      )
    case 'piwnica':
      return (
        <>
          {base}
          {upTo(6).flatMap((row) =>
            upTo(6).map((i) => (
              <rect key={`${row}/${i}`} x={i * 2 + (row % 2 ? 1 : 0) - (row % 2 && i === 5 ? 0 : 0) + 0.08} y={0.62 + row * 1.15} width={row % 2 && i === 5 ? 0.92 : 1.84} height="1" rx=".28" fill={mix(i, row) % 2 ? '#7fd0a8' : '#0b2424'} opacity={0.1 + (mix(i, row) % 4) * 0.045} />
            )),
          )}
          <path fill="#7edb7f" d={`M-.02 0V.5${MOSS}V0z`} />
          <path fill="none" stroke="#17120e" strokeWidth=".09" d={`M0 .5${MOSS}`} />
          <path fill="#c8ffb8" d="M-.02.05h12.04v.14h-12.04z" />
        </>
      )
    case 'neon':
      return (
        <>
          {base}
          <path fill="url(#kostka-glow)" d="M-.02 0h12.04v3.2h-12.04z" />
          <path stroke="var(--edge)" strokeWidth=".05" opacity=".28" d={upTo(6).map((i) => `M${i * 2 + 1} 0v${DEEP}`).join('')} />
          <path stroke="var(--edge)" strokeWidth=".05" opacity=".28" d="M0 1.2h12M0 2.7h12M0 4.6h12M0 7h12" />
          <path fill="var(--edge)" opacity=".3" d="M-.02-.1h12.04v.5h-12.04z" />
          <path fill="var(--edge)" d="M-.02 0h12.04v.2h-12.04z" />
          <path fill="#fff" d="M-.02.05h12.04v.07h-12.04z" />
        </>
      )
    case 'chmury':
      return (
        <>
          {base}
          <path fill="#fff" opacity=".18" d="M1 9 5 .5h1.2l-4 8.5zM7 9l4-8.5h.5l-4 8.5z" />
          {upTo(9).map((i) => (
            <circle key={i} cx={0.7 + i * 1.3} cy={1.8 + (mix(i, 5) % 7) * 0.6} r={0.1 + (i % 3) * 0.07} fill="none" stroke="#fff" strokeWidth=".07" opacity=".7" />
          ))}
          <path fill="#fff" d={`M-.02 0V.5${FOAM}V0z`} />
          <path fill="none" stroke="#17120e" strokeWidth=".09" d={`M0 .5${FOAM}`} />
          <path fill="#cfeaff" d="M-.02.3h12.04v.09h-12.04z" />
        </>
      )
    case 'pieklo':
      return (
        <>
          {base}
          <path fill="#000" opacity=".22" d="M0 1.5 3 .9 4.5 2.6 2.5 4.4 0 3.6zM6 1l3.5.4L11 3 8.5 4.2 6 3zM3.5 5l3-1 2 1.8L6 7.5z" />
          <path fill="none" stroke="#ff4a1c" strokeWidth=".3" strokeLinejoin="round" opacity=".35" d="M0 3.6 2.5 4.4 4.5 2.6 6 3 8.5 4.2 11 3 12 3.6M4.5 2.6 3 .5M8.5 4.2 9.5.5M2.5 4.4 3.5 6.5" />
          <path fill="none" stroke="#ffb347" strokeWidth=".1" strokeLinejoin="round" d="M0 3.6 2.5 4.4 4.5 2.6 6 3 8.5 4.2 11 3 12 3.6M4.5 2.6 3 .5M8.5 4.2 9.5.5M2.5 4.4 3.5 6.5" />
          <path fill="#ff5a1c" d="M-.02 0h12.04v.34h-12.04z" />
          <path fill="#ffd06a" d="M-.02.05h12.04v.13h-12.04z" />
        </>
      )
  }
})

export const Kawalek = memo(function Kawalek({ track, index, handicap }: { track: Track; index: number; handicap: number }) {
  const from = index * CHUNK
  const cell = (x: number, y: number) => (from + x < 0 ? '.' : (track.cells[at(track, from + x)]![y] ?? '.'))
  const hole = (x: number) => cell(x, 0) === '_'
  const flipped = (x: number) => from + x >= 0 && track.flipped[at(track, from + x)]!
  const columns = upTo(CHUNK)
  const rows = upTo(TALL)
  const size = spikeSize(handicap)
  const { style } = track.map.look
  const roof = columns.filter(flipped)

  // Sąsiednie kratki `#` składają się w prostokąty. Rysuje je ten kawałek, w którym się zaczynają.
  const height = (x: number, y: number) => {
    if (cell(x, y) !== '#' || (y > 0 && cell(x, y - 1) === '#')) return 0
    let top = y
    while (cell(x, top) === '#') top++
    return top - y
  }
  const blocks = columns.flatMap((x) =>
    rows.flatMap((y) => {
      const h = height(x, y)
      if (!h || height(x - 1, y) === h) return []
      let w = 1
      while (height(x + w, y) === h) w++
      return [{ x, y, w, h }]
    }),
  )
  const pits = columns.flatMap((x) => {
    if (!hole(x) || (x > 0 && hole(x - 1))) return []
    let w = 1
    while (x + w < CHUNK && hole(x + w)) w++
    return [{ x, w, open: hole(x - 1), more: hole(x + w) }]
  })

  return (
    <svg className={css.chunk} viewBox={`0 ${-ROOF} ${CHUNK} ${ROOF + DEEP}`} aria-hidden="true">
      <Podloga style={style} />
      <path className={css.rim} d="M-.02 0h12.04" />
      {pits.map(({ x, w, open, more }) => (
        <g key={`dziura-${x}`}>
          <path fill="url(#kostka-pit)" d={`M${x - (open ? 0.03 : 0)}-.09h${w + (open ? 0.03 : 0) + (more ? 0.03 : 0)}V${DEEP}H${x - (open ? 0.03 : 0)}z`} />
          <path fill="#000" opacity=".25" d={`${open ? '' : `M${x} 0h.35v${DEEP}h-.35z`}${more ? '' : `M${x + w} 0h-.2v${DEEP}h.2z`}`} />
          <path className={css.rim} d={`${open ? '' : `M${x} 0v${DEEP}`}${more ? '' : `M${x + w} 0v${DEEP}`}`} />
        </g>
      ))}
      {roof.length > 0 && (
        <>
          <clipPath id={`kostka-sufit-${index}`}>
            <path d={`M${roof[0]!}-.2h${roof.length}V${DEEP}h${-roof.length}z`} />
          </clipPath>
          <g transform={`translate(0 ${-TALL}) scale(1 -1)`}>
            <g clipPath={`url(#kostka-sufit-${index})`}>
              <Podloga style={style} />
              <path className={css.rim} d="M-.02 0h12.04" />
            </g>
            {!flipped(roof[0]! - 1) && <path className={css.rim} d={`M${roof[0]!} 0v${DEEP}`} />}
            {!flipped(roof.at(-1)! + 1) && <path className={css.rim} d={`M${roof.at(-1)! + 1} 0v${DEEP}`} />}
          </g>
        </>
      )}
      {blocks.map(({ x, y, w, h }) => (
        <g key={`blok-${x}/${y}`} transform={`translate(${x} ${-y - h})`}>
          <Blok style={style} w={w} h={h} seed={from + x} />
        </g>
      ))}
      {columns.flatMap((x) =>
        rows.map((y) => {
          const kind = cell(x, y)
          const key = `${x}/${y}`
          if (kind === '^' || kind === 'v') return <Kolec key={key} x={x} y={y} hang={kind === 'v'} {...size} />
          if (kind === 'p') {
            // Sprężyna: wybija sama, więc strzałki nad nią tylko pokazują dokąd.
            return (
              <g key={key} transform={`translate(${x + 0.5} ${-y}) scale(1.2)`}>
                <path className={css.lift} d="M-.3-1.05 0-1.35.3-1.05M-.3-1.55 0-1.85.3-1.55" />
                <path fill="none" stroke="#17120e" strokeWidth=".24" strokeLinejoin="round" d="M-.26-.1.26-.2-.26-.32.26-.44" />
                <path fill="none" stroke="#fff" strokeWidth=".1" strokeLinejoin="round" d="M-.26-.1.26-.2-.26-.32.26-.44" />
                <rect className={css.pad} x="-.56" y="-.7" width="1.12" height=".28" rx=".12" />
                <path stroke="#fff" strokeWidth=".06" strokeLinecap="round" d="M-.4-.61H.2" />
                <rect x="-.46" y="-.12" width=".92" height=".14" rx=".05" fill="#2b2438" stroke="#17120e" strokeWidth=".06" />
              </g>
            )
          }
          if (kind === 'o') {
            // Kula: działa dopiero po stuknięciu, stąd napis i pierścień, który się na niej zaciska.
            return (
              <g key={key} transform={`translate(${x + 0.5} ${-y - 0.5})`}>
                <circle className={css.halo} r="1.05" />
                <circle className={css.orb} r=".46" />
                <path fill="none" stroke="#fff" strokeWidth=".08" strokeLinecap="round" d="M-.3-.1q.05-.14.17-.2" />
                <circle r=".15" fill="#17120e" />
                <g transform="translate(0 -1.55)">
                  <path fill="#fff" stroke="#17120e" strokeWidth=".1" strokeLinejoin="round" d="M-1.05-.4h2.1v.76H.2L0 .6-.2.36h-.85z" />
                  <text className={css.word} y=".2">
                    Stuknij!
                  </text>
                </g>
              </g>
            )
          }
          return null
        }),
      )}
    </svg>
  )
})

/** Piwo albo lawa w dziurze. Osobne warstwy, bo sam przesuw nie kosztuje telefonu rysowania od nowa. */
export const Woda = memo(function Woda({ width }: { width: number }) {
  const wide = width + 2
  const top = `M0 .35${upTo(wide).map(() => 'q.25-.32.5 0t.5 0').join('')}`
  return (
    <div className={css.water} aria-hidden="true">
      {[css.waveBack, css.waveFront].map((look, i) => (
        <svg key={look} className={look} style={{ width: `${(wide / width) * 100}%` }} viewBox={`0 0 ${wide} 8`}>
          <path fill="var(--liquid)" d={`${top}V8H0z`} />
          {i === 0 && <path fill="#fff" opacity=".5" d={`${top}V8H0z`} />}
          {i === 1 && <path fill="#000" opacity=".16" d={`M0 2.1${upTo(wide).map(() => 'q.25.2.5 0t.5 0').join('')}V8H0z`} />}
          {i === 1 && <path className={css.wave} d={top} />}
        </svg>
      ))}
      {upTo(Math.min(6, width + 1)).map((i) => (
        <i key={i} className={css.bubble} style={{ left: `${(mix(i, width) / 97) * 84 + 6}%`, '--size': `${1 + (i % 3) * 0.6}cqw`, animationDuration: `${1.5 + (i % 4) * 0.45}s`, animationDelay: `${-i * 0.7}s` } as CSSProperties} />
      ))}
    </div>
  )
})

const AIR: Record<Style, string> = { zachod: 'bubbles', piwnica: 'flies', neon: 'comets', chmury: 'foam', pieklo: 'embers' }
/** To, co unosi się w powietrzu: bąbelki, świetliki, spadające gwiazdy, piana albo iskry. */
export const Powietrze = memo(function Powietrze({ style }: { style: Style }) {
  return (
    <div className={`${css.floating} ${css[AIR[style]]}`} aria-hidden="true">
      {upTo(style === 'neon' ? 4 : 12).map((i) => (
        <i key={i} style={{ left: `${mix(i, 5)}%`, '--size': `${1 + (mix(i, 9) % 4) * 0.55}cqw`, '--high': `${15 + mix(i, 11) * 0.6}cqw`, animationDuration: `${4 + (mix(i, 4) % 5)}s`, animationDelay: `${-mix(i, 8) / 10}s` } as CSSProperties} />
      ))}
    </div>
  )
})

/** Brama odwracająca grawitację: wąski słup światła, a w nim małe strzałki płyną tam, dokąd zaraz polecisz. */
export const Brama = memo(function Brama({ up }: { up: boolean }) {
  const color = up ? '#ff4fa0' : '#21c8ff'
  return (
    <div className={css.gate}>
      <svg viewBox="0 0 1.2 8" className={css.gateArt} aria-hidden="true">
        <path fill={color} opacity=".45" d="M.1 0h1v8h-1z" />
      </svg>
      <div className={css.arrows}>
        <svg viewBox="0 0 1.2 9.6" className={up ? css.goUp : css.goDown} aria-hidden="true">
          <path
            fill="none"
            stroke="#fff"
            strokeWidth=".13"
            strokeLinecap="round"
            strokeLinejoin="round"
            d={upTo(6).map((i) => `M.38 ${i * 1.6 + (up ? 0.9 : 0.68)}l.22 ${up ? -0.22 : 0.22}.22 ${up ? 0.22 : -0.22}`).join('')}
          />
        </svg>
      </div>
      <svg viewBox="0 0 1.2 8" className={css.gateArt} aria-hidden="true">
        {[0.1, 1.1].map((x) => (
          <g key={x}>
            <path stroke="#17120e" strokeWidth=".2" d={`M${x} 0v8`} />
            <path stroke={color} strokeWidth=".1" d={`M${x} 0v8`} />
          </g>
        ))}
      </svg>
    </div>
  )
})

// Krajobrazy z barowych rzeczy. Każdy plan to jeden kształt w jednym przejściu kolorów, bez drobiazgów:
// przeszkody mają konturem i detalem wygrywać z tłem. Podstawa rzeczy jest w (x, 0).
const butelka = (x: number, w: number, h: number) =>
  `M${x - w / 2} 1V${-h * 0.5}q0 ${-h * 0.1} ${w * 0.32} ${-h * 0.2}V${-h}h${w * 0.36}V${-h * 0.7}q${w * 0.32} ${h * 0.1} ${w * 0.32} ${h * 0.2}V1z`
const kufel = (x: number, w: number, h: number) => {
  const [l, r] = [x - w * 0.42, x + w * 0.3]
  const ear = `M${r - 1} ${-h * 0.68}h${w * 0.18}q${w * 0.2} 0 ${w * 0.2} ${h * 0.2}v${h * 0.1}q0 ${h * 0.2} ${-w * 0.2} ${h * 0.2}H${r - 1}z`
  const hole = `M${r} ${-h * 0.56}V${-h * 0.3}h${w * 0.1}q${w * 0.09} 0 ${w * 0.09} ${-h * 0.1}v${-h * 0.06}q0 ${-h * 0.1} ${-w * 0.09} ${-h * 0.1}z`
  const foam = [0, 0.33, 0.67, 1].map((part, i) => { const size = w * (i % 3 ? 0.17 : 0.13); return `M${l + (r - l) * part - size} ${-h * 0.84}a${size} ${size} 0 0 1 ${size * 2} 0a${size} ${size} 0 0 1 ${-size * 2} 0z` }).join('')
  return `M${l} 1V${-h * 0.84}H${r}V1z${ear}${hole}${foam}`
}
const kieliszek = (x: number, w: number, h: number) => `M${x - w / 2} ${-h}h${w}L${x + w * 0.05} ${-h * 0.45}V${-h * 0.05}h${w * 0.24}V1h${-w * 0.58}V${-h * 0.05}h${w * 0.24}V${-h * 0.45}z`
const beczka = (x: number, w: number, h: number) => `M${x - w * 0.42} 1q${-w * 0.16} ${-h / 2} 0 ${-h}h${w * 0.84}q${w * 0.16} ${h / 2} 0 ${h}z`
const chmura = (x: number, y: number, s: number) =>
  `M${x - 20 * s} ${y}q${-7 * s} 0 ${-7 * s} ${-6 * s}t${8 * s} ${-6 * s}q${2 * s} ${-9 * s} ${12 * s} ${-8 * s} ${5 * s} ${-7 * s} ${14 * s} ${-3 * s} ${9 * s} 0 ${9 * s} ${8 * s} ${9 * s} ${-1 * s} ${9 * s} ${7 * s} 0 ${8 * s} ${-9 * s} ${8 * s}z`

/** Rysunek ma szerokość 200 i powtarza się bez szwu. Zero to linia podłogi, w górę idą liczby ujemne. */
const Scena = ({ id, children }: { id: string; children: ReactNode }) => (
  <svg className={css.scenery} viewBox="0 -125 300 125" aria-hidden="true">
    <g id={id}>{children}</g>
    <use href={`#${id}`} x="200" />
    <use href={`#${id}`} x="-200" />
  </svg>
)

type Depth = 'far' | 'mid' | 'close'
type Thing = (x: number, w: number, h: number) => string
const line = (things: [Thing, number, number, number][]) => things.map(([thing, x, w, h]) => thing(x, w, h)).join('')

const HILLS: Record<'zachod' | 'piwnica' | 'neon' | 'pieklo', Record<Depth, string>> = {
  // Miasto z butelek o zachodzie
  zachod: {
    far: line([[butelka, 12, 15, 52], [kufel, 34, 18, 34], [butelka, 56, 13, 66], [butelka, 74, 17, 46], [kieliszek, 97, 24, 40], [butelka, 118, 14, 60], [kufel, 140, 20, 38], [butelka, 162, 16, 70], [butelka, 183, 14, 48]]),
    mid: line([[kufel, 18, 24, 30], [butelka, 48, 18, 50], [butelka, 92, 20, 40], [kieliszek, 122, 26, 34], [butelka, 152, 18, 54], [kufel, 184, 22, 27]]),
    close: line([[butelka, 28, 22, 34], [kufel, 74, 26, 21], [butelka, 128, 22, 38], [kieliszek, 172, 28, 25]]) + 'M0-7H200V1H0z',
  },
  // Góry beczek w jaskini
  piwnica: {
    far: line([[beczka, 14, 26, 30], [beczka, 42, 26, 30], [beczka, 28, 26, 58], [beczka, 78, 30, 34], [beczka, 112, 26, 30], [beczka, 140, 26, 30], [beczka, 126, 26, 58], [beczka, 174, 32, 38]]),
    mid: line([[beczka, 20, 32, 24], [beczka, 66, 28, 42], [beczka, 96, 28, 22], [beczka, 148, 34, 28], [beczka, 180, 26, 46]]),
    close: line([[beczka, 44, 34, 18], [beczka, 120, 30, 26], [beczka, 150, 30, 14]]) + 'M0-5H200V1H0z',
  },
  // Góry z kieliszków
  neon: {
    far: 'M0 1V-20L22-52 44-20 60-38 78-14 104-62 130-18 150-44 172-16 186-32 200-20V1z',
    mid: line([[kieliszek, 20, 34, 40], [kieliszek, 64, 26, 28], [kieliszek, 108, 38, 46], [kieliszek, 156, 30, 34], [butelka, 184, 14, 44]]),
    close: line([[kieliszek, 42, 30, 22], [kufel, 88, 24, 18], [kieliszek, 136, 34, 26], [butelka, 176, 18, 30]]) + 'M0-5H200V1H0z',
  },
  // Kominy i wieże nad żarem
  pieklo: {
    far: 'M0 1V-26L10-44 18-30 26-74 34-32 48-50 58-24 74-60 82-28 96-40 108-82 118-30 134-46 146-26 160-68 168-32 184-48 200-26V1z',
    mid: line([[butelka, 16, 18, 56], [beczka, 48, 26, 30], [butelka, 84, 16, 66], [kufel, 120, 26, 34], [butelka, 154, 20, 48], [beczka, 184, 24, 26]]),
    close: 'M0 1V-8L12-20 20-9 36-28 46-10 66-16 78-7 98-30 108-10 126-18 140-8 158-26 170-9 186-17 200-8V1z',
  },
}

/** Jeden z trzech planów tła. Im dalszy, tym jaśniejszy i wolniejszy. */
export const Plan = memo(function Plan({ style, depth }: { style: Style; depth: Depth }) {
  const fill = `url(#kostka-${depth})`
  if (style === 'chmury') {
    // Obłoki piany, a między nimi kufle lecące do góry dnem.
    return (
      <Scena id={`kostka-${depth}-plan`}>
        {depth === 'far' && <path fill={fill} opacity=".75" d={[[20, -88, 0.8], [90, -70, 0.7], [150, -98, 0.9], [60, -40, 0.6], [178, -48, 0.7]].map(([x, y, s]) => chmura(x!, y!, s!)).join('')} />}
        {depth === 'mid' &&
          [[34, -66, 1], [104, -88, 0.8], [168, -60, 1.1]].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path fill="#6fb2ec" d="M-9-14H9V8H-9z" />
              <path fill="#ffc64d" d="M-6.5-14h13V4h-13z" />
              <path fill="none" stroke="#6fb2ec" strokeWidth="3" d="M9-9h4q4 0 4 4v4q0 4-4 4H9" />
              <path fill="#fff" d="M-11 6q-4 0-4 4t5 4q1 6 7 5 5 4 9 0 7 1 7-5 4-1 3-5t-6-3z" />
            </g>
          ))}
        {depth === 'close' && <path fill={fill} d={[[18, 3, 1.2], [70, 4, 0.9], [118, 3, 1.3], [170, 4, 1]].map(([x, y, s]) => chmura(x!, y!, s!)).join('')} />}
      </Scena>
    )
  }
  return (
    <Scena id={`kostka-${depth}-plan`}>
      <path fill={fill} d={HILLS[style][depth]} />
      {style === 'neon' && depth === 'far' && <path fill="none" stroke="#ffb0e4" strokeWidth=".8" strokeLinejoin="round" d="M0-20 22-52 44-20 60-38 78-14 104-62 130-18 150-44 172-16 186-32 200-20" />}
      {style === 'piwnica' && depth !== 'mid' && (
        // Stalaktyty z sufitu
        <path fill={fill} d={depth === 'far' ? 'M0-125H200V-96L190-84 178-100 160-72 146-98 128-86 112-104 92-68 78-98 60-88 44-104 26-76 12-98 0-96z' : 'M0-125H200V-108L184-94 166-110 140-88 122-112 96-100 74-112 50-84 32-110 14-98 0-108z'} />
      )}
    </Scena>
  )
})

/** Niebo stoi w miejscu: jedno duże źródło światła na każdej mapie. */
export const Niebo = memo(function Niebo({ style }: { style: Style }) {
  const stars = (color: string, many: number) =>
    upTo(many).map((i) => <circle key={i} cx={(Math.sin(i * 12.9 + 4) * 437.5 + 900) % 100} cy={-58 - ((Math.sin(i * 7.3 + 1) * 911.3 + 1200) % 64)} r={0.4 + (i % 3) * 0.25} fill={color} opacity={0.5 + (i % 2) * 0.4} />)
  return (
    <svg className={css.scenery} viewBox="0 -125 100 125" aria-hidden="true">
      {style === 'zachod' && (
        <>
          <circle cx="66" cy="-36" r="38" fill="#fff0a8" opacity=".18" />
          <circle cx="66" cy="-36" r="30" fill="#fff0a8" opacity=".28" />
          <circle cx="66" cy="-36" r="22" fill="#fff6cf" />
        </>
      )}
      {style === 'piwnica' && (
        <>
          <path fill="#eaffb0" opacity=".16" d="M52-125h16l34 125H30z" />
          <path fill="#eaffb0" opacity=".14" d="M20-125h8L38 0H2z" />
          {stars('#eaffb0', 12)}
        </>
      )}
      {style === 'neon' && (
        <>
          {stars('#fff', 26)}
          <linearGradient id="kostka-slonce" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ffe45c" />
            <stop offset="1" stopColor="#ff3f9c" />
          </linearGradient>
          <circle cx="58" cy="-44" r="34" fill="#ff5ab8" opacity=".25" />
          <path
            fill="url(#kostka-slonce)"
            d="M30-46a28 28 0 0 1 56 0zM30.2-43.5h55.6l-.6 4H30.8zM31.8-36.5h52.4l-1.5 3.5H33.3zM35-29.5h46l-2.5 3H37.5zM40.5-23h35l-4 2.5h-27z"
          />
        </>
      )}
      {style === 'chmury' && (
        <>
          <circle cx="74" cy="-82" r="24" fill="#fff6cf" opacity=".4" />
          <circle cx="74" cy="-82" r="15" fill="#fffbe6" />
        </>
      )}
      {style === 'pieklo' && (
        <>
          <circle cx="60" cy="-46" r="40" fill="#ffb542" opacity=".16" />
          <circle cx="60" cy="-46" r="31" fill="#ffb542" opacity=".25" />
          <circle cx="60" cy="-46" r="22" fill="#ffe08a" />
          {stars('#ff9a3a', 18)}
        </>
      )}
    </svg>
  )
})
