import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { FLIGHT_MS, THROWS, cupAt, cups, points, radius, total } from './logic.ts'
import { LAG_MS, obraz } from './podglad.ts'
import { View } from './View.tsx'

const me = { id: 'a', name: 'Ola', bg: '#ffc928', ink: '#17120e', team: 0 }
const props: ViewProps = { me, players: [me], difficulty: 7, handicap: 0.4, seed: 5, send() {}, finish() {} }
const widz = (frame: unknown) => renderToStaticMarkup(createElement(View, { ...props, frame }))
const przeslij = <T,>(frame: T): T => JSON.parse(JSON.stringify(frame))

const flight = { from: { x: 0.51234567, y: 1.21234567 }, to: { x: 0.45678912345, y: 0.51234567891 }, at: 21234.300000011921 }

test('obraz przechodzi przez JSON bez strat i jest mały', () => {
  const frame = obraz(21999.123456, { x: 0.512345678, y: 1.3123456789 }, flight, [120, 0, 104, 33])
  expect(przeslij(frame)).toEqual(frame)
  expect(JSON.stringify(frame).length).toBeLessThan(300)
})

test('widz liczy z obrazu ten sam wynik rzutu co grający', () => {
  const scores = [120, 0, 104]
  const cup = cups(props.seed, props.difficulty)[scores.length]!
  const r = radius(props.difficulty, props.handicap)
  const sent = przeslij(obraz(flight.at + 900, null, flight, scores)).flight!
  const last = points(flight.to, cupAt(cup, flight.at + FLIGHT_MS), r)
  expect(points(sent.to, cupAt(cup, sent.at + FLIGHT_MS), r)).toBe(last)
  const html = widz(przeslij(obraz(flight.at + FLIGHT_MS + LAG_MS + 50, null, flight, scores)))
  expect(html).toContain(`>${total([...scores, last])}</span>`)
})

test('widz widzi punkty i numer rzutu, a bez obrazu spokojny początek', () => {
  const html = widz(przeslij(obraz(9000, null, null, [110, 105])))
  expect(html).toContain(`>${total([110, 105])}</span>`)
  expect(html).toContain(`Rzut 3 z ${THROWS}`)
  expect(widz(null)).toContain(`Rzut 1 z ${THROWS}`)
})
