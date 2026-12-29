import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { jedz, nowyKierowca, odepchnij, traf, TUNE, zryw, type EvTyp, type Kierowca } from './fizyka.ts'
import { kolejnosc, losuj } from './logic.ts'
import { torOf, VM } from './tor.ts'
import type { Aktor, Przedmiot, Ruch, Scena, State, Strzal, Wozek, Zdarzenie } from './typy.ts'

/** Co widać i słychać na tym telefonie: własna jazda i to, co przyszło z serwera. */
export type Znak = EvTyp | 'box' | 'got' | 'aim' | 'dodge' | 'shield' | 'spin' | 'bump' | 'use'

const SEND_MS = 50
/** Świeży telefon bez odpowiedzi serwera przez tyle ms uznaje, że tylko ogląda. */
const WATCH_MS = 1_500
/** Dalej w przyszłość nie zgadujemy: po zerwaniu cudze wózki mają zwolnić, a nie odlecieć. */
const MAX_AGE_MS = 450
/** Gdy serwer widzi mój wózek o tyle dalej, to znaczy, że jechał beze mnie, i zaczynam stamtąd. */
const ADOPT = 20
/** Od tylu sekund przed trafieniem strzał już nie skręca, więc odbicie w bok ratuje. */
const LOCK_S = 0.8
const PHYSICS_S = 1 / 120

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
const round = (x: number) => Math.round(x * 1000) / 1000

interface Opcje {
  me: MinigamePlayer
  players: MinigamePlayer[]
  difficulty: number
  handicap: number
  seed: number
  /** Rozpoznaje ten telefon, inne po każdym wejściu do gry. */
  run: string
  now: number
  send(ruch: Ruch): void
  znak(typ: Znak, n?: number, czym?: Przedmiot): void
  /** Coś się stało przy stole, np. ktoś oberwał kapslem. */
  zdarzenie(ev: Zdarzenie): void
}

/** Strzał we mnie. O tym, czy trafił, decyduje mój telefon, bo tylko on wie, gdzie naprawdę jestem. */
interface Zagrozenie extends Strzal {
  /** Z jakiej odległości za mną wystartował. */
  gap: number
}

export type Wyscig = ReturnType<typeof stworzWyscig>

/**
 * Wyścig widziany z jednego telefonu. Własny wózek jedzie tu od razu, bez czekania na serwer, a cudze są
 * przesunięte do przodu o wiek ich ostatniego stanu, żeby na obu telefonach było widać to samo mijanie.
 */
export function stworzWyscig({ me, players, difficulty, handicap, seed, run, now: born, send, znak, zdarzenie }: Opcje) {
  const tor = torOf(seed)
  const random = seededRandom(seed)
  const hard = difficulty
  const names = new Map(players.map(({ id, name }) => [id, name]))
  const scena: Scena = {
    t: 0,
    k: [],
    me: undefined as unknown as Aktor,
    mud: [],
    shots: [],
    box: tor.BOX.flatMap((d) => [-0.66, -0.22, 0.22, 0.66].map((x) => ({ d, x, off: 0 }))),
    shake: 0,
    flash: 0,
    cios: 0,
    warnTill: 0,
    bits: [],
  }

  let state: State | null = null
  let stateAt = born
  /** Ile ms temu powstał ruch, który widzę w stanie. Mierzone na własnym wózku, bo wraca do mnie tą samą drogą. */
  let age = 100
  let mode: 'czekam' | 'jade' | 'patrze' = 'czekam'
  let ja: Kierowca | null = null
  let sentAt = -Infinity
  let steps = 0
  let seen = -1
  let roll = 0
  let shadow = 0
  let bumpAt = -Infinity
  const threats = new Map<number, Zagrozenie>()
  const answered = new Set<number>()
  const slipped = new Set<number>()
  /** Poprzednie miejsca cudzych strzałów, żeby leciały płynnie między stanami. */
  const flights = new Map<number, { d: number; x: number; v: number }>()

  const said = (typ: EvTyp, n?: number) => {
    if (typ === 'finish' && ja) ja.done = round(scena.t)
    znak(typ, n)
  }

  const actorOf = (w: Wozek): Aktor => ({
    ...w,
    name: names.get(w.id) ?? '',
    me: w.id === me.id,
    lean: 0,
    hop: 0,
    off: false,
    place: 1,
    trick: 0,
  })

  /** Przejmuje wózek tam, gdzie widzi go serwer. */
  function adopt(w: Wozek) {
    ja = nowyKierowca(w, me.name, true)
    scena.k = scena.k.map((k) => (k.id === me.id ? ja! : k))
    scena.me = ja
  }

  function stan(next: State, now: number) {
    const first = !state
    state = next
    stateAt = now
    if (first) {
      scena.k = next.k.map(actorOf)
      scena.me = scena.k.find((k) => k.me) ?? scena.k[0]!
      seen = Math.max(-1, ...next.ev.map((ev) => ev.n))
      scena.t = next.ms / 1000
      send({ run, c: Math.round(now) })
    }
    const mine = next.k.find((w) => w.id === me.id)
    const link = next.gracze[me.id]
    if (!mine || !link) return

    const driving = link.run === run || (link.run === '' && now - born < WATCH_MS)
    if (link.run === run) age += (clamp(now - link.c, 0, MAX_AGE_MS) - age) * 0.12
    if (!driving) {
      mode = 'patrze'
      if (ja) {
        ja = null
        scena.k = scena.k.map((k) => (k.me ? actorOf(mine) : k))
        scena.me = scena.k.find((k) => k.me)!
      }
    } else if (!ja || mode === 'patrze' || (mode === 'jade' && mine.d > ja.d + ADOPT)) adopt(mine)
    if (driving) mode = next.ms > 0 ? 'jade' : 'czekam'

    for (const ev of next.ev) if (ev.n > seen) zdarzenie(ev)
    seen = Math.max(seen, ...next.ev.map((ev) => ev.n))

    if (ja && !ja.done) {
      for (const shot of next.shots) {
        if (shot.to !== me.id || threats.has(shot.id) || answered.has(shot.id)) continue
        // Odliczanie zaczyna się dopiero, gdy widzę strzał: zwolniona sieć nie zabiera czasu na unik.
        threats.set(shot.id, { ...shot, t: 0, gap: clamp(ja.d - shot.d, 12, 60) })
        scena.warnTill = now + shot.eta * 1000
        znak('aim', undefined, shot.kind)
      }
    }
    for (const shot of next.shots) {
      const old = flights.get(shot.id)
      flights.set(shot.id, { d: shot.d, x: shot.x, v: old ? clamp((shot.d - old.d) * 20, 0, 200) : VM })
    }
    for (const id of flights.keys()) if (!next.shots.some((shot) => shot.id === id)) flights.delete(id)
  }

  /** Cudzy wózek: prawdziwy stan przesunięty o jego wiek, a różnica znika płynnie. */
  function follow(k: Aktor, w: Wozek, dt: number, now: number) {
    const old = clamp(now - stateAt + (w.bot ? age / 2 : age), 0, MAX_AGE_MS) / 1000
    const moving = state!.ms > 0
    const d = w.d + (moving ? w.v * old : 0)
    const x = clamp(w.x + (moving ? w.vx * old * 0.6 : 0), -1.45, 1.45)
    if (w.drift && !k.drift && k.air <= 0) k.hop = TUNE.hop
    k.v = w.v
    if (Math.abs(d - k.d) > 25) {
      k.d = d
      k.x = x
    } else {
      k.d += (moving ? w.v * dt : 0) + (d - k.d) * Math.min(1, dt * 6)
      k.x += (x - k.x) * Math.min(1, dt * 9)
    }
    k.vx = w.vx
    k.steer = w.steer
    k.drift = w.drift
    k.charge = w.charge
    k.boost = Math.max(0, w.boost - old)
    k.top = w.top
    k.spin = Math.max(0, w.spin - old / TUNE.spin)
    k.safe = w.safe
    k.air = Math.max(0, w.air - old)
    k.item = w.item
    k.done = w.done
    k.off = Math.abs(k.x) > 1.05 && k.air <= 0
    k.hop = k.air > 0 ? (TUNE.hop * k.air) / TUNE.air : Math.max(0, k.hop - dt)
    const lean = w.drift ? w.drift * (0.75 + 0.35 * clamp(w.steer * w.drift, 0, 1)) : w.steer * 0.45
    k.lean += (lean - k.lean) * Math.min(1, dt * 9)
  }

  function own(k: Kierowca, dt: number, steer: number, now: number) {
    steps += dt
    while (steps >= PHYSICS_S) {
      steps -= PHYSICS_S
      jedz(tor, k, PHYSICS_S, steer, { hard, handicap }, said)
    }
    if (k.done) return
    for (const other of scena.k) {
      if (other === k || other.done || !odepchnij(k, other, dt) || now - bumpAt < 900) continue
      bumpAt = now
      znak('bump')
    }

    // Jazda na ogonie rywala daje zryw.
    const tail = scena.k.some((o) => o !== k && o.d - k.d > 2 && o.d - k.d < 14 && Math.abs(o.x - k.x) < 0.24)
    shadow = tail && k.boost <= 0 ? shadow + dt : Math.max(0, shadow - dt * 2)
    if (shadow > 0.95) {
      shadow = 0
      zryw(k, 0.45, 73)
      znak('slip')
    }

    if (roll > 0) {
      roll -= dt
      if (roll <= 0) {
        const all = kolejnosc(scena.k)
        k.item = losuj(all.indexOf(k) + 1, all.length, random())
        znak('got', undefined, k.item)
      }
    }
    for (const bag of scena.box) {
      if (bag.off > 0 || Math.abs(tor.gap(k.d, bag.d)) >= 1.4 || Math.abs(k.x - bag.x) >= 0.27) continue
      bag.off = 1.6
      if (k.item || roll > 0) continue
      roll = 0.9
      znak('box')
    }

    for (const mud of state!.mud) {
      const mine = mud.by === me.id && scena.t - mud.t < 0.8
      if (mine || slipped.has(mud.id) || k.air > 0 || Math.abs(mud.d - k.d) >= 1.3 || Math.abs(mud.x - k.x) >= 0.3) continue
      // Kebab przejeżdża po wszystkim.
      if ((k.boost > 0 && k.top > 80) || !traf(k)) continue
      slipped.add(mud.id)
      znak('spin', undefined, 'piwo')
      send({ run, c: Math.round(now), kaluza: mud.id })
    }

    for (const shot of threats.values()) {
      shot.t += dt
      const left = shot.eta - shot.t
      shot.d = k.d - shot.gap * Math.max(0, left / shot.eta)
      if (left > LOCK_S) shot.x += (k.x - shot.x) * Math.min(1, dt * 7)
      if (left > 0) continue
      threats.delete(shot.id)
      answered.add(shot.id)
      let hit = Math.abs(k.x - shot.x) < 0.26
      if (hit && k.item === 'piwo') {
        k.item = null
        hit = false
        znak('shield')
      } else if (hit && (k.boost > 0 || !traf(k))) hit = false
      if (hit) znak('spin', undefined, shot.kind)
      else znak('dodge')
      send({ run, c: Math.round(now), strzal: { id: shot.id, hit } })
    }
  }

  /** Jedna klatka. Zwraca scenę do narysowania albo null, dopóki nie ma stanu. */
  function klatka(dt: number, steer: number, now: number): Scena | null {
    if (!state) return null
    if (state.ms > 0) {
      const time = (state.ms + Math.min(MAX_AGE_MS, now - stateAt)) / 1000
      scena.t += dt
      scena.t += (time - scena.t) * (Math.abs(time - scena.t) > 0.5 ? 1 : Math.min(1, dt * 2))
    }
    for (const w of state.k) {
      const k = scena.k.find((one) => one.id === w.id)
      if (k && k !== ja) follow(k, w, dt, now)
      // Moment mety liczy serwer, więc jego czas jest ważniejszy od mojego.
      else if (k && w.done) k.done = w.done
    }
    for (const bag of scena.box) bag.off -= dt
    if (ja && mode === 'jade') own(ja, dt, steer, now)

    kolejnosc(scena.k)
      .filter((k) => !k.bot)
      .forEach((k, i) => (k.place = i + 1))
    scena.mud = state.mud.filter((mud) => !slipped.has(mud.id))
    const lag = Math.min(MAX_AGE_MS, now - stateAt) / 1000
    scena.shots = state.shots
      .filter((shot) => !threats.has(shot.id) && !answered.has(shot.id))
      .map((shot) => ({ ...shot, d: shot.d + (flights.get(shot.id)?.v ?? VM) * lag }))
      .concat([...threats.values()])

    if (ja && now - sentAt >= SEND_MS) {
      // Trzymamy rytm, żeby klatka co 16 ms nie zamieniała 50 ms w 64.
      sentAt = Math.max(now - SEND_MS, sentAt + SEND_MS)
      const { d, x, v, vx, steer: turn, drift, charge, boost, top, spin, safe, air, item } = ja
      send({
        run,
        c: Math.round(now),
        w: {
          d: round(d),
          x: round(x),
          v: round(v),
          vx: round(vx),
          steer: round(turn),
          drift,
          charge: round(charge),
          boost: round(Math.max(0, boost)),
          top,
          spin: round(Math.max(0, spin)),
          safe: round(Math.max(0, safe)),
          air: round(Math.max(0, air)),
          item,
        },
      })
    }
    return scena
  }

  /** Używa przedmiotu. false: nie ma czego. */
  function uzyj(now: number): boolean {
    if (!ja || mode !== 'jade' || !ja.item || ja.spin > 0 || ja.done) return false
    const item = ja.item
    ja.item = null
    if (item === 'kebab') zryw(ja, 1.4, 84)
    else send({ run, c: Math.round(now), uzyj: item })
    znak('use', undefined, item)
    return true
  }

  return {
    scena,
    stan,
    klatka,
    uzyj,
    /** Mój wózek albo null, gdy tylko oglądam. */
    get ja() {
      return ja
    },
    get losowanie() {
      return roll > 0
    },
    get jade() {
      return mode === 'jade'
    },
    /** Najbliższe trafienia zagrożenie: od 0 do 1 rośnie, im bliżej. */
    get zagrozenie(): { kind: Strzal['kind']; x: number; blisko: number } | null {
      let worst: { kind: Strzal['kind']; x: number; blisko: number } | null = null
      for (const shot of threats.values()) {
        const near = clamp(shot.t / shot.eta, 0, 1)
        if (!worst || near > worst.blisko) worst = { kind: shot.kind, x: shot.x, blisko: near }
      }
      return worst
    },
  }
}
