// Wszystko, co widać: arena w browarze, wojownicy, ciosy, kamera i paski życia.

import { INK, KROJ, figura, kolo, miedzy, ogranicz, tusz, wielokat, type Plotno, type Punkt } from '../wozkowisko/pedzel.ts'
import { kolorGracza, malujTwarz, rysopis } from '../wozkowisko/postacie.ts'
import { malujKarte, type Karta } from './karty.ts'
import { malujWojownika, policzPoze, type Poza } from './postac.ts'
import { bokiem, malujPrzyciski, type Pulpit } from './przyciski.ts'
import { ULTY, malujUlt, tloUltu } from './ulty.ts'
import { KINO, SCIANA, ZA_POZNO, SUPER_CIOSY, ruchTeraz, type Walka, type Zdarzenie } from './walka.ts'

const ZLOTO = '#ffc928'
const CZERWIEN = '#d92b12'
/** Kolor smug: czarny Kapsel bije na żółto, biała Piana na błękitno. */
const smuga = (i: number) => (i === 3 ? '#ffe45c' : i === 2 ? '#9fe8ff' : kolorGracza(i).bg)

interface Czastka { x: number; y: number; vx: number; vy: number; g: number; z: number; ma: number; r: number; c: string; typ: 'iskra' | 'dym' | 'odlamek' }
interface Efekt { typ: 'gwiazda' | 'pierscien' | 'luk' | 'tarcza' | 'ciecie'; x: number; y: number; t: number; ma: number; r: number; c: string; kat: number; z: number }
interface Napis { text: string; t: number; ma: number; c: string; r: number; y: number }
interface Powidok { x: number; y: number; i: 0 | 1; p: Poza; t: number; c: string }

const los = (a: number, b: number) => a + Math.random() * (b - a)
const przezroczysty = (hex: string, a: number) => `${hex.length === 4 ? `#${[1, 2, 3].map((k) => hex[k]! + hex[k]!).join('')}` : hex}${Math.round(ogranicz(a) * 255).toString(16).padStart(2, '0')}`

export function stworzScene(plotno: HTMLCanvasElement) {
  const g = plotno.getContext('2d', { alpha: false })!
  const spokoj = matchMedia('(prefers-reduced-motion: reduce)').matches
  let W = 360
  let H = 640
  let D = 1
  let tlo: HTMLCanvasElement
  let kto: [number, number] = [0, 1]
  let imiona: [string, string] = ['Ty', 'Bot']
  /** Lewy wojownik to ja, a nie ktoś oglądany. */
  let steruje = true
  let czastki: Czastka[] = []
  let efekty: Efekt[] = []
  let napisy: Napis[] = []
  let powidoki: Powidok[] = []
  const blysk: [number, number] = [0, 0]
  const hpWidac: [number, number] = [100, 100]
  const hpTrzesie: [number, number] = [0, 0]
  const kombo = [{ n: 0, dmg: 0, t: 0, skok: 0 }, { n: 0, dmg: 0, t: 0, skok: 0 }]
  const kam = { x: 0, y: 0, z: 1, trzes: 0, cios: 0, kat: 0 }
  let bialo = 0
  let ciemno = 0
  let zegar = 0
  /** Gdzie na ekranie jest podłoga. */
  const POZIOM = 0.75
  /** Telefon trzymany pionowo: cały obraz rysujemy bokiem. */
  let bok = false
  let ultX = 0
  /** Klatki, w których widać same sylwetki: moment największego uderzenia. */
  let impakt = 0

  /** Tło maluje się raz. Szersze niż ekran, bo kamera się przesuwa. */
  const TW = 1000
  const TH = 900
  function malujTlo() {
    tlo = document.createElement('canvas')
    const q = Math.min(2, D) * 0.9
    tlo.width = TW * q
    tlo.height = TH * q
    const b = tlo.getContext('2d')!
    b.scale(q, q)
    b.translate(TW / 2, 640)
    // Ziemia jest na y = 0
    const sciana = b.createLinearGradient(0, -640, 0, 0)
    sciana.addColorStop(0, '#071d24')
    sciana.addColorStop(0.55, '#0f4a4c')
    sciana.addColorStop(1, '#1f7a6d')
    b.fillStyle = sciana
    b.fillRect(-TW / 2, -640, TW, 640)
    // Cegły
    b.fillStyle = '#ffffff0b'
    for (let r = 0; r < 26; r++) for (let k = -13; k < 13; k++) if ((r * 7 + k * 5) % 4) b.fillRect(k * 42 + (r % 2) * 21, -620 + r * 19, 38, 15)
    // Okna łukowe z zachodem słońca
    b.save()
    b.translate(0, 118)
    for (const x of [-330, -110, 110, 330]) {
      const s = b.createLinearGradient(0, -470, 0, -210)
      s.addColorStop(0, '#ff5a3c')
      s.addColorStop(0.6, '#ff9d3c')
      s.addColorStop(1, '#ffe08a')
      const okno = new Path2D(`M${x - 62}-210V-400a62 62 0 0 1 124 0V-210Z`)
      b.fillStyle = s
      b.fill(okno)
      b.save()
      b.clip(okno)
      b.fillStyle = '#ffe9a8'
      b.beginPath()
      b.arc(-40, -262, 52, 0, 7)
      b.fill()
      b.fillStyle = '#8a2f3a'
      for (let k = 0; k < 9; k++) b.fillRect(x - 70 + k * 17, -210 - 26 - ((k * 37 + x) % 38 + 38) % 38, 15, 90)
      b.restore()
      b.strokeStyle = '#071d24'
      b.lineWidth = 11
      b.stroke(okno)
      b.lineWidth = 6
      b.beginPath()
      b.moveTo(x, -460)
      b.lineTo(x, -210)
      b.moveTo(x - 62, -330)
      b.lineTo(x + 62, -330)
      b.stroke()
      // Światło z okna na podłodze i ścianie
      b.fillStyle = '#ff9d3c14'
      b.beginPath()
      b.moveTo(x - 62, -210)
      b.lineTo(x + 62, -210)
      b.lineTo(x + 170, 60)
      b.lineTo(x - 20, 60)
      b.fill()
    }
    b.restore()
    // Miedziane kadzie
    for (const [x, r] of [[-440, 82], [-222, 66], [222, 66], [440, 82]] as const) {
      const m = b.createLinearGradient(x - r, 0, x + r, 0)
      m.addColorStop(0, '#7a3216')
      m.addColorStop(0.3, '#ffb070')
      m.addColorStop(0.45, '#d8702c')
      m.addColorStop(1, '#5c2212')
      b.fillStyle = m
      b.strokeStyle = '#1c0d0a'
      b.lineWidth = 6
      b.beginPath()
      b.moveTo(x - r, -40)
      b.lineTo(x - r, -150)
      b.quadraticCurveTo(x - r, -150 - r * 0.9, x - 15, -170 - r)
      b.lineTo(x - 15, -640)
      b.lineTo(x + 15, -640)
      b.lineTo(x + 15, -170 - r)
      b.quadraticCurveTo(x + r, -150 - r * 0.9, x + r, -150)
      b.lineTo(x + r, -40)
      b.closePath()
      b.fill()
      b.stroke()
      b.fillStyle = '#1c0d0a66'
      b.fillRect(x - r, -118, r * 2, 9)
      b.fillStyle = '#ffd9a0'
      for (let k = 0; k < 7; k++) kolo(b, x - r + 13 + (k * (r * 2 - 26)) / 6, -113.5, 3, '#ffd9a0', false)
      kolo(b, x, -78, 21, '#1c0d0a', false)
      kolo(b, x, -78, 16, '#fff1cf', false)
      b.strokeStyle = CZERWIEN
      b.lineWidth = 4
      b.beginPath()
      b.moveTo(x, -78)
      b.lineTo(x + 9, -87)
      b.stroke()
    }
    // Neon
    b.textAlign = 'center'
    b.fillStyle = '#071d24e8'
    b.beginPath()
    b.roundRect(-112, -262, 224, 62, 14)
    b.fill()
    b.font = `46px ${KROJ}`
    for (const [w, c] of [[26, '#ff3d8b22'], [14, '#ff3d8b55']] as const) {
      b.strokeStyle = c
      b.lineWidth = w
      b.strokeText('BROWAR', 0, -218)
    }
    b.fillStyle = '#ffd3e6'
    b.fillText('BROWAR', 0, -218)
    // Podłoga z desek w perspektywie
    const p = b.createLinearGradient(0, -40, 0, 260)
    p.addColorStop(0, '#3a1c18')
    p.addColorStop(0.2, '#8a4526')
    p.addColorStop(1, '#3a1a16')
    b.fillStyle = p
    b.fillRect(-TW / 2, -40, TW, 300)
    b.strokeStyle = '#2a100e'
    b.lineWidth = 3
    b.beginPath()
    for (let k = -30; k <= 30; k++) {
      b.moveTo(k * 26, -40)
      b.lineTo(k * 78, 260)
    }
    for (const y of [-28, 2, 52, 130]) {
      b.moveTo(-TW / 2, y)
      b.lineTo(TW / 2, y)
    }
    b.stroke()
    b.fillStyle = '#ffcf8f1c'
    b.beginPath()
    b.ellipse(0, 26, 330, 42, 0, 0, 7)
    b.fill()
    b.fillStyle = '#0000003a'
    b.fillRect(-TW / 2, -44, TW, 9)
  }

  function dopasuj() {
    D = Math.min(2, devicePixelRatio || 1)
    bok = bokiem(plotno)
    const [cw, ch] = [Math.max(1, plotno.clientWidth), Math.max(1, plotno.clientHeight)]
    ;[W, H] = bok ? [ch, cw] : [cw, ch]
    plotno.width = Math.round(cw * D)
    plotno.height = Math.round(ch * D)
    malujTlo()
  }

  const iskry = (x: number, y: number, ile: number, kolory: string[], moc = 1, wBok = 0) => {
    for (let k = 0; k < (spokoj ? ile / 3 : ile); k++) {
      const a = los(0, 6.28)
      const v = los(2, 11) * moc
      czastki.push({ x, y, vx: Math.cos(a) * v + wBok * los(0, 8), vy: Math.sin(a) * v - 2, g: 0.32, z: 0, ma: los(14, 34), r: los(2, 5) * (0.7 + moc * 0.4), c: kolory[k % kolory.length]!, typ: 'iskra' })
    }
  }
  const dym = (x: number, y: number, ile: number, bok = 0) => {
    for (let k = 0; k < ile; k++) czastki.push({ x: x + los(-20, 20), y: y - los(0, 8), vx: bok * los(1, 5) + los(-1.6, 1.6), vy: los(-1.6, -0.2), g: -0.01, z: 0, ma: los(18, 36), r: los(7, 15), c: '#ffe3c2', typ: 'dym' })
  }
  const efekt = (typ: Efekt['typ'], x: number, y: number, r: number, c: string, ma: number, kat = 0, z = 1) => efekty.push({ typ, x, y, r, c, ma, kat, z, t: 0 })
  const napis = (text: string, c: string, ma = 60, r = 46, y = 0.3) => {
    napisy = napisy.filter((n) => Math.abs(n.y - y) > 0.05)
    napisy.push({ text, c, ma, r, y, t: 0 })
  }

  function zdarzenia(s: Walka, ev: Zdarzenie[]) {
    for (const e of ev) {
      const z = e.kto ? -1 : 1
      const c = smuga(kto[e.kto])
      const y = -e.y
      const ofiara = (1 - e.kto) as 0 | 1
      if (e.typ === 'trafienie') {
        const mocny = e.sila > 0.8
        blysk[ofiara] = mocny ? 5 : 3
        hpTrzesie[ofiara] = 10
        kam.trzes = Math.max(kam.trzes, 3 + e.sila * 13)
        kam.cios = Math.max(kam.cios, e.sila * 0.9)
        efekt('gwiazda', e.x, y, 34 + e.sila * 58, c, mocny ? 14 : 9, los(0, 6))
        if (mocny) efekt('pierscien', e.x, y, 130, '#fff', 18)
        iskry(e.x, y, 8 + e.sila * 22, ['#fff', c, ZLOTO], 0.7 + e.sila * 0.7, z)
        if (e.przylapany) napis('Przyłapany!', '#ff8a73', 54, 32, 0.44)
        const k = kombo[e.kto]!
        k.n = s.w[ofiara].seria
        k.dmg = s.w[ofiara].serieDmg
        k.t = 70
        k.skok = 1
      }
      if (e.typ === 'superhit') {
        blysk[ofiara] = 3
        hpTrzesie[ofiara] = 10
        const k = kombo[e.kto]!
        k.n = s.w[ofiara].seria
        k.dmg = s.w[ofiara].serieDmg
        k.t = 90
        k.skok = 1
        if (e.sila < 1) {
          if (kto[e.kto] === 3) efekt('ciecie', e.x, y, 200, c, 12, los(-0.9, 0.9) + (e.n! % 2 ? 2.2 : 0))
          else efekt('gwiazda', e.x + los(-26, 26), y + los(-26, 26), 60, ULTY[kto[e.kto]]!.tlo[1], 9, los(0, 6))
          iskry(e.x, y, 10, ['#fff', c], 1.1)
          kam.trzes = Math.max(kam.trzes, 7)
        } else {
          impakt = spokoj ? 0 : 9
          kam.trzes = 30
          kam.cios = 1
          for (const [r, ma] of [[260, 26], [170, 20]] as const) efekt('pierscien', e.x, -10, r, '#fff', ma)
          efekt('gwiazda', e.x, y, 170, c, 22, 0.3)
          iskry(e.x, y, 60, ['#fff', c, ZLOTO, '#ff7a1f'], 2)
          dym(e.x, 0, 26)
        }
      }
      if (e.typ === 'blok') {
        efekt('tarcza', s.w[e.kto].x + z * 48, y, 70, '#9fe8ff', 14, z)
        iskry(e.x, y, 9, ['#fff', '#9fe8ff'], 0.8, -z)
        kam.trzes = Math.max(kam.trzes, 4)
      }
      if (e.typ === 'kontra') {
        bialo = 0.7
        efekt('tarcza', s.w[e.kto].x + z * 48, y, 110, ZLOTO, 26, z)
        efekt('pierscien', e.x, y, 190, ZLOTO, 24)
        iskry(e.x, y, 34, ['#fff', ZLOTO], 1.3, z)
        napis('Kontra!', ZLOTO, 62, 52)
        kam.cios = 1
        kam.trzes = 10
      }
      if (e.typ === 'przelamanie') {
        efekt('gwiazda', e.x, y, 95, '#ff8a73', 16)
        iskry(e.x, y, 36, ['#9fe8ff', '#fff', c], 1.4, z)
        napis('Blok pęka!', '#ff8a73', 60, 44)
        blysk[ofiara] = 5
        kam.trzes = 14
        kam.cios = 0.8
      }
      if (e.typ === 'idealnie') {
        napis('W rytm!', '#8dffcf', 60, 44, 0.44)
        efekt('pierscien', e.x, y, 200, '#8dffcf', 22)
      }
      if (e.typ === 'sciana') {
        efekt('pierscien', e.x, y, 150, '#fff', 18)
        dym(e.x, y + 30, 12, -Math.sign(e.x))
        iskry(e.x, y, 20, ['#fff', ZLOTO], 1.2, -Math.sign(e.x))
        kam.trzes = 15
      }
      if (e.typ === 'ziemia') {
        dym(e.x, 0, 5 + e.sila * 14)
        kam.trzes = Math.max(kam.trzes, e.sila * 13)
        if (e.sila > 0.7) efekt('pierscien', e.x, -4, 150, '#ffe3c2', 16, 0, 0.3)
      }
      if (e.typ === 'ruch') {
        const w = s.w[e.kto]
        if (e.co === 'doskok') dym(w.x, 0, 8, -z)
        if (e.co === 'odskok') dym(w.x, 0, 7, z)
      }
      if (e.typ === 'odbicie') {
        bialo = 0.8
        kam.trzes = 18
        kam.cios = 1
        for (const [r, ma] of [[300, 30], [200, 22], [110, 16]] as const) efekt('pierscien', e.x, y, r, ZLOTO, ma)
        efekt('gwiazda', e.x, y, 130, ZLOTO, 18)
        iskry(e.x, y, 40, ['#fff', ZLOTO, c], 1.8)
        napis('Odbicie!', ZLOTO, 60, 56)
        kombo[ofiara]!.t = 0
      }
      if (e.typ === 'ko') {
        if (!impakt) impakt = spokoj ? 0 : 7
        napis('NOKAUT!', '#fff', 130, 74, 0.32)
        kam.trzes = 24
        iskry(e.x, y, 50, ['#fff', c, ZLOTO], 1.8, z)
        efekt('pierscien', e.x, y, 260, '#fff', 30)
      }
      if (e.typ === 'koniec') napis('Koniec czasu!', '#fff', 110, 44, 0.32)
    }
  }

  function gwiazda(r: number, c: string, t: number) {
    const q = t < 0.25 ? 0.6 + t * 1.6 : 1 - ((t - 0.25) / 0.75) ** 2
    for (const [skala, kolor] of [[1.13, INK], [1, c], [0.66, '#fff']] as const) {
      g.beginPath()
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * 6.283
        const d = r * q * skala * (k % 2 ? 0.46 : 0.78 + 0.32 * Math.abs(Math.sin(k * 5.3)))
        g.lineTo(Math.cos(a) * d, Math.sin(a) * d)
      }
      g.closePath()
      g.fillStyle = kolor
      g.fill()
    }
  }

  /** Półksiężyc za pięścią: tusz, kolor gracza i biały środek. */
  function luk(r: number, od: number, dokad: number, gruby: number, c: string, a: number) {
    for (const [dodatek, kolor] of [[7, INK], [0, c], [-gruby * 0.55, '#fff']] as const) {
      const w = gruby + dodatek
      if (w <= 0) continue
      g.beginPath()
      g.arc(0, 0, r + w * 0.3, od, dokad, dokad < od)
      g.arc(-w * 0.5 * Math.cos((od + dokad) / 2), -w * 0.5 * Math.sin((od + dokad) / 2), Math.max(1, r - w * 0.35), dokad, od, dokad > od)
      g.closePath()
      g.globalAlpha = a
      g.fillStyle = kolor
      g.fill()
    }
    g.globalAlpha = 1
  }

  function rysujEfekt(e: Efekt) {
    const t = e.t / e.ma
    g.save()
    g.translate(e.x, e.y)
    if (e.typ === 'gwiazda') {
      g.rotate(e.kat)
      gwiazda(e.r, e.c, t)
    } else if (e.typ === 'pierscien') {
      g.scale(1, e.z)
      const r = e.r * (1 - (1 - t) ** 3)
      g.globalAlpha = 1 - t
      g.strokeStyle = e.c
      g.lineWidth = 16 * (1 - t) + 1
      g.beginPath()
      g.arc(0, 0, r, 0, 7)
      g.stroke()
    } else if (e.typ === 'tarcza') {
      g.scale(e.kat * 0.55, 1)
      g.globalAlpha = 1 - t * t
      const r = e.r * (0.8 + t * 0.35)
      for (const [q, w] of [[1, 9], [0.72, 4], [0.42, 3]] as const) {
        g.beginPath()
        for (let k = 0; k < 6; k++) g.lineTo(Math.cos((k / 6) * 6.283) * r * q, Math.sin((k / 6) * 6.283) * r * q)
        g.closePath()
        if (q === 1) {
          g.fillStyle = przezroczysty(e.c, 0.3)
          g.fill()
        }
        g.strokeStyle = q === 1 ? '#fff' : e.c
        g.lineWidth = w * (1 - t * 0.6)
        g.stroke()
      }
    } else if (e.typ === 'ciecie') {
      g.rotate(e.kat)
      const d = e.r * (0.5 + ogranicz(t * 3) * 0.8)
      const w = 20 * (1 - t) ** 1.4
      for (const [k, c] of [[1.7, INK], [1.1, e.c], [0.5, '#fff']] as const)
        wielokat(g, [[-d, 0], [0, -w * k], [d, 0], [0, w * k]] as Punkt[], c)
    }
    g.restore()
    g.globalAlpha = 1
  }

  /** Smuga za pięścią albo stopą w chwili ciosu. */
  function smugiCiosu(s: Walka, i: 0 | 1) {
    const w = s.w[i]
    const ruch = ruchTeraz(w)
    if (!ruch || w.t <= ruch.start) return
    const t = (w.t - ruch.start) / (ruch.akt + 6)
    if (t > 1) return
    const a = 1 - t * t
    const c = smuga(kto[i])
    g.save()
    if (w.st === 'doskok') {
      for (let k = 0; k < 6; k++) {
        const y = -28 - k * 22
        wielokat(g, [[40 - k * 6, y - 5], [-90 - ((k * 53) % 70), y], [40 - k * 6, y + 5]] as Punkt[], przezroczysty(k % 2 ? '#ffffff' : c, a * 0.8))
      }
    } else if (w.st === 'podbicie') {
      g.translate(6, -84)
      luk(116, 1.3, 1.3 - 2.9 * ogranicz(t * 3 + 0.3), 44 * a, c, a)
    } else if (w.st === 'powietrze' && w.n === 2) {
      g.translate(0, -84)
      luk(124, -2.2, -2.2 + 3 * ogranicz(t * 3 + 0.3), 50 * a, c, a)
    } else {
      const wielki = w.st === 'cios' && w.n === 3
      const kopie = (w.st === 'cios' && w.n === 2) || (w.st === 'powietrze' && w.n === 1)
      g.translate(wielki ? 10 : 24, kopie ? -70 : -82)
      g.scale(1, wielki ? 0.75 : 0.52)
      if (kopie) luk(118, 1.7, 1.7 - 2.4 * ogranicz(t * 3 + 0.4), 34 * a, c, a)
      else luk(wielki ? 148 : 104, wielki ? -2.5 : -1.7, (wielki ? -2.5 : -1.7) + (wielki ? 3 : 2) * ogranicz(t * 3 + 0.4), (wielki ? 62 : 30) * a, c, a)
    }
    g.restore()
  }

  function wojownik(s: Walka, i: 0 | 1) {
    const w = s.w[i]
    const p = policzPoze(s, i, zegar, kto[i])
    const z = i ? -1 : 1
    g.save()
    g.translate(w.x, 0)
    g.fillStyle = '#00000055'
    g.beginPath()
    g.ellipse(0, 4, 50 * (1 - ogranicz(w.y / 420, 0, 0.6)), 11 * (1 - ogranicz(w.y / 420, 0, 0.6)), 0, 0, 7)
    g.fill()
    g.translate(0, -w.y)
    if (w.pasek >= 100 && !s.koniec && s.czas >= ZA_POZNO) {
      // Aura gotowego superataku
      const c = smuga(kto[i])
      for (let k = 0; k < 7; k++) {
        const t = (zegar / 26 + k / 7) % 1
        const x = Math.sin(k * 2.4) * 46
        wielokat(g, [[x - 9 * (1 - t), -t * 130], [x + Math.sin(zegar / 5 + k) * 6, -34 - t * 165], [x + 9 * (1 - t), -t * 130]] as Punkt[], przezroczysty(k % 2 ? '#ffffff' : c, 0.55 * (1 - t)))
      }
    }
    g.scale(z, 1)
    const drzy = s.stop > 0 && (w.st === 'oberwal' || w.st === 'leci') && !spokoj ? Math.sin(zegar * 3) * Math.min(6, s.stop) : 0
    g.translate(drzy, 0)
    if (w.st !== 'zlapany' && w.st !== 'leci') smugiCiosu(s, i)
    if (w.nietyk > 0 && w.st === 'odskok') g.globalAlpha = 0.65
    malujWojownika(g, kto[i], p, i === 1, blysk[i] > 0 ? '#fff' : null, (zegar + i * 90) % 190 < 7)
    g.globalAlpha = 1
    if (w.st === 'blok' && (w.trzymaOd >= 5 || w.stun > 0)) {
      g.save()
      g.translate(58, -72)
      g.scale(0.5, 1)
      g.globalAlpha = 0.8 + Math.sin(zegar / 5) * 0.15
      g.beginPath()
      for (let k = 0; k < 6; k++) g.lineTo(Math.cos((k / 6) * 6.283) * 74, Math.sin((k / 6) * 6.283) * 74)
      g.closePath()
      g.fillStyle = '#9fe8ff44'
      g.fill()
      g.strokeStyle = '#dff8ff'
      g.lineWidth = 5
      g.stroke()
      g.restore()
    }
    if (w.st === 'zgluszony')
      for (let k = 0; k < 3; k++) {
        const a = zegar / 9 + k * 2.1
        g.save()
        g.translate(Math.cos(a) * 40, -154 + Math.sin(a) * 9)
        g.scale(1.3, 1.3)
        tusz(g, 4)
        figura(g, 'M0-10L3-3 10-3 5 2 7 9 0 5-7 9-5 2-10-3-3-3Z', '#ffe45c')
        g.restore()
      }
    g.restore()
    // Powidoki szybkich ruchów
    const szybki = w.st === 'doskok' || w.st === 'odskok' || (w.st === 'super' && s.kino <= 0) || (w.st === 'cios' && w.n === 3)
    if (szybki && !s.stop && !spokoj && Math.floor(zegar) % 3 === 0) powidoki.push({ x: w.x, y: w.y, i, p, t: 0, c: smuga(kto[i]) })
  }

  /** Superatak w świecie walki. Zostaje w miejscu, w którym dopadł rywala. */
  function ult(s: Walka) {
    const w = s.w[s.kinoKto]
    if (w.st !== 'super' || s.kino > 0) return
    const o = s.w[1 - s.kinoKto]!
    if (o.st === 'zlapany' || w.t < 5) ultX = o.x
    // Zablokowany albo uniknięty nie ma czego pokazywać
    else if (w.t < SUPER_CIOSY.at(-1)!) return
    g.save()
    g.translate(ultX, 0)
    g.scale(s.kinoKto ? -1 : 1, 1)
    malujUlt(g, kto[s.kinoKto], w.t, zegar)
    g.restore()
  }

  function kreski(cx: number, cy: number, a: number, c: string) {
    g.fillStyle = przezroczysty(c, a)
    g.beginPath()
    const R = Math.hypot(W, H)
    for (let k = 0; k < 34; k++) {
      const kat = (k / 34) * 6.283 + Math.random() * 0.1
      const od = R * los(0.22, 0.42)
      const w = los(0.008, 0.03)
      g.moveTo(cx + Math.cos(kat) * od, cy + Math.sin(kat) * od)
      g.lineTo(cx + Math.cos(kat - w) * R, cy + Math.sin(kat - w) * R)
      g.lineTo(cx + Math.cos(kat + w) * R, cy + Math.sin(kat + w) * R)
    }
    g.fill()
  }

  /** Wstęp do superataku: cały ekran w barwach ultu, wielka twarz i nazwa wbijana słowo po słowie. */
  function kinowo(s: Walka) {
    if (s.kino <= 0) return
    const t = KINO - s.kino
    const i = s.kinoKto
    const z = i ? -1 : 1
    const { nazwa, tlo: [ciemny, jasny] } = ULTY[kto[i]]!
    const wejscie = 1 - (1 - ogranicz(t / 9)) ** 3
    const wyjscie = ogranicz((t - KINO + 7) / 7) ** 2
    g.save()
    g.translate(W / 2, H / 2)
    g.scale(z, 1)
    // Ukośna kurtyna wjeżdża od strony atakującego i wyjeżdża drugą
    const lewy = -W * 0.75 + wyjscie * W * 1.6
    const prawy = -W * 0.75 + wejscie * W * 1.6
    const pas = (d: number, c: string) => wielokat(g, [[lewy - d, H * 0.6], [lewy + H * 0.35 - d, -H * 0.6], [prawy + H * 0.35 + d, -H * 0.6], [prawy + d, H * 0.6]] as Punkt[], c)
    pas(22, INK)
    pas(12, '#fff')
    pas(0, ciemny)
    g.save()
    g.beginPath()
    g.moveTo(lewy, H * 0.6)
    g.lineTo(lewy + H * 0.35, -H * 0.6)
    g.lineTo(prawy + H * 0.35, -H * 0.6)
    g.lineTo(prawy, H * 0.6)
    g.clip()
    // Promienie zza postaci i pędzące kreski
    for (let n = 0; n < 14; n++) {
      const a = (n / 14) * 6.283 + (spokoj ? 0 : t / 60)
      wielokat(g, [[-W * 0.2, 0], [-W * 0.2 + Math.cos(a) * W * 1.4, Math.sin(a) * W * 1.4], [-W * 0.2 + Math.cos(a + 0.22) * W * 1.4, Math.sin(a + 0.22) * W * 1.4]] as Punkt[], przezroczysty(jasny, 0.75))
    }
    g.fillStyle = '#ffffff99'
    for (let k = 0; k < 18; k++) g.fillRect(((k * 173 + (spokoj ? 0 : t * 52)) % (W * 1.5)) - W * 0.85, -H / 2 + ((k * 61) % 100) * 0.01 * H, 170, 2 + (k % 4) * 3)
    // Zbliżenie: najpierw cała postać, potem skok na twarz
    const blisko = ogranicz((t - 24) / 5)
    const q = (H / 165) * (1 + blisko * 0.75) + t * 0.002
    g.translate(-W * 0.22 - (1 - wejscie) * W * 0.6 + t * 0.4, H * (0.5 + blisko * 0.52))
    g.scale(q, q)
    malujWojownika(g, kto[i], { ...policzPoze(s, i, zegar, kto[i]), mina: 'effort' }, i === 1, null)
    g.restore()
    if (t >= 24 && t < 28 && !spokoj) {
      g.fillStyle = '#ffffffcc'
      g.fillRect(-W, -H, W * 2, H * 2)
    }
    g.restore()
    const slowa = nazwa.split(' ')
    const px = Math.min(H * 0.23, (W * 0.8) / Math.max(...slowa.map((one) => one.length)))
    slowa.forEach((slowo, n) => {
      const pop = ogranicz((t - 12 - n * 7) / 6)
      if (pop <= 0) return
      g.save()
      g.translate(W / 2 + z * W * 0.21, H * 0.52 + (n - (slowa.length - 1) / 2) * px * 1.06)
      g.rotate(-0.1)
      g.scale(1 + (1 - pop) ** 2 * 2.4, 1 + (1 - pop) ** 2 * 2.4)
      g.globalAlpha = pop * (1 - wyjscie)
      napisz(slowo, 0, 0, px, n % 2 ? '#fff' : ZLOTO)
      g.restore()
    })
  }

  function napisz(text: string, x: number, y: number, px: number, c: string, align: CanvasTextAlign = 'center') {
    g.font = `${px}px ${KROJ}`
    g.textAlign = align
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.strokeStyle = INK
    g.lineWidth = px * 0.24
    g.strokeText(text, x, y)
    g.fillStyle = c
    g.fillText(text, x, y)
    g.textBaseline = 'alphabetic'
  }

  function paski(s: Walka) {
    const srodek = W / 2
    const dl = srodek - 34 - 20
    for (const i of [0, 1] as const) {
      const w = s.w[i]
      const z = i ? 1 : -1
      hpWidac[i] += (w.hp - hpWidac[i]) * (w.seria ? 0.004 : 0.07)
      if (w.hp > hpWidac[i]) hpWidac[i] = w.hp
      const dr = hpTrzesie[i] > 0 && !spokoj ? Math.sin(zegar * 2.5) * hpTrzesie[i] * 0.35 : 0
      g.save()
      g.translate(srodek + z * 30, 34 + dr)
      g.scale(z, 1)
      const belka = (od: number, dokad: number, y1: number, y2: number, c: string) =>
        wielokat(g, [[od + (y2 - y1) * 0.4, y1], [dokad + (y2 - y1) * 0.4, y1], [dokad, y2], [od, y2]] as Punkt[], c)
      belka(-5, dl + 5, -15, 15, '#fff')
      belka(-2, dl + 2, -12, 12, INK)
      belka(0, dl, -9, 9, '#4a2030')
      belka(0, (dl * hpWidac[i]) / 100, -9, 9, '#ffe3c2')
      const c = w.hp > 50 ? '#3ddc84' : w.hp > 25 ? ZLOTO : Math.floor(zegar / 8) % 2 ? CZERWIEN : '#ff7a5c'
      belka(0, (dl * w.hp) / 100, -9, 9, c)
      belka(0, (dl * w.hp) / 100, -7, -3, '#ffffff77')
      g.restore()
      // Imię i portret
      const px = i ? W - 24 : 24
      kolo(g, px, 72, 21, '#fff', false)
      kolo(g, px, 72, 18, INK, false)
      kolo(g, px, 72, 15.5, smuga(kto[i]), false)
      g.save()
      g.beginPath()
      g.arc(px, 72, 15.5, 0, 7)
      g.clip()
      g.translate(px, 75)
      g.scale(0.62, 0.62)
      g.lineCap = g.lineJoin = 'round'
      malujTwarz(g, kto[i], w.seria ? 'hit' : s.koniec && s.wygral === i ? 'happy' : 'ok', false)
      g.restore()
      napisz(imiona[i], i ? W - 51 : 51, 68, 15, '#fff', i ? 'right' : 'left')
      // Superatak i zapas odbicia pod imieniem
      const pelny = w.pasek >= 100 && s.czas >= ZA_POZNO
      const L = W * 0.22
      g.save()
      g.translate(i ? W - 54 : 54, 85)
      g.scale(i ? -1 : 1, 1)
      const ukos = (od: number, dokad: number, h: number, kolor: string) => wielokat(g, [[od, -h], [dokad + h * 0.5, -h], [dokad - h * 0.5, h], [od, h]] as Punkt[], kolor)
      ukos(-3, L + 3, 8, '#fff')
      ukos(-1, L + 1, 6, INK)
      if (w.pasek > 0) ukos(1, (L - 1) * (w.pasek / 100), 4, pelny ? (Math.floor(zegar / 5) % 2 && !spokoj ? '#fff' : ZLOTO) : '#2fd3c9')
      g.translate(L + 18, 0)
      tusz(g, 3)
      figura(g, 'M0-10L3-3 10-3 5 2 7 9 0 5-7 9-5 2-10-3-3-3Z', w.odbicia ? ZLOTO : '#4a4048')
      g.restore()
      // Licznik trafień
      const k = kombo[i]!
      if (k.t > 0 && k.n > 1) {
        const x = i ? W - 14 : 14
        const strona = i ? 'right' : 'left'
        g.save()
        g.translate(x, H * 0.4)
        g.globalAlpha = ogranicz(k.t / 12)
        const q = 1 + k.skok * 0.55
        g.scale(q, q)
        g.rotate(i ? 0.08 : -0.08)
        napisz(String(k.n), 0, 0, 52, i ? '#ff8a73' : ZLOTO, strona)
        napisz(k.n < 5 ? 'trafienia' : 'trafień', 0, 34, 17, '#fff', strona)
        napisz(`-${Math.round(k.dmg)}`, 0, 55, 15, '#ffb7a8', strona)
        g.restore()
      }
    }
    const sek = String(Math.ceil(s.czas / 60))
    const malo = s.czas < 240
    kolo(g, srodek, 36, 29, '#fff', false)
    kolo(g, srodek, 36, 26, INK, false)
    kolo(g, srodek, 36, 22.5, malo ? CZERWIEN : '#0f4a4c', false)
    napisz(sek, srodek, 38, malo && !spokoj ? 27 + Math.abs(Math.sin(zegar / 9)) * 5 : 27, '#fff')
  }

  /** `dt` w krokach walki (1 to 1/60 s). */
  function rysuj(s: Walka, dt: number, karta?: Karta, pulpit?: Pulpit) {
    zegar += dt
    const [a, b] = s.w
    const kino = s.kino > 0
    const wSuper = a.st === 'zlapany' || b.st === 'zlapany'
    ciemno += ((kino || wSuper ? 1 : 0) - ciemno) * Math.min(1, dt * 0.16)
    if (!kino) {
      for (const c of czastki) {
        c.z += dt
        c.x += c.vx * dt
        c.y += c.vy * dt
        c.vy += c.g * dt
        c.vx *= 0.97 ** dt
        if (c.typ === 'iskra' && c.y > 0) {
          c.y = 0
          c.vy *= -0.4
        }
      }
      for (const e of efekty) e.t += dt
      for (const p of powidoki) p.t += dt
    }
    czastki = czastki.filter((c) => c.z < c.ma).slice(-260)
    efekty = efekty.filter((e) => e.t < e.ma)
    powidoki = powidoki.filter((p) => p.t < 13).slice(-14)
    for (const n of napisy) n.t += dt
    napisy = napisy.filter((n) => n.t < n.ma)
    for (const i of [0, 1] as const) {
      blysk[i] = Math.max(0, blysk[i] - dt)
      hpTrzesie[i] = Math.max(0, hpTrzesie[i] - dt)
      kombo[i]!.t -= dt
      kombo[i]!.skok *= 0.8 ** dt
    }

    // Kamera trzyma obu, a po mocnym ciosie na chwilę się przysuwa
    const luka = b.x - a.x
    const bliskoKo = s.koniec && s.wygral >= 0
    const celX = kino ? s.w[s.kinoKto].x * 0.6 + (a.x + b.x) * 0.2 : (a.x + b.x) / 2
    const celZ = ogranicz(Math.min(W / (luka + 380), H / 285), 0.6, 1.35) * (kino ? 1.12 : bliskoKo ? 1.08 : 1)
    kam.x += (celX - kam.x) * Math.min(1, dt * 0.12)
    kam.z += (celZ - kam.z) * Math.min(1, dt * 0.09)
    kam.y += (Math.max(a.y, b.y) * 0.38 - kam.y) * Math.min(1, dt * 0.14)
    kam.trzes *= 0.86 ** dt
    kam.cios *= 0.85 ** dt
    const z = kam.z * (1 + (spokoj ? 0 : kam.cios * 0.1))
    const trz = spokoj ? 0 : kam.trzes
    const ziemia = H * POZIOM

    if (bok) g.setTransform(0, D, -D, 0, H * D, 0)
    else g.setTransform(D, 0, 0, D, 0, 0)
    g.fillStyle = '#3a1a16'
    g.fillRect(0, 0, W, H)
    g.save()
    g.translate(W / 2 + los(-trz, trz), ziemia + los(-trz, trz))
    g.rotate(spokoj ? 0 : los(-trz, trz) * 0.0012)
    // Tło przesuwa się wolniej niż wojownicy
    const zt = Math.max(0.92 + (z - 1) * 0.6, W / 740)
    g.save()
    g.scale(zt, zt)
    g.drawImage(tlo, -TW / 2 - kam.x * 0.55, -640 + kam.y * 0.55, TW, TH)
    publika(s, -kam.x * 0.7, kam.y * 0.6)
    g.restore()
    if (ciemno > 0.02) {
      g.fillStyle = przezroczysty(s.kinoKto === 0 || kino || wSuper ? '#0b0718' : '#000000', ciemno * 0.8)
      g.fillRect(-W, -H, W * 2, H * 2)
      if (wSuper) tloUltu(g, kto[s.kinoKto], W, H, zegar, ciemno, spokoj)
    }

    g.scale(z, z)
    g.translate(-kam.x, kam.y)
    for (const p of powidoki) {
      g.save()
      g.translate(p.x, -p.y)
      g.scale(p.i ? -1 : 1, 1)
      g.globalAlpha = 0.42 * (1 - p.t / 13)
      malujWojownika(g, kto[p.i], p.p, p.i === 1, p.c)
      g.restore()
    }
    for (const c of czastki) if (c.typ === 'dym') {
      const t = c.z / c.ma
      kolo(g, c.x, c.y, c.r * (0.6 + t), przezroczysty(c.c, 0.55 * (1 - t)), false)
    }
    if (impakt > 0) {
      // Jedna plansza w dwóch kolorach, z sylwetkami w środku wybuchu
      const c = smuga(kto[s.kinoKto])
      g.fillStyle = impakt > 4 ? '#fff' : c
      g.fillRect(-1500, -1500, 3000, 3000)
      g.save()
      g.translate(b.x + (a.x - b.x) * 0.3, -90)
      gwiazda(330, impakt > 4 ? c : '#fff', 0.3)
      g.restore()
      for (const i of [0, 1] as const) {
        g.save()
        g.translate(s.w[i].x, -s.w[i].y)
        g.scale(i ? -1 : 1, 1)
        malujWojownika(g, kto[i], policzPoze(s, i, zegar, kto[i]), i === 1, INK)
        g.restore()
      }
      impakt -= dt
      g.restore()
      paski(s)
      return
    }
    // Atakujący jest z przodu
    const przod = ruchTeraz(a) || a.st === 'super' ? 0 : 1
    wojownik(s, (1 - przod) as 0 | 1)
    wojownik(s, przod)
    ult(s)
    for (const e of efekty) rysujEfekt(e)
    g.lineCap = 'round'
    for (const c of czastki) if (c.typ !== 'dym') {
      g.strokeStyle = c.c
      g.lineWidth = c.r * (1 - c.z / c.ma)
      g.beginPath()
      g.moveTo(c.x, c.y)
      g.lineTo(c.x - c.vx * 1.8, c.y - c.vy * 1.8)
      g.stroke()
    }
    g.restore()

    if (kam.cios > 0.6 && !spokoj && !kino) kreski(W / 2, H * 0.52, (kam.cios - 0.6) * 1.2, '#ffffff')
    kinowo(s)
    if (!karta?.pelna) {
      if (impakt <= 0) paski(s)
      if (pulpit && !kino && !wSuper && impakt <= 0 && !s.koniec) malujPrzyciski(g, W, H, s, pulpit, zegar, spokoj, napisz)
    }
    if (!kino) for (const n of napisy) {
      const w = ogranicz(n.t / 8)
      const k = ogranicz((n.ma - n.t) / 10)
      g.save()
      g.translate(W / 2, H * n.y)
      const q = (1 + (1 - w) ** 2 * 1.5) * (1 + (1 - k) * 0.2)
      g.scale(q, q)
      g.rotate(-0.05)
      g.globalAlpha = Math.min(w * 1.5, k, 1)
      napisz(n.text, 0, 0, Math.min(n.r, (W * 1.45) / n.text.length), n.c)
      g.restore()
    }
    if (bialo > 0.02) {
      g.fillStyle = `rgba(255,255,255,${bialo * (spokoj ? 0.2 : 0.85)})`
      g.fillRect(0, 0, W, H)
    }
    bialo *= 0.8 ** dt
    if (karta) malujKarte({ g, W, H, zegar, spokoj, napisz, smuga }, karta)
  }

  /** Publika przy barierce skacze, gdy coś się dzieje. */
  function publika(s: Walka, x: number, y: number) {
    const emocje = spokoj ? 0 : 0.35 + Math.min(1, Math.max(0, kombo[0]!.t, kombo[1]!.t) / 50) + (s.koniec ? 0.8 : 0)
    for (let k = -11; k <= 11; k++) {
      const skok = Math.abs(Math.sin(zegar / 13 + k * 1.7)) * 13 * emocje
      const X = k * 45 + x + ((k * 13) % 9)
      const Y = -26 - skok + y
      g.fillStyle = k % 3 ? '#0a2f33' : '#0d3b3d'
      g.beginPath()
      g.arc(X, Y - 34, 14 + (((k * 7) % 4) + 4) % 4, 0, 7)
      g.roundRect(X - 19, Y - 26, 38, 60, 13)
      if (emocje > 0.9 || k % 4 === 0) {
        g.roundRect(X - 24, Y - 62, 9, 44, 5)
        g.roundRect(X + 15, Y - 62, 9, 44, 5)
      }
      g.fill()
    }
    g.fillStyle = '#1c0d0a'
    g.fillRect(-600, -34 + y, 1200, 8)
    g.fillStyle = '#ffb070'
    g.fillRect(-600, -36 + y, 1200, 3)
  }

  return {
    dopasuj, rysuj, zdarzenia, napis,
    nowa(postacie: [number, number], nazwy: [string, string], ja: boolean) {
      kto = postacie
      imiona = nazwy
      steruje = ja
      czastki = []
      efekty = []
      napisy = []
      powidoki = []
      hpWidac.fill(100)
      kombo.forEach((k) => (k.t = 0))
      Object.assign(kam, { x: 0, y: 0, z: 0.8, trzes: 0, cios: 0 })
      bialo = ciemno = impakt = 0
    },
  }
}
