import { useEffect, useRef } from 'react'
import { COLORS } from '../../src/shared/config.ts'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { stworzDzwiek } from './dzwiek.ts'
import { stworzGre } from './gra.ts'
import type { State } from './logic.ts'
import { podgladS } from './logika.ts'

export function View({ me, players, difficulty, handicap, seed, state, send }: ViewProps) {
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
    const g = stworzGre(node, {
      gracze: [me, ...players.filter(({ id }) => id !== me.id)].map((p) => ({ id: p.id, i: Math.max(0, COLORS.findIndex(({ bg }) => bg === p.bg)), imie: p.id === me.id ? 'Ty' : p.name })),
      stan,
      seed,
      podgladS: podgladS(difficulty, handicap),
      send: (ruch) => wyslij.current(ruch),
      dzwiek,
    })
    gra.current = g
    g.dopasuj()

    let palec: number | null = null
    // offsetX liczy się w samym polu, więc zgadza się też w lustrze. Płótno trzyma palec, także gdy wyjedzie poza nie
    const gdzie = (e: PointerEvent) => [e.offsetX, e.offsetY] as const
    const wcisnij = (e: PointerEvent) => {
      e.preventDefault()
      dzwiek.start()
      if (g.zerknij(...gdzie(e)) || palec !== null) return
      palec = e.pointerId
      node.setPointerCapture(e.pointerId)
      g.wcisnij(...gdzie(e))
    }
    const przesun = (e: PointerEvent) => {
      if (e.pointerId === palec) g.przesun(...gdzie(e))
    }
    const pusc = (e: PointerEvent) => {
      if (e.pointerId !== palec) return
      palec = null
      g.pusc()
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

  return <canvas ref={plotno} data-testid="maskotka" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', background: '#ffb3a0' }} />
}
