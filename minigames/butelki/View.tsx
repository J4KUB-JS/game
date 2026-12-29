import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import {
  CELLS,
  COLS,
  DIRECTIONS,
  FLOOD_RINGS,
  FLOOD_WARN_MS,
  FOAM_MS,
  LOSS,
  PLAY_MS,
  ROWS,
  SAFE_MS,
  STUN_MS,
  blast,
  canEnter,
  along,
  cellAt,
  floodAt,
  fuse,
  isStool,
  next,
  ringOf,
  server,
  stepMs,
  teamPoints,
  warning,
  xOf,
  yOf,
  type Move,
  type Power,
  type State,
} from './logic.ts'
import { Bottle, Crate, Floor, PowerIcon, Prize, SIZE, Splash } from './Rzeczy.tsx'
import { sound, unlock } from './sound.ts'
import css from './butelki.module.css'

/** Co tyle pikseli ruchu palca kierunek liczy się od nowa, więc skręt nie zależy od tego, skąd palec wyruszył. */
const TURN_PX = 11
/** Zmiana kierunku wymaga wyraźnego ruchu w bok, żeby drżenie palca nie skręcało. */
const CLEAR = 1.25
/** Krótszy dotyk to stuknięcie. Dłuższy bez ruchu zatrzymuje. */
const TAP_MS = 220
/** Kto puszcza palec w ruchu, biegnie dalej. Kto go najpierw zatrzymał, staje. */
const FLICK_MS = 90
/** Do tej części kroku skręt cofa na pole, z którego się wybiegło. Dalej tylko wtedy, gdy na następnym nie da się skręcić. */
const LATE_TURN = 0.45

type Direction = (typeof DIRECTIONS)[number]
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const same = (a: Direction | null, b: Direction | null) => !!a && !!b && a[0] === b[0] && a[1] === b[1]

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być, a plansza i tak jest znana z ziarna.
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const over = state.overAt !== null
  const [note, setNote] = useState<{ n: number; text: string; look: string } | null>(null)
  const [pending, setPending] = useState<{ cell: number; n: number } | null>(null)
  const [learned, setLearned] = useState({ run: false, drop: false })
  const latest = useRef(state)
  latest.current = state
  const dolls = useRef(new Map<string, HTMLDivElement>())
  const table = useRef<HTMLDivElement>(null)

  const say = (text: string, look: string) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  const offset = useRef<number | null>(null)
  const clock = () => (offset.current === null ? null : performance.now() + offset.current)
  useEffect(() => {
    if (!known) return
    const fresh = known.time - performance.now()
    const old = offset.current
    offset.current = old === null || Math.abs(fresh - old) > 300 ? fresh : old + (fresh - old) * 0.1
  }, [known?.time])

  // Własny bieg liczy telefon, więc postać rusza od razu. Serwer dostaje każdy krok z jego chwilą.
  const mine = state.runners.find((runner) => runner.id === me.id)
  const body = useRef<Move>(mine?.moves.at(-1) ?? { at: 0, ms: 0, from: 0, to: 0, skip: 0 })
  const local = useRef({ warp: 0, stunUntil: 0, safeUntil: 0, face: null as Direction | null, sideways: DIRECTIONS[1] as Direction })
  useEffect(() => {
    if (!mine || mine.warp === local.current.warp) return
    local.current.warp = mine.warp
    body.current = mine.moves.at(-1)!
  }, [mine?.warp])

  /** Dokąd chcę biec, albo null, gdy stoję. */
  const want = useRef<Direction | null>(null)
  const stick = useRef<{ id: number; x: number; y: number; at: number; movedAt: number | null } | null>(null)
  const knob = useRef<HTMLDivElement>(null)
  const ghost = useRef(-1)
  ghost.current = pending && !state.bottles.some((bottle) => bottle.cell === pending.cell) ? pending.cell : -1

  const heard = useRef(new Set<number>())
  useEffect(() => {
    if (over) return
    const friend = (id: string) => id !== me.id && players.find((player) => player.id === id)?.team === me.team
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = clock()
      if (now === null) return
      const state = latest.current
      const self = state.runners.find((runner) => runner.id === me.id)
      const own = local.current
      const stunned = now < Math.max(own.stunUntil, self?.stunUntil ?? 0)

      for (const foam of state.foams) {
        if (now < foam.at || heard.current.has(foam.id)) continue
        heard.current.add(foam.id)
        sound.boom(foam.owner === me.id)
        if (foam.owner === me.id && !calm()) {
          table.current?.animate?.([0, 5, -5, 3, 0].map((y) => ({ transform: `translateY(${y}px)` })), 220)
        }
      }

      if (self && !stunned) {
        // Palec przytrzymany w miejscu zatrzymuje bieg po machnięciu.
        const held = stick.current
        if (held && held.movedAt === null && performance.now() - held.at > TAP_MS) want.current = null
        const move = body.current
        const done = along(move, now)
        const ms = stepMs(self.boots, handicap)
        const go = (from: number, to: number, at: number, skip: number) => {
          body.current = { at, ms, from, to, skip }
          send({ to, ms, at, skip })
        }
        if (done >= 1) {
          const way = steer(state, move.to)
          if (way) {
            // Bez przerwy między polami, gdy biegnę dalej.
            const end = move.at + move.ms * (1 - move.skip)
            own.face = way
            go(move.to, next(move.to, way), now - end < 60 ? end : now, 0)
          } else own.face = null
        } else if (want.current && own.face) {
          // W pół kroku: zawrócenie działa od razu, a spóźniony skręt cofa na poprzednie pole.
          const way = want.current
          const back: Direction = [-own.face[0], -own.face[1]] as unknown as Direction
          const late =
            !same(way, own.face) && free(state, move.from, way) && (done < LATE_TURN || !free(state, move.to, way))
          if ((same(way, back) || late) && free(state, move.from)) {
            own.face = back
            go(move.to, move.from, now, 1 - done)
          }
        }
        // Oblanie telefon ocenia sam, więc reakcja jest od razu. Punkty liczy serwer.
        const cell = cellAt({ moves: [body.current] }, now)
        const wet = state.foams.some(
          (foam) => now >= foam.at && now < foam.at + FOAM_MS && foam.cells.includes(cell) && !friend(foam.owner),
        )
        if (wet && now >= Math.max(own.safeUntil, self.safeUntil)) {
          own.stunUntil = now + STUN_MS
          own.safeUntil = own.stunUntil + SAFE_MS
          body.current = { at: now, ms: 0, from: cell, to: cell, skip: 0 }
          sound.splashed()
          navigator.vibrate?.([80, 40, 80])
        }
      }

      const spots = state.runners.map((runner) => {
        const move = runner.id === me.id ? body.current : (runner.moves.findLast(({ at }) => at <= now) ?? runner.moves[0]!)
        const way = along(move, now)
        return {
          id: runner.id,
          x: xOf(move.from) + (xOf(move.to) - xOf(move.from)) * way,
          y: yOf(move.from) + (yOf(move.to) - yOf(move.from)) * way,
          dizzy: now < Math.max(runner.stunUntil, runner.id === me.id ? own.stunUntil : 0),
          safe: now < Math.max(runner.safeUntil, runner.id === me.id ? own.safeUntil : 0),
        }
      })
      const my = spots.find(({ id }) => id === me.id)
      for (const { id, x, y, dizzy, safe } of spots) {
        const doll = dolls.current.get(id)
        if (!doll) continue
        doll.style.transform = `translate(${((x + 0.5) / COLS) * 100}cqw, ${((y + 0.5) / ROWS) * 100}cqh)`
        doll.classList.toggle(css.dizzy!, dizzy)
        doll.classList.toggle(css.safe!, safe && !dizzy)
        // Kto stoi na mnie, robi się półprzezroczysty, żebym zawsze widział siebie.
        doll.classList.toggle(css.ghost!, !!my && id !== me.id && Math.abs(x - my.x) + Math.abs(y - my.y) < 0.6)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  /** Czy da się wejść na pole `cell` albo na jego sąsiada w kierunku `way`. */
  function free(state: State, cell: number, way?: Direction | null): boolean {
    const to = way ? next(cell, way) : cell
    return to !== ghost.current && canEnter(state, to)
  }

  /** W którą stronę teraz ruszyć z pola `cell`, albo null. */
  function steer(state: State, cell: number): Direction | null {
    const way = want.current
    if (!way) return null
    const own = local.current
    if (free(state, cell, way)) {
      own.sideways = way
      return way
    }
    // Na drodze jest stołek: obchodzę go bokiem i skręcam za rogiem, najchętniej w stronę, w którą już biegnę.
    const ahead = next(cell, way)
    if (ahead < 0 || !isStool(ahead)) return null
    const sides = DIRECTIONS.filter((side) => side[0] * way[0] + side[1] * way[1] === 0)
    const liked = own.face ?? own.sideways
    sides.sort((a, b) => Number(same(b, liked)) - Number(same(a, liked)))
    const open = sides.filter((side) => free(state, cell, side))
    return open.find((side) => free(state, next(cell, side), way)) ?? null
  }

  function putBottle() {
    const now = clock()
    const state = latest.current
    const self = state.runners.find((runner) => runner.id === me.id)
    if (now === null || over || !self || now < Math.max(local.current.stunUntil, self.stunUntil)) return
    const cell = cellAt({ moves: [body.current] }, now)
    const used = state.bottles.filter(({ owner }) => owner === me.id).length + (ghost.current >= 0 ? 1 : 0)
    if (used >= self.bottles || cell === ghost.current || !canEnter(state, cell)) return
    setPending((old) => ({ cell, n: (old?.n ?? 0) + 1 }))
    if (!learned.drop) setLearned((old) => ({ ...old, drop: true }))
    send({ drop: true, at: now })
    sound.drop()
    navigator.vibrate?.(15)
  }
  // Serwer mógł odrzucić butelkę, więc jej zapowiedź po chwili znika.
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setPending(null), 700)
    return () => clearTimeout(timer)
  }, [pending?.n])

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (over) return
    // Drugi palec stawia butelkę, gdy pierwszy biegnie.
    if (stick.current) return putBottle()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    stick.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now(), movedAt: null }
    showKnob(event, null)
  }
  function drag(event: PointerEvent) {
    const held = stick.current
    if (held?.id !== event.pointerId) return
    const dx = event.clientX - held.x
    const dy = event.clientY - held.y
    if (Math.hypot(dx, dy) < TURN_PX) return
    // Liczy się ostatni kawałek drogi palca, nie całe przeciągnięcie.
    held.x = event.clientX
    held.y = event.clientY
    held.movedAt = performance.now()
    if (!learned.run) setLearned((old) => ({ ...old, run: true }))
    const wide = Math.abs(dx) > Math.abs(dy)
    const clear = Math.max(Math.abs(dx), Math.abs(dy)) > Math.min(Math.abs(dx), Math.abs(dy)) * CLEAR
    if (clear || !want.current) {
      want.current = wide ? (dx > 0 ? DIRECTIONS[1] : DIRECTIONS[3]) : dy > 0 ? DIRECTIONS[2] : DIRECTIONS[0]
    }
    showKnob(event, want.current)
  }
  function release(event: PointerEvent) {
    unlock()
    const held = stick.current
    if (held?.id !== event.pointerId) return
    stick.current = null
    if (knob.current) knob.current.style.opacity = '0'
    const now = performance.now()
    if (event.type === 'pointercancel') want.current = null
    else if (held.movedAt === null) {
      if (now - held.at < TAP_MS) putBottle()
    } else if (now - held.movedAt > FLICK_MS) want.current = null
  }
  /** Strzałka pod palcem pokazuje, jaki kierunek gra odczytała. */
  function showKnob({ clientX, clientY }: PointerEvent, way: Direction | null) {
    const element = knob.current
    const area = element?.parentElement?.getBoundingClientRect()
    if (!element || !area) return
    element.style.opacity = '1'
    element.style.transform = `translate(${clientX - area.left}px, ${clientY - area.top}px) rotate(${way ? (Math.atan2(way[1], way[0]) * 180) / Math.PI : 0}deg)`
    element.classList.toggle(css.pointing!, !!way)
  }

  // Oblania i powódź z serwera: punkty i komunikaty.
  const seenEvent = useRef(0)
  const lastEvent = state.events.at(-1)?.n ?? 0
  useEffect(() => {
    const fresh = state.events.filter(({ n }) => n > seenEvent.current)
    seenEvent.current = lastEvent
    const nameOf = (id: string | null) => players.find((player) => player.id === id)?.name
    const struck = fresh.find(({ id }) => id === me.id)
    const scored = fresh.filter(({ by }) => by === me.id)
    if (struck) say(struck.by ? `${nameOf(struck.by)} Cię oblewa!` : struck.flood ? 'Zniosło Cię piwo!' : 'Własna butelka!', 'bad')
    else if (scored.length) say(scored.length > 1 ? `Oblani: ${scored.length}!` : `Mokro! ${nameOf(scored[0]!.id)}`, 'great')
    if (scored.length) {
      sound.scored()
      navigator.vibrate?.(30)
    }
  }, [lastEvent])

  const strength = mine ? mine.range + mine.bottles + mine.boots : 0
  const before = useRef(strength)
  useEffect(() => {
    if (strength > before.current) sound.power()
    before.current = strength
  }, [strength])
  useEffect(() => {
    if (state.rings > 0) sound.flood()
  }, [state.rings])

  const seconds = Math.max(0, Math.ceil((PLAY_MS - state.time) / 1000))
  const hurry = !over && seconds <= 5
  useEffect(() => {
    if (hurry && seconds > 0) sound.tick()
  }, [seconds])

  const teams = [...new Set(state.runners.map(({ team }) => team))].sort((a, b) => teamPoints(state.runners, b) - teamPoints(state.runners, a))
  const myPoints = teamPoints(state.runners, me.team)
  const place = 1 + teams.filter((team) => teamPoints(state.runners, team) > myPoints).length
  useEffect(() => {
    if (!over) return
    if (place === 1) sound.win()
    else sound.lose()
  }, [over])

  const flooding = state.rings < FLOOD_RINGS && state.time > floodAt(difficulty, state.rings) - FLOOD_WARN_MS
  const title = over ? (place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`) : flooding ? 'Uciekaj od brzegu!' : `${myPoints} pkt`
  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const colorOf = (id: string) => players.find((player) => player.id === id)?.bg ?? '#fff'
  // Tuż przed wybuchem świecą pola, na które poleci piana.
  const red = new Set(
    state.bottles.filter(({ boomAt }) => boomAt - state.time < warning(difficulty)).flatMap(({ cell, range }) => blast(state, cell, range)),
  )
  const cells = Array.from({ length: CELLS }, (_, cell) => cell)
  const used = state.bottles.filter(({ owner }) => owner === me.id).length + (ghost.current >= 0 ? 1 : 0)
  const spare = Math.max(0, (mine?.bottles ?? 1) - used)
  const box = (cell: number, look: string) => (
    <rect key={cell} x={xOf(cell) * SIZE} y={yOf(cell) * SIZE} width={SIZE} height={SIZE} className={look} />
  )
  const stats: [Power, number][] = [['piana', mine?.range ?? 2], ['buty', mine?.boots ?? 0]]

  return (
    <div
      className={`${css.game} ${hurry ? css.hurry : ''}`}
      onPointerDown={press}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      data-testid="butelki"
    >
      <div className={css.head}>
        <p key={title} className={css.title} data-testid="butelki-title">
          {title}
        </p>
        {partner && !over && !flooding && <p className={css.partner}>W parze: {partner.name}</p>}
        <p className={css.clock} aria-label="Sekundy do końca">
          {seconds}
        </p>
      </div>
      <ul className={css.race}>
        {players.map((player) => (
          <li key={player.id} className={player.id === me.id ? css.mine : player.team === me.team ? css.mate : ''}>
            <Postac bg={player.bg} ink={player.ink} />
            <span>{state.runners.find((runner) => runner.id === player.id)?.points ?? 0}</span>
          </li>
        ))}
      </ul>
      <div className={css.frame}>
        <div ref={table} className={css.table} data-testid="butelki-table">
          <svg className={css.layer} viewBox={`0 0 ${COLS * SIZE} ${ROWS * SIZE}`} aria-hidden="true">
            <Floor />
            {[...red].map((cell) => box(cell, css.red!))}
            {flooding && cells.filter((cell) => ringOf(cell) === state.rings).map((cell) => box(cell, css.soon!))}
            {state.powers.map(({ cell, kind }) => (
              <Prize key={cell} cell={cell} kind={kind} />
            ))}
            {state.crates.map((cell) => (
              <Crate key={cell} cell={cell} />
            ))}
            {ghost.current >= 0 && <Bottle key={`mine${ghost.current}`} cell={ghost.current} color={me.bg} fuse={fuse(difficulty)} />}
            {state.bottles.map(({ id, cell, owner }) => (
              <Bottle key={id} cell={cell} color={colorOf(owner)} fuse={fuse(difficulty)} />
            ))}
            {state.foams.map((foam) => (
              <Splash key={foam.id} cells={foam.cells} />
            ))}
            {cells.filter((cell) => ringOf(cell) < state.rings).map((cell) => box(cell, css.beer!))}
            <rect width={COLS * SIZE} height={ROWS * SIZE} rx="2" className={css.edge} />
          </svg>
          {players.map((player) => {
            const runner = state.runners.find((one) => one.id === player.id)
            if (!runner) return null
            const self = player.id === me.id
            const cell = runner.moves.at(-1)!.to
            const mood: Mood = over
              ? teamPoints(state.runners, player.team) === teamPoints(state.runners, teams[0]!) ? 'happy' : 'hit'
              : state.time < runner.stunUntil ? 'hit' : red.has(cell) ? 'scared' : 'ok'
            return (
              <div
                key={player.id}
                ref={(element) => {
                  if (element) dolls.current.set(player.id, element)
                  else dolls.current.delete(player.id)
                }}
                className={`${css.doll} ${self ? css.self : ''}`}
                style={{ transform: `translate(${((xOf(cell) + 0.5) / COLS) * 100}cqw, ${((yOf(cell) + 0.5) / ROWS) * 100}cqh)` }}
                data-testid={self ? 'butelki-me' : undefined}
                data-cell={cell}
              >
                {(self || player.team === me.team) && <i className={css.base} style={{ background: me.bg }} />}
                <div>
                  <Postac bg={player.bg} ink={player.ink} mood={mood} />
                </div>
                {self && <i className={css.pointer} />}
              </div>
            )
          })}
          {state.events.map((event) => (
            <b
              key={event.n}
              className={css.loss}
              style={{ left: `${((xOf(event.cell) + 0.5) / COLS) * 100}%`, top: `${(yOf(event.cell) / ROWS) * 100}%` } as CSSProperties}
            >
              -{LOSS}
            </b>
          ))}
          {note && !over && (
            <p key={note.n} className={`${css.note} ${css[note.look]}`} data-testid="butelki-note">
              {note.text}
            </p>
          )}
          {over && (
            <ol className={css.podium} data-testid="butelki-podium">
              {players
                .map((player) => ({ player, points: teamPoints(state.runners, player.team) }))
                .sort((a, b) => b.points - a.points || Number(b.player.id === me.id) - Number(a.player.id === me.id))
                .slice(0, partner ? 2 : 3)
                .map(({ player, points }) => (
                  <li key={player.id}>
                    <Postac bg={player.bg} ink={player.ink} mood="happy" />
                    <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                      {player.id === me.id ? 'Ty' : player.name}
                    </Imie>
                    <span>{points} pkt</span>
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
      <div ref={knob} className={css.knob} aria-hidden="true" />
      <div className={css.foot}>
        <div className={css.info}>
          {!learned.run ? (
            <p>Trzymaj palec i ciągnij, żeby biec</p>
          ) : !learned.drop ? (
            <p>Stuknij, żeby postawić butelkę</p>
          ) : (
            stats.map(([kind, count]) => (
              <span key={kind} className={css.stat}>
                <svg viewBox="-5 -5 10 10" aria-hidden="true">
                  <PowerIcon kind={kind} />
                </svg>
                {count}
              </span>
            ))
          )}
        </div>
        <button
          type="button"
          className={`${css.fire} ${spare ? '' : css.none}`}
          onPointerDown={(event) => {
            // Przycisk stawia butelkę i nie steruje biegiem.
            event.stopPropagation()
            unlock()
            putBottle()
          }}
          onPointerUp={unlock}
          data-testid="butelki-fire"
        >
          <svg viewBox="-5 -5 10 10" aria-hidden="true">
            <PowerIcon kind="butelka" />
          </svg>
          {spare}
        </button>
      </div>
    </div>
  )
}
