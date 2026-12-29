// Cała walka bez rysowania i bez zegara: jeden krok to 1/60 s. Ten sam kod policzy walkę na telefonie i na serwerze.

export type Akcja = 'cios' | 'doskok' | 'odskok' | 'podbicie' | 'super' | 'odbicie'
export interface Wejscie {
  akcja?: Akcja | null
  /** Przycisk bloku jest wciśnięty. */
  trzyma?: boolean
}

export type Stan =
  | 'stoi' | 'blok' | 'cios' | 'doskok' | 'odskok' | 'podbicie' | 'powietrze' | 'super'
  | 'oberwal' | 'zgluszony' | 'leci' | 'lezy' | 'zlapany' | 'odbicie'

export interface Wojownik {
  x: number
  /** Wysokość nad ziemią. */
  y: number
  vx: number
  vy: number
  hp: number
  /** Superatak: od 0 do 100. */
  pasek: number
  st: Stan
  /** Kroki w tym stanie. */
  t: number
  /** Który to cios serii. */
  n: number
  trafil: boolean
  /** Ile kroków temu mój cios doszedł. */
  odTrafienia: number
  /** Ciosy z rzędu stuknięte w rytm. */
  rytm: number
  stun: number
  /** Ile ciosów z rzędu właśnie przyjmuje. */
  seria: number
  serieDmg: number
  nietyk: number
  trzymaOd: number
  /** Przerwa, zanim kolejny blok może znów być kontrą. */
  kontraZa: number
  kontra: boolean
  odbity: boolean
  /** Wybity już w tej serii. Drugi raz spada poza zasięgiem, więc serii bez końca nie ma. */
  podbity: boolean
  bufor: Akcja | null
  buforT: number
  /** Mnożnik zadawanych obrażeń. Lider wieczoru bije trochę słabiej. */
  moc: number
  /** Ile razy w tej walce może jeszcze wyrwać się z serii. */
  odbicia: number
}

export interface Zdarzenie {
  typ: 'trafienie' | 'blok' | 'kontra' | 'przelamanie' | 'sciana' | 'ziemia' | 'super' | 'superhit' | 'ruch' | 'idealnie' | 'ko' | 'pelny' | 'koniec' | 'odbicie'
  /** Kto to zrobił. */
  kto: 0 | 1
  x: number
  y: number
  sila: number
  co?: Akcja | 'powietrze'
  n?: number
  /** Trafiony w trakcie własnego ataku. */
  przylapany?: boolean
}

export interface Walka {
  w: [Wojownik, Wojownik]
  /** Kroki do końca czasu. */
  czas: number
  /** Zatrzymanie po ciosie i wstęp do superataku. */
  stop: number
  kino: number
  kinoKto: 0 | 1
  koniec: boolean
  /** Remis to -1. */
  wygral: -1 | 0 | 1
  /** Kroki od rozstrzygnięcia. */
  po: number
  ev: Zdarzenie[]
}

export const SCIANA = 235
/** Tyle kroków od położenia palca blok jest kontrą. */
export const KONTRA = 11
export const BLISKO = 134
export const KINO = 62
/** Superatak odpalony później nie zdążyłby się skończyć przed następną rundą. */
export const ZA_POZNO = 140
/** Tyle ciosów z rzędu wchodzi bez superataku. */
export const NAJDLUZSZA = 8
const GRAWITACJA = 0.62
/** Dobrane tak, żeby w 9 s często ktoś padł. */
const SILA = 2.1

export interface Ruch {
  start: number
  akt: number
  po: number
  zasieg: number
  dmg: number
  stun: number
  odrzut: number
  stop: number
}
export const CIOSY: Ruch[] = [
  { start: 4, akt: 3, po: 11, zasieg: 180, dmg: 4, stun: 22, odrzut: 2.4, stop: 6 },
  { start: 5, akt: 3, po: 12, zasieg: 186, dmg: 4, stun: 23, odrzut: 2.4, stop: 6 },
  { start: 6, akt: 3, po: 14, zasieg: 194, dmg: 6, stun: 27, odrzut: 3, stop: 8 },
  { start: 11, akt: 4, po: 22, zasieg: 204, dmg: 9, stun: 30, odrzut: 11, stop: 14 },
]
export const POWIETRZE: Ruch[] = [
  { start: 4, akt: 3, po: 12, zasieg: 222, dmg: 4, stun: 30, odrzut: 0.6, stop: 6 },
  { start: 4, akt: 3, po: 12, zasieg: 222, dmg: 4, stun: 30, odrzut: 0.6, stop: 6 },
  { start: 9, akt: 3, po: 16, zasieg: 232, dmg: 9, stun: 30, odrzut: 3, stop: 14 },
]
export const DOSKOK: Ruch = { start: 10, akt: 13, po: 17, zasieg: 152, dmg: 8, stun: 27, odrzut: 5, stop: 10 }
export const PODBICIE: Ruch = { start: 8, akt: 4, po: 25, zasieg: 180, dmg: 7, stun: 40, odrzut: 0.8, stop: 11 }
export const ODSKOK = { ruch: 17, po: 4, nietyk: 12 }
/** Kroki superataku, w których wchodzą kolejne ciosy. Ostatni kończy. */
export const SUPER_CIOSY = [8, 14, 20, 26, 32, 38, 44, 74]
export const SUPER_KROKI = 104

const ogranicz = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const wojownik = (x: number): Wojownik => ({
  x, y: 0, vx: 0, vy: 0, hp: 100, pasek: 0, st: 'stoi', t: 0, n: 0, trafil: false, odTrafienia: 99, rytm: 0, stun: 0,
  seria: 0, serieDmg: 0, nietyk: 0, trzymaOd: 0, kontraZa: 0, kontra: false, odbity: false, podbity: false, bufor: null, buforT: 0, moc: 1, odbicia: 1,
})

export const nowaWalka = (kroki: number): Walka => ({
  w: [wojownik(-105), wojownik(105)],
  czas: kroki,
  stop: 0, kino: 0, kinoKto: 0, koniec: false, wygral: -1, po: 0, ev: [],
})

const zwrot = (i: number) => (i ? -1 : 1)
const wBiegu = (st: Stan) => st === 'oberwal' || st === 'zgluszony' || st === 'leci' || st === 'lezy' || st === 'zlapany'
export const ruchTeraz = (w: Wojownik): Ruch | null =>
  w.st === 'cios' ? CIOSY[w.n]! : w.st === 'powietrze' ? POWIETRZE[w.n]! : w.st === 'doskok' ? DOSKOK : w.st === 'podbicie' ? PODBICIE : null

function wejdz(w: Wojownik, st: Stan, n = 0) {
  w.st = st
  w.t = 0
  w.n = n
  w.trafil = false
}

function zacznij(s: Walka, i: 0 | 1, akcja: Akcja) {
  const w = s.w[i]
  const o = s.w[1 - i]!
  w.bufor = null
  if (akcja === 'super') {
    if (w.pasek < 100 || s.czas < ZA_POZNO) return
    w.pasek = 0
    wejdz(w, 'super')
    w.vx = 0
    s.kino = KINO
    s.kinoKto = i
    w.nietyk = 30
    s.ev.push({ typ: 'super', kto: i, x: w.x, y: 60, sila: 1 })
    return
  }
  if (akcja === 'odbicie') {
    w.odbicia--
    wejdz(w, 'odbicie')
    w.stun = 0
    w.vx = w.vy = 0
    w.nietyk = 44
    s.stop = 14
    s.ev.push({ typ: 'odbicie', kto: i, x: w.x, y: w.y + 60, sila: 1 })
    if (o.st === 'lezy' || o.st === 'super') return
    wejdz(o, 'leci', 1)
    o.odbity = false
    o.vy = 8
    o.vx = zwrot(i) * 8.5
    return
  }
  // Rywal w powietrzu po podbiciu: doskakujemy do niego i bijemy dalej
  const wGorze = o.st === 'leci' && !o.n && o.y > 25 && Math.abs(o.x - w.x) < 240 && (w.st === 'podbicie' || w.st === 'powietrze' || w.st === 'stoi')
  if (akcja === 'doskok' && wGorze) {
    // Mocny w powietrzu wbija w ziemię
    wejdz(w, 'powietrze', 2)
  } else if (akcja === 'doskok' && w.st === 'cios' && w.trafil) {
    // Mocny po ciosach kończy serię wielką pięścią
    if (w.odTrafienia > 1 && w.odTrafienia <= 14) w.rytm++
    wejdz(w, 'cios', 3)
  } else if (akcja === 'cios') {
    if (wGorze && !(w.st === 'powietrze' && w.n >= 2)) wejdz(w, 'powietrze', w.st === 'powietrze' ? w.n + 1 : 0)
    else if (w.st === 'cios' && w.trafil && w.n < 3) {
      const dalej = w.n + 1
      if (w.odTrafienia > 1 && w.odTrafienia <= 14) w.rytm++
      wejdz(w, 'cios', dalej)
    } else {
      w.rytm = 0
      wejdz(w, 'cios', 0)
    }
  } else wejdz(w, akcja)
  if (akcja === 'odskok') w.nietyk = ODSKOK.nietyk
  s.ev.push({ typ: 'ruch', kto: i, x: w.x, y: w.y + 60, sila: 0, co: w.st === 'powietrze' || w.st === 'cios' ? w.st : akcja, n: w.n })
}

/** Czy z obecnego stanu można od razu zrobić ten ruch. */
export function mozna(w: Wojownik, akcja: Akcja): boolean {
  if (akcja === 'odbicie') return w.odbicia > 0 && w.hp > 0 && w.seria >= 2 && (w.st === 'oberwal' || w.st === 'leci')
  if (w.st === 'stoi' || w.st === 'blok') return w.stun <= 0
  if (!w.trafil) return false
  // Trafiony cios można płynnie przerwać następnym
  if (w.st === 'cios') return akcja !== 'odskok' && (w.n < 3 || akcja === 'super')
  if (w.st === 'podbicie') return akcja !== 'odskok' && akcja !== 'podbicie'
  if (w.st === 'powietrze') return (akcja === 'cios' || akcja === 'doskok') && w.n < 2
  if (w.st === 'doskok') return akcja === 'cios' || akcja === 'podbicie' || akcja === 'super'
  return false
}

function dajPasek(s: Walka, i: 0 | 1, ile: number) {
  const w = s.w[i]
  const bylo = w.pasek
  w.pasek = Math.min(100, w.pasek + ile)
  if (bylo < 100 && w.pasek >= 100) s.ev.push({ typ: 'pelny', kto: i, x: w.x, y: 60, sila: 1 })
}

function rani(s: Walka, i: 0 | 1, dmg: number, minimum = 0.4) {
  const w = s.w[i]
  const o = s.w[1 - i]!
  const ile = dmg * SILA * w.moc * Math.max(minimum, 0.93 ** o.seria)
  o.hp = Math.max(0, o.hp - ile)
  o.seria++
  o.serieDmg += ile
  dajPasek(s, i, ile * 1.5)
  dajPasek(s, (1 - i) as 0 | 1, ile * 1.05)
  w.odTrafienia = 0
  return ile
}

function nokaut(s: Walka, i: 0 | 1) {
  const o = s.w[1 - i]!
  if (o.hp > 0 || s.koniec) return
  s.koniec = true
  s.wygral = i
  s.stop = 14
  wejdz(o, 'leci')
  o.vy = 11
  o.vx = zwrot(i) * 6.5
  s.ev.push({ typ: 'ko', kto: i, x: o.x, y: o.y + 60, sila: 1 })
}

function trafia(s: Walka, i: 0 | 1, ruch: Ruch) {
  const w = s.w[i]
  const o = s.w[1 - i]!
  const j = (1 - i) as 0 | 1
  const co = w.st as Akcja | 'powietrze'
  const x = (w.x + o.x * 1.6) / 2.6
  const y = Math.max(w.y, o.y) + 62
  w.trafil = true
  const blokuje = o.st === 'blok'

  if (blokuje && o.kontra && o.trzymaOd <= KONTRA) {
    wejdz(w, 'zgluszony')
    w.stun = 46
    w.vx = -zwrot(i) * 4
    o.stun = 0
    wejdz(o, 'stoi')
    s.stop = 16
    dajPasek(s, j, 20)
    s.ev.push({ typ: 'kontra', kto: j, x, y, sila: 1 })
    return
  }
  if (blokuje && co === 'doskok') {
    wejdz(o, 'zgluszony')
    o.stun = 54
    o.vx = zwrot(i) * 3
    s.stop = 14
    rani(s, i, 5)
    s.ev.push({ typ: 'przelamanie', kto: i, x, y, sila: 1, co })
    return nokaut(s, i)
  }
  if (blokuje) {
    o.hp = Math.max(1, o.hp - ruch.dmg * 0.12)
    o.stun = 11
    o.vx = zwrot(i) * (2 + ruch.odrzut * 0.35)
    w.vx = -zwrot(i) * 2.2
    s.stop = 4
    dajPasek(s, i, 2)
    dajPasek(s, j, 4)
    s.ev.push({ typ: 'blok', kto: j, x, y, sila: ruch.dmg / 9, co, n: w.n })
    return
  }

  const przylapany = o.st === 'cios' || o.st === 'doskok' || o.st === 'podbicie'
  let dmg = ruch.dmg * (przylapany ? 1.25 : 1)
  const idealnie = co === 'cios' && w.n === 3 && w.rytm >= 2
  if (idealnie) dmg *= 1.5
  const wLocie = o.st === 'leci' || o.y > 4
  s.stop = ruch.stop + (przylapany ? 4 : 0) + (idealnie ? 6 : 0)
  rani(s, i, dmg)
  o.vx = zwrot(i) * ruch.odrzut
  if (co === 'podbicie') {
    wejdz(o, 'leci', o.podbity ? 1 : 0)
    o.vy = o.podbity ? 8 : 13.6
    o.podbity = true
    o.odbity = false
  } else if (co === 'powietrze') {
    // Wbity w ziemię odbija się jeszcze raz, ale w powietrzu już go nie złapiesz
    wejdz(o, 'leci', w.n === 2 ? 1 : 0)
    o.vy = w.n === 2 ? -19 : 6.2
  } else if (co === 'cios' && w.n === 3) {
    wejdz(o, 'leci', 1)
    o.vy = 6.6
    o.odbity = false
  } else if (wLocie) {
    wejdz(o, 'leci', 1)
    o.vy = 5
  } else {
    wejdz(o, 'oberwal')
    o.stun = ruch.stun + (przylapany ? 8 : 0)
  }
  // Ósme trafienie zawsze przewraca, żeby rywal odzyskał głos
  if (o.seria >= NAJDLUZSZA && !(o.st === 'leci' && o.n)) {
    wejdz(o, 'leci', 1)
    o.vy = 6
    o.vx = zwrot(i) * 7
  }
  s.ev.push({ typ: 'trafienie', kto: i, x, y, sila: Math.min(1, dmg / 10), co, n: w.n, przylapany })
  if (idealnie) s.ev.push({ typ: 'idealnie', kto: i, x, y, sila: 1 })
  nokaut(s, i)
}

function superatak(s: Walka, i: 0 | 1) {
  const w = s.w[i]
  const o = s.w[1 - i]!
  const j = (1 - i) as 0 | 1
  if (w.t === 5) {
    const ucieka = o.nietyk > 0 || Math.abs(o.x - w.x) > 330
    if (ucieka) {
      w.x += zwrot(i) * 60
      w.stun = 40
      wejdz(w, 'zgluszony')
      return
    }
    if (o.st === 'blok') {
      rani(s, i, 7)
      o.stun = 24
      o.vx = zwrot(i) * 9
      w.stun = 26
      wejdz(w, 'oberwal')
      s.stop = 12
      s.ev.push({ typ: 'blok', kto: j, x: o.x, y: 62, sila: 1, co: 'super' })
      return nokaut(s, i)
    }
    wejdz(o, 'zlapany')
    o.vx = o.vy = 0
  }
  if (o.st === 'zlapany') {
    o.y += (26 - o.y) * 0.2
    const nr = SUPER_CIOSY.indexOf(w.t)
    if (nr >= 0) {
      const ostatni = nr === SUPER_CIOSY.length - 1
      rani(s, i, ostatni ? 10.5 : 2.1, 0.7)
      s.stop = ostatni ? 20 : 2
      s.ev.push({ typ: 'superhit', kto: i, x: o.x, y: o.y + 60, sila: ostatni ? 1 : 0.4, n: nr })
      if (ostatni) {
        wejdz(o, 'leci', 1)
        o.odbity = true
        o.vy = 9
        o.vx = zwrot(i) * 7
        nokaut(s, i)
      } else o.hp = Math.max(1, o.hp)
    }
  }
  if (w.t > SUPER_KROKI) wejdz(w, 'stoi')
}

function rusz(s: Walka, i: 0 | 1, wej: Wejscie) {
  const w = s.w[i]
  const o = s.w[1 - i]!
  const z = zwrot(i)
  w.t++
  w.odTrafienia++
  w.nietyk = Math.max(0, w.nietyk - 1)
  w.kontraZa = Math.max(0, w.kontraZa - 1)
  if (w.stun > 0) w.stun--

  // Blok zaczyna się z położeniem palca, więc kontra nie czeka na nic
  if (wej.trzyma && !s.koniec) {
    if (!w.trzymaOd) {
      w.kontra = !w.kontraZa
      w.kontraZa = 30
    }
    w.trzymaOd++
    if (w.st === 'stoi') wejdz(w, 'blok')
  } else {
    w.trzymaOd = 0
    if (w.st === 'blok' && w.stun <= 0) wejdz(w, 'stoi')
  }

  if (w.bufor && --w.buforT <= 0) w.bufor = null
  if (w.bufor && !s.koniec && mozna(w, w.bufor)) zacznij(s, i, w.bufor)

  const ruch = ruchTeraz(w)
  if (ruch) {
    if (w.st === 'doskok' && !w.trafil && w.t > ruch.start && w.t <= ruch.start + ruch.akt) {
      const daleko = Math.abs(o.x - w.x) - 122
      w.vx = z * ogranicz(daleko, 0, 21)
    } else if (w.st === 'cios' && w.t <= ruch.start) w.vx = z * (Math.abs(o.x - w.x) > BLISKO ? 3.4 : 0.6)
    if (w.st === 'powietrze') {
      w.vy = 0
      w.y += (Math.max(12, o.y - 6) - w.y) * 0.34
      w.x += (o.x - z * 118 - w.x) * 0.3
      w.vx = 0
    }
    const teraz = w.t > ruch.start && w.t <= ruch.start + ruch.akt
    const wysoko = Math.abs(o.y - w.y) < (w.st === 'cios' ? 85 : 130)
    if (teraz && !w.trafil && !o.nietyk && !(o.st === 'leci' && o.n) && o.st !== 'lezy' && o.st !== 'zlapany' && wysoko && Math.abs(o.x - w.x) < ruch.zasieg) trafia(s, i, ruch)
    else if (w.t > ruch.start + ruch.akt + ruch.po + (w.trafil ? 0 : 5)) wejdz(w, 'stoi')
  } else if (w.st === 'super') superatak(s, i)
  else if (w.st === 'odskok') {
    if (w.t < ODSKOK.ruch) w.vx = -z * 8.6 * (1 - w.t / ODSKOK.ruch / 1.6)
    if (w.t > ODSKOK.ruch + ODSKOK.po) wejdz(w, 'stoi')
  } else if (w.st === 'odbicie') {
    if (w.t > 26 && w.y <= 0) wejdz(w, 'stoi')
  } else if ((w.st === 'oberwal' || w.st === 'zgluszony') && w.stun <= 0) wejdz(w, 'stoi')
  else if (w.st === 'leci' && w.y <= 0 && w.t > 2) {
    s.ev.push({ typ: 'ziemia', kto: i, x: w.x, y: 0, sila: ogranicz(-w.vy / 18, 0.2, 1) })
    if (w.vy < -15) {
      // Mocne wbicie w ziemię: jeszcze jedno odbicie
      w.vy = 6
      w.y = 1
      w.t = 0
      w.vx *= 0.6
    } else {
      w.y = 0
      w.vy = 0
      wejdz(w, 'lezy')
      w.nietyk = 58
    }
  } else if (w.st === 'lezy' && w.t > 36 && w.hp > 0) wejdz(w, 'stoi')

  if (!wBiegu(w.st)) {
    w.seria = 0
    w.serieDmg = 0
    w.podbity = false
  }
  if (w.st === 'stoi' && w.y <= 0 && !s.koniec) {
    const luka = Math.abs(o.x - w.x)
    w.vx = o.st !== 'lezy' && luka > BLISKO + 6 ? z * 2.7 : 0
  }

  // Lot, tarcie i ściany
  if (w.y > 0 || w.vy > 0) {
    if (w.st !== 'zlapany' && w.st !== 'powietrze') {
      w.y += w.vy
      w.vy -= GRAWITACJA
      if (w.y <= 0) {
        w.y = 0
        if (w.st !== 'leci') w.vy = 0
      }
    }
  }
  w.x += w.vx
  if (w.st !== 'leci') w.vx *= 0.84
  if (Math.abs(w.x) > SCIANA) {
    const bok = Math.sign(w.x)
    w.x = bok * SCIANA
    if (w.st === 'leci' && !w.odbity && Math.abs(w.vx) > 5) {
      w.odbity = true
      w.vx = -bok * 4.2
      w.vy = 7.5
      s.stop = 8
      s.ev.push({ typ: 'sciana', kto: i, x: w.x, y: w.y + 60, sila: 1 })
    } else w.vx = 0
  }
}

/** Jeden krok. Zdarzenia z tego kroku są w `s.ev`. */
export function krok(s: Walka, wej: readonly [Wejscie, Wejscie]) {
  s.ev = []
  wej.forEach(({ akcja }, i) => {
    const w = s.w[i]!
    if (!akcja || (akcja === 'super' && w.pasek < 100)) return
    // Odbicie działa od razu albo wcale, żeby spóźnione nie wyskoczyło samo
    if (akcja === 'odbicie' && !mozna(w, akcja)) return
    // Stuknięcie na oślep przed trafieniem psuje rytm
    if (akcja === 'cios' && w.st === 'cios' && !w.trafil) w.rytm = -9
    w.bufor = akcja
    w.buforT = 16
  })
  // Zegar nie staje na zwolnieniach, bo cały turniej musi zdążyć
  if (!s.koniec && s.czas > 0) s.czas--
  // Nokaut leci w zwolnionym tempie
  if (s.koniec && s.po++ < 80 && s.wygral >= 0 && s.po % 2) return
  if (s.kino > 0) {
    s.kino--
    return
  }
  if (s.stop > 0) {
    s.stop--
    s.w.forEach((w) => w.trafil && w.odTrafienia++)
    return
  }
  // Na zmianę, żeby przy ciosach w tej samej chwili nikt nie miał pierwszeństwa
  const p = (s.czas & 1) as 0 | 1
  const q = (1 - p) as 0 | 1
  rusz(s, p, wej[p])
  rusz(s, q, wej[q])
  const [a, b] = s.w
  // Wojownicy się nie przenikają
  const ciasno = BLISKO - 8 - (b.x - a.x)
  if (ciasno > 0 && Math.abs(a.y - b.y) < 70) {
    a.x = Math.max(-SCIANA, a.x - ciasno / 2)
    b.x = Math.min(SCIANA, Math.max(b.x + ciasno / 2, a.x + BLISKO - 8))
    a.x = Math.min(a.x, b.x - BLISKO + 8)
  }
  if (b.x < a.x + 40) b.x = Math.min(SCIANA, a.x + 40)
  // Nikt nie traci superataku w połowie: koniec czeka na ostatni cios
  if (s.koniec || s.czas > 0 || s.w.some((w) => w.st === 'super' || w.st === 'zlapany')) return
  s.koniec = true
  s.wygral = Math.abs(a.hp - b.hp) < 0.5 ? -1 : a.hp > b.hp ? 0 : 1
  s.ev.push({ typ: 'koniec', kto: s.wygral === 1 ? 1 : 0, x: 0, y: 0, sila: 0 })
}
