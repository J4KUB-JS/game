import { useEffect, useRef, useState } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import {
  FULL,
  FRENZY,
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
import { Bubble, Obstacle } from './Przeszkoda.tsx'
import { sound, unlock } from './sound.ts'
import { COUNTER, HALL, Lada, Tlo } from './Tlo.tsx'
import css from './odlot.module.css'

/** Tu na ekranie leci moja postać. */
const MINE_AT = 17

/** Reszta z dzielenia, która jest dodatnia także tuż po starcie, gdy kamera stoi przed zerem. */
const wrap = (x: number, size: number) => ((x % size) + size) % size

/** Osiem ramion za postacią w szale. */
const RAYS = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * 2 * Math.PI
  const radius = i % 2 ? 31 : 47
  return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`
}).join(' ')

/** Świat ma 100 jednostek wysokości, więc jednostka trasy to dokładnie 1cqh. */
const at = (x: number, y: number) => `translate(${x}cqh, ${y}cqh)`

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

  const camera = useRef<HTMLDivElement>(null)
  const hall = useRef<HTMLDivElement>(null)
  const counter = useRef<HTMLDivElement>(null)
  const gates = useRef(new Map<number, HTMLDivElement>())
  const dolls = useRef(new Map<string, HTMLDivElement>())
  const marks = useRef(new Map<string, HTMLLIElement>())
  const puffs = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState<{ n: number; text: string; ton: Ton; big: boolean } | null>(null)
  const [smashed, setSmashed] = useState<number[]>([])
  const [hud, setHud] = useState<Hud>({
    gate: 0, bubble: 0, place: 1, metres: 0, meter: 0, seconds: PLAY_MS / 1000, mood: 'ok', waiting: true, frenzy: false,
  })
  const shown = useRef(hud)
  const say = (text: string, ton: Ton, big = false) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, ton, big }))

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
      if (camera.current) camera.current.style.transform = at(-left, 0)
      if (hall.current) hall.current.style.transform = at(-wrap(left * 0.35, HALL), 0)
      if (counter.current) counter.current.style.transform = at(-wrap(left, COUNTER), 0)
      for (const [i, element] of gates.current) {
        const gate = course.gates[i]!
        element.style.transform = at(gate.x, gateY(gate, step))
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
        doll.style.transform = `${at(MINE_AT + dx, y)} rotate(${lean}deg)`
        doll.classList.toggle(css.frenzy!, frenzied(runner))
        doll.classList.toggle(css.safe!, !frenzied(runner) && !stunned(runner) && runner.step < runner.safeUntil)
      }

      // Kto prowadzi: na pasku odległości są prawdziwe, a skala rośnie z rozrzutem.
      const xs = all.map(({ x }) => x)
      const low = Math.min(...xs)
      const range = Math.max(120, Math.max(...xs) - low)
      for (const runner of all) {
        const mark = marks.current.get(runner.id)
        if (mark) mark.style.left = `${11 + ((runner.x - low) / range) * 78}%`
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
      say(['Bach!', 'Auć!', 'Brzdęk!'][now.crashes % 3]!, 'bad', true)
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
      say('SZAŁ!', 'ok', true)
      sound.frenzy()
      navigator.vibrate?.([30, 30, 60])
    } else if (now.grabs > before.grabs) {
      say('Bąbelek +2', 'ok')
      sound.grab()
    } else if (now.perfects > before.perfects) {
      say('Idealnie!', 'good')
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
    say('Ostatnia prosta!', 'ok')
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

  const rank = (team: number) => 1 + teams.filter((other) => total(other) > total(team)).length

  return (
    <div className={css.game} onPointerDown={flap} onPointerUp={unlock} onPointerCancel={unlock} data-testid="odlot">
      <div ref={screen} className={css.scene}>
        <div className={css.world}>
          <div ref={hall} className={css.hall}>
            <Tlo />
          </div>
          <div className={`${css.glow} ${css.sunset} ${rush ? css.on : ''}`} />
          <div className={`${css.glow} ${css.wild} ${hud.frenzy && !over ? css.on : ''}`} />
          {rush && (
            <p key={hud.seconds} className={css.seconds} aria-label="Sekundy do końca">
              {hud.seconds}
            </p>
          )}
          <div ref={camera} className={css.camera} style={{ transform: at(MINE_AT, 0) }}>
            {visible.map(({ gate, i }) => (
              <div
                key={i}
                ref={(element) => {
                  if (element) gates.current.set(i, element)
                  else gates.current.delete(i)
                }}
                className={css.gate}
                style={{ transform: at(gate.x, gate.y) }}
              >
                <Obstacle gap={gapOf(gate, handicap)} broken={smashed.includes(i)} />
              </div>
            ))}
            {course.bubbles.slice(hud.bubble, hud.bubble + 3).map(({ x, y }) => (
              <div key={x} className={css.spot} style={{ transform: at(x, y) }}>
                <Bubble />
              </div>
            ))}
          </div>
          <div ref={counter} className={css.counter}>
            <Lada />
          </div>
        </div>

        <Tabliczka label={over ? 'Koniec' : `${place}. miejsce`}>
          <span data-testid="odlot-metres">{over ? total(me.team) : hud.metres} m</span>
        </Tabliczka>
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
        <div className={`${css.frenzyBox} ${hud.waiting || over ? css.away : ''}`}>
          <span>Szał</span>
          <div className={css.meter} data-testid="odlot-meter" data-meter={hud.meter}>
            <i style={{ transform: `scaleX(${hud.meter / FULL})` }} />
          </div>
        </div>

        {/* Postacie lecą przed tabliczkami, więc nic ich nie zasłania. */}
        <div className={`${css.world} ${css.flyers}`}>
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
                style={{ transform: at(MINE_AT, 45) }}
              >
                {self && (
                  <div ref={puffs} className={css.puffs}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <i key={i} />
                    ))}
                  </div>
                )}
                <div className={css.body}>
                  <svg className={css.rays} viewBox="-50 -50 100 100" aria-hidden="true">
                    <polygon points={RAYS} />
                  </svg>
                  <Postac bg={player.bg} ink={player.ink} mood={mood} />
                </div>
              </div>
            )
          })}
        </div>

        {hud.waiting && !over && (
          <div data-testid="odlot-go">
            <Podpowiedz>Stukaj!</Podpowiedz>
          </div>
        )}
        {note && !over && (
          <div key={note.n} className={note.big ? css.bigNote : `${css.smallNote} ${note.text.length > 9 ? css.long : ''}`} data-testid="odlot-note">
            <Okrzyk ton={note.ton} znika>
              {note.text}
            </Okrzyk>
          </div>
        )}
        {over && (
          <>
            <div className={css.ending} data-testid="odlot-title">
              <Okrzyk ton={place === 1 ? 'good' : 'ok'}>{place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`}</Okrzyk>
            </div>
            <ol className={css.podium} data-testid="odlot-podium">
              {players
                .map((player) => ({ player, far: total(player.team) }))
                .sort((a, b) => b.far - a.far || Number(b.player.id === me.id) - Number(a.player.id === me.id))
                .slice(0, partner ? 2 : 3)
                .map(({ player, far }) => (
                  <li key={player.id}>
                    <div className={css.winner}>
                      <Postac bg={player.bg} ink={player.ink} mood="happy" />
                    </div>
                    <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                      {player.id === me.id ? 'Ty' : player.name}
                    </Imie>
                    <div className={css.step} data-rank={rank(player.team)}>
                      <b>{rank(player.team)}</b>
                      <span>{far} m</span>
                    </div>
                  </li>
                ))}
            </ol>
          </>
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
  )
}
