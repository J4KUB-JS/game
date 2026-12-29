// Widok zza wózka: droga z pasów od przodu do horyzontu, a potem wszystko, co stoi, od najdalszego.
// Układ: `d` to odcinek toru, `x` bok jezdni, `s` skala w danym miejscu (piksele na jednostkę świata).

import { NIEBO, stworzDekoracje } from './dekoracje.ts'
import { poziom } from './fizyka.ts'
import { INK, PLOTY, STREFY, zaplanuj, type Ozdoba, type Punkt } from './plan.ts'
import { SEG } from './tor.ts'
import type { Kamera, RysunkiWozkow, Scena, Swiat, Tor } from './typy.ts'
import { SP } from './wozki.ts'

/** Połowa szerokości drogi i długość odcinka w jednostkach świata. */
const DROGA = 1000
const ODCINEK = SEG
/** Ile odcinków widać i jak daleko za wózkiem jest kamera. */
const ZASIEG = 150
const ZA_WOZKIEM = 8.5
/** Długość jednego pasa krawężnika i płotu. Krótsze migotałyby przy pełnej prędkości. */
const PAS = 4
/** Na tyle zachodzi rysunek poza brzegi, żeby wstrząs i przechył nie pokazały pustego. */
const ZAPAS = 60
/** Poza ekranem dalej niż tyle nic nie zobaczymy, nawet przy wstrząsie. */
const BRZEG = 30
const MGLA = '#3a307a'
const OBROT_NIEBA = 2.7
const ZAROWKI = ['#ffe45c', '#ff7a1f', '#ff3d8b', '#2fd3c9'] as const
/** Wysokość stropu w garażu i miejsce jego ścian. */
const STROP = 2350
const SCIANA = 1.8
/** O tyle radianów kamera skręca w drifcie do środka zakrętu. */
const PATRZY = 0.09

const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Kolor we mgle w 20 stopniach, z pamięcią, żeby nie sklejać napisów w każdej klatce
const mgly = new Map<string, string[]>()
const kanaly = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function mgla(kolor: string, t: number): string {
  const stopien = t <= 0 ? 0 : t >= 1 ? 20 : (t * 20 + 0.5) | 0
  if (!stopien) return kolor
  let lista = mgly.get(kolor)
  if (!lista) mgly.set(kolor, (lista = []))
  return (lista[stopien] ??= `rgb(${kanaly(kolor).map((v, i) => mix(v, kanaly(MGLA)[i]!, stopien / 20) | 0)})`)
}

/** Miejsce na ekranie i numer odcinka od kamery. */
interface Rzut {
  x: number
  y: number
  s: number
  n: number
}

/** Przekrój drogi: środek, wysokość na ekranie, połowa szerokości i skala. */
interface Przekroj {
  x: number
  y: number
  w: number
  s: number
}

export function stworzSwiat(canvas: HTMLCanvasElement, tor: Tor, wozki: (kamera: Kamera) => RysunkiWozkow): Swiat {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const { N, wrap } = tor
  const plan = zaplanuj(tor)
  const { strefy, ploty, ozdoby, asfalt, wys, kierunek } = plan
  const [wjazd, wyjazd] = plan.garaz
  const { niebo, rzeczy, tabliczka, dorysuj } = stworzDekoracje()

  const kamera: Kamera = {
    x: ctx,
    W: 1,
    H: 1,
    D: 1,
    F: 1,
    camD: 0,
    base: 0,
    X_: new Float64Array(ZASIEG + 3),
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
  const { X_, calm } = kamera
  const rysunki = wozki(kamera)
  // Na kolejnych odcinkach od `base`: numer na torze, wysokość, najniższe widoczne miejsce (dalej zasłania wzniesienie) i mgła
  const I_ = new Int32Array(ZASIEG + 3)
  const Y_ = new Float64Array(ZASIEG + 3)
  const CL = new Float64Array(ZASIEG + 3)
  const TF = new Float64Array(ZASIEG + 3)
  for (let n = 0; n < TF.length; n++) TF[n] = cl((n - 9) / (ZASIEG - 14)) ** 1.15
  const wygiecie = Float64Array.from(tor.T, ({ c }) => c * (0.75 + 0.13 * Math.abs(c)) * 3.4)

  let { W, H, D, F, camD, base } = kamera
  let camX = 0
  let camY = 0
  let cx = 0
  let horyzont = 0
  let zryw = 0
  /** Jak głęboko kamera weszła w zakręt za driftem, od -1 do 1, i jej przechył. */
  let wejscie = 0
  let przechyl = 0
  let poprzednio = 0
  const slady = new Map<string, Odcisk[]>()

  const fit = () => {
    D = kamera.D = Math.min(2, devicePixelRatio || 1)
    W = kamera.W = Math.max(1, canvas.clientWidth)
    H = kamera.H = Math.max(1, canvas.clientHeight)
    const w = Math.round(W * D)
    const h = Math.round(H * D)
    // Zmiana rozmiaru czyści płótno, więc tylko gdy trzeba
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
  }
  fit()

  const pt = (d: number, x: number): Rzut | null => {
    const i = Math.floor(d)
    const n = i - base
    const z = (d - camD) * ODCINEK
    if (n < 0 || n > ZASIEG || z < 120) return null
    const f = d - i
    const s = F / z
    return {
      x: cx + (mix(X_[n]!, X_[n + 1]!, f) + x * DROGA - camX) * s,
      y: horyzont - (mix(Y_[n]!, Y_[n + 1]!, f) - camY) * s,
      s,
      n,
    }
  }

  const czworokat = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number, kolor: string) => {
    ctx.fillStyle = kolor
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.lineTo(x3, y3)
    ctx.lineTo(x4, y4)
    ctx.fill()
  }

  function ustawKamere({ me, cios }: Scena, now: number) {
    // Płynne ruchy kamery w tym samym tempie na ekranie 60 i 120 Hz; pierwsza klatka staje od razu na miejscu
    const klatki = poprzednio ? cl(((now - poprzednio) / 1000) * 60, 0, 6) : Infinity
    poprzednio = now
    const pedzi = me.boost > 0
    if (klatki !== Infinity) {
      // Zryw wciska w fotel od razu, a odpuszcza powoli
      zryw += ((pedzi ? 1 : 0) - zryw) * (1 - (pedzi ? 0.8 : 0.955) ** klatki)
      wejscie += ((me.drift && me.spin <= 0 ? me.drift : 0) - wejscie) * (1 - 0.92 ** klatki)
    }
    // W drifcie kamera wchodzi do środka zakrętu, więc wózek jedzie po zewnętrznej stronie ekranu
    camX += ((me.x * 0.82 + wejscie * 0.24) * DROGA - camX) * (1 - 0.75 ** klatki)

    const zaWozkiem = ZA_WOZKIEM - zryw * 1.5
    F = kamera.F = ((W * 0.5 * ZA_WOZKIEM * ODCINEK) / DROGA) * (1 - 0.27 * zryw) * (1 + (calm ? 0 : 0.07 * cl(cios)))
    camD = kamera.camD = me.d - zaWozkiem
    base = kamera.base = Math.floor(camD)
    cx = W / 2
    for (let n = 0; n <= ZASIEG + 2; n++) {
      const i = (I_[n] = wrap(base + n))
      Y_[n] = wys[i]!
    }
    const wysokosc = (d: number) => {
      const i = Math.floor(d)
      return mix(wys[wrap(i)]!, wys[wrap(i + 1)]!, d - i)
    }
    // Pod górę horyzont się obniża, z górki podnosi
    const nachylenie = (wysokosc(me.d + 5) - wysokosc(me.d - 5)) / 10
    horyzont = H * 0.375 + (cl(nachylenie * 0.34, -26, 26) * F) / ODCINEK
    camY = wysokosc(me.d) + ((H * (0.82 + 0.01 * zryw) - horyzont) * zaWozkiem * ODCINEK) / F

    // Zakręt liczony od wózka: przy nim droga stoi, dalej ucieka w bok
    const mi = Math.floor(me.d)
    const mf = me.d - mi
    const m0 = mi - base
    const c0 = wygiecie[wrap(mi)]!
    let dx = c0 * (1 - mf)
    let X = (dx * (1 - mf)) / 2
    for (let n = m0 + 1; n <= ZASIEG + 2; n++) {
      X_[n] = X
      const c = wygiecie[I_[n]!]!
      X = X * 0.985 + dx + c / 2
      dx = cl(dx * 0.985 + c, -270, 270)
    }
    dx = -c0 * mf
    X = (-dx * mf) / 2
    for (let n = m0; n >= 0; n--) {
      X_[n] = X
      const c = wygiecie[wrap(base + n - 1)]!
      X += -dx + c / 2
      dx -= c
    }
    // i zagląda w głąb zakrętu
    for (let n = 0; n <= ZASIEG + 2; n++) X_[n]! -= wejscie * PATRZY * (n - m0 - mf) * ODCINEK
  }

  // Niebo i miasto obracają się razem z torem. Po okrążeniu mają wrócić na miejsce, więc reszta obrotu rozkłada się po całym torze.
  const obrot = kierunek[N]!
  const dopelnienie = Math.round((obrot * OBROT_NIEBA) / NIEBO) * NIEBO - obrot * OBROT_NIEBA
  const zmierzch = ctx.createLinearGradient(0, 0, 0, 52)
  zmierzch.addColorStop(0, MGLA + '00')
  zmierzch.addColorStop(1, MGLA)

  function rysujNiebo(d: number) {
    const w = wrap(d)
    const i = Math.floor(w)
    const kat = mix(kierunek[i]!, kierunek[i + 1]!, w - i)
    // Każde okrążenie obraca niebo o pełną wielokrotność szerokości obrazka, więc wystarczy miejsce na torze
    const przesun = kat * OBROT_NIEBA + (dopelnienie * w) / N + wejscie * PATRZY * F
    const dol = horyzont + 16
    const pas = (plotno: HTMLCanvasElement, o: number, y: number, h: number) => {
      for (let X = -(((o % NIEBO) + NIEBO) % NIEBO) - ZAPAS; X < W + ZAPAS; X += NIEBO)
        if (X > -NIEBO - ZAPAS) ctx.drawImage(plotno, X, y, NIEBO + 0.5, h)
    }
    const [tlo, dal, domy] = niebo
    const wysTla = Math.max(tlo.h, dol + 50)
    pas(tlo.plotno, przesun, dol - wysTla, wysTla)
    pas(dal.plotno, przesun + 90, dol - 136, dal.h)
    pas(domy.plotno, przesun + (kat - (obrot * w) / N) * 0.7, dol - 84, domy.h)
    ctx.fillStyle = MGLA
    ctx.fillRect(-ZAPAS, dol + 4, W + 2 * ZAPAS, H)
    ctx.translate(0, dol - 46)
    ctx.fillStyle = zmierzch
    ctx.fillRect(-ZAPAS, 0, W + 2 * ZAPAS, 52)
    ctx.translate(0, 46 - dol)
  }

  /** Droga od przodu do horyzontu. Każdy pas zachodzi na poprzedni, więc nie ma szpar. */
  function rysujDroge() {
    let maxy = H + ZAPAS
    let p: Przekroj | null = null
    for (let n = 0; n <= ZASIEG; n++) {
      const d = base + n
      const z = (d - camD) * ODCINEK
      CL[n] = maxy
      if (z < 150) continue
      // Daleko wystarczy co czwarty odcinek, bo pasy i tak mają po cztery
      if (n > 30 && n < ZASIEG && I_[n]! % PAS) continue
      const przekroj = (X: number, Y: number, s: number): Przekroj => ({
        x: cx + (X - camX) * s,
        y: horyzont - (Y - camY) * s,
        w: DROGA * s,
        s,
      })
      const q = przekroj(X_[n]!, Y_[n]!, F / z)
      if (!p) {
        if (!n) {
          p = q
          continue
        }
        const t = cl(150 / ODCINEK + camD - (d - 1))
        p = przekroj(mix(X_[n - 1]!, X_[n]!, t), mix(Y_[n - 1]!, Y_[n]!, t), F / 150)
      }
      if (q.y >= maxy) {
        p = q
        continue
      }
      if (maxy - q.y < 0.8 && n < ZASIEG) continue
      if (p.y > maxy) {
        const t = (p.y - maxy) / (p.y - q.y)
        p = { x: mix(p.x, q.x, t), y: maxy, w: mix(p.w, q.w, t), s: mix(p.s, q.s, t) }
      }
      rysujPas(p, q, n, wrap(d - 1))
      maxy = q.y
      p = q
    }
  }

  function rysujPas(p: Przekroj, q: Przekroj, n: number, i: number) {
    const strefa = strefy[i]!
    const ciemny = Math.floor(i / PAS) % 2 === 1
    const odcien = ciemny && n < 60 ? 1 : 0
    const t = TF[n]!
    const dy = 1 / Math.max(1.5, p.y - q.y)
    const ex = (p.x - q.x) * dy
    const ew = (p.w - q.w) * dy
    // Kawałek pasa od boku `a` do `b`, przedłużony ku kamerze o `e` pikseli
    const pas = (a: number, b: number, kolor: string, e = 2.6) => {
      const X = p.x + ex * e
      const w = p.w + ew * e
      if (Math.max(X + w * b, q.x + q.w * b) < -BRZEG || Math.min(X + w * a, q.x + q.w * a) > W + BRZEG) return
      czworokat(X + w * a, p.y + e, X + w * b, p.y + e, q.x + q.w * b, q.y, q.x + q.w * a, q.y, kolor)
    }
    const paraPasow = (a: number, b: number, kolor: string) => {
      const e = 3.8
      const X = p.x + ex * e
      const w = p.w + ew * e
      ctx.fillStyle = kolor
      ctx.beginPath()
      for (const o of [-1, 1]) {
        ctx.moveTo(X + o * w * a, p.y + e)
        ctx.lineTo(X + o * w * b, p.y + e)
        ctx.lineTo(q.x + o * q.w * b, q.y)
        ctx.lineTo(q.x + o * q.w * a, q.y)
      }
      ctx.fill()
    }

    ctx.fillStyle = mgla(strefa.g[odcien]!, t)
    ctx.fillRect(-ZAPAS, q.y, W + 2 * ZAPAS, p.y - q.y + 0.9)
    if (strefa === STREFY.parking && i % 8 === 7 && n < 80) {
      pas(-3, -1.85, mgla('#aab0dc', t))
      pas(1.85, 3, mgla('#aab0dc', t))
    } else if (strefa === STREFY.plac && n < 60 && i % 4 === 3) pas(-9, 9, mgla('#453d74', t), 0.9)
    else if ((strefa === STREFY.osiedle || strefa === STREFY.park) && n < 50 && i % 4 === 3)
      for (const l of [-2.3, -1.5, 1.45, 2.2]) pas(l, l + 0.16, mgla('#4a9a68', t))

    // Krawężnik w pasy z obrysem i cieniem, potem jezdnia
    const kraweznik = mgla(ciemny ? '#d92b12' : '#fff6ea', t)
    if (p.y - q.y > 6) {
      // Blisko pasy są wielkie, więc malujemy tylko to, czego nie zakryje jezdnia
      pas(-1.18, -1.14, mgla(INK, t), 0.9)
      pas(1.14, 1.18, mgla(INK, t), 0.9)
      pas(-1.15, -0.99, kraweznik, 1.7)
      pas(0.99, 1.15, kraweznik, 1.7)
    } else {
      if (n < 70) pas(-1.18, 1.18, mgla(INK, t), 0.9)
      pas(-1.15, 1.15, kraweznik, 1.7)
    }
    if (n < 36) {
      pas(-1.15, -1.11, mgla(ciemny ? '#ff6a4c' : '#ffffff', t), 1.7)
      pas(1.11, 1.15, mgla(ciemny ? '#a51d0a' : '#c4b8d8', t), 1.7)
    }
    pas(-1, 1, mgla(strefa.r[odcien]!, t))
    if (i < 4 || i > N - 3) {
      for (let c = 0; c < 10; c++) pas(-1 + 0.2 * c, -0.8 + 0.2 * c, (c + i) % 2 ? '#fff' : INK)
    } else if (n < 95) {
      paraPasow(0.92, 0.956, mgla('#f4f1ff', t))
      if (!ciemny) {
        if (n < 22) for (const l of [-0.34, 0.34]) pas(l + 0.005, l + 0.03, '#8a6a2a')
        if (n < 70) paraPasow(0.322, 0.358, mgla('#ffc928', t))
      }
    }
  }

  /** Za wzniesieniem: tego miejsca jezdni nie widać. */
  const zaslonieta = (p: Rzut) => CL[p.n]! < H && p.y > CL[p.n]! + 3

  /** Dokłada do ścieżki wielokąt namalowany na jezdni; false, gdy kawałka nie widać. */
  const obrysuj = (pole: Punkt[], d: number) => {
    let pierwszy = true
    for (const [f, x] of pole) {
      const p = pt(Math.max(camD + 0.62, d + f), x)
      if (!p || zaslonieta(p)) return false
      if (pierwszy) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
      pierwszy = false
    }
    return true
  }
  const maluj = (pole: Punkt[], kolor: string, d = 0) => {
    ctx.beginPath()
    if (!obrysuj(pole, d)) return
    ctx.fillStyle = kolor
    ctx.fill()
  }

  function rysujAsfalt() {
    ctx.lineCap = ctx.lineJoin = 'round'
    for (let n = 38; n > 1; n--) {
      const d = base + n
      const widac = cl((39 - n) / 14)
      ctx.globalAlpha = widac
      for (const slad of asfalt[I_[n]!]!) {
        if ('pola' in slad) {
          if (!slad.drobne) for (const pole of slad.pola) maluj(pole, slad.c, d)
          else if (n < 20) {
            // Drobne plamki dalej są cieńsze niż piksel
            ctx.globalAlpha = cl((20 - n) / 4)
            ctx.fillStyle = slad.c
            ctx.beginPath()
            for (const pole of slad.pola) obrysuj(pole, d)
            ctx.fill()
            ctx.globalAlpha = widac
          }
          continue
        }
        ctx.beginPath()
        let s = 0
        for (const [f, x] of slad.linia) {
          const p = pt(d + f, x)
          if (!p || zaslonieta(p)) {
            s = 0
            break
          }
          s ||= p.s
          ctx.lineTo(p.x, p.y)
        }
        if (!s) continue
        ctx.strokeStyle = slad.c
        ctx.lineWidth = Math.max(0.6, slad.w * s)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }

  /** Zapisuje, gdzie tylne kółka trą o asfalt. */
  function zostawSlady({ k: wozki }: Scena, now: number) {
    for (const k of wozki) {
      let lista = slady.get(k.id)
      if (!lista) slady.set(k.id, (lista = []))
      while (lista.length && (lista[0]!.d < camD - 1 || lista.length > ODCISKOW)) lista.shift()
      const ogien = k.boost > 0 && k.top > 80
      const trze = (k.drift !== 0 || ogien) && k.hop <= 0 && k.air <= 0 && k.spin <= 0
      const ostatni = lista.at(-1)
      if (!trze) {
        if (ostatni) ostatni.koniec = true
        continue
      }
      // Kosz stoi w poślizgu bokiem, więc tył wychodzi na zewnątrz
      const d = k.d - 0.9
      if (d < camD || d > camD + 90) continue
      const x = k.x - k.lean * 0.09
      if (ostatni && !ostatni.koniec && d - ostatni.d < 0.7) continue
      if (ostatni && d - ostatni.d > 9) ostatni.koniec = true
      lista.push({ d, x, t: now, poziom: k.drift ? poziom(k.charge) : 0, ogien, koniec: false })
    }
  }

  /** Dwa ślady opon za każdym wózkiem: ciemna guma, a świeży kawałek żarzy się kolorem driftu. */
  function rysujSlady(now: number) {
    const kreska = (a: Odcisk, b: Odcisk, w: number) => {
      for (const e of [-0.15, 0.15]) {
        const p = pt(Math.max(a.d, camD + 0.8), a.x + e)
        const q = pt(b.d, b.x + e)
        if (!p || !q || q.y >= p.y || zaslonieta(p) || zaslonieta(q)) continue
        const wp = w * p.s
        const wq = w * q.s
        // Zakładka, żeby między kawałkami nie było szpar
        ctx.moveTo(p.x - wp, p.y + 0.25)
        ctx.lineTo(p.x + wp, p.y + 0.25)
        ctx.lineTo(q.x + wq, q.y)
        ctx.lineTo(q.x - wq, q.y)
      }
    }
    const pary = (lista: Odcisk[], fn: (a: Odcisk, b: Odcisk) => void) => {
      for (let j = 1; j < lista.length; j++) {
        const a = lista[j - 1]!
        const b = lista[j]!
        if (!a.koniec && b.d > camD + 1) fn(a, b)
      }
    }
    ctx.fillStyle = '#17132ecc'
    ctx.beginPath()
    for (const lista of slady.values()) pary(lista, (a, b) => kreska(a, b, 27))
    ctx.fill()
    for (const lista of slady.values())
      pary(lista, (a, b) => {
        const swieci = 1 - (now - b.t) / (b.ogien ? 900 : 420)
        if (swieci <= 0 || (!b.ogien && !b.poziom)) return
        for (const [w, kolor, al] of b.ogien
          ? ([
              [44, '#ff5a1f', 0.75],
              [17, '#ffe45c', 1],
            ] as const)
          : ([
              [40, SP[b.poziom]!, 0.45],
              [14, SP[b.poziom]!, 1],
            ] as const)) {
          ctx.globalAlpha = al * cl(swieci)
          ctx.fillStyle = kolor
          ctx.beginPath()
          kreska(a, b, w)
          ctx.fill()
        }
      })
    ctx.globalAlpha = 1
  }

  /** Smugi za kapslem i ochroną. Także z daleka mają kilka pikseli, żeby było widać, że coś leci. */
  function rysujSmugi({ shots }: Scena, now: number) {
    for (const s of shots) {
      const kapsel = s.kind === 'kapsel'
      const zmiana = calm ? 0 : Math.floor(now / 110) % 2
      const kawalek = (od: number, ile: number, w: number, al: number, kolor: string, bok = 0) => {
        const p = pt(Math.max(camD + 0.9, s.d - od), s.x + bok)
        const q = pt(s.d - ile, s.x + bok)
        if (!p || !q || q.n >= ZASIEG || zaslonieta(q) || s.d - ile <= camD + 0.9) return
        const wp = Math.max(w * p.s, w / 32) * (1 - od / (SMUGA + 2))
        const wq = Math.max(w * q.s, w / 32) * (1 - ile / (SMUGA + 2))
        const yp = p.y - 190 * p.s
        const yq = q.y - 190 * q.s
        ctx.globalAlpha = al
        czworokat(p.x - wp, yp + 0.5, p.x + wp, yp + 0.5, q.x + wq, yq, q.x - wq, yq, kolor)
      }
      for (let j = SMUGA / 3 - 1; j >= 0; j--) {
        const od = (j + 1) * 3
        const al = 1 - (od / (SMUGA + 3)) ** 2
        if (kapsel) {
          kawalek(od, j * 3, 230, al * 0.7, '#ff7a1f')
          kawalek(od, j * 3, 130, al, '#ffc928')
          kawalek(od, j * 3, 50, al, '#fff')
        } else
          for (const e of [-1, 1]) {
            const kolor = (e > 0) !== (zmiana > 0) ? '#ff3b30' : '#3d7bff'
            kawalek(od, j * 3, 170, al * 0.5, kolor, e * 0.12)
            kawalek(od, j * 3, 95, al, kolor, e * 0.12)
          }
      }
    }
    ctx.globalAlpha = 1
  }

  /** Plamy światła pod latarniami i odbicia w mokrym asfalcie. */
  function rysujSwiatla(now: number) {
    for (let n = 95; n > 1; n--) {
      const d = base + n
      for (const e of ozdoby[I_[n]!]!) {
        if (e.lampa) {
          const blizej = pt(d - 3.2, 0)
          const dalej = pt(d + 3.4, 0)
          const p = pt(d, e.lampa * 0.75)
          if (blizej && dalej && p && p.y < CL[p.n]! + 2) {
            const ry = Math.min(blizej.y - dalej.y, (p.y - dalej.y) * 2.5) / 2
            ctx.fillStyle = '#ffe282'
            for (const [r, al] of [
              [1, 0.075],
              [0.62, 0.1],
            ] as const) {
              ctx.globalAlpha = al * (1 - TF[n]!)
              ctx.beginPath()
              ctx.ellipse(p.x, p.y, 1080 * p.s * r, Math.max(1, ry * r), 0, 0, 7)
              ctx.fill()
            }
            ctx.globalAlpha = 1
          }
        }
        if (e.odbicie && n < 70) postaw(e, d, now, true)
      }
    }
  }

  function rysujPolaZrywu(now: number) {
    const okrazenie = Math.floor(camD / N)
    for (const [odcinek, x] of tor.PAD)
      for (const o of [odcinek + okrazenie * N, odcinek + (okrazenie + 1) * N]) {
        if (o < camD + 1 || o > camD + 95) continue
        const a = Math.max(o - 4, camD + 1.2)
        const b = o + 6
        if (b <= a) continue
        const w = 0.3
        const dlugosc = [a, (a + o) / 2, o, o + 3, b]
        const plyta = (e: number): Punkt[] => [
          ...dlugosc.map((d): Punkt => [d, x - e]),
          ...[...dlugosc].reverse().map((d): Punkt => [d, x + e]),
        ]
        maluj(plyta(w + 0.1), '#2fd3c930')
        maluj(plyta(w + 0.05), '#2fd3c955')
        maluj(plyta(w), INK)
        maluj(plyta(w - 0.03), '#1b2a7a')
        for (let j = 0; j < 3; j++) {
          const c = o - 3.4 + j * 3.1
          if (c < camD + 1.3) continue
          const strzalka = (tyl: number): Punkt[] => [
            [c + tyl, x - w * 0.82],
            [c + tyl + 1.4, x],
            [c + tyl, x + w * 0.82],
            [c + 1.3, x + w * 0.82],
            [c + 2.8, x],
            [c + 1.3, x - w * 0.82],
          ]
          // Błysk biegnie po strzałkach do przodu
          const blysk = calm || (((now / 110 - j * 2) % 6) + 6) % 6 < 2
          maluj(strzalka(0), blysk ? '#fff' : '#2fd3c9')
          if (!blysk) maluj(strzalka(0.8), '#8dfff2')
        }
      }
  }

  function postaw(e: Ozdoba, d: number, now: number, lustro = false) {
    const p = pt(d, e.x)
    if (!p) return
    // Kibice skaczą: każda grupka ma dwie pozy
    const poza = e.co !== 'kibice' ? e.v : e.v * 2 + (calm ? e.v % 2 : Math.floor(now / 210 + e.v * 0.5) % 2)
    const obraz = rzeczy[e.co][poza]!
    const k = p.s * e.u
    const w = obraz.w * k
    const h = obraz.h * k
    const lewy = p.x - w / 2
    if (lewy > W + 20 || lewy + w < -20 || k > 4) return
    const al = cl((ZASIEG - p.n) / 30) * (e.x ? 1 : cl((p.n - 1) / 2))
    if (al <= 0) return
    const granica = CL[p.n]! + 1
    const gora = p.y + 16 * k - h
    // Całe za wzniesieniem
    if (gora >= granica || (lustro && p.y > granica + 1)) return
    const c = obraz.plotno()
    ctx.globalAlpha = lustro ? al * 0.3 : al
    if (lustro) {
      ctx.save()
      ctx.translate(0, p.y)
      ctx.scale(1, -0.8)
      ctx.drawImage(c, 0, 0, c.width, c.height - 16 * obraz.o, lewy, -h + 16 * k, w, h - 16 * k)
      ctx.restore()
    } else if (p.y > granica) {
      const f = Math.min(1, (granica - gora) / h)
      ctx.drawImage(c, 0, 0, c.width, c.height * f, lewy, gora, w, h * f)
    } else ctx.drawImage(c, lewy, gora, w, h)
    ctx.globalAlpha = 1
  }

  function rysujPlot(bok: number, d: number, n: number, krok: number) {
    const i = I_[n]!
    const plot = ploty[bok]![i]
    if (!plot) return
    const x = bok ? 1.78 : -1.78
    const a = pt(d, x)
    const b = pt(d + krok + 0.12, x)
    if (!a || !b) return
    if ((a.x < -BRZEG && b.x < -BRZEG) || (a.x > W + BRZEG && b.x > W + BRZEG)) return
    const t = TF[n]!
    const o = Math.floor(i / PAS) % 2
    const granica = CL[n]! + 1
    const goraA = a.y - plot.h * a.s
    const goraB = b.y - plot.h * b.s
    if (goraA > granica && goraB > granica) return
    const dolA = Math.min(a.y, granica)
    const dolB = Math.min(b.y, granica)
    // Poziomy pas płotu między ułamkami wysokości
    const listwa = (od: number, dokad: number, kolor: string) =>
      czworokat(a.x, mix(a.y, goraA, od), a.x, mix(a.y, goraA, dokad), b.x, mix(b.y, goraB, dokad), b.x, mix(b.y, goraB, od), kolor)
    czworokat(a.x, dolA, a.x, goraA, b.x, goraB, b.x, dolB, mgla(plot.kolor[o]!, t))
    if (n < 48) {
      const cienA = Math.min(dolA, mix(a.y, goraA, 0.32))
      const cienB = Math.min(dolB, mix(b.y, goraB, 0.32))
      czworokat(a.x, dolA, a.x, cienA, b.x, cienB, b.x, dolB, mgla(plot.dol[o]!, t))
      if (n < 34) czworokat(a.x, goraA, a.x, goraA - 16 * a.s, b.x, goraB - 16 * b.s, b.x, goraB, mgla(INK, t))
    }
    if (plot === PLOTY.deski && n < 60) listwa(0.78, 0.7, mgla('#643c28', t))
    if (plot === PLOTY.zywoplot && n < 90) listwa(1, 0.8, mgla('#58c078', t))
    if (plot === PLOTY.neon) {
      const kolor = o ? '#ff3d8b' : '#2fd3c9'
      czworokat(a.x, goraA - 40 * a.s, a.x, goraA + 75 * a.s, b.x, goraB + 75 * b.s, b.x, goraB - 40 * b.s, kolor + '44')
      czworokat(a.x, goraA, a.x, goraA + 32 * a.s, b.x, goraB + 32 * b.s, b.x, goraB, kolor)
    }
    if (plot === PLOTY.zarowki && n < 90) rysujZarowki(a, d + krok, x, i, krok, goraA, t)
  }

  /** Słupek co cztery odcinki, a między słupkami zwisający kabel z żarówkami. */
  function rysujZarowki(a: Rzut, d2: number, x: number, i: number, krok: number, goraPlotu: number, t: number) {
    const b = pt(d2, x)
    if (!b) return
    const kabel = (p: Rzut, j: number) => p.y - 760 * p.s + Math.sin(((j % 4) / 4) * Math.PI) * 150 * p.s
    const { s } = a
    if (i % 4 === 0) {
      ctx.fillStyle = mgla(INK, t)
      ctx.fillRect(a.x - 22 * s, a.y - 760 * s, 44 * s, goraPlotu - a.y + 760 * s)
    }
    const y = kabel(a, i)
    ctx.strokeStyle = mgla(INK, t)
    ctx.lineWidth = Math.max(1, 10 * s)
    ctx.beginPath()
    ctx.moveTo(a.x, y)
    ctx.lineTo(b.x, kabel(b, i + krok))
    ctx.stroke()
    const kolor = ZAROWKI[i % 4]!
    for (const [r, c] of [
      [75 * s, kolor + '44'],
      [Math.max(1, 34 * s), kolor],
    ] as const) {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(a.x, y + 20 * s, r, 0, 7)
      ctx.fill()
    }
  }

  /** Kawałek garażu podziemnego: strop z lampami i dwie ściany ze słupami. */
  function rysujGaraz(d: number, n: number, krok: number) {
    const a0 = n < 2 ? null : pt(d, -SCIANA)
    const b0 = pt(d + krok + 0.15, -SCIANA)
    const a1 = pt(d, SCIANA)
    const b1 = pt(d + krok + 0.15, SCIANA)
    if (!a0 || !b0 || !a1 || !b1) return
    const i = I_[n]!
    const t = TF[n]! * 0.6
    const stropA = a0.y - STROP * a0.s
    const stropB = b0.y - STROP * b0.s
    const o = Math.floor(i / PAS) % 2
    const granica = CL[n]! + 1
    if (Math.max(stropA, stropB) > -ZAPAS)
      czworokat(a0.x - 2, stropA, a1.x + 2, stropA, b1.x + 2, stropB, b0.x - 2, stropB, mgla(o ? '#332c62' : '#2d2758', t))
    const slup = i % 8 < 2
    for (const [a, b, prawa] of [
      [a0, b0, false],
      [a1, b1, true],
    ] as const) {
      if (Math.max(a.x, b.x) < -BRZEG || Math.min(a.x, b.x) > W + BRZEG) continue
      const dolA = Math.min(a.y, granica)
      const dolB = Math.min(b.y, granica)
      const pasA = Math.min(dolA, mix(a.y, stropA, 0.24))
      const pasB = Math.min(dolB, mix(b.y, stropB, 0.24))
      const e = prawa ? 3 : -3
      const kolor = slup ? (prawa ? '#8d84c4' : '#766eae') : prawa ? '#6a62a0' : '#575088'
      czworokat(a.x + e, dolA, a.x, stropA - 1, b.x, stropB - 1, b.x + e, dolB, mgla(kolor, t))
      czworokat(a.x, dolA, a.x, pasA, b.x, pasB, b.x, dolB, mgla(o ? '#ffc928' : '#2b2444', t))
    }
    if (i % 8 < 4 || i % 8 === 7) return
    for (const x of [-0.55, 0.55]) {
      const p = pt(d, x)
      const q = pt(d + krok, x)
      if (!p || !q) continue
      const yp = p.y - STROP * p.s
      const yq = q.y - STROP * q.s
      for (const [w, kolor] of [
        [190, '#9fe8ff55'],
        [80, '#e9fbff'],
      ] as const)
        czworokat(p.x - w * p.s, yp, p.x + w * p.s, yp, q.x + w * q.s, yq, q.x - w * q.s, yq, kolor)
    }
  }

  /** Fasada z wjazdem do garażu. */
  function rysujWjazd(d: number, n: number) {
    const a = pt(d, -SCIANA)
    const b = pt(d, SCIANA)
    if (!a || !b || a.s > 1) return
    const { s } = a
    const granica = CL[n]! + 1
    const gora = a.y - 3500 * s
    if (gora > granica) return
    const strop = a.y - STROP * s
    const bok = 5200 * s
    const dol = Math.min(a.y, granica)
    const pole = (x1: number, y1: number, x2: number, y2: number, kolor: string) => {
      if (y2 <= y1) return
      ctx.fillStyle = mgla(kolor, TF[n]!)
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1)
    }
    pole(a.x - bok, gora, a.x, dol, '#6a62a0')
    pole(b.x, gora, b.x + bok, dol, '#5a538e')
    pole(a.x - 1, gora, b.x + 1, Math.min(strop, granica), '#6a62a0')
    pole(a.x - bok, gora, b.x + bok, gora + 150 * s, '#8d84c4')
    pole(a.x - bok, gora - 40 * s, b.x + bok, gora, INK)
    // Żółto-czarna rama wjazdu
    const w = 130 * s
    pole(a.x - w, strop - w, a.x, dol, '#ffc928')
    pole(b.x, strop - w, b.x + w, dol, '#ffc928')
    pole(a.x - w, strop - w, b.x + w, strop, '#ffc928')
    for (let i = 0; i < 9; i++) {
      const x = mix(a.x, b.x, i / 9)
      pole(x, strop - w, x + (b.x - a.x) / 18, strop, INK)
    }
    for (let i = 0; i < 6; i++) {
      const y = mix(a.y, strop, i / 6)
      const y1 = y - (a.y - strop) / 12
      const y2 = Math.min(y, granica)
      pole(a.x - w, y1, a.x, y2, INK)
      pole(b.x, y1, b.x + w, y2, INK)
    }
    const k = s * 6.8
    ctx.drawImage(
      tabliczka.plotno(),
      (a.x + b.x - tabliczka.w * k) / 2,
      strop - w + 60 * s - (tabliczka.h - 28) * k,
      tabliczka.w * k,
      tabliczka.h * k,
    )
  }

  /** Rysunek wektorowy stojący na drodze. Tuż przed kamerą znika, żeby nie zasłaniać gracza. */
  function rysujRzecz(r: Stoi, dGracza: number) {
    const p = pt(r.d, r.x)
    if (!p) return
    const al = cl((ZASIEG - p.n) / 18) * cl((r.d - dGracza + 2.3) / 0.5)
    if (al <= 0 || p.x < -W * 0.6 || p.x > W * 1.6) return
    const granica = CL[p.n]! + 1
    if (p.y - 900 * p.s > granica) return
    ctx.save()
    if (p.y > granica) {
      ctx.beginPath()
      ctx.rect(-ZAPAS, -ZAPAS, W + 2 * ZAPAS, granica + ZAPAS)
      ctx.clip()
    }
    ctx.translate(p.x, p.y)
    ctx.scale(p.s * r.u, p.s * r.u)
    ctx.globalAlpha = al
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.strokeStyle = INK
    ctx.lineWidth = 4
    r.rysuj()
    ctx.restore()
  }

  /** Wózki i przedmioty przed kamerą, od najdalszego. */
  function coStoi(scena: Scena, now: number): Stoi[] {
    const lista: Stoi[] = []
    const dodaj = (d: number, x: number, u: number, rysuj: () => void) => {
      if (d > camD + 0.6 && d < camD + ZASIEG) lista.push({ d, x, u, rysuj })
    }
    // Torby i pola wracają co okrążenie
    const najblizej = (d: number) => camD + wrap(d - camD)
    for (const b of scena.box) if (b.off <= 0) dodaj(najblizej(b.d), b.x, 4.2, () => rysunki.crate(now))
    for (const m of scena.mud) dodaj(m.d, m.x, 4.2, () => rysunki.mud())
    for (const s of scena.shots) dodaj(s.d, s.x, 4.2, () => (s.kind === 'kapsel' ? rysunki.cap(now) : rysunki.guard(now)))
    for (const k of scena.k) dodaj(k.d - 0.01, k.x, 4.5, () => rysunki.kart(k, now, scena))
    return lista.sort((a, b) => b.d - a.d)
  }

  function rysujPobocza(scena: Scena, now: number) {
    const lista = coStoi(scena, now)
    let j = 0
    for (let n = ZASIEG - 1; n >= 0; n--) {
      const d = base + n
      const i = I_[n]!
      if (n) {
        const krok = n > 72 ? 4 : n > 30 ? 2 : 1
        if (i % krok === 0) {
          if (i >= wjazd && i < wyjazd) rysujGaraz(d, n, krok)
          else {
            rysujPlot(0, d, n, krok)
            rysujPlot(1, d, n, krok)
          }
        }
        if (wyjazd && i === wjazd) rysujWjazd(d, n)
        for (const e of ozdoby[i]!) postaw(e, d, now)
      }
      while (j < lista.length && lista[j]!.d >= d) rysujRzecz(lista[j++]!, scena.me.d)
    }
  }

  function rysujNakladki({ bits, flash, warnTill }: Scena, now: number) {
    ctx.lineCap = 'round'
    for (const b of bits) {
      ctx.globalAlpha = cl(b.life * 3)
      ctx.strokeStyle = b.c
      ctx.lineWidth = b.s
      ctx.beginPath()
      ctx.moveTo(b.x, b.y)
      ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    if (zryw > 0.05 && !calm) {
      // Pęd: białe kreski od brzegów
      ctx.fillStyle = `rgba(255,255,255,${0.6 * zryw})`
      ctx.beginPath()
      const r = Math.hypot(W, H) * 0.54
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.283 + Math.random() * 0.28
        const blisko = r * mix(0.6, 0.84, Math.random())
        const w = mix(0.006, 0.016, Math.random())
        const punkt = (kat: number, q: number) => [cx + Math.cos(kat) * q, H * 0.52 + Math.sin(kat) * q] as const
        ctx.moveTo(...punkt(a, blisko))
        ctx.lineTo(...punkt(a - w, r))
        ctx.lineTo(...punkt(a + w, r))
      }
      ctx.fill()
    }
    if (now < warnTill) {
      ctx.fillStyle = `rgba(217,43,18,${0.18 + (calm ? 0 : 0.14 * Math.sin(now / 60))})`
      ctx.fillRect(-ZAPAS, H * 0.86, W + 2 * ZAPAS, H)
    }
    if (flash > 0.02 && !calm) {
      ctx.fillStyle = `rgba(255,255,255,${flash})`
      ctx.fillRect(-ZAPAS, -ZAPAS, W + 2 * ZAPAS, H + 2 * ZAPAS)
    }
  }

  function draw(scena: Scena, now: number) {
    ctx.setTransform(D, 0, 0, D, 0, 0)
    ctx.globalAlpha = 1
    if (!calm) {
      const { shake, me } = scena
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
      ctx.translate(W / 2, H)
      const cel = me.lean * (me.drift && me.spin <= 0 ? 0.046 : 0.022)
      przechyl += (cel - przechyl) * (1 - 0.88 ** cl(((now - poprzednio) / 1000) * 60, 0, 6))
      ctx.rotate(-przechyl)
      ctx.translate(-W / 2, -H)
    }
    ustawKamere(scena, now)
    rysujNiebo(scena.me.d)
    rysujDroge()
    rysujAsfalt()
    rysujSwiatla(now)
    rysujPolaZrywu(now)
    zostawSlady(scena, now)
    rysujSlady(now)
    rysujSmugi(scena, now)
    rysujPobocza(scena, now)
    rysujNakladki(scena, now)
    dorysuj()
  }

  return { kamera, fit, draw, pt }
}

/** Tyle odcisków opon pamiętamy na wózek i tyle odcinków ma smuga za strzałem. */
const ODCISKOW = 90
const SMUGA = 18

/** Miejsce, w którym kółka tarły o asfalt. */
interface Odcisk {
  d: number
  x: number
  t: number
  poziom: number
  ogien: boolean
  /** Tu ślad się urywa. */
  koniec: boolean
}

/** Wózek albo przedmiot na drodze: miejsce, wielkość i rysunek. */
interface Stoi {
  d: number
  x: number
  u: number
  rysuj(): void
}
