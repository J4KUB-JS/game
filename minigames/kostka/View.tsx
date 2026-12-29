import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  CRASH_MS,
  PLAY_MS,
  SPEED,
  STEPS,
  newCube,
  paceOf,
  server,
  step,
  teamBest,
  trackOf,
  type Input,
  type State,
} from './logic.ts'
import { ABOVE, Brama, CHUNK, Farby, Kawalek, Kostka, Niebo, Plan, Powietrze, Woda } from './Swiat.tsx'
import { music, sound, unlock } from './sound.ts'
import css from './kostka.module.css'

/** Ile kratek mieści się w szerokości ekranu i gdzie stoi kostka. */
const WIDE = 12
const MINE_AT = 2.3
const UNIT = 100 / WIDE
const SEND_MS = 90
const TRAIL = 7
const DUST = 14

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const latest = useRef(state)
  latest.current = state
  const track = trackOf(first)
  const { map } = track

  /** Znak tego telefonu. Gdy serwer słyszy kogoś innego, to tylko oglądam. */
  const [key] = useState(() => Math.floor(performance.now() * 1000) + 1)
  const cube = useRef(newCube())
  const table = useRef<HTMLDivElement>(null)
  const camera = useRef<HTMLDivElement>(null)
  const far = useRef<HTMLDivElement>(null)
  const middle = useRef<HTMLDivElement>(null)
  const near = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLElement>(null)
  const glow = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const dots = useRef<(HTMLElement | null)[]>([])
  const self = useRef<HTMLDivElement>(null)
  const trail = useRef<(HTMLDivElement | null)[]>([])
  const markers = useRef(new Map<string, HTMLSpanElement>())
  const fill = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLSpanElement>(null)
  const [chunk, setChunk] = useState(0)
  const [dead, setDead] = useState(false)
  const [tries, setTries] = useState(1)
  const [hopped, setHopped] = useState(false)
  /** Co już zadziałało: o kuli i sprężynie podpowiada się tylko do pierwszego użycia. */
  const [used, setUsed] = useState({ o: false, p: false })
  const [ahead, setAhead] = useState<'' | 'o' | 'p'>('')
  const [crash, setCrash] = useState<{ n: number; x: number; y: number; wet: boolean } | null>(null)
  const [best, setBest] = useState(0)
  /** Moja chorągiewka stoi przez cały przejazd tam, gdzie był rekord przed nim. */
  const [planted, setPlanted] = useState(0)
  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  const remote = state.runs.find(({ id }) => id === me.id)
  const mine = Math.max(best, Math.floor(remote?.best ?? 0))
  const runs = state.runs.map((run) => (run.id === me.id && !state.over ? { ...run, best: Math.max(run.best, best) } : run))

  useEffect(() => {
    if (state.over) return
    let before = performance.now()
    let rest = 0
    let turn = 0
    let attempt = 1
    let record = Math.floor(latest.current.runs.find(({ id }) => id === me.id)?.best ?? 0)
    let beaten = false
    let crashedAt = 0
    let sentAt = 0
    let lap = 0
    let shown = -1
    let begin = 0
    /** Położenia innych, wygładzone między wiadomościami. */
    const smooth = new Map<string, { x: number; y: number; tries: number; heard: number; from: string }>()
    let dot = 0
    /** Ściśnięcie po lądowaniu (ujemne) i wyciągnięcie w skoku. */
    let squash = 0
    let airborne = false
    /** O ile kostka jest jeszcze narysowana niżej po wjechaniu na skrzynię, żeby wjazd był płynny. */
    let climb = 0
    let soon = ''
    let skid = 0
    const slow = calm()
    /** Okruchy lodu spod kostki. */
    const puff = (x: number, y: number, many: number, down: number) => {
      if (slow) return
      for (let i = 0; i < many; i++) {
        const element = dots.current[dot++ % DUST]
        const side = many === 1 ? -1 : i % 2 ? 1 : -1
        const spot = `translate(${(x + 0.5 + (many === 1 ? -0.4 : side * 0.3)) * UNIT}cqw, ${(ABOVE - y - (down > 0 ? 0.05 : 0.95)) * UNIT}cqw)`
        element?.animate?.(
          [
            { transform: `${spot} scale(1)`, opacity: 1 },
            { transform: `${spot} translate(${side * (4 + ((dot * 5) % 9))}cqw, ${-down * (2 + ((dot * 7) % 7))}cqw) rotate(200deg) scale(0.2)`, opacity: 0 },
          ],
          { duration: 320, easing: 'ease-out' },
        )
      }
    }
    /** Pierścień tam, gdzie zadziałała kula, sprężyna albo brama. */
    const wave = (x: number, y: number, color: string) => {
      if (slow || !ring.current) return
      const spot = `translate(${(x + 0.5) * UNIT}cqw, ${(ABOVE - y - 0.5) * UNIT}cqw)`
      ring.current.style.borderColor = color
      ring.current.animate?.([{ transform: `${spot} scale(0.3)`, opacity: 1 }, { transform: `${spot} scale(1.5)`, opacity: 0 }], { duration: 380, easing: 'ease-out' })
    }
    const history: { x: number; y: number; turn: number }[] = []

    const tell = (now: number, go: boolean) => {
      sentAt = now
      const { x, y, down } = cube.current
      const input: Input = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, down, go, tries: attempt, key }
      send(input)
    }

    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = performance.now()
      const gone = Math.min(100, now - before)
      before = now
      const live = latest.current
      if (live.time <= 0) return
      begin ||= now
      const run = live.runs.find(({ id }) => id === me.id)
      const watching = run !== undefined && run.key !== key && now - begin > 900
      const body = cube.current
      const pace = paceOf(difficulty, lap)

      /** Dokąd dojechał ktoś inny w tej chwili: ostatnia wiadomość i trochę zgadywania. */
      const follow = (id: string) => {
        const other = live.runs.find((one) => one.id === id)!
        const from = `${other.x}/${other.tries}/${other.go}`
        const old = smooth.get(id)
        const spot = old?.from === from ? old : { x: old?.x ?? other.x, y: old?.y ?? other.y, tries: old?.tries ?? 0, heard: now, from }
        smooth.set(id, spot)
        const guess = other.x + (other.go ? (Math.min(300, now - spot.heard) / 1000) * SPEED * paceOf(difficulty, Math.floor(other.x / track.length)) : 0)
        if (spot.tries !== other.tries || Math.abs(guess - spot.x) > 4) {
          spot.x = guess
          spot.y = other.y
          spot.tries = other.tries
        } else {
          spot.x += (guess - spot.x) * 0.3
          spot.y += (other.y - spot.y) * 0.3
        }
        return { ...spot, go: other.go }
      }

      let x: number
      let y: number
      if (watching) {
        const spot = follow(me.id)
        x = spot.x
        y = spot.y
        if (spot.go) turn += gone * 0.35
      } else {
        if (crashedAt) {
          if (now - crashedAt > CRASH_MS) {
            crashedAt = 0
            attempt++
            lap = 0
            rest = 0
            turn = 0
            beaten = false
            history.length = 0
            // Trzymany palec skacze od razu, ale kuli już nie uruchomi.
            cube.current = { ...newCube(), held: body.held }
            setDead(false)
            setTries(attempt)
            setPlanted(record)
            tell(now, true)
            music.start(map.tune, map.root, paceOf(difficulty, 0))
          }
        } else {
          rest += (gone / 1000) * STEPS * pace
          while (rest >= 1 && !body.dead) {
            rest--
            const [flat, height] = [body.ground, body.y]
            const event = step(track, body, handicap)
            if (flat && body.ground) climb += height - body.y
            if (event === 'orb' || event === 'pad') {
              const kind = event === 'orb' ? 'o' : 'p'
              setUsed((old) => (old[kind] ? old : { ...old, [kind]: true }))
              puff(body.x, body.y, 8, body.down)
              wave(body.x, body.y, event === 'orb' ? '#ffe45c' : '#fff')
            }
            if (event === 'jump') setHopped(true)
            if (event && event !== 'land' && event !== 'dead') sound[event]()
            if (event === 'flip') {
              squash = 0.35
              wave(body.x, body.y, body.down < 0 ? '#ff4fa0' : '#21c8ff')
              flash.current?.style.setProperty('--tint', body.down < 0 ? '#ff4fa0' : '#21c8ff')
              flash.current?.animate?.([{ opacity: 0.35 }, { opacity: 0 }], { duration: 280, easing: 'ease-out' })
            }
            if (event === 'jump' || event === 'pad' || event === 'orb') squash = 0.3
            if (event === 'land') squash = -0.32
            if (event === 'jump' || event === 'land') puff(body.x, body.y, 6, body.down)
          }
          if (body.ground) {
            const flat = Math.round(turn / 90) * 90
            turn += (flat - turn) * Math.min(1, gone / 45)
          } else turn += (gone / 1000) * 400 * pace * body.down
          if (body.ground && !body.dead && now - skid > 90) {
            skid = now
            puff(body.x, body.y, 1, body.down)
          }
          if (Math.floor(body.x) > record) {
            if (!beaten && attempt > 1) {
              beaten = true
              say('Nowy rekord!', 'good')
              sound.record()
            }
            record = Math.floor(body.x)
            setBest(record)
          }
          if (Math.floor(body.x / track.length) > lap) {
            lap++
            say(`Okrążenie ${lap + 1}!`, 'good')
            music.start(map.tune, map.root, paceOf(difficulty, lap))
          }
          if (body.dead) {
            crashedAt = now
            music.stop()
            const wet = body.y < -1
            if (wet) sound.splash()
            else sound.crash()
            navigator.vibrate?.(70)
            setDead(true)
            setCrash((old) => ({ n: (old?.n ?? 0) + 1, x: body.x, y: wet ? -2 : body.y, wet }))
            if (!beaten && record > 20 && record - body.x < 4) say('Tak blisko!', 'bad')
            tell(now, false)
            if (!calm()) table.current?.animate?.([0, 9, -8, 5, 0].map((dx) => ({ transform: `translate(${dx}px, ${-dx / 2}px)` })), 240)
          } else if (now - sentAt > SEND_MS) tell(now, true)
        }
        if (!crashedAt && !music.playing()) music.start(map.tune, map.root, pace)
        music.tick()
        const part = crashedAt ? 0 : Math.min(1, rest)
        x = cube.current.x + (part * SPEED) / STEPS
        y = cube.current.y + (cube.current.ground ? 0 : part * cube.current.v) + climb
        climb *= 0.7 ** (gone / 16)
        if (cube.current.dead) climb = 0
      }

      const place = (element: HTMLElement | null | undefined, ax: number, ay: number, angle: number, size = 1) => {
        if (element) element.style.transform = `translate(${ax * UNIT}cqw, ${(ABOVE - ay - 1) * UNIT}cqw) rotate(${angle}deg) scale(${size})`
      }
      if (camera.current) camera.current.style.transform = `translate3d(${(MINE_AT - x) * UNIT}cqw, 0, 0)`
      if (far.current) far.current.style.transform = `translate3d(${-((x * 0.05 * UNIT) % 200)}cqw, 0, 0)`
      if (near.current) near.current.style.transform = `translate3d(${-((x * 0.27 * UNIT) % 200)}cqw, 0, 0)`
      if (middle.current) middle.current.style.transform = `translate3d(${-((x * 0.13 * UNIT) % 200)}cqw, 0, 0)`
      if (glow.current) glow.current.style.opacity = slow ? '0.5' : `${0.25 + music.pulse() ** 2 * 0.6}`
      squash *= 0.8 ** (gone / 16)
      place(self.current, MINE_AT, y, turn)
      if (self.current) {
        self.current.style.transform = self.current.style.transform.replace(' rotate', ` scale(${1 - squash * 0.6}, ${1 + squash}) rotate`)
        const flies = !watching && !body.ground
        if (flies !== airborne) {
          airborne = flies
          self.current.classList.toggle(css.air!, flies)
        }
      }
      if (shade.current) {
        // Cień pada na to, co jest pod kostką: podłogę, skrzynię albo sufit.
        const column = track.cells[Math.floor(x + 0.5) % track.length] ?? ''
        const upward = !watching && body.down < 0
        let ground = upward ? track.cells[0]!.length : column[0] === '_' ? -1 : 0
        if (upward) for (let row = Math.ceil(y); row < column.length; row++) if (column[row] === '#') { ground = row; break }
        if (!upward) for (let row = Math.min(column.length - 1, Math.floor(y)); row >= 0; row--) if (column[row] === '#') { ground = row + 1; break }
        const high = upward ? ground - y - 1 : y - ground
        shade.current.style.opacity = ground < 0 || crashedAt ? '0' : `${Math.max(0, 0.5 - high * 0.12)}`
        shade.current.style.transform = `translate(${MINE_AT * UNIT}cqw, ${(ABOVE - ground) * UNIT}cqw) scale(${Math.max(0.3, 1 - high * 0.15)})`
      }
      if (history.length === 0 || x - history[0]!.x > 0.55) history.unshift({ x, y, turn })
      history.length = Math.min(history.length, TRAIL)
      trail.current.forEach((element, i) => {
        const spot = history[i]
        if (!element) return
        element.style.visibility = spot && !crashedAt ? 'visible' : 'hidden'
        if (spot) place(element, MINE_AT + spot.x - x, spot.y, spot.turn, 0.8 - i * 0.1)
      })
      const scale = Math.max(track.length, x, ...live.runs.map((one) => one.best))
      for (const [id, element] of markers.current) {
        const spot = id === me.id ? { x, go: !crashedAt } : follow(id)
        element.style.transform = `translateX(${Math.min(1, spot.x / scale) * 100}%)`
        element.classList.toggle(css.down!, !spot.go)
      }
      // Podpowiedź pojawia się, zanim kula albo sprężyna dojedzie do kostki.
      let next: typeof ahead = ''
      for (let i = 9; i >= 0; i--) {
        const cells = track.cells[(Math.floor(x) + i) % track.length]!
        if (cells.includes('o')) next = 'o'
        else if (cells.includes('p')) next = 'p'
      }
      if (next !== soon) {
        soon = next
        setAhead(next)
      }
      if (fill.current) fill.current.style.transform = `scaleX(${Math.min(1, x / scale)})`
      if (meter.current) meter.current.textContent = `${Math.max(0, Math.floor(x))} m`
      const index = Math.floor((x - MINE_AT) / CHUNK)
      if (index !== shown) {
        shown = index
        setChunk(index)
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      music.stop()
    }
  }, [state.over])

  function press(event: PointerEvent) {
    unlock()
    if (state.over) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    cube.current.held = true
    cube.current.fresh = true
  }
  function release() {
    unlock()
    cube.current.held = false
    cube.current.fresh = false
  }

  const last = state.time > PLAY_MS - 10_000 && !state.over
  useEffect(() => {
    if (last) say('Ostatnie 10 sekund!', 'ok')
  }, [last])

  const total = teamBest(runs, me.team)
  const teams = server.scores({ ...state, time: Infinity })!
  const place = 1 + new Set(Object.values(teams).filter((score) => score > (teams[me.id] ?? 0))).size
  useEffect(() => {
    if (!state.over) return
    if (place === 1) sound.win()
    else sound.lose()
  }, [state.over])

  const gates = Array.from({ length: CHUNK * 4 }, (_, i) => (chunk - 1) * CHUNK + i).flatMap((x) => {
    const kind = x < 0 ? '' : track.cells[x % track.length]![0]
    return kind === 'u' || kind === 'd' ? [{ x, up: kind === 'u' }] : []
  })
  // Dziura może leżeć na łączeniu kawałków, więc wodę wlewa się do całej naraz.
  const hole = (x: number) => x >= 0 && track.cells[x % track.length]![0] === '_'
  const pits = Array.from({ length: CHUNK * 4 }, (_, i) => (chunk - 1) * CHUNK + i).flatMap((x) => {
    if (!hole(x) || hole(x - 1)) return []
    let width = 1
    while (hole(x + width)) width++
    return [{ x, width }]
  })
  const hint = !hopped ? 'Stuknij, żeby skoczyć!' : ahead === 'o' && !used.o ? 'Stuknij w locie przy kuli!' : ahead === 'p' && !used.p ? 'Sprężyna sama wybija!' : ''
  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const scale = Math.max(track.length, ...runs.map((run) => run.best))
  const leader = runs.reduce((a, b) => (b.best > a.best ? b : a))
  const { style, sky, glow: light, edge, liquid } = map.look
  const look = { '--top': sky[0], '--sky': `linear-gradient(${sky[0]}, ${sky[1]} 38%, ${sky[2]} 76%, ${sky[3]})`, '--glow': light, '--edge': edge, '--liquid': liquid } as CSSProperties

  return (
    <div className={css.game} style={look} data-testid="kostka" onPointerDown={press} onPointerUp={release} onPointerCancel={release}>
      <div className={css.head}>
        <Tabliczka label={partner ? 'Rekord pary' : 'Rekord'}>
          <span key={Math.floor(total / 10)} className={css.points} data-testid="kostka-best">
            {total} m
          </span>
        </Tabliczka>
        <span ref={meter} className={css.meter} data-testid="kostka-meter" />
      </div>
      <div className={css.bar} aria-label="Rekordy graczy">
        <div className={css.groove}>
          <div ref={fill} className={css.fill} />
        </div>
        {runs.map((run) => {
          const player = players.find(({ id }) => id === run.id)
          if (!player || run.best < 1) return null
          return (
            <i key={`rekord-${run.id}`} className={`${css.pin} ${run.id === me.id ? css.pinMine : ''}`} style={{ left: `${(Math.min(run.best, scale) / scale) * 100}%`, background: player.bg }}>
              {run === leader && <b>{Math.floor(run.best)} m</b>}
            </i>
          )
        })}
        {players.map((player) => (
          <span
            key={player.id}
            ref={(element) => {
              if (element) markers.current.set(player.id, element)
              else markers.current.delete(player.id)
            }}
            className={`${css.marker} ${player.id === me.id ? css.mine : ''}`}
          >
            <Postac bg={player.bg} ink={player.ink} />
          </span>
        ))}
      </div>
      <div className={css.frame}>
        <div ref={table} className={css.table} data-testid="kostka-field">
          <Farby style={style} />
          <div className={css.sky}>
            <Niebo style={style} />
          </div>
          <div ref={glow} className={css.glow} />
          <div ref={far} className={css.parallax}>
            <Plan style={style} depth="far" />
          </div>
          <div ref={middle} className={css.parallax}>
            <Plan style={style} depth="mid" />
          </div>
          <div ref={near} className={css.parallax}>
            <Plan style={style} depth="close" />
          </div>
          <div className={css.haze} />
          <Powietrze style={style} />
          <div ref={camera} className={css.camera}>
            {[-1, 0, 1, 2].map((shift) => (
              <div key={chunk + shift} className={css.slot} style={{ left: `${(chunk + shift) * CHUNK * UNIT}cqw` }}>
                <Kawalek track={track} index={chunk + shift} handicap={handicap} />
              </div>
            ))}
            {pits.map(({ x, width }) => (
              <div key={`dziura-${x}`} className={css.waterSpot} style={{ left: `${(x + 0.065) * UNIT}cqw`, width: `${(width - 0.13) * UNIT}cqw` }}>
                <Woda width={width} />
              </div>
            ))}
            {gates.map(({ x, up }) => (
              <div key={`brama-${x}`} className={css.gateSpot} style={{ left: `${(x - 0.1) * UNIT}cqw` }}>
                <Brama up={up} />
              </div>
            ))}
            <div className={css.sign} style={{ left: `${4.5 * UNIT}cqw` }}>
              <b>Próba {tries}</b>
              <span>{map.name}</span>
            </div>
            {planted >= 3 && <div className={css.own} style={{ left: `${(planted + 0.5) * UNIT}cqw` }} />}
            {Array.from({ length: DUST }, (_, i) => (
              <i
                key={`okruch-${i}`}
                ref={(element) => {
                  dots.current[i] = element
                }}
                className={css.dust}
                style={{ background: i % 3 ? '#fff' : me.bg }}
              />
            ))}
            <i ref={ring} className={css.ring} />
            {crash && (
              <div key={crash.n} className={css.crash} style={{ left: `${(crash.x + 0.5) * UNIT}cqw`, top: `${(ABOVE - crash.y - 0.5) * UNIT}cqw` }}>
                {!crash.wet && <i className={css.flash} />}
                {Array.from({ length: 12 }, (_, i) => {
                  const way = crash.wet ? -Math.PI * (0.2 + (i / 11) * 0.6) : (i / 12) * 2 * Math.PI + 0.2
                  const far = (crash.wet ? 20 : 14) + ((i * 7) % 12)
                  const style = { background: i % 3 ? (crash.wet ? liquid : me.bg) : '#fff', '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far - 6}cqw`, '--size': `${1.6 + (i % 3) * 0.9}cqw` }
                  return <i key={i} className={`${css.shard} ${crash.wet ? css.drop : ''}`} style={style as CSSProperties} />
                })}
              </div>
            )}
          </div>
          <div ref={shade} className={css.shadow} />
          {Array.from({ length: TRAIL }, (_, i) => (
            <div
              key={i}
              ref={(element) => {
                trail.current[i] = element
              }}
              className={`${css.body} ${css.trail}`}
              style={{ background: me.bg, opacity: 0.5 - i * 0.065, visibility: 'hidden' }}
            />
          ))}
          <div ref={flash} className={css.tint} />
          <div ref={self} className={css.body} style={{ visibility: dead ? 'hidden' : 'visible' }} data-testid="kostka-me">
            <Kostka bg={me.bg} ink={me.ink} />
          </div>
        </div>
        {note && !state.over && (
          <div key={`okrzyk-${note.n}`} className={css.shout} data-testid="kostka-note">
            <Okrzyk ton={note.look} znika>
              <span className={note.text.length > 8 ? css.long : ''}>{note.text}</span>
            </Okrzyk>
          </div>
        )}
        {hint && !state.over && <Podpowiedz key={hint}>{hint}</Podpowiedz>}
        {state.over && (
          <div className={css.ending}>
            <Okrzyk ton={place === 1 ? 'good' : 'ok'}>
              <span className={css.long}>{place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`}</span>
            </Okrzyk>
          </div>
        )}
        {state.over && (
          <ol className={css.podium} data-testid="kostka-podium" data-mine={mine}>
            {players
              .map((player) => ({ player, score: teams[player.id] ?? 0, best: teamBest(runs, player.team) }))
              .sort((a, b) => b.score - a.score || Number(b.player.id === me.id) - Number(a.player.id === me.id))
              .slice(0, partner ? 2 : 3)
              .map(({ player, best }) => (
                <li key={player.id}>
                  <Postac bg={player.bg} ink={player.ink} mood="happy" />
                  <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                    {player.id === me.id ? 'Ty' : player.name}
                  </Imie>
                  <span>{best} m</span>
                </li>
              ))}
          </ol>
        )}
      </div>
    </div>
  )
}
