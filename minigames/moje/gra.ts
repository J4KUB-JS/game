// Obraz całej sali na jednym telefonie: stoliki, biegacze, fanty, okrzyki i wynik.

import { COLORS } from '../../src/shared/config.ts'
import type { Mood } from '../wspolne/Postac.tsx'
import { INK, KROJ, kolo, miedzy, obrazek, ogranicz, wielokat, type Plotno } from '../wozkowisko/pedzel.ts'
import { malujCialo, malujTwarz, rysopis } from '../wozkowisko/postacie.ts'
import type { stworzDzwiek } from './dzwiek.ts'
import { fant } from './fanty.ts'
import { FANTY, FINAL_S, GRA_S, MIEJSC, SH, STOL_H, STOL_W, SW, SZARZA_CO, cena, miejsce, mnoznik, naStoliku, niesiony, stolik, type State, type Zdarzenie } from './logic.ts'

const ZLOTO = '#ffc928'
const ZLE = '#ff4d2e'
const DOBRZE = '#5dff9b'
const GORA = 58

export interface Zawodnik {
  id: string
  /** Miejsce koloru w COLORS. */
  i: number
  imie: string
}
interface Postac {
  x: number
  y: number
  /** Gdzie był przed chwilą, do smugi po szarży. */
  slad: { x: number; y: number }[]
  krok: number
  zgniot: number
}

export function stworzGre(plotno: HTMLCanvasElement, gracze: Zawodnik[], ja: string, stan: State, dzwiek: ReturnType<typeof stworzDzwiek>) {
  const g = plotno.getContext('2d')!
  const spokoj = matchMedia('(prefers-reduced-motion: reduce)').matches
  const kto = new Map(gracze.map((z) => [z.id, z]))
  const mojNr = Math.max(0, stan.g.findIndex((o) => o.id === ja))
  const N = stan.g.length
  let D = 1
  let W = 1
  let H = 1
  let s = 1
  let ox = 0
  let oy = GORA
  let zegar = 0
  let widziane = stan.nr
  let stoi = 0
  let trzes = 0
  let blysk = 0
  let kolorBlysku = '#fff'
  let alarm = 0
  let okrzyk: { text: string; kolor: string; t: number; sila: number } | null = null
  let pasek: { text: string; kolor: string; t: number; sila: number } | null = null
  let drobne: { x: number; y: number; vx: number; vy: number; t: number; kolor: string; r: number }[] = []
  let napisy: { x: number; y: number; t: number; text: string; kolor: string; px: number }[] = []
  let monety: { x: number; y: number; t: number; do: number }[] = []
  let sekunda = 0
  let szarzy = 0
  let wzietych = 0
  let podium = 0
  let odliczone = 99
  const postacie = new Map<string, Postac>(stan.g.map(({ id, x, y }) => [id, { x, y, slad: [], krok: 0, zgniot: 0 }]))
  const fanty = new Map<number, { x: number; y: number; wys: number; zgniot: number; nowy: number }>()
  const licznik = new Map(stan.g.map(({ id, p }) => [id, p]))
  let palec: { x0: number; y0: number; x: number; y: number } | null = null

  function dopasuj() {
    D = Math.min(2, devicePixelRatio || 1)
    W = Math.max(1, plotno.clientWidth)
    H = Math.max(1, plotno.clientHeight)
    plotno.width = Math.round(W * D)
    plotno.height = Math.round(H * D)
    s = Math.min(W / SW, (H - GORA) / SH)
    ox = (W - SW * s) / 2
    oy = GORA + (H - GORA - SH * s) / 2
  }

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
  const zmiesc = (text: string, px: number, szeroko: number) => Math.min(px, szeroko / (text.length * 0.6))
  const krzycz = (text: string, kolor: string, sila = 1) => {
    if (!okrzyk || okrzyk.t > 0.6 || sila >= okrzyk.sila) okrzyk = { text, kolor, t: 0, sila }
  }
  const powiedz = (text: string, kolor: string, sila = 1) => {
    if (!pasek || pasek.t > 1.4 || sila >= pasek.sila) pasek = { text, kolor, t: 0, sila }
  }
  function sypnij(x: number, y: number, ile: number, moc: number, kolory: string[], r = 5) {
    for (let k = 0; k < (spokoj ? ile / 3 : ile); k++) {
      const a = Math.random() * 6.283
      const v = moc * (0.3 + Math.random())
      drobne.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - moc * 0.3, t: 0.3 + Math.random() * 0.45, kolor: kolory[k % kolory.length]!, r: r * (0.5 + Math.random()) })
    }
  }

  /** Awatar stopami w (x, y). */
  function awatar(i: number, x: number, y: number, sk: number, mina: Mood, obrot = 0, zgniot = 0, bok = 1) {
    g.save()
    g.translate(x, y)
    g.rotate(obrot)
    g.scale(sk * bok * (1 + zgniot), sk * (1 - zgniot))
    g.translate(-50, -106)
    obrazek(g, `moje ciało ${i}`, false, [-14, -14, 128, 126], (p) => malujCialo(p, i))
    const [tx, ty, ts] = rysopis(i).twarz
    g.translate(tx, ty)
    g.scale(ts, ts)
    const mruga = !spokoj && (zegar + i * 1.7) % 3.4 < 0.12
    obrazek(g, `moje twarz ${i} ${mruga ? 'mruga' : mina}`, false, [-34, -24, 68, 58], (p) => malujTwarz(p, i, mina, mruga))
    g.restore()
  }

  const imie = (id: string) => kto.get(id)?.imie ?? ''
  function zdarzenie({ typ, kto: a, kogo, co, x, y }: Zdarzenie) {
    const moje = a === ja
    const mnie = kogo === ja
    const p = postacie.get(a)
    const f = FANTY[co]
    if (typ === 'legenda') {
      krzycz(f!.nazwa.toUpperCase() + '!', ZLOTO, 4)
      powiedz(`${FANTY[co]!.ile * 2} punktów na sekundę`, ZLOTO, 4)
      dzwiek.legenda()
      sypnij(x, y, 40, 260, [ZLOTO, '#fff', '#ff3d8b'], 6)
      blysk = 0.4
      kolorBlysku = ZLOTO
    }
    if (typ === 'jest') sypnij(x, y, 8, 90, ['#fff', ZLOTO], 4)
    if (typ === 'wzial') {
      if (p) p.zgniot = 0.3
      sypnij(x, y - 20, 6, 110, ['#fff'], 4)
      if (moje) {
        wzietych++
        dzwiek.wzial()
        navigator.vibrate?.(12)
        napisy.push({ x, y: y - 74, t: 0, text: f!.nazwa, kolor: '#fff', px: 15 })
      }
    }
    if (typ === 'alarm' && mnie) {
      alarm = 1
      dzwiek.alarm()
      navigator.vibrate?.([40, 40, 40])
      powiedz(`${imie(a)} kradnie ${f!.kogo}!`, ZLE, 3)
    }
    if (typ === 'kradnie') {
      if (p) p.zgniot = 0.35
      sypnij(x, y - 20, 14, 190, [ZLOTO, '#fff'], 5)
      if (moje) {
        krzycz('Ukradzione!', DOBRZE, 2)
        dzwiek.ukradzione()
        trzes = Math.max(trzes, 5)
        navigator.vibrate?.(30)
      }
      if (mnie) {
        powiedz(`${imie(a)} ucieka! Stuknij go szarżą`, ZLE, 3)
        dzwiek.alarm()
        trzes = Math.max(trzes, 6)
        alarm = 1.4
      }
    }
    if (typ === 'moje') {
      const m = fanty.get(stan.f.find((o) => o.b === a && o.typ === co)?.n ?? -1)
      if (m) m.zgniot = 0.45
      sypnij(x, y, moje ? 18 : 6, 170, [ZLOTO, '#fff', COLORS[kto.get(a)?.i ?? 0]!.bg], 5)
      if (moje) {
        dzwiek.moje(co)
        krzycz(kogo ? 'Teraz moje!' : 'Moje!', ZLOTO, 1)
        napisy.push({ x, y: y - 40, t: 0, text: `+${f!.ile}/s`, kolor: DOBRZE, px: 19 })
        trzes = Math.max(trzes, 3)
        navigator.vibrate?.(20)
      }
    }
    if (typ === 'odzyskal') {
      if (moje) {
        krzycz('Odzyskane!', DOBRZE, 3)
        dzwiek.ukradzione()
      }
      sypnij(x, y - 20, 12, 200, [DOBRZE, '#fff'], 5)
    }
    if (typ === 'szarza') {
      if (moje) {
        szarzy++
        dzwiek.szarza()
      }
      if (p) p.zgniot = -0.25
      sypnij(x, y, 6, 70, ['#fff3e0'], 7)
    }
    if (typ === 'rzut' && moje) dzwiek.rzut()
    if (typ === 'bec') {
      const blisko = moje || mnie
      dzwiek.bec(blisko)
      napisy.push({ x, y: y - 46, t: 0, text: 'BĘC!', kolor: mnie ? ZLE : ZLOTO, px: blisko ? 30 : 18 })
      sypnij(x, y - 20, blisko ? 24 : 9, blisko ? 330 : 170, ['#fff', ZLOTO, '#ff7a1f'], 6)
      const c = postacie.get(kogo)
      if (c) c.zgniot = 0.5
      if (blisko) {
        stoi = 0.085
        trzes = mnie ? 15 : 10
        blysk = mnie ? 0.35 : 0.2
        kolorBlysku = mnie ? ZLE : '#fff'
        navigator.vibrate?.(mnie ? [60, 30, 60] : 40)
      }
    }
  }

  function podloga() {
    const final = stan.t >= FINAL_S && stan.t < GRA_S
    g.fillStyle = final ? '#4a2a7a' : '#e58a4e'
    g.fillRect(0, 0, W, H)
    // Szachownica desek przez całą salę
    const a = 50 * s
    const y0 = oy - Math.ceil(oy / a) * a
    for (let y = y0, r = 0; y < H; y += a, r++)
      for (let k = -1; ox + k * a < W; k++) {
        if ((k + r) & 1) continue
        g.fillStyle = final ? ['#6a3bb0', '#8a3fa8', '#3f4fc0'][Math.floor(zegar * 4 + k * 2 + r * 5) % 3 >>> 0] ?? '#6a3bb0' : '#dc7d42'
        g.fillRect(ox + k * a, y, a, a)
      }
    // Dywan, na którym pojawiają się fanty
    g.fillStyle = final ? '#2b1650' : '#a93a2c'
    g.beginPath()
    g.roundRect(ox + 132 * s, oy + 22 * s, 136 * s, (SH - 44) * s, 26 * s)
    g.fill()
    g.strokeStyle = final ? '#ff7fd1' : ZLOTO
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(ox + 140 * s, oy + 30 * s, 120 * s, (SH - 60) * s, 20 * s)
    g.stroke()
  }

  function stol(i: number) {
    const o = stan.g[i]!
    const { x, y } = stolik(i, N)
    const moj = o.id === ja
    const { bg, ink } = COLORS[kto.get(o.id)?.i ?? 0]!
    const okradany = stan.g.some((k) => k.kradnie && stan.f.find((f) => f.n === k.kradnie!.n)?.b === o.id)
    const bogaty = naStoliku(stan, o.id).reduce((a, f) => a + cena(f), 0)
    const [lx, ly] = [x - STOL_W / 2, y - STOL_H / 2]
    if (bogaty >= 9 && !spokoj) {
      g.globalAlpha = 0.25 + Math.sin(zegar * 5) * 0.1
      g.fillStyle = ZLOTO
      g.beginPath()
      g.roundRect(lx - 9, ly - 9, STOL_W + 18, STOL_H + 18, 24)
      g.fill()
      g.globalAlpha = 1
    }
    g.fillStyle = INK
    g.beginPath()
    g.roundRect(lx - 4, ly - 4, STOL_W + 8, STOL_H + 13, 18)
    g.fill()
    g.fillStyle = okradany && zegar % 0.3 < 0.15 ? ZLE : bg
    g.beginPath()
    g.roundRect(lx, ly, STOL_W, STOL_H, 15)
    g.fill()
    if (moj) {
      g.strokeStyle = '#fff'
      g.lineWidth = 4
      g.beginPath()
      g.roundRect(lx + 2, ly + 2, STOL_W - 4, STOL_H - 4, 13)
      g.stroke()
    }
    // Puste miejsca widać, więc wiadomo, ile jeszcze wejdzie
    for (let m = 0; m < MIEJSC; m++) {
      const p = miejsce(i, N, m)
      g.fillStyle = ink === '#fff' ? '#ffffff66' : '#17120e33'
      g.beginPath()
      g.ellipse(p.x, p.y, 20, 9, 0, 0, 7)
      g.fill()
    }
    g.font = `400 ${zmiesc(moj ? 'TWÓJ' : imie(o.id), 13, STOL_W - 14)}px ${KROJ}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = ink
    g.fillText(moj ? 'TWÓJ' : imie(o.id), x, y + STOL_H / 2 - 9)
  }

  /** Strzałka, która biegnie od jednego miejsca do drugiego. */
  function trop(x1: number, y1: number, x2: number, y2: number, kolor: string) {
    const d = Math.hypot(x2 - x1, y2 - y1)
    const [dx, dy] = [(x2 - x1) / d, (y2 - y1) / d]
    for (let q = 34 + ((zegar * 60) % 22); q < d - 30; q += 22) {
      const [x, y] = [x1 + dx * q, y1 + dy * q]
      wielokat(g, [[x + dx * 7, y + dy * 7], [x - dx * 4 - dy * 7, y - dy * 4 + dx * 7], [x - dx * 4 + dy * 7, y - dy * 4 - dx * 7]], kolor)
    }
  }

  function biegacz(i: number) {
    const o = stan.g[i]!
    const p = postacie.get(o.id)!
    const nr = kto.get(o.id)?.i ?? 0
    const mam = niesiony(stan, o.id)
    const biegnie = Math.hypot(o.kx, o.ky) > 0.1 && o.lezy <= 0 && stan.t < GRA_S
    const hop = biegnie && !spokoj ? Math.abs(Math.sin(p.krok)) * 6 : 0
    g.fillStyle = '#17120e55'
    g.beginPath()
    g.ellipse(p.x, p.y + 15, 17, 7, 0, 0, 7)
    g.fill()
    if (o.id === ja) {
      g.strokeStyle = '#fff'
      g.lineWidth = 3.5
      g.beginPath()
      g.ellipse(p.x, p.y + 15, 23, 10, 0, 0, 7)
      g.stroke()
      // Obręcz pokazuje, kiedy szarża jest znów gotowa
      if (o.co > 0) {
        g.strokeStyle = ZLOTO
        g.beginPath()
        g.ellipse(p.x, p.y + 15, 23, 10, 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - o.co / SZARZA_CO))
        g.stroke()
      }
    }
    if (o.szarza > 0) {
      p.slad.forEach((q, k) => {
        g.globalAlpha = (k / p.slad.length) * 0.35
        awatar(nr, q.x, q.y + 17, 0.49, 'effort')
      })
      g.globalAlpha = 1
    }
    if (o.spokoj > 0 && o.lezy <= 0 && zegar % 0.2 < 0.08) g.globalAlpha = 0.5
    const lezy = o.lezy > 0
    const mina: Mood = lezy ? 'hit' : o.szarza > 0 || o.kradnie ? 'effort' : mam?.skad ? 'scared' : mam ? 'happy' : 'ok'
    const obrot = lezy ? (o.px < 0 ? -1 : 1) * 1.25 : (biegnie ? Math.sin(p.krok) * 0.12 : 0) + (o.szarza > 0 ? o.px * 0.35 : 0)
    awatar(nr, p.x, p.y + (lezy ? 12 : 17) - hop, 0.49, mina, obrot, p.zgniot)
    g.globalAlpha = 1
    if (lezy) {
      for (let k = 0; k < 3; k++) {
        const a = zegar * 5 + k * 2.1
        kolo(g, p.x + Math.cos(a) * 20, p.y - 22 + Math.sin(a) * 7, 4, ZLOTO, false)
      }
    }
    if (o.kradnie) {
      const [x, y] = [p.x, p.y - 44]
      kolo(g, x, y, 13, INK, false)
      g.fillStyle = o.id === ja ? DOBRZE : ZLE
      g.beginPath()
      g.moveTo(x, y)
      g.arc(x, y, 10, -Math.PI / 2, -Math.PI / 2 + 6.283 * o.kradnie.ile)
      g.fill()
    }
  }

  function rysujFant(n: number) {
    const f = stan.f.find((o) => o.n === n)!
    const p = fanty.get(n)!
    const wzrost = f.typ === 6 ? 1 : 0.78
    const drozszy = f.typ >= 4
    if (!f.h) {
      g.fillStyle = '#17120e45'
      g.beginPath()
      g.ellipse(p.x, p.y + (f.b ? 0 : 14), 15, 5.5, 0, 0, 7)
      g.fill()
    }
    const y = p.y - p.wys + (f.b ? 0 : 14)
    if (drozszy && !spokoj) {
      g.save()
      g.translate(p.x, y - 22)
      g.rotate(zegar * 0.8)
      g.fillStyle = f.typ === 5 ? '#ff7fd166' : '#ffe66b77'
      for (let k = 0; k < 8; k++) {
        g.rotate(0.785)
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(-7, -38)
        g.lineTo(7, -38)
        g.fill()
      }
      g.restore()
    }
    g.save()
    g.translate(p.x, y)
    fant(g, f.typ, zegar, n, wzrost * (0.3 + 0.7 * ogranicz(p.nowy * 5)), p.zgniot)
    g.restore()
    if (!f.b && !f.h) napisz(`+${cena(f)}`, p.x, p.y + 25, 13, drozszy ? ZLOTO : '#fff')
  }

  function gorka() {
    g.fillStyle = INK
    g.fillRect(0, 0, W, GORA - 8)
    const kolejnosc = [...stan.g].sort((a, b) => b.p - a.p)
    // Wszyscy od najlepszego, żeby było widać, kogo okradać
    const sz = Math.min(64, (W - 12) / N)
    kolejnosc.forEach((o, k) => {
      const x = W / 2 + (k - (N - 1) / 2) * sz
      const z = kto.get(o.id)
      if (o.id === ja) {
        g.fillStyle = '#ffffff33'
        g.beginPath()
        g.roundRect(x - sz / 2 + 2, 3, sz - 4, GORA - 14, 10)
        g.fill()
      }
      awatar(z?.i ?? 0, x, 30, 0.24, k ? 'ok' : 'happy')
      napisz(String(Math.round(licznik.get(o.id) ?? 0)), x, 39, sz > 46 ? 16 : 13, k ? '#fff' : ZLOTO)
    })
  }

  function podpowiedz() {
    const o = stan.g[mojNr]!
    const mam = niesiony(stan, ja)
    if (pasek && pasek.t < 1.9) return pasek
    if (o.lezy > 0) return null
    if (mam) {
      const pelny = naStoliku(stan, ja).length >= MIEJSC && naStoliku(stan, ja).every((f) => cena(f) >= cena(mam))
      if (pelny) return { text: 'Masz lepsze. Stuknij, żeby rzucić', kolor: '#fff' }
      if (wzietych < 4) return { text: 'Zanieś na swój stolik!', kolor: DOBRZE }
      return null
    }
    if (!wzietych) return { text: 'Przesuwaj palec i złap fanta', kolor: '#fff' }
    if (stan.t > 9 && szarzy < 2) return { text: 'Stuknij ekran: szarża!', kolor: ZLOTO }
    if (stan.t > 15 && stan.t < 24) return { text: 'Okradnij czyjś stolik', kolor: '#fff' }
    return null
  }

  function rysujWynik(t: number) {
    g.fillStyle = `rgba(23, 18, 14, ${ogranicz(t * 3) * 0.72})`
    g.fillRect(0, 0, W, H)
    const wynik = [...stan.g].sort((a, b) => b.p - a.p)
    const naj = Math.max(1, wynik[0]!.p)
    const rosnie = 1 - (1 - ogranicz((t - 0.4) / 1.9)) ** 2
    const gotowe = t > 2.4
    const mojeMiejsce = 1 + stan.g.filter((o) => Math.round(o.p) > Math.round(stan.g[mojNr]!.p)).length
    const text = !gotowe ? 'Liczymy fanty…' : mojeMiejsce === 1 ? 'Wszystko moje!' : mojeMiejsce === N ? 'Okradli Cię!' : `Wygrywa ${imie(wynik[0]!.id)}`
    napisz(text, W / 2, 84, zmiesc(text, 40, W * 0.92), ZLOTO)
    if (gotowe) napisz(`Twoje miejsce: ${mojeMiejsce} z ${N}`, W / 2, 122, 19, '#fff')
    const kw = Math.min(84, (W - 16) / N)
    const dol = H - 44
    const maks = dol - 262
    stan.g.forEach((o, k) => {
      const x = W / 2 + (k - (N - 1) / 2) * kw
      const h = 12 + maks * Math.min(rosnie * naj, o.p) / naj
      const z = kto.get(o.id)
      const { bg } = COLORS[z?.i ?? 0]!
      g.fillStyle = INK
      g.beginPath()
      g.roundRect(x - kw / 2 + 2, dol - h - 3, kw - 4, h + 6, 10)
      g.fill()
      g.fillStyle = bg
      g.beginPath()
      g.roundRect(x - kw / 2 + 5, dol - h, kw - 10, h, 8)
      g.fill()
      g.strokeStyle = o.id === ja ? '#fff' : '#ffffff55'
      g.lineWidth = o.id === ja ? 3 : 1.5
      g.stroke()
      const wygral = gotowe && Math.round(o.p) === Math.round(naj)
      const hop = wygral && !spokoj ? Math.abs(Math.sin(t * 7)) * 18 : 0
      awatar(z?.i ?? 0, x, dol - h - 2 - hop, Math.min(0.62, kw / 100), wygral ? 'happy' : gotowe && o === wynik.at(-1) ? 'hit' : 'ok')
      napisz(String(Math.round(Math.min(rosnie * naj, o.p))), x, dol - h - Math.min(0.62, kw / 100) * 112 - 12 - hop, kw > 60 ? 22 : 15, wygral ? ZLOTO : '#fff')
      const podpis = z?.imie ?? ''
      napisz(podpis, x, dol + 20, zmiesc(podpis, 15, kw - 4), '#fff')
    })
  }

  function rysuj(dt: number) {
    zegar += dt
    const koniec = stan.t >= GRA_S
    // Przy trafieniu obraz na chwilę staje, a potem dogania
    stoi = Math.max(0, stoi - dt)
    const ruch = stoi > 0 ? 0 : dt
    const gon = (ile: number) => 1 - Math.exp(-ile * ruch)

    for (const o of stan.g) {
      const p = postacie.get(o.id)!
      const przedtem = p.x
      const daleko = Math.hypot(o.x - p.x, o.y - p.y) > 160
      p.x = daleko ? o.x : miedzy(p.x, o.x, gon(30))
      p.y = daleko ? o.y : miedzy(p.y, o.y, gon(30))
      p.krok += ruch * (8 + Math.abs(p.x - przedtem))
      p.zgniot *= Math.exp(-9 * ruch)
      if (ruch) p.slad = [...p.slad, { x: p.x, y: p.y }].slice(-6)
      licznik.set(o.id, miedzy(licznik.get(o.id) ?? 0, o.p, 1 - Math.exp(-8 * dt)))
    }
    for (const f of stan.f) {
      let p = fanty.get(f.n)
      if (!p) fanty.set(f.n, (p = { x: f.x, y: f.y, wys: f.typ === 6 ? 300 : 90, zgniot: 0, nowy: 0 }))
      const niosacy = f.h ? postacie.get(f.h) : undefined
      const celX = niosacy ? niosacy.x : f.x
      const celY = niosacy ? niosacy.y + 1 : f.y
      const celWys = niosacy ? 38 + Math.abs(Math.sin(niosacy.krok)) * 6 : f.b ? 0 : f.z > 0 && p.nowy > 0.5 ? 26 : 0
      const q = gon(niosacy ? 24 : 13)
      p.x = miedzy(p.x, celX, q)
      p.y = miedzy(p.y, celY, q)
      p.wys = miedzy(p.wys, celWys, gon(11))
      p.zgniot *= Math.exp(-8 * ruch)
      p.nowy += dt
    }

    g.setTransform(D, 0, 0, D, 0, 0)
    trzes *= Math.exp(-9 * dt)
    podloga()
    g.save()
    const tr = spokoj ? 0 : trzes
    g.translate(ox + (Math.random() - 0.5) * tr, oy + (Math.random() - 0.5) * tr)
    g.scale(s, s)
    stan.g.forEach((_, i) => stol(i))

    const jaTeraz = stan.g[mojNr]!
    const p = postacie.get(ja)!
    if (!koniec) {
      const dom = stolik(mojNr, N)
      if (niesiony(stan, ja)) trop(p.x, p.y, dom.x, dom.y, '#ffffffcc')
      else {
        const zlodziej = stan.g.find((o) => o.id !== ja && (niesiony(stan, o.id)?.skad === ja || (o.kradnie && stan.f.find((f) => f.n === o.kradnie!.n)?.b === ja)))
        if (zlodziej && jaTeraz.lezy <= 0) {
          const z = postacie.get(zlodziej.id)!
          trop(p.x, p.y, z.x, z.y, ZLE)
          g.strokeStyle = ZLE
          g.lineWidth = 4
          g.beginPath()
          g.arc(z.x, z.y, 30 + Math.sin(zegar * 14) * 4, 0, 7)
          g.stroke()
        }
      }
    }
    // Co niżej na ekranie, to bliżej. Niesiony fant zaraz po tym, kto go niesie
    const kolejka: { y: number; rysuj(): void }[] = stan.g.map((o, i) => ({ y: postacie.get(o.id)!.y + 15, rysuj: () => biegacz(i) }))
    for (const f of stan.f) {
      const q = fanty.get(f.n)!
      kolejka.push({ y: f.h ? (postacie.get(f.h)?.y ?? 0) + 15.1 : q.y + (f.b ? 0 : 14), rysuj: () => rysujFant(f.n) })
    }
    kolejka.sort((a, b) => a.y - b.y).forEach((k) => k.rysuj())

    // Co sekundę każdy fant wyrzuca monetę z liczbą
    if (!koniec && Math.floor(stan.t) !== sekunda) {
      sekunda = Math.floor(stan.t)
      let mojeTeraz = 0
      for (const f of stan.f) {
        if (!f.b) continue
        const q = fanty.get(f.n)!
        q.zgniot = Math.max(q.zgniot, 0.14)
        const m = f.b === ja
        if (m) mojeTeraz += cena(f)
        monety.push({ x: q.x, y: q.y - 40, t: 0, do: cena(f) * mnoznik(stan.t) })
      }
      if (mojeTeraz) dzwiek.punkt(mojeTeraz)
    }
    monety = monety.filter((m) => (m.t += dt) < 0.75)
    for (const m of monety) {
      g.globalAlpha = Math.min(1, (0.75 - m.t) * 5)
      napisz(`+${m.do}`, m.x, m.y - m.t * 26, 13, ZLOTO)
    }
    g.globalAlpha = 1
    drobne = drobne.filter((d) => (d.t -= ruch) > 0)
    for (const d of drobne) {
      d.vy += 420 * ruch
      d.x += d.vx * ruch
      d.y += d.vy * ruch
      g.globalAlpha = Math.min(1, d.t * 4)
      kolo(g, d.x, d.y, d.r, d.kolor, false)
    }
    g.globalAlpha = 1
    napisy = napisy.filter((m) => (m.t += dt) < 1)
    for (const m of napisy) {
      const q = Math.min(1, m.t * 9)
      napisz(m.text, ogranicz(m.x, 40, SW - 40), Math.max(24, m.y - m.t * 22), m.px * (1.6 - 0.6 * q), m.kolor)
    }
    g.restore()

    alarm = Math.max(0, alarm - dt)
    if (alarm > 0 && !koniec) {
      g.strokeStyle = ZLE
      g.globalAlpha = 0.5 + Math.sin(zegar * 22) * 0.4
      g.lineWidth = 14
      g.strokeRect(0, GORA - 8, W, H - GORA + 8)
      g.globalAlpha = 1
    }
    blysk = blysk < 0.01 ? 0 : blysk * Math.exp(-8 * dt)
    if (blysk && !spokoj) {
      g.globalAlpha = blysk
      g.fillStyle = kolorBlysku
      g.fillRect(0, 0, W, H)
      g.globalAlpha = 1
    }
    if (palec && !koniec) {
      g.globalAlpha = 0.5
      g.strokeStyle = '#fff'
      g.lineWidth = 4
      g.beginPath()
      g.arc(palec.x0, palec.y0, 44, 0, 7)
      g.stroke()
      const [dx, dy] = [palec.x - palec.x0, palec.y - palec.y0]
      const d = Math.max(1, Math.hypot(dx, dy) / 44)
      kolo(g, palec.x0 + dx / d, palec.y0 + dy / d, 20, '#fff', false)
      g.globalAlpha = 1
    }
    gorka()
    if (pasek) pasek.t += dt
    if (!koniec) {
      const rada = podpowiedz()
      if (rada) {
        const px = zmiesc(rada.text, 21, W * 0.86)
        const y = GORA + 20
        g.font = `400 ${px}px ${KROJ}`
        const sz = g.measureText(rada.text).width + 28
        g.fillStyle = INK
        g.beginPath()
        g.roundRect((W - sz) / 2, y - 18, sz, 36, 18)
        g.fill()
        g.fillStyle = rada.kolor
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(rada.text, W / 2, y + 1)
      }
      const zostalo = Math.ceil(GRA_S - stan.t)
      if (zostalo <= 5) napisz(String(zostalo), W / 2, H * 0.5, 110 * (1 + (zostalo - (GRA_S - stan.t)) * -0.3), '#ffffffb0')
      if (zostalo <= 5 && zostalo !== odliczone) {
        odliczone = zostalo
        dzwiek.punkt(12)
      }
      dzwiek.muzyka(stan.t >= FINAL_S)
      if (stan.t >= FINAL_S && podium === 0) {
        podium = 1
        krzycz('Punkty x2!', '#ff7fd1', 5)
        dzwiek.legenda()
        trzes = 8
      }
    } else {
      if (podium < 2) {
        podium = 2
        palec = null
        okrzyk = null
        dzwiek.koniec()
      }
      rysujWynik(stan.t - GRA_S)
      if (stan.t > GRA_S + 2.4 && podium < 3) {
        podium = 3
        const naj = Math.max(...stan.g.map((o) => Math.round(o.p)))
        dzwiek.wynik(Math.round(jaTeraz.p) === naj)
      }
    }
    if (okrzyk) {
      okrzyk.t += dt
      if (okrzyk.t > 1.15) okrzyk = null
      else {
        const wejscie = Math.min(1, okrzyk.t * 8)
        g.globalAlpha = Math.min(1, (1.15 - okrzyk.t) * 5)
        g.save()
        g.translate(W / 2, H * 0.3)
        g.rotate(-0.05)
        g.scale(1.5 - 0.5 * wejscie, 1.5 - 0.5 * wejscie)
        napisz(okrzyk.text, 0, 0, zmiesc(okrzyk.text, 50, W * 0.9), okrzyk.kolor)
        g.restore()
        g.globalAlpha = 1
      }
    }
  }

  return {
    dopasuj,
    rysuj,
    palec: (nowy: typeof palec) => (palec = nowy),
    stan(nowy: State) {
      stan = nowy
      for (const z of stan.z) {
        if (z.n <= widziane) continue
        widziane = z.n
        zdarzenie(z)
      }
    },
  }
}
