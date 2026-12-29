import { useEffect, useRef } from 'react'
import { COLORS } from '../../src/shared/config.ts'
import type { ViewProps } from '../../src/shared/minigame.ts'
import css from './bijatyka.module.css'
import { stworzDzwiek } from './dzwiek.ts'
import { nazwaRundy, type Karta, type Zawodnik } from './karty.ts'
import { stworzNauke } from './nauka.ts'
import { sterowanie, type Przycisk } from './przyciski.ts'
import { stworzScene } from './scena.ts'
import { stworzKlienta, type Klatka } from './siec.ts'
import { mozna } from './walka.ts'
import { BOT, PLANSZA, PRZERWA, WSTEP, ileRund, tabela, type TState } from './turniej.ts'

const GOOD = '#8dffcf'
const BAD = '#ff8a73'

const drgaj = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* bez wibracji też się gra */
  }
}

/** O co jest ta walka. */
function oCo({ grupy, runda }: TState, kto: string[]) {
  const nr = grupy.findIndex((g) => kto.some((id) => g.includes(id)))
  const ile = grupy[nr]!.length
  if (!nr) return nazwaRundy(ileRund(grupy.flat().length) - runda)
  const od = grupy.slice(0, nr).flat().length + 1
  return ile === 1 ? 'Walka o honor' : ile === 2 ? `Walka o ${od}. miejsce` : `Walka o miejsca ${od}-${od + ile - 1}`
}

export function View({ me, players, handicap, state, send }: ViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const klient = useRef<ReturnType<typeof stworzKlienta> | null>(null)
  const wyslij = useRef(send)
  wyslij.current = send

  useEffect(() => {
    const node = canvas.current!
    const scena = stworzScene(node)
    const dzwiek = stworzDzwiek()
    const nauka = stworzNauke()
    let ostatnia: Klatka | null = null
    const wej = sterowanie(node, dzwiek.start, () => !!ostatnia && mozna(ostatnia.s.w[0], 'odbicie'))
    const siec = stworzKlienta({
      ja: me.id,
      handicap,
      send: (ruch) => wyslij.current(ruch),
      // Bez crypto.randomUUID, bo po adresie w domowej sieci (http) go nie ma.
      run: Math.random().toString(36).slice(2, 12),
    })
    klient.current = siec

    const kolory = new Map(players.map((p) => [p.id, Math.max(0, COLORS.findIndex(({ bg }) => bg === p.bg))]))
    // Bot bierze awatara, którego nikt przy stole nie ma
    kolory.set(BOT, Math.max(0, COLORS.findIndex((_, i) => ![...kolory.values()].includes(i))))
    const imiona = new Map([...players.map((p) => [p.id, p.name] as const), [BOT, 'Bot']])
    const zawodnik = (stan: TState, id: string): Zawodnik => ({ i: kolory.get(id) ?? 0, imie: imiona.get(id) ?? '', ja: id === me.id })
    const wszyscy = (stan: TState) => tabela(stan).map(({ id }) => zawodnik(stan, id))

    let klucz = ''
    let ostatnio = performance.now()
    let start = false
    let gotowi = false
    let finalOd = 0
    let pokazane = false
    let wskaz: Przycisk | undefined

    function karta(f: Klatka): Karta | undefined {
      const { stan, para, s } = f
      if (stan.faza === 'final') {
        finalOd ||= f.k
        return { pelna: true, podium: { t: f.k - finalOd, gracze: wszyscy(stan) } }
      }
      if (f.t < 0) {
        const my = f.kto.map((id) => zawodnik(stan, id)) as [Zawodnik, Zawodnik]
        if (-f.t > PLANSZA && stan.runda > 1)
          return {
            pelna: true,
            drabinka: {
              t: PRZERWA + f.t,
              rundy: stan.drabina.map((r) => r.map(({ kto, wygral }) => ({ my: kto.map((id) => zawodnik(stan, id)) as [Zawodnik, Zawodnik], wygral }))),
              ile: ileRund(players.length),
              szansa: stan.szansa.map((id) => zawodnik(stan, id)),
            },
          }
        const dlugosc = stan.runda === 1 ? WSTEP : PLANSZA
        return {
          pelna: -f.t > 14,
          kontra: { t: dlugosc + f.t, zostalo: -f.t, tytul: oCo(stan, f.kto), my, sciaga: stan.runda === 1 && !f.widz },
        }
      }
      if (para.kon && f.moja && s.koniec) {
        const po = f.k - para.kon
        if (po < 16) return undefined
        const [text, kolor] = s.wygral ? ['Przegrana', BAD] : [!stan.grupy[0]!.includes(me.id) ? 'Wygrana!' : stan.runda < ileRund(players.length) ? 'Awans!' : 'Wygrywasz turniej!', GOOD]
        return { pelna: false, dopisek: f.widz ? undefined : { text, kolor, dol: true } }
      }
      if (!f.moja) return { pelna: false, dopisek: { text: `Oglądasz: ${oCo(stan, f.kto)}`, kolor: '#fff', dol: true } }
      const rada = stan.runda === 1 && !f.widz ? nauka.podpowiedz(s) : null
      wskaz = rada?.przycisk
      return rada ? { pelna: false, dopisek: { text: rada.text, kolor: '#fff' } } : undefined
    }

    let klatka = requestAnimationFrame(function rysuj(teraz) {
      klatka = requestAnimationFrame(rysuj)
      const dt = Math.min(100, Math.max(0, teraz - ostatnio)) * 0.06
      ostatnio = teraz
      const f = siec.klatka(dt, wej.pobierz)
      if (!f) return
      ostatnia = f
      wskaz = undefined
      const nowy = f.stan.runda + f.kto.join()
      if (nowy !== klucz) {
        klucz = nowy
        gotowi = start = false
        scena.nowa(f.kto.map((id) => kolory.get(id) ?? 0) as [number, number], f.kto.map((id) => imiona.get(id) ?? '') as [string, string], f.moja && !f.widz)
        dzwiek.muzyka(true)
        if (f.t < 0) dzwiek.odlicz(false)
      }
      if (!gotowi && f.t >= -16 && f.t < 0) gotowi = true
      if (!start && f.t >= 0) {
        start = true
        if (f.t < 40) {
          scena.napis('Walka!', '#ffc928', 36, 84, 0.42)
          dzwiek.odlicz(true)
        }
      }
      if (f.stan.faza === 'final' && !pokazane) {
        pokazane = true
        dzwiek.muzyka(false)
        dzwiek.koniec(tabela(f.stan)[0]?.id === me.id)
      }
      if (f.ev.length) {
        scena.zdarzenia(f.s, f.ev)
        dzwiek.zdarzenia(f.ev)
        if (f.moja && !f.widz) {
          nauka.zdarzenia(f.ev)
          for (const e of f.ev) {
            if (e.typ === 'trafienie') drgaj(e.kto ? 35 : 10 + e.sila * 25)
            if (e.typ === 'kontra' || e.typ === 'przelamanie' || e.typ === 'odbicie') drgaj([20, 30, 40])
            if (e.typ === 'superhit') drgaj(e.sila === 1 ? 160 : 18)
            if (e.typ === 'ko') drgaj([80, 40, 160])
          }
        }
      }
      dzwiek.przycisz(f.s.kino > 0)
      const plansza = karta(f)
      scena.rysuj(f.s, dt, plansza, f.moja && !f.widz ? { wcisniete: wej.wcisniete, trzymane: wej.trzymane, wskaz } : undefined)
    })

    const rozmiar = new ResizeObserver(scena.dopasuj)
    rozmiar.observe(node)
    scena.dopasuj()
    dzwiek.start()
    return () => {
      cancelAnimationFrame(klatka)
      rozmiar.disconnect()
      wej.sprzataj()
      dzwiek.stop()
      klient.current = null
    }
  }, [])

  useEffect(() => {
    if (state) klient.current?.stan(state as TState)
  }, [state])

  return <canvas ref={canvas} className={css.pole} data-testid="bijatyka" aria-label="Walka" />
}
