// Cały przebieg na jednym telefonie: wzór, robótka, wypychanie, przyszywanie i rewia.
// Czas gry i cudze maskotki przychodzą ze stanu pokoju, a własna robótka dzieje się od razu pod palcem.

import type { Mood } from '../wspolne/Postac.tsx'
import { INK, KROJ, kolo, miedzy, obrazek, ogranicz, wielokat, type Plotno, type Punkt } from '../wozkowisko/pedzel.ts'
import { malujCialo, malujTwarz, rysopis } from '../wozkowisko/postacie.ts'
import type { stworzDzwiek } from './dzwiek.ts'
import { NAJWEZEJ, NAZWY, PROMIEN, RZEDOW, SZYCIE_DO, SZYCIE_OD, SZYCIE_S, WYPYCHA_S, WYSOKOSC, WZOR_S, opis, robotka, zWzoru, type Czesc, type Faza, type Maskotka } from './logika.ts'
import type { Ruch, State } from './logic.ts'
import { czesc, maluj, rzad, yRzedu } from './maskotka.ts'
import { KOLORY, klebek, szydelko } from './wloczka.ts'

const ZLOTO = '#ffc928'
const TLO = '#ffb3a0'
const STOL = '#c9563f'
const PODGLAD_S = 1.1

export interface Zawodnik {
  id: string
  /** Miejsce koloru w COLORS. */
  i: number
  imie: string
}
interface Opcje {
  /** Pierwszy to ja. */
  gracze: Zawodnik[]
  stan: State
  seed: number
  /** Jak długo widzę wzór. */
  podgladS: number
  send(ruch: Ruch): void
  dzwiek: ReturnType<typeof stworzDzwiek>
}

export function stworzGre(plotno: HTMLCanvasElement, { gracze, stan, seed, podgladS, send, dzwiek }: Opcje) {
  const wzor = stan.wzor
  const g = plotno.getContext('2d')!
  const spokoj = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ja = gracze[0]!
  const cel = zWzoru(wzor)
  const OBRAZ_H = wzor.czesci.some(({ co }) => ['uszysko', 'wisienka', 'kwiatek', 'uszko'].includes(co)) ? 480 : 425
  let D = 1
  let W = 1
  let H = 1
  let zegar = 0
  /** Wspólny czas gry, dociągany płynnie do czasu serwera. */
  let czas = stan.t
  let przyszedl = performance.now()
  let wyslano = 0
  let faza: Faza = 'wzor'
  /** Czas od początku tej fazy. */
  let t = 0
  const moja: Maskotka = { rzedy: [], czesci: [] }
  /** Teraz robiony rząd: zrobiona część i szerokość pod palcem. */
  let ile = 0
  let szer = cel.rzedy[0]!
  let chce = szer
  let ruszyl = false
  let dotknal = false
  let podglad = 0
  let zerknal = false
  let palec: { x: number; y: number } | null = null
  let tyk = 0
  let podskok = 0
  let klaczki: { x: number; y: number; vx: number; vy: number; t: number; kolor: string; r: number }[] = []
  let wszystkie: { m: Maskotka; proc: number; opis: string; obraz: HTMLCanvasElement }[] = []
  let kolejnosc: number[] = []
  /** Po kolei od najlepszej, remisy dzielą miejsce. */
  const miejsce = (n: number) => 1 + wszystkie.filter(({ proc }) => proc > wszystkie[n]!.proc).length
  let ostatniProc = -1
  let spadlo = 0
  let ogloszone = false

  function dopasuj() {
    D = Math.min(2, devicePixelRatio || 1)
    W = Math.max(1, plotno.clientWidth)
    H = Math.max(1, plotno.clientHeight)
    plotno.width = Math.round(W * D)
    plotno.height = Math.round(H * D)
  }
  const skala = () => Math.min((W * 0.43) / PROMIEN, (H - 230) / (WYSOKOSC + 40))
  /** Podstawa maskotki na stole. */
  const stol = () => H - 118

  function napisz(text: string, x: number, y: number, px: number, kolor: string, align: CanvasTextAlign = 'center') {
    g.font = `400 ${px}px ${KROJ}`
    g.textAlign = align
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = px * 0.26
    g.strokeStyle = INK
    g.strokeText(text, x, y + px * 0.05)
    g.fillStyle = kolor
    g.fillText(text, x, y)
  }
  const zmiesc = (text: string, px: number, szeroko = W * 0.92) => Math.min(px, szeroko / (text.length * 0.58))

  function awatar(q: Plotno, i: number, x: number, y: number, sk: number, mina: Mood) {
    q.save()
    q.translate(x, y)
    q.scale(sk, sk)
    q.translate(-50, -106)
    obrazek(q, `maskotka ciało ${i}`, true, [-14, -14, 128, 126], (p) => malujCialo(p, i))
    const [tx, ty, ts] = rysopis(i).twarz
    q.translate(tx, ty)
    q.scale(ts, ts)
    const mruga = !spokoj && (zegar + i * 1.7) % 3.4 < 0.12
    obrazek(q, `maskotka twarz ${i} ${mruga ? 'mruga' : mina}`, true, [-34, -24, 68, 58], (p) => malujTwarz(p, i, mina, mruga))
    q.restore()
  }

  function tlo(blat: number) {
    g.fillStyle = TLO
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ff9f8a'
    g.beginPath()
    g.arc(W / 2, blat - H * 0.22, Math.min(W * 0.62, H * 0.42), 0, 7)
    g.fill()
    g.fillStyle = STOL
    g.fillRect(0, blat - 14, W, H)
    g.fillStyle = INK
    g.fillRect(0, blat - 18, W, 5)
    // Serweta z ząbkami
    g.fillStyle = '#fff3e0'
    for (let k = 0; k <= 14; k++) {
      const a = (k / 14) * Math.PI
      g.beginPath()
      g.arc(W / 2 - Math.cos(a) * W * 0.4, blat + Math.sin(a) * 30, 13, 0, 7)
      g.fill()
    }
    g.beginPath()
    g.ellipse(W / 2, blat, W * 0.4, 30, 0, 0, 7)
    g.fill()
  }

  function klaczek(x: number, y: number, n: number, moc: number, kolory: string[], r = 6) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283
      const v = moc * (0.3 + Math.random())
      klaczki.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - moc * 0.4, t: 0.4 + Math.random() * 0.5, kolor: kolory[k % kolory.length]!, r: r * (0.5 + Math.random()) })
    }
  }

  /** Miejsce palca w jednostkach maskotki. Część wisi nad palcem, żeby było ją widać. */
  function naMaskotce(p: { x: number; y: number }): Pick<Czesc, 'x' | 'y'> {
    const s = skala()
    return { x: ogranicz((p.x - W / 2) / s / PROMIEN, -1.1, 1.1), y: ogranicz((stol() - (p.y - 62)) / s / WYSOKOSC, 0, 1.2) }
  }
  const nastepna = () => wzor.czesci[moja.czesci.length]

  function przyszyj(p: { x: number; y: number }) {
    const c = nastepna()
    if (!c) return
    const m = naMaskotce(p)
    moja.czesci.push({ co: c.co, ...m })
    wyslij()
    navigator.vibrate?.(18)
    podskok = 1
    dzwiek.przyszyte(moja.czesci.length)
    klaczek(W / 2 + m.x * PROMIEN * skala(), stol() - m.y * WYSOKOSC * skala(), 10, 150, ['#fff', ZLOTO], 4)
  }

  function wyslij() {
    wyslano = performance.now()
    const p = (x: number) => Math.round(x * 100) / 100
    send({ r: moja.rzedy.map(p), c: moja.czesci.map(({ x, y }) => [p(x), p(y)]) })
  }

  /** Serwer ma pierwszeństwo: stąd bierze robótkę widz i ten, kto wrócił w środku gry. */
  function zeStanu() {
    const s = stan.gracze[ja.id]
    if (!s) return
    s.r.forEach((w, i) => (moja.rzedy[i] = w))
    if (!dotknal && s.r.length) chce = s.r.at(-1)!
    if (s.c.length > moja.czesci.length) {
      moja.czesci = s.c.map(([x, y], i) => ({ co: wzor.czesci[i]!.co, x, y }))
      podskok = 1
    }
  }

  function przejdz(nowa: Faza) {
    faza = nowa
    palec = null
    if (nowa === 'robotka') dzwiek.koniecWzoru()
    if (nowa === 'wypycha') dzwiek.wypycha()
    if (nowa === 'rewia') {
      wszystkie = gracze.map(({ id, i }, n) => {
        const s = stan.gracze[id]!
        const m: Maskotka = { rzedy: s.r, czesci: s.c.map(([x, y], k) => ({ co: wzor.czesci[k]!.co, x, y })) }
        const proc = stan.proc?.[id] ?? 0
        return { m, proc, opis: s.r.length ? opis(proc, seed + i) : 'Została w kłębku', obraz: zdjecie(m, i) }
      })
      kolejnosc = gracze.map((_, n) => n).sort((a, b) => wszystkie[b]!.proc - wszystkie[a]!.proc)
    }
  }

  /** Gotowa maskotka raz na zawsze jako obrazek, żeby osiem naraz nie zwalniało. */
  function zdjecie(m: Maskotka, i: number) {
    const p = document.createElement('canvas')
    p.width = 360
    p.height = OBRAZ_H
    const q = p.getContext('2d')!
    q.translate(180, OBRAZ_H - 14)
    maluj(q, m, i)
    return p
  }
  // Wyższy obrazek tylko dla wzorów, z których coś wystaje u góry
  const obrazWzoru = zdjecie(cel, ja.i)

  function karta(x: number, y: number, w: number, kat: number) {
    const h = w * 1.26
    g.save()
    g.translate(x, y)
    g.rotate(kat)
    g.fillStyle = INK
    g.beginPath()
    g.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 16, 16)
    g.fill()
    g.fillStyle = '#fff3e0'
    g.beginPath()
    g.roundRect(-w / 2, -h / 2, w, h, 12)
    g.fill()
    const s = Math.min((h * 0.94) / OBRAZ_H, (w * 0.94) / 360)
    g.drawImage(obrazWzoru, -180 * s, h * 0.47 - OBRAZ_H * s, 360 * s, OBRAZ_H * s)
    g.restore()
  }

  function pasekCzasu(zostalo: number) {
    g.fillStyle = INK
    g.beginPath()
    g.roundRect(14, 12, W - 28, 16, 8)
    g.fill()
    if (zostalo <= 0.01) return
    g.fillStyle = zostalo < 0.25 ? '#ff4d2e' : '#fff'
    g.beginPath()
    g.roundRect(17, 15, (W - 34) * zostalo, 10, 5)
    g.fill()
  }

  function rysujWzor() {
    tlo(H * 0.8)
    const w = Math.min(W * 0.74, (H - 210) / 1.26)
    const wjazd = spokoj ? 1 : 1 - (1 - ogranicz(t / 0.35)) ** 3
    const wyjazd = ogranicz((t - podgladS) / 0.3) ** 2
    karta(W / 2, H * 0.47 + (1 - wjazd) * H - wyjazd * H, w, spokoj ? 0 : Math.sin(t * 2) * 0.02)
    const text = t < podgladS ? 'Zapamiętaj!' : 'Szykuj palec!'
    napisz(text, W / 2, 58, zmiesc(text, 38), ZLOTO)
    napisz(wzor.nazwa, W / 2, H - 62, 34, '#fff')
    pasekCzasu(Math.max(0, 1 - t / podgladS))
  }

  function rysujRobotke() {
    const s = skala()
    const dol = stol()
    tlo(dol + 8)
    const kolor = KOLORY[ja.i]![0]
    const i = moja.rzedy.length
    const w = szer * PROMIEN * s
    const y = dol + yRzedu(Math.min(i, RZEDOW - 1)) * s
    // Prowadnice: tak szeroko będzie
    if (faza === 'robotka') {
      g.strokeStyle = '#ffffffb3'
      g.lineWidth = 3
      g.setLineDash([3, 9])
      g.beginPath()
      for (const z of [-1, 1]) {
        g.moveTo(W / 2 + z * w, y - 40)
        g.lineTo(W / 2 + z * w, dol)
      }
      g.stroke()
      g.setLineDash([])
    }
    g.save()
    g.translate(W / 2, dol)
    g.scale(s, s)
    maluj(g, moja, ja.i)
    if (faza === 'robotka') rzad(g, i, szer, kolor, ile)
    g.restore()
    if (faza === 'robotka') {
      const hx = W / 2 - w + 2 * w * ile
      const [kx, ky]: Punkt = [W - 48, H - 48]
      for (const [c, gr] of [[INK, 8], [kolor, 4.5]] as const) {
        g.strokeStyle = c
        g.lineWidth = gr
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(kx, ky - 26)
        g.quadraticCurveTo(W * 0.9, y + 60, hx, y)
        g.stroke()
      }
      // Uchwyty pod palec
      for (const z of [-1, 1]) {
        const x = W / 2 + z * w
        const q = palec ? 1 : 1 + (spokoj ? 0 : Math.sin(zegar * 6) * 0.12)
        kolo(g, x, y, 17 * q, INK, false)
        kolo(g, x, y, 13 * q, palec ? ZLOTO : '#fff', false)
        wielokat(g, [[x + z * 7, y], [x - z * 3, y - 6], [x - z * 3, y + 6]], INK)
      }
      g.save()
      g.translate(hx, y)
      g.scale(0.8, 0.8)
      g.translate(0, spokoj ? 0 : -Math.abs(Math.sin(zegar * 14)) * 8)
      szydelko(g, ZLOTO)
      g.restore()
      g.save()
      g.translate(kx, ky)
      g.scale(0.8, 0.8)
      klebek(g, ja.i, zegar * 2)
      g.restore()
      if (!zerknal) {
        const q = spokoj ? 1 : 1 + Math.sin(zegar * 4) * 0.03
        g.save()
        g.translate(62, H - 40)
        g.scale(q, q)
        g.fillStyle = INK
        g.beginPath()
        g.roundRect(-54, -24, 108, 52, 18)
        g.fill()
        g.fillStyle = '#fff'
        g.beginPath()
        g.roundRect(-50, -20, 100, 40, 14)
        g.fill()
        g.fillStyle = INK
        g.font = `400 19px ${KROJ}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('Zerknij', 0, 1)
        g.restore()
      }
      const mina: Mood = Math.abs(chce - szer) > 0.12 ? 'effort' : 'ok'
      awatar(g, ja.i, W / 2, H - 6, 0.62, mina)
      const text = i < 2 && !ruszyl ? 'Przesuwaj palec na boki' : i < 4 ? 'Dalej od środka = szerzej' : i > RZEDOW - 3 ? 'Jeszcze czubek!' : wzor.nazwa
      napisz(text, W / 2, 54, zmiesc(text, 28), '#fff')
      if (podglad > 0) {
        const p = Math.min(1, (PODGLAD_S - podglad) * 9, podglad * 9)
        const wk = Math.min(W * 0.46, 200)
        karta(W / 2, 74 + wk * 0.63 - (1 - p) * 330, wk, -0.04)
      }
    }
  }

  function rysujSzycie() {
    const s = skala()
    const dol = stol()
    tlo(dol + 8)
    const puch = faza === 'wypycha' ? ogranicz(t / WYPYCHA_S) : 1
    const fala = spokoj ? 0 : faza === 'wypycha' ? Math.sin(t * 24) * 0.05 * (1 - puch) : Math.sin(podskok * 9) * podskok * 0.06
    const plasko = miedzy(0.9, 1, puch)
    g.save()
    g.translate(W / 2, dol)
    g.scale(s * (plasko + fala), s * (plasko - fala))
    maluj(g, moja, ja.i, podskok > 0 ? podskok * 14 : Math.sin(zegar) * 0.4)
    g.restore()
    if (faza === 'wypycha') return napisz('Wypychanie!', W / 2, 54, 34, ZLOTO)

    const c = nastepna()
    pasekCzasu(1 - t / SZYCIE_S)
    if (!c) {
      napisz('Gotowe!', W / 2, 58, 38, ZLOTO)
      const reszta = gracze.filter(({ id }) => id !== ja.id && (stan.gracze[id]?.c.length ?? 0) < wzor.czesci.length)
      if (reszta.length) napisz('Jeszcze szyją', W / 2, H - 78, 17, '#fff')
      reszta.forEach(({ i }, k) => awatar(g, i, W / 2 + (k - (reszta.length - 1) / 2) * Math.min(48, (W - 40) / reszta.length), H - 8, 0.44, 'effort'))
      return
    }
    const text = `Przyszyj ${NAZWY[c.co]}`
    napisz(text, W / 2, 56, zmiesc(text, 32), '#fff')
    napisz(`${moja.czesci.length + 1} z ${wzor.czesci.length}`, W / 2, 88, 17, ZLOTO)
    const sk = s * (c.co === 'uszysko' && !palec ? 0.6 : 1)
    if (palec) {
      const m = naMaskotce(palec)
      const [x, y] = [W / 2 + m.x * PROMIEN * s, dol - m.y * WYSOKOSC * s]
      g.strokeStyle = '#fff'
      g.lineWidth = 3
      g.setLineDash([4, 6])
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(palec.x, palec.y)
      g.stroke()
      g.setLineDash([])
      g.save()
      g.translate(x, y)
      g.scale(sk * 1.08, sk * 1.08)
      czesc(g, { co: c.co, x: m.x }, ja.i, zegar * 6)
      g.restore()
    } else {
      const y = H - 50 + (spokoj ? 0 : Math.sin(zegar * 6) * 5)
      kolo(g, W / 2, H - 50, 44, INK, false)
      kolo(g, W / 2, H - 50, 39, '#fff3e0', false)
      g.save()
      g.translate(W / 2, y)
      g.scale(sk, sk)
      czesc(g, { co: c.co, x: c.x }, ja.i, zegar * 3)
      g.restore()
      if (!moja.czesci.length) napisz('Przeciągnij i puść', W / 2, H - 106, 19, '#fff')
    }
    awatar(g, ja.i, 46, H - 6, 0.62, moja.czesci.length ? 'happy' : 'ok')
  }

  function rysujRewie() {
    const n = gracze.length
    g.fillStyle = '#7a3563'
    g.fillRect(0, 0, W, H)
    const gora = 158
    // Tyle kolumn, przy ilu maskotki wychodzą największe
    const wielkosc = (k: number) => Math.min(((H - gora) / Math.ceil(n / k) - 76) / OBRAZ_H, (W / k - 12) / 345)
    const kolumn = [2, 3, 4].reduce((a, b) => (wielkosc(b) > wielkosc(a) ? b : a))
    const rzedow = Math.ceil(n / kolumn)
    const [kw, kh] = [W / kolumn, (H - gora) / rzedow]
    const liczy = 0.8 + n * 0.28
    const f = 1 - (1 - ogranicz((t - liczy) / 1.8)) ** 2
    const gotowe = t > liczy + 2
    karta(W * 0.2, 80, 104, -0.06)
    const naj = kolejnosc[0]!
    const koniec = kolejnosc.at(-1)!
    const text = !gotowe ? `To miał być: ${wzor.nazwa}` : miejsce(0) === 1 ? 'Twoja najlepsza!' : miejsce(0) === n ? 'Twoja najgorsza…' : `Wygrywa ${gracze[naj]!.imie}`
    napisz(text, W * 0.67, 66, zmiesc(text, 30, W * 0.54), gotowe ? ZLOTO : '#fff')
    if (gotowe) napisz(`Twoje miejsce: ${miejsce(0)} z ${n}`, W * 0.67, 100, 17, '#fff')
    gracze.forEach((z, k) => {
      const { proc, obraz, opis: slowa } = wszystkie[k]!
      const x = (k % kolumn + 0.5) * kw
      const y0 = gora + Math.floor(k / kolumn) * kh
      const spada = ogranicz((t - 0.5 - k * 0.28) / 0.22)
      g.fillStyle = z === ja ? '#a84a86' : '#8f4376'
      g.beginPath()
      g.roundRect(x - kw / 2 + 5, y0 + 3, kw - 10, kh - 10, 16)
      g.fill()
      if (gotowe && miejsce(k) === 1) {
        g.strokeStyle = ZLOTO
        g.lineWidth = 5
        g.stroke()
      }
      const maly = kw < 110
      const podloga = y0 + kh - (maly ? 62 : 58)
      const s = Math.min((podloga - y0 - 14) / OBRAZ_H, (kw - 12) / 345)
      if (spada > 0) {
        const zgniot = spokoj ? 0 : Math.max(0, 1 - Math.abs(t - 0.74 - k * 0.28) * 7) * 0.2
        const hop = gotowe && miejsce(k) === 1 && !spokoj ? Math.abs(Math.sin(t * 6)) * 16 : 0
        const lezy = gotowe && k === koniec && miejsce(k) > 1 ? ogranicz((t - liczy - 2) * 3) * 0.5 : 0
        g.save()
        g.translate(x, podloga - hop - (1 - spada) * H)
        g.rotate(lezy)
        g.scale(s * (1 + zgniot), s * (1 - zgniot))
        g.drawImage(obraz, -180, 14 - OBRAZ_H)
        g.restore()
      }
      awatar(g, z.i, x - kw / 2 + (maly ? 18 : 26), y0 + kh - 27, maly ? 0.3 : 0.44, gotowe ? (miejsce(k) === 1 ? 'happy' : k === koniec ? 'hit' : 'ok') : 'effort')
      if (t > liczy) napisz(`${Math.round(proc * f)}%`, x + (maly ? 14 : 22), y0 + kh - (maly ? 38 : 40), maly ? 20 : 28, miejsce(k) === 1 && gotowe ? ZLOTO : '#fff')
      const podpis = gotowe ? slowa : z.imie
      napisz(podpis, x, y0 + kh - 18, zmiesc(podpis, 15, kw - 18), '#fff')
    })
    const zw = [W * ((naj % kolumn) + 0.5) / kolumn, gora + (Math.floor(naj / kolumn) + 0.4) * kh] as const
    return { liczy, f, gotowe, zw }
  }

  function krok(dt: number) {
    zegar += dt
    const naSerwerze = stan.t + Math.min(0.5, (performance.now() - przyszedl) / 1000)
    czas += dt
    const roznica = naSerwerze - czas
    czas = Math.abs(roznica) > 0.4 ? naSerwerze : czas + roznica * 0.06
    podskok = Math.max(0, podskok - dt * 2.2)

    const { n, ile: czesc } = robotka(czas)
    if (stan.rewia !== null && czas >= stan.rewia) {
      if (faza !== 'rewia') przejdz('rewia')
    } else if (faza !== 'rewia') {
      const nowa: Faza = czas < WZOR_S ? 'wzor' : n < RZEDOW ? 'robotka' : czas < SZYCIE_OD ? 'wypycha' : 'szycie'
      // Ostatni rząd domyka się jeszcze w starej fazie
      if (n > moja.rzedy.length) dorob(n)
      if (nowa !== faza) przejdz(nowa)
    }
    t = faza === 'wzor' ? czas : faza === 'robotka' ? czas - WZOR_S : faza === 'wypycha' ? czas - SZYCIE_OD + WYPYCHA_S : faza === 'szycie' ? czas - SZYCIE_OD : czas - stan.rewia!

    if (faza === 'robotka') {
      ile = czesc
      podglad = Math.max(0, podglad - dt)
      if (palec) {
        chce = ogranicz(Math.abs(palec.x - W / 2) / (PROMIEN * skala()), NAJWEZEJ, 1)
        ruszyl = dotknal = true
      }
      szer += (chce - szer) * Math.min(1, dt * 16)
      tyk += dt * (6 + szer * 12)
      if (tyk > 1) {
        tyk = 0
        dzwiek.oczko()
      }
    }
    if (faza === 'wypycha' && Math.random() < dt * 30) klaczek(W / 2 + (Math.random() - 0.5) * W * 0.5, stol() - Math.random() * WYSOKOSC * skala(), 2, 130, ['#fff'], 9)
    if (faza === 'szycie' && czas >= SZYCIE_DO && palec) {
      przyszyj(palec)
      palec = null
    }
  }

  /** Domyka rzędy do tylu. Zwykle jeden, a po powrocie do gry wszystkie zaległe naraz. */
  function dorob(ileRzedow: number) {
    while (moja.rzedy.length < ileRzedow) moja.rzedy.push(szer)
    wyslij()
    dzwiek.rzad(szer)
    navigator.vibrate?.(8)
    const s = skala()
    klaczek(W / 2 + szer * PROMIEN * s, stol() + yRzedu(ileRzedow - 1) * s, 5, 90, [KOLORY[ja.i]![0], '#fff'], 4)
  }

  function rysuj(dt: number) {
    krok(dt)
    g.setTransform(D, 0, 0, D, 0, 0)
    if (faza === 'wzor') rysujWzor()
    else if (faza === 'robotka') rysujRobotke()
    else if (faza !== 'rewia') rysujSzycie()
    else {
      const { liczy, f, gotowe, zw } = rysujRewie()
      const ileSpadlo = Math.min(gracze.length, Math.max(0, Math.floor((t - 0.72) / 0.28) + 1))
      if (ileSpadlo > spadlo) {
        spadlo = ileSpadlo
        dzwiek.upadek()
      }
      const p = Math.floor(100 * f)
      if (t > liczy && p > ostatniProc + 3) {
        ostatniProc = p
        dzwiek.liczy(p)
      }
      if (gotowe && !ogloszone) {
        ogloszone = true
        dzwiek.wynik(miejsce(0) === 1)
        klaczek(...zw, miejsce(0) === 1 ? 60 : 24, 380, [ZLOTO, '#fff', '#2fd3c9', '#ff3d8b'], 6)
      }
    }
    klaczki = klaczki.filter((d) => (d.t -= dt) > 0)
    for (const d of klaczki) {
      d.vy += 380 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      g.globalAlpha = Math.min(1, d.t * 4)
      kolo(g, d.x, d.y, d.r, d.kolor, false)
    }
    g.globalAlpha = 1
  }

  zeStanu()
  return {
    dopasuj,
    rysuj,
    stan(nowy: State) {
      stan = nowy
      przyszedl = performance.now()
      zeStanu()
      // Coś nie doszło, na przykład przez chwilę bez zasięgu
      const s = stan.gracze[ja.id]
      if (s && stan.rewia === null && (s.r.length < moja.rzedy.length || s.c.length < moja.czesci.length) && przyszedl - wyslano > 500) wyslij()
    },
    /** Oddaje true, gdy to był przycisk podglądu wzoru. */
    zerknij(x: number, y: number) {
      if (faza !== 'robotka' || zerknal || x > 124 || y < H - 74) return false
      zerknal = true
      podglad = PODGLAD_S
      return true
    },
    wcisnij(x: number, y: number) {
      if (faza === 'robotka' || (faza === 'szycie' && czas < SZYCIE_DO && nastepna())) palec = { x, y }
    },
    przesun(x: number, y: number) {
      if (palec) palec = { x, y }
    },
    pusc() {
      if (faza === 'szycie' && palec) przyszyj(palec)
      palec = null
    },
  }
}
