import { useEffect, useRef, useState, type HTMLAttributes, type PointerEvent, type RefObject } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka } from '../wspolne/Klocki.tsx'
import css from './kurczak.module.css'
import { obraz, pokaz, zegar, type Obraz } from './podglad.ts'
import { COLS, PLAY_MS, gesture, newGame, press, rowAt, score, shift, step, type Game, type Lane, type Move } from './logic.ts'

const END_MS = 1100
/** Szerokość widoku w polach: kolumny gracza i po jednym polu na boki, żeby auto było widać, zanim dojedzie. */
const VIEW_COLS = COLS + 2
/** Głębokość rzędu i wysokość krawężnika względem szerokości pola. */
const ROW = 0.84
const CURB = 0.13
const INK = '#17120e'
const RED = '#d92b12'
/** Okrzyk szybko znika, bo zasłania ulicę przed kurczakiem. */
const SHOUT_MS = 800
const SHOUTS = ['ŁUP!', 'PLASK!', 'GDAAK!', 'AUĆ!']

interface Finger {
  screenX: number
  screenY: number
  fieldX: number
}

export function View(props: ViewProps) {
  return props.frame === undefined ? <Player {...props} /> : <Viewer key={`${props.me.id} ${props.seed}`} {...props} />
}

/** Rysuje grę w każdej klatce, a przed rysowaniem woła `tick`, które oddaje czas gry i to, czy palec jest na ekranie. */
function useScene(game: Game, scarf: string, tick: (scene: Scene) => { now: number; pressed: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [best, setBest] = useState(game.best)
  const [shout, setShout] = useState<Shout | null>(null)

  useEffect(() => {
    const node = canvas.current!
    const scene = new Scene(node, game, scarf, matchMedia('(prefers-reduced-motion: reduce)').matches, setShout)
    const resize = () => scene.resize(node.clientWidth, node.clientHeight)
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    resize()
    // Napisy na autach są w gotowych obrazkach, więc obrazki czekają na czcionkę.
    void document.fonts.load('40px "Titan One"').then(() => scene.forget())

    let frame = requestAnimationFrame(function draw() {
      const { now, pressed } = tick(scene)
      setBest(game.best)
      scene.draw(now, pressed)
      frame = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!shout) return
    const timer = setTimeout(() => setShout(null), SHOUT_MS)
    return () => clearTimeout(timer)
  }, [shout])

  return { canvas, best, setBest, shout }
}

function Player({ me, difficulty, handicap, seed, finish, share }: ViewProps) {
  const [game] = useState(() => newGame(seed, difficulty, handicap))
  const [started, setStarted] = useState(false)
  const [over, setOver] = useState(false)
  const start = useRef(0)
  const fingers = useRef(new Map<number, Finger>())
  const done = useRef(finish)
  done.current = finish
  const tell = useRef(share)
  tell.current = share

  useEffect(() => {
    start.current = performance.now()
    // Koniec pilnuje zegar, nie klatki: w schowanej karcie klatki stoją, a wynik i tak ma dojść.
    let timer = setTimeout(() => {
      step(game, PLAY_MS)
      setBest(game.best)
      setOver(true)
      timer = setTimeout(() => done.current(score(game)), END_MS)
    }, PLAY_MS)
    return () => clearTimeout(timer)
  }, [])

  const { canvas, best, setBest, shout } = useScene(game, me.bg, () => {
    const now = performance.now() - start.current
    const pressed = fingers.current.size > 0
    step(game, now)
    tell.current?.(obraz(game, now, pressed))
    return { now, pressed }
  })

  function hop(move: Move) {
    press(game, move, performance.now() - start.current)
    setStarted(true)
  }

  function read(event: PointerEvent, released: boolean): Move | null {
    const from = fingers.current.get(event.pointerId)!
    return gesture(event.clientX - from.screenX, event.clientY - from.screenY, event.nativeEvent.offsetX - from.fieldX, released)
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    fingers.current.set(event.pointerId, { screenX: event.clientX, screenY: event.clientY, fieldX: event.nativeEvent.offsetX })
  }

  // Przesunięcie działa od razu, bez czekania na puszczenie palca.
  function drag(event: PointerEvent) {
    if (!fingers.current.has(event.pointerId)) return
    const move = read(event, false)
    if (!move) return
    fingers.current.delete(event.pointerId)
    hop(move)
  }

  function up(event: PointerEvent) {
    if (!fingers.current.has(event.pointerId)) return
    const move = read(event, true) ?? 'up'
    fingers.current.delete(event.pointerId)
    hop(move)
  }

  const touch = {
    onPointerDown: down,
    onPointerMove: drag,
    onPointerUp: up,
    onPointerCancel: (event: PointerEvent) => fingers.current.delete(event.pointerId),
  }
  return <Screen canvas={canvas} touch={touch} best={best} started={started} over={over} shout={shout} />
}

/** Ekran widza: ta sama scena, a skoki i potrącenia przychodzą od grającego i idą z opóźnieniem zegara. */
function Viewer({ me, difficulty, handicap, seed, frame }: ViewProps) {
  const picture = useRef(frame as Obraz | null)
  const [clock] = useState(() => zegar(picture.current?.t))
  const [game] = useState(() => {
    const game = newGame(seed, difficulty, handicap)
    if (picture.current) pokaz(game, picture.current, clock.teraz())
    return game
  })
  const [over, setOver] = useState(false)
  const joined = useRef(false)

  useEffect(() => {
    picture.current = frame as Obraz | null
    if (picture.current) clock.dostroj(picture.current.t)
  }, [frame])

  const { canvas, best, shout } = useScene(game, me.bg, (scene) => {
    const now = clock.teraz()
    if (picture.current) {
      pokaz(game, picture.current, now)
      if (!joined.current) scene.join()
      joined.current = true
      setOver(now >= PLAY_MS)
    }
    return { now, pressed: picture.current?.pressed ?? false }
  })

  return <Screen canvas={canvas} best={best} started={!!(frame as Obraz | null)?.hops.length} over={over} shout={shout} />
}

interface ScreenProps {
  canvas: RefObject<HTMLCanvasElement | null>
  /** Widz nie ma dotyku. */
  touch?: HTMLAttributes<HTMLDivElement>
  best: number
  started: boolean
  over: boolean
  shout: Shout | null
}

function Screen({ canvas, touch, best, started, over, shout }: ScreenProps) {
  return (
    <div className={css.game} {...touch}>
      <canvas className={css.canvas} ref={canvas} />
      <Tabliczka label="Rząd">
        <span className={css.rows} key={best} data-testid="kurczak-rows">
          {best}
        </span>
      </Tabliczka>
      {!started && !over && (
        <Podpowiedz>
          Stuknij: skok
          <br />
          Przesuń: w bok
        </Podpowiedz>
      )}
      {shout && !over && (
        <div className={css.shout} key={shout.born}>
          <Okrzyk ton={shout.good ? 'good' : 'bad'}>{shout.text}</Okrzyk>
        </div>
      )}
      {over && <Okrzyk ton="good">Koniec!</Okrzyk>}
      {over && <Podpowiedz>Rząd {best}</Podpowiedz>}
    </div>
  )
}

interface Bit {
  x: number
  row: number
  z: number
  vx: number
  vz: number
  born: number
  life: number
  size: number
  color: string
}

interface Shout {
  text: string
  good: boolean
  born: number
}

/** Stała „losowość” ozdób, zależna tylko od miejsca. */
const speck = (a: number, b: number) => {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return value - Math.floor(value)
}


/** Gotowy obrazek i jego lewy górny róg względem punktu na ziemi, w pikselach ekranu. */
interface Image {
  canvas: HTMLCanvasElement
  left: number
  top: number
}

/**
 * Rysuje grę. Sama niczego nie rozstrzyga: czyta stan i czas. Auta, ozdoby i rzędy ulicy są gotowymi obrazkami,
 * bo rysowanie ich kształtów w każdej klatce było najdroższą częścią gry. Kształtami rysuje się tylko kurczak.
 */
class Scene {
  private readonly c: CanvasRenderingContext2D
  private width = 0
  private height = 0
  private cell = 1
  private camera = 0
  private last = 0
  private bits: Bit[] = []
  private density = 1
  private readonly images = new Map<string, Image>()
  private readonly rows = new Map<number, HTMLCanvasElement>()
  private hits = 0
  private best = 0
  private lastHop: Game['hop'] = null
  private landed = -Infinity

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly game: Game,
    private readonly scarf: string,
    private readonly calm: boolean,
    private readonly onShout: (shout: Shout) => void,
  ) {
    this.c = canvas.getContext('2d', { alpha: false })!
  }

  resize(width: number, height: number) {
    const density = (this.density = Math.min(2, devicePixelRatio || 1))
    this.width = width
    this.height = height
    this.cell = Math.min(width / VIEW_COLS, height / 9)
    this.canvas.width = Math.round(width * density)
    this.canvas.height = Math.round(height * density)
    this.c.setTransform(density, 0, 0, density, 0, 0)
    this.forget()
  }

  /** Obrazki zrobią się od nowa, w nowym rozmiarze albo z wczytaną czcionką. */
  forget() {
    this.images.clear()
    this.rows.clear()
  }

  /** Widz mógł wejść w środku gry: kamera staje od razu przy kurczaku, a dawne potrącenia i rekordy są bez okrzyku. */
  join() {
    this.hits = this.game.hits
    this.best = this.game.best
    this.camera = this.game.row
  }

  private snap(value: number) {
    return Math.round(value * this.density) / this.density
  }

  /** Stawia gotowy obrazek na ziemi w punkcie (x, y). `half` i `up` to jego zasięg w polach. */
  private stamp(key: string, x: number, y: number, half: number, up: number, dir: number, paint: (c: CanvasRenderingContext2D) => void) {
    const { cell, density } = this
    let image = this.images.get(key)
    if (!image) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(half * 2 * cell * density)
      canvas.height = Math.ceil((up + 0.4) * cell * density)
      const c = canvas.getContext('2d')!
      c.translate(canvas.width / 2, up * cell * density)
      c.scale(cell * density * dir, cell * density)
      pen(c)
      paint(c)
      image = { canvas, left: canvas.width / 2 / density, top: up * cell }
      this.images.set(key, image)
    }
    this.c.drawImage(image.canvas, this.snap(x - image.left), this.snap(y - image.top), image.canvas.width / density, image.canvas.height / density)
  }

  private x(col: number) {
    return this.width / 2 + (col - (COLS - 1) / 2) * this.cell
  }

  /** Przednia krawędź rzędu na ekranie. */
  private y(row: number) {
    return this.height * 0.7 - (row - this.camera) * this.cell * ROW
  }

  draw(now: number, pressed: boolean) {
    const { c, game, cell } = this
    if (!this.width || !this.height) return
    const dt = Math.min(100, now - this.last)
    this.last = now
    this.react(now)

    const hen = this.pose(now, pressed)
    this.camera += (hen.row - this.camera) * (1 - Math.exp(-dt / 130))

    c.save()
    const shake = this.calm ? 0 : Math.max(0, 1 - (now - game.hitAt) / 260)
    c.translate(Math.sin(now * 0.09) * shake * 7, Math.cos(now * 0.11) * shake * 7)

    const bottom = Math.floor(this.camera - (this.height * 0.3) / (cell * ROW)) - 2
    const top = Math.ceil(this.camera + (this.height * 0.7) / (cell * ROW)) + 1
    for (const row of this.rows.keys()) if (row < bottom || row > top) this.rows.delete(row)
    for (let row = top; row >= bottom; row--) this.ground(row)
    for (let row = top; row >= bottom; row--) {
      const here = Math.floor(hen.row + 0.001) === row
      // Rozpłaszczony leży pod kołami, więc auto rysuje się po nim.
      if (here && hen.flat) this.hen(hen, now)
      this.things(row, now)
      if (here && !hen.flat) this.hen(hen, now)
    }
    this.effects(now, dt)
    c.restore()
  }

  /** Zauważa lądowania, potrącenia i rekordy, i dorzuca do nich efekty. */
  private react(now: number) {
    const { game } = this
    if (this.lastHop && this.lastHop !== game.hop && game.hits === this.hits) {
      this.landed = now
      const { row, col } = this.lastHop
      for (let i = 0; i < 4; i++) this.bit(col, row, 0.05, (i - 1.5) * 1.2, 0.7, 260, 0.09, '#fff6e3', now)
    }
    this.lastHop = game.hop
    if (game.hits > this.hits) {
      this.hits = game.hits
      this.onShout({ text: SHOUTS[this.hits % SHOUTS.length]!, good: false, born: now })
      for (let i = 0; i < 14; i++)
        this.bit(game.hitX, game.hitRow, 0.4, (speck(i, this.hits) - 0.5) * 6, 1.5 + speck(this.hits, i) * 3, 900, 0.13, i % 4 ? '#fff6e3' : this.scarf, now)
    }
    if (Math.floor(game.best / 10) > Math.floor(this.best / 10))
      this.onShout({ text: `${Math.floor(game.best / 10) * 10}!`, good: true, born: now })
    this.best = game.best
  }

  private bit(x: number, row: number, z: number, vx: number, vz: number, life: number, size: number, color: string, born: number) {
    if (!this.calm) this.bits.push({ x, row, z, vx, vz, life, size, color, born })
  }

  /** Gdzie i w jakiej pozie jest kurczak. */
  private pose(now: number, pressed: boolean): Hen {
    const { game } = this
    const hen: Hen = { row: game.row, x: game.col, z: 0, wide: 1, tall: 1, spin: 0, face: 'up', look: 0, flat: false, dizzy: false, flap: 0 }

    if (now < game.stunUntil) {
      const part = (now - game.hitAt) / game.stunMs
      hen.face = 'down'
      hen.dizzy = true
      if (part < 0.4) {
        const flat = Math.min(1, part / 0.06)
        return { ...hen, row: game.hitRow, x: game.hitX, wide: 1 + flat * 0.55, tall: 1 - flat * 0.68, flat: true }
      }
      if (part < 0.8) {
        const fly = (part - 0.4) / 0.4
        const from = game.hitRow
        return {
          ...hen,
          row: from + (game.row - from) * fly,
          x: game.hitX + (game.col - game.hitX) * fly,
          z: Math.sin(fly * Math.PI) * 1.6,
          spin: this.calm ? 0 : fly * Math.PI * 4,
          flap: 1,
        }
      }
      return hen
    }

    const { hop } = game
    if (hop) {
      const part = Math.min(1, Math.max(0, (now - hop.start) / game.hopMs))
      const arc = 4 * part * (1 - part)
      const stuck = hop.row === hop.fromRow && hop.col === hop.fromCol
      hen.row = hop.fromRow + (hop.row - hop.fromRow) * part
      hen.x = hop.fromCol + (hop.col - hop.fromCol) * part
      if (stuck) {
        // Zderzenie z przeszkodą: krótkie szturchnięcie w jej stronę.
        hen.x += (hop.move === 'right' ? 0.16 : hop.move === 'left' ? -0.16 : 0) * arc
        hen.row += (hop.move === 'up' ? 0.14 : hop.move === 'down' ? -0.14 : 0) * arc
      }
      hen.z = arc * (stuck ? 0.12 : 0.42)
      hen.tall = 0.9 + arc * 0.28
      hen.wide = 1.08 - arc * 0.18
      hen.flap = arc
      hen.face = hop.move
      return hen
    }

    const since = now - this.landed
    const bounce = since < 140 ? 1 - since / 140 : 0
    const breath = this.calm ? 0 : Math.sin(now / 170) * 0.025
    hen.tall = pressed ? 0.8 : 1 - bounce * 0.24 + breath
    hen.wide = pressed ? 1.12 : 1 + bounce * 0.2 - breath
    // Czeka na krawężniku i porządnie rozgląda się w obie strony.
    if (since > 350) hen.look = Math.floor(now / 520) % 2 ? 1 : -1
    return hen
  }

  /** Rząd ulicy rysuje się raz, gdy wjeżdża na ekran. Potem tylko się przesuwa. */
  private ground(row: number) {
    const { cell, width, density } = this
    const above = cell * (ROW + CURB) + 4
    let canvas = this.rows.get(row)
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.width = Math.ceil((width + 40) * density)
      canvas.height = Math.ceil((above + 4) * density)
      const c = canvas.getContext('2d')!
      c.setTransform(density, 0, 0, density, 20 * density, above * density)
      this.paintRow(c, row)
      this.rows.set(row, canvas)
    }
    this.c.drawImage(canvas, -20, this.snap(this.y(row) - above), canvas.width / density, canvas.height / density)
  }

  private paintRow(c: CanvasRenderingContext2D, row: number) {
    const { cell, width } = this
    const front = 0
    const depth = cell * ROW
    const at = rowAt(this.game.street, row)
    const side = Math.ceil(width / 2 / cell) + 1
    const middle = (COLS - 1) / 2

    if (at.kind === 'pavement') {
      const lift = cell * CURB
      for (let col = middle - side; col <= middle + side; col++) {
        const inside = col >= 0 && col < COLS
        const even = (row + col) % 2 === 0
        c.fillStyle = inside ? (even ? '#8593c6' : '#7886ba') : even ? '#47568f' : '#3f4d84'
        c.fillRect(this.x(col - 0.5), front - depth - lift, cell + 1, depth + 1)
        // Jaśniejsza krawędź płyty od strony światła
        c.fillStyle = inside ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.08)'
        c.fillRect(this.x(col - 0.5) + 2, front - depth - lift + 2, cell - 4, 2)
        if (inside && speck(col, row + 0.5) < 0.16) {
          c.strokeStyle = 'rgba(23, 18, 14, 0.28)'
          c.lineWidth = 2
          c.beginPath()
          c.moveTo(this.x(col - 0.3), front - depth * 0.8)
          c.lineTo(this.x(col - 0.05), front - depth * 0.6)
          c.lineTo(this.x(col - 0.12), front - depth * 0.4)
          c.stroke()
        }
      }
      c.fillStyle = '#929daa'
      c.fillRect(-20, front - lift, width + 40, lift)
      c.fillStyle = '#d3dae2'
      c.fillRect(-20, front - lift, width + 40, lift * 0.45)
      c.fillStyle = INK
      for (let col = middle - side; col <= middle + side; col++) c.fillRect(this.x(col), front - lift, 2, lift)
      c.fillStyle = INK
      c.fillRect(-20, front - 2, width + 40, 3)
      if (rowAt(this.game.street, row + 1).kind === 'lane') c.fillRect(-20, front - depth - lift - 1, width + 40, 3)
      return
    }

    c.fillStyle = row % 2 ? '#2b2350' : '#33295f'
    c.fillRect(-20, front - depth - 1, width + 40, depth + 1)
    // Kałuże odbijają neony.
    c.fillStyle = speck(row, 2) < 0.5 ? 'rgba(255, 92, 168, 0.22)' : 'rgba(64, 200, 255, 0.2)'
    c.beginPath()
    c.ellipse(this.x(speck(row, 1) * COLS), front - depth * 0.45, cell * 0.7, depth * 0.24, 0, 0, Math.PI * 2)
    c.fill()
    if (rowAt(this.game.street, row + 1).kind === 'lane') {
      c.fillStyle = '#fff6e3'
      for (let col = middle - side; col <= middle + side; col++) c.fillRect(this.x(col) - cell * 0.22, front - depth - 2, cell * 0.44, 4)
    }
    // Strzałki na asfalcie: skąd jadą auta.
    c.strokeStyle = 'rgba(255, 246, 227, 0.3)'
    c.lineWidth = cell * 0.07
    c.lineJoin = 'round'
    for (const col of [0, middle, COLS - 1]) {
      const x = this.x(col)
      const reach = cell * 0.1 * at.dir
      c.beginPath()
      c.moveTo(x - reach, front - depth * 0.65)
      c.lineTo(x + reach, front - depth * 0.45)
      c.lineTo(x - reach, front - depth * 0.25)
      c.stroke()
    }
  }

  private things(row: number, now: number) {
    const { cell, width, game } = this
    const at = rowAt(game.street, row)
    const side = Math.ceil(width / 2 / cell) + 1
    const middle = (COLS - 1) / 2
    if (at.kind === 'lane') return this.traffic(at, row, now, middle - side, middle + side)
    for (let col = middle - side; col <= middle + side; col++) {
      const outside = col < 0 || col >= COLS
      if (!outside && !at.blocked.includes(col) && row !== -1) continue
      const x = this.x(col)
      const y = this.y(row) - cell * (CURB + 0.2)
      const kind = speck(row, col)
      // Latarnie co trzeci rząd, żeby słupy na siebie nie wchodziły.
      if (outside && row % 3 === 0) this.stamp('latarnia', x, y, 1, 1.8, 1, lamp)
      else if (kind < 0.6) this.stamp(`donica ${kind < 0.3}`, x, y, 0.6, 1.1, 1, (c) => planter(c, kind < 0.3))
      else this.stamp('skrzynki', x, y, 0.6, 1.2, 1, crates)
    }
  }

  private traffic(lane: Lane, row: number, now: number, from: number, to: number) {
    const time = Math.min(now, PLAY_MS) * this.game.pace
    const moved = shift(lane, time)
    const edge = from - 4
    lane.cars.forEach(({ at, len }, i) => {
      const first = (((moved + at - edge) % lane.period) + lane.period) % lane.period
      for (let x = edge + first; x < to + 2; x += lane.period) {
        if (x + len < from - 2) continue
        const bob = this.calm ? 0 : Math.sin(now / 60 + i * 2 + row) * 0.012
        const left = this.x(x + len / 2)
        const ground = this.y(row) - this.cell * (0.16 + bob)
        const tint = Math.floor(speck(row, i + 5) * 3)
        const { dir } = lane
        if (lane.vehicle === 'taxi') this.stamp(`taxi ${tint} ${dir}`, left, ground, 2.25, 1.3, dir, (c) => taxi(c, tint, dir))
        else if (lane.vehicle === 'scooter') this.stamp(`skuter ${tint} ${dir}`, left, ground, 1.85, 1.3, dir, (c) => scooter(c, tint))
        else if (lane.vehicle === 'bus') {
          // Cztery klatki podskoków w środku wystarczą.
          const beat = this.calm ? 0 : Math.floor(now / 150) % 4
          this.stamp(`bus ${beat} ${dir}`, left, ground, 3.05, 1.35, dir, (c) => bus(c, beat, dir))
        } else {
          const puff = this.calm ? 0 : Math.floor(now / 110) % 4
          this.stamp(`beczka ${puff} ${dir}`, left, ground, 1.15, 1.2, dir, (c) => keg(c, puff))
          const { c, cell } = this
          c.save()
          c.translate(left, ground - cell * 0.45)
          c.rotate((((time / 1000) * lane.speed) / 0.45 + i) * dir)
          this.stamp('dno', 0, 0, 0.45, 0.45, 1, lid)
          c.restore()
        }
      }
    })
  }

  /** Rysunek w polach zamiast pikseli: zero na ziemi, w górę minus. */
  private unit(x: number, y: number, dir: number, paint: () => void) {
    const { c, cell } = this
    c.save()
    c.translate(x, y)
    c.scale(cell * dir, cell)
    pen(c)
    paint()
    c.restore()
  }

  private hen(hen: Hen, now: number) {
    const { cell, game } = this
    const raised = (row: number) => (rowAt(game.street, row).kind === 'pavement' ? CURB : 0)
    const low = Math.floor(hen.row)
    const lift = raised(low) + (raised(low + 1) - raised(low)) * (hen.row - low)
    this.unit(this.x(hen.x), this.y(hen.row) - cell * (lift + 0.2), 1, () => chicken(this.c, hen, this.scarf, this.calm ? 0 : now))
  }

  private effects(now: number, dt: number) {
    const { c, cell } = this
    this.bits = this.bits.filter((bit) => now - bit.born < bit.life)
    for (const bit of this.bits) {
      bit.x += (bit.vx * dt) / 1000
      bit.vz -= (6 * dt) / 1000
      bit.z = Math.max(0, bit.z + (bit.vz * dt) / 1000)
      c.globalAlpha = Math.min(1, 2 * (1 - (now - bit.born) / bit.life))
      c.fillStyle = bit.color
      c.strokeStyle = INK
      c.lineWidth = 1.5
      c.beginPath()
      c.ellipse(this.x(bit.x), this.y(bit.row) - cell * (0.3 + bit.z), bit.size * cell, bit.size * cell * 0.55, bit.vx + now / 200, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    c.globalAlpha = 1
  }
}

/** Wspólny kontur wszystkich rysunków. */
function pen(c: CanvasRenderingContext2D) {
  c.lineWidth = 0.065
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.strokeStyle = INK
}

function write(c: CanvasRenderingContext2D, text: string, size: number, fill: string, outline = 0) {
  c.font = `400 ${size}px "Titan One", sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (outline) {
    c.strokeStyle = INK
    c.lineWidth = outline
    c.strokeText(text, 0, 0)
  }
  c.fillStyle = fill
  c.fillText(text, 0, 0)
}

/** Mały napis na aucie. Nie odwraca się razem z autem, a litery mają normalny rozmiar, bo z ułamkowym bywa różnie. */
function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, dir: number) {
  c.save()
  c.translate(x, y)
  c.scale(dir / 100, 1 / 100)
  write(c, text, size * 100, fill)
  c.restore()
}

function shape(c: CanvasRenderingContext2D, fill: string, path: () => void) {
  c.beginPath()
  path()
  c.fillStyle = fill
  c.fill()
  c.stroke()
}

const oval = (c: CanvasRenderingContext2D, fill: string, x: number, y: number, rx: number, ry = rx, turn = 0) =>
  shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2))

/** Klocek: przednia ściana i jaśniejszy wierzch. Wysokości liczone od ziemi w górę. */
function block(c: CanvasRenderingContext2D, left: number, right: number, low: number, high: number, depth: number, front: string, top: string) {
  shape(c, top, () => c.roundRect(left, -high - depth, right - left, depth + 0.12, 0.07))
  shape(c, front, () => c.roundRect(left, -high, right - left, high - low, 0.07))
  // Własny cień u dołu i blik u góry
  c.fillStyle = 'rgba(23, 18, 14, 0.2)'
  c.fillRect(left + 0.035, -low - (high - low) * 0.3, right - left - 0.07, (high - low) * 0.3 - 0.03)
  c.fillStyle = 'rgba(255, 255, 255, 0.45)'
  c.fillRect(left + 0.07, -high + 0.045, right - left - 0.14, 0.035)
}

function shadow(c: CanvasRenderingContext2D, half: number) {
  c.fillStyle = 'rgba(10, 5, 30, 0.45)'
  c.beginPath()
  c.ellipse(0, 0.02, half, 0.14, 0, 0, Math.PI * 2)
  c.fill()
}

function beam(c: CanvasRenderingContext2D, x: number, y: number) {
  c.fillStyle = 'rgba(255, 238, 140, 0.32)'
  c.beginPath()
  c.moveTo(x, -y)
  c.lineTo(x + 1.3, -y - 0.12)
  c.lineTo(x + 1.3, 0.1)
  c.lineTo(x, -y + 0.12)
  c.fill()
}

function wheel(c: CanvasRenderingContext2D, x: number, size = 0.16) {
  oval(c, INK, x, -size + 0.02, size)
  c.fillStyle = '#cfc8e8'
  c.beginPath()
  c.arc(x, -size + 0.02, size * 0.42, 0, Math.PI * 2)
  c.fill()
}

const PAINTS = [
  ['#ffc928', '#ffe27d'],
  ['#ff5ca8', '#ff9bcb'],
  ['#35d0a0', '#8cf0cf'],
] as const

function taxi(c: CanvasRenderingContext2D, tint: number, dir: number) {
  const [front, top] = PAINTS[tint]!
  beam(c, 0.86, 0.34)
  shadow(c, 0.95)
  block(c, -0.88, 0.88, 0.12, 0.5, 0.2, front, top)
  block(c, -0.55, 0.42, 0.56, 0.88, 0.14, front, top)
  shape(c, '#bff0ff', () => c.roundRect(-0.46, -0.81, 0.36, 0.24, 0.04))
  shape(c, '#bff0ff', () => c.roundRect(-0.02, -0.81, 0.36, 0.24, 0.04))
  c.fillStyle = INK
  for (let i = 0; i < 12; i++) c.fillRect(-0.8 + i * 0.135, -0.42 + (i % 2) * 0.06, 0.07, 0.06)
  wheel(c, -0.5)
  wheel(c, 0.5)
  oval(c, '#fff6c2', 0.82, -0.34, 0.07)
  shape(c, RED, () => c.rect(-0.9, -0.4, 0.08, 0.13))
  shape(c, '#fff', () => c.roundRect(-0.36, -1.18, 0.6, 0.24, 0.05))
  label(c, 'TAXI', -0.06, -1.05, 0.2, INK, dir)
}

function scooter(c: CanvasRenderingContext2D, tint: number) {
  const box = ['#ec8d14', '#b8325e', '#35b36b'][tint]!
  beam(c, 0.45, 0.5)
  shadow(c, 0.6)
  wheel(c, -0.36)
  wheel(c, 0.38)
  shape(c, '#ff7a3d', () => {
    c.moveTo(-0.5, -0.26)
    c.lineTo(-0.44, -0.44)
    c.lineTo(0.04, -0.42)
    c.lineTo(0.1, -0.24)
    c.lineTo(0.26, -0.62)
    c.lineTo(0.4, -0.6)
    c.lineTo(0.44, -0.24)
    c.lineTo(0.22, -0.12)
    c.lineTo(-0.2, -0.12)
    c.closePath()
  })
  block(c, -0.62, -0.14, 0.48, 0.9, 0.12, box, '#fff6e3')
  oval(c, '#fff', -0.38, -0.69, 0.11)
  shape(c, '#7b5cff', () => c.roundRect(-0.12, -0.86, 0.28, 0.46, 0.1))
  c.beginPath()
  c.moveTo(0.04, -0.74)
  c.lineTo(0.32, -0.64)
  c.stroke()
  oval(c, '#fff6e3', 0.04, -1.0, 0.19)
  shape(c, '#2b2350', () => c.roundRect(0.03, -1.06, 0.2, 0.12, 0.04))
  oval(c, '#fff6c2', 0.42, -0.52, 0.06)
}

/** Beczka toczy się bokiem do gracza. Kręcące się dno to osobny obrazek. */
function keg(c: CanvasRenderingContext2D, puff: number) {
  shadow(c, 0.5)
  for (let i = 0; i < 3; i++) oval(c, '#fffaf0', -0.58 - i * 0.17, -0.12 - Math.abs(Math.sin((puff * Math.PI) / 4 + i)) * 0.12, 0.13 - i * 0.03)
  oval(c, '#6e3d1c', 0, -0.62, 0.45)
  oval(c, '#d3dae2', 0, -0.45, 0.45)
}

function lid(c: CanvasRenderingContext2D) {
  oval(c, '#d08a48', 0, 0, 0.34)
  c.lineWidth = 0.04
  for (const y of [-0.12, 0.12]) {
    c.beginPath()
    c.moveTo(-0.31, y)
    c.lineTo(0.31, y)
    c.stroke()
  }
  oval(c, '#ffb32e', 0, 0.02, 0.13)
  oval(c, INK, 0, -0.23, 0.04)
}

function bus(c: CanvasRenderingContext2D, beat: number, dir: number) {
  beam(c, 1.68, 0.34)
  shadow(c, 1.75)
  block(c, -1.68, 1.68, 0.12, 0.98, 0.2, '#2586a6', '#63bcd6')
  c.fillStyle = '#ff5ca8'
  c.fillRect(-1.64, -0.42, 3.28, 0.1)
  for (let i = 0; i < 5; i++) {
    const x = -1.56 + i * 0.5
    shape(c, '#ffe98a', () => c.roundRect(x, -0.88, 0.42, 0.36, 0.05))
    // W środku trwa impreza.
    const jump = Math.abs(Math.sin((beat * Math.PI) / 4 + i * 1.3)) * 0.05
    c.fillStyle = '#5a2a82'
    c.beginPath()
    c.arc(x + 0.21, -0.68 - jump, 0.08, 0, Math.PI * 2)
    c.rect(x + 0.11, -0.6 - jump, 0.2, 0.08 + jump)
    c.fill()
  }
  shape(c, '#bff0ff', () => c.roundRect(1.02, -0.88, 0.56, 0.5, 0.05))
  wheel(c, -1.05, 0.18)
  wheel(c, 0.95, 0.18)
  oval(c, '#fff6c2', 1.6, -0.3, 0.07)
  shape(c, INK, () => c.roundRect(-0.6, -1.17, 1.2, 0.22, 0.04))
  label(c, 'NOCNY', 0, -1.05, 0.2, '#ffc928', dir)
}

function planter(c: CanvasRenderingContext2D, dark: boolean) {
  shadow(c, 0.42)
  oval(c, '#1f8a55', -0.17, -0.5, 0.2)
  oval(c, '#1f8a55', 0.18, -0.5, 0.2)
  oval(c, '#35b36b', 0, -0.68, 0.24)
  c.fillStyle = 'rgba(255, 255, 255, 0.4)'
  c.beginPath()
  c.ellipse(-0.08, -0.77, 0.08, 0.05, -0.5, 0, Math.PI * 2)
  c.fill()
  block(c, -0.36, 0.36, 0, 0.32, 0.1, dark ? '#a9662f' : '#d08a48', '#6e3d1c')
}

function crates(c: CanvasRenderingContext2D) {
  shadow(c, 0.42)
  for (const low of [0, 0.4]) {
    for (let i = 0; i < 3 && low; i++) {
      shape(c, '#35b36b', () => c.roundRect(-0.26 + i * 0.19, -1.02, 0.13, 0.3, 0.04))
      c.fillStyle = '#ffc928'
      c.fillRect(-0.24 + i * 0.19, -1.02, 0.09, 0.06)
    }
    block(c, -0.36, 0.36, low, low + 0.38, low ? 0.02 : 0.1, low ? '#d08a48' : '#a9662f', '#d08a48')
    shape(c, '#fff6e3', () => c.roundRect(-0.14, -low - 0.27, 0.28, 0.11, 0.05))
  }
}

function lamp(c: CanvasRenderingContext2D) {
  c.fillStyle = 'rgba(255, 246, 200, 0.45)'
  c.beginPath()
  c.ellipse(0, 0, 0.8, 0.34, 0, 0, Math.PI * 2)
  c.fill()
  block(c, -0.14, 0.14, 0, 0.12, 0.06, '#929daa', '#d3dae2')
  shape(c, '#929daa', () => c.rect(-0.04, -1.35, 0.08, 1.23))
  oval(c, '#fff6c2', 0, -1.46, 0.2)
}

interface Hen {
  row: number
  x: number
  z: number
  wide: number
  tall: number
  spin: number
  face: Move
  /** W którą stronę zerka: -1, 0 albo 1. */
  look: number
  flat: boolean
  dizzy: boolean
  flap: number
}

/** Pękaty kurczak w czerwonych trampkach i szaliku w kolorze gracza. */
function chicken(c: CanvasRenderingContext2D, hen: Hen, scarf: string, now: number) {
  const { face, flap, dizzy } = hen
  const cream = '#fff6e3'
  shadow(c, 0.36 * hen.wide * (1 - hen.z * 0.25))
  c.save()
  c.translate(0, -hen.z)
  if (hen.spin) {
    c.translate(0, -0.45)
    c.rotate(hen.spin)
    c.translate(0, 0.45)
  }
  const side = face === 'left' || face === 'right'
  c.scale(hen.wide * (face === 'left' ? -1 : 1), hen.tall)

  const feet = side ? [-0.12, 0.14] : [-0.15, 0.15]
  feet.forEach((x, i) => {
    const kick = flap * (i ? 0.05 : -0.05)
    shape(c, RED, () => c.roundRect(x - 0.12, -0.13 + kick, side ? 0.28 : 0.24, 0.15, 0.06))
    c.fillStyle = '#fff'
    c.fillRect(x - 0.09, -0.03 + kick, side ? 0.22 : 0.18, 0.035)
  })

  const tail = () => {
    const x = side ? -0.34 : 0
    for (const lean of [-0.5, 0.5, 0]) oval(c, '#ffb35c', x + lean * 0.24, -0.4 - (lean ? 0 : 0.05), 0.09, 0.17, lean + (side ? -0.7 : 0))
  }
  if (face !== 'up') tail()
  oval(c, cream, 0, -0.4, 0.35, 0.32)
  if (face === 'up') tail()

  const wave = 0.35 + flap * 1.2
  if (side) oval(c, '#ffe2b0', -0.05, -0.4 - flap * 0.08, 0.17, 0.11, -wave * 0.6)
  else {
    oval(c, '#ffe2b0', -0.34 - flap * 0.06, -0.42 - flap * 0.08, 0.09, 0.17, wave)
    oval(c, '#ffe2b0', 0.34 + flap * 0.06, -0.42 - flap * 0.08, 0.09, 0.17, -wave)
  }

  for (const [x, y] of [[-0.11, -1.02], [0.11, -1.02], [0, -1.07]] as const) oval(c, RED, x, y, 0.085)
  const beak = (x: number, y: number, reach: number) =>
    shape(c, '#ff9a1f', () => {
      c.moveTo(x, y - 0.07)
      c.lineTo(x + reach, y + 0.01)
      c.lineTo(x, y + 0.08)
      c.closePath()
    })
  const look = face === 'up' ? hen.look : 0
  if (look) beak(look * 0.18, -0.82, look * 0.2)
  oval(c, cream, 0, -0.82, 0.25, 0.23)

  const eye = (x: number) => {
    if (!dizzy) {
      c.fillStyle = INK
      c.beginPath()
      c.ellipse(x, -0.86, 0.04, 0.06, 0, 0, Math.PI * 2)
      c.fill()
      return
    }
    c.beginPath()
    c.moveTo(x - 0.05, -0.91)
    c.lineTo(x + 0.05, -0.81)
    c.moveTo(x + 0.05, -0.91)
    c.lineTo(x - 0.05, -0.81)
    c.stroke()
  }
  if (face === 'down') {
    eye(-0.11)
    eye(0.11)
    shape(c, '#ff9a1f', () => {
      c.moveTo(-0.08, -0.79)
      c.lineTo(0.08, -0.79)
      c.lineTo(0, -0.67)
      c.closePath()
    })
  } else if (side) {
    beak(0.21, -0.81, 0.2)
    eye(0.1)
  } else if (look) eye(look * 0.17)

  // Koniec szalika powiewa, przód zasłania szyję.
  const flutter = Math.sin(now / 110) * 0.05 + flap * 0.12
  const back = side ? -0.2 : 0.12
  shape(c, scarf, () => {
    c.moveTo(back - 0.07, -0.6)
    c.quadraticCurveTo(back - 0.1 - flutter, -0.42, back - 0.09 - (side ? 0.2 : 0) - flutter, -0.24 - flap * 0.15)
    c.lineTo(back + 0.09 - (side ? 0.2 : 0) - flutter, -0.22 - flap * 0.15)
    c.quadraticCurveTo(back + 0.1, -0.42, back + 0.08, -0.6)
    c.closePath()
  })
  shape(c, scarf, () => c.roundRect(-0.28, -0.68, 0.56, 0.16, 0.08))
  c.restore()

  if (!dizzy) return
  for (let i = 0; i < 3; i++) {
    const angle = now / 180 + (i * Math.PI * 2) / 3
    oval(c, '#ffc928', Math.cos(angle) * 0.4, -hen.z - 1.15 * hen.tall - 0.1 + Math.sin(angle) * 0.1, 0.07)
  }
}
