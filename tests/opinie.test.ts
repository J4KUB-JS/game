import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { ROOM_NAME } from '../src/shared/config.ts'
import { DEFAULT_SETTINGS } from '../src/shared/settings.ts'
import type { Minigame } from '../src/shared/minigame.ts'
import { cleanNote, MAX_NOTE_LENGTH, opinionsText, summarize, type Opinion } from '../src/shared/opinie.ts'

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

const fake: Minigame = {
  id: 'a',
  name: 'a',
  rule: 'a',
  layouts: ['ffa'],
  durationMs: 60_000,
  mode: 'local',
  View: () => null,
}

async function enter(room: GameRoom, name: string) {
  const client = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol: false })
  client.reconnection.enabled = false
  const replies: Opinion[][] = []
  client.onMessage('opinie', (list: Opinion[]) => replies.push(list))
  return {
    client,
    send: (type: string, payload: unknown = null) => client.send(type, payload),
    /** Pyta serwer o opinie, które ten telefon może teraz zobaczyć. Wcześniejsze wiadomości są już wtedy obsłużone. */
    async ask() {
      await new Promise((resolve) => setTimeout(resolve, 30))
      const before = replies.length
      client.send('opinie', null)
      await expect.poll(() => replies.length, { interval: 5 }).toBeGreaterThan(before)
      return replies.at(-1)!
    },
  }
}
type Phone = Awaited<ReturnType<typeof enter>>

const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)

async function table() {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, skipMs: 0, games: [fake] })
  const phones = [await enter(room, 'Anna'), await enter(room, 'Bartek')] as [Phone, Phone]
  phones[0].send('start')
  await reach(room, 'play')
  return { room, phones }
}

async function toResult(room: GameRoom, phones: Phone[]) {
  await reach(room, 'play')
  for (const phone of phones) phone.send('score', 1)
  await reach(room, 'result')
}

async function toPodium(room: GameRoom, phone: Phone) {
  room.state.round = DEFAULT_SETTINGS.rounds
  phone.send('next')
  await reach(room, 'podium')
}

describe('pokój', () => {
  test('opinię można zmienić, a cudze widać dopiero na podium', async () => {
    const { room, phones } = await table()
    const [anna, bartek] = phones
    await toResult(room, phones)
    anna.send('opinia', { rating: 'slabe', note: 'za trudna' })
    anna.send('opinia', { rating: 'super', note: '  za\u0000\n krótka ' })
    bartek.send('opinia', { rating: 'ujdzie', note: '' })

    const annas = { game: 'a', match: 1, round: 1, name: 'Anna', rating: 'super', note: 'za krótka' }
    expect(await anna.ask()).toEqual([annas])
    expect(await bartek.ask()).toMatchObject([{ name: 'Bartek' }])
    expect(JSON.stringify(room.state)).not.toContain('krótka')

    await toPodium(room, anna)
    expect(await bartek.ask()).toEqual([annas, { ...annas, name: 'Bartek', rating: 'ujdzie', note: '' }])
  })

  test('poza ekranem wyniku opinia przepada, a gracz zostaje w pokoju', async () => {
    const { room, phones } = await table()
    const [anna] = phones
    anna.send('opinia', { rating: 'super', note: 'w trakcie gry' })
    expect(await anna.ask()).toEqual([])
    await toResult(room, phones)
    expect(await anna.ask()).toEqual([])
    await toPodium(room, anna)
    anna.send('opinia', { rating: 'super', note: 'na podium' })
    expect(await anna.ask()).toEqual([])
    expect(anna.client.connection.isOpen).toBe(true)
  })

  test('śmieci są ignorowane i nie psują dobrej opinii', async () => {
    const { room, phones } = await table()
    const [anna] = phones
    await toResult(room, phones)
    anna.send('opinia', { rating: 'super', note: 'dobra' })
    for (const junk of [null, 7, 'super', [], {}, { rating: 'hit', note: '' }, { rating: 'super', note: 5 }, { rating: 'toString', note: '' }])
      anna.send('opinia', junk)
    expect(await anna.ask()).toMatchObject([{ rating: 'super', note: 'dobra' }])
    expect(anna.client.connection.isOpen).toBe(true)
  })

  test('sama notatka też się liczy, a pusta opinia znika', async () => {
    const { room, phones } = await table()
    const [anna] = phones
    await toResult(room, phones)
    anna.send('opinia', { rating: null, note: 'x'.repeat(500) })
    expect(await anna.ask()).toMatchObject([{ rating: null, note: 'x'.repeat(MAX_NOTE_LENGTH) }])
    anna.send('opinia', { rating: null, note: ' ' })
    expect(await anna.ask()).toEqual([])
  })

  test('po powrocie gracz dostaje swoją opinię, a po wyjściu na dobre opinia zostaje', async () => {
    const { room, phones } = await table()
    const [anna, bartek] = phones
    await enter(room, 'Celina')
    await toResult(room, phones)
    bartek.send('opinia', { rating: 'slabe', note: 'nudna' })
    await bartek.ask()
    await bartek.client.leave(false)
    const back = await enter(room, 'Bartek')
    expect(await back.ask()).toMatchObject([{ note: 'nudna' }])
    await back.client.leave()
    await toPodium(room, anna)
    expect(await anna.ask()).toMatchObject([{ name: 'Bartek', note: 'nudna' }])
  })

  test('opinie przeżywają rewanż i zmianę kodu serwera', async () => {
    const { room, phones } = await table()
    const [anna] = phones
    await toResult(room, phones)
    anna.send('opinia', { rating: 'super', note: 'pierwsza' })
    await anna.ask()
    await toPodium(room, anna)
    anna.send('rematch')
    await toResult(room, phones)
    room.onRestoreRoom(JSON.parse(JSON.stringify(room.onCacheRoom())))
    expect(await anna.ask()).toEqual([])
    anna.send('opinia', { rating: 'slabe', note: 'druga' })
    await anna.ask()
    await toPodium(room, anna)
    // Ta sama gra i ten sam numer rundy, ale inny mecz.
    expect(await anna.ask()).toMatchObject([
      { match: 1, round: 1, note: 'pierwsza' },
      { match: 2, round: 1, note: 'druga' },
    ])
  })
})

describe('zestawienie', () => {
  const opinion = (more: Partial<Opinion>): Opinion => ({ game: 'a', match: 1, round: 1, name: 'Anna', rating: null, note: '', ...more })

  test('od najlepiej ocenianej, a gra bez ocen na końcu', () => {
    const list = summarize([
      opinion({ game: 'bez', note: 'nie wiem' }),
      opinion({ game: 'zla', rating: 'slabe' }),
      opinion({ game: 'srednia', rating: 'super' }),
      opinion({ game: 'srednia', rating: 'slabe', name: 'Bartek' }),
      opinion({ game: 'jeden', rating: 'super' }),
      opinion({ game: 'dwa', rating: 'super' }),
      opinion({ game: 'dwa', rating: 'super', round: 5, note: 'jeszcze' }),
    ])
    expect(list.map(({ game }) => game)).toEqual(['dwa', 'jeden', 'srednia', 'zla', 'bez'])
    expect(list[0]).toMatchObject({ votes: { super: 2, ujdzie: 0, slabe: 0 }, notes: [{ note: 'jeszcze', round: 5 }] })
  })

  test('tekst do skopiowania', () => {
    const text = opinionsText(
      [
        opinion({ rating: 'super', note: 'dłuższa', round: 3 }),
        opinion({ rating: 'slabe', name: 'Bartek', match: 2 }),
        opinion({ note: 'za ciemna', name: 'Celina', match: 2 }),
      ],
      (id) => `Gra ${id}`,
    )
    expect(text).toBe(
      ['Opinie o grach', '', 'Gra a', 'Super: 1, Ujdzie: 0, Słabe: 1', '- Anna (runda 3, Super): dłuższa', '- Celina (rewanż, runda 1, bez oceny): za ciemna'].join('\n'),
    )
  })

  test('czyszczenie notatki', () => {
    expect(cleanNote('a\u202eb\u0007 \n\t c')).toBe('ab c')
    expect(cleanNote('👩‍🍳 ok')).toBe('👩‍🍳 ok')
    expect(cleanNote(undefined)).toBe('')
  })
})
