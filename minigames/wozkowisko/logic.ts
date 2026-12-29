import type { SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { COLORS } from '../../src/shared/config.ts'
import { TUNE } from './fizyka.ts'
import { jazda, nowyBot } from './boty.ts'
import { cel, CISZA_MS, clamp, hardOf, kaluzyToru, lecaStrzaly, los, oglos, pilnujKaluz, rozlej, strzel, type Stan } from './walka.ts'
import { torOf, VM } from './tor.ts'
import type { Przedmiot, Ruch, State, Wozek } from './typy.ts'

export { kolejnosc, losuj } from './walka.ts'

export const DURATION_MS = 40_000
/** Najpóźniejszy koniec, tuż przed końcem czasu szkieletu. */
const LAST_MS = 39_800
/** Tyle trwa finał po ostatnim człowieku i tyle najwyżej czekamy po pierwszym. */
const FINALE_S = 2
const WAIT_S = 9
const CARTS = 8
/**
 * Telefon, który został o tyle w tyle, jechał bez połączenia, a serwer pojechał za niego. Telefon przejmuje
 * wózek z serwera już przy 20, a reszta to zapas na drogę wiadomości w obie strony, żeby obaj nie czekali na siebie.
 */
const BEHIND = 40
/** Szybciej niż z kebabem się nie da, a zapas pokrywa wiadomości, które sieć zlepiła. */
const MAX_V = 86
const SLACK = 25
const ITEMS: readonly Przedmiot[] = ['kebab', 'piwo', 'kapsel', 'ochrona']

/** Zaokrągla i zamienia -0 na 0, bo stan ma być taki sam po przejściu przez JSON. */
const round = (x: number, digits: number) => Math.round(x * 10 ** digits) / 10 ** digits + 0

/** Nowy stan do zmieniania. Poprzedni zostaje nietknięty. */
function kopia(state: Stan): Stan {
  const each = <T extends object>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).map(([id, one]) => [id, { ...one }]))
  return {
    ...state,
    k: state.k.map((k) => ({ ...k })),
    bots: each(state.bots),
    gracze: each(state.gracze),
    mud: [...state.mud],
    shots: state.shots.map((shot) => ({ ...shot })),
  }
}

function zaokraglij(state: Stan) {
  for (const k of state.k) {
    k.d = round(k.d, 2)
    k.x = round(k.x, 3)
    k.v = round(k.v, 1)
    k.vx = round(k.vx, 2)
    k.steer = round(k.steer, 2)
    k.drift = round(k.drift, 0)
    k.charge = round(k.charge, 2)
    k.boost = round(k.boost, 2)
    k.spin = round(k.spin, 2)
    k.safe = round(k.safe, 2)
    k.air = round(k.air, 2)
    k.done = round(k.done, 3)
  }
  for (const bot of Object.values(state.bots)) {
    bot.lane = round(bot.lane, 2)
    bot.act = round(bot.act, 2)
    bot.wait = round(bot.wait, 2)
    bot.wob = round(bot.wob, 2)
    bot.roll = round(bot.roll, 2)
  }
  for (const shot of state.shots) {
    shot.d = round(shot.d, 1)
    shot.x = round(shot.x, 2)
    shot.t = round(shot.t, 2)
    shot.eta = round(shot.eta, 2)
  }
  state.mud = state.mud.map((mud) => ({ ...mud, d: round(mud.d, 1), x: round(mud.x, 2), t: round(mud.t, 2) }))
}

/** Zapisuje metę, jeśli wózek ją minął. Czas liczymy z tego, ile już jest za linią. */
function meta(state: Stan, k: Wozek) {
  const { N, LAPS } = torOf(state.seed)
  const over = k.d - N * LAPS
  if (k.done || over < 0) return
  k.done = round(Math.max(0.001, state.ms / 1000 - over / Math.max(k.v, VM / 2)), 3)
  k.drift = 0
  k.charge = 0
  oglos(state, { typ: 'meta', id: k.id, by: k.id })
}

const isObject = (raw: unknown): raw is Record<string, unknown> => typeof raw === 'object' && raw !== null && !Array.isArray(raw)
const isNumber = (raw: unknown): raw is number => typeof raw === 'number' && Number.isFinite(raw)

const LIMITS = {
  d: [-100, 1e5],
  x: [-TUNE.wall, TUNE.wall],
  v: [0, 90],
  vx: [-3, 3],
  steer: [-1, 1],
  drift: [-1, 1],
  charge: [0, 9],
  boost: [0, 2],
  top: [VM, 84],
  spin: [0, 1],
  safe: [0, 4],
  air: [0, TUNE.air],
} as const

/** Sprawdza wiadomość z telefonu. null: śmieć, którego nie ruszamy. */
function czytaj(raw: unknown): Ruch | null {
  if (!isObject(raw)) return null
  const { run, c, w, uzyj, strzal, kaluza } = raw
  if (typeof run !== 'string' || !run || run.length > 40 || !isNumber(c) || c < 0 || c > 1e13) return null
  const ruch: Ruch = { run, c }
  if (w !== undefined) {
    if (!isObject(w) || (w.item !== null && !ITEMS.includes(w.item as Przedmiot))) return null
    const cart: Record<string, unknown> = { item: w.item }
    for (const [key, [min, max]] of Object.entries(LIMITS)) {
      const value = w[key]
      if (!isNumber(value)) return null
      cart[key] = clamp(value, min, max)
    }
    ruch.w = cart as Ruch['w']
  }
  if (uzyj !== undefined) {
    if (!ITEMS.includes(uzyj as Przedmiot)) return null
    ruch.uzyj = uzyj as Przedmiot
  }
  if (strzal !== undefined) {
    if (!isObject(strzal) || !isNumber(strzal.id) || typeof strzal.hit !== 'boolean') return null
    ruch.strzal = { id: strzal.id, hit: strzal.hit }
  }
  if (kaluza !== undefined) {
    if (!isNumber(kaluza)) return null
    ruch.kaluza = kaluza
  }
  return ruch
}

function uzyj(state: Stan, k: Wozek, item: Przedmiot) {
  // Kebab to tylko zryw, a ten przychodzi w stanie wózka.
  if (item === 'kebab' || k.done) return
  k.item = null
  const now = state.ms / 1000
  // Torby pilnuje telefon, więc tu tylko granica, której w zwykłej grze nikt nie sięga.
  if (item === 'piwo') {
    if (!state.mud.some((mud) => mud.by === k.id && now - mud.t < 0.6)) rozlej(state, k)
  } else if (state.shots.filter((shot) => shot.by === k.id).length < 3) strzel(state, k, item, cel(state, k, item))
}

export const server = {
  init(players, difficulty, seed): State {
    const state: Stan = {
      seed,
      hard: clamp(Number.isFinite(difficulty) ? difficulty : 1, 1, 10),
      ms: 0,
      rng: Math.floor(seededRandom(seed)() * 2 ** 32),
      // Pierwsze numery należą do kałuż z toru.
      nr: 100,
      k: [],
      bots: {},
      gracze: {},
      mud: [],
      shots: [],
      ev: [],
      over: false,
      stale: 0,
    }
    const free = COLORS.map((_, i) => i)
    const people = players.map(({ id, bg }) => {
      const i = Math.max(
        0,
        COLORS.findIndex((color) => color.bg === bg),
      )
      if (free.includes(i)) free.splice(free.indexOf(i), 1)
      return { id, i, bot: false }
    })
    const bots = Array.from({ length: Math.max(0, CARTS - people.length) }, (_, nr) => ({
      id: `bot${nr}`,
      i: free[nr % free.length]!,
      bot: true,
    }))
    // Ludzie startują za botami, każdy na wylosowanym polu, żeby od początku było kogo wyprzedzać.
    const slots = people.map((_, i) => bots.length + i)
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(los(state) * (i + 1))
      ;[slots[i], slots[j]] = [slots[j]!, slots[i]!]
    }
    state.k = [...people, ...bots].map((one, nr) => {
      const slot = slots[nr] ?? nr - people.length
      return {
        ...one,
        d: -4 - slot * 2.6,
        x: slot % 2 ? 0.45 : -0.45,
        v: 0,
        vx: 0,
        steer: 0,
        drift: 0,
        charge: 0,
        boost: 0,
        top: VM,
        spin: 0,
        safe: 0,
        air: 0,
        item: null,
        done: 0,
      }
    })
    for (const { id } of bots) state.bots[id] = nowyBot(state)
    for (const { id } of people) state.gracze[id] = { run: '', c: 0, cisza: 0, spokoj: 4000 }
    pilnujKaluz(state, kaluzyToru(seed, hardOf(state)))
    zaokraglij(state)
    return state
  },

  input(raw, playerId, input): State {
    const before = raw as Stan
    const ruch = czytaj(input)
    if (before.over || !ruch || !before.k.some((k) => k.id === playerId && !k.bot)) return before
    const known = before.gracze[playerId]!
    const hello = !ruch.w && !ruch.uzyj && !ruch.strzal && ruch.kaluza === undefined
    // Pierwszy telefon prowadzi, a nowy przejmuje wózek dopiero, gdy się przywita. Stary milknie.
    if (known.run && known.run !== ruch.run && !hello) return before

    const state = kopia(before)
    const link = state.gracze[playerId]!
    const k = state.k.find((one) => one.id === playerId)!
    link.run = ruch.run
    link.c = Math.round(ruch.c)

    if (ruch.w && ruch.w.d >= k.d - BEHIND) {
      const sinceStart = MAX_V * (state.ms / 1000 + 0.2)
      const most = Math.max(k.d, Math.min(k.d + (MAX_V * link.cisza) / 1000 + SLACK, sinceStart))
      const d = Math.min(ruch.w.d, most)
      Object.assign(k, ruch.w, { d, drift: Math.sign(ruch.w.drift) })
      link.cisza = 0
      meta(state, k)
    }
    if (ruch.uzyj && state.ms > 0) uzyj(state, k, ruch.uzyj)
    if (ruch.strzal) {
      const { id, hit } = ruch.strzal
      const shot = state.shots.find((one) => one.id === id && one.to === playerId)
      if (shot) {
        state.shots = state.shots.filter((one) => one !== shot)
        oglos(state, { typ: hit ? 'trafiony' : 'uciekl', id: playerId, by: shot.by, czym: shot.kind })
      }
    }
    if (ruch.kaluza !== undefined) {
      const mud = state.mud.find((one) => one.id === ruch.kaluza && Math.abs(one.d - k.d) < BEHIND)
      if (mud) {
        state.mud = state.mud.filter((one) => one !== mud)
        oglos(state, { typ: 'trafiony', id: playerId, by: mud.by, czym: 'piwo' })
      }
    }
    zaokraglij(state)
    return state
  },

  tick(raw, dtMs): State {
    if ((raw as Stan).over) return raw as Stan
    const state = kopia(raw as Stan)
    const tor = torOf(state.seed)
    const dt = dtMs / 1000
    const end = tor.N * tor.LAPS
    state.ms += dtMs
    for (const k of state.k) {
      const link = state.gracze[k.id]
      if (!link) continue
      // Spóźniona wiadomość nie zatrzymuje wózka u innych, ale metę ogłasza telefon.
      if (link.cisza > 0 && link.cisza <= CISZA_MS && link.run) {
        const ahead = k.d + k.v * dt
        k.d = k.done ? ahead : Math.max(k.d, Math.min(ahead, end - 0.1))
      }
      link.cisza = Math.min(9999, link.cisza + dtMs)
      link.spokoj = Math.max(0, link.spokoj - dtMs)
    }
    jazda(state, tor, dt)
    lecaStrzaly(state, dt)
    for (const k of state.k) if (k.bot || state.gracze[k.id]!.cisza > CISZA_MS) meta(state, k)
    pilnujKaluz(state, kaluzyToru(state.seed, hardOf(state)))
    // Stare zdarzenia znikają powoli, ostatnie dwa zostają, więc każdy telefon zdąży je zobaczyć.
    if (state.ms % 500 < dtMs && state.ev.length > 2) state.ev = state.ev.slice(1)

    const people = state.k.filter((k) => !k.bot)
    const times = people.filter((k) => k.done).map((k) => k.done)
    const now = state.ms / 1000
    const all = times.length === people.length && now >= Math.max(...times) + FINALE_S
    state.over = all || now >= Math.min(...times) + WAIT_S || state.ms >= LAST_MS
    zaokraglij(state)
    return state
  },

  scores(raw) {
    const state = raw as State
    if (!state.over) return null
    // Kto dojechał, jest przed każdym, kto nie dojechał. Dalej liczy się czas albo droga.
    const score = (k: Wozek) => (k.done ? round(1_000_000 - k.done * 1000, 0) : k.d)
    return Object.fromEntries(state.k.filter((k) => !k.bot).map((k) => [k.id, score(k)]))
  },
} satisfies SharedLogic

export const { init, input, tick, scores } = server
