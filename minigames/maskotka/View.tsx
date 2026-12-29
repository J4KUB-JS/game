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
    const gdzie = (e: PointerEvent) => {
      const r = node.getBoundingClientRect()
      return [((e.clientX - r.left) / r.width) * node.clientWidth, ((e.clientY - r.top) / r.height) * node.clientHeight] as const
    }
    const wcisnij = (e: PointerEvent) => {
      e.preventDefault()
      dzwiek.start()
      // Przycisk łapiemy tam, gdzie go widać, także w lustrze
      if (g.zerknij(e.offsetX, e.offsetY) || palec !== null) return
      palec = e.pointerId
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
    addEventListener('pointermove', przesun)
    addEventListener('pointerup', pusc)
    addEventListener('pointercancel', pusc)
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
      removeEventListener('pointermove', przesun)
      removeEventListener('pointerup', pusc)
      removeEventListener('pointercancel', pusc)
    }
  }, [jest])

  useEffect(() => {
    if (stan) gra.current?.stan(stan)
  }, [stan])

  return <canvas ref={plotno} data-testid="maskotka" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', background: '#ffb3a0' }} />
}
