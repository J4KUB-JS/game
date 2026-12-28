import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { minigames } from '../minigames/index.ts'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { TICK_MS } from '../src/server/sharedGame.ts'
import { ROOM_NAME } from '../src/shared/config.ts'
import { drawTeams, layoutsFor, playable, settleLayout, type TeamEntry } from '../src/shared/layouts.ts'
import type { Layout, Minigame, SharedLogic } from '../src/shared/minigame.ts'
import type { Stake } from '../src/shared/round.ts'

let game: ColyseusTestServer

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })

beforeAll(async () => {
  await server.listen(await freePort())
  game = new ColyseusTestServer(server)
})
afterEach(() => game.cleanup())
afterAll(() => game.shutdown())

const fake = (id: string, more: Partial<Minigame> = {}): Minigame => ({
  id,
  name: id,
  rule: id,
  layouts: ['ffa'],
  durationMs: 60_000,
  mode: 'local',
  View: () => null,
  ...more,
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function enter(room: GameRoom, name: string, noAlcohol = false) {
  const client = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol })
  client.reconnection.enabled = false
  return client
}
type Phone = Awaited<ReturnType<typeof enter>>
const drop = (client: Phone) => client.leave(false)

async function table(games: Minigame[], ...names: string[]) {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, games })
  const phones: Phone[] = []
  for (const name of names) phones.push(await enter(room, name))
  return { room, phones }
}
const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)
const player = (room: GameRoom, name: string) => [...room.state.players.values()].find((p) => p.name === name)!

async function startPlay(room: GameRoom, phone: Phone, stake: Stake = 'sip') {
  phone.send('start', null)
  await reach(room, 'play')
  room.state.stake = stake
}

/** Wspólna gra na niby: kto pierwszy uzbiera trzy stuknięcia, kończy grę. */
interface Taps {
  time: number
  taps: Record<string, number>
}
const tapsLogic: SharedLogic = {
  init: (players) => ({ time: 0, taps: Object.fromEntries(players.map(({ id }) => [id, 0])) }),
  input: (raw, id, input) => {
    const state = raw as Taps
    if (input === 'wybuch') throw new Error('zły ruch')
    if (input !== 'tap') return state
    return { ...state, taps: { ...state.taps, [id]: state.taps[id]! + 1 } }
  },
  tick: (raw, dtMs) => ({ ...(raw as Taps), time: (raw as Taps).time + dtMs }),
  scores: (raw) => (Object.values((raw as Taps).taps).some((n) => n >= 3) ? (raw as Taps).taps : null),
}
const shared = (more: Partial<SharedLogic> = {}, durationMs = 60_000) =>
  fake('wspolna', { mode: 'shared', durationMs, server: { ...tapsLogic, ...more } })
const seen = (source: { state: unknown }) => {
  const { shared } = source.state as GameRoom['state']
  return shared ? (JSON.parse(shared) as Taps) : null
}

describe('1. wspólne pole', () => {
  test('ruchy liczą się dopiero po odliczaniu, a wynik daje serwer', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    room.countdownMs = 150
    await startPlay(room, anna)
    for (let i = 0; i < 3; i++) anna.send('input', 'tap')
    await sleep(60)
    expect(room.state.shared).toBe('')

    await expect.poll(() => seen(anna)?.taps).toEqual({ p1: 0, p2: 0 })
    bartek.send('input', 'tap')
    await expect.poll(() => seen(anna)?.taps).toEqual({ p1: 0, p2: 1 })
    for (let i = 0; i < 2; i++) bartek.send('input', 'tap')
    await reach(room, 'result')
    expect([player(room, 'Anna').sips, player(room, 'Bartek').gained]).toEqual([1, 1])
    expect(room.state.shared).toBe('')
  })

  test('czas gry idzie równo z zegarem', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    const from = { time: seen(room)!.time, at: Date.now() }
    await sleep(600)
    const drift = seen(room)!.time - from.time - (Date.now() - from.at)
    expect(Math.abs(drift)).toBeLessThanOrEqual(TICK_MS * 2)
  })

  test('zły ruch nie psuje pokoju, a widz i wiadomość score nic nie zmieniają', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    const celina = await enter(room, 'Celina')
    const junk = ['wybuch', undefined, null, NaN, { a: { b: [1n] } }, 'x'.repeat(3_000), new Uint8Array(9)]
    for (const input of junk) phones[0]!.send('input', input)
    celina.send('input', 'tap')
    phones[0]!.send('score', 100)
    phones[1]!.send('score', 1)
    phones[1]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps).toEqual({ p1: 0, p2: 1 })
    expect([...room.state.players.values()].map((p) => p.done)).toEqual([false, false, false])
    expect(room.state.phase).toBe('play')
    expect([...phones, celina].every((phone) => phone.connection.isOpen)).toBe(true)
  })

  test('kto wróci w trakcie, dostaje stan i gra dalej', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    phones[1]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps.p2).toBe(1)
    await drop(phones[1]!)
    const back = await enter(room, 'Bartek')
    await expect.poll(() => seen(back)?.taps).toEqual({ p1: 0, p2: 1 })
    back.send('input', 'tap')
    await expect.poll(() => seen(phones[0]!)?.taps.p2).toBe(2)
  })

  test('po czasie gra się kończy, a bez wyników nikt nie pije', async () => {
    const byTime: SharedLogic['scores'] = (raw) => ((raw as Taps).time >= 200 ? { p1: 1, p2: 2 } : null)
    for (const [scores, sips] of [[byTime, [1, 0]], [() => null, [0, 0]]] as const) {
      const { room, phones } = await table([shared({ scores }, 200)], 'Anna', 'Bartek')
      await startPlay(room, phones[0]!)
      await reach(room, 'result')
      expect([...room.state.players.values()].map((p) => p.sips)).toEqual(sips)
    }
  })

  test.each(['init', 'tick', 'scores'] as const)('błąd w %s kończy rundę bez picia, pokój żyje', async (part) => {
    const broken = () => {
      throw new Error('błąd minigry')
    }
    const { room, phones } = await table([shared({ [part]: broken })], 'Anna', 'Bartek')
    phones[0]!.send('start', null)
    await reach(room, 'result')
    expect([...room.state.players.values()].map((p) => p.sips + p.gained)).toEqual([0, 0])
    phones[0]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
  })

  test('zegar staje po wyniku, w lobby i po zamknięciu pokoju', async () => {
    let ticks = 0
    const tick: SharedLogic['tick'] = (raw, dtMs) => {
      ticks++
      return tapsLogic.tick(raw, dtMs)
    }
    const stands = async () => {
      const before = ticks
      await sleep(TICK_MS * 4)
      expect(ticks).toBe(before)
    }
    const exits: ((room: GameRoom, phones: Phone[]) => Promise<unknown>)[] = [
      async (room, phones) => {
        for (let i = 0; i < 3; i++) phones[0]!.send('input', 'tap')
        await reach(room, 'result')
      },
      async (room, phones) => {
        await phones[1]!.leave()
        await reach(room, 'lobby')
      },
      (room) => room.disconnect(),
    ]
    for (const exit of exits) {
      const { room, phones } = await table([shared({ tick })], 'Anna', 'Bartek')
      const before = ticks
      await startPlay(room, phones[0]!)
      await expect.poll(() => ticks).toBeGreaterThan(before)
      await exit(room, phones)
      await stands()
    }
  })

  test('po zmianie kodu serwera gra idzie dalej od tego samego miejsca', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    phones[0]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps.p1).toBe(1)
    room.countdownMs = 60_000
    const { time } = seen(room)!
    room.onRestoreRoom(JSON.parse(JSON.stringify(room.onCacheRoom())))
    phones[0]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps.p1).toBe(2)
    expect(seen(room)!.time).toBeGreaterThan(time)
  })

  test('Kapsle działają w pokoju, a stan jest mały', async () => {
    const kapsle = minigames.filter((g) => g.id === 'kapsle')
    const { room, phones } = await table(kapsle, 'Anna', 'Bartek', 'Celina', 'Darek', 'Ela', 'Franek', 'Gosia', 'Hubert')
    await startPlay(room, phones[0]!)
    await expect.poll(() => room.state.shared).not.toBe('')
    phones[0]!.send('input', { x: 1, y: 0 })
    await expect.poll(() => JSON.parse(room.state.shared).caps[0].vx).toBeGreaterThan(0)
    // 8 telefonów po 20 stanów na sekundę: do 1 KB stan mieści się w 20 KB/s na telefon.
    expect(room.state.shared.length).toBeLessThan(1_000)
  })
})

describe('2. układy', () => {
  const only = (...layouts: Layout[]) => fake(layouts.join(), { layouts })
  const all = only('ffa', 'duel', '2v2', '1vRest')
  const lineup = (room: GameRoom) =>
    [...room.state.players.values()].filter((p) => p.playing).map((p) => p.team).sort()

  test('koło bierze układy, które zna gra i na które starczy osób', () => {
    expect([2, 3, 4].map((count) => layoutsFor(all, count))).toEqual([
      ['ffa', 'duel'],
      ['ffa', 'duel', '1vRest'],
      ['ffa', 'duel', '2v2', '1vRest'],
    ])
    const pair = only('2v2')
    expect(playable([only('duel'), pair], 3).map((g) => g.id)).toEqual(['duel'])
    expect(playable([pair], 4)).toEqual([pair])
  })

  test('grają ci, którzy grali najmniej, a przy równych decyduje los', () => {
    const people = [3, 1, 2, 1, 0].map((plays, i) => ({ id: `p${i}`, plays, solos: i === 4 ? 1 : i === 2 ? 0 : 2 }))
    const pairs = new Set<string>()
    const duelists = new Set<string>()
    for (let i = 0; i < 200; i++) {
      duelists.add([...drawTeams('duel', people, Math.random).keys()].sort().join())
      const teams = drawTeams('2v2', people, Math.random)
      expect([...teams.keys()].sort()).toEqual(['p1', 'p2', 'p3', 'p4'])
      expect([...teams.values()].sort()).toEqual([0, 0, 1, 1])
      pairs.add([...teams].filter(([, team]) => team === teams.get('p1')).map(([id]) => id).sort().join())
      const solo = drawTeams('1vRest', people, Math.random)
      expect([solo.get('p2'), solo.size]).toEqual([0, 5])
    }
    expect([...duelists].sort()).toEqual(['p1,p4', 'p3,p4'])
    expect(pairs.size).toBe(3)
    expect([...drawTeams('ffa', people, Math.random).values()]).toEqual([0, 1, 2, 3, 4])
  })

  const side = (team: number, ...scores: (number | null)[]): TeamEntry[] =>
    scores.map((score, i) => ({ id: `${team}${i}`, team, score, noAlcohol: false }))
  const result = (layout: Layout, entries: TeamEntry[], stake: Stake = 'sip') =>
    [...settleLayout(layout, entries, stake).values()]
  const field = <K extends 'sips' | 'gained' | 'gives' | 'hasTask'>(verdicts: ReturnType<typeof result>, key: K) =>
    verdicts.map((verdict) => verdict[key])

  test('pojedynek: przegrany pije, wygrany ma 2 punkty', () => {
    const verdicts = result('duel', [...side(0, 1), ...side(1, 5)], 'twoSips')
    expect([field(verdicts, 'sips'), field(verdicts, 'gained')]).toEqual([[2, 0], [0, 2]])
  })

  test('2 na 2: liczy się średnia pary, a brak wyniku jest najgorszy', () => {
    const verdicts = result('2v2', [...side(0, 10, 0), ...side(1, 6, 6)])
    expect([field(verdicts, 'sips'), field(verdicts, 'gained')]).toEqual([[1, 1, 0, 0], [0, 0, 2, 2]])
    expect(field(result('2v2', [...side(0, 100, null), ...side(1, -5, -5)]), 'gained')).toEqual([0, 0, 2, 2])
  })

  test('jeden na resztę: samotny pije podwójnie albo każdy z reszty raz', () => {
    const lost = result('1vRest', [...side(0, 1), ...side(1, 2, 3)], 'twoSips')
    expect([field(lost, 'sips'), field(lost, 'gained')]).toEqual([[4, 0, 0], [0, 1, 1]])
    const won = result('1vRest', [...side(0, 9), ...side(1, 2, 3)])
    expect([field(won, 'sips'), field(won, 'gained')]).toEqual([[0, 1, 1], [3, 0, 0]])
  })

  test('pełny remis: przegrywają wszyscy i nikt nie ma punktów', () => {
    for (const layout of ['duel', '2v2'] as const) {
      const tie = result(layout, [...side(0, 4), ...side(1, 4)], 'give')
      expect([field(tie, 'sips'), field(tie, 'gained'), field(tie, 'gives')]).toEqual([[2, 2], [0, 0], [false, false]])
    }
    expect(field(result('2v2', [...side(0, null, 5), ...side(1, null, 1)]), 'sips')).toEqual([1, 1, 1, 1])
  })

  test('stawki i „bez alkoholu” działają w drużynach', () => {
    const entries = [...side(0, 1, 1), ...side(1, 2, 2)]
    entries[0]!.noAlcohol = true
    expect(result('2v2', entries).slice(0, 2)).toMatchObject([{ sips: 0, hasTask: true }, { sips: 1, hasTask: false }])
    expect(field(result('2v2', entries, 'task'), 'hasTask')).toEqual([true, true, false, false])
    const give = result('2v2', entries, 'give')
    expect([field(give, 'gives'), field(give, 'sips')]).toEqual([[false, false, true, true], [0, 0, 0, 0]])
    const alone = [...side(0, 1), ...side(1, 2, 2)]
    alone[0]!.noAlcohol = true
    expect(result('1vRest', alone)[0]).toMatchObject({ sips: 0, hasTask: true })
  })

  test('bez drugiej strony nikt nie przegrywa', () => {
    expect(result('2v2', side(0, null, 3))).toMatchObject([{ sips: 0, gained: 0 }, { sips: 0, gained: 0 }])
  })

  test('w pojedynkach w pokoju każdy gra po równo, a widz nie odda wyniku', async () => {
    const { room, phones } = await table([only('duel')], 'Anna', 'Bartek', 'Celina', 'Darek')
    phones[0]!.send('start', null)
    for (let round = 1; round <= 4; round++) {
      await expect.poll(() => [room.state.phase, room.state.round], { interval: 5 }).toEqual(['play', round])
      expect([room.state.layout, lineup(room)]).toEqual(['duel', [0, 1]])
      const viewer = phones.find((phone) => ![...room.state.players.values()].find((p) => p.sessionId === phone.sessionId)!.playing)!
      viewer.send('score', 99)
      await sleep(20)
      expect(room.state.phase).toBe('play')
      for (const phone of phones) phone.send('score', 1)
      await reach(room, 'result')
      phones[0]!.send('next', null)
    }
    await reach(room, 'play')
    expect([...room.state.players.values()].reduce((sum, p) => sum + p.plays, 0)).toBe(10)
    expect(Math.min(...[...room.state.players.values()].map((p) => p.plays))).toBe(2)
  })

  test('wspólna gra 2 na 2 dostaje tylko graczy rundy z drużynami', async () => {
    let got: unknown[] = []
    const init: SharedLogic['init'] = (players, difficulty, seed) => {
      got = players.map(({ id, team }) => [id, team])
      return tapsLogic.init(players, difficulty, seed)
    }
    const { room, phones } = await table([{ ...shared({ init }), layouts: ['2v2'] }], 'Anna', 'Bartek', 'Celina', 'Darek', 'Ela')
    await startPlay(room, phones[0]!)
    await expect.poll(() => got.length).toBe(4)
    expect(got).toEqual([...room.state.players].filter(([, p]) => p.playing).map(([id, p]) => [id, p.team]))
    const playing = phones.find((phone) => [...room.state.players.values()].find((p) => p.sessionId === phone.sessionId)!.playing)!
    for (let i = 0; i < 3; i++) playing.send('input', 'tap')
    await reach(room, 'result')
    expect([...room.state.players.values()].filter((p) => p.playing).map((p) => p.gained).sort()).toEqual([0, 0, 2, 2])
  })

  test('gdy ktoś z pojedynku zniknie w trakcie koła, koło losuje od nowa tę samą rundę', async () => {
    const { room, phones } = await table([only('duel')], 'Anna', 'Bartek', 'Celina')
    room.wheelMs = 150
    phones[0]!.send('start', null)
    await reach(room, 'wheel')
    const gone = phones.find((phone) => [...room.state.players.values()].find((p) => p.sessionId === phone.sessionId)!.playing)!
    const left = [...room.state.players].find(([, p]) => p.sessionId === gone.sessionId)![0]
    await drop(gone)
    await reach(room, 'play')
    expect([room.state.round, lineup(room), room.state.players.get(left)!.playing]).toEqual([1, [0, 1], false])
  })

  test('gdy przeciwnik wyjdzie w trakcie gry, runda kończy się bez picia', async () => {
    const { room, phones } = await table([only('duel')], 'Anna', 'Bartek', 'Celina')
    await startPlay(room, phones[0]!)
    await phones.find((phone) => [...room.state.players.values()].find((p) => p.sessionId === phone.sessionId)!.playing)!.leave()
    await reach(room, 'result')
    expect([...room.state.players.values()].map((p) => p.sips + p.gained)).toEqual([0, 0])
  })

  test('nowy gracz nie nadrabia rund sprzed wejścia', async () => {
    const { room, phones } = await table([fake('a')], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await enter(room, 'Celina')
    expect(player(room, 'Celina').plays).toBe(1)
  })
})
