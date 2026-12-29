import { useEffect, useRef } from 'react'
import { COLORS } from '../../src/shared/config.ts'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { stworzDzwiek } from './dzwiek.ts'
import { stworzGre } from './gra.ts'
import type { State } from './logic.ts'

/** Tyle pikseli od środka gałki to już pełny bieg. */
const ZASIEG = 34

export function View({ me, players, state, send }: ViewProps) {
  const plotno = useRef<HTMLCanvasElement>(null)
  const gra = useRef<ReturnType<typeof stworzGre>>(null)
  const stan = state as State | undefined
  const jest = stan !== undefined
  const wyslij = useRef(send)
  wyslij.current = send

  useEffect(() => {
    const node = plotno.current!
    if (!stan) return
    const dzwiek = stworzDzwiek()
    dzwiek.start()
    const g = stworzGre(node, players.map((p) => ({ id: p.id, i: Math.max(0, COLORS.findIndex(({ bg }) => bg === p.bg)), imie: p.name })), me.id, stan, dzwiek)
    gra.current = g
    g.dopasuj()

    // Pierwszy palec to gałka tam, gdzie dotknie. Krótkie stuknięcie albo drugi palec to szarża
    let galka: { id: number; x0: number; y0: number; x: number; y: number; od: number; daleko: boolean } | null = null
    let bylo = ''
    const kierunek = (x: number, y: number) => {
      const k = [Math.round(x * 100) / 100, Math.round(y * 100) / 100]
      if (String(k) === bylo) return
      bylo = String(k)
      wyslij.current({ k })
    }
    const wcisnij = (e: PointerEvent) => {
      e.preventDefault()
      dzwiek.start()
      if (galka) return wyslij.current({ s: 1 })
      node.setPointerCapture(e.pointerId)
      galka = { id: e.pointerId, x0: e.offsetX, y0: e.offsetY, x: e.offsetX, y: e.offsetY, od: performance.now(), daleko: false }
      g.palec(galka)
    }
    const przesun = (e: PointerEvent) => {
      if (galka?.id !== e.pointerId) return
      galka.x = e.offsetX
      galka.y = e.offsetY
      const d = Math.hypot(galka.x - galka.x0, galka.y - galka.y0)
      if (d > 9) galka.daleko = true
      if (!galka.daleko) return
      const [dx, dy] = [(galka.x - galka.x0) / (d || 1), (galka.y - galka.y0) / (d || 1)]
      // Gałka idzie za palcem, więc zawrócić można od razu
      if (d > 48) {
        galka.x0 = galka.x - dx * 48
        galka.y0 = galka.y - dy * 48
      }
      const sila = d < 7 ? 0 : Math.min(1, d / ZASIEG)
      kierunek(dx * sila, dy * sila)
    }
    const pusc = (e: PointerEvent) => {
      if (galka?.id !== e.pointerId) return
      if (e.type === 'pointerup' && !galka.daleko && performance.now() - galka.od < 260) wyslij.current({ s: 1 })
      galka = null
      g.palec(null)
      kierunek(0, 0)
    }
    node.addEventListener('pointerdown', wcisnij)
    node.addEventListener('pointermove', przesun)
    node.addEventListener('pointerup', pusc)
    node.addEventListener('pointercancel', pusc)
    const rozmiar = new ResizeObserver(g.dopasuj)
    rozmiar.observe(node)
    let ostatnio = performance.now()
    let id = requestAnimationFrame(function klatka(teraz) {
      id = requestAnimationFrame(klatka)
      g.rysuj(Math.min(0.1, Math.max(0, (teraz - ostatnio) / 1000)))
      ostatnio = teraz
    })
    return () => {
      cancelAnimationFrame(id)
      rozmiar.disconnect()
      dzwiek.stop()
      gra.current = null
      node.removeEventListener('pointerdown', wcisnij)
      node.removeEventListener('pointermove', przesun)
      node.removeEventListener('pointerup', pusc)
      node.removeEventListener('pointercancel', pusc)
    }
  }, [jest])

  useEffect(() => {
    if (stan) gra.current?.stan(stan)
  }, [stan])

  return <canvas ref={plotno} data-testid="moje" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', background: '#e58a4e' }} />
}
