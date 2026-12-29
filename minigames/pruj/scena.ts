// Cały ekran: na górze wszyscy i ich szaliki, niżej moja robótka, na dole kłębek i haczyk.

import type { Mood } from '../wspolne/Postac.tsx'
import { INK, KROJ, kolo, miedzy, obrazek, ogranicz, wielokat, type Punkt } from '../wozkowisko/pedzel.ts'
import { malujCialo, malujTwarz, rysopis } from '../wozkowisko/postacie.ts'
import { CZAS, MAKS_HACZYKOW, NA_HACZYK, NAPINA, RZAD, miejsca, mozeZaczepic, type Gra, type Oczko, type Zdarzenie } from './logika.ts'
import { KOLORY, haczyk, klebek, kot, oczko, pasek, szydelko } from './wloczka.ts'

const ZLOTO = '#ffc928'
const TLO = '#43203f'
const BIEGI = ['#8fa3ad', '#2fd3c9', ZLOTO, '#ff4d2e']
export const REWIA = 4.6

interface Drobina { x: number; y: number; vx: number; vy: number; t: number; kolor: string; nitka: boolean }
interface Napis { text: string; x: number; y: number; t: number; kolor: string; px: number }

export type Cel = { co: 'klebek' } | { co: 'rywal'; kto: number } | { co: 'robotka' }

export function stworzScene(plotno: HTMLCanvasElement, wyglad: number[], imiona: string[], ja: number) {
  const g = plotno.getContext('2d')!
  const spokoj = matchMedia('(prefers-reduced-motion: reduce)').matches
  let D = 1
  let W = 1
  let H = 1
  let zegar = 0
  let rzad = 0
  let dziab = 0
  let trzes = 0
  let blysk = 0
  let puls = 0
  let kotX = -1
  let koncowka = 0
  const miny = wyglad.map(() => ({ mina: 'ok' as Mood, do: 0, skok: 0 }))
  let drobiny: Drobina[] = []
  let napisy: Napis[] = []
  const pokazCm = wyglad.map(() => 0)

  function dopasuj() {
    D = Math.min(2, devicePixelRatio || 1)
    W = Math.max(1, plotno.clientWidth)
    H = Math.max(1, plotno.clientHeight)
    plotno.width = Math.round(W * D)
    plotno.height = Math.round(H * D)
  }

  const kw = () => Math.min(42, (W - 28) / RZAD)
  const kh = () => kw() * 0.9
  const poziom = () => Math.round(H * 0.55)
  const kolumna = (i: number) => (W * (i + 0.5)) / wyglad.length
  const KLEBEK = () => [62, H - 60] as const

  /** Gdzie na ekranie jest to miejsce robótki. Co drugi rząd idzie w drugą stronę. */
  function gdzie(poz: number): Punkt {
    const r = Math.max(0, Math.floor(poz / RZAD))
    const x = (poz - r * RZAD - RZAD / 2) * kw()
    return [W / 2 + (r % 2 ? -x : x), poziom() + (rzad - r) * kh()]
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

  function awatar(i: number, x: number, y: number, skala: number) {
    const m = miny[i]!
    const a = wyglad[i]!
    const mina = m.do > zegar ? m.mina : 'ok'
    g.save()
    g.translate(x, y - Math.abs(Math.sin(Math.min(1, m.skok) * Math.PI)) * 10)
    g.scale(skala, skala)
    g.translate(-50, -96)
    obrazek(g, `pruj ciało ${a}`, true, [-14, -14, 128, 126], (q) => malujCialo(q, a))
    const [tx, ty, ts] = rysopis(a).twarz
    g.translate(tx, ty)
    g.scale(ts, ts)
    const mruga = !spokoj && (zegar + i * 1.7) % 3.4 < 0.12
    obrazek(g, `pruj twarz ${a} ${mruga ? 'mruga' : mina}`, true, [-34, -24, 68, 58], (q) => malujTwarz(q, a, mina, mruga))
    g.restore()
  }

  /** Mały szalik: każdy pasek i każda dziura są prawdziwe. `ile` to widoczna część. */
  function szalik(i: number, oczka: Oczko[], x: number, y: number, w: number, dl: number) {
    if (dl < 1) return
    const rzedow = oczka.length / RZAD
    const h = dl / Math.max(0.3, rzedow)
    g.fillStyle = INK
    g.fillRect(x - w / 2 - 3, y, w + 6, dl + 3)
    for (let r = 0; r < rzedow; r++) {
      const ile = Math.min(RZAD, oczka.length - r * RZAD) / RZAD
      g.fillStyle = pasek(wyglad[i]!, r)
      const y0 = y + dl - (r + 1) * h
      const wys = Math.min(h + 0.6, y + dl - Math.max(y, y0))
      g.fillRect(r % 2 ? x + w / 2 - w * ile : x - w / 2, Math.max(y, y0), w * ile, wys)
    }
    g.fillStyle = '#2a1622'
    oczka.forEach((o, n) => {
      if (o !== -1) return
      const r = Math.floor(n / RZAD)
      const c = (n % RZAD) + 0.5
      g.fillRect(x - w / 2 + ((r % 2 ? RZAD - c : c) / RZAD) * w - w / 22, y + dl - (r + 0.75) * h, w / 9, Math.max(2, h * 0.5))
    })
    // Frędzle
    g.strokeStyle = INK
    g.lineWidth = 2.5
    g.beginPath()
    for (let k = 0; k <= 4; k++) {
      const fx = x - w / 2 + (w * k) / 4
      g.moveTo(fx, y + dl + 2)
      g.lineTo(fx, y + dl + 8)
    }
    g.stroke()
  }

  const tlo = document.createElement('canvas')
  function malujTlo() {
    if (tlo.width !== plotno.width || tlo.height !== plotno.height) {
      tlo.width = plotno.width
      tlo.height = plotno.height
      const q = tlo.getContext('2d')!
      q.scale(D, D)
      q.fillStyle = TLO
      q.fillRect(0, 0, W, H)
      // Koc z babcinych kwadratów
      const b = 60
      const barwy = ['#7a3563', '#8a4a35', '#2d5b63', '#6b5320']
      for (let y = 0; y * b < H; y++)
        for (let x = 0; x * b < W; x++) {
          const k = barwy[(x * 3 + y * 5) % 4]!
          q.save()
          q.translate((x + 0.5) * b, (y + 0.5) * b)
          for (const [r, c] of [[26, '#55294f'], [20, k], [13, '#55294f'], [7, k]] as const) {
            q.fillStyle = c
            q.beginPath()
            q.roundRect(-r, -r, r * 2, r * 2, r * 0.4)
            q.fill()
          }
          q.restore()
        }
      q.fillStyle = '#43203fa6'
      q.fillRect(0, 0, W, H)
    }
    g.drawImage(tlo, 0, 0, W, H)
  }

  function nitka(z: Punkt, d: Punkt, zwis: number, kolor: string, w = 5) {
    const mx = (z[0] + d[0]) / 2
    const my = (z[1] + d[1]) / 2 + zwis
    g.lineCap = 'round'
    for (const [c, gr] of [[INK, w + 4], [kolor, w]] as const) {
      g.strokeStyle = c
      g.lineWidth = gr
      g.beginPath()
      g.moveTo(...z)
      g.quadraticCurveTo(mx, my, ...d)
      g.stroke()
    }
  }

  function robotka(s: Gra) {
    const p = s.g[ja]!
    const [w, h] = [kw(), kh()]
    const teraz = Math.max(0, Math.floor(p.poz / RZAD))
    const lewo = W / 2 - (w * RZAD) / 2
    // Gotowe rzędy
    const dol = Math.max(0, Math.floor(rzad - (H - poziom()) / h) - 1)
    const pelny = Math.floor(p.oczka.length / RZAD)
    if (pelny > dol) {
      g.fillStyle = INK
      g.fillRect(lewo - 5, poziom() + (rzad - pelny + 1) * h - h / 2 - 3, w * RZAD + 10, (pelny - dol) * h + 6)
    }
    // Miejsce na rząd, który właśnie powstaje
    g.fillStyle = '#1d0c1bd9'
    g.beginPath()
    g.roundRect(lewo - 6, poziom() + (rzad - teraz) * h - h / 2 - 3, w * RZAD + 12, h + 6, 12)
    g.fill()
    for (let i = dol * RZAD; i < p.oczka.length; i++) {
      const o = p.oczka[i]!
      if (!o) continue
      const [x, y] = gdzie(i + 0.5)
      g.save()
      g.translate(x, y)
      g.scale(w / 40, h / 36)
      oczko(g, pasek(wyglad[ja]!, Math.floor(i / RZAD)), o, s.wzor[i]!)
      g.restore()
    }
    // Wzór do zrobienia: ten rząd wyraźnie, następne coraz bledsze
    for (let r = teraz + 2; r >= teraz; r--) {
      g.globalAlpha = r === teraz ? 1 : r === teraz + 1 ? 0.5 : 0.22
      const y = poziom() + (rzad - r) * h
      for (let i = r * RZAD; i < (r + 1) * RZAD; i++) {
        if (p.oczka[i]) continue
        const pole = s.wzor[i]!
        if (pole === '=') continue
        const [x] = gdzie(i + 0.5)
        const blisko = r === teraz ? ogranicz(1 - Math.abs(i + 0.5 - p.poz) / 1.6) : 0
        const barwa = pole === 's' ? '#ff8ac0' : '#fff'
        if (pole === '.') {
          kolo(g, x, y, 3, '#ffffff80', false)
          continue
        }
        const nx = pole === 's' ? gdzie(i + 1.5)[0] : x
        const promien = w * 0.27 + blisko * w * 0.1
        if (pole === 's') {
          g.lineCap = 'round'
          for (const [c, gr] of [[INK, promien * 2 + 7], [barwa, promien * 2], ['#8c2f60', promien * 2 - 9]] as const) {
            g.strokeStyle = c
            g.lineWidth = Math.max(1, gr)
            g.beginPath()
            g.moveTo(x, y)
            g.lineTo(nx, y)
            g.stroke()
          }
          if (p.slupek === i) {
            const dokad = ogranicz(p.poz - i - 0.5)
            g.strokeStyle = ZLOTO
            g.lineWidth = promien * 2 - 7
            g.beginPath()
            g.moveTo(x, y)
            g.lineTo(miedzy(x, nx, dokad), y)
            g.stroke()
          }
          kolo(g, nx, y, 5, barwa, false)
        } else {
          kolo(g, x, y, promien + 3.5, INK, false)
          kolo(g, x, y, promien, barwa, false)
          kolo(g, x, y, promien - 4.5, '#5b2c55', false)
        }
        kolo(g, x, y, 5 + blisko * 4, blisko > 0.6 ? ZLOTO : barwa, false)
      }
    }
    g.globalAlpha = 1
  }

  function rece(s: Gra) {
    const p = s.g[ja]!
    const poz = Math.max(-0.6, p.poz)
    let [x, y] = gdzie(Math.max(0, poz))
    if (poz < 0) x = gdzie(0)[0] + poz * kw()
    // Między rzędami szydełko przechodzi łukiem, zamiast przeskakiwać
    const cel = poziom()
    y = miedzy(y, cel, 0.3)
    const [kx, ky] = KLEBEK()
    const a = s.ataki.find((one) => one.cel === ja)
    const napiete = !!a
    const drzy = napiete && !spokoj ? Math.sin(zegar * 60) * 3 : 0
    nitka([kx + 22, ky - 30], [x, y + 4 + drzy], napiete ? 0 : 46, KOLORY[wyglad[ja]!]![0])
    g.save()
    g.translate(x, y + 2 - dziab * 12)
    g.rotate((p.slupek >= 0 ? -0.18 : 0) - dziab * 0.12)
    szydelko(g, BIEGI[p.bieg]!)
    g.restore()

    // Kłębek, a pod atakiem jedyna ważna rzecz na ekranie
    const alarm = a && !p.klebek
    g.save()
    g.translate(kx, ky)
    const q = (p.klebek ? 1.08 : 1) + (alarm ? (spokoj ? 0.12 : 0.1 + Math.sin(zegar * 22) * 0.08) : 0)
    g.scale(q, q)
    if (p.klebek || alarm) kolo(g, 0, 0, 54, alarm ? '#ff4d2e' : '#7dffb0', false)
    klebek(g, wyglad[ja]!, p.poz * 0.35)
    g.restore()
    if (a) {
      const czas = ogranicz(a.t / a.napina)
      if (czas < 1) {
        g.strokeStyle = '#fff'
        g.lineWidth = 7
        g.beginPath()
        g.arc(kx, ky, 56, -1.57, -1.57 + 6.283 * (1 - czas))
        g.stroke()
      }
      napisz(p.klebek ? 'Trzymaj!' : 'Złap kłębek!', kx + 64, ky - 4, 23, p.klebek ? '#7dffb0' : '#fff', 'left')
    } else napisz('kłębek', kx, ky + 36, 13, '#fff')

    // Haczyk po prawej: napełnia się od trafień
    if (!a) {
      const [hx, hy] = [W - 52, H - 58]
      const jest = p.haczyki > 0
      kolo(g, hx, hy + 4, 36, INK, false)
      kolo(g, hx, hy, 36, INK, false)
      kolo(g, hx, hy, 31, jest ? ZLOTO : '#5b3a57', false)
      const ile = p.haczyki >= MAKS_HACZYKOW ? 1 : p.punkty / NA_HACZYK
      g.strokeStyle = jest ? '#fff' : ZLOTO
      g.lineWidth = 6
      g.lineCap = 'round'
      g.beginPath()
      g.arc(hx, hy, 31, -1.57, -1.57 + 6.283 * ile)
      g.stroke()
      g.save()
      g.translate(hx + 1, hy + 1)
      haczyk(g, jest ? '#fff' : '#a98ca5')
      g.restore()
      if (p.haczyki > 1) napisz(`x${p.haczyki}`, hx + 24, hy - 26, 19, '#fff')
      if (jest) napisz('Stuknij rywala!', hx + 34, hy - 52, 15, ZLOTO, 'right')
      if (p.seria > 4) napisz(String(p.seria), W / 2, H - 66, 40 + puls * 14, BIEGI[p.bieg]!)
      if (p.seria > 4) napisz('z rzędu', W / 2, H - 36, 14, '#fff')
    }
  }

  function gora(s: Gra) {
    const n = wyglad.length
    const sk = Math.min(0.56, W / n / 118)
    const y = 14 + 100 * sk
    const h = poziom() - 2.6 * kh() - y - 40
    g.fillStyle = '#2a1228d9'
    g.fillRect(0, 0, W, poziom() - 2.6 * kh())
    const najw = Math.max(45, ...s.g.map((p) => p.cm))
    const lider = miejsca(s)[0]!
    for (let i = 0; i < n; i++) {
      const p = s.g[i]!
      const x = kolumna(i)
      pokazCm[i]! += (p.cm - pokazCm[i]!) * 0.2
      if (i === ja) {
        g.fillStyle = '#ffc92830'
        g.fillRect(x - W / n / 2, 0, W / n, poziom() - 2.6 * kh())
      }
      const drzy = s.ataki.some((a) => a.cel === i) && !spokoj ? Math.sin(zegar * 50 + i) * 2.5 : 0
      szalik(i, p.oczka, x + drzy, y - 4, Math.min(30, W / n - 16), (h * pokazCm[i]!) / najw)
      awatar(i, x + drzy, y, sk)
      if (lider.i === i && lider.cm > 5) {
        g.save()
        g.translate(x, y - 100 * sk)
        g.scale(0.75, 0.75)
        wielokat(g, [[-20, 6], [-24, -14], [-10, -4], [0, -18], [10, -4], [24, -14], [20, 6]], INK)
        wielokat(g, [[-15, 2], [-18, -7], [-9, 0], [0, -11], [9, 0], [18, -7], [15, 2]], ZLOTO)
        g.restore()
      }
      napisz(`${Math.round(p.cm)}`, x, y + (h * pokazCm[i]!) / najw + 18, n > 5 ? 14 : 17, i === ja ? ZLOTO : '#fff')
      if (i !== ja && s.g[ja]!.haczyki && mozeZaczepic(s, ja, i)) {
        g.save()
        g.translate(x + (W / n) * 0.3, y - 34 * sk + (spokoj ? 0 : Math.sin(zegar * 7 + i) * 4))
        g.scale(0.72, 0.72)
        haczyk(g, ZLOTO)
        g.restore()
      }
    }
    // Nitki zaczepek między graczami
    for (const a of s.ataki) {
      if (a.kto < 0) continue
      const z: Punkt = [kolumna(a.kto), y - 30 * sk]
      const cel: Punkt = a.cel === ja ? [KLEBEK()[0], KLEBEK()[1] - 34] : [kolumna(a.cel), y + 6]
      const t = ogranicz(a.t / 0.3)
      const d: Punkt = [miedzy(z[0], cel[0], t), miedzy(z[1], cel[1], t)]
      nitka(z, d, a.t > NAPINA ? 0 : 30 * (1 - a.t / NAPINA), KOLORY[wyglad[a.cel]!]![0], 4)
      g.save()
      g.translate(d[0], d[1])
      haczyk(g, '#fff')
      g.restore()
    }
  }

  function zegarek(s: Gra) {
    const zostalo = Math.ceil(CZAS - s.t)
    if (zostalo > 5 || zostalo < 1) return
    const f = CZAS - s.t - zostalo + 1
    g.globalAlpha = f * 0.8
    napisz(String(zostalo), W / 2, poziom() - 120, 90 + (1 - f) * 30, '#ff4d2e')
    g.globalAlpha = 1
  }

  /** Rewia: szaliki rozwijają się równo, a kończą po kolei. */
  function rewia(s: Gra) {
    const n = wyglad.length
    g.fillStyle = '#1d0c1b'
    g.fillRect(0, 0, W, H)
    const kol = miejsca(s)
    const najw = Math.max(20, kol[0]!.cm)
    const sk = Math.min(0.72, W / n / 116)
    const y = 104 + 100 * sk
    const dl = H - y - 70
    const f = spokoj ? 1 : 1 - (1 - ogranicz((koncowka - 0.4) / 2.6)) ** 2
    const gotowe = f >= 1
    const zwyc = kol[0]!.i
    if (gotowe) {
      const x = kolumna(zwyc)
      const kat = spokoj ? 0 : zegar * 0.4
      for (let k = 0; k < 10; k++) {
        const a = kat + k * 0.628
        wielokat(g, [[x, y], [x + Math.cos(a) * 900, y + Math.sin(a) * 900], [x + Math.cos(a + 0.3) * 900, y + Math.sin(a + 0.3) * 900]], '#6b2f63')
      }
    }
    for (let i = 0; i < n; i++) {
      const cm = Math.min(s.g[i]!.cm, najw * f)
      const x = kolumna(i)
      const w = Math.min(46, W / n - 12)
      // Widać tylko rozwiniętą część, od góry
      const cale = (dl * s.g[i]!.cm) / najw
      const widac = (dl * cm) / najw
      g.save()
      g.beginPath()
      g.rect(0, y - 20, W, widac + 28)
      g.clip()
      szalik(i, s.g[i]!.oczka, x, y - 4, w, cale)
      g.restore()
      const koniec = cm >= s.g[i]!.cm
      miny[i]!.mina = i === zwyc && gotowe ? 'happy' : koniec ? 'hit' : 'effort'
      miny[i]!.do = zegar + 1
      if (i === zwyc && gotowe && !spokoj) miny[i]!.skok = (zegar * 2.2) % 1
      awatar(i, x, y, sk)
      const miejsce = kol.findIndex((m) => m.i === i) + 1
      napisz(`${Math.round(cm)} cm`, x, y + widac + 22, n > 5 ? 13 : 18, i === ja ? ZLOTO : '#fff')
      if (gotowe) napisz(`${miejsce}.`, x, y + widac + 44, n > 5 ? 16 : 20, miejsce === 1 ? ZLOTO : '#fff')
    }
    const text = !gotowe ? 'Czyj najdłuższy?' : zwyc === ja ? 'Masz najdłuższy szalik!' : `Najdłuższy: ${imiona[zwyc]}!`
    napisz(text, W / 2, 46, Math.min(34, (W * 1.65) / text.length), gotowe ? ZLOTO : '#fff')
  }

  function wloczki(x: number, y: number, ile: number, kolor: string, moc: number, nitkaCzy: boolean) {
    for (let k = 0; k < ile; k++) {
      const a = Math.random() * 6.283
      const v = moc * (0.4 + Math.random())
      drobiny.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - moc * 0.5, t: 0.4 + Math.random() * 0.4, kolor, nitka: nitkaCzy })
    }
    if (drobiny.length > 160) drobiny = drobiny.slice(-160)
  }
  function napis(text: string, x: number, y: number, kolor: string, px: number, t = 0.8) {
    // Na środku mieści się jeden komunikat naraz
    if (x === W / 2) napisy = napisy.filter((n) => n.x !== x)
    napisy.push({ text, x, y, kolor, px, t })
  }
  const mina = (i: number, m: Mood, t: number) => {
    if (i >= 0) Object.assign(miny[i]!, { mina: m, do: zegar + t })
  }

  function zdarzenia(s: Gra, ev: Zdarzenie[]) {
    for (const e of ev) {
      const mam = e.kto === ja
      if (e.typ === 'oczko') {
        if (e.kto >= 0 && s.g[e.kto]!.seria % 5 === 0) {
          mina(e.kto, 'happy', 0.6)
          miny[e.kto]!.skok = 0.01
        }
        if (mam) {
          const [x, y] = gdzie(e.i + 0.5)
          dziab = 1
          puls = 1
          wloczki(x, y, e.idealnie ? 9 : 4, e.idealnie ? ZLOTO : pasek(wyglad[ja]!, Math.floor(e.i / RZAD)), e.idealnie ? 210 : 130, false)
          if (e.idealnie) napis('+1,5', x, y - 30, ZLOTO, 18, 0.45)
        }
      }
      if (e.typ === 'chwyt' && mam) dziab = 0.6
      if (e.typ === 'dziura' || e.typ === 'pudlo') mina(e.kto, 'hit', 0.5)
      if (e.typ === 'dziura' && mam) {
        const [x, y] = gdzie(e.i + 0.5)
        napis('Dziura', x, y - 32, '#ff8a73', 20, 0.6)
        trzes = Math.max(trzes, 6)
      }
      if (e.typ === 'pudlo' && mam) napis('Za wcześnie', gdzie(Math.max(0, s.g[ja]!.poz))[0], poziom() - 44, '#ffd0a6', 16, 0.5)
      if (e.typ === 'bieg' && mam) {
        napis(['', 'Szybciej!', 'Jeszcze szybciej!', 'Szydełko płonie!'][s.g[ja]!.bieg]!, W / 2, poziom() - 66, BIEGI[s.g[ja]!.bieg]!, 30, 1)
        blysk = 0.5
      }
      if (e.typ === 'haczyk' && mam) napis('Masz haczyk!', W / 2, poziom() - 100, ZLOTO, 30, 1.1)
      if (e.typ === 'pruje') {
        mina(e.kto, 'scared', 0.5)
        if (mam) {
          const [x, y] = gdzie(e.i + 0.5)
          wloczki(x, y, 4, pasek(wyglad[ja]!, Math.floor(e.i / RZAD)), 260, true)
          trzes = Math.max(trzes, 5)
        }
      }
      if (e.typ === 'atak') {
        mina(e.cel, 'scared', 1)
        mina(e.kto, 'effort', 2)
        if (e.cel === ja) {
          napis(`${imiona[e.kto]} ciągnie Twoją nitkę!`, W / 2, poziom() - 70, '#ff8a73', 23, 1.2)
          trzes = 8
        }
      }
      if (e.typ === 'kot') {
        kotX = 0
        napis('Kot!', W / 2, poziom() - 90, '#ff9a2e', 64, 1.4)
      }
      if (e.typ === 'obrona' && e.cel === ja) napis('Obronione!', W / 2, poziom() - 70, '#7dffb0', 32, 0.9)
      if (e.typ === 'odbicie') {
        mina(e.kto, 'hit', 1)
        if (e.cel === ja) {
          napis('W samą porę! Pruje się u rywala', W / 2, poziom() - 70, '#7dffb0', 20, 1.3)
          blysk = 0.7
        } else if (mam) napis(`${imiona[e.cel]} odsyła prucie!`, W / 2, poziom() - 70, '#ff8a73', 22, 1.2)
      }
      if (e.typ === 'spruty' && mam) {
        napis(`${imiona[e.cel]} spruty!`, W / 2, poziom() - 70, ZLOTO, 28, 1.1)
        mina(ja, 'happy', 1)
      }
      if (e.typ === 'koniec') blysk = 1
    }
  }

  /** `rada` to podpowiedź nad robótką w pierwszych sekundach. */
  function rysuj(s: Gra, dt: number, rada: string) {
    zegar += dt
    const p = s.g[ja]!
    rzad += (Math.max(0, Math.floor(p.poz / RZAD)) - rzad) * Math.min(1, dt * 14)
    dziab = Math.max(0, dziab - dt * 8)
    puls = Math.max(0, puls - dt * 7)
    blysk = Math.max(0, blysk - dt * 3)
    trzes *= 0.02 ** dt
    for (const m of miny) if (m.skok > 0) m.skok = m.skok + dt * 3 > 1 ? 0 : m.skok + dt * 3
    g.setTransform(D, 0, 0, D, 0, 0)
    g.clearRect(0, 0, W, H)
    if (s.koniec) {
      koncowka += dt
      rewia(s)
    } else {
      g.save()
      if (!spokoj && trzes > 0.4) g.translate(Math.sin(zegar * 71) * trzes, Math.cos(zegar * 57) * trzes * 0.7)
      malujTlo()
      robotka(s)
      gora(s)
      rece(s)
      if (kotX >= 0) {
        kotX += dt * (W + 340) * 0.42
        g.save()
        g.translate(kotX - 130, poziom() + 120)
        g.scale(1.25, 1.25)
        kot(g, spokoj ? 0.6 : zegar * 9)
        g.restore()
        if (kotX > W + 330) kotX = -1
      }
      if (rada) {
        const x = Math.max(84, Math.min(W - 84, gdzie(Math.max(0, p.poz))[0]))
        napisz(rada, x, poziom() + kh() + 6, 21, '#fff')
      }
      g.restore()
      zegarek(s)
    }
    drobiny = drobiny.filter((d) => (d.t -= dt) > 0)
    for (const d of drobiny) {
      d.vy += 520 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      g.globalAlpha = Math.min(1, d.t * 4)
      if (d.nitka) {
        g.strokeStyle = d.kolor
        g.lineWidth = 4
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(d.x - 9, d.y)
        g.quadraticCurveTo(d.x - 3, d.y - 11, d.x + 2, d.y)
        g.quadraticCurveTo(d.x + 7, d.y + 10, d.x + 12, d.y - 2)
        g.stroke()
      } else kolo(g, d.x, d.y, 3.5, d.kolor, false)
    }
    g.globalAlpha = 1
    napisy = napisy.filter((n) => (n.t -= dt) > 0)
    if (!s.koniec)
      for (const n of napisy) {
        n.y -= dt * 26
        g.globalAlpha = Math.min(1, n.t * 5)
        napisz(n.text, n.x, n.y, Math.min(n.px, (W * 1.7) / n.text.length), n.kolor)
        g.globalAlpha = 1
      }
    if (blysk > 0 && !spokoj) {
      g.fillStyle = `rgba(255,255,255,${blysk * 0.5})`
      g.fillRect(0, 0, W, H)
    }
  }

  /** Co jest pod palcem. */
  function trafiony(x: number, y: number, s: Gra): Cel {
    const [kx, ky] = KLEBEK()
    if (Math.hypot(x - kx, y - ky) < 74) return { co: 'klebek' }
    if (y < poziom() - 2.6 * kh() && s.g[ja]!.haczyki) {
      const i = Math.floor((x / W) * wyglad.length)
      if (mozeZaczepic(s, ja, i)) return { co: 'rywal', kto: i }
    }
    return { co: 'robotka' }
  }
  return { dopasuj, rysuj, zdarzenia, trafiony }
}
