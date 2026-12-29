import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { drop, newRun, type Run } from './logic.ts'
import { PIETRA, obraz, odtworz, type Stan } from './podglad.ts'
import { View } from './View.tsx'

const me = { id: 'a', name: 'Ola', bg: '#ffc928', ink: '#17120e', team: 0 }
const props: ViewProps = { me, players: [me], difficulty: 4, handicap: 0.3, seed: 5, send() {}, finish() {} }
const widz = (frame: unknown) => renderToStaticMarkup(createElement(View, { ...props, frame }))
const przeslij = <T,>(frame: T): T => JSON.parse(JSON.stringify(frame))

/** Wieża, w której każdy kufel stoi trochę krzywo. */
function wieza(count: number): Run {
  let run = newRun(props.handicap)
  for (let i = 0; i < count; i++) run = drop(run, run.tower.at(-1)!.x + (i % 4 ? 0.7 : 0.1234567), i % 5 === 2)
  return run
}
const stan = (run: Run, rest: Partial<Stan> = {}): Stan => ({
  run,
  phase: 'move',
  dropped: { x: 12.3456789, width: 23.456789, level: run.tower.length + 1.4, gold: false },
  touch: { n: run.drops, x: 43.219876, y: 71.129876 },
  hurry: false,
  since: 12345.678,
  start: 12340.678,
  ...rest,
})

test('obraz wysokiej wieży przechodzi przez JSON bez strat i mieści się w 1 KB', () => {
  for (const run of [wieza(0), wieza(3), wieza(90), drop(wieza(90), 100, true)]) {
    const frame = obraz(stan(run, { phase: run.last?.mug ? 'move' : 'miss' }), 23456.789)
    expect(przeslij(frame)).toEqual(frame)
    expect(JSON.stringify(frame).length).toBeLessThan(700)
  }
})

test('z obrazu da się odtworzyć widoczną wieżę, punkty i ostatni kufel', () => {
  for (const run of [wieza(0), wieza(3), wieza(40), drop(wieza(40), run40().x + 5, false), drop(wieza(40), 100, true)]) {
    const seen = odtworz(przeslij(obraz(stan(run), 100)), props.handicap)
    expect(seen.run.tower).toHaveLength(run.tower.length)
    expect([seen.run.score, seen.run.streak, seen.run.drops]).toEqual([run.score, run.streak, run.drops])
    expect(seen.run.tower[0]!.width).toBeCloseTo(run.tower[0]!.width, 1)
    for (let level = Math.max(1, run.tower.length - PIETRA); level < run.tower.length; level++) {
      expect(seen.run.tower[level]!.x).toBeCloseTo(run.tower[level]!.x, 1)
      expect(seen.run.tower[level]!.width).toBeCloseTo(run.tower[level]!.width, 1)
      expect(seen.run.tower[level]!.gold).toBe(run.tower[level]!.gold)
    }
    expect(!!seen.run.last).toBe(!!run.last)
    if (!run.last) continue
    expect(!!seen.run.last!.mug).toBe(!!run.last.mug)
    expect(!!seen.run.last!.cut).toBe(!!run.last.cut)
    expect(seen.run.last!.fallen).toHaveLength(run.last.fallen.length)
    expect([seen.run.last!.gained, seen.run.last!.perfect, seen.run.last!.gold]).toEqual([run.last.gained, run.last.perfect, run.last.gold])
  }
})

const run40 = () => wieza(40).tower.at(-1)!

test('widz widzi punkty i pudło, a bez obrazu spokojny początek', () => {
  const run = drop(wieza(6), 100, false)
  const html = widz(przeslij(obraz(stan(run, { phase: 'miss' }), 5000)))
  expect(html).toContain(`data-testid="wieza-score">${run.score}<`)
  expect(html).toContain('Pudło!')
  expect(widz(null)).toContain('Stuknij!')
})
