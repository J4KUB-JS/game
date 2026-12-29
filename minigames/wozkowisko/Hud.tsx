import { memo, useEffect, useImperativeHandle, useRef, type CSSProperties, type ReactNode, type Ref } from 'react'
import { Podpowiedz, Tabliczka } from '../wspolne/Klocki.tsx'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import { LEVEL, poziom } from './fizyka.ts'
import { INK, miedzy, ogranicz } from './pedzel.ts'
import type { Kamera, Przedmiot, Scena, Strzal } from './typy.ts'
import css from './wozkowisko.module.css'
import { SP } from './wozki.ts'

export interface HudStan {
  gracze: { id: string; bg: string; ink: string; name: string; me: boolean; mood: Mood; done: boolean }[]
  miejsce: number
  ile: number
  /** 1: przed chwilą w górę, -1: w dół. */
  zmiana: -1 | 0 | 1
  /** Okrążenie, droga do mety albo ostatnie sekundy. */
  tabliczka: string
  tabliczkaTon: '' | 'hot' | 'end'
  item: Przedmiot | null
  losowanie: boolean
  /** Przedmiot, który właśnie leci z przycisku do wózka. Nowe `n` to nowy rzut. */
  rzut?: { n: number; co: Przedmiot } | null
  podpowiedz: string
  dobrze: boolean
  okrzyk: { n: number; text: string; kolor: string; ms: number } | null
  wiadomosci: { n: number; bg: string; ink: string; imie: string; tekst: string }[]
  /** Mój wózek już na mecie; `reszta` znaczy, że inni jeszcze jadą. */
  koniec: { miejsce: number; ile: number; czas: string; reszta: boolean } | null
}

/** To, co zmienia się co klatkę, omija Reacta. */
export interface HudRuch {
  /** Część trasy (0-1) każdego gracza. */
  pasek(partById: Record<string, number>): void
  /** Bąbel przy wózku, gdy coś leci od tyłu. Środek w pikselach pola, `blisko` od 0 do 1. */
  ostrzez(kind: Strzal['kind'] | null, x: number, y: number, blisko: number): void
}

/** Przycisk przedmiotu w pikselach: bok, odstęp od prawej i od dołu. */
const PRZYCISK = { bok: 92, prawo: 12, dol: 26 }
/** O tyle większe jest pole dotyku. Do krawędzi ekranu sięga całe. */
const ZAPAS = 16

/** Pole nie ma własnych przycisków w DOM, więc o trafieniu decyduje miejsce dotknięcia. */
export const naPrzycisku = (x: number, y: number, W: number, H: number) =>
  x > W - PRZYCISK.prawo - PRZYCISK.bok - ZAPAS && y > H - PRZYCISK.dol - PRZYCISK.bok - ZAPAS

/** O tyle pikseli przesuwa się kciuk do pełnego skrętu. */
export const zasieg = (W: number) => Math.min(W * 0.19, 85)

const MARTWE = 0.07
/** Mała martwa strefa i łagodna krzywa: drobne ruchy są precyzyjne, a koniec nadal daje pełny skręt. */
export function krzywa(o: number) {
  const a = ogranicz((Math.abs(o) - MARTWE) / (0.96 - MARTWE))
  return Math.sign(o) * (0.72 * a + 0.28 * a ** 3)
}

const LUK = { pusty: '#5a628c', start: 0.1, dlugosc: 0.25, krok: 0.275 }
const DRAZEK = { r: 50, dol: 34 }

/** Kiedy łuk ostatnio przeskoczył na wyższy poziom. */
const skok = { poziom: 0, kiedy: -Infinity }
const SKOK_MS = 260

/** Ładunek driftu pod wózkiem i drążek pod kciukiem. Rysuj po świecie, `p` to miejsce wózka na ekranie. */
export function rysujSter(
  { x: g, W, H, D, calm }: Kamera,
  { me }: Scena,
  p: { x: number; y: number; s: number } | null,
  palec: { x: number; a: number } | null,
  now: number,
  demo: boolean,
) {
  const lvl = me.drift ? poziom(me.charge) : 0
  if (lvl > skok.poziom) skok.kiedy = now
  skok.poziom = lvl
  g.save()
  g.setTransform(D, 0, 0, D, 0, 0)
  g.globalAlpha = 1
  g.lineCap = 'round'
  g.lineJoin = 'round'

  // Uśmiech pod wózkiem: trzy części to trzy poziomy zrywu.
  if (p && me.drift && me.spin <= 0) {
    const k = W / 360
    // Świeży poziom: łuk na chwilę rośnie, bieleje i puszcza falę.
    const minelo = ogranicz((now - skok.kiedy) / SKOK_MS)
    const puls = calm ? 0 : (1 - minelo) ** 2
    const luk = (od: number, ile: number, grubosc: number, kolor: string) => {
      g.lineWidth = grubosc
      g.strokeStyle = kolor
      g.beginPath()
      g.ellipse(p.x, p.y - 2 * k, 66 * k * (1 + 0.2 * puls), 22 * k * (1 + 0.3 * puls), 0, Math.PI * (1 - od), Math.PI * (1 - ile), true)
      g.stroke()
    }
    if (lvl && puls > 0) {
      g.globalAlpha = puls
      g.lineWidth = 9 * puls
      g.strokeStyle = SP[lvl]!
      g.beginPath()
      g.ellipse(p.x, p.y - 2 * k, (70 + 50 * minelo) * k, (24 + 20 * minelo) * k, 0, 0, 2 * Math.PI)
      g.stroke()
      g.globalAlpha = 1
    }
    luk(0.1, 0.9, 19 + 6 * puls, INK)
    for (let i = 0; i < 3; i++) {
      const prog = i ? LEVEL[i - 1]! : 0
      const pelne = ogranicz((me.charge - prog) / (LEVEL[i]! - prog))
      const od = LUK.start + i * LUK.krok
      luk(od, od + LUK.dlugosc, 11, LUK.pusty)
      const grubosc = (lvl === 3 && !calm ? 12 + 2 * Math.sin(now / 45) : 11) + 6 * puls
      if (pelne > 0.02) luk(od, miedzy(od, od + LUK.dlugosc, pelne), grubosc, SP[lvl === 3 ? 3 : i + 1]!)
      if (i < lvl && puls > 0.35) luk(od, od + LUK.dlugosc, 5 + 5 * puls, '#fff')
    }
  }

  // Drążek stoi zawsze na lewo od przycisku. Kolorowe końce znaczą drift.
  if (palec || demo) {
    const { r } = DRAZEK
    const y = H - DRAZEK.dol
    const przycisk = W - PRZYCISK.prawo - PRZYCISK.bok
    const srodek = palec ? ogranicz(palec.x, r + 20, przycisk - r - 24) : przycisk / 2
    const wychylenie = palec ? ogranicz((palec.x - palec.a) / zasieg(W), -1, 1) : calm ? 0 : Math.sin(now / 420)
    const krycie = palec ? 0.95 : 0.7
    const kreska = (od: number, ile: number, grubosc: number, kolor: string) => {
      g.lineWidth = grubosc
      g.strokeStyle = kolor
      g.beginPath()
      g.moveTo(srodek + od, y)
      g.lineTo(srodek + ile, y)
      g.stroke()
    }
    const kolor = lvl ? SP[lvl]! : '#ffc928'
    g.globalAlpha = krycie
    kreska(-r, r, 27, INK)
    kreska(-r, r, 18, '#39426b')
    for (const strona of [-1, 1]) {
      g.globalAlpha = krycie * (strona * wychylenie > 0.7 ? 1 : 0.4)
      kreska(strona * r * 0.82, strona * r, 18, kolor)
    }
    g.globalAlpha = 1
    g.lineWidth = 5
    g.strokeStyle = INK
    g.fillStyle = me.drift ? kolor : '#fff'
    g.beginPath()
    g.arc(srodek + wychylenie * r, y, 18, 0, 2 * Math.PI)
    g.fill()
    g.stroke()
  }
  g.restore()
}

const NAZWA: Record<Przedmiot, string> = { kebab: 'Kebab', piwo: 'Piwo', kapsel: 'Kapsel', ochrona: 'Ochrona' }
const PRZEDMIOTY = Object.keys(NAZWA) as Przedmiot[]
/** Trzy obroty bębna. Zwalnia, ale nie staje, bo wynik wskakuje osobno. */
const BEBEN = [...PRZEDMIOTY, ...PRZEDMIOTY, ...PRZEDMIOTY, PRZEDMIOTY[0]!]

const ZABKI = Array.from({ length: 24 }, (_, i) => {
  const kat = (i / 24) * 2 * Math.PI
  const r = i % 2 ? 25 : 32
  return `${(Math.cos(kat) * r).toFixed(1)},${(Math.sin(kat) * r).toFixed(1)}`
}).join(' ')

const RYSUNEK: Record<Przedmiot, ReactNode> = {
  kebab: (
    <>
      <path d="M-15-14L15-22 24 6 4 40Z" fill="#e8b45c" />
      <path d="M-15-14Q-16-28-4-26-2-38 8-32 20-36 15-22" fill="#1e9c4d" />
      <path d="M-10-16Q0-26 12-21L8-12-8-8Z" fill="#a8481c" />
      <path d="M-8 2L18-6M-3 16L17 10" fill="none" />
    </>
  ),
  piwo: (
    <>
      <path d="M-34 14Q-40 0-20-2-16-16 2-10 22-18 24-2 42 2 34 16 20 28 0 22-22 28-34 14Z" fill="#f29a1f" />
      <g fill="#fff">
        <circle cx="-12" cy="8" r="5" />
        <circle cx="8" cy="12" r="4" />
        <circle cx="16" cy="2" r="6" />
      </g>
    </>
  ),
  kapsel: (
    <>
      <polygon points={ZABKI} fill="#d92b12" />
      <circle r="17" fill="#ffe45c" />
    </>
  ),
  ochrona: (
    <>
      <path d="M-30 34Q-30 2 0 2T30 34Z" fill="#2b3040" />
      <circle cy="-12" r="17" fill="#f0a07c" />
      <path d="M-18-16Q-16-34 0-34T18-16Z" fill="#2b3040" />
      <path d="M-15-12H15V-5H3L0-9-3-5H-15Z" fill={INK} />
      <path d="M-12 18H12" stroke="#ffc928" strokeWidth="6" />
    </>
  ),
}

const Rysunek = ({ co }: { co: Przedmiot }) => (
  <svg viewBox="-42 -42 84 84" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {RYSUNEK[co]}
  </svg>
)

/** Co najmniej tyle pikseli dzieli postacie na pasku, a mnie od sąsiada trochę więcej. */
const ODSTEP = 17
const MOJ_ODSTEP = 22

/** Prawdziwe miejsca na pasku, rozsunięte tak, żeby żadna postać nie zasłoniła innej. `lista` od pierwszego. */
function rozsun(lista: { me: boolean; part: number }[], szerokosc: number) {
  const odstep = (i: number, j: number) => (lista[i]!.me || lista[j]!.me ? MOJ_ODSTEP : ODSTEP)
  const x = lista.map(({ part }) => part * szerokosc)
  const ja = Math.max(
    0,
    lista.findIndex(({ me }) => me),
  )
  // Ja stoję dokładnie tam, gdzie jestem, ustępują pozostali.
  for (let i = ja - 1; i >= 0; i--) x[i] = Math.max(x[i]!, x[i + 1]! + odstep(i, i + 1))
  for (let i = ja + 1; i < x.length; i++) x[i] = Math.min(x[i]!, x[i - 1]! - odstep(i, i - 1))
  // Chyba że ktoś wypadłby za pasek.
  for (let i = 0; i < x.length; i++) x[i] = Math.min(x[i]!, i ? x[i - 1]! - odstep(i, i - 1) : szerokosc - 6)
  for (let i = x.length - 1; i >= 0; i--) x[i] = Math.max(x[i]!, i < x.length - 1 ? x[i + 1]! + odstep(i, i + 1) : 3)
  return x
}

const PAPIERKI = ['#ffc928', '#1f3bff', '#d92b12', '#5dff9b', '#ff3d8b', '#fff']
/** Ozdoba, więc rozrzut jest na stałe i nie zależy od ziarna gry. */
const KONFETTI = Array.from({ length: 42 }, (_, i) => {
  const los = (k: number) => (((i + 1) * k) % 97) / 97
  const lewo = i % 2 === 0
  return {
    left: lewo ? '-3%' : '103%',
    top: `${45 + los(29) * 25}%`,
    width: 7 + los(13) * 6,
    background: PAPIERKI[i % PAPIERKI.length],
    animationDelay: `${los(41) * 500}ms`,
    '--x': `${(lewo ? 1 : -1) * (15 + los(37) * 85)}cqw`,
    '--gora': `${-90 - los(53) * 220}px`,
    '--obrot': `${400 + los(71) * 700}deg`,
  } as CSSProperties
})

function Koniec({ miejsce, ile, czas, reszta, bg, ink }: NonNullable<HudStan['koniec']> & { bg: string; ink: string }) {
  const dobrze = miejsce <= Math.ceil(ile / 3)
  const ostatnie = ile > 1 && miejsce === ile
  return (
    <>
      <div className={`${css.koniec} ${dobrze ? css.zlota : ''}`}>
        <span className={css.bohater}>
          <Postac bg={bg} ink={ink} mood={dobrze ? 'happy' : ostatnie ? 'hit' : 'ok'} />
        </span>
        <div className={css.meta}>
          <strong>{miejsce === 1 ? 'Wygrywasz!' : `${miejsce}. miejsce`}</strong>
          <span>{miejsce === 1 ? 'Parking jest twój.' : ostatnie ? 'Ktoś musi odprowadzić wózki.' : `Za tobą: ${ile - miejsce}`}</span>
          <br />
          <b>{czas} s</b>
          {reszta && <span className={css.reszta}>Czekamy na resztę</span>}
        </div>
      </div>
      {dobrze && KONFETTI.map((styl, i) => <i key={i} className={css.papierek} style={styl} />)}
    </>
  )
}

/** Wszystko nad płótnem. Nic tu nie łapie dotyku. */
export const Hud = memo(function Hud({ ref, ...hud }: HudStan & { ref?: Ref<HudRuch> }) {
  const { gracze, miejsce, ile, zmiana, item, losowanie, okrzyk, koniec, rzut } = hud
  const pasek = useRef<HTMLDivElement>(null)
  const babel = useRef<HTMLDivElement>(null)
  /** Gdzie teraz stoją postacie na pasku, żeby przesuwały się płynnie. */
  const stoja = useRef(new Map<string, number>())
  const klatka = useRef(0)
  const spokoj = useRef(false)

  useEffect(() => {
    spokoj.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      pasek(partById) {
        const tor = pasek.current
        if (!tor) return
        const now = performance.now()
        const krok = Math.min(1, ((now - klatka.current) / 1000) * 7)
        klatka.current = now
        const kolejno = gracze.map(({ id, me }, i) => ({ id, me, i, part: partById[id] ?? 0 })).sort((a, b) => b.part - a.part)
        rozsun(kolejno, tor.clientWidth).forEach((cel, nr) => {
          const { id, me, i } = kolejno[nr]!
          const teraz = stoja.current.get(id) ?? cel
          const x = teraz + (cel - teraz) * krok
          stoja.current.set(id, x)
          const glowa = tor.children[i] as HTMLElement
          glowa.style.transform = `translateX(${x.toFixed(1)}px)`
          glowa.style.zIndex = String(me ? 9 : 8 - nr)
        })
      },
      ostrzez(kind, x, y, blisko) {
        const node = babel.current
        if (!node) return
        node.dataset.kind = kind ?? ''
        if (!kind) return
        const puls = spokoj.current ? 0 : 0.07 * Math.sin(performance.now() / (70 - blisko * 35))
        node.style.transform = `translate(${x}px, ${y}px) scale(${0.7 + blisko * 0.45 + puls})`
      },
    }),
    [gracze],
  )

  const ja = gracze.find(({ me }) => me)
  return (
    <div className={css.hud}>
      <div className={css.trasa} ref={pasek} aria-hidden="true">
        {gracze.map(({ id, bg, ink, me, mood }) => (
          <span key={id} className={`${css.glowa} ${me ? css.moja : ''}`}>
            <Postac bg={bg} ink={ink} mood={mood} />
          </span>
        ))}
      </div>

      {!koniec && ja && (
        <div className={css.wynik}>
          <Tabliczka label="Miejsce">
            <span key={miejsce} className={`${css.miejsce} ${zmiana > 0 ? css.awans : zmiana < 0 ? css.spadek : ''}`}>
              {miejsce}/{ile}
            </span>
          </Tabliczka>
          <span className={`${css.okrazenie} ${hud.tabliczkaTon ? css[hud.tabliczkaTon] : ''}`}>{hud.tabliczka}</span>
        </div>
      )}

      <ul className={`${css.wiesci} ${koniec ? css.poMecie : ''}`}>
        {hud.wiadomosci.map(({ n, bg, ink, imie, tekst }) => (
          <li key={n}>
            <Imie bg={bg} ink={ink}>
              {imie}
            </Imie>
            <span>{tekst}</span>
          </li>
        ))}
      </ul>

      {okrzyk && !koniec && (
        <p
          key={okrzyk.n}
          className={css.okrzyk}
          style={{ color: okrzyk.kolor, '--znakow': okrzyk.text.length, '--ms': `${okrzyk.ms}ms` } as CSSProperties}
        >
          {okrzyk.text}
        </p>
      )}
      {hud.podpowiedz && !koniec && (
        <div key={hud.podpowiedz} className={`${css.wskazowka} ${hud.dobrze ? css.dobrze : ''}`}>
          <Podpowiedz>{hud.podpowiedz}</Podpowiedz>
        </div>
      )}

      <div className={css.babel} ref={babel} data-kind="">
        <Rysunek co="kapsel" />
        <Rysunek co="ochrona" />
      </div>

      {!koniec && ja && (
        <div
          className={`${css.przycisk} ${losowanie ? css.losuje : item ? css.pelny : rzut ? css.wcisniety : ''}`}
          style={{ width: PRZYCISK.bok, height: PRZYCISK.bok, right: PRZYCISK.prawo, bottom: PRZYCISK.dol }}
        >
          {losowanie ? (
            <div className={css.beben}>
              {BEBEN.map((co, i) => (
                <Rysunek key={i} co={co} />
              ))}
            </div>
          ) : (
            item && (
              <>
                <Rysunek co={item} />
                <span className={css.nazwa}>{NAZWA[item]}</span>
              </>
            )
          )}
        </div>
      )}

      {rzut && !koniec && ja && (
        <div key={rzut.n} aria-hidden="true">
          <i className={css.uderzenie} style={{ width: PRZYCISK.bok, height: PRZYCISK.bok, right: PRZYCISK.prawo, bottom: PRZYCISK.dol }} />
          <div className={css.lotBok}>
            <div className={css.lotGora}>
              <span
                className={css.lot}
                style={{ width: PRZYCISK.bok, height: PRZYCISK.bok, right: PRZYCISK.prawo, bottom: PRZYCISK.dol }}
              >
                <Rysunek co={rzut.co} />
              </span>
            </div>
          </div>
        </div>
      )}

      {koniec && ja && <Koniec {...koniec} bg={ja.bg} ink={ja.ink} />}
    </div>
  )
})
