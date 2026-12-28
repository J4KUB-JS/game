import { ColyseusSDK, type Room } from '@colyseus/sdk'
import { useSyncExternalStore } from 'react'
import { CODE_LENGTH, CODE_LETTERS, Reason, ROOM_NAME } from '../shared/config.ts'
import type { ClientMessages, JoinOptions } from '../shared/messages.ts'
import type { GameState } from '../shared/state.ts'
import { storage } from './storage.ts'

export type GameConnection = Room<any, GameState>

export type Session =
  | { status: 'home'; error?: string }
  | { status: 'joining' }
  /** `online: false` znaczy, że telefon zgubił połączenie i sam próbuje wrócić. */
  | { status: 'in'; room: GameConnection; online: boolean }

const CONSENTED = 4000
const ROOM_NOT_FOUND = 522
const RETRY_MS = 1500
const PING_TIMEOUT_MS = 2500

// Serwer gry stoi pod tym samym adresem co strona.
const sdk = new ColyseusSDK(window.location.origin)

let session: Session = { status: 'home' }
const listeners = new Set<() => void>()
/** Rośnie przy każdej zmianie zamiaru gracza, dzięki temu spóźniona odpowiedź niczego nie psuje. */
let attempt = 0

function update(next: Session) {
  session = next
  listeners.forEach((listener) => listener())
}

export function useSession(): Session {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => session,
  )
}

export function cleanCode(value: string): string {
  return Array.from(value.toUpperCase())
    .filter((letter) => CODE_LETTERS.includes(letter))
    .slice(0, CODE_LENGTH)
    .join('')
}

export const roomUrl = (code: string) => `${window.location.origin}/?pokoj=${code}`

export function codeFromUrl(): string {
  return cleanCode(new URLSearchParams(window.location.search).get('pokoj') ?? '')
}

const joinOptions = (): JoinOptions => ({
  key: storage.key,
  name: storage.name,
  noAlcohol: storage.noAlcohol,
})

export function createRoom() {
  return enter(() => sdk.create<GameState>(ROOM_NAME, joinOptions()))
}

export function joinRoom(code: string) {
  return enter(() => sdk.joinById<GameState>(code, joinOptions()))
}

async function enter(connect: () => Promise<GameConnection>) {
  const mine = ++attempt
  update({ status: 'joining' })
  try {
    const room = await connect()
    if (mine !== attempt) return void room.leave()
    attach(room)
  } catch (error) {
    if (mine === attempt) goHome(describe(error))
  }
}

function attach(room: GameConnection) {
  // Powrotem zajmuje się comeBack: działa też po odświeżeniu strony i po długiej blokadzie ekranu.
  room.reconnection.enabled = false
  storage.lastRoom = room.roomId
  window.history.replaceState(null, '', `/?pokoj=${room.roomId}`)
  room.onLeave((code) => {
    // Gdy trwa powrót, serwer sam zamyka to stare połączenie i nie ma to już znaczenia.
    if (session.status !== 'in' || session.room !== room || !session.online) return
    if (code === CONSENTED) goHome()
    else if (code === Reason.TAKEN_OVER) goHome('Grasz już w innej karcie. Zamknij ją albo wróć tutaj.', true)
    else void comeBack(room)
  })
  update({ status: 'in', room, online: true })
}

async function comeBack(lost: GameConnection) {
  const mine = ++attempt
  update({ status: 'in', room: lost, online: false })
  for (let notFound = 0; mine === attempt; ) {
    try {
      const room = await sdk.joinById<GameState>(lost.roomId, joinOptions())
      if (mine !== attempt) return void room.leave()
      return attach(room)
    } catch (error) {
      if (mine !== attempt) return
      // Kilka prób, bo po zmianie kodu w `npm run dev` pokój znika na chwilę i wraca.
      if (codeOf(error) === ROOM_NOT_FOUND && ++notFound === 4) return goHome(describe(error))
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
    }
  }
}

/** Wyjście na dobre: miejsce przy stole się zwalnia. */
export function leaveRoom() {
  const left = session
  goHome()
  if (left.status === 'in') void left.room.leave()
}

export function send<T extends keyof ClientMessages>(room: GameConnection, type: T, payload: ClientMessages[T]) {
  room.send(type, payload)
}

function goHome(error?: string, keepSeat = false) {
  attempt++
  if (!keepSeat) storage.lastRoom = null
  window.history.replaceState(null, '', '/')
  update({ status: 'home', error })
}

const codeOf = (error: unknown) => (error as { code?: number } | undefined)?.code

function describe(error: unknown): string {
  switch (codeOf(error)) {
    case ROOM_NOT_FOUND:
      return 'Nie ma takiego pokoju. Sprawdź kod albo załóż nowy.'
    case Reason.ROOM_FULL:
      return 'Ten pokój jest pełny, gra w nim już 8 osób.'
    case Reason.BAD_NAME:
      return 'Wpisz imię, żeby wejść.'
    default:
      return 'Nie udało się połączyć. Sprawdź internet i spróbuj jeszcze raz.'
  }
}

// iPhone potrafi zerwać połączenie w tle i nic o tym nie powiedzieć. Po powrocie na stronę
// pytamy serwer, a gdy nie odpowie, wchodzimy od nowa na swoje miejsce.
function checkConnection() {
  if (document.visibilityState !== 'visible' || session.status !== 'in' || !session.online) return
  const { room } = session
  const timer = setTimeout(() => {
    if (session.status === 'in' && session.room === room && session.online) void comeBack(room)
  }, PING_TIMEOUT_MS)
  room.ping(() => clearTimeout(timer))
}
document.addEventListener('visibilitychange', checkConnection)
window.addEventListener('online', checkConnection)

// Odświeżona strona: gracz ma miejsce w tym pokoju, więc wraca bez pytania.
const code = codeFromUrl()
if (code && code === storage.lastRoom) void joinRoom(code)
