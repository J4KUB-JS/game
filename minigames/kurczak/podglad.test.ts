import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { PLAY_MS, newGame, press, step, type Game, type Move } from './logic.ts'
import { LAG_MS, obraz, pokaz, type Obraz } from './podglad.ts'
import { View } from './View.tsx'

const me = { id: 'a', name: 'Ola', bg: '#ffc928', ink: '#17120e', team: 0 }
const props: ViewProps = { me, players: [me], difficulty: 6, handicap: 0.4, seed: 5, send() {}, finish() {} }
const widz = (frame: unknown) => renderToStaticMarkup(createElement(View, { ...props, frame }))
const przeslij = <T,>(frame: T): T => JSON.parse(JSON.stringify(frame))

/** To, z czego rysuje się kurczak. */
const widok = ({ row, col, hop, hits, best, stunUntil, hitRow, hitX }: Game, now: number) => ({
  best,
  hits,
  ...(now < stunUntil - 1 ? { row, col, hitRow, hitX: +hitX.toFixed(2) } : hop ? { from: [hop.fromRow, hop.fromCol], to: [hop.row, hop.col], move: hop.move } : { row, col }),
})

test('widz z obrazów co 125 ms odtwarza cały bieg, klatka po klatce, z opóźnieniem', () => {
  let checked = 0
  let wrong = 0
  let hits = 0
  for (const seed of [1, 2, 3, 4]) {
    const random = seededRandom(seed)
    const game = newGame(seed, props.difficulty, props.handicap)
    const seen = newGame(seed, props.difficulty, props.handicap)
    const past: { now: number; view: ReturnType<typeof widok> }[] = []
    let frame: Obraz | null = null
    let sent = -Infinity
    for (let now = 0; now < PLAY_MS + 500; now += 1000 / 60) {
      step(game, now)
      if (random() < 0.09) press(game, (['up', 'up', 'up', 'left', 'right', 'down'] as Move[])[Math.floor(random() * 6)]!, now)
      past.push({ now, view: widok(game, now) })
      if (now - sent >= 125) {
        const fresh = obraz(game, now, false)
        frame = przeslij(fresh)
        expect(frame).toEqual(fresh)
        expect(JSON.stringify(frame).length).toBeLessThan(400)
        sent = now
      }
      const at = past.length - 1 - Math.round(LAG_MS / (1000 / 60))
      const late = past[at]
      if (!late) continue
      pokaz(seen, frame!, late.now)
      checked++
      // Zaokrąglenie do milisekundy może przesunąć zmianę o jedną klatkę.
      const near = past.slice(Math.max(0, at - 1), at + 2).map(({ view }) => JSON.stringify(view))
      if (!near.includes(JSON.stringify(widok(seen, late.now)))) wrong++
    }
    expect([seen.best, seen.hits]).toEqual([game.best, game.hits])
    hits += game.hits
  }
  expect(hits).toBeGreaterThan(5)
  expect(checked).toBeGreaterThan(7000)
  // Zostają chwile krótsze od milisekundy, na przykład między lądowaniem a następnym skokiem.
  expect(wrong / checked).toBeLessThan(0.002)
})

test('ten sam skok to u widza ten sam obiekt, bo po nim poznaje się lądowanie', () => {
  const game = newGame(1, 1, 0)
  press(game, 'up', 1000)
  const seen = newGame(1, 1, 0)
  pokaz(seen, przeslij(obraz(game, 1010, false)), 1010)
  const { hop } = seen
  pokaz(seen, przeslij(obraz(game, 1050, false)), 1050)
  expect(hop).not.toBeNull()
  expect(seen.hop).toBe(hop)
})

test('widz widzi rząd, a bez obrazu spokojny początek', () => {
  const game = newGame(props.seed, 1, 0)
  for (let i = 0; i < 1; i++) press(game, 'up', 1000 + i * 400)
  step(game, 3000)
  expect(game.best).toBe(1)
  expect(widz(przeslij(obraz(game, 3000, false)))).toContain('data-testid="kurczak-rows">1<')
  expect(widz(null)).toContain('Stuknij: skok')
})
