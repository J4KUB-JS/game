import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { COUNTDOWN_MS, GRACE_MS, RESULT_MIN_MS, ROOM_NAME, SKIP_MS } from '../src/shared/config.ts'
import type { Minigame } from '../src/shared/minigame.ts'
import { playable } from '../src/shared/layouts.ts'
import { difficultyOf, settle, STAKES, type Stake } from '../src/shared/round.ts'
import { DEFAULT_SETTINGS } from '../src/shared/settings.ts'
import { TASKS } from '../src/shared/tasks.ts'

const ROUNDS = DEFAULT_SETTINGS.rounds
let game: ColyseusTestServer

// boot() zawsze bierze port 2568, a ten plik działa równolegle z room.test.ts.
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

/** Pokój z krótkim kołem i bez czekania na „Dalej”. Minigra sama się nie kończy. */
async function table(...names: string[]) {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, skipMs: 0, games: [fake('a'), fake('b')] })
  const phones: Phone[] = []
  for (const name of names) phones.push(await enter(room, name))
  return { room, phones }
}
const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)
const player = (room: GameRoom, name: string) => [...room.state.players.values()].find((p) => p.name === name)!

async function startPlay(room: GameRoom, phone: Phone, stake?: Stake) {
  phone.send('start', null)
  await reach(room, 'play')
  if (stake) room.state.stake = stake
}

describe('1. start', () => {
  test('jedna osoba nie zacznie, przy dwóch zaczyna dowolna', async () => {
    const { room, phones } = await table('Anna')
    phones[0]!.send('start', null)
    await sleep(60)
    expect(room.state.phase).toBe('lobby')

    const bartek = await enter(room, 'Bartek')
    bartek.send('start', null)
    await reach(room, 'wheel')
  })

  test('rozłączony gracz nie liczy się do dwóch', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    await drop(phones[1]!)
    await expect.poll(() => player(room, 'Bartek').sessionId).toBe('')
    phones[0]!.send('start', null)
    await sleep(60)
    expect(room.state.phase).toBe('lobby')
  })
})

describe('2. przebieg wieczoru', () => {
  test('12 rund, podium i rewanż z wyzerowaną tabelą', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    const difficulties: number[] = []
    anna.send('start', null)
    for (let round = 1; round <= ROUNDS; round++) {
      await expect.poll(() => [room.state.phase, room.state.round], { interval: 5 }).toEqual(['play', round])
      difficulties.push(room.state.difficulty)
      anna.send('score', 2)
      bartek.send('score', 1)
      await reach(room, 'result')
      bartek.send('next', null)
    }
    await reach(room, 'podium')
    expect(difficulties).toEqual(Array.from({ length: ROUNDS }, (_, i) => difficultyOf(i + 1, ROUNDS)))
    expect(player(room, 'Anna').points).toBe(ROUNDS)

    bartek.send('rematch', null)
    await reach(room, 'wheel')
    expect(room.state.round).toBe(1)
    expect([...room.state.players.values()].map((p) => [p.name, p.points])).toEqual([['Anna', 0], ['Bartek', 0]])
  })

  test('wiadomości w złej fazie niczego nie zmieniają', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    for (const type of ['next', 'rematch']) anna.send(type, null)
    anna.send('score', 5)
    await sleep(40)
    expect(room.state.phase).toBe('lobby')

    await startPlay(room, anna)
    for (const type of ['start', 'next', 'rematch']) anna.send(type, null)
    await sleep(40)
    expect([room.state.phase, room.state.round]).toEqual(['play', 1])
    expect([anna, bartek].every((phone) => phone.connection.isOpen)).toBe(true)
  })
})

describe('3. koło', () => {
  test('losuje tylko gry, w które da się zagrać, i nie powtarza ich pod rząd', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    room.games = [
      fake('a'),
      fake('b'),
      fake('c'),
      fake('para', { layouts: ['2v2'] }),
    ]
    const ids: string[] = []
    phones[0]!.send('start', null)
    for (let round = 1; round <= ROUNDS; round++) {
      await expect.poll(() => [room.state.phase, room.state.round], { interval: 5 }).toEqual(['play', round])
      ids.push(room.state.gameId)
      expect(STAKES).toContain(room.state.stake)
      expect(TASKS).toContain(room.state.task)
      for (const phone of phones) phone.send('score', 1)
      await reach(room, 'result')
      phones[0]!.send('next', null)
    }
    expect(ids.filter((id) => !['a', 'b', 'c'].includes(id))).toEqual([])
    expect(ids.filter((id, i) => id === ids[i - 1])).toEqual([])
  })

  test('jedyna gra może się powtórzyć', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    room.games = [fake('a')]
    await startPlay(room, phones[0]!)
    for (const phone of phones) phone.send('score', 1)
    await reach(room, 'result')
    phones[0]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
    expect(room.state.gameId).toBe('a')
  })

  test('w repo jest gra do wylosowania, a czasy w pokoju są prawdziwe', async () => {
    const room = await game.createRoom<GameRoom>(ROOM_NAME)
    expect(playable(room.games, 2).length).toBeGreaterThan(0)
    expect([room.wheelMs, room.countdownMs, room.graceMs, room.resultMinMs, room.skipMs]).toEqual([
      undefined,
      COUNTDOWN_MS,
      GRACE_MS,
      RESULT_MIN_MS,
      SKIP_MS,
    ])
  })
})

describe('4. minigra', () => {
  test('liczy się pierwszy wynik, a śmieci są ignorowane', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    await startPlay(room, anna, 'shot')
    for (const junk of [NaN, Infinity, '7', null, { score: 1 }]) anna.send('score', junk)
    await sleep(40)
    expect(player(room, 'Anna').done).toBe(false)

    anna.send('score', 1)
    anna.send('score', 100)
    await expect.poll(() => player(room, 'Anna').done).toBe(true)
    expect(room.state.phase).toBe('play')
    bartek.send('score', 50)
    await reach(room, 'result')
    expect([player(room, 'Anna').shots, player(room, 'Bartek').shots]).toEqual([1, 0])
  })

  test('po czasie runda kończy się sama, a kto nie oddał wyniku, jest ostatni', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    Object.assign(room, { games: [fake('a', { durationMs: 100 })], countdownMs: 100, graceMs: 100 })
    await startPlay(room, phones[0]!, 'shot')
    const start = Date.now()
    phones[0]!.send('score', -1000)
    await reach(room, 'result')
    expect(Date.now() - start).toBeGreaterThan(230)
    expect([player(room, 'Anna').shots, player(room, 'Bartek').shots]).toEqual([0, 1])
  })
})

describe('5. wynik', () => {
  const entries = (...scores: (number | null)[]) =>
    scores.map((score, i) => ({ id: `p${i + 1}`, score, noAlcohol: false }))
  const field = (verdicts: ReturnType<typeof settle>, name: 'shots' | 'gained' | 'gives' | 'hasTask') =>
    [...verdicts.values()].map((verdict) => verdict[name])

  test('ostatni pije, a punkty to liczba pokonanych', () => {
    const verdicts = settle(entries(5, -3, 9, 5), 'shot')
    expect(field(verdicts, 'shots')).toEqual([0, 1, 0, 0])
    expect(field(verdicts, 'gained')).toEqual([1, 0, 3, 1])
  })

  test('remis na dole: piją wszyscy remisujący, także gdy remisują wszyscy', () => {
    expect(field(settle(entries(1, 1, 2), 'shot'), 'shots')).toEqual([1, 1, 0])
    expect(field(settle(entries(null, null, 2), 'shot'), 'shots')).toEqual([1, 1, 0])
    expect(field(settle(entries(4, 4), 'shot'), 'shots')).toEqual([1, 1])
    expect(field(settle(entries(4, 4), 'give'), 'shots')).toEqual([1, 1])
  })

  test('bez alkoholu zawsze zadanie zamiast szotów', () => {
    for (const stake of ['shot', 'task'] as const) {
      const verdicts = settle([{ id: 'a', score: 0, noAlcohol: true }, { id: 'b', score: 1, noAlcohol: false }], stake)
      expect(verdicts.get('a')).toMatchObject({ shots: 0, hasTask: true })
    }
    expect(field(settle(entries(0, 1), 'task'), 'hasTask')).toEqual([true, false])
    expect(field(settle(entries(0, 1), 'task'), 'shots')).toEqual([0, 0])
  })

  test('zwycięzca rozdaje, przegrany nie pije', () => {
    const verdicts = settle(entries(1, 2, 3), 'give')
    expect(field(verdicts, 'gives')).toEqual([false, false, true])
    expect(field(verdicts, 'shots')).toEqual([0, 0, 0])
  })

  test('kto grał sam, nie pije', () => {
    expect(settle(entries(null), 'shot').get('p1')).toMatchObject({ shots: 0, hasTask: false, gained: 0 })
  })

  test('trudność rośnie od 1 do 10', () => {
    const all = Array.from({ length: ROUNDS }, (_, i) => difficultyOf(i + 1, ROUNDS))
    expect([all[0], all.at(-1)]).toEqual([1, 10])
    expect(all).toEqual([...all].sort((a, b) => a - b))
  })

  test('„Dalej” działa dopiero po chwili', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    room.resultMinMs = 150
    await startPlay(room, phones[0]!)
    for (const phone of phones) phone.send('score', 1)
    await reach(room, 'result')
    phones[1]!.send('next', null)
    await sleep(50)
    expect(room.state.phase).toBe('result')
    await sleep(120)
    phones[1]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
  })
})

describe('6. wejścia i wyjścia', () => {
  test('kto dołączy w trakcie, widzi fazę i gra od następnej rundy', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    await startPlay(room, phones[0]!, 'shot')
    const celina = await enter(room, 'Celina')
    await expect.poll(() => (celina.state as GameRoom['state']).phase).toBe('play')
    expect(player(room, 'Celina').playing).toBe(false)
    celina.send('score', -5)
    phones[0]!.send('score', 1)
    phones[1]!.send('score', 2)
    await reach(room, 'result')
    expect(player(room, 'Celina')).toMatchObject({ shots: 0, points: 0 })
    expect(player(room, 'Bartek').gained).toBe(1)

    phones[0]!.send('next', null)
    await reach(room, 'play')
    expect(player(room, 'Celina').playing).toBe(true)
  })

  test('kto wróci w trakcie minigry, może dograć', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    await startPlay(room, anna, 'shot')
    await drop(bartek)
    await expect.poll(() => player(room, 'Bartek').sessionId).toBe('')
    expect(room.state.phase).toBe('play')

    const back = await enter(room, 'Bartek')
    await expect.poll(() => (back.state as GameRoom['state']).phase).toBe('play')
    back.send('score', 9)
    await expect.poll(() => player(room, 'Bartek').done).toBe(true)
    anna.send('score', 1)
    await reach(room, 'result')
    expect(player(room, 'Bartek').gained).toBe(1)
  })

  test('kto wróci po oddaniu wyniku, nie gra drugi raz', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    await startPlay(room, anna)
    bartek.send('score', 1)
    await expect.poll(() => player(room, 'Bartek').done).toBe(true)
    await drop(bartek)
    const back = await enter(room, 'Bartek')
    back.send('score', 100)
    anna.send('score', 50)
    await reach(room, 'result')
    expect(player(room, 'Anna').gained).toBe(1)
  })

  test('wyjście i rozłączenie nie wieszają rundy', async () => {
    const { room, phones } = await table('Anna', 'Bartek', 'Celina', 'Darek')
    await startPlay(room, phones[0]!, 'shot')
    phones[0]!.send('score', 1)
    phones[1]!.send('score', 2)
    await expect.poll(() => player(room, 'Bartek').done).toBe(true)
    await phones[2]!.leave()
    await drop(phones[3]!)
    await reach(room, 'result')
    expect(player(room, 'Darek').shots).toBe(1)
    expect(player(room, 'Bartek').gained).toBe(2)
  })

  test('nieobecny przez całą minigrę nie bierze udziału w rundzie', async () => {
    const { room, phones } = await table('Anna', 'Bartek', 'Celina')
    // Koło kręci się na tyle długo, żeby serwer zauważył rozłączenie także na obciążonym komputerze.
    room.wheelMs = 1000
    phones[0]!.send('start', null)
    await reach(room, 'wheel')
    await drop(phones[2]!)
    await expect.poll(() => player(room, 'Celina').sessionId, { interval: 5 }).toBe('')
    expect(room.state.phase).toBe('wheel')
    await reach(room, 'play')
    room.state.stake = 'shot'
    phones[0]!.send('score', 1)
    phones[1]!.send('score', 2)
    await reach(room, 'result')
    expect(player(room, 'Celina')).toMatchObject({ playing: false, shots: 0 })
    expect(player(room, 'Anna').shots).toBe(1)
  })

  test('gdy znikną wszyscy, runda czeka na powrót do końca czasu', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    room.games = [fake('a', { durationMs: 250 })]
    await startPlay(room, phones[0]!)
    for (const phone of phones) await drop(phone)
    await sleep(60)
    expect(room.state.phase).toBe('play')
    await reach(room, 'result')
  })

  test.each(['wheel', 'play', 'result'])('gdy zostanie jedna osoba, gra wraca do lobby: %s', async (phase) => {
    const { room, phones } = await table('Anna', 'Bartek')
    if (phase === 'wheel') room.wheelMs = 100
    phones[0]!.send('start', null)
    await reach(room, phase === 'result' ? 'play' : phase)
    if (phase === 'result') for (const phone of phones) phone.send('score', 1)
    await reach(room, phase)
    await phones[1]!.leave()
    await reach(room, 'lobby')
    await sleep(120)
    expect([room.state.phase, room.state.round]).toEqual(['lobby', 0])
  })

  test('po zmianie kodu serwera w trakcie rundy odliczanie rusza od nowa', async () => {
    const { room, phones } = await table('Anna', 'Bartek')
    room.wheelMs = 60_000
    phones[0]!.send('start', null)
    await reach(room, 'wheel')
    room.wheelMs = 20
    room.onRestoreRoom(room.onCacheRoom())
    await reach(room, 'play')
  })
})
