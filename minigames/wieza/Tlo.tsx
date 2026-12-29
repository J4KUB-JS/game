import { memo } from 'react'
import css from './wieza.module.css'

const GLASS = ['#1f9d63', '#d6417f', '#2fb8b0', '#e0ab22', '#b93220', '#7a5be0']
/** Rysunek jest szerszy od telefonu, żeby na dużym ekranie nie było widać jego końca. */
const LEFT = -900
const WIDE = 2160
const count = (n: number) => Array.from({ length: n }, (_, i) => i)
const across = (step: number) => count(Math.ceil(WIDE / step)).map((i) => LEFT + i * step)

/** Półka z butelkami, szklankami i beczułkami. */
const Shelf = ({ y, shift }: { y: number; shift: number }) => (
  <g>
    {across(40).map((x, i) => {
      const kind = (i * 3 + shift) % 7
      const fill = GLASS[(i * 5 + shift) % GLASS.length]
      return (
        <g key={x} transform={`translate(${x + 20} ${y})`}>
          {kind === 2 ? (
            <>
              <path fill="#b9cbe6" opacity="0.75" d="M-13-30h26l-4 30H-9z" />
              <path fill="var(--beer-dark)" d="M-11.5-19h23L9 0H-9z" />
            </>
          ) : kind === 5 ? (
            <>
              <rect fill="var(--wood-dark)" x="-16" y="-34" width="32" height="34" rx="9" />
              <path fill="var(--metal-dark)" d="M-16-26h32v5h-32zM-16-12h32v5h-32z" />
            </>
          ) : (
            <>
              <path fill={fill} d={`M-5 ${-48 - kind * 3}H5v${16 + kind * 2}c0 6 6 8 6 15V0h-22v-17c0-7 6-9 6-15z`} />
              <rect fill="#fff" opacity="0.5" x="-11" y="-17" width="22" height="9" />
            </>
          )}
          <path className={css.blik} d="M-6-8v-14" />
        </g>
      )
    })}
    <rect fill="var(--wood-dark)" x={LEFT} y={y} width={WIDE} height="12" />
    <rect fill="var(--wood)" x={LEFT} y={y} width={WIDE} height="4" />
    <path className={css.cienka} d={`M${LEFT} ${y}h${WIDE}M${LEFT} ${y + 12}h${WIDE}`} />
  </g>
)

/** Snop światła i lampa na kablu, wisi pod belką. */
const Lamp = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path fill="var(--light)" opacity="0.15" d="M-24 0h48l92 400h-232z" />
    <path className={css.kontur} d="M0-200V-32" />
    <ellipse fill="var(--light)" cy="1" rx="17" ry="11" stroke="var(--ink)" strokeWidth="3" />
    <path className={css.kontur} fill="var(--good)" d="M-34 0q2-32 34-34Q32-32 34 0z" />
    <path className={css.blik} d="M-21-9q3-11 13-14" />
  </g>
)

const HOUSES = [
  [0, 58, 96], [58, 44, 140], [102, 66, 78], [168, 50, 118], [218, 40, 164], [258, 62, 90], [320, 40, 128],
] as const

const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path fill="#5a63b4" d="M-62 0q-14-1-14-14t17-14q3-21 26-20 9-18 31-13 17 4 19 20 20-6 28 9 21-1 21 16T48 0z" />
    <path fill="#7780cb" d="M-59-14q3-9 14-7 4-19 22-17 10-15 26-11-13 5-15 19-17-4-24 9-11-3-23 7z" />
  </g>
)

/**
 * Wszystko za wieżą, od podłogi baru w górę: półki, belka z lampami, dach i nocne niebo nad miastem.
 * Zero jest na dole ekranu, w górę idą liczby ujemne. Rysunek stoi, w górę jedzie tylko cała warstwa.
 */
export const Tlo = memo(function Tlo() {
  return (
    <svg className={css.tlo} viewBox="0 -1700 360 1700" aria-hidden="true">
      {/* Niebo */}
      <rect fill="#1d2152" x={LEFT} y="-3000" width={WIDE} height="3000" />
      <rect fill="#262b69" x={LEFT} y="-1290" width={WIDE} height="700" />
      <rect fill="#353884" x={LEFT} y="-1130" width={WIDE} height="600" />
      <rect fill="#51489b" x={LEFT} y="-1010" width={WIDE} height="500" />
      {across(360).map((x) => (
        <g key={x} transform={`translate(${x + 180} 0)`}>
          {count(26).map((i) => (
            <circle key={i} fill="#fff4cf" opacity={i % 3 ? 0.55 : 0.95} cx={(i * 137) % 360} cy={-1080 - ((i * 211) % 900)} r={1.4 + (i % 3) * 0.7} />
          ))}
          {[[60, -1240], [250, -1460], [120, -1610]].map(([sx, sy]) => (
            <path key={sx} fill="#ffe9a8" d={`M${sx} ${sy! - 11}l3 8 8 3-8 3-3 8-3-8-8-3 8-3z`} />
          ))}
          <Cloud x={70} y={-1150} s={0.9} />
          <Cloud x={312} y={-1395} />
          <Cloud x={40} y={-1520} s={0.7} />
        </g>
      ))}
      <g transform="translate(286 -1240)">
        <circle fill="#ffe9a8" opacity="0.13" r="68" />
        <circle fill="#ffe9a8" stroke="var(--ink)" strokeWidth="4" r="42" />
        <path fill="#e9c66c" d="M20-37a42 42 0 0 1-32 76A50 50 0 0 0 20-37z" />
        <circle fill="#e9c66c" cx="-15" cy="-12" r="7" />
        <circle fill="#e9c66c" cx="-7" cy="14" r="4.5" />
      </g>

      {/* Miasto */}
      {across(360).map((x) => (
        <g key={x} transform={`translate(${x + 180} -850)`}>
          {HOUSES.map(([hx, w, h], i) => (
            <g key={hx}>
              <path fill={i % 2 ? '#2a2763' : '#322d72'} d={i % 3 === 1 ? `M${hx} 0v${-h}l${w / 2}-22 ${w / 2} 22V0z` : `M${hx} 0v${-h}h${w}V0z`} />
              {count(Math.floor(h / 24)).flatMap((row) =>
                [0.22, 0.6].map((part, col) => (
                  <rect
                    key={`${row}${col}`}
                    fill={(row * 3 + col * 2 + i) % 4 ? '#ffc65a' : '#45408c'}
                    x={hx + w * part}
                    y={-h + 9 + row * 24}
                    width="8"
                    height="11"
                  />
                )),
              )}
            </g>
          ))}
        </g>
      ))}

      {/* Dach: komin z dymem, kot i dachówki */}
      <g className={css.obrys}>
        <rect fill="#b4553f" x="270" y="-930" width="52" height="90" />
        <path fill="#8b3c2e" stroke="none" d="M304-927h15v80h-15z" />
        <path strokeWidth="3" fill="none" d="M270-896h52M270-874h52M290-930v34M306-896v22" />
        <rect fill="var(--metal)" x="263" y="-944" width="66" height="17" rx="4" />
      </g>
      <g transform="translate(66 -858)">
        <path fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" d="M20-6q26 4 20-20-3-9 5-12" />
        <path fill="var(--ink)" d="M-22 0q-5-30 9-38l-6-9q-4-9-2-23l10 7h12l10-7q3 14-2 23l-6 8Q24-28 24 0z" />
        <circle fill="var(--bg)" cx="-12" cy="-51" r="3.5" />
        <circle fill="var(--bg)" cx="2" cy="-51" r="3.5" />
      </g>
      <rect fill="#8b2f3f" x={LEFT} y="-850" width={WIDE} height="150" />
      {[0, 1, 2, 3, 4].map((row) =>
        across(36).map((x, i) => (
          <path
            key={`${row}${x}`}
            className={css.dachowka}
            fill={(i + row * 2) % 5 ? (row % 2 ? '#a83a48' : '#b64552') : '#c9606a'}
            d={`M${x + (row % 2) * 18} ${-722 - row * 30}h36v18a18 16 0 0 1-36 0z`}
          />
        )),
      ).reverse()}
      <rect className={css.obrys} fill="#c9606a" x={LEFT} y="-860" width={WIDE} height="18" />
      <path stroke="#e58e92" strokeWidth="4" d={`M${LEFT}-854h${WIDE}`} />
      <rect className={css.obrys} fill="var(--metal-dark)" x={LEFT} y="-700" width={WIDE} height="16" />
      <path stroke="var(--metal)" strokeWidth="4" d={`M${LEFT}-695h${WIDE}`} />

      {/* Ściana baru */}
      <rect fill="var(--wall)" x={LEFT} y="-684" width={WIDE} height="800" />
      {across(80).map((x) => (
        <rect key={x} fill="var(--wall-dark)" x={x + 20} y="-684" width="40" height="800" />
      ))}
      {across(90).map((x, i) => (
        <g key={x}>
          <rect fill="#2a1647" stroke="var(--ink)" strokeWidth="3" x={x} y="-165" width="90" height="220" />
          <rect fill="none" stroke="var(--wall-dark)" strokeWidth="5" x={x + 12} y="-153" width="66" height="200" />
          <circle fill="var(--bg)" cx={i % 2 ? x + 20 : x + 70} cy="-104" r="4" />
        </g>
      ))}
      <Shelf y={-177} shift={1} />
      <Shelf y={-292} shift={4} />
      <Shelf y={-407} shift={2} />

      {/* Belki pod sufitem i lampy */}
      {across(180).map((x) => (
        <g key={x}>
          <path className={css.obrys} fill="var(--wood-dark)" d={`M${x - 9}-600v-40h18v40l46-44h26l-62 62v24h-20v-24l-62-62h26z`} />
          <Lamp x={x + 90} y={-500} />
        </g>
      ))}
      <rect className={css.obrys} fill="var(--wood)" x={LEFT} y="-684" width={WIDE} height="44" />
      <path stroke="#eab274" strokeWidth="5" d={`M${LEFT}-676h${WIDE}`} />
      <path stroke="var(--wood-dark)" strokeWidth="9" d={`M${LEFT}-647h${WIDE}`} />
      <path className={css.sloj} d="M-60-662q50-7 96 0t90 1M190-660q60-7 120 0t90-2" />
    </svg>
  )
})

/** Lada, na której stoi wieża. Jedzie razem z nią. */
export const Lada = memo(function Lada() {
  return (
    <svg className={css.lada} viewBox="0 0 360 90" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect fill="var(--wood-dark)" x={LEFT} y="50" width={WIDE} height="400" />
      {across(74).map((x) => (
        <path key={x} stroke="var(--wood-deep)" strokeWidth="4" d={`M${x + 30} 54v400`} />
      ))}
      <rect className={css.obrys} fill="var(--wood)" x={LEFT} y="0" width={WIDE} height="50" />
      <path stroke="#eab274" strokeWidth="4" d={`M${LEFT} 8h${WIDE}`} />
      <path className={css.sloj} d="M-40 29q50-8 96 0t90 2M206 38q60-7 120-1t90-3M-10 42h60M300 20h48" />
      <rect fill="rgb(23 18 14 / 0.28)" x={LEFT} y="53" width={WIDE} height="11" />
      <ellipse fill="rgb(23 18 14 / 0.28)" cx="188" cy="21" rx="92" ry="9" />
    </svg>
  )
})

/** Skrzynka na linach: gracz jedzie w niej w górę obok wieży. */
export const Winda = memo(function Winda({ part }: { part: 'liny' | 'skrzynka' }) {
  return (
    <svg className={css.winda} viewBox="0 0 100 46" aria-hidden="true">
      {part === 'liny' ? (
        <>
          <path stroke="var(--ink)" strokeWidth="10" d="M8 10v-1500M92 10v-1500" />
          <path stroke="#e2bd84" strokeWidth="4" strokeDasharray="9 4" d="M8 10v-1500M92 10v-1500" />
        </>
      ) : (
        <g className={css.obrys}>
          <rect fill="var(--wood)" x="3" y="3" width="94" height="40" rx="4" />
          <path fill="var(--wood-dark)" stroke="none" d="M80 6h14v34H80zM6 31h88v9H6z" />
          <path strokeWidth="4" d="M4 23h92" />
          <path stroke="#eab274" strokeWidth="4" strokeLinecap="round" d="M10 10h60M10 29h40" />
          <path fill="var(--metal)" strokeWidth="4" d="M3 3h13v40H3zM84 3h13v40H84z" />
        </g>
      )}
    </svg>
  )
})
