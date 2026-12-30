import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  BOSS_AT, CHAIN, DOORS, HEIGHT, KINDS, PLAY_MS, POWER_MS, STEP_MS, TOP, WIDTH, helperAt, kingMood, multiplierOf, newWorld, server, step, teamScore,
  type Event, type Input, type Power, type State, type Stick,
} from './logic.ts'
import { Replay, packPicture, resume } from './obraz.ts'
import { POWER_COLOR, SPLAT, drawDoor, drawRoom, drawSplat, sprites, type Picture } from './rysunki.ts'
import { music, sound, unlock } from './sound.ts'
import css from './nalot.module.css'

/** Ile ściany widać co najmniej wokół sali, w kratkach. */
const RIM = 0.62
const SEND_MS = 120
/** Bez nowego obrazu przez tyle ms gra gracza stoi. */
const STALE_MS = 1500
/** Widz siedzi obok gracza, więc drugi raz tych samych dźwięków nie potrzebuje. */
const QUIET = Object.fromEntries(Object.keys(sound).map((name) => [name, () => {}])) as unknown as typeof sound
/** Kciuk, w pikselach: od kiedy obraca, od kiedy idzie i jak daleko od środka gałki może być. */
const AIM = 3
const GO = 9
const REACH = 24
const NAMES: Record<Power, string> = { trojka: 'Potrójny strzał!', wiatrak: 'Wiatrak!', seria: 'Seria!', fala: 'Bum!', przebicie: 'Na wylot!', tarcza: 'Tarcza!', lod: 'Mróz!', pomocnik: 'Pomocnik!' }

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const latest = useRef(state)
  latest.current = state
  /** Dotknął ekranu, choć grał inny telefon: wrócił po odświeżeniu strony i przejmuje grę. Widzowi dotyk zatrzymuje nakładka. */
  const taken = useRef(false)
  const [stale, setStale] = useState<string | null>(null)
  const [key] = useState(() => Math.floor(performance.now() * 1000) + 1)

  const frame = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const floor = useRef<HTMLCanvasElement>(null)
  const field = useRef<HTMLCanvasElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const gun = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLElement>(null)
  const power = useRef<HTMLDivElement>(null)
  const chainBar = useRef<HTMLElement>(null)
  const bossBar = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLDivElement>(null)

  const stick = useRef<Stick>({ angle: null, walk: false })
  const touch = useRef<{ id: number; x: number; y: number } | null>(null)
  const [moved, setMoved] = useState(false)
  const [hud, setHud] = useState({ score: 0, multiplier: 1 })
  const [down, setDown] = useState(false)
  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  const remote = state.runs.find(({ id }) => id === me.id)
  const watching = remote !== undefined && remote.key !== 0 && remote.key !== key && !taken.current
  const mine = Math.max(hud.score, remote?.score ?? 0)
  const runs = state.runs.map((run) => (run.id === me.id && !state.over ? { ...run, score: mine } : run))

  useEffect(() => {
    if (state.over) return
    const world = newWorld(difficulty, handicap, seed)
    const random = seededRandom(seed + 5)
    const slow = calm()
    let unit = 40
    let pictures = sprites(80)
    let sharp = 1
    const paper = floor.current?.getContext('2d') ?? null
    const ctx = field.current?.getContext('2d') ?? null
    const splats: { x: number; y: number; kind: keyof typeof KINDS; roll: number }[] = []

    // Sala stoi u góry, a pod nią zostaje miejsce na kciuk. Przy zmianie wielkości rysuje się od nowa.
    const fit = () => {
      const box = frame.current
      if (!box || !paper || !ctx) return
      const [wide, tall] = [box.clientWidth, box.clientHeight]
      unit = Math.min(wide / (WIDTH + RIM * 2), tall / (HEIGHT + RIM * 2))
      sharp = Math.min(2, window.devicePixelRatio || 1)
      const left = (wide / unit - WIDTH) / 2
      const top = Math.min((tall / unit - HEIGHT) / 2, 1.6)
      box.style.setProperty('--unit', `${unit}px`)
      stage.current!.style.transform = `translate(${left * unit}px, ${top * unit}px)`
      for (const canvas of [floor.current!, field.current!]) {
        canvas.width = Math.round(wide * sharp)
        canvas.height = Math.round(tall * sharp)
      }
      for (const one of [paper, ctx]) one.setTransform(unit * sharp, 0, 0, unit * sharp, left * unit * sharp, top * unit * sharp)
      pictures = sprites(unit * sharp)
      drawRoom(paper, { left: -left, top: -top, right: wide / unit - left, bottom: tall / unit - top }, world.tables, seededRandom(seed))
      for (const splat of splats) drawSplat(paper, splat.x, splat.y, splat.kind, seededRandom(splat.roll))
    }
    fit()
    const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    if (frame.current) watcher?.observe(frame.current)

    interface Bit { x: number; y: number; vx: number; vy: number; size: number; color: string; born: number; life: number }
    const bits: Bit[] = []
    const words: { x: number; y: number; text: string; born: number; big: boolean }[] = []
    /** Drzwi jak na sprężynie: wychylenie i prędkość. */
    const doors = DOORS.map(() => ({ open: 0, speed: 0 }))
    /** Szkodnik znika w błysku, a nie w jednej klatce. */
    const ghosts: { kind: keyof typeof KINDS; x: number; y: number; angle: number; born: number; good: boolean }[] = []
    let stepAt = 0
    const rings: { x: number; y: number; far: number; color: string; born: number }[] = []
    const burst = (x: number, y: number, color: string, many: number, speed: number) => {
      if (slow) return
      for (let i = 0; i < many && bits.length < 140; i++) {
        const angle = random() * 2 * Math.PI
        const fast = speed * (0.4 + random() * 0.8)
        bits.push({ x, y, vx: Math.cos(angle) * fast, vy: Math.sin(angle) * fast, size: 0.06 + random() * 0.1, color: i % 4 ? color : '#fff', born: world.time, life: 260 + random() * 260 })
      }
    }

    const beganAt = performance.now()
    let before = beganAt
    let rest = 0
    let sentAt = 0
    let shake = 0
    let kick = 0
    let shown = { score: 0, multiplier: 1, down: false }
    const replay = new Replay()
    let guest = false
    let ready = true
    let wasStale: string | null = null
    const tell = (now: number) => {
      sentAt = now
      const input: Input = { score: world.score, chain: world.chain, down: world.time < world.downUntil, key, picture: packPicture(world) }
      send(input)
    }
    let loop = requestAnimationFrame(function draw() {
      loop = requestAnimationFrame(draw)
      const now = performance.now()
      const gone = Math.min(100, now - before)
      before = now
      const live = latest.current
      const run = live.runs.find(({ id }) => id === me.id)
      guest = run !== undefined && run.key !== 0 && run.key !== key && !taken.current
      const ear = guest ? QUIET : sound
      const show = (events: Event[], old: number) => {
          for (const event of events) {
            const { x, y } = event
            if (event.type === 'shot') {
              kick = 1
              ear.shot()
            } else if (event.type === 'block') burst(x, y, '#ffe0a8', 3, 2)
            else if (event.type === 'enter') {
              const king = event.kind === 'krol'
              burst(x, y, '#d9c8e8', king ? 26 : 4, king ? 5 : 2)
              if (king) {
                rings.push({ x, y, far: 3.5, color: '#ff4f5e', born: world.time })
                shake = 1
                ear.boom()
              }
            } else if (event.type === 'flee') {
              burst(x, y, '#d9c8e8', 4, 4)
              ghosts.push({ kind: event.kind, x, y, angle: 0, born: world.time, good: false })
            }
            else if (event.type === 'hit') {
              burst(x, y, SPLAT[event.kind], 3, 3)
              ear.hit()
            } else if (event.type === 'kill') {
              const king = event.kind === 'krol'
              ghosts.push({ kind: event.kind, x, y, angle: world.aim, born: world.time, good: true })
              burst(x, y, SPLAT[event.kind], king ? 50 : 12, king ? 8 : 5)
              words.push({ x, y, text: `+${event.points}`, born: world.time, big: event.points > 9 })
              const splat = { x, y, kind: event.kind, roll: Math.floor(random() * 1e6) }
              splats.push(splat)
              if (paper) drawSplat(paper, x, y, event.kind, seededRandom(splat.roll))
              ear.kill(world.chain)
              shake = Math.max(shake, king ? 1 : 0.18)
              if (king) {
                rings.push({ x, y, far: 5, color: '#ffd21f', born: world.time })
                say('Król padł!', 'good')
                ear.boom()
              }
            } else if (event.type === 'power') {
              rings.push({ x, y, far: 1.6, color: POWER_COLOR[event.power], born: world.time })
              say(NAMES[event.power], 'good')
              ear.power()
            } else if (event.type === 'boom') {
              rings.push({ x, y, far: 12, color: '#fff6cf', born: world.time }, { x, y, far: 9, color: '#ffb32e', born: world.time + 60 })
              shake = 1
              ear.boom()
              if (!slow) flash.current?.animate?.([{ opacity: 0.5 }, { opacity: 0 }], 260)
            } else if (event.type === 'shield') {
              rings.push({ x, y, far: 3, color: '#4fe08a', born: world.time })
              say('Tarcza pękła!', 'ok')
              shake = 0.5
              ear.hit()
            } else if (event.type === 'boss') {
              say('Król szczurów!', 'bad')
              ear.boss()
              if (!guest) music.hurry(true)
              shake = 0.6
            } else if (event.type === 'hurt') {
              burst(x, y, me.bg, 18, 6)
              rings.push({ x, y, far: 3, color: '#ff4f5e', born: world.time })
              shake = 1
              ear.hurt()
              if (!guest) navigator.vibrate?.(70)
              if (old > 1) say('Seria przepadła!', 'bad')
            }
          }
          const fresh = multiplierOf(world.chain)
          if (fresh > old) {
            say(`Punkty ×${fresh}!`, 'good')
            ear.level()
          }
      }
      if (guest) {
        const events: Event[] = []
        const old = multiplierOf(world.chain)
        replay.push(run?.picture, now)
        ready = replay.play(world, now, events)
        show(events, old)
      }
      const stands = guest && now - replay.cameAt > STALE_MS && now - beganAt > STALE_MS
      // Kto nie dostał żadnego obrazu, sam jest tym graczem: właśnie odświeżył stronę.
      const nowStale = !stands ? null : ready ? 'Gracz zaraz wróci' : 'Dotknij, żeby grać!'
      if (nowStale !== wasStale) setStale((wasStale = nowStale))
      if (live.time > 0 && !guest) {
        ready = true
        // Wrócił w środku gry: fale nie zaczynają się od nowa.
        if (live.time - world.time - rest > STALE_MS) {
          rest = 0
          resume(world, live.time, run?.score ?? 0)
        }
        rest += gone
        while (rest >= STEP_MS) {
          rest -= STEP_MS
          const old = multiplierOf(world.chain)
          show(step(world, stick.current), old)
        }
        if (!music.playing()) {
          music.hurry(world.time > BOSS_AT)
          music.start()
        }
        music.tick()
        if (now - sentAt > SEND_MS) tell(now)
      }
      const time = world.time
      const isDown = time < world.downUntil
      const next = { score: world.score, multiplier: multiplierOf(world.chain), down: isDown }
      if (next.score !== shown.score || next.multiplier !== shown.multiplier) setHud(next)
      if (next.down !== shown.down) setDown(isDown)
      shown = next

      // Postać i broń to osobne warstwy, reszta jest na płótnie.
      shake *= 0.86 ** (gone / 16)
      kick *= 0.75 ** (gone / 16)
      if (field.current) field.current.style.transform = slow || shake < 0.03 ? '' : `translate(${Math.sin(now / 17) * shake * 6}px, ${Math.cos(now / 13) * shake * 6}px)`
      const bob = world.walking ? Math.abs(Math.sin(time / 85)) * 0.13 : Math.sin(time / 260) * 0.02
      if (hero.current) {
        hero.current.style.transform = `translate(${world.x * unit}px, ${(world.y - bob) * unit}px) rotate(${isDown ? 80 : world.walking ? Math.sin(time / 85) * 7 : 0}deg)`
        hero.current.style.opacity = !isDown && time < world.safeUntil && Math.floor(time / 90) % 2 ? '0.35' : ready ? '1' : '0'
      }
      if (gun.current) {
        const far = 0.42 - kick * 0.16
        gun.current.style.transform = `translate(${(world.x + Math.cos(world.aim) * far) * unit}px, ${(world.y + 0.08 + Math.sin(world.aim) * far) * unit}px) rotate(${world.aim}rad) scaleY(${Math.cos(world.aim) < 0 ? -1 : 1})`
        gun.current.style.visibility = isDown || !ready ? 'hidden' : 'visible'
        gun.current.style.zIndex = Math.sin(world.aim) < -0.3 ? '1' : '3'
      }
      if (power.current) {
        power.current.style.visibility = world.power ? 'visible' : 'hidden'
        power.current.style.transform = `translate(${world.x * unit}px, ${(world.y + 0.72) * unit}px) scaleX(${world.power ? (world.powerUntil - time) / POWER_MS : 0})`
        if (world.power) power.current.style.background = POWER_COLOR[world.power]
      }
      if (chainBar.current) chainBar.current.style.transform = `scaleX(${next.multiplier >= TOP ? 1 : (world.chain % CHAIN) / CHAIN})`
      const king = world.enemies.find(({ kind }) => kind === 'krol')
      if (bossBar.current) {
        bossBar.current.style.visibility = king ? 'visible' : 'hidden'
        if (king) bossBar.current.style.setProperty('--left', `${king.hp / KINDS.krol.hp}`)
      }
      if (!ctx) return

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      ctx.restore()
      const put = ({ canvas, size }: Picture, x: number, y: number, angle = 0, scale = 1) => {
        ctx.save()
        ctx.translate(x, y)
        if (angle) ctx.rotate(angle)
        ctx.drawImage(canvas, (-size / 2) * scale, (-size / 2) * scale, size * scale, size * scale)
        ctx.restore()
      }
      const disc = (x: number, y: number, rx: number, ry: number, color: string) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.ellipse(x, y, rx, ry, 0, 0, 7)
        ctx.fill()
      }

      // Skrzydła otwierają się chwilę przed wejściem, a potem bujają się jeszcze parę razy.
      doors.forEach((door, i) => {
        let waiting = 0
        let boss = false
        for (let n = world.next; n < world.plan.length && world.plan[n]!.at < time + 1000; n++) {
          if (world.plan[n]!.door !== i) continue
          waiting++
          boss ||= world.plan[n]!.kind === 'krol'
        }
        const soon = world.plan.slice(world.next, world.next + 12).some((spawn) => spawn.door === i && spawn.at < time + 260)
        const passing = world.enemies.some((enemy) => !enemy.inside && enemy.door === i)
        const push = soon || passing ? 1 : waiting ? 0.16 + Math.sin(now / 45) * 0.06 : 0
        const part = Math.min(gone, 34) / 1000
        door.speed += ((push - door.open) * 260 - door.speed * 9) * part
        door.open += door.speed * part
        drawDoor(ctx, i, door.open, waiting, boss || world.enemies.some((enemy) => !enemy.inside && enemy.kind === 'krol' && enemy.door === i), now)
      })
      if (world.walking && time > stepAt) {
        stepAt = time + 150
        if (!slow) bits.push({ x: world.x, y: world.y + 0.38, vx: -Math.cos(world.angle), vy: -Math.sin(world.angle) - 0.4, size: 0.11, color: 'rgb(255 255 255 / 0.45)', born: time, life: 300 })
      }
      for (const drop of world.drops) {
        if (drop.until - time < 2000 && Math.floor(time / 130) % 2) continue
        disc(drop.x, drop.y + 0.42, 0.34, 0.1, 'rgb(10 5 25 / 0.45)')
        put(pictures.badge[drop.power], drop.x, drop.y - Math.abs(Math.sin(time / 220)) * 0.14, 0, 1.15)
      }
      if (ready) disc(world.x, world.y + 0.42, 0.42, 0.14, 'rgb(10 5 25 / 0.45)')
      // Linia celowania: krótka, żeby było widać, gdzie poleci korek.
      if (world.awake && !isDown) {
        for (let i = 0; i < 4; i++) {
          ctx.globalAlpha = 0.5 - i * 0.1
          disc(world.x + Math.cos(world.aim) * (1.25 + i * 0.42), world.y + Math.sin(world.aim) * (1.25 + i * 0.42), 0.055, 0.055, '#fff')
        }
        ctx.globalAlpha = 1
      }
      for (const enemy of world.enemies) {
        const fly = enemy.kind === 'mucha'
        const { size } = KINDS[enemy.kind]
        disc(enemy.x + 0.04, enemy.y + (fly ? 0.38 : size * 0.4), size * 0.95, size * 0.6, 'rgb(10 5 25 / 0.4)')
        if (enemy.power) {
          ctx.lineWidth = 0.09
          ctx.strokeStyle = POWER_COLOR[enemy.power]
          ctx.beginPath()
          ctx.arc(enemy.x, enemy.y, 0.58 + Math.sin(time / 110) * 0.06, 0, 7)
          ctx.stroke()
        }
        const beat = Math.floor((time + enemy.id * 60) / (fly ? 45 : 110)) % 2
        const mood = enemy.kind === 'krol' && enemy.inside ? kingMood(time - enemy.born) : 'idzie'
        const angry = mood === 'dygocze'
        const tremble = angry ? Math.sin(now / 12) * 0.07 : 0
        const cold = time < world.iceUntil && enemy.inside
        // Wychodzi z ciemności: rośnie i nabiera kolorów.
        const fresh = Math.min(1, (time - enemy.born) / 420)
        const scale = (0.6 + 0.4 * fresh) * (angry ? 1.08 : 1)
        put(time - enemy.hurt < 60 ? pictures.white[enemy.kind] : pictures.enemy[enemy.kind][cold ? 0 : beat]!, enemy.x + tremble, enemy.y, enemy.angle, scale)
        if (fresh < 1) {
          ctx.globalAlpha = 1 - fresh
          put(pictures.dark[enemy.kind], enemy.x, enemy.y, enemy.angle, scale)
          ctx.globalAlpha = 1
        }
        if (cold) {
          // Tuż przed końcem lód mruga.
          ctx.globalAlpha = world.iceUntil - time < 900 && Math.floor(time / 110) % 2 ? 0.25 : 0.65
          put(pictures.ice[enemy.kind], enemy.x, enemy.y, enemy.angle)
          ctx.globalAlpha = 1
        }
        if (mood === 'oszolomiony') {
          ctx.font = "400 0.6px 'Titan One', sans-serif"
          ctx.textAlign = 'center'
          ctx.lineJoin = 'round'
          ctx.lineWidth = 0.15
          ctx.strokeStyle = '#17120e'
          ctx.fillStyle = '#ffd21f'
          for (let i = 0; i < 3; i++) {
            const angle = time / 190 + (i / 3) * 2 * Math.PI
            ctx.strokeText('★', enemy.x + Math.cos(angle) * 0.85, enemy.y - 0.75 + Math.sin(angle) * 0.28)
            ctx.fillText('★', enemy.x + Math.cos(angle) * 0.85, enemy.y - 0.75 + Math.sin(angle) * 0.28)
          }
        }
        if (enemy.power) put(pictures.badge[enemy.power], enemy.x, enemy.y - 0.75, 0, 0.6)
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const ghost = ghosts[i]!
        const part = (time - ghost.born) / 190
        if (part >= 1) {
          ghosts.splice(i, 1)
          continue
        }
        ctx.globalAlpha = 1 - part
        put((ghost.good ? pictures.white : pictures.dark)[ghost.kind], ghost.x, ghost.y, ghost.angle, ghost.good ? 1 + part * 0.6 : 1 - part * 0.7)
        ctx.globalAlpha = 1
      }
      // Błysk przy szyjce butelki
      if (kick > 0.45 && !isDown) {
        const [cos, sin] = [Math.cos(world.aim), Math.sin(world.aim)]
        ctx.fillStyle = '#fff6cf'
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const angle = world.aim + (i / 10) * 2 * Math.PI
          const far = (i % 2 ? 0.1 : 0.27) * kick
          ctx.lineTo(world.x + cos * 1.02 + Math.cos(angle) * far, world.y + 0.08 + sin * 1.02 + Math.sin(angle) * far)
        }
        ctx.fill()
      }
      if (time < world.helperUntil && !isDown && (world.helperUntil - time > 1500 || Math.floor(time / 120) % 2)) {
        const spot = helperAt(world)
        disc(spot.x, spot.y + 0.32, 0.24, 0.08, 'rgb(10 5 25 / 0.45)')
        put(pictures.helper, spot.x, spot.y, 0, 0.85)
      }
      if (world.shield) {
        ctx.fillStyle = 'rgb(79 224 138 / 0.22)'
        ctx.strokeStyle = '#4fe08a'
        ctx.lineWidth = 0.09
        ctx.beginPath()
        ctx.arc(world.x, world.y, 0.8 + Math.sin(time / 160) * 0.04, 0, 7)
        ctx.fill()
        ctx.stroke()
      }
      // Celownik na tym, w kogo poleci korek.
      const target = world.awake && !isDown ? world.enemies.find(({ id }) => id === world.target) : undefined
      if (target) {
        const far = KINDS[target.kind].size + 0.2
        for (const [width, color] of [[0.15, '#17120e'], [0.07, '#fff']] as const) {
          ctx.lineWidth = width
          ctx.strokeStyle = color
          ctx.beginPath()
          for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * 2 * Math.PI + time / 500
            ctx.moveTo(target.x + Math.cos(angle) * far, target.y + Math.sin(angle) * far)
            ctx.arc(target.x, target.y, far, angle, angle + 0.8)
          }
          ctx.stroke()
        }
      }
      for (const shot of world.shots) {
        const angle = Math.atan2(shot.vy, shot.vx)
        ctx.globalAlpha = 0.35
        ctx.lineWidth = 0.14
        ctx.strokeStyle = shot.through ? '#c9b3ff' : '#fff6cf'
        ctx.beginPath()
        ctx.moveTo(shot.x, shot.y)
        ctx.lineTo(shot.x - Math.cos(angle) * 0.55, shot.y - Math.sin(angle) * 0.55)
        ctx.stroke()
        ctx.globalAlpha = 1
        put(pictures.cork, shot.x, shot.y, angle, shot.through ? 1.5 : 1)
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        const bit = bits[i]!
        const part = (time - bit.born) / bit.life
        if (part >= 1) {
          bits.splice(i, 1)
          continue
        }
        bit.x += (bit.vx * gone) / 1000
        bit.y += (bit.vy * gone) / 1000
        bit.vx *= 0.94
        bit.vy *= 0.94
        disc(bit.x, bit.y, bit.size * (1 - part * 0.7), bit.size * (1 - part * 0.7), bit.color)
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i]!
        const part = (time - ring.born) / 420
        if (part >= 1) rings.splice(i, 1)
        if (part < 0 || part >= 1) continue
        ctx.globalAlpha = 1 - part
        ctx.lineWidth = 0.5 * (1 - part) + 0.05
        ctx.strokeStyle = ring.color
        ctx.beginPath()
        ctx.arc(ring.x, ring.y, ring.far * (1 - (1 - part) ** 2), 0, 7)
        ctx.stroke()
        ctx.globalAlpha = 1
      }
      ctx.textAlign = 'center'
      ctx.lineJoin = 'round'
      for (let i = words.length - 1; i >= 0; i--) {
        const word = words[i]!
        const part = (time - word.born) / 650
        if (part >= 1) {
          words.splice(i, 1)
          continue
        }
        ctx.globalAlpha = Math.min(1, 3 - part * 3)
        ctx.font = `400 ${word.big ? 0.72 : 0.5}px 'Titan One', sans-serif`
        ctx.lineWidth = 0.16
        ctx.strokeStyle = '#17120e'
        ctx.fillStyle = word.big ? '#ffd21f' : '#fff'
        ctx.strokeText(word.text, word.x, word.y - 0.3 - part * 0.8)
        ctx.fillText(word.text, word.x, word.y - 0.3 - part * 0.8)
        ctx.globalAlpha = 1
      }
    })
    return () => {
      cancelAnimationFrame(loop)
      watcher?.disconnect()
      music.stop()
      if (world.time > 0 && !guest && !latest.current.over) tell(performance.now())
    }
  }, [state.over])

  /** Gałka idzie za kciukiem, więc zawrócić można od razu, a nie dopiero po powrocie do środka. */
  function steer(event: PointerEvent) {
    const grip = touch.current
    if (!grip || grip.id !== event.pointerId) return
    let [dx, dy] = [event.clientX - grip.x, event.clientY - grip.y]
    const far = Math.hypot(dx, dy)
    if (far > REACH) {
      grip.x += dx * (1 - REACH / far)
      grip.y += dy * (1 - REACH / far)
      ;[dx, dy] = [(dx / far) * REACH, (dy / far) * REACH]
    }
    if (far > AIM) stick.current = { angle: Math.atan2(dy, dx), walk: far > GO }
    else stick.current.walk = false
    if (far > GO) setMoved(true)
    place(dx, dy)
  }
  function place(dx: number, dy: number) {
    const box = frame.current?.getBoundingClientRect()
    if (!touch.current || !box || !knob.current || !thumb.current) return
    knob.current.style.transform = `translate(${touch.current.x - box.left}px, ${touch.current.y - box.top}px)`
    knob.current.style.opacity = '1'
    thumb.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  function press(event: PointerEvent) {
    unlock()
    if (state.over || touch.current) return
    if (watching) taken.current = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
    touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    place(0, 0)
  }
  function release(event: PointerEvent) {
    unlock()
    if (touch.current?.id !== event.pointerId) return
    touch.current = null
    // Bez kciuka stoi i strzela dalej w tę samą stronę.
    stick.current = { angle: stick.current.angle, walk: false }
    if (knob.current) knob.current.style.opacity = '0'
  }

  const last = state.time > PLAY_MS - 10_000 && !state.over
  useEffect(() => {
    if (last) say('Ostatnie 10 sekund!', 'ok')
  }, [last])

  const teams = server.scores({ ...state, time: Infinity })!
  const place_ = 1 + new Set(Object.values(teams).filter((score) => score > (teams[me.id] ?? 0))).size
  useEffect(() => {
    if (!state.over) return
    if (place_ === 1) sound.win()
    else sound.lose()
  }, [state.over])

  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const total = teamScore(runs, me.team)
  const { multiplier } = hud
  const table = [...runs].sort((a, b) => b.score - a.score || a.at - b.at)

  return (
    <div className={css.game} data-testid="nalot" onPointerDown={press} onPointerMove={steer} onPointerUp={release} onPointerCancel={release}>
      <div className={css.head}>
        <Tabliczka label={partner ? 'Punkty pary' : 'Punkty'}>
          <span key={total} className={css.points} data-testid="nalot-score">
            {total}
          </span>
        </Tabliczka>
        <div className={`${css.chain} ${multiplier > 1 ? css.hot : ''}`}>
          <b key={multiplier}>×{multiplier}</b>
          <span>
            <i ref={chainBar} />
          </span>
        </div>
      </div>
      <ol className={css.table} aria-label="Punkty graczy">
        {table.map((run, i) => {
          const player = players.find(({ id }) => id === run.id)
          if (!player) return null
          return (
            <li key={run.id} className={`${run.id === me.id ? css.me : ''} ${run.down ? css.fallen : ''}`} data-first={i === 0 && run.score > 0}>
              <Postac bg={player.bg} ink={player.ink} mood={run.down ? 'hit' : 'ok'} />
              <span>{run.score}</span>
            </li>
          )
        })}
      </ol>
      <div ref={frame} className={css.frame}>
        <canvas ref={floor} className={css.floor} />
        <canvas ref={field} className={css.field} />
        <div ref={stage} className={css.stage}>
          <div ref={power} className={css.power} />
          <div ref={hero} className={css.hero}>
            <Postac bg={me.bg} ink={me.ink} mood={down ? 'hit' : state.over && place_ === 1 ? 'happy' : 'ok'} />
          </div>
          <div ref={gun} className={css.gun}>
            <svg viewBox="-12 -20 74 40" aria-hidden="true">
              <path fill="#1f8f4d" stroke="#17120e" strokeWidth="6" strokeLinejoin="round" d="M-6-13H18C30-13 30-6 40-6h14V6H40C30 6 30 13 18 13H-6q-4 0-4-4V-9q0-4 4-4z" />
              <path fill="#ffd21f" d="M42-4h10v8H42z" />
              <path fill="#fff6e0" d="M0-10h13v20H0z" />
              <path fill="none" stroke="#8fe0a8" strokeWidth="3.5" strokeLinecap="round" d="M18-8q6 0 9 3" />
            </svg>
          </div>
        </div>
        <div ref={flash} className={css.flash} />
        <div ref={bossBar} className={css.boss}>
          <b>Król szczurów</b>
          <span>
            <i />
          </span>
        </div>
        {!state.over && (
          <div ref={knob} className={css.knob}>
            <i ref={thumb} />
          </div>
        )}
        {watching && stale && !state.over && <Podpowiedz>{stale}</Podpowiedz>}
        {!watching && !moved && !state.over && <Podpowiedz>Przesuń kciuk, żeby iść!</Podpowiedz>}
        {note && !state.over && (
          <div key={`okrzyk-${note.n}`} className={css.shout} data-testid="nalot-note">
            <Okrzyk ton={note.look} znika>
              <span className={note.text.length > 8 ? css.long : ''}>{note.text}</span>
            </Okrzyk>
          </div>
        )}
        {state.over && (
          <div className={css.ending}>
            <Okrzyk ton={place_ === 1 ? 'good' : 'ok'}>
              <span className={css.long}>{place_ === 1 ? 'Wygrywasz!' : `Miejsce ${place_}.`}</span>
            </Okrzyk>
          </div>
        )}
        {state.over && (
          <ol className={css.podium} data-testid="nalot-podium">
            {players
              .map((player) => ({ player, score: teams[player.id] ?? 0, sum: teamScore(runs, player.team) }))
              .sort((a, b) => b.score - a.score || Number(b.player.id === me.id) - Number(a.player.id === me.id))
              .slice(0, partner ? 2 : 3)
              .map(({ player, sum }) => (
                <li key={player.id} style={{ '--bg': player.bg } as CSSProperties}>
                  <Postac bg={player.bg} ink={player.ink} mood="happy" />
                  <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                    {player.id === me.id ? 'Ty' : player.name}
                  </Imie>
                  <span>{sum}</span>
                </li>
              ))}
          </ol>
        )}
      </div>
    </div>
  )
}
