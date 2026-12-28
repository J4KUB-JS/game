import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { LANES, PLAY_MS, RUSH_MS, SAFE_MS, cooldown, covers, isBarrel, laneAt, type Input, type State } from './logic.ts'
import { sound, unlock } from './sound.ts'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import shared from '../wspolne/wspolne.module.css'
import css from './barman.module.css'

/** Tyle przed uderzeniem tor świeci na czerwono. */
const WARN_MS = 650
/** Unik w ostatniej chwili, który daje „Uff!”. */
const CLOSE_MS = 380
/** Pstryknięcie: tyle pikseli w tyle ms daje szybki rzut. */
const FLICK_PX = 40
const FLICK_MS = 350
/** Gdzie na barze w pionie, w procentach, stoi barman, a gdzie reszta. */
const FROM = 12
const TO = 84

type Look = 'great' | 'good' | 'bad'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, players, handicap, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być.
  const state = raw as State | undefined
  const iServe = me.team === 0
  const over = state ? state.overAt !== null : false
  const [note, setNote] = useState<{ n: number; text: string; look: Look } | null>(null)
  const [touch, setTouch] = useState<{ n: number; x: number; y: number; look: Look | 'skip' } | null>(null)
  const [aim, setAim] = useState<number | null>(null)
  const [myLane, setMyLane] = useState<number | null>(null)
  const table = useRef<HTMLDivElement>(null)
  const ammo = useRef<HTMLDivElement>(null)
  const cells = useRef<(HTMLDivElement | null)[]>([])
  const mugs = useRef(new Map<number, HTMLDivElement>())
  const live = useRef(state)
  live.current = state

  const say = (text: string, look: Look) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  // Stan przychodzi skokami co kilkadziesiąt ms, więc między nimi czas gry odmierza zegar telefonu.
  const offset = useRef<number | null>(null)
  useEffect(() => {
    if (!state) return
    const fresh = state.time - performance.now()
    const known = offset.current
    offset.current = known === null || Math.abs(fresh - known) > 300 ? fresh : known + (fresh - known) * 0.1
  }, [state?.time])
  const clock = () => (offset.current === null ? null : performance.now() + offset.current)

  // Mój tor liczy telefon, żeby skok był natychmiastowy. Serwer dostaje go z dokładną chwilą.
  const mine = state?.dodgers.find((dodger) => dodger.id === me.id)
  const lane = myLane ?? (mine ? laneAt(mine, Infinity) : 0)
  const hop = useRef({ lane, from: lane, at: -Infinity, streak: 0, safeUntil: 0 })
  if (myLane === null) hop.current.lane = lane

  useEffect(() => {
    if (over) return
    const judged = new Set<number>()
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = clock()
      const state = live.current
      if (now === null || !state) return
      const hot = new Set<number>()
      for (const mug of state.mugs) {
        const way = (now - mug.from) / (mug.to - mug.from)
        const element = mugs.current.get(mug.id)
        if (element) {
          const y = FROM + (TO - FROM) * way
          element.style.top = `${iServe ? 100 - y : y}%`
          // Lider widzi kufel dopiero, gdy wyjedzie z dymu.
          element.style.opacity = !iServe && way < handicap * 0.45 ? '0' : '1'
        }
        const left = mug.to - now
        for (let i = 0; i < LANES; i++) if (covers(mug, i) && left > 0 && left < WARN_MS) hot.add(i)
        // Własne trafienia i uniki telefon ocenia sam, więc reakcja jest bez czekania na serwer.
        if (!iServe && left <= 0 && !judged.has(mug.id)) {
          judged.add(mug.id)
          arrive(covers(mug, hop.current.lane), covers(mug, hop.current.from) && mug.to - hop.current.at < CLOSE_MS, mug.to)
        }
      }
      cells.current.forEach((cell, i) => cell?.classList.toggle(css.hot!, !iServe && handicap < 1 && hot.has(i)))
      if (ammo.current) {
        const wait = Math.max(0, readyAt(state) - now) / cooldown(state.difficulty, false, now)
        ammo.current.style.setProperty('--wait', String(Math.min(1, wait)))
        ammo.current.classList.toggle(css.loaded!, wait === 0)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  function arrive(hit: boolean, close: boolean, at: number) {
    const self = hop.current
    if (hit && at >= self.safeUntil) {
      self.safeUntil = at + SAFE_MS
      self.streak = 0
      say('Ała!', 'bad')
      sound.crash()
      navigator.vibrate?.([80, 40, 80])
      shake(14)
    } else if (!hit && close) {
      self.streak++
      say(self.streak > 1 ? `Uff! x${self.streak}` : 'Uff!', self.streak > 2 ? 'great' : 'good')
      sound.streak(self.streak)
      navigator.vibrate?.(15)
    }
  }

  function shake(power: number) {
    if (calm()) return
    table.current?.animate?.(
      [0, power, -power, power / 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 280 },
    )
  }

  // Barman słyszy i widzi trafienia dopiero od serwera.
  const lastHit = state?.hits.at(-1)
  const seenHit = useRef(0)
  useEffect(() => {
    if (!lastHit || !state) return
    const fresh = state.hits.filter((hit) => hit.n > seenHit.current)
    seenHit.current = lastHit.n
    if (!iServe) return
    const names = fresh.map((hit) => players.find((player) => player.id === hit.id)?.name)
    say(fresh.length > 1 ? `Trafieni: ${fresh.length}!` : `Trafienie: ${names[0]}!`, fresh.length > 1 ? 'great' : 'good')
    sound.crash()
    navigator.vibrate?.(30 * fresh.length)
    shake(6 + fresh.length * 3)
  }, [lastHit?.n])

  const thrown = state?.thrown ?? 0
  useEffect(() => {
    if (thrown > 0) sound.slide(isBarrel(thrown - 1))
  }, [thrown])

  const won = !!state && (state.hearts === 0) === iServe
  useEffect(() => {
    if (!over) return
    if (won) sound.win()
    else sound.lose()
    navigator.vibrate?.(won ? [40, 40, 40, 40, 120] : 200)
  }, [over])

  const seconds = state ? Math.ceil((PLAY_MS - state.time) / 1000) : 99
  useEffect(() => {
    if (!over && seconds <= 5 && seconds > 0) sound.tick()
  }, [seconds])

  // Lider jako barman czeka dłużej. Pilnuje tego jego telefon.
  const myReady = useRef(0)
  const readyAt = (state: State) => Math.max(state.readyAt, myReady.current)

  const grip = useRef<{ id: number; y: number; at: number; lane: number } | null>(null)
  const spot = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top, width: box.width }
  }
  const mark = (event: PointerEvent<HTMLDivElement>, look: Look | 'skip') => {
    const { x, y } = spot(event)
    setTouch((now) => ({ n: (now?.n ?? 0) + 1, x, y, look }))
  }
  const act = (input: Input) => send(input)

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    const now = clock()
    if (now === null || over || !state) return
    if (iServe) {
      if (grip.current) return
      const box = table.current!.getBoundingClientRect()
      const lane = Math.max(0, Math.min(LANES - 1, Math.floor(((event.clientX - box.left) / box.width) * LANES)))
      event.currentTarget.setPointerCapture?.(event.pointerId)
      grip.current = { id: event.pointerId, y: event.clientY, at: performance.now(), lane }
      setAim(lane)
      return
    }
    const { x, width } = spot(event)
    const from = hop.current.lane
    const to = Math.max(0, Math.min(LANES - 1, from + (x < width / 2 ? -1 : 1)))
    mark(event, to === from ? 'skip' : 'good')
    if (to === from) return
    hop.current = { ...hop.current, lane: to, from, at: now }
    setMyLane(to)
    sound.hop()
    act({ lane: to, at: now })
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    unlock()
    const held = grip.current
    if (!held || held.id !== event.pointerId) return
    grip.current = null
    setAim(null)
    const now = clock()
    if (event.type === 'pointercancel' || now === null || !state || over) return
    if (now < readyAt(state)) return mark(event, 'skip')
    const fast = held.y - event.clientY > FLICK_PX && performance.now() - held.at < FLICK_MS
    mark(event, fast ? 'great' : 'good')
    myReady.current = now + cooldown(state.difficulty, fast, now) * (1 + handicap * 0.5)
    navigator.vibrate?.(fast ? 25 : 12)
    act({ throw: held.lane, fast })
  }

  const rush = !!state && !over && state.time >= PLAY_MS - RUSH_MS
  const hearts = state?.hearts ?? 0
  const title = over ? (won ? 'Wygrana!' : 'Przegrana!') : rush ? 'Ostatnie zamówienia!' : ''
  const barman = players.find((player) => player.team === 0)
  const next = isBarrel(thrown)
  // Mój tor bierzemy z telefonu, pozostałych z ostatniego stanu.
  const standing = (state?.dodgers ?? []).map((dodger) => ({
    dodger,
    player: players.find((player) => player.id === dodger.id)!,
    lane: dodger.id === me.id ? lane : laneAt(dodger, Infinity),
  }))

  // Barman staje przy torze, w który celuje albo właśnie rzucił.
  const lastMug = state?.mugs.at(-1)
  const keeper = useRef(1.5)
  if (lastMug) keeper.current = lastMug.lane + (lastMug.barrel ? 0.5 : 0)
  const keeperLane = aim ?? keeper.current
  const moodOf = (safe: boolean, lane: number): Mood => {
    if (over) return hearts > 0 ? 'happy' : 'hit'
    if (safe) return 'hit'
    const near = state?.mugs.some((mug) => covers(mug, lane) && mug.to > state.time && mug.to - state.time < WARN_MS)
    return near ? 'scared' : 'ok'
  }

  return (
    <div
      className={`${css.game} ${iServe ? css.serving : ''} ${rush ? css.rush : ''}`}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      data-testid="barman"
    >
      <div className={css.head}>
        <p key={hearts} className={css.hearts} data-testid="barman-hearts" aria-label={`Serca: ${hearts}`}>
          <i /> {hearts}
        </p>
        <div className={css.life}>
          <div style={{ width: `${(100 * hearts) / (state?.maxHearts || 1)}%` }} />
        </div>
      </div>
      <p key={title} className={css.title} data-testid="barman-title">
        {title || (iServe ? 'Zbij wszystkie serca' : 'Brońcie serc do końca')}
      </p>
      <div className={css.field}>
        <div ref={table} className={css.table}>
          {Array.from({ length: LANES }, (_, i) => (
            <div key={i} className={`${css.lane} ${aim !== null && covers({ lane: next ? Math.min(aim, LANES - 2) : aim, barrel: next } as never, i) ? css.aimed : ''}`}>
              <div ref={(cell) => void (cells.current[i] = cell)} className={css.cell} />
            </div>
          ))}
          {state?.mugs.map((mug) => (
            <div
              key={mug.id}
              ref={(element) => {
                if (element) mugs.current.set(mug.id, element)
                else mugs.current.delete(mug.id)
              }}
              className={`${css.mug} ${mug.barrel ? `${css.barrel} ${shared.beczka}` : shared.kufel} ${mug.fast ? css.fast : ''}`}
              style={{ left: `${((mug.lane + (mug.barrel ? 1 : 0.5)) / LANES) * 100}%`, top: '-20%' }}
            />
          ))}
          {standing.map(({ dodger, player, lane }) => {
            // Kilka osób na jednym torze rozsuwa się na boki.
            const here = standing.filter((other) => other.lane === lane)
            const order = here.findIndex((other) => other.dodger === dodger)
            const shift = order - (here.length - 1) / 2
            const self = dodger.id === me.id
            const safe = !!state && dodger.safeUntil > state.time
            const x = ((lane + 0.5) / LANES) * 100 + shift * Math.min(9, 16 / here.length)
            return (
              <div
                key={dodger.id}
                data-testid={self ? 'barman-me' : undefined}
                className={`${css.player} ${safe ? css.dizzy : ''}`}
                style={{ left: `${x}%`, top: `${(iServe ? 100 - TO : TO) + (order % 2) * 5}%`, zIndex: self ? 2 : 1 }}
              >
                {self && <i className={css.pointer} />}
                <Postac bg={player.bg} ink={player.ink} mood={moodOf(safe, lane)} />
                {/* W tłoku imiona by się zlały, więc zostaje tylko moje. */}
                {(self || here.length === 1) && (
                  <Imie bg={player.bg} ink={player.ink} me={self}>
                    {self ? 'Ty' : player.name}
                  </Imie>
                )}
              </div>
            )
          })}
          {state?.hits.map((hit) => (
            <div
              key={hit.n}
              className={css.splash}
              style={{ left: `${((hit.lane + 0.5) / LANES) * 100}%`, top: `${iServe ? 100 - TO : TO}%` }}
            >
              {Array.from({ length: 12 }, (_, i) => {
                const angle = (i / 12) * 2 * Math.PI
                const far = 46 + (i % 3) * 22
                const style = { '--dx': `${Math.cos(angle) * far}px`, '--dy': `${Math.sin(angle) * far}px` }
                return <i key={i} style={style as CSSProperties} />
              })}
              <b>-1</b>
            </div>
          ))}
          {barman && (
            <div className={css.keeper} style={{ left: `${((keeperLane + 0.5) / LANES) * 100}%` }}>
              <div key={thrown} className={thrown ? css.toss : ''}>
                <Postac bg={barman.bg} ink={barman.ink} mood={over ? (hearts === 0 ? 'happy' : 'hit') : rush ? 'effort' : 'ok'} />
              </div>
              <Imie bg={barman.bg} ink={barman.ink} me={iServe}>
                {iServe ? 'Ty' : barman.name}
              </Imie>
            </div>
          )}
          {note && !over && (
            <p key={note.n} className={`${css.note} ${css[note.look]}`} data-testid="barman-note">
              {note.text}
            </p>
          )}
          {over && won && (
            <div className={css.confetti}>
              {Array.from({ length: 36 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={css.controls}>
        {iServe ? (
          <>
            <div ref={ammo} className={css.ammo}>
              <div className={`${css.shell} ${next ? `${css.shellBarrel} ${shared.beczka}` : shared.kufel}`} />
            </div>
            <p>
              <b>{next ? 'Beczka na dwa tory!' : 'Stuknij tor'}</b>
              <br />
              Pstryknij w górę: szybki rzut
            </p>
          </>
        ) : (
          <>
            <div className={`${css.arrow} ${lane === 0 ? css.off : ''}`} />
            <div className={`${css.arrow} ${css.right} ${lane === LANES - 1 ? css.off : ''}`} />
          </>
        )}
      </div>
      {touch && (
        <div key={touch.n} className={`${css.touch} ${css[touch.look]}`} style={{ left: touch.x, top: touch.y }} />
      )}
    </div>
  )
}
