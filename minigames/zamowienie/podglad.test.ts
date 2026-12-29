import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { advance, deal, start, tap, wanted, type Game } from './logic.ts'
import { obraz, odtworz } from './podglad.ts'
import { View } from './View.tsx'

const me = { id: 'a', name: 'Ola', bg: '#ffc928', ink: '#17120e', team: 0 }
const props: ViewProps = { me, players: [me], difficulty: 8, handicap: 0.6, seed: 5, send() {}, finish() {} }
const widz = (frame: unknown) => renderToStaticMarkup(createElement(View, { ...props, frame }))
const przeslij = <T,>(frame: T): T => JSON.parse(JSON.stringify(frame))
const table = deal(props.seed, props.difficulty, props.handicap)

/** Cała rozgrywka, stan po każdej zmianie. Co siódmy napój jest zły. */
function rozgrywka(): { game: Game; now: number }[] {
  const all = [{ game: start(table), now: 0 }]
  for (let i = 0; all.at(-1)!.game.phase !== 'done'; i++) {
    const { game, now } = all.at(-1)!
    if (game.phase !== 'answer') all.push({ game: advance(game, table, game.until), now: game.until })
    else {
      const good = wanted(game, table)
      const drink = i % 7 ? good : table.drinks.find((other) => other !== good)!
      all.push({ game: tap(game, table, drink, now + 310.123), now: now + 310.123 })
    }
  }
  return all
}

test('każdy obraz przechodzi przez JSON bez strat, jest mały i oddaje to, co widać', () => {
  const all = rozgrywka()
  expect(all.length).toBeGreaterThan(30)
  for (const { game, now } of all) {
    const frame = obraz(game, table.drinks[1]!, now)
    expect(przeslij(frame)).toEqual(frame)
    expect(JSON.stringify(frame).length).toBeLessThan(250)
    const { since: _, last: __, until, ...seen } = game
    expect(odtworz(przeslij(frame))).toMatchObject(seen)
    if (game.phase !== 'done') expect(odtworz(frame).until).toBeCloseTo(until, -1)
  }
})

test('widz sam przechodzi przez fazy, które wynikają z czasu', () => {
  const first = start(table)
  const seen = odtworz(przeslij(obraz(first, null, 0)))
  for (const now of [600, 900, 1500, 3000]) {
    const { since: _, until: __, ...mine } = advance(first, table, now)
    expect(advance(seen, table, now)).toMatchObject(mine)
  }
})

test('widz widzi podane napoje i pomyłkę, a bez obrazu spokojny początek', () => {
  const wrong = rozgrywka().find(({ game }) => game.phase === 'angry' && game.drinks > 0)!
  const html = widz(przeslij(obraz(wrong.game, null, wrong.now)))
  expect(html).toContain('Pomyłka!')
  expect(html).toContain(`>${wrong.game.drinks}</span>`)
  expect(widz(null)).toContain('Poproszę…')
})
