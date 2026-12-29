import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, wstrzas } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { Bar } from './Bar.tsx'
import { GLASSES, OVERFLOW, level, miss, targets } from './logic.ts'
import css from './nalej.module.css'

const PAUSE_MS = 900
/** Dno kufla na rysunku i wysokość jednego milimetra. */
const BOTTOM = 446
const MM = 2.5
/** Do tylu milimetrów błędu gracz jest zadowolony. */
const NICE = 3

const heightOf = (mm: number) => BOTTOM - mm * MM

/** Obraz dla widzów: tyle wystarczy, żeby narysować cały ekran. Kreski wynikają z `seed`. */
interface Frame {
  misses: number[]
  poured: number
  phase: 'wait' | 'pour' | 'done'
}

export function View(props: ViewProps) {
  return props.frame === undefined ? <Gra {...props} /> : <Podglad {...props} />
}

function Gra({ me, difficulty, handicap, seed, finish, share }: ViewProps) {
  const [lines] = useState(() => targets(seed))
  const [misses, setMisses] = useState<number[]>([])
  const [poured, setPoured] = useState(0)
  const [phase, setPhase] = useState<Frame['phase']>('wait')
  const start = useRef(0)
  const finger = useRef<number | null>(null)

  const target = lines[phase === 'done' ? misses.length - 1 : misses.length]!

  function stop() {
    if (finger.current === null) return
    finger.current = null
    const amount = level(performance.now() - start.current, difficulty, handicap)
    setPoured(amount)
    setMisses([...misses, miss(amount, target)])
    setPhase('done')
  }

  useEffect(() => share?.({ misses, poured, phase } satisfies Frame), [misses, poured, phase])

  // Lanie: poziom liczymy z czasu trzymania, a nie z liczby klatek, więc każdy telefon leje tak samo.
  useEffect(() => {
    if (phase !== 'pour') return
    let frame = requestAnimationFrame(function draw() {
      const amount = level(performance.now() - start.current, difficulty, handicap)
      setPoured(amount)
      if (amount > 100) stop()
      else frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [phase])

  // Chwila na zobaczenie wyniku, potem następny kufel albo koniec.
  useEffect(() => {
    if (phase !== 'done') return
    const timer = setTimeout(() => {
      if (misses.length === GLASSES) return finish(-misses.reduce((a, b) => a + b, 0))
      setPoured(0)
      setPhase('wait')
    }, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [phase])

  function press(event: PointerEvent<HTMLDivElement>) {
    if (phase !== 'wait' || finger.current !== null) return
    finger.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = performance.now()
    setPhase('pour')
  }
  const release = (event: PointerEvent) => event.pointerId === finger.current && stop()

  return (
    <div className={css.game} onPointerDown={press} onPointerUp={release} onPointerCancel={release}>
      <Ekran me={me} lines={lines} misses={misses} poured={poured} phase={phase} />
    </div>
  )
}

/** W tyle ms widz dogania poziom piwa z ostatniego obrazu. */
const CATCH_UP_MS = 90

/** Ekran widza: rysuje cudzą grę, a między obrazami piwo rośnie płynnie. */
function Podglad({ me, seed, frame }: ViewProps) {
  const [lines] = useState(() => targets(seed))
  const { misses, poured, phase } = (frame as Frame | null) ?? { misses: [], poured: 0, phase: 'wait' }
  const [shown, setShown] = useState(poured)

  useEffect(() => {
    if (phase !== 'pour') return setShown(poured)
    let last = performance.now()
    let request = requestAnimationFrame(function draw(now) {
      const passed = Math.max(0, now - last)
      last = now
      setShown((level) => (level > poured ? poured : poured - (poured - level) * Math.exp(-passed / CATCH_UP_MS)))
      request = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(request)
  }, [poured, phase])

  return (
    <div className={css.game}>
      <Ekran me={me} lines={lines} misses={misses} poured={phase === 'pour' ? shown : poured} phase={phase} />
    </div>
  )
}

/** Cały rysunek gry, ten sam dla grającego i dla widza. */
function Ekran({ me, lines, misses, poured, phase }: Frame & Pick<ViewProps, 'me'> & { lines: number[] }) {
  const glass = phase === 'done' ? misses.length - 1 : misses.length
  const target = lines[glass]!
  const last = misses[misses.length - 1] ?? 0
  const done = phase === 'done'
  const spilled = done && poured > 100
  const mood: Mood = done ? (last <= NICE ? 'happy' : last > 12 ? 'hit' : 'ok') : phase === 'pour' ? (poured > 88 ? 'scared' : 'effort') : 'ok'

  return (
    <>
      {/* Tło na osobnej warstwie: ruch kufla nie każe rysować go od nowa. */}
      <svg className={`${css.scene} ${css.still}`} viewBox="0 0 360 584" preserveAspectRatio="xMidYMax meet">
        <Bar bg={me.bg} />
      </svg>
      <svg className={`${css.scene} ${done && last > 12 ? wstrzas : ''}`} viewBox="0 0 360 584" preserveAspectRatio="xMidYMax meet">
        <svg x="2" y="372" width="90" height="108" overflow="visible">
          <Postac bg={me.bg} ink={me.ink} mood={mood} />
        </svg>
        <Mug key={glass} poured={poured} target={target} pouring={phase === 'pour'} done={done} spilled={spilled} />
      </svg>
      <Tabliczka label={`${glass + 1} z ${GLASSES}`}>
        <span>{misses.reduce((a, b) => a + b, 0)} mm</span>
      </Tabliczka>
      <div data-testid="nalej-text">
        {phase === 'wait' && misses.length === 0 && <Podpowiedz>Przytrzymaj</Podpowiedz>}
        {phase === 'pour' && misses.length === 0 && <Podpowiedz>Puść na kresce!</Podpowiedz>}
        {done && (
          <Okrzyk ton={last <= NICE ? 'good' : last > 12 ? 'bad' : 'ok'}>
            {spilled ? 'Przelane!' : last === 0 ? 'Idealnie!' : `${last} mm`}
          </Okrzyk>
        )}
      </div>
    </>
  )
}

interface MugProps {
  poured: number
  target: number
  pouring: boolean
  done: boolean
  spilled: boolean
}

function Mug({ poured, target, pouring, done, spilled }: MugProps) {
  const inside = useId()
  const top = heightOf(Math.min(poured, 100))
  const line = heightOf(target)
  return (
    <g className={css.mug}>
      <clipPath id={inside}>
        <path d={`M106 0h148v${BOTTOM - 18}q0 18-18 18H124q-18 0-18-18z`} />
      </clipPath>
      <ellipse className={css.shadow} cx="200" cy="463" rx="116" ry="11" />
      {spilled && <path className={css.puddle} d="M70 474q-6-13 22-12 90-9 180 0 40-3 34 11 6 13-30 10-90 8-170 0-34 4-36-9z" />}

      {/* Ucho za szkłem */}
      <path className={css.handleInk} d="M258 246h26q30 0 30 32v74q0 34-32 34h-24" />
      <path className={css.handle} d="M258 246h26q30 0 30 32v74q0 34-32 34h-24" />

      <path className={css.back} d={`M106 196h148v${BOTTOM - 214}q0 18-18 18H124q-18 0-18-18z`} />
      <g clipPath={`url(#${inside})`}>
        {pouring && <Stream to={top} />}
        {poured > 0 && (
          <g transform={`translate(0 ${top})`}>
            <rect fill="var(--beer)" x="100" y="0" width="160" height="280" />
            <rect fill="var(--beer-dark)" x="226" y="0" width="34" height="280" />
            <g className={css.bubbles}>
              {[122, 143, 158, 176, 191, 207, 218, 134, 199].map((x, i) => (
                <circle key={x} cx={x} cy="262" r={2 + (i % 3)} style={{ animationDelay: `${-i * 0.31}s` }} />
              ))}
            </g>
            <path className={css.foam} d="M98 1v-9q6-9 16-5 6-9 18-4 9-7 19 0 10-8 21-1 11-7 21 1 9-7 19-1 11-5 17 3 14-6 33 7v9z" />
            <path className={css.surface} d="M100 1h160" />
          </g>
        )}
      </g>
      {pouring && <Stream to={Math.min(top, 192)} />}

      {/* Szkło */}
      <path className={css.wallGlass} d={`M108 200v${BOTTOM - 216}q0 18 20 18h104q20 0 20-18V200`} />
      <path className={css.ticks} d={[20, 40, 60, 80].map((mm) => `M112 ${heightOf(mm)}h14`).join('')} />
      <path className={css.glare} d="M121 214v172M121 402v14" />
      <path className={css.glass} d={`M101 194v${BOTTOM - 208}q0 24 24 24h110q24 0 24-24V194`} />
      <path className={css.rim} d="M96 194h18M246 194h18" />
      {spilled && (
        <path
          className={css.spill}
          d="M92 206q-8-22 14-22 6-17 28-11 12-15 32-5 18-13 33 1 20-9 29 8 32-6 36 16 8 9 3 24v62q-1 12-9 12t-9-12v-30q-1-9-8-9t-8-9q-60 8-122 0-1 9-6 10t-5 11v58q-1 11-8 11t-8-11z"
        />
      )}

      {/* Kreska leży na wszystkim, żeby piana jej nie zasłoniła */}
      <path className={css.lineEdge} d={`M100 ${line}h160`} />
      <path className={css.line} d={`M100 ${line}h160`} />
      <path className={css.pointer} d={`M99 ${line}l-20-11v22zM261 ${line}l20-11v22z`} />
      {done && !spilled && Math.abs(top - line) > 6 && <path className={css.gap} d={`M180 ${top}V${line}M168 ${top}h24`} />}
    </g>
  )
}

const Stream = ({ to }: { to: number }) => (
  <g>
    <path className={css.streamInk} d={`M180 134V${to}`} />
    <path className={css.stream} d={`M180 134V${to}`} />
    <path className={css.streamShine} d={`M177 136V${to}`} />
  </g>
)
