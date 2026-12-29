import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { COLORS } from '../../src/shared/config.ts'
import { init, input, tick } from './logic.ts'
import { stworzWyscig, type Wyscig, type Znak } from './siec.ts'
import type { State } from './typy.ts'

const people = (count: number): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Gracz ${i + 1}`, bg: COLORS[i]!.bg, ink: COLORS[i]!.ink, team: i }))

/** Serwer i telefony na wspólnym zegarze, a między nimi opóźnienie w jedną stronę. */
function stol(count: number, lag = 60) {
  const players = people(count)
  let state = init(players, 1, 7)
  let now = 1000
  const queue: { at: number; run(): void }[] = []
  const later = (run: () => void) => queue.push({ at: now + lag, run })
  const phones: { id: string; wyscig: Wyscig; znaki: Znak[]; steer: number }[] = []

  function wejdz(id: string, run: string, sends = true) {
    const phone = { id, znaki: [] as Znak[], steer: 0 } as (typeof phones)[number]
    phone.wyscig = stworzWyscig({
      me: players.find((player) => player.id === id)!,
      players,
      difficulty: 1,
      handicap: 0,
      seed: 7,
      run,
      now,
      send: (ruch) => sends && later(() => (state = input(state, id, JSON.parse(JSON.stringify(ruch))))),
      znak: (typ) => phone.znaki.push(typ),
      zdarzenie: () => {},
    })
    phones.push(phone)
    return phone
  }

  function mijaj(ms: number, kazda = () => {}) {
    for (const end = now + ms; now < end; now += 10) {
      if (now % 50 === 0) {
        state = tick(state, 50)
        const json = JSON.stringify(state)
        for (const phone of phones) later(() => phone.wyscig.stan(JSON.parse(json) as State, now))
      }
      for (const due of queue.filter(({ at }) => at <= now)) {
        queue.splice(queue.indexOf(due), 1)
        due.run()
      }
      if (now % 20 === 0) for (const phone of phones) phone.wyscig.klatka(0.02, phone.steer, now)
      kazda()
    }
  }
  return { phones, wejdz, mijaj, popraw: (fn: (state: State) => State) => (state = fn(state)), get state() { return state } }
}

test('własny wózek jedzie od razu i nigdy się nie cofa, a cudzy widać blisko prawdy', () => {
  const table = stol(2)
  const a = table.wejdz('p1', 'a')
  const b = table.wejdz('p2', 'b')
  let last = -Infinity
  table.mijaj(8000, () => {
    const { ja } = a.wyscig
    if (!ja) return
    expect(ja.d).toBeGreaterThanOrEqual(last)
    last = ja.d
  })
  expect(last).toBeGreaterThan(200)
  const seen = a.wyscig.scena.k.find(({ id }) => id === 'p2')!
  expect(Math.abs(seen.d - b.wyscig.ja!.d)).toBeLessThan(8)
})

test('strzał we mnie ostrzega, a potem rozstrzyga się dokładnie raz', () => {
  const table = stol(2)
  const a = table.wejdz('p1', 'a')
  table.wejdz('p2', 'b')
  table.mijaj(4000)
  table.popraw((state) => {
    const me = state.k.find(({ id }) => id === 'p1')!
    return { ...state, shots: [{ id: 999, kind: 'kapsel', by: 'p2', to: 'p1', d: me.d - 30, x: me.x, t: 0, eta: 1.5 }] }
  })
  table.mijaj(3500)
  const ends = a.znaki.filter((typ) => typ === 'spin' || typ === 'dodge' || typ === 'shield')
  expect(a.znaki).toContain('aim')
  expect(ends.length).toBeGreaterThan(0)
  expect(table.state.shots.some(({ id }) => id === 999)).toBe(false)
})

test('po odświeżeniu strony nowe wejście przejmuje wózek, a stare tylko patrzy', () => {
  const table = stol(2)
  const old = table.wejdz('p1', 'stare')
  table.wejdz('p2', 'b')
  table.mijaj(4000)
  const before = old.wyscig.ja!.d
  const fresh = table.wejdz('p1', 'nowe')
  table.mijaj(1500)
  expect(old.wyscig.ja).toBeNull()
  expect(fresh.wyscig.ja!.d).toBeGreaterThan(before)
})

test('widz, którego ruchy nie dochodzą, ogląda jazdę zamiast własnej symulacji', () => {
  const table = stol(2)
  const player = table.wejdz('p1', 'a')
  table.wejdz('p2', 'b')
  table.mijaj(3000)
  const fan = table.wejdz('p1', 'widz', false)
  table.mijaj(3000)
  expect(fan.wyscig.ja).toBeNull()
  expect(player.wyscig.ja).not.toBeNull()
  expect(Math.abs(fan.wyscig.scena.me.d - player.wyscig.ja!.d)).toBeLessThan(10)
})
