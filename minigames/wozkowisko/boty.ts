import { seededRandom } from '../../src/shared/random.ts'
import { TUNE, zryw } from './fizyka.ts'
import { CISZA_MS, clamp, hardOf, kolejnosc, los, losuj, mix, rozlej, strzel, wywroc, type Stan } from './walka.ts'
import { BOKI, VM } from './tor.ts'
import type { Bot, Tor, Wozek } from './typy.ts'

// Wózki, które prowadzi serwer: boty i gracze, których telefon zamilkł.

interface Charakter {
  /** Tempo, chęć do driftu, jak mocno ścina zakręty i jak faluje jego prędkość. */
  pace: number
  drift: number
  line: number
  wave: number
  /** Rozpycha się, zajeżdża drogę, ma gafy, celuje w gracza. */
  hit?: boolean
  block?: boolean
  oops?: boolean
  mean?: boolean
}

const CHARAKTERY: Charakter[] = [
  { pace: 0.006, drift: 0.9, line: 1.1, wave: 1 },
  { pace: 0.004, drift: 0.45, line: 0.7, wave: 1, hit: true, mean: true },
  { pace: 0.008, drift: 0.6, line: 1.25, wave: 0.6 },
  { pace: 0, drift: 0.4, line: 0.6, wave: 0.7, block: true },
  { pace: -0.004, drift: 0.15, line: 0.5, wave: 1.5, oops: true },
  { pace: -0.002, drift: 0.55, line: 0.9, wave: 0.8, mean: true },
  { pace: 0.002, drift: 0.7, line: 0.8, wave: 1.4 },
]

/** Najdłuższy krok fizyki botów w sekundach. */
const STEP_S = 0.017
/** Od tego miejsca wyścigu boty już nie strzelają do ludzi, żeby o wyniku nie decydowały one. */
const LATE = 0.84
/** Na finiszu boty przestają trzymać się gracza: od tego miejsca słabnie guma, do której są przyczepione. */
const FADE_FROM = 0.78
const FADE = 0.6

interface Prowadzony {
  k: Wozek
  bot: Bot | null
  who: Charakter
  /** Człowiek, przy którym ten bot się trzyma. */
  me: Wozek
  skill: number
  waveW: number
  waveAt: number
  /** Refleks na starcie w sekundach. */
  go: number
}

const zakres = (r: number, min: number, max: number) => min + r * (max - min)

export function nowyBot(state: Stan): Bot {
  const lane = zakres(los(state), -0.6, 0.6)
  return { lane, act: 0, wait: 0, wob: 0, roll: 0 }
}

/** Kto dziś jedzie: cechy botów wynikają z ziarna, więc nie muszą leżeć w stanie. */
function obsada(state: Stan): Prowadzony[] {
  const people = state.k.filter((k) => !k.bot)
  const racing = people.filter((k) => !k.done)
  return state.k
    .filter((k) => k.bot || state.gracze[k.id]!.cisza > CISZA_MS)
    .map((k) => {
      const nr = k.bot ? Number(k.id.slice(3)) : state.k.indexOf(k)
      const random = seededRandom(state.seed + nr * 977)
      const own = people[nr % people.length]!
      return {
        k,
        bot: state.bots[k.id] ?? null,
        who: CHARAKTERY[(state.seed + nr) % CHARAKTERY.length]!,
        // Gdy jego człowiek dojechał, bot dotrzymuje towarzystwa komuś, kto jeszcze jedzie.
        me: own.done && racing.length ? racing[nr % racing.length]! : own,
        skill: zakres(random(), -0.012, 0.012),
        waveW: zakres(random(), 0.55, 0.85),
        waveAt: zakres(random(), 0, 6.28),
        go: zakres(random(), 0, 0.22),
      }
    })
}

export function moznaCelowac(state: Stan, tor: Tor, k: Wozek): boolean {
  const link = state.gracze[k.id]!
  return !k.done && k.d < tor.N * tor.LAPS * LATE && link.spokoj <= 0 && link.cisza <= CISZA_MS && k.safe <= 0
}

/** Gdzie bot chce jechać i jak szybko. */
function mysl(state: Stan, tor: Tor, p: Prowadzony, bot: Bot, dt: number, t: number) {
  const { k, who, me } = p
  const hard = hardOf(state)
  const near = tor.at(k.d + 6).c
  const far = tor.at(k.d + 26).c
  const lead = me.d - k.d
  let want = VM

  // Linia wyścigowa: przed zakrętem szeroko, w zakręcie do środka.
  const apex = Math.abs(near) > 0.9 ? Math.sign(near) * 0.42 * clamp(Math.abs(near) / 2.4) : Math.abs(far) > 1 ? -Math.sign(far) * 0.32 : 0
  let to = bot.lane * 0.62 + apex * who.line
  if (who.block || who.hit) {
    bot.act -= dt
    if (bot.act < -2.5) bot.act = zakres(los(state), 1.5, 3)
  }
  if (!me.done && bot.act > 0) {
    if (who.block && lead < -2.5 && lead > -13) to = mix(to, me.x, 0.8)
    if (who.hit && Math.abs(lead) < 3) to = me.x
  }

  if (!k.item && bot.roll <= 0 && tor.BOX.some((d) => tor.gap(d, k.d) > 0 && tor.gap(d, k.d) < 32)) {
    const aim = to
    to = BOKI.reduce((best, x) => (Math.abs(x - aim) < Math.abs(best - aim) ? x : best))
  }

  // Kałuże z toru boty już znają, świeżo rozlane częściej przegapią.
  for (const mud of state.mud) {
    const wary = mud.by ? 0.4 + 0.3 * hard : 0.9
    const sees = ((mud.id * 7 + CHARAKTERY.indexOf(who) * 3) % 10) / 10 < wary
    if (sees && mud.d > k.d && mud.d - k.d < 24 && Math.abs(mud.x - to) < 0.36) to = mud.x + (mud.x > 0 ? -0.48 : 0.48)
  }

  let brake = 0
  for (const o of state.k) {
    if (o === k) continue
    const g = o.d - k.d
    const dx = k.x - o.x
    if (g <= -1.8 || g >= 9 || Math.abs(dx) >= 0.44 || (g >= 2 && o.v > k.v + 1) || (who.hit && !o.bot && bot.act > 0)) continue
    const side = Math.abs(dx) > 0.06 ? Math.sign(dx) : o.x > 0 ? -1 : 1
    const past = o.x + side * 0.5
    to = Math.abs(past) > 0.88 ? o.x - side * 0.5 : past
    if (g > 1.7 && g < 3.6 && Math.abs(dx) < 0.28) brake = o.v
  }

  // Gafa: co kilka sekund zarzuca nim na boki. Poniżej zera `wob` odlicza spokój od ostatniej.
  if (who.oops) {
    bot.wob -= dt
    if (bot.wob < -7 && los(state) < dt * 0.4) bot.wob = 0.9
    if (bot.wob > 0) {
      to = k.x + Math.sin(bot.wob * 9) * 0.8
      want *= 0.86
    }
  }

  const race = tor.N * tor.LAPS
  const tie = me.done ? 0 : 1 - FADE * clamp((me.d / race - FADE_FROM) / 0.08)
  const level = hard < 0.5 ? mix(1.01, 1.066, hard * 2) : mix(1.066, 1.096, hard * 2 - 1)
  want *=
    level +
    who.pace +
    p.skill +
    tie * clamp(lead * (lead > 0 ? 0.004 : 0.002), -0.105, 0.15) +
    (me.done ? 0 : 0.045 * who.wave * Math.sin(t * p.waveW + p.waveAt))
  if (brake) want = Math.min(want, brake * 0.99 + 0.5)
  if (los(state) < dt * 0.3) bot.lane = zakres(los(state), -0.8, 0.8)
  if (t < p.go) want = 0
  return { want, to }
}

function uzyj(state: Stan, tor: Tor, { k, who, me }: Prowadzony, bot: Bot, dt: number) {
  if (!k.item || k.spin > 0 || k.done || bot.roll > 0) return
  bot.wait -= dt
  if (bot.wait > 0) return
  bot.wait = 0.15
  const item = k.item
  const lead = me.d - k.d
  const mayHit = (o: Wozek) => o.bot || moznaCelowac(state, tor, o)

  if (item === 'kebab') {
    if (Math.abs(tor.at(k.d + 6).c) >= 2.6 || lead <= -20) return
    zryw(k, 1.4, 84)
  } else if (item === 'piwo') {
    // Nie wylewa tuż przed swojego gracza, tylko pod inne wózki.
    const mean = !me.done && lead < 0 && lead > -34 && Math.abs(me.x - k.x) < 0.6
    if (mean || !state.k.some((o) => o !== k && o.bot && k.d - o.d > 4 && k.d - o.d < 26)) return
    rozlej(state, k)
  } else if (item === 'kapsel') {
    const aimed = who.mean && lead >= 8 && lead <= 60 && moznaCelowac(state, tor, me)
    const next = state.k.filter((o) => o !== k && !o.done && o.d > k.d && o.d - k.d < 110).sort((a, b) => a.d - b.d)[0]
    const to = aimed ? me : next
    if (!to || !mayHit(to) || (!to.bot && !aimed && (to.d - k.d < 8 || los(state) > 0.15))) return
    strzel(state, k, item, to)
  } else {
    const to = kolejnosc(state.k).find((o) => !o.done && o !== k && mayHit(o))
    if (!to || to.d < k.d) return
    strzel(state, k, item, to)
  }
  k.item = null
}

/** Ustawia zegar spokoju po strzale bota, żeby na człowieka nie spadało wszystko naraz. */
function uspokoj(state: Stan, before: number) {
  for (const shot of state.shots) {
    const link = state.gracze[shot.to]
    if (shot.id >= before && link && state.bots[shot.by]) link.spokoj = 11_000 - 5_000 * hardOf(state)
  }
}

function jedzSam(state: Stan, tor: Tor, p: Prowadzony, dt: number, t: number) {
  const { k, bot, who } = p
  const c = tor.at(k.d).c
  const old = k.d
  k.safe = Math.max(0, k.safe - dt)
  k.boost = Math.max(0, k.boost - dt)
  if (k.air > 0) {
    k.air = Math.max(0, k.air - dt)
    if (!k.air && bot && los(state) < who.drift) zryw(k, 0.35, 75)
  }
  if (bot && bot.roll > 0) {
    bot.roll = Math.max(0, bot.roll - dt)
    if (!bot.roll) {
      k.item = losuj(kolejnosc(state.k).indexOf(k) + 1, state.k.length, los(state))
      bot.wait = zakres(los(state), 0.6, 3)
    }
  }

  if (k.spin > 0) {
    k.spin = Math.max(0, k.spin - dt / TUNE.spin)
    k.v += (VM * 0.42 - k.v) * Math.min(1, dt * 6)
    k.vx *= 1 - Math.min(1, dt * 5)
  } else {
    // Bez telefonu wózek jedzie spokojnie środkiem: dojedzie, ale nikogo nie ogra.
    let { want, to } = bot ? mysl(state, tor, p, bot, dt, t) : { want: VM * 0.96, to: clamp(k.x, -0.35, 0.35) }
    if (k.done) want = VM * 0.6
    else if (k.boost > 0 && want > 0) want = Math.max(want, k.top)
    to = clamp(to, -0.86, 0.86)
    const side = clamp((to - k.x) * 3.2, -0.95, 0.95)
    k.steer += (clamp(side * 0.9 + c * 0.22, -1, 1) - k.steer) * Math.min(1, dt * 7)
    if (bot && !k.done && who.drift > 0.3 && Math.abs(c) > 1.6 && k.air <= 0) {
      k.drift = Math.sign(c)
      k.charge += dt
    } else {
      if (bot && k.charge > 0.8 && los(state) < who.drift) zryw(k, 0.35 + who.drift * 0.35, 74)
      k.charge = 0
      k.drift = 0
    }
    k.vx += (side - k.vx) * Math.min(1, dt * (k.air > 0 ? 3 : TUNE.weight))
    k.v += (want - k.v) * Math.min(1, dt * (want > k.v ? (k.boost > 0 ? 7 : k.v < VM * 0.8 ? 2.6 : 1.7) : 1.5))
  }
  k.x = clamp(k.x + k.vx * dt, -1.1, 1.1)
  k.d += k.v * dt * (1 + clamp(c * k.x, -3, 3) * 0.007)
  if (k.done) return

  const passed = (d: number) => tor.gap(old, d) < 0 && tor.gap(k.d, d) >= 0
  if (k.air <= 0 && k.spin <= 0 && k.v > VM * 0.6 && tor.JUMP.some(passed)) k.air = TUNE.air
  if (!bot) return
  if (k.air <= 0 && tor.PAD.some(([d, x]) => passed(d) && Math.abs(k.x - x) < 0.36)) zryw(k, 0.7, 77)
  if (!k.item && bot.roll <= 0 && tor.BOX.some(passed) && BOKI.some((x) => Math.abs(k.x - x) < 0.27)) bot.roll = 0.7
  uzyj(state, tor, p, bot, dt)
  if (k.air > 0) return
  const mud = state.mud.find((m) => {
    const mine = m.by === k.id && t - m.t < 0.6
    return !mine && Math.abs(m.d - k.d) < 1.3 && Math.abs(m.x - k.x) < 0.3
  })
  if (!mud) return
  // Kebab przejeżdża po wszystkim, a kto dopiero co się kręcił, też tylko rozchlapuje.
  if (k.boost <= 0 || k.top <= 80) wywroc(state, k, mud.by, 'piwo')
  state.mud = state.mud.filter((m) => m !== mud)
}

/** Zderzenia ruszają tylko boty. Człowieka odpycha jego własny telefon. */
function zderz(state: Stan, dt: number) {
  state.k.forEach((a, i) => {
    for (const b of state.k.slice(i + 1)) {
      const dx = b.x - a.x
      if ((!a.bot && !b.bot) || Math.abs(a.d - b.d) >= 1.7 || Math.abs(dx) >= 0.4) continue
      const side = dx < 0 ? -1 : 1
      const push = (0.4 - Math.abs(dx)) * side * Math.min(1, dt * 9)
      // Kto się zbliża bokiem, ten się odbija.
      const bounce = (b.vx - a.vx) * side < -0.35 ? 0.8 * side : 0
      const [back, front] = a.d < b.d ? [a, b] : [b, a]
      if (back.bot && back.v > front.v && Math.abs(dx) < 0.25) back.v = mix(back.v, front.v, Math.min(1, dt * 3))
      if (a.bot) {
        a.x -= push
        a.vx -= bounce
      }
      if (b.bot) {
        b.x += push
        b.vx += bounce
      }
      if (b.bot && a.boost > 0 && a.top > 80) wywroc(state, b, a.id, 'kebab')
      else if (a.bot && b.boost > 0 && b.top > 80) wywroc(state, a, b.id, 'kebab')
    }
  })
}

export function jazda(state: Stan, tor: Tor, dt: number) {
  const crew = obsada(state)
  const steps = Math.ceil(dt / STEP_S)
  const h = dt / steps
  const from = state.ms / 1000 - dt
  const firstShot = state.nr
  for (let i = 1; i <= steps; i++) {
    for (const p of crew) jedzSam(state, tor, p, h, from + i * h)
    zderz(state, h)
  }
  uspokoj(state, firstShot)
}
