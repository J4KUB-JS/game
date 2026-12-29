// Strona do wypróbowania jednej gry z botami. W pokoju prowadzi ją serwer.

import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/titan-one'
import '@fontsource-variable/figtree'
import '../../../src/client/style.css'
import { COLORS } from '../../../src/shared/config.ts'
import { Postac } from '../../wspolne/Postac.tsx'
import { init, input, scores, tick } from '../logic.ts'
import { ruchBota, stworzBota } from '../boty.ts'
import { View } from '../View.tsx'

const IMIONA = ['Kufel', 'Butelka', 'Piana', 'Kapsel', 'Koktajl', 'Ogórek', 'Winogrono', 'Kostka']
const POZIOMY = [['Łatwo', 2], ['Średnio', 5], ['Trudno', 9]] as const
interface Ustawienia {
  awatar: number
  osob: number
  poziom: number
}

/** Runda bez serwera: ta sama logika co w pokoju, a resztą graczy sterują boty. */
function Gra({ awatar, osob, poziom, koniec }: Ustawienia & { koniec(text: string): void }) {
  const [gra] = useState(() => {
    const inni = IMIONA.map((_, i) => i).filter((i) => i !== awatar).sort(() => Math.random() - 0.5)
    const players = [awatar, ...inni].slice(0, osob).map((i) => ({ id: String(i), name: IMIONA[i]!, bg: COLORS[i]!.bg, ink: COLORS[i]!.ink, team: 0 }))
    return { players, seed: Math.floor(Math.random() * 1e6) }
  })
  const [state, setState] = useState(() => init(gra.players, poziom, gra.seed))
  const stan = useRef(state)
  useEffect(() => {
    const boty = gra.players.slice(1).map(({ id }) => stworzBota(id, Math.min(1, Math.max(0, poziom / 10 + (Math.random() - 0.5) * 0.3))))
    let ostatnio = performance.now()
    let id = requestAnimationFrame(function klatka(teraz) {
      const dt = Math.min(100, Math.max(1, teraz - ostatnio))
      ostatnio = teraz
      let s = stan.current
      for (const b of boty) {
        const r = ruchBota(b, s, dt / 1000)
        if (r) s = input(s, b.id, r)
      }
      s = tick(s, dt)
      stan.current = s
      setState(s)
      const wynik = scores(s)
      if (!wynik) return void (id = requestAnimationFrame(klatka))
      const moj = wynik[awatar]!
      const miejsce = 1 + Object.values(wynik).filter((x) => x > moj).length
      koniec(`${miejsce === 1 ? 'Wygrywasz!' : `Miejsce ${miejsce} z ${osob},`} ${moj} punktów`)
    })
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <View me={gra.players[0]!} players={gra.players} difficulty={poziom} handicap={0} seed={gra.seed} state={state} send={(ruch) => (stan.current = input(stan.current, String(awatar), ruch))} finish={() => {}} />
    </div>
  )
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
      <h1 className="title">Moje!</h1>
      <p style={{ textAlign: 'center', fontWeight: 800, margin: 0 }}>{wynik ? <span role="status">{wynik}</span> : 'by Konrad'}</p>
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
        <li>Przesuwaj palec, żeby biegać. Fanta łapiesz sam, gdy w niego wbiegniesz.</li>
        <li>Zanieś go na swój stolik, a będzie sypał punktami.</li>
        <li>Stań przy cudzym fancie, żeby go ukraść, i uciekaj. Tylko kaczek nie da się ukraść.</li>
        <li>Stuknij ekran, żeby zaszarżować. Trafiony wypuszcza fanta.</li>
      </ul>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Strona />)
