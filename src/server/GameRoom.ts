import { randomInt } from 'node:crypto'
import { CloseCode, Room, ServerError, type Client } from '@colyseus/core'
import { minigames } from '../../minigames/index.ts'
import {
  CODE_LENGTH,
  CODE_LETTERS,
  COLORS,
  COUNTDOWN_MS,
  EMPTY_ROOM_MS,
  GRACE_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  Reason,
  RESULT_MIN_MS,
  ROUNDS,
  WHEEL_MS,
} from '../shared/config.ts'
import type { SharedLogic } from '../shared/minigame.ts'
import { roundPlayers } from '../shared/layouts.ts'
import type { JoinOptions } from '../shared/messages.ts'
import { cleanName, uniqueName } from '../shared/names.ts'
import { difficultyOf, playable, settle, STAKES, type Phase } from '../shared/round.ts'
import { GameState, Player } from '../shared/state.ts'
import { TASKS } from '../shared/tasks.ts'
import { SharedGame } from './sharedGame.ts'

const CODES_IN_USE = 'game:codes'

const pick = <T>(list: readonly T[]): T => list[randomInt(list.length)]!

/**
 * Miejsce przy stole należy do gracza, nie do połączenia. Kto straci połączenie, odświeży stronę
 * albo zamknie kartę, wchodzi drugi raz tym samym kluczem i dostaje swoje miejsce z powrotem.
 */
export class GameRoom extends Room<{ state: GameState }> {
  // Limit osób pilnuje onJoin. Tu jest zapas, bo wracający gracz przez chwilę ma dwa połączenia.
  maxClients = MAX_PLAYERS * 2
  // Zablokowane telefony całej ekipy nie mogą zamknąć pokoju, robi to dopiero closeWhenEmpty.
  autoDispose = false
  state = new GameState()

  /** Tajny klucz telefonu → id gracza. */
  private seats = new Map<string, string>()
  private nextPlayerId = 1
  private emptyTimer?: NodeJS.Timeout
  emptyRoomMs = EMPTY_ROOM_MS

  /** Odlicza koniec koła albo minigry. W pozostałych fazach pokój czeka na przycisk. */
  private phaseTimer?: NodeJS.Timeout
  private phaseSince = 0
  /** Koniec odliczania 3, 2, 1. */
  private kickoffTimer?: NodeJS.Timeout
  /** Tylko w trakcie minigry `shared`. */
  private sharedGame?: SharedGame
  /** Wyniki tej rundy: id gracza → wynik. */
  private scores = new Map<string, number>()
  /** Kto choć przez chwilę był połączony w trakcie minigry. Nieobecny przez całą grę nie pije. */
  private present = new Set<string>()

  // Pola, a nie stałe, żeby testy mogły je skrócić.
  games = minigames
  wheelMs = WHEEL_MS
  countdownMs = COUNTDOWN_MS
  graceMs = GRACE_MS
  resultMinMs = RESULT_MIN_MS

  messages = {
    color: (client: Client, color: unknown) => {
      const player = this.playerOf(client)
      if (player && this.freeColors().includes(color as number)) player.color = color as number
    },
    noAlcohol: (client: Client, value: unknown) => {
      const player = this.playerOf(client)
      if (player && typeof value === 'boolean') player.noAlcohol = value
    },
    start: (client: Client) => {
      if (this.state.phase === 'lobby' && this.canPlay(client)) this.startEvening()
    },
    score: (client: Client, score: unknown) => {
      const { phase, players } = this.state
      const id = [...players.keys()].find((key) => players.get(key)!.sessionId === client.sessionId)
      const player = players.get(id ?? '')
      if (phase !== 'play' || !id || !player?.playing || player.done) return
      if (this.game()?.mode === 'shared') return
      if (typeof score !== 'number' || !Number.isFinite(score)) return
      this.scores.set(id, score)
      player.done = true
      this.finishWhenAllDone()
    },
    input: (client: Client, input: unknown) => {
      const [id, player] = [...this.state.players].find(([, p]) => p.sessionId === client.sessionId) ?? []
      if (id && player?.playing) this.sharedGame?.input(id, input)
    },
    next: (client: Client) => {
      if (this.state.phase !== 'result' || !this.canPlay(client)) return
      if (Date.now() - this.phaseSince < this.resultMinMs) return
      if (this.state.round >= ROUNDS) this.enterPhase('podium')
      else this.startRound()
    },
    rematch: (client: Client) => {
      if (this.state.phase === 'podium' && this.canPlay(client)) this.startEvening()
    },
  }

  async onCreate() {
    // Pokój przywracany po zmianie kodu w `npm run dev` ma już swój kod z czterech liter.
    if (this.roomId.length === CODE_LENGTH) await this.presence.sadd(CODES_IN_USE, this.roomId)
    else this.roomId = await this.reserveCode()
    this.closeWhenEmpty()
  }

  onJoin(client: Client, options?: Partial<JoinOptions>) {
    const key = options?.key
    if (typeof key !== 'string' || key.length < 16 || key.length > 64) {
      throw new ServerError(Reason.BAD_KEY, 'Brak klucza telefonu')
    }
    clearTimeout(this.emptyTimer)

    const known = this.state.players.get(this.seats.get(key) ?? '')
    if (known) {
      const previous = this.clients.find((c) => c.sessionId === known.sessionId)
      known.sessionId = client.sessionId
      if (this.state.phase === 'play') this.present.add(this.seats.get(key)!)
      previous?.leave(Reason.TAKEN_OVER)
      return
    }

    const name = cleanName(options?.name)
    try {
      if (!name) throw new ServerError(Reason.BAD_NAME, 'Brak imienia')
      if (this.state.players.size >= MAX_PLAYERS) {
        throw new ServerError(Reason.ROOM_FULL, 'Pokój jest pełny')
      }
    } catch (error) {
      this.closeWhenEmpty()
      throw error
    }

    const id = `p${this.nextPlayerId++}`
    this.seats.set(key, id)
    this.state.players.set(id, new Player().assign({
      name: uniqueName(name, [...this.state.players.values()].map((p) => p.name)),
      color: this.freeColors()[0]!,
      noAlcohol: options?.noAlcohol === true,
      sessionId: client.sessionId,
    }))
  }

  onLeave(client: Client, code?: number) {
    for (const [id, player] of this.state.players) {
      // Stare połączenie gracza, który już wrócił nowym, niczego nie zmienia.
      if (player.sessionId !== client.sessionId) continue
      if (code === CloseCode.CONSENTED) this.removePlayer(id)
      else player.sessionId = ''
    }
    if (this.state.phase !== 'lobby' && this.state.players.size < MIN_PLAYERS) this.backToLobby()
    else this.finishWhenAllDone()
    this.closeWhenEmpty()
  }

  async onDispose() {
    clearTimeout(this.emptyTimer)
    clearTimeout(this.phaseTimer)
    clearTimeout(this.kickoffTimer)
    this.sharedGame?.stop()
    await this.presence.srem(CODES_IN_USE, this.roomId)
  }

  // Tylko `npm run dev`: po zmianie kodu serwera pokój wraca razem z miejscami graczy.
  onCacheRoom() {
    return {
      seats: [...this.seats],
      nextPlayerId: this.nextPlayerId,
      scores: [...this.scores],
      present: [...this.present],
      sharedMs: this.sharedGame?.elapsedMs ?? 0,
    }
  }

  onRestoreRoom(cached: ReturnType<GameRoom['onCacheRoom']>) {
    this.seats = new Map(cached.seats)
    this.nextPlayerId = cached.nextPlayerId
    this.scores = new Map(cached.scores)
    this.present = new Set(cached.present)
    // Stan pokoju już wrócił, ale odliczanie fazy zginęło ze starym serwerem.
    this.enterPhase(this.state.phase)
    // Wspólna gra idzie dalej od ostatniego stanu, bez drugiego odliczania.
    const { shared } = this.state
    if (shared) this.startShared(() => JSON.parse(shared), cached.sharedMs)
  }

  /** Nową rundę zaczyna gracz przy stole i tylko wtedy, gdy ma z kim grać. */
  private canPlay(client: Client) {
    return this.playerOf(client) !== undefined && this.connected().length >= MIN_PLAYERS
  }

  private connected() {
    return [...this.state.players].filter(([, player]) => player.sessionId).map(([id]) => id)
  }

  private enterPhase(phase: Phase) {
    clearTimeout(this.phaseTimer)
    clearTimeout(this.kickoffTimer)
    this.sharedGame?.stop()
    this.sharedGame = undefined
    if (phase !== 'play') this.state.shared = ''
    this.state.phase = phase
    this.phaseSince = Date.now()
    if (phase === 'wheel') this.phaseTimer = setTimeout(() => this.startPlay(), this.wheelMs)
    if (phase === 'play') {
      const { durationMs = 0, mode } = this.game() ?? {}
      this.kickoffTimer = setTimeout(() => this.kickOff(), this.countdownMs)
      // Wspólna gra liczy czas sama, a na wynik z telefonu nie czeka.
      if (mode === 'shared') return
      this.phaseTimer = setTimeout(() => this.finishRound(), this.countdownMs + durationMs + this.graceMs)
    }
  }

  private game() {
    return this.games.find((game) => game.id === this.state.gameId)
  }

  private kickOff() {
    const { difficulty, seed } = this.state
    this.startShared((logic) => logic.init(roundPlayers(this.state.players), difficulty, seed))
  }

  private startShared(init: (logic: SharedLogic) => unknown, elapsedMs = 0) {
    const game = this.game()
    clearTimeout(this.kickoffTimer)
    if (game?.mode !== 'shared' || !game.server) return
    const logic = game.server
    this.sharedGame = new SharedGame({
      logic,
      durationMs: game.durationMs,
      onState: (json) => {
        this.state.shared = json
        // Od razu, a nie przy najbliższej okazji: dwa niezależne zegary dawałyby nierówny ruch.
        this.broadcastPatch()
      },
      onEnd: (scores) => {
        // Bez wyników runda przepada: nikt nie pije i nikt nie dostaje punktów.
        if (!scores) this.present.clear()
        for (const [id, score] of Object.entries(scores ?? {})) if (Number.isFinite(score)) this.scores.set(id, score)
        this.finishRound()
      },
    })
    this.sharedGame.start(() => init(logic), elapsedMs)
  }

  private startEvening() {
    for (const player of this.state.players.values()) player.points = 0
    this.state.round = 0
    this.startRound()
  }

  private startRound() {
    const { state } = this
    const pool = playable(this.games)
    const fresh = pool.filter((game) => game.id !== state.gameId)
    state.round++
    state.gameId = pick(fresh.length ? fresh : pool).id
    state.stake = pick(STAKES)
    state.task = pick(TASKS)
    state.difficulty = difficultyOf(state.round)
    state.seed = randomInt(2 ** 31)
    this.scores.clear()
    this.present.clear()
    for (const player of state.players.values()) {
      player.assign({ playing: true, done: false, gained: 0, sips: 0, hasTask: false, gives: false })
    }
    this.enterPhase('wheel')
  }

  private startPlay() {
    this.present = new Set(this.connected())
    this.enterPhase('play')
  }

  private finishWhenAllDone() {
    if (this.state.phase !== 'play') return
    const online = [...this.state.players.values()].filter((p) => p.playing && p.sessionId)
    // Gdy zniknęli wszyscy, czekamy do końca czasu: może ktoś zdąży wrócić.
    if (online.length > 0 && online.every((p) => p.done)) this.finishRound()
  }

  private finishRound() {
    const { players, stake } = this.state
    for (const [id, player] of players) if (!this.present.has(id)) player.playing = false
    const entries = [...players]
      .filter(([, player]) => player.playing)
      .map(([id, { noAlcohol }]) => ({ id, noAlcohol, score: this.scores.get(id) ?? null }))
    for (const [id, verdict] of settle(entries, stake)) {
      const player = players.get(id)!
      player.assign(verdict)
      player.points += verdict.gained
    }
    this.enterPhase('result')
  }

  private backToLobby() {
    for (const player of this.state.players.values()) player.playing = false
    this.state.round = 0
    this.enterPhase('lobby')
  }

  private playerOf(client: Client) {
    return [...this.state.players.values()].find((p) => p.sessionId === client.sessionId)
  }

  private freeColors() {
    const taken = new Set([...this.state.players.values()].map((p) => p.color))
    return COLORS.map((_, i) => i).filter((i) => !taken.has(i))
  }

  private removePlayer(id: string) {
    this.state.players.delete(id)
    for (const [key, playerId] of this.seats) if (playerId === id) this.seats.delete(key)
  }

  private closeWhenEmpty() {
    clearTimeout(this.emptyTimer)
    const online = [...this.state.players.values()].some((p) => p.sessionId)
    if (!online) this.emptyTimer = setTimeout(() => this.disconnect(), this.emptyRoomMs)
  }

  private async reserveCode() {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
      if (await this.presence.sismember(CODES_IN_USE, code)) continue
      await this.presence.sadd(CODES_IN_USE, code)
      return code
    }
  }
}
