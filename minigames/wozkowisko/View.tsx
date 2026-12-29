import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import type { Mood } from '../wspolne/Postac.tsx'
import { stworzDzwiek } from './dzwiek.ts'
import { poziom, rakieta } from './fizyka.ts'
import { Hud, krzywa, naPrzycisku, rysujSter, zasieg, type HudRuch, type HudStan } from './Hud.tsx'
import { DURATION_MS } from './logic.ts'
import { narysujMape } from './mapa.ts'
import { stworzNauke } from './nauka.ts'
import { stworzWyscig, type Znak } from './siec.ts'
import { stworzSwiat } from './swiat.ts'
import { torOf } from './tor.ts'
import type { Aktor, Przedmiot, Scena, State, Zdarzenie } from './typy.ts'
import css from './wozkowisko.module.css'
import { RZUT, SP, stworzWozki } from './wozki.ts'

/** Tyle ms po starcie dotknięcie ekranu jeszcze daje dobry start. */
const LAUNCH_S = 0.55
const NO_HUD: HudStan = {
  gracze: [], miejsce: 1, ile: 1, zmiana: 0, tabliczka: '', tabliczkaTon: '', item: null, losowanie: false,
  rzut: null, podpowiedz: '', dobrze: false, okrzyk: null, wiadomosci: [], koniec: null,
}
const HIT: Record<Przedmiot, string> = {
  kapsel: 'Kapsel w plecy!',
  ochrona: 'Ochrona cię dorwała!',
  piwo: 'Poślizg na piwie!',
  kebab: 'Bączek!',
}
const HIT_OTHER: Record<Przedmiot, string> = {
  kapsel: 'obrywa kapslem',
  ochrona: 'w rękach ochrony',
  piwo: 'ślizga się na piwie',
  kebab: 'pod kebabem',
}
const GOOD = '#8dffcf'
const BAD = '#ff8a73'
const GOLD = '#ffc928'
/** Tyle ms leci ikona z przycisku do wózka, zanim postać pokaże przedmiot. */
const LOT_MS = 170

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const seconds = (s: number) => s.toFixed(1).replace('.', ',')

const moodOf = (k: Aktor): Mood => (k.spin > 0 ? 'hit' : k.done || k.boost > 0 ? 'happy' : k.drift ? 'effort' : 'ok')

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const state = raw as State | undefined
  const canvas = useRef<HTMLCanvasElement>(null)
  const ruch = useRef<HudRuch>(null)
  const [hud, setHud] = useState(NO_HUD)
  const [mapa] = useState(() => narysujMape(torOf(seed)))
  /** Kciuk: gdzie jest i gdzie ma środek. Środek idzie za nim, gdy wyjedzie poza zasięg. */
  const palec = useRef<{ id: number; x: number; a: number } | null>(null)
  const gra = useRef<ReturnType<typeof start> | null>(null)

  function start(node: HTMLCanvasElement) {
    const tor = torOf(seed)
    const swiat = stworzSwiat(node, tor, stworzWozki)
    const dzwiek = stworzDzwiek()
    const nauka = stworzNauke(tor)
    const byId = new Map(players.map((player) => [player.id, player]))
    let shown = NO_HUD
    let okrzyk: (NonNullable<HudStan['okrzyk']> & { power: number; from: number; till: number }) | null = null
    let wiadomosci: (HudStan['wiadomosci'][number] & { till: number })[] = []
    let count = 0
    let rzut: (NonNullable<HudStan['rzut']> & { till: number }) | null = null
    /** Do tej chwili obraz stoi: ułamek sekundy zatrzymania daje trafieniu ciężar. */
    let stoi = 0
    let place = 0
    let placeAt = 0
    let rival = 0
    let change: { dir: -1 | 1; till: number } | null = null
    let ahead = new Set<string>()
    let praisedAt = 0
    let lastSecond = 99
    let lap = 0
    let beepAt = 0
    let launched = false
    let running = false

    /** Jeden napis naraz: słabszy nie przerywa mocniejszego. */
    const krzycz = (text: string, kolor: string, ms = 1200, power = 1) => {
      const now = performance.now()
      if (okrzyk && okrzyk.till > now && (power < okrzyk.power || (power === okrzyk.power && now - okrzyk.from < 550))) return
      okrzyk = { n: ++count, text, kolor, ms, power, from: now, till: now + ms }
    }

    /** Iskry spod wózka (mojego, jeśli nie podano), w pikselach ekranu. */
    const iskry = (many: number, colors: string[], up = 300, k: Aktor = wyscig.scena.me, spodKol = false) => {
      const { bits } = wyscig.scena
      const spot = swiat.pt(k.d, k.x)
      if (!spot) return
      for (let i = 0; i < (swiat.kamera.calm ? 4 : many); i++) {
        const bok = i % 2 ? 1 : -1
        bits.push({
          x: spot.x + (spodKol ? bok * rnd(30, 46) : rnd(-34, 34)),
          y: spot.y - rnd(0, spodKol ? 6 : 30),
          vx: spodKol ? bok * rnd(80, 320) : rnd(-260, 260),
          vy: rnd(-up, -40),
          life: rnd(0.35, 0.8),
          c: colors[i % colors.length]!,
          s: rnd(4, 9),
        })
      }
    }
    const trzesnij = (px: number) => (wyscig.scena.shake = Math.max(wyscig.scena.shake, px))
    const uderz = (sila: number) => (wyscig.scena.cios = Math.max(wyscig.scena.cios, sila))
    const wybuch = (k: Aktor, kolor: string, sila: number) => (k.bum = { t0: performance.now(), kolor, sila })

    function znak(typ: Znak, n = 0, czym?: Przedmiot) {
      const { scena } = wyscig
      nauka.znak(typ, czym)
      if (typ === 'use') dzwiek.efekt(`use_${czym!}`)
      else if (typ === 'finish') dzwiek.efekt('finish', scena.me.place > 1 && scena.me.place === scena.k.filter((k) => !k.bot).length ? 8 : scena.me.place)
      else dzwiek.efekt(typ, n)

      if (typ === 'drift') trzesnij(3)
      if (typ === 'level') {
        iskry(5 * n, [SP[n]!, '#fff'], 200, scena.me, true)
        wybuch(scena.me, SP[n]!, 0.1 + 0.1 * n)
        trzesnij(2 + n)
        uderz(0.25 * n)
      }
      if (typ === 'zoom') {
        krzycz(['', 'Zryw!', 'Mocny zryw!', 'MEGA ZRYW!'][n]!, SP[n]!, 900 + 200 * n, n > 1 ? 1 : 0)
        scena.flash = 0.06 * n
        trzesnij(4 * n)
        uderz(0.3 * n)
        wybuch(scena.me, SP[n]!, 0.4)
        iskry(12 * n, [SP[n]!, '#fff'])
      }
      if (typ === 'pad') {
        trzesnij(4)
        iskry(10, ['#2fd3c9'])
      }
      if (typ === 'slip') {
        krzycz('Na ogonie!', '#9fe8ff', 900, 0)
        iskry(8, ['#9fe8ff'])
      }
      if (typ === 'rocket') {
        krzycz('Dobry start!', '#5dff9b', 900, 2)
        scena.flash = 0.12
        trzesnij(6)
        iskry(20, [GOLD, '#ff7a1f', '#fff'])
      }
      if (typ === 'box') iskry(10, ['#c98a4b', '#ffe45c'])
      if (typ === 'use' && czym) {
        const now = performance.now()
        rzut = { n: ++count, co: czym, till: now + 600 }
        scena.me.rzuca = { co: czym, t0: now + LOT_MS }
        trzesnij(5)
        uderz(0.5)
      }
      if (typ === 'use' && czym === 'kebab') {
        krzycz('Moc kebaba!', GOLD, 1400, 2)
        scena.flash = 0.22
        trzesnij(9)
        iskry(18, ['#ff7a1f', GOLD])
      }
      if (typ === 'use' && czym === 'piwo') krzycz('Piwo za siebie!', GOLD, 1200, 2)
      if (typ === 'use' && czym === 'kapsel') krzycz('Rzucasz kapslem!', GOLD, 1200, 2)
      if (typ === 'use' && czym === 'ochrona') krzycz('Ochrona, bierz go!', GOLD, 1300, 2)
      if (typ === 'aim') krzycz(czym === 'kapsel' ? 'Kapsel za tobą!' : 'Ochrona cię goni!', BAD, 1100, 2)
      if (typ === 'dodge') krzycz('Ucieczka!', GOOD)
      if (typ === 'shield') {
        krzycz('Piwo cię ratuje!', GOOD, 900, 2)
        iskry(14, ['#f29a1f', '#fff'], 400)
      }
      if (typ === 'spin') {
        krzycz(HIT[czym ?? 'kebab'], BAD, 1100, 2)
        trzesnij(20)
        uderz(1)
        wybuch(scena.me, BAD, 1)
        stoi = performance.now() + 80
        iskry(24, ['#fff', GOLD], 420)
      }
      if (typ === 'land' || typ === 'trick') trzesnij(7)
      if (typ === 'trick') {
        krzycz('Fikołek!', '#ff3d8b')
        iskry(16, ['#ff3d8b', GOLD, '#fff'], 420)
      }
      if (typ === 'wall') {
        trzesnij(10)
        uderz(0.4)
        iskry(10, ['#fff', GOLD], 260)
      }
      if (typ === 'bump') trzesnij(2.5)
      if (typ === 'lap') {
        krzycz('Ostatnie okrążenie!', GOLD, 1500, 2)
        dzwiek.muzyka('last')
      }
      if (typ === 'finish') {
        scena.flash = 0.3
        dzwiek.muzyka('')
        iskry(24, players.map(({ bg }) => bg), 500)
      }
    }

    function zdarzenie({ typ, id, by, czym }: Zdarzenie) {
      const who = byId.get(id)
      const mine = by === me.id && id !== me.id
      const { scena } = wyscig
      const cel = scena.k.find((k) => k.id === id)
      const sprawca = scena.k.find((k) => k.id === by)
      if ((typ === 'strzal' || typ === 'rozlane') && sprawca && !sprawca.me) sprawca.rzuca = { co: czym ?? 'piwo', t0: performance.now() }
      if (typ === 'trafiony' && cel && !cel.me) {
        wybuch(cel, mine ? GOLD : '#fff', mine ? 1 : 0.6)
        iskry(mine ? 26 : 8, [GOLD, '#fff', '#ff7a1f'], 420, cel)
      }
      if (typ === 'trafiony' && mine) {
        krzycz(who ? `Trafienie: ${who.name}!` : 'Trafienie!', GOOD, 1500, 2)
        trzesnij(9)
        uderz(0.7)
        scena.flash = 0.14
      }
      if (typ === 'trafiony' && id !== me.id) dzwiek.efekt('hitfar', mine ? 1 : 0.4)
      const tekst = typ === 'meta' ? 'już na mecie!' : typ === 'trafiony' && czym ? HIT_OTHER[czym] : ''
      if (!who || id === me.id || !tekst) return
      wiadomosci = [...wiadomosci, { n: ++count, bg: who.bg, ink: who.ink, imie: who.name, tekst, till: performance.now() + 2400 }].slice(-1)
    }

    const wyscig = stworzWyscig({
      me, players, difficulty, handicap, seed, send, znak, zdarzenie,
      // Bez crypto.randomUUID, bo po adresie w domowej sieci (http) go nie ma.
      run: Math.random().toString(36).slice(2, 10),
      now: performance.now(),
    })

    /** Miejsce wśród graczy. Zmienia się dopiero, gdy się utrzyma, żeby nie migało przy przepychankach. */
    function miejsce(scena: Scena, now: number) {
      const k = scena.me
      if (k.place !== rival) {
        rival = k.place
        placeAt = now
      }
      if (k.place === place || (now - placeAt < 220 && place && !k.done)) return
      const people = scena.k.filter((one) => !one.bot)
      const passed = people.filter((one) => one.place > k.place && ahead.has(one.id) && !one.done)
      const up = k.place < place
      if (place && scena.t > 0.8 && !k.done) {
        change = { dir: up ? 1 : -1, till: now + 750 }
        dzwiek.efekt(up ? 'up' : 'down')
        if (up && now - praisedAt > 1900 && (passed.length > 0 || k.place === 1)) {
          praisedAt = now
          krzycz(k.place === 1 ? 'Prowadzisz!' : passed.length > 1 ? 'Hurtem ich!' : `Z tyłu: ${passed[0]!.name}!`, k.place === 1 ? GOLD : '#5dff9b')
        }
      }
      place = k.place
      ahead = new Set(people.filter((one) => one.place < place).map((one) => one.id))
    }

    function tabliczka(scena: Scena): Pick<HudStan, 'tabliczka' | 'tabliczkaTon'> {
      const k = scena.me
      const left = tor.N * tor.LAPS - k.d
      const rest = Math.max(0, Math.ceil(DURATION_MS / 1000 - scena.t))
      if (!k.done && rest < 10) {
        if (rest !== lastSecond && wyscig.ja) dzwiek.efekt('tick')
        lastSecond = rest
        return { tabliczka: `Zostało ${rest} s`, tabliczkaTon: 'end' }
      }
      if (left <= 0) return { tabliczka: 'Meta!', tabliczkaTon: 'hot' }
      if (left < 200) return { tabliczka: `Meta ${Math.ceil(left / 10) * 10} m`, tabliczkaTon: 'hot' }
      return { tabliczka: `Okr. ${Math.min(tor.LAPS, Math.max(1, Math.floor(k.d / tor.N) + 1))}/${tor.LAPS}`, tabliczkaTon: '' }
    }

    function pokaz(scena: Scena, now: number) {
      const k = scena.me
      const people = scena.k.filter((one) => !one.bot)
      wiadomosci = wiadomosci.filter((one) => one.till > now)
      if (okrzyk && okrzyk.till < now) okrzyk = null
      if (rzut && rzut.till < now) rzut = null
      const hint = wyscig.jade && wyscig.ja ? nauka.podpowiedz(scena, palec.current !== null, wyscig.zagrozenie !== null, now) : null
      const next: HudStan = {
        gracze: people.map((one) => {
          const { bg, ink, name } = byId.get(one.id)!
          return { id: one.id, bg, ink, name, me: one.me, mood: moodOf(one), done: one.done > 0 }
        }),
        miejsce: place || k.place,
        ile: people.length,
        zmiana: change && change.till > now ? change.dir : 0,
        ...tabliczka(scena),
        item: k.done || !wyscig.ja ? null : k.item,
        losowanie: wyscig.losowanie,
        rzut: rzut && { n: rzut.n, co: rzut.co },
        podpowiedz: hint?.text ?? '',
        dobrze: hint?.good ?? false,
        okrzyk: okrzyk && { n: okrzyk.n, text: okrzyk.text, kolor: okrzyk.kolor, ms: okrzyk.ms },
        wiadomosci: wiadomosci.map(({ till: _, ...one }) => one),
        koniec: k.done ? { miejsce: k.place, ile: people.length, czas: seconds(k.done), reszta: people.some((one) => !one.done) } : null,
      }
      if (JSON.stringify(next) === JSON.stringify(shown)) return
      shown = next
      setHud(next)
    }

    let last = performance.now()
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000)
      last = now
      const { W } = swiat.kamera
      const thumb = palec.current
      const steer = thumb ? krzywa((thumb.x - thumb.a) / zasieg(W)) : 0
      const scena = wyscig.klatka(dt, steer, now)
      if (!scena) return
      const { ja } = wyscig

      if (!running && scena.t > 0) {
        running = true
        if (scena.t < 1) {
          krzycz('JAZDA!', '#5dff9b', 800)
          dzwiek.efekt('start')
        }
        lap = Math.floor(scena.me.d / tor.N)
        dzwiek.muzyka(lap >= tor.LAPS - 1 ? 'last' : 'race')
      }
      // Widz nie dostaje znaków od własnego wózka, więc okrążenie liczymy tu.
      if (!ja && lap === 0 && scena.me.d >= tor.N) {
        lap = 1
        dzwiek.muzyka('last')
      }

      scena.shake = scena.shake < 0.2 ? 0 : scena.shake * 0.88 ** (dt * 60)
      scena.flash *= 0.88 ** (dt * 60)
      scena.cios = scena.cios < 0.02 ? 0 : scena.cios * 0.86 ** (dt * 60)
      const k = scena.me
      if (ja && k.off && k.v > 10 && !k.done && !swiat.kamera.calm) scena.shake = Math.max(scena.shake, 2.5)
      const spot = swiat.pt(k.d, k.x)
      if (spot && k.drift && k.spin <= 0 && k.hop <= 0) {
        const level = poziom(k.charge)
        for (let i = 0; i < (level ? 2 : 1); i++) {
          scena.bits.push({
            x: spot.x + (i % 2 ? 1 : -1) * spot.s * 150,
            y: spot.y - 4,
            vx: -k.drift * rnd(60, 260) + rnd(-60, 60),
            vy: rnd(-130, -20),
            life: rnd(0.25, 0.45 + 0.08 * level),
            c: level ? SP[level]! : '#cfd6ff',
            s: level ? rnd(3, 5 + 1.5 * level) : 3,
          })
        }
      }
      for (const bit of scena.bits) {
        bit.life -= dt
        bit.vy += 900 * dt
        bit.x += bit.vx * dt
        bit.y += bit.vy * dt
      }
      scena.bits = scena.bits.filter((bit) => bit.life > 0).slice(-160)

      // Strzał pojawia się dopiero, gdy postać wypuści go z ręki.
      scena.shots = scena.shots.filter((shot) => {
        const t0 = scena.k.find((one) => one.id === shot.by)?.rzuca?.t0
        return !t0 || now >= t0 + RZUT.start || now < t0 - LOT_MS
      })
      miejsce(scena, now)
      if (now >= stoi || swiat.kamera.calm) swiat.draw(scena, now)
      const where = swiat.pt(k.d, k.x)
      if (ja && !k.done && now >= stoi) rysujSter(swiat.kamera, scena, where, thumb, now, nauka.demo)

      const danger = wyscig.zagrozenie
      if (danger && where) {
        const side = Math.min(1, Math.max(-1, (danger.x - k.x) * 2.2))
        ruch.current?.ostrzez(danger.kind, Math.min(W - 32, Math.max(32, where.x + side * W * 0.24)), where.y + W * 0.115 - Math.abs(side) * W * 0.18, danger.blisko)
        if (now - beepAt > 330 - danger.blisko * 230) {
          beepAt = now
          dzwiek.efekt('beep', danger.blisko)
        }
      } else ruch.current?.ostrzez(null, 0, 0, 0)
      ruch.current?.mapa(Object.fromEntries(scena.k.filter((one) => !one.bot).map((one) => [one.id, one.d])))
      dzwiek.toczenie(k.done ? null : k)
      pokaz(scena, now)
    })

    const resize = new ResizeObserver(() => swiat.fit())
    resize.observe(node)

    return {
      swiat,
      wyscig,
      /** Pierwsze dotknięcie zaraz po „JAZDA!” daje rozpęd: im szybciej, tym mocniejszy. */
      dotyk() {
        dzwiek.odblokuj()
        const { ja, scena } = wyscig
        if (launched || !ja) return
        launched = true
        if (scena.t < LAUNCH_S) {
          rakieta(ja, 1 - (scena.t / LAUNCH_S) * 0.7)
          znak('rocket')
        }
      },
      przedmiot() {
        if (wyscig.uzyj(performance.now())) return
        if (!wyscig.scena.me.item && !wyscig.losowanie) dzwiek.efekt('no')
      },
      stop() {
        cancelAnimationFrame(frame)
        resize.disconnect()
        dzwiek.stop()
      },
    }
  }

  useEffect(() => {
    const game = start(canvas.current!)
    gra.current = game
    const release = () => (palec.current = null)
    document.addEventListener('visibilitychange', release)
    return () => {
      document.removeEventListener('visibilitychange', release)
      gra.current = null
      game.stop()
    }
  }, [])

  useEffect(() => {
    if (state) gra.current?.wyscig.stan(state, performance.now())
  }, [state])

  const down = (event: PointerEvent<HTMLDivElement>) => {
    const game = gra.current
    if (!game || event.button > 0) return
    const { offsetX, offsetY } = event.nativeEvent
    const { clientWidth, clientHeight } = event.currentTarget
    game.dotyk()
    if (palec.current || naPrzycisku(offsetX, offsetY, clientWidth, clientHeight)) return game.przedmiot()
    palec.current = { id: event.pointerId, x: offsetX, a: offsetX }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const thumb = palec.current
    if (thumb?.id !== event.pointerId) return
    thumb.x = event.nativeEvent.offsetX
    const reach = zasieg(event.currentTarget.clientWidth)
    const off = thumb.x - thumb.a
    if (Math.abs(off) > reach) thumb.a = thumb.x - Math.sign(off) * reach
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (palec.current?.id === event.pointerId) palec.current = null
  }

  return (
    <div className={css.pole} data-testid="wozkowisko" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
      <canvas ref={canvas} className={css.plotno} />
      <Hud ref={ruch} mapa={mapa} {...hud} />
    </div>
  )
}
