import { useEffect, useRef, useState } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import {
  FULL,
  FRENZY,
  HEIGHT,
  PLAY_MS,
  RUSH_MS,
  STEP_MS,
  advance,
  copy,
  courseOf,
  frenzied,
  gapOf,
  gateY,
  server,
  stunned,
  teamMetres,
  type Runner,
  type State,
} from './logic.ts'
import { Obstacle } from './Przeszkoda.tsx'
import { sound, unlock } from './sound.ts'
import css from './odlot.module.css'

/** Szerokość widoku w jednostkach świata. Na każdym telefonie widać tyle samo trasy. */
const WIDE = 62
/** Tu na ekranie leci moja postać. */
const MINE_AT = 17

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Hud {
  gate: number
  bubble: number
  place: number
  metres: number
  meter: number
  seconds: number
  mood: Mood
  waiting: boolean
  frenzy: boolean
}

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być, a trasa i tak jest znana z ziarna.
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const course = courseOf(difficulty, seed)
  const over = state.overAt !== null
  const latest = useRef(state)
  latest.current = state

  const offset = useRef<number | null>(null)
  useEffect(() => {
    if (!known) return
    const fresh = known.time - performance.now()
    const old = offset.current
    offset.current = old === null || Math.abs(fresh - old) > 300 ? fresh : old + (fresh - old) * 0.1
  }, [known?.time])

  useEffect(() => {
    if (handicap) send({ narrow: handicap })
  }, [])

  /** Moje stuknięcia. Telefon liczy lot sam, od ostatniego stanu z serwera. */
  const flaps = useRef<number[]>([])
  const own = useRef<Runner | null>(null)
  const from = useRef<State | null>(null)

  const camera = useRef<SVGGElement>(null)
  const hills = useRef<HTMLDivElement>(null)
  const gates = useRef(new Map<number, SVGGElement>())
  const dolls = useRef(new Map<string, HTMLDivElement>())
  const marks = useRef(new Map<string, HTMLLIElement>())
  const puffs = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState<{ n: number; text: string; look: string } | null>(null)
  const [smashed, setSmashed] = useState<number[]>([])
  const [hud, setHud] = useState<Hud>({
    gate: 0, bubble: 0, place: 1, metres: 0, meter: 0, seconds: PLAY_MS / 1000, mood: 'ok', waiting: true, frenzy: false,
  })
  const shown = useRef(hud)
  const say = (text: string, look: string) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  useEffect(() => {
    if (over) return
    const near = new Map<string, { dx: number; y: number }>()
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const state = latest.current
      const base = state.runners.find((runner) => runner.id === me.id)
      if (offset.current === null || !base) return
      const time = Math.max(0, Math.min(PLAY_MS, performance.now() + offset.current)) / STEP_MS
      // Zegar poprawia się po trochu, ale mój lot nigdy się nie cofa.
      const step = Math.max(own.current?.step ?? 0, Math.floor(time))
      const part = Math.max(0, Math.min(1, time - step))

      const before = own.current
      if (!before || from.current !== state) {
        from.current = state
        flaps.current = flaps.current.filter((flap) => flap >= base.step)
        own.current = advance(course, { ...base, narrow: handicap, flaps: [...flaps.current] }, step)
      } else own.current = advance(course, { ...before, flaps: [...flaps.current] }, step)
      const self = own.current
      if (before) react(before, self)

      // Między krokami położenie się przelicza, więc ruch jest płynny na każdym ekranie.
      const between = (runner: Runner) => {
        const ahead = advance(course, copy(runner), runner.step + 1)
        return Math.abs(ahead.x - runner.x) > 2 ? runner : { x: runner.x + (ahead.x - runner.x) * part, y: runner.y + (ahead.y - runner.y) * part }
      }
      const spot = between(self)
      const left = spot.x - MINE_AT
      camera.current?.setAttribute('transform', `translate(${-left} 0)`)
      if (hills.current) hills.current.style.transform = `translateX(${-((left * 0.35) % WIDE) * (100 / WIDE)}cqw)`
      for (const [i, element] of gates.current) {
        const gate = course.gates[i]!
        element.setAttribute('transform', `translate(${gate.x} ${gateY(gate, step)})`)
      }

      const all = state.runners.map((runner) => (runner.id === me.id ? self : advance(course, copy(runner), step)))
      for (const runner of all) {
        const doll = dolls.current.get(runner.id)
        if (!doll) continue
        let dx = 0
        let y = spot.y
        if (runner.id !== me.id) {
          // Rywal zmienia lot dopiero, gdy dojdzie jego stuknięcie, więc skok się wygładza.
          const real = between(runner)
          const old = near.get(runner.id) ?? { dx: real.x - spot.x, y: real.y }
          dx = old.dx + (real.x - spot.x - old.dx) * 0.2
          y = old.y + (real.y - old.y) * 0.35
          near.set(runner.id, { dx, y })
        }
        const lean = stunned(runner) ? 200 : runner.waiting ? 0 : Math.max(-22, Math.min(40, runner.v * 45))
        doll.style.transform = `translate(${((MINE_AT + dx) / WIDE) * 100}cqw, ${y}cqh) rotate(${lean}deg)`
        doll.classList.toggle(css.frenzy!, frenzied(runner))
        doll.classList.toggle(css.safe!, !frenzied(runner) && !stunned(runner) && runner.step < runner.safeUntil)
      }

      // Kto prowadzi: na pasku odległości są prawdziwe, a skala rośnie z rozrzutem.
      const xs = all.map(({ x }) => x)
      const low = Math.min(...xs)
      const range = Math.max(120, Math.max(...xs) - low)
      for (const runner of all) {
        const mark = marks.current.get(runner.id)
        if (mark) mark.style.left = `${((runner.x - low) / range) * 100}%`
      }

      const teams = [...new Set(all.map(({ team }) => team))]
      const total = teamMetres(all, me.team)
      const next: Hud = {
        gate: self.gate,
        bubble: self.bubble,
        place: 1 + teams.filter((team) => teamMetres(all, team) > total).length,
        metres: Math.floor(total / 10) * 10,
        meter: frenzied(self) ? Math.ceil(((self.frenzyUntil - self.step) / FRENZY) * FULL) : self.meter,
        seconds: Math.max(0, Math.ceil((PLAY_MS - time * STEP_MS) / 1000)),
        mood: stunned(self) ? 'hit' : frenzied(self) ? 'happy' : self.v > 0.75 ? 'scared' : 'ok',
        waiting: self.waiting,
        frenzy: frenzied(self),
      }
      const old = shown.current
      if ((Object.keys(next) as (keyof Hud)[]).some((key) => next[key] !== old[key])) {
        shown.current = next
        setHud(next)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  /** Dźwięki i napisy, gdy coś się właśnie stało z moim lotem. */
  function react(before: Runner, now: Runner) {
    if (now.crashes > before.crashes) {
      say(['Bach!', 'Auć!', 'Brzdęk!'][now.crashes % 3]!, 'bad')
      sound.crash()
      navigator.vibrate?.([80, 40, 80])
      if (!calm()) screen.current?.animate?.([0, 9, -8, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260)
      return
    }
    if (now.smashed > before.smashed) {
      setSmashed((old) => [...old.slice(-4), now.smashed])
      sound.smash()
      navigator.vibrate?.(35)
      if (!calm()) screen.current?.animate?.([0, 5, -4, 0].map((y) => ({ transform: `translateY(${y}px)` })), 160)
    }
    if (now.frenzyUntil > before.frenzyUntil) {
      say('SZAŁ!', 'gold')
      sound.frenzy()
      navigator.vibrate?.([30, 30, 60])
    } else if (now.grabs > before.grabs) {
      say('Bąbelek +2', 'cool')
      sound.grab()
    } else if (now.perfects > before.perfects) {
      say('Idealnie!', 'great')
      sound.perfect(now.meter)
      navigator.vibrate?.(15)
    } else if (now.gate > before.gate && !frenzied(now)) sound.pass(now.meter)
  }

  function flap() {
    unlock()
    const self = own.current
    if (over || !self || stunned(self) || flaps.current.includes(self.step)) return
    flaps.current.push(self.step)
    send({ flap: self.step })
    sound.flap()
    if (calm()) return
    const puff = puffs.current?.children[flaps.current.length % 5]
    puff?.animate?.(
      [
        { transform: 'translate(-50%, 0) scale(0.6)', opacity: 1 },
        { transform: `translate(-${120 + (self.step % 60)}%, 11cqh) scale(1.5)`, opacity: 0 },
      ],
      { duration: 420, easing: 'ease-out' },
    )
  }

  const rush = !over && hud.seconds <= RUSH_MS / 1000
  useEffect(() => {
    if (!rush) return
    say('Ostatnia prosta!', 'gold')
    sound.rush()
  }, [rush])
  useEffect(() => {
    if (!over && hud.seconds > 0 && hud.seconds <= 5) sound.tick()
  }, [hud.seconds])

  const total = (team: number) => teamMetres(state.runners, team)
  const teams = [...new Set(state.runners.map(({ team }) => team))]
  const place = over ? 1 + teams.filter((team) => total(team) > total(me.team)).length : hud.place
  useEffect(() => {
    if (!over) return
    if (place === 1) sound.win()
    else sound.lose()
  }, [over])

  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const visible = course.gates.map((gate, i) => ({ gate, i })).slice(Math.max(0, hud.gate - 1), hud.gate + 3)
  const best = Math.max(...teams.map(total))

  return (
    <div
      className={`${css.game} ${hud.frenzy && !over ? css.wild : rush ? css.rush : ''}`}
      onPointerDown={flap}
      onPointerUp={unlock}
      onPointerCancel={unlock}
      data-testid="odlot"
    >
      <div className={css.head}>
        <p key={place} className={css.title} data-testid="odlot-title">
          {over ? (place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`) : `${place}. miejsce`}
        </p>
        <p className={css.metres} data-testid="odlot-metres">
          {over ? total(me.team) : hud.metres} m
        </p>
        <p className={css.clock} aria-label="Sekundy do końca">
          {over ? 0 : hud.seconds}
        </p>
      </div>
      <ul className={css.track} aria-hidden="true">
        {players.map((player) => (
          <li
            key={player.id}
            ref={(element) => {
              if (element) marks.current.set(player.id, element)
              else marks.current.delete(player.id)
            }}
            className={player.id === me.id ? css.mine : player.team === me.team ? css.mate : ''}
          >
            <Postac bg={player.bg} ink={player.ink} />
          </li>
        ))}
      </ul>
      <div className={css.frame}>
        <div ref={screen} className={css.world}>
          <div ref={hills} className={css.back} />
          <svg className={css.layer} viewBox={`0 0 ${WIDE} ${HEIGHT}`} aria-hidden="true">
            <g ref={camera} transform={`translate(${MINE_AT} 0)`}>
              {visible.map(({ gate, i }) => (
                <g
                  key={i}
                  ref={(element) => {
                    if (element) gates.current.set(i, element)
                    else gates.current.delete(i)
                  }}
                  transform={`translate(${gate.x} ${gate.y})`}
                >
                  <Obstacle gap={gapOf(gate, handicap)} broken={smashed.includes(i)} />
                </g>
              ))}
              {course.bubbles.slice(hud.bubble, hud.bubble + 3).map(({ x, y }) => (
                <g key={x} transform={`translate(${x} ${y})`}>
                  <g className={css.bubble}>
                    <circle r="3.6" />
                    <path d="M-1.8-1.2q.6-1.2 1.8-1.4" />
                  </g>
                </g>
              ))}
            </g>
            <path className={css.spill} d={`M0 98.4${'q3.1-2.4 6.2 0'.repeat(10)}V101H0z`} />
          </svg>
          {players.map((player) => {
            const self = player.id === me.id
            const runner = state.runners.find((one) => one.id === player.id)!
            const mood = over ? (total(player.team) === best ? 'happy' : 'hit') : self ? hud.mood : stunned(runner) ? 'hit' : 'ok'
            return (
              <div
                key={player.id}
                ref={(element) => {
                  if (element) dolls.current.set(player.id, element)
                  else dolls.current.delete(player.id)
                }}
                className={`${css.doll} ${self ? css.self : player.team === me.team ? css.friend : ''}`}
                style={{ transform: `translate(${(MINE_AT / WIDE) * 100}cqw, 45cqh)` }}
              >
                {self && (
                  <div ref={puffs} className={css.puffs}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <i key={i} />
                    ))}
                  </div>
                )}
                <div className={css.body}>
                  <Postac bg={player.bg} ink={player.ink} mood={mood} />
                </div>
              </div>
            )
          })}
          {hud.waiting && !over && (
            <p className={css.go} data-testid="odlot-go">
              Stukaj!
            </p>
          )}
          {note && !over && (
            <p key={note.n} className={`${css.note} ${css[note.look]}`} data-testid="odlot-note">
              {note.text}
            </p>
          )}
          {over && (
            <ol className={css.podium} data-testid="odlot-podium">
              {players
                .map((player) => ({ player, far: total(player.team) }))
                .sort((a, b) => b.far - a.far || Number(b.player.id === me.id) - Number(a.player.id === me.id))
                .slice(0, partner ? 2 : 3)
                .map(({ player, far }) => (
                  <li key={player.id}>
                    <Postac bg={player.bg} ink={player.ink} mood="happy" />
                    <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                      {player.id === me.id ? 'Ty' : player.name}
                    </Imie>
                    <span>{far} m</span>
                  </li>
                ))}
            </ol>
          )}
          {over && place === 1 && (
            <div className={css.confetti}>
              {Array.from({ length: 36 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={css.foot}>
        <span>Szał</span>
        <div className={css.meter} data-testid="odlot-meter" data-meter={hud.meter}>
          <i style={{ transform: `scaleX(${hud.meter / FULL})` }} />
        </div>
      </div>
    </div>
  )
}
