import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import {
  KINDS,
  LANES,
  PLAY_MS,
  RUSH_MS,
  SAFE_MS,
  aim as aimAt,
  cooldown,
  covers,
  laneAt,
  menu,
  mostHit,
  warning,
  type Input,
  type Kind,
  type State,
} from './logic.ts'
import { sound, unlock } from './sound.ts'
import { Okrzyk, Tabliczka } from '../wspolne/Klocki.tsx'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import { Blat, Glab } from './Scena.tsx'
import { Towar } from './Towar.tsx'
import css from './barman.module.css'

/** Podpowiedź dla barmana i dla reszty, gdy dana rzecz jedzie. */
const GOODS: Record<Kind, { name: string; serve: string; dodge: string }> = {
  kufel: { name: 'Kufel', serve: 'Jedzie prosto', dodge: '' },
  beczka: { name: 'Beczka', serve: 'Zajmuje dwa tory', dodge: 'Beczka! Dwa tory' },
  precel: { name: 'Precel', serve: 'Skręci na żółty tor', dodge: 'Precel! Zaraz skręci' },
  korek: { name: 'Korek', serve: 'Leci błyskawicznie', dodge: 'Korek! Szybko!' },
  taca: { name: 'Taca', serve: 'Zostawia jeden tor', dodge: 'Taca! Uciekaj na brzeg' },
  pizza: { name: 'Pizza', serve: 'Podrzuć z dala od nich', dodge: 'Pizza! Łap serce!' },
}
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

export function View({ me, players, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być.
  const state = raw as State | undefined
  const iServe = me.team === 0
  const over = state ? state.overAt !== null : false
  const [note, setNote] = useState<{ n: number; text: ReactNode; look: Look } | null>(null)
  const [touch, setTouch] = useState<{ n: number; x: number; y: number; look: Look | 'skip' } | null>(null)
  const [aim, setAim] = useState<number | null>(null)
  const [myLane, setMyLane] = useState<number | null>(null)
  const table = useRef<HTMLDivElement>(null)
  const ammo = useRef<HTMLDivElement>(null)
  const cells = useRef<(HTMLDivElement | null)[]>([])
  const things = useRef(new Map<number, HTMLDivElement>())
  const live = useRef(state)
  live.current = state

  const say = (text: ReactNode, look: Look) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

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
      const yum = new Set<number>()
      const warn = warning(state.difficulty)
      for (const item of state.items) {
        const way = (now - item.from) / (item.to - item.from)
        const element = things.current.get(item.id)
        if (element) {
          const y = FROM + (TO - FROM) * way
          // Precel skręca w połowie drogi, reszta jedzie prosto.
          const turn = Math.max(0, Math.min(1, (way - 0.42) / 0.2))
          const lane = item.start + (item.lane - item.start) * turn
          const x = ((lane + KINDS[item.kind].width / 2) / LANES) * 100
          element.style.transform = `translate(${x}cqw, ${iServe ? 100 - y : y}cqh) translate(-50%, -50%)`
          // Lider widzi rzecz dopiero, gdy wyjedzie z dymu.
          element.style.opacity = !iServe && way < handicap * 0.45 ? '0' : '1'
        }
        const left = item.to - now
        const pizza = item.kind === 'pizza'
        for (let i = 0; i < LANES; i++) {
          if (covers(item, i) && left > 0 && left < (pizza ? 1200 : warn)) (pizza ? yum : hot).add(i)
        }
        // Własne trafienia i uniki telefon ocenia sam, więc reakcja jest bez czekania na serwer.
        if (!iServe && left <= 0 && !judged.has(item.id)) {
          judged.add(item.id)
          const here = covers(item, hop.current.lane)
          if (!pizza) arrive(here, covers(item, hop.current.from) && item.to - hop.current.at < CLOSE_MS, item.to)
          else if (here) {
            say(<Kto name="+1 serce">Mniam!</Kto>, 'great')
            sound.streak(6)
          }
        }
      }
      cells.current.forEach((cell, i) => {
        cell?.classList.toggle(css.hot!, !iServe && handicap < 1 && hot.has(i))
        cell?.classList.toggle(css.yum!, !iServe && yum.has(i) && !hot.has(i))
      })
      if (ammo.current) {
        const wait = Math.max(0, readyAt(state) - now) / cooldown(state.difficulty, 'kufel', false, now)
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
    const healed = fresh.find((hit) => hit.heal)
    const nameOf = (id: string) => players.find((player) => player.id === id)?.name
    if (healed && iServe) say(<Kto name={nameOf(healed.id)}>+1 serce</Kto>, 'bad')
    const struck = fresh.filter((hit) => !hit.heal)
    if (!iServe || struck.length === 0) return
    say(
      <Kto name={struck.length > 1 ? `x${struck.length}` : nameOf(struck[0]!.id)}>Trafienie!</Kto>,
      struck.length > 1 ? 'great' : 'good',
    )
    sound.crash()
    navigator.vibrate?.(30 * struck.length)
    shake(6 + struck.length * 3)
  }, [lastHit?.n])

  const thrown = state?.thrown ?? 0
  const hand = state?.hand ?? [0, 1]
  /** Co barman ma wybrane: 0 po lewej, 1 po prawej. */
  const [slot, setSlot] = useState(0)
  const next = menu(seed, hand[slot]!)
  useEffect(() => {
    const flying = state?.items.at(-1)
    if (thrown > 0 && flying) sound.slide(KINDS[flying.kind].width > 1)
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
    myReady.current = now + cooldown(state.difficulty, next, fast, now) * (1 + handicap * 0.5)
    navigator.vibrate?.(fast ? 25 : 12)
    act({ throw: held.lane, fast, slot })
  }

  const rush = !!state && !over && state.time >= PLAY_MS - RUSH_MS
  const hearts = state?.hearts ?? 0
  // Ostrzeżenie przed najbliższą rzeczą, na którą trzeba zareagować inaczej niż na kufel.
  const coming = iServe ? undefined : state?.items
        .filter((item) => item.kind !== 'kufel' && item.to > state.time)
        .sort((a, b) => a.to - b.to)[0]
  const title = coming
    ? GOODS[coming.kind].dodge
    : rush
      ? 'Ostatnie zamówienia!'
      : iServe
        ? thrown < 2
          ? 'Wybierz i stuknij tor'
          : thrown % 2 && thrown < 8
            ? 'Pstryknij w górę: szybciej'
            : 'Zbij wszystkie serca'
        : 'Brońcie serc do końca'
  const victims = mostHit(state?.tally ?? {})
  const barman = players.find((player) => player.team === 0)
  // Mój tor bierzemy z telefonu, pozostałych z ostatniego stanu.
  const standing = (state?.dodgers ?? []).map((dodger) => ({
    dodger,
    player: players.find((player) => player.id === dodger.id)!,
    lane: dodger.id === me.id ? lane : laneAt(dodger, Infinity),
  }))

  // Barman staje przy torze, w który celuje albo właśnie rzucił.
  const lastItem = state?.items.at(-1)
  const keeper = useRef(1.5)
  if (lastItem) keeper.current = lastItem.start + (KINDS[lastItem.kind].width - 1) / 2
  const keeperLane = aim ?? keeper.current
  const moodOf = (safe: boolean, lane: number): Mood => {
    if (over) return hearts > 0 ? 'happy' : 'hit'
    if (safe) return 'hit'
    const near = state?.items.some(
      (item) => item.kind !== 'pizza' && covers(item, lane) && item.to > state.time && item.to - state.time < 600,
    )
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
      <Glab sala={iServe} />
      <Tabliczka label="Serca">
        <span key={hearts} className={css.hearts} data-testid="barman-hearts" aria-label={`Serca: ${hearts}`}>
          <i /> {hearts}
        </span>
        <span className={css.life}>
          <i style={{ transform: `scaleX(${hearts / (state?.maxHearts || 1)})` }} />
        </span>
      </Tabliczka>
      {!over && (
        <div className={css.board}>
          <p key={title} data-testid="barman-title">
            {title}
          </p>
        </div>
      )}
      <div className={css.field}>
        <div ref={table} className={css.table}>
          <Blat />
          <div className={css.glow} />
          {Array.from({ length: LANES }, (_, i) => (
            <div key={i} className={`${css.lane} ${aim !== null && covers({ kind: next, lane: aimAt(next, aim, hand[slot]!).lane }, i) ? css.aimed : ''}`}>
              <div ref={(cell) => void (cells.current[i] = cell)} className={css.cell} />
            </div>
          ))}
          {state?.items.map((item) => (
            <div
              key={item.id}
              ref={(element) => {
                if (element) things.current.set(item.id, element)
                else things.current.delete(item.id)
              }}
              className={`${css.item} ${item.fast || item.kind === 'korek' ? css.fast : ''}`}
              style={{ width: `${KINDS[item.kind].width * 25 - 4}%`, opacity: 0 }}
              data-kind={item.kind}
            >
              <Towar kind={item.kind} />
            </div>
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
                className={`${css.player} ${self ? css.self : here.length > 2 ? css.crowd : ''} ${safe ? css.dizzy : ''}`}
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
              <b>{hit.heal ? '+1' : '-1'}</b>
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
          {over && victims.ids.length > 0 && (
            <div className={css.victim} data-testid="barman-victim">
              <p>Najczęściej w głowę</p>
              <div>
                {victims.ids.slice(0, 3).map((id) => {
                  const player = players.find((one) => one.id === id)!
                  return (
                    <div key={id}>
                      <Postac bg={player.bg} ink={player.ink} mood="hit" />
                      <Imie bg={player.bg} ink={player.ink} me={id === me.id}>
                        {id === me.id ? 'Ty' : player.name}
                      </Imie>
                    </div>
                  )
                })}
              </div>
              <b>{victims.count}x</b>
            </div>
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
      {/* Okrzyk nie zasłania miejsca, na które trzeba patrzeć: u unikających jest przy barmanie, u barmana na środku lady. */}
      {note && !over && (
        <div className={css.shout} data-testid="barman-note">
          <Okrzyk key={note.n} ton={note.look === 'bad' ? 'bad' : note.look === 'great' ? 'good' : 'ok'} znika>
            {note.text}
          </Okrzyk>
        </div>
      )}
      {over && (
        <div className={css.finish} data-testid="barman-title">
          <Okrzyk ton={won ? 'good' : 'bad'}>{won ? 'Wygrana!' : 'Przegrana!'}</Okrzyk>
        </div>
      )}
      <div className={css.controls}>
        {iServe ? (
          <>
            <div ref={ammo} className={css.hand}>
              {hand.map((index, i) => (
                <button
                  key={i}
                  type="button"
                  className={`${css.ammo} ${i === slot ? css.chosen : ''}`}
                  aria-pressed={i === slot}
                  aria-label={GOODS[menu(seed, index)].name}
                  // Wybór rzeczy nie może przy okazji rzucić jej na tor.
                  onPointerDown={(event) => {
                    event.stopPropagation()
                    unlock()
                    setSlot(i)
                  }}
                >
                  <div key={index} className={css.shell}>
                    <Towar kind={menu(seed, index)} maly />
                  </div>
                </button>
              ))}
            </div>
            <p className={css.about}>
              <b>{GOODS[next].name}</b>
              <br />
              {GOODS[next].serve}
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

/** Okrzyk z imieniem pod spodem. */
const Kto = ({ name, children }: { name?: string; children: ReactNode }) => (
  <>
    {children}
    <small className={css.who}>{name}</small>
  </>
)
