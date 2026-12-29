import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { BOSS, CHEST, HERO, Scene, isIntro, type Bit, type Crack } from './Scene.tsx'
import * as efekty from './efekty.ts'
import { FIGHT_MS, LIMIT_MS, ROLL_COST, STEP_MS, act, plan, start, step, type Event, type Fight } from './logic.ts'
import { NOTHING, changes, pack, unpack, watch, type Extra, type Seen } from './podglad.ts'
import { blow, clamp } from './ruch.ts'
import { Tasma } from '../wspolne/zegarWidza.ts'
import css from './klient.module.css'

/** Powód na ekranie śmierci. */
const reason = ({ left, gone, tired }: { left: number; gone: number; tired: boolean }) =>
  left ? `Wypadło ${left} dusz. Odbierz je ciosem, mnożnik od nowa` : gone ? 'Dusze przepadły na dobre' : tired ? 'Zabrakło kondycji na unik' : 'Klient ma zawsze rację'

/** Po zablokowaniu telefonu gra rusza dalej, zamiast nadrabiać cały czas naraz. */
const MAX_FRAME_MS = 100
/** Przesunięcie palca o tyle szerokości ekranu to już unik. Nie czekamy na puszczenie. */
const SWIPE = 0.065
const WIN_MS = 3200
/** Najpierw boss pada, dopiero potem wjeżdża napis. */
const BAND_MS = 1700
const END_MS = 1500
const MAX_BITS = 90
const SOUL = '#8dffcf'
const GOLD = '#ffc928'

interface Word {
  text: string
  ton: Ton
  id: number
  until: number
}
interface Frame {
  fight: Fight
  bits: Bit[]
  cracks: Crack[]
  view: { x: number; y: number; zoom: number; lamp: number; jolt: number }
  word: Word
  flash: number
  /** Powód na ekranie śmierci. */
  why: string
  /** Suma na ekranie dogania prawdziwą, gdy dolatują dusze. */
  shown: number
  weak: number
}

const times = (boost: number) => `×${String(boost).replace('.', ',')}`
const cisza = { buzz: () => {}, chord: () => {}, noise: () => {}, tone: () => {} }
const any = (from: number, to: number) => from + Math.random() * (to - from)

export function View({ me, difficulty, handicap, seed, finish, share, frame: image }: ViewProps) {
  /** Ekran widza: walkę prowadzą obrazy od grającego, a nie palec. */
  const watching = image !== undefined
  const [tape] = useState(() => new Tasma<Seen>(({ clock }) => clock))
  const tell = useRef(share)
  tell.current = share
  const [swings] = useState(() => plan(seed, difficulty))
  const fight = useRef<Fight | null>(null)
  fight.current ??= start(difficulty, handicap)
  const [frame, setFrame] = useState<Frame>(() => ({
    fight: fight.current!,
    bits: [],
    cracks: [],
    view: { x: 0, y: 0, zoom: 1, lamp: 1, jolt: 0 },
    word: { text: '', ton: 'ok', id: 0, until: 0 },
    flash: 0,
    why: '',
    shown: 0,
    weak: 0,
  }))
  const touched = useRef(false)
  const finger = useRef<{ id: number; x: number; y: number; used: boolean } | null>(null)

  useEffect(() => {
    if (image) tape.add(unpack(image, difficulty), performance.now())
  }, [image])

  useEffect(() => {
    // U widza jest cicho, bo gra telefon grającego.
    const { buzz, chord, noise, tone } = watching ? cisza : efekty
    const calm = efekty.isCalm()
    let bits: Bit[] = []
    let cracks: Crack[] = []
    let word: Word = { text: '', ton: 'ok', id: 0, until: 0 }
    let shake = 0
    let zoom = 1
    let kick = 0
    let lamp = 1.2
    let jolt = 0
    let flash = 0
    let why = ''
    let shown = 0
    let weak = 0
    let extra: Extra = NOTHING
    let beat = 0
    let given = false
    let fallen = false

    const say = (text: string, ton: Ton = 'ok', ms = 900) => {
      word = { text, ton, id: word.id + 1, until: fight.current!.clock + ms }
    }
    const add = (count: number, make: (i: number) => Partial<Bit> & Pick<Bit, 'kind' | 'x' | 'y'>) => {
      for (let i = 0; i < (calm ? Math.ceil(count / 3) : count); i++) bits.push({ vx: 0, vy: 0, size: 8, color: '#fff', age: 0, life: 650, ...make(i) })
    }
    const boom = (x: number, y: number, power: number) => {
      add(2, (i) => ({ kind: 'ring', x, y, size: (110 + i * 60) * power, color: i ? GOLD : '#fff', life: 420 + i * 130 }))
      add(12 * power, () => ({ kind: 'chip', x: x + any(-60, 60), y, vx: any(-0.4, 0.4), vy: any(-0.62, -0.2), size: any(6, 14), color: ['#c98a4b', '#6b3a2a', GOLD][Math.floor(any(0, 3))]!, life: 800 }))
      add(8 * power, (i) => ({ kind: 'dust', x: x + (i % 2 ? 40 : -40), y: y + any(-6, 8), vx: (i % 2 ? 1 : -1) * any(0.06, 0.26), vy: any(-0.07, 0), size: any(14, 30), color: '#c9a58a', life: 700 }))
      shake = Math.max(shake, 17 * power)
      jolt = 1
      lamp = 5
    }

    function react(event: Event, now: Fight) {
      switch (event.type) {
        case 'enter':
          boom(BOSS.x, BOSS.y, 1.2)
          noise(500, 380, 0.7)
          tone({ from: 95, to: 32, ms: 600, type: 'sine', volume: 0.5 })
          buzz(80)
          break
        case 'wind':
          tone({ from: event.second ? 150 : 90, to: event.second ? 260 : 190, ms: 380, type: 'sawtooth', volume: 0.09 })
          if (now.dodges < 1) say(event.side === 0 ? 'Skacze! Uciekaj!' : 'Uciekaj!', 'bad', 1100)
          else if (event.second) say('Jeszcze raz!', 'bad', 500)
          break
        case 'glint':
          tone({ from: 1760, to: 2637, ms: 130, type: 'sine', volume: 0.14 })
          break
        case 'roll':
          noise(200, 900, 0.22)
          tone({ from: 260, to: 520, ms: 150, type: 'sine', volume: 0.12 })
          buzz(10)
          add(6, () => ({ kind: 'dust', x: HERO.x + any(-14, 14), y: HERO.y + any(-6, 4), vx: -event.side * any(0.04, 0.2), vy: any(-0.08, 0), size: any(9, 18), color: '#c9a58a', life: 460 }))
          break
        case 'slam':
          boom(HERO.x + event.side * 74, HERO.y - 8, 1)
          cracks = [...cracks.slice(-2), { id: now.swing * 2 + +event.second, side: event.side, at: now.ms }]
          noise(420, 420, 0.75)
          tone({ from: 100, to: 34, ms: 460, type: 'sine', volume: 0.55 })
          buzz(55)
          break
        case 'dodge':
          say(`Unik! Dusze ${times(now.boost)}`, 'good', 700)
          chord([660, 990], 60, 160)
          break
        case 'perfect':
          say('Idealnie! Teraz bij!', 'good', 1200)
          flash = 0.35
          kick = 0.1
          chord([784, 1175, 1568], 55, 420, 0.16)
          tone({ from: 1568, to: 392, ms: 620, type: 'sine', volume: 0.1 })
          buzz([20, 30, 40])
          break
        case 'hit': {
          extra = { ...extra, gain: event.gain, kind: event.kind }
          const crit = event.kind === 'crit'
          const big = event.kind !== 'plain'
          const heavy = blow(now) === 2
          const x = CHEST.x + any(-34, 34)
          const y = CHEST.y + any(-26, 26)
          noise(crit ? 260 : 90, crit ? 1800 : 2800, crit ? 0.7 : 0.38)
          tone({ from: 196 * 2 ** (Math.min(event.combo, 14) / 12), ms: 130, type: 'square', volume: 0.1 })
          if (heavy || crit) tone({ from: 130, to: 50, ms: 240, type: 'sine', volume: 0.4 })
          buzz(crit ? [40, 20, 70] : heavy ? 24 : 12)
          shake = Math.max(shake, crit ? 20 : heavy ? 11 : big ? 9 : 5)
          kick = Math.max(kick, crit ? 0.16 : heavy ? 0.045 : 0.018)
          if (crit) {
            flash = 0.7
            say('KRYTYCZNY!', 'good', 1000)
            add(1, () => ({ kind: 'ring', x: CHEST.x, y: CHEST.y, size: 230, color: '#fff', life: 380 }))
          } else if (event.combo >= 4 && word.until < now.clock + 200) say(`${event.combo} ${event.combo < 5 ? 'ciosy' : 'ciosów'}!`, event.combo >= 7 ? 'good' : 'ok', 650)
          else if (event.kind === 'open' && event.combo < 4) say('Odsłonięty ×2!', 'good', 700)
          add(crit ? 22 : big ? 11 : 7, (i) => ({ kind: i % 2 ? 'chip' : 'dot', x, y, vx: any(-0.45, 0.45), vy: any(-0.55, -0.05), size: any(4, crit ? 14 : 9), color: ['#fff', '#f29a1f', GOLD, '#c3cbd8'][i % 4]!, life: 620 }))
          add(crit ? 9 : big ? 4 : 2, () => ({ kind: 'soul', x, y, vx: any(-0.3, 0.3), vy: any(-0.3, 0.15), size: any(7, 11), color: SOUL, life: 620 }))
          bits.push({ kind: 'text', x: x + 34, y: y - 34, vx: 0.02, vy: -0.09, size: crit ? 46 : big ? 34 : 26, color: big ? GOLD : '#fff', age: 0, life: 720, text: `+${event.gain}` })
          break
        }
        case 'back':
          say(`Odzyskane +${event.gain}`, 'good', 1200)
          chord([523, 659, 784, 1047], 60, 260)
          add(14, () => ({ kind: 'soul', x: HERO.x + any(-30, 30), y: HERO.y - 70, vx: any(-0.35, 0.35), vy: any(-0.2, 0.2), size: any(8, 13), color: SOUL, life: 700 }))
          break
        case 'tired':
          weak++
          extra = { ...extra, weak }
          say('Brak kondycji!', 'bad', 500)
          tone({ from: 150, to: 95, ms: 130, type: 'square', volume: 0.07 })
          break
        case 'rage':
          say('SZAŁ! Podwójne dusze', 'bad', 1500)
          shake = 24
          kick = 0.14
          flash = 0.4
          jolt = 1
          lamp = 7
          noise(900, 700, 0.5)
          tone({ from: 70, to: 210, ms: 900, type: 'sawtooth', volume: 0.26 })
          buzz([60, 40, 60, 40, 160])
          add(20, () => ({ kind: 'dot', x: CHEST.x + any(-20, 20), y: CHEST.y - 90, vx: any(-0.4, 0.4), vy: any(-0.6, -0.1), size: any(5, 12), color: '#ffd9c9', life: 900 }))
          break
        case 'die':
          extra = { ...extra, tired: event.tired, gone: event.gone > 0 }
          why = reason(event)
          word = { ...word, text: '' }
          shake = 26
          flash = 0.5
          for (const from of [110, 138, 165]) tone({ from, to: from * 0.92, ms: 1700, type: 'sawtooth', volume: 0.07 })
          tone({ from: 55, to: 41, ms: 1500, type: 'sine', volume: 0.4 })
          buzz([120, 60, 220])
          add(12, () => ({ kind: 'soul', x: HERO.x + any(-26, 26), y: HERO.y - any(0, 40), vx: any(-0.12, 0.12), vy: any(-0.2, 0), size: any(6, 10), color: SOUL, life: 900 }))
          break
        case 'rise':
          say(now.lost ? 'Odbierz dusze!' : 'Jeszcze raz!', 'ok', 1100)
          chord([262, 392, 523], 90, 300, 0.12)
          break
        case 'win':
          word = { ...word, text: '' }
          flash = 1
          shake = 28
          kick = 0.2
          noise(700, 1500, 0.8)
          chord([392, 523, 659, 784, 1047, 1319], 110, 520, 0.2)
          buzz([80, 40, 80, 40, 220])
          add(46, (i) => ({ kind: i % 3 ? 'chip' : 'dot', x: CHEST.x + any(-40, 40), y: CHEST.y + any(-60, 40), vx: any(-0.7, 0.7), vy: any(-0.95, -0.1), size: any(6, 17), color: ['#fff', '#f29a1f', GOLD, SOUL, me.bg][i % 5]!, life: any(900, 1700) }))
          add(18, () => ({ kind: 'soul', x: CHEST.x, y: CHEST.y, vx: any(-0.5, 0.5), vy: any(-0.5, 0.3), size: any(9, 15), color: SOUL, life: any(700, 1200) }))
          break
        case 'end':
          word = { ...word, text: '' }
          chord([392, 330, 262], 160, 420)
          break
      }
    }

    // Długo zgaszony ekran nie zabiera dusz, które gracz już ma. Kto nie zagrał, nie oddaje wyniku i jest ostatni.
    const give = () => {
      if (given) return
      given = true
      if (touched.current) finish(fight.current!.souls)
    }
    const limit = watching ? undefined : setTimeout(give, LIMIT_MS)
    if (!watching) efekty.unlock()

    let seen: Seen | null = null
    /** Chwila walki z obrazów, razem z tym, co się stało od poprzedniej klatki. */
    const follow = (time: number): Fight => {
      const clock = tape.now(time)
      if (clock === null) return fight.current!
      const now = watch(tape.images, clock)
      const old = seen ?? (clock < 500 ? { ...fight.current!, ...NOTHING } : now)
      if (!seen) {
        // Kto dołączył w środku walki, nie ogląda tego, co już było.
        fight.current = old
        shown = now.souls
        weak = now.weak
        fallen = now.won
        if (now.diedAt !== null) why = reason({ left: now.lost, gone: +now.gone, tired: now.tired })
      }
      seen = now
      return { ...now, events: changes(old, now) }
    }

    let last = performance.now()
    let left = 0
    let request = requestAnimationFrame(function draw() {
      const time = performance.now()
      const dt = Math.min(MAX_FRAME_MS, time - last)
      last = time
      left += dt
      let now = watching ? follow(time) : fight.current!
      const old = fight.current!
      while (!watching && left >= STEP_MS) {
        now = step(now, swings)
        left -= STEP_MS
      }
      for (const event of now.events) react(event, now)
      now = fight.current = { ...now, events: [] }
      if (!watching) tell.current?.(pack(now, extra))
      // Efekty zwalniają razem z walką.
      const pace = clamp((now.ms - old.ms) / Math.max(1, now.clock - old.clock), 0.12)
      const flow = dt * pace

      // Boss wali się na podłogę.
      if (now.won && !fallen && now.ms - now.hitAt > 900) {
        fallen = true
        boom(BOSS.x + 20, BOSS.y + 10, 1.5)
        noise(700, 300, 0.8)
        tone({ from: 80, to: 28, ms: 700, type: 'sine', volume: 0.55 })
        buzz(120)
      }

      // Kocioł w tle przyspiesza, gdy boss wpadnie w szał.
      if (now.overAt === null && now.ms > beat) {
        beat = Math.max(beat + (now.rageAt === null ? 560 : 330), now.ms)
        tone({ from: 78, to: 42, ms: 170, type: 'sine', volume: 0.2 })
      }

      bits = bits
        .map((bit) => {
          const next = { ...bit, age: bit.age + flow, x: bit.x + bit.vx * flow, y: bit.y + bit.vy * flow }
          if (bit.kind === 'chip' || bit.kind === 'dot') next.vy += 0.0016 * flow
          // Dusza najpierw odskakuje, a potem coraz szybciej leci do licznika.
          if (bit.kind === 'soul' && now.diedAt === null) {
            const pull = clamp(next.age / bit.life - 0.25) ** 2 * 0.045 * flow
            next.x += (34 - next.x) * pull
            next.y += (12 - next.y) * pull
          }
          return next
        })
        .filter((bit) => bit.age < bit.life)
        .slice(-MAX_BITS)
      cracks = cracks.filter((crack) => now.ms - crack.at < 2700)

      shake *= 0.988 ** dt
      kick *= 0.992 ** dt
      flash *= 0.986 ** dt
      jolt *= 0.994 ** dt
      lamp += (1.2 - lamp) * 0.0012 * dt
      const goal = now.won ? 1.1 : now.ms < now.riposte ? 1.07 : 1
      zoom += (goal - zoom) * Math.min(1, dt * 0.012)
      shown = Math.abs(now.souls - shown) < 2 ? now.souls : shown + (now.souls - shown) * Math.min(1, dt * 0.014)
      const move = calm ? 0 : shake
      setFrame({
        fight: now,
        bits,
        cracks,
        word: word.until > now.clock ? word : { ...word, text: '' },
        view: { x: any(-0.5, 0.5) * move, y: any(-0.5, 0.5) * move, zoom: calm ? 1 : zoom + kick, lamp: calm ? 0 : lamp, jolt: calm ? 0 : jolt },
        flash: calm ? 0 : flash,
        why,
        shown,
        weak,
      })
      if (!watching && now.overAt !== null && now.clock - now.overAt > (now.won ? WIN_MS : END_MS)) return give()
      request = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(request)
      clearTimeout(limit)
    }
  }, [])

  // Miejsce liczone w obrębie pola, bo pod sabotażem Lustro ekran jest odwrócony.
  const place = (event: PointerEvent) => ({ x: event.nativeEvent.offsetX / event.currentTarget.clientWidth, y: event.nativeEvent.offsetY / event.currentTarget.clientWidth })

  function press(event: PointerEvent<HTMLDivElement>) {
    efekty.unlock()
    // Kto bije dwoma kciukami na zmianę, nie traci ciosów: poprzedni palec oddaje swój od razu.
    if (finger.current && !finger.current.used && !event.isPrimary) move('hit')
    touched.current = true
    finger.current = { id: event.pointerId, ...place(event), used: false }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Palec zdążył już zniknąć.
    }
  }
  function drag(event: PointerEvent) {
    const from = finger.current
    if (!from || from.id !== event.pointerId || from.used) return
    const at = place(event)
    const dx = at.x - from.x
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(at.y - from.y) * 0.7) return
    from.used = true
    move(dx < 0 ? -1 : 1)
  }
  function release(event: PointerEvent) {
    efekty.unlock()
    const from = finger.current
    if (!from || from.id !== event.pointerId) return
    finger.current = null
    if (!from.used) move('hit')
  }
  function cancel(event: PointerEvent) {
    if (finger.current?.id === event.pointerId) finger.current = null
  }
  function move(kind: 'hit' | -1 | 1) {
    fight.current = act(fight.current!, kind)
  }

  const { fight: now, word } = frame
  const life = now.hp / now.rules.hp
  const rest = Math.ceil((FIGHT_MS - now.clock) / 1000)
  const over = now.overAt !== null
  const band = !over ? '' : !now.won ? 'BAR ZAMKNIĘTY' : now.clock - now.overAt! > BAND_MS ? 'WYPROSZONY' : ''
  const hint = !over && now.hits === 0 && !now.attack && now.diedAt === null && !isIntro(now) ? 'Stukaj!' : ''
  const intro = isIntro(now)

  return (
    <div className={css.game} {...(!watching && { onPointerDown: press, onPointerMove: drag, onPointerUp: release, onPointerCancel: cancel })}>
      <Scene fight={now} bits={frame.bits} cracks={frame.cracks} bg={me.bg} ink={me.ink} view={frame.view} teach={now.dodges < 2} />
      <div className={css.rage} style={{ opacity: now.rageAt !== null && !over ? 0.75 + Math.sin(now.clock / 150) * 0.25 : 0 }} />
      <div className={css.calm} style={{ opacity: now.slow > 0 && now.diedAt === null && !now.won ? 1 : 0 }} />
      <div className={css.flash} style={{ opacity: frame.flash }} />

      <Tabliczka label="">
        <svg className={css.soul} viewBox="-20 -52 40 62" stroke="var(--ink)" strokeWidth={6} strokeLinejoin="round" aria-hidden="true">
          <path d="M0-46Q20-18 14-6 8 4 0 4-8 4-14-6-20-18 0-46Z" fill={SOUL} />
        </svg>
        <span data-testid="klient-dusze">{Math.round(frame.shown)}</span>
        {now.boost > 1 && (
          <b key={now.boost} className={css.boost}>
            {times(now.boost)}
          </b>
        )}
      </Tabliczka>
      <span className={css.boss}>Ostatni klient</span>
      <div className={css.life}>
        <b style={{ transform: `scaleX(${life})` }} />
        <i style={{ transform: `scaleX(${life})` }} />
      </div>

      {intro && (
        <div className={css.name}>
          <p>Ostatni klient</p>
          <small>Władca Dolewek</small>
        </div>
      )}
      <div data-testid="klient-text">
        {word.text ? (
          <div className={css.krzyk}>
            <Okrzyk key={word.id} ton={word.ton}>
              {word.text}
            </Okrzyk>
          </div>
        ) : (
          hint && <Podpowiedz>{hint}</Podpowiedz>
        )}
      </div>
      {!over && rest <= 5 && now.diedAt === null && (
        <p key={rest} className={css.count}>
          {rest}
        </p>
      )}
      <div key={frame.weak} className={`${css.stamina} ${frame.weak ? css.no : ''}`} style={{ width: `${now.max * 0.72}%`, opacity: intro || hint ? 0 : 1 }}>
        <i className={now.stamina < ROLL_COST ? css.low : ''} style={{ transform: `scaleX(${clamp(now.stamina / now.max)})` }} />
        {/* Kreska pokazuje, ile trzeba zostawić na unik. */}
        <span style={{ left: `${((ROLL_COST + 1) / now.max) * 100}%` }} />
      </div>

      {now.diedAt !== null && (
        <div className={`${css.end} ${css.dead}`}>
          <Okrzyk ton="bad">NIE ŻYJESZ</Okrzyk>
          <p>{frame.why}</p>
        </div>
      )}
      {band && (
        <div className={css.end}>
          <Okrzyk ton={now.won ? 'good' : 'bad'}>{band}</Okrzyk>
          <p>{now.won ? `Dusze: ${now.souls}` : now.souls ? `Dusze: ${now.souls}. Klient został na noc` : 'Klient został na noc'}</p>
        </div>
      )}
    </div>
  )
}
