// Strona do wypróbowania jednej gry z botami. W pokoju tę rolę przejmą serwer i View.

import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/titan-one'
import '@fontsource-variable/figtree'
import '../../../src/client/style.css'
import { COLORS } from '../../../src/shared/config.ts'
import { Postac } from '../../wspolne/Postac.tsx'
import { stworzDzwiek } from '../dzwiek.ts'
import { dotknij, krok, miejsca, nowa, pusc, zaczep, zlap } from '../logika.ts'
import { REWIA, stworzScene } from '../scena.ts'

const IMIONA = ['Kufel', 'Butelka', 'Piana', 'Kapsel', 'Koktajl', 'Ogórek', 'Winogrono', 'Kostka']
const POZIOMY = [['Łatwo', 2], ['Średnio', 5], ['Trudno', 9]] as const
interface Ustawienia {
  awatar: number
  osob: number
  poziom: number
}

function Gra({ awatar, osob, poziom, koniec }: Ustawienia & { koniec(text: string): void }) {
  const plotno = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const node = plotno.current!
    const inni = IMIONA.map((_, i) => i).filter((i) => i !== awatar).sort(() => Math.random() - 0.5)
    const kto = [awatar, ...inni].slice(0, osob)
    const s = nowa(osob, poziom, Math.floor(Math.random() * 2 ** 31))
    const scena = stworzScene(node, kto, kto.map((i, n) => (n ? IMIONA[i]! : 'Ty')), 0)
    const dzwiek = stworzDzwiek()
    dzwiek.start()
    scena.dopasuj()
    const palce = new Map<number, 'klebek' | 'robotka'>()
    const naKlebku = () => [...palce.values()].includes('klebek')

    const wcisnij = (e: PointerEvent) => {
      e.preventDefault()
      dzwiek.start()
      const r = node.getBoundingClientRect()
      const cel = scena.trafiony(e.clientX - r.left, e.clientY - r.top, s)
      if (cel.co === 'rywal') return void zaczep(s, 0, cel.kto)
      palce.set(e.pointerId, cel.co)
      if (cel.co === 'klebek') zlap(s, 0, true)
      else dotknij(s, 0)
    }
    const podnies = (e: PointerEvent) => {
      const co = palce.get(e.pointerId)
      palce.delete(e.pointerId)
      if (co === 'klebek') zlap(s, 0, naKlebku())
      if (co === 'robotka') pusc(s, 0)
    }
    const klawisz = (e: KeyboardEvent) => {
      const dol = e.type === 'keydown'
      if (e.repeat) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (dol) dotknij(s, 0)
        else pusc(s, 0)
      }
      if (e.code === 'KeyZ' || e.key === 'Shift') zlap(s, 0, dol)
      const nr = Number(e.key)
      if (dol && nr >= 1 && nr < osob) zaczep(s, 0, nr)
    }
    node.addEventListener('pointerdown', wcisnij)
    addEventListener('pointerup', podnies)
    addEventListener('pointercancel', podnies)
    addEventListener('keydown', klawisz)
    addEventListener('keyup', klawisz)
    const rozmiar = new ResizeObserver(scena.dopasuj)
    rozmiar.observe(node)

    let ostatnio = performance.now()
    let poKoncu = 0
    let oczek = 0
    let slupkow = 0
    let id = requestAnimationFrame(function klatka(teraz) {
      id = requestAnimationFrame(klatka)
      const dt = Math.min(0.1, Math.max(0, (teraz - ostatnio) / 1000))
      ostatnio = teraz
      for (let t = dt; t > 0; t -= 1 / 60) krok(s, Math.min(t, 1 / 60))
      const ev = s.ev
      s.ev = []
      scena.zdarzenia(s, ev)
      dzwiek.zdarzenia(ev, 0)
      for (const e of ev) {
        if (e.typ === 'oczko' && e.kto === 0) e.slupek ? slupkow++ : oczek++
        if ('cel' in e && e.cel === 0) navigator.vibrate?.(e.typ === 'atak' ? [40, 40, 40] : 30)
        if (e.typ === 'pruje' && e.kto === 0) navigator.vibrate?.(12)
      }
      const p = s.g[0]!
      let i = p.oczka.length
      while (s.wzor[i] === '.' || s.wzor[i] === '=') i++
      const rada = s.ataki.some((a) => a.cel === 0) ? '' : p.slupek >= 0 && slupkow < 2 ? 'Trzymaj…' : s.wzor[i] === 's' && slupkow < 2 ? 'Przytrzymaj' : oczek < 5 ? 'Stukaj w rytm' : ''
      scena.rysuj(s, dt, rada)
      if (s.koniec && (poKoncu += dt) > REWIA) {
        const m = miejsca(s).findIndex((one) => one.i === 0) + 1
        koniec(m === 1 ? `Wygrywasz! ${Math.round(p.cm)} cm` : `Miejsce ${m} z ${osob}, ${Math.round(p.cm)} cm`)
      }
    })
    return () => {
      cancelAnimationFrame(id)
      rozmiar.disconnect()
      dzwiek.stop()
      removeEventListener('pointerup', podnies)
      removeEventListener('pointercancel', podnies)
      removeEventListener('keydown', klawisz)
      removeEventListener('keyup', klawisz)
    }
  }, [])
  return <canvas ref={plotno} data-testid="pruj" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', touchAction: 'none', background: '#43203f' }} />
}

const przycisk = (wybrany: boolean) => ({ background: wybrany ? '#ffc928' : '#fff', color: '#17120e', border: '4px solid #17120e', borderRadius: 14, font: '400 15px "Titan One"', padding: 4, minHeight: 44, minWidth: 0 })
const siatka = (n: number) => ({ display: 'grid', gridTemplateColumns: `repeat(${n},minmax(0,1fr))`, gap: 8 })

function Strona() {
  const [u, setU] = useState<Ustawienia>({ awatar: 0, osob: 4, poziom: 2 })
  const [gra, setGra] = useState(0)
  const [wynik, setWynik] = useState('')
  if (gra > 0)
    return <Gra key={gra} {...u} koniec={(text) => {
      setWynik(text)
      setGra(-gra)
    }} />
  return (
    <main style={{ gap: 10 }}>
      <h1 className="title">Nie pruj!</h1>
      <p style={{ textAlign: 'center', fontWeight: 800, margin: 0 }}>{wynik ? <span role="status">{wynik}</span> : 'by Paula'}</p>
      <div style={siatka(4)}>
        {IMIONA.map((imie, i) => (
          <button key={imie} type="button" aria-pressed={i === u.awatar} style={{ ...przycisk(i === u.awatar), fontSize: 10 }} onClick={() => setU({ ...u, awatar: i })}>
            <Postac bg={COLORS[i]!.bg} ink={COLORS[i]!.ink} />
            {imie}
          </button>
        ))}
      </div>
      <div style={siatka(3)}>
        {POZIOMY.map(([nazwa, poziom]) => (
          <button key={nazwa} type="button" aria-pressed={poziom === u.poziom} style={przycisk(poziom === u.poziom)} onClick={() => setU({ ...u, poziom })}>
            {nazwa}
          </button>
        ))}
      </div>
      <div style={siatka(4)}>
        {[2, 4, 6, 8].map((osob) => (
          <button key={osob} type="button" aria-pressed={osob === u.osob} style={przycisk(osob === u.osob)} onClick={() => setU({ ...u, osob })}>
            {osob} {osob < 5 ? 'osoby' : 'osób'}
          </button>
        ))}
      </div>
      <button type="button" className="primary" onClick={() => setGra(Math.abs(gra) + 1)}>
        {wynik ? 'Jeszcze raz' : 'Graj'}
      </button>
      <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.3 }}>
        <li>Białe kółko: stuknij, gdy szydełko jest nad nim.</li>
        <li>Różowe: przytrzymaj aż do końca.</li>
        <li>Masz haczyk? Stuknij rywala i spruj mu szalik.</li>
        <li>Ktoś ciągnie Twoją nitkę? Trzymaj kłębek!</li>
      </ul>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Strona />)
