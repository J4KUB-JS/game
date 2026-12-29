// Strona do sprawdzenia, czy ciosy mają ciężar: jedna walka z botem. Nie wchodzi do gry.

import { mysl, nowyBot, type Bot } from '../bot.ts'
import { stworzDzwiek } from '../dzwiek.ts'
import { gesty } from '../gesty.ts'
import { stworzScene } from '../scena.ts'
import { krok, nowaWalka, type Akcja, type Walka } from '../walka.ts'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const IMIONA = ['Kufel', 'Butelka', 'Piana', 'Kapsel', 'Koktajl', 'Ogórek', 'Winogrono', 'Kostka']
const POZIOMY = [['Łatwy', 2], ['Średni', 6.5], ['Trudny', 9]] as const
const SEKUNDY = 12

const plotno = $<HTMLCanvasElement>('gra')
const scena = stworzScene(plotno)
const dzwiek = stworzDzwiek()
const wej = gesty(plotno, dzwiek.start)

let ja = 0
let rywal = 5
let poziom = 0
try {
  const z = JSON.parse(localStorage.getItem('bijatyka') ?? '{}')
  if (z.ja >= 0 && z.ja < 8) ja = z.ja
  if (z.poziom >= 0 && z.poziom < 3) poziom = z.poziom
} catch {
  /* bez pamięci też działa */
}

/** Nauka: każdy krok kończy się, gdy gracz zrobi to, o co prosimy. */
const NAUKA: { tekst: string; opis: string; zrobione: (s: Walka) => boolean; ile?: number; przygotuj?: (s: Walka) => void; bot?: 'blok' | 'atak' }[] = [
  { tekst: 'Stukaj', opis: 'Cztery stuknięcia to seria. Stukaj w rytm trafień.', zrobione: (s) => s.ev.some((e) => e.typ === 'trafienie' && !e.kto && e.co === 'cios' && e.n === 3) },
  { tekst: 'W górę i stukaj', opis: 'Wybijasz rywala i bijesz go w powietrzu.', zrobione: (s) => s.ev.some((e) => e.typ === 'trafienie' && !e.kto && e.co === 'powietrze' && e.n! >= 1) },
  { tekst: 'Przytrzymaj', opis: 'Trzymasz palec, więc blokujesz. Połóż go tuż przed ciosem, a wyjdzie kontra.', bot: 'atak', ile: 2, zrobione: (s) => s.ev.some((e) => (e.typ === 'blok' || e.typ === 'kontra') && !e.kto) },
  { tekst: 'Machnij w prawo', opis: 'Doskok przełamuje blok rywala.', bot: 'blok', zrobione: (s) => s.ev.some((e) => e.typ === 'przelamanie' && !e.kto) },
  { tekst: 'Machnij w dół', opis: 'Pełny pasek to superatak.', przygotuj: (s) => (s.w[0].pasek = 100), zrobione: (s) => s.ev.some((e) => e.typ === 'superhit' && !e.kto && e.sila === 1) },
]

let tryb: 'menu' | 'nauka' | 'start' | 'walka' | 'koniec' = 'menu'
let s = nowaWalka(SEKUNDY)
let botA: Bot = nowyBot()
let botB: Bot = nowyBot()
let ostatnio = 0
let zapas = 0
let odliczanie = 0
let lekcja = 0
let zrobiono = 0
let przerwa = 0
let poKoncu = 0
let seriaWygranych = 0

const zapisz = () => {
  try {
    localStorage.setItem('bijatyka', JSON.stringify({ ja, poziom }))
  } catch {
    /* trudno */
  }
}
const pokaz = (id: string | null) => {
  for (const e of ['menu', 'wynik']) $(e).hidden = e !== id
  $('gora').hidden = id === 'menu'
}

function menu() {
  tryb = 'menu'
  dzwiek.muzyka(false)
  $('lekcja').hidden = true
  s = nowaWalka(SEKUNDY, true)
  botA = nowyBot()
  botB = nowyBot()
  scena.nowa([ja, rywal], [IMIONA[ja]!, IMIONA[rywal]!], 0.35, true)
  pokaz('menu')
}

function walka() {
  tryb = 'start'
  pokaz(null)
  $('lekcja').hidden = true
  s = nowaWalka(SEKUNDY)
  botB = nowyBot()
  odliczanie = 0
  zapas = 0
  wej.wyczysc()
  scena.nowa([ja, rywal], [IMIONA[ja]!, IMIONA[rywal]!])
  dzwiek.start()
  dzwiek.muzyka(true)
}

function nauka() {
  tryb = 'nauka'
  pokaz(null)
  s = nowaWalka(SEKUNDY, true)
  lekcja = zrobiono = przerwa = 0
  wej.wyczysc()
  scena.nowa([ja, rywal], [IMIONA[ja]!, IMIONA[rywal]!], 0.64)
  dzwiek.start()
  dzwiek.muzyka(true)
  pokazLekcje()
}
function pokazLekcje() {
  const l = NAUKA[lekcja]!
  $('lekcja').hidden = false
  $('lekcja').querySelector('b')!.textContent = l.tekst
  $('lekcja').querySelector('span')!.textContent = l.opis
  $('lekcja').dataset.gest = String(lekcja)
  $('kroki').innerHTML = NAUKA.map((_, i) => `<i class="${i < lekcja ? 'po' : i === lekcja ? 'teraz' : ''}"></i>`).join('')
  l.przygotuj?.(s)
}

function nowyRywal() {
  const inni = IMIONA.map((_, i) => i).filter((i) => i !== ja && i !== rywal)
  rywal = inni[Math.floor(Math.random() * inni.length)]!
}

function wynik() {
  tryb = 'koniec'
  const wygrana = s.wygral === 0
  seriaWygranych = wygrana ? seriaWygranych + 1 : 0
  $('naglowek').textContent = s.wygral < 0 ? 'Remis!' : wygrana ? 'Wygrana!' : 'Przegrana!'
  $('opis').textContent = seriaWygranych > 1
    ? `${seriaWygranych} z rzędu. ${IMIONA[rywal]} ma dość.`
    : wygrana ? `${IMIONA[rywal]} leży. Kto następny?` : s.wygral < 0 ? 'Tyle samo życia co do kropki.' : `${IMIONA[rywal]} czeka na rewanż.`
  dzwiek.muzyka(false)
  dzwiek.koniec(wygrana)
  pokaz('wynik')
}

const drgaj = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* bez wibracji */
  }
}

function jedenKrok() {
  let moje = wej.pobierz()
  let jego: { akcja?: Akcja | null; trzyma?: boolean } = {}
  if (tryb === 'menu') {
    // W tle menu walczą dwa boty
    moje = mysl(s, 0, botA, 7, Math.random)
    jego = mysl(s, 1, botB, 7, Math.random)
  } else if (tryb === 'nauka') {
    const l = NAUKA[lekcja]!
    if (l.bot === 'blok') jego = { trzyma: s.w[1].st !== 'zgluszony' }
    if (l.bot === 'atak' && s.w[0].st !== 'lezy' && s.w[1].st === 'stoi' && s.w[1].t > 75) jego = { akcja: 'cios' }
  } else if (tryb === 'walka') jego = mysl(s, 1, botB, POZIOMY[poziom]![1], Math.random)
  krok(s, [moje, jego])
  scena.zdarzenia(s, s.ev)
  if (tryb === 'menu') return
  dzwiek.zdarzenia(s.ev)
  for (const e of s.ev) {
    if (e.typ === 'trafienie') drgaj(e.kto ? 35 : 10 + e.sila * 25)
    if (e.typ === 'kontra' || e.typ === 'przelamanie') drgaj([20, 30, 40])
    if (e.typ === 'superhit') drgaj(e.sila === 1 ? 160 : 18)
    if (e.typ === 'ko') drgaj([80, 40, 160])
    if (e.typ === 'super') dzwiek.przycisz(true)
    if (e.typ === 'superhit' && e.sila === 1) dzwiek.przycisz(false)
  }
  if (tryb === 'nauka') {
    const l = NAUKA[lekcja]!
    if (przerwa > 0) {
      if (--przerwa === 45) scena.napis('Dobrze!', '#8dffcf', 50, 50, 0.3)
      if (przerwa === 0) {
        zrobiono = 0
        if (++lekcja >= NAUKA.length) return walka()
        pokazLekcje()
      }
    } else if (l.zrobione(s) && ++zrobiono >= (l.ile ?? 1)) {
      przerwa = lekcja === NAUKA.length - 1 ? 110 : 75
    } else if (lekcja === 4) s.w[0].pasek = Math.max(s.w[0].pasek, s.w[0].st === 'super' ? 0 : 100)
  }
}

function klatka(t: number) {
  requestAnimationFrame(klatka)
  const dt = Math.min(50, t - (ostatnio || t)) / (1000 / 60)
  ostatnio = t
  if (tryb === 'start') {
    const bylo = Math.floor(odliczanie / 40)
    odliczanie += dt
    const jest = Math.floor(odliczanie / 40)
    if (jest !== bylo && jest <= 2) {
      scena.napis(jest === 1 ? 'Gotowi?' : 'Walka!', jest === 1 ? '#fff' : '#ffc928', 38, jest === 1 ? 46 : 76, 0.36)
      dzwiek.odlicz(jest === 2)
    }
    if (odliczanie > 88) {
      tryb = 'walka'
      wej.wyczysc()
    }
  } else {
    // Nokaut leci w zwolnionym tempie
    const nokaut = s.koniec && s.wygral >= 0 && poKoncu < 55
    zapas += dt * (nokaut ? 0.32 : 1)
    while (zapas >= 1) {
      zapas -= 1
      jedenKrok()
    }
  }
  poKoncu = s.koniec ? poKoncu + dt : 0
  if (tryb === 'walka' && s.koniec && poKoncu > 135) wynik()
  scena.rysuj(s, dt)
}

for (const [i, imie] of IMIONA.entries()) {
  const b = document.createElement('button')
  const c = document.createElement('canvas')
  b.append(c, imie)
  b.onclick = () => {
    ja = i
    if (rywal === ja) nowyRywal()
    zapisz()
    zaznacz()
    scena.nowa([ja, rywal], [IMIONA[ja]!, IMIONA[rywal]!], 0.35, true)
  }
  $('postacie').append(b)
  scena.portret(c, i)
}
for (const [i, [nazwa]] of POZIOMY.entries()) {
  const b = document.createElement('button')
  b.textContent = nazwa
  b.onclick = () => {
    poziom = i
    zapisz()
    zaznacz()
  }
  $('poziomy').append(b)
}
function zaznacz() {
  $('postacie').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === ja)))
  $('poziomy').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === poziom)))
}
$('nauka').onclick = nauka
$('graj').onclick = walka
$('jeszcze').onclick = walka
$('nastepny').onclick = () => {
  nowyRywal()
  walka()
}
$('wroc').onclick = $('wyjdz').onclick = menu
let cicho = false
$('dzwiek').onclick = () => {
  cicho = !cicho
  dzwiek.wycisz(cicho)
  $('dzwiek').setAttribute('aria-pressed', String(cicho))
  $('dzwiek').textContent = cicho ? 'Dźwięk: nie' : 'Dźwięk: tak'
}
document.addEventListener('visibilitychange', () => dzwiek.pauza(document.hidden))
addEventListener('resize', scena.dopasuj)
if (rywal === ja) nowyRywal()
scena.dopasuj()
zaznacz()
menu()
// Napisy na płótnie czekają na krój
void document.fonts.load('40px "Titan One"').then(scena.dopasuj)
requestAnimationFrame(klatka)
// Do testów
Object.assign(window, { __walka: () => s, __tryb: () => tryb })
