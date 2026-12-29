import { randomInt, randomUUID } from 'node:crypto'
import { CloseCode, Room, ServerError, type AuthContext, type Client } from '@colyseus/core'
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
  SKIP_MS,
  VERSION,
  WHEEL_MS,
} from '../shared/config.ts'
import { hasPenalty, hostOf, todosOf, witnessesOf } from '../shared/actions.ts'
import { BOT_NAMES, botSession, cleanPlan, isBot, type DevAction, type DevMessage, type Plan } from '../shared/dev.ts'
import { handicapOf } from '../shared/handicap.ts'
import type { SharedLogic } from '../shared/minigame.ts'
import {
  drawGame,
  drawTeams,
  DUEL_GAP,
  hasBets,
  isLineupReady,
  layoutsFor,
  roundPlayers,
  settleBet,
  settleLayout,
} from '../shared/layouts.ts'
import type { JoinOptions } from '../shared/messages.ts'
import { cleanName, uniqueName } from '../shared/names.ts'
import { difficultyOf, type Phase } from '../shared/round.ts'
import { Opinions } from '../shared/opinie.ts'
import { canHit, SABOTAGES, winnersOf, type Hit } from '../shared/sabotage.ts'
import { cleanSettings, getsTask, wheelFor } from '../shared/settings.ts'
import { GameState, HitState, Player } from '../shared/state.ts'
import { TASKS } from '../shared/tasks.ts'
import { dziennik } from './baza.ts'
import { checkCode } from './kod.ts'
import { Podglad } from './podglad.ts'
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
  private podglad = new Podglad(this, () => this.game()?.mode === 'local')
  /** Wyniki tej rundy: id gracza → wynik. */
  private scores = new Map<string, number>()
  /** Kto choć przez chwilę był połączony w trakcie minigry. Nieobecny przez całą grę nie pije. */
  private present = new Set<string>()
  private opinions = new Opinions()
  /** Klucz tego pokoju w bazie, bo kody pokoi się powtarzają. */
  private evening: string = randomUUID()
  dziennik = dziennik

  /** Gry, które już były w tym pokoju, i ile rund temu był pojedynek. Rewanż gra dalej tymi, których nie było. */
  private played: string[] = []
  private sinceDuel = DUEL_GAP

  /** Połączenia, które podały kod trybu dev. */
  private devs = new Set<string>()
  /** Zamówiona runda i kto ją zamówił. Znika, gdy ruszy jej minigra. */
  private plan?: Plan & { by: string }
  private planUsed = false
  /** Tę rundę zmienił tryb dev, więc nie liczy się do statystyk. */
  private devRound = false
  private botTimer?: NodeJS.Timeout

  // Pola, a nie stałe, żeby testy mogły je skrócić.
  games = minigames
  /** Bez tego czas koła wynika z ustawień pokoju. */
  wheelMs?: number
  countdownMs = COUNTDOWN_MS
  graceMs = GRACE_MS
  resultMinMs = RESULT_MIN_MS
  skipMs = SKIP_MS
  /** Tyle zastanawia się udawany gracz. */
  botMs = 1_500

  messages = {
    color: (client: Client, color: unknown) => {
      const player = this.playerOf(client)
      if (player && this.freeColors().includes(color as number)) player.color = color as number
    },
    noAlcohol: (client: Client, value: unknown) => {
      const player = this.playerOf(client)
      if (player && typeof value === 'boolean') player.noAlcohol = value
    },
    settings: (client: Client, change: unknown) => {
      const { state } = this
      if (state.phase !== 'lobby' || this.idOf(client) !== hostOf(state.players)) return
      const { rounds, shots, duels, breaks, level } = state
      state.assign(cleanSettings({ rounds, shots, duels, breaks, level }, change))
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
      this.podglad.stop(id)
      this.finishWhenAllDone()
    },
    sabotage: (client: Client, choice: unknown) => this.chooseSabotage(client, choice),
    give: (client: Client, target: unknown) => {
      const { phase, gift, players } = this.state
      const giver = this.playerOf(client)
      const taker = typeof target === 'string' ? players.get(target) : undefined
      if (phase !== 'result' || gift || !giver?.gives || !taker || taker.gives) return
      this.state.gift = target as string
      const hasTask = this.mustDoTask(taker)
      taker.assign({ hasTask, shots: hasTask ? 0 : 1 })
      this.rememberDrink(taker)
    },
    claim: (client: Client) => {
      const player = this.playerOf(client)
      if (this.state.phase === 'result' && player && hasPenalty(player)) player.claimed = true
    },
    confirm: (client: Client, target: unknown) => {
      const { phase, players } = this.state
      const id = this.idOf(client)
      const loser = typeof target === 'string' ? players.get(target) : undefined
      if (phase !== 'result' || !id || !loser?.claimed) return
      if (witnessesOf([...players], target as string).includes(id)) loser.confirmed = true
    },
    input: (client: Client, input: unknown) => {
      const [id, player] = [...this.state.players].find(([, p]) => p.sessionId === client.sessionId) ?? []
      if (id && player?.playing) this.sharedGame?.input(id, input)
    },
    watch: (client: Client, target: unknown) => this.podglad.watch(client, target),
    frame: (client: Client, frame: unknown) => this.podglad.frame(client, frame),
    bet: (client: Client, team: unknown) => {
      const player = this.playerOf(client)
      if (!this.state.betsOpen || !player || player.playing) return
      if (team === 0 || team === 1) player.bet = team
    },
    next: (client: Client) => {
      if (this.state.phase !== 'result' || !this.canPlay(client)) return
      if (Date.now() - this.phaseSince < this.resultMinMs) return
      const { players, gift, round, rounds } = this.state
      const waiting = todosOf([...players], gift, round >= rounds).length > 0
      if (waiting && Date.now() - this.phaseSince < this.skipMs) return
      if (round >= rounds) this.enterPhase('podium')
      else this.startRound()
    },
    rematch: (client: Client) => {
      if (this.state.phase === 'podium' && this.canPlay(client)) this.startEvening()
    },
    opinia: (client: Client, draft: unknown) => {
      // Odpowiedź potwierdza zapis.
      const written = this.opinions.write(this.state, client.sessionId, draft)
      if (!written) return
      this.sendOpinions(client)
      const { key, opinion } = written
      const id = `${this.evening}/${key}`
      if (opinion) this.dziennik.opinion({ id, evening: this.evening, version: VERSION, at: new Date(), dev: this.devRound, ...opinion })
      else this.dziennik.removeOpinion(id)
    },
    opinie: (client: Client) => this.sendOpinions(client),
    dev: (client: Client, action: unknown) => this.handleDev(client, (action ?? {}) as Partial<DevAction>),
  }

  async onCreate() {
    // Pokój przywracany po zmianie kodu w `npm run dev` ma już swój kod z czterech liter.
    if (this.roomId.length === CODE_LENGTH) await this.presence.sadd(CODES_IN_USE, this.roomId)
    else this.roomId = await this.reserveCode()
    this.closeWhenEmpty()
  }

  /** Adres telefonu, żeby liczyć pomyłki w kodzie trybu dev. Zostaje w `client.auth`. */
  onAuth(_client: Client, _options: unknown, { headers, ip }: AuthContext) {
    const proxied = headers instanceof Headers ? headers.get('x-real-ip') : (headers as Record<string, unknown>)?.['x-real-ip']
    return { from: String(proxied ?? ip ?? '') }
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
      this.podglad.drop(this.seats.get(key)!)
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

    this.seats.set(key, this.addPlayer(name, options?.noAlcohol === true, client.sessionId))
  }

  private addPlayer(name: string, noAlcohol: boolean, sessionId?: string) {
    const id = `p${this.nextPlayerId++}`
    // Kto dołącza później, zaczyna od najmniejszej liczby rund, żeby nie grał teraz w każdej.
    const others = [...this.state.players.values()]
    const least = (key: 'plays' | 'solos') => (others.length ? Math.min(...others.map((p) => p[key])) : 0)
    this.state.players.set(id, new Player().assign({
      name: uniqueName(name, [...this.state.players.values()].map((p) => p.name)),
      color: this.freeColors()[0]!,
      noAlcohol,
      sessionId: sessionId ?? botSession(id),
      plays: least('plays'),
      solos: least('solos'),
    }))
    return id
  }

  onLeave(client: Client, code?: number) {
    this.devs.delete(client.sessionId)
    for (const [id, player] of this.state.players) {
      // Stare połączenie gracza, który już wrócił nowym, niczego nie zmienia.
      if (player.sessionId !== client.sessionId) continue
      this.podglad.drop(id)
      if (code === CloseCode.CONSENTED) this.removePlayer(id)
      else player.sessionId = ''
    }
    // Sami udawani gracze nie mają po co grać.
    if (this.bots().length === this.state.players.size) this.setBots(0)
    this.afterLeaving()
    this.closeWhenEmpty()
  }

  private afterLeaving() {
    if (this.state.phase !== 'lobby' && this.state.players.size < MIN_PLAYERS) this.backToLobby()
    else this.finishWhenAllDone()
  }

  async onDispose() {
    clearTimeout(this.emptyTimer)
    clearTimeout(this.phaseTimer)
    clearTimeout(this.kickoffTimer)
    clearTimeout(this.botTimer)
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
      played: this.played,
      sinceDuel: this.sinceDuel,
      opinions: this.opinions.save(),
      evening: this.evening,
      plan: this.plan,
      devRound: this.devRound,
      sharedMs: this.sharedGame?.elapsedMs ?? 0,
    }
  }

  onRestoreRoom(cached: ReturnType<GameRoom['onCacheRoom']>) {
    this.seats = new Map(cached.seats)
    this.nextPlayerId = cached.nextPlayerId
    this.scores = new Map(cached.scores)
    this.present = new Set(cached.present)
    this.played = cached.played
    this.sinceDuel = cached.sinceDuel
    this.opinions = new Opinions(cached.opinions)
    this.evening = cached.evening
    this.plan = cached.plan
    this.devRound = cached.devRound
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
    clearTimeout(this.botTimer)
    this.sharedGame?.stop()
    this.sharedGame = undefined
    this.podglad.clear()
    if (phase !== 'play') this.state.shared = ''
    if (phase !== 'play' && phase !== 'wheel') this.state.betsOpen = false
    this.state.phase = phase
    this.phaseSince = Date.now()
    if (phase === 'result') this.botTimer = setTimeout(() => this.botsReact(), this.botMs)
    if (phase === 'wheel') this.phaseTimer = setTimeout(() => this.startPlay(), this.wheelMs ?? WHEEL_MS[this.state.breaks])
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
    this.state.betsOpen = false
    const { difficulty, seed } = this.state
    this.startShared((logic) => logic.init(roundPlayers(this.state.players), difficulty, seed))
    // Grają sami udawani gracze, więc nie ma na kogo czekać.
    const playing = [...this.state.players.values()].filter((p) => p.playing)
    if (this.game()?.mode === 'local' && playing.every((p) => isBot(p.sessionId))) {
      this.botTimer = setTimeout(() => this.finishRound(), this.botMs * 2)
    }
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

  private sendOpinions(client: Client) {
    client.send('opinie', this.opinions.visibleTo(this.state, client.sessionId))
  }

  private startEvening() {
    for (const player of this.state.players.values()) player.assign({ points: 0, plays: 0, solos: 0, justDrank: false })
    this.opinions.nextMatch()
    this.state.round = 0
    this.startRound()
  }

  private startRound() {
    this.state.round++
    this.devRound = false
    this.drawRound()
  }

  /** Kręci kołem. Drugi raz w tej samej rundzie, gdy do końca kręcenia zabrakło kogoś z wylosowanych. */
  private drawRound() {
    const { state } = this
    const here = this.connected().length
    const plan = this.fittingPlan(here)
    this.planUsed = plan !== undefined
    this.devRound ||= this.planUsed || this.bots().length > 0
    const draw = plan?.draw ?? drawGame(this.games, here, { played: this.played, sinceDuel: this.sinceDuel, duels: state.duels })
    if (!draw) return this.backToLobby()
    if (draw.again) this.played = []
    state.gameId = draw.game.id
    state.layout = draw.layout
    state.gift = ''
    state.betsOpen = hasBets(state.layout)
    state.stake = pick(wheelFor(state.shots))
    state.task = pick(TASKS)
    state.difficulty = plan?.trudnosc ?? difficultyOf(state.round, state.rounds, state.level)
    state.seed = randomInt(2 ** 31)
    this.scores.clear()
    this.present.clear()
    // W układzie każdy na każdego miejsce ma też rozłączony, bo może zdążyć wrócić.
    const seats = [...state.players].filter(([, player]) => player.sessionId || state.layout === 'ffa')
    const teams = drawTeams(state.layout, seats.map(([id, { plays, solos }]) => ({ id, plays: id === plan?.by ? -1 : plays, solos })))
    for (const [id, player] of state.players) {
      player.assign({ playing: teams.has(id), team: teams.get(id) ?? 0, bet: -1 })
      player.assign({ done: false, gained: 0, shots: 0, hasTask: false, gives: false, won: false })
      player.assign({ claimed: false, confirmed: false, picked: false })
    }
    for (const [id, player] of state.players) {
      const others = [...state.players].filter(([other]) => other !== id).map(([, { points }]) => points)
      player.handicap = handicapOf(player.points, others)
    }
    if (plan?.sabotaze.length) {
      this.keepHits((hit) => hit.target !== plan.by)
      for (const sabotage of plan.sabotaze) state.hits.set(`dev/${sabotage}`, new HitState().assign({ target: plan.by, sabotage, by: 'Tryb dev' }))
    }
    // Kto nie gra w tej rundzie, tego sabotaż nie dotyczy i nie przechodzi na później.
    this.keepHits((hit) => state.players.get(hit.target)?.playing === true)
    if (state.betsOpen) for (const player of this.bots()) if (!player.playing) player.bet = randomInt(2)
    this.enterPhase('wheel')
  }

  private startPlay() {
    const { players, layout } = this.state
    const here = this.connected()
    const teams = here.map((id) => players.get(id)!).filter((p) => p.playing).map((p) => p.team)
    if (here.length >= MIN_PLAYERS && !isLineupReady(layout, teams)) return this.drawRound()
    for (const player of players.values()) {
      if (!player.playing) continue
      player.plays++
      if (layout === '1vRest' && player.team === 0) player.solos++
    }
    // Dopiero teraz, bo koło może zakręcić się drugi raz i ta gra jednak nie wypadnie.
    this.played.push(this.state.gameId)
    this.sinceDuel = layout === 'duel' ? 0 : this.sinceDuel + 1
    this.present = new Set(here)
    if (this.planUsed) this.plan = undefined
    this.planUsed = false
    for (const client of this.clients) if (this.devs.has(client.sessionId)) this.replyDev(client, 'ok')
    this.enterPhase('play')
  }

  private finishWhenAllDone() {
    if (this.state.phase !== 'play') return
    const playing = [...this.state.players.values()].filter((p) => p.playing)
    // Przeciwnicy wyszli na dobre, więc nie ma już z kim grać.
    if (new Set(playing.map((p) => p.team)).size < 2) return this.finishRound()
    // Udawani gracze nie kończą przed ludźmi, wynik dostają na końcu.
    const online = playing.filter((p) => p.sessionId && !isBot(p.sessionId))
    // Gdy zniknęli wszyscy, czekamy do końca czasu: może ktoś zdąży wrócić.
    if (online.length > 0 && online.every((p) => p.done)) this.finishRound()
  }

  private finishRound() {
    const { players, stake, layout } = this.state
    // We wspólnej grze udawani gracze stoją bez ruchu, a wynik i tak liczy minigra.
    if (this.game()?.mode === 'local') this.sampleScores((player) => isBot(player.sessionId))
    for (const [id, player] of players) if (!this.present.has(id)) player.playing = false
    const entries = [...players]
      .filter(([, player]) => player.playing)
      .map(([id, player]) => ({ id, noAlcohol: this.mustDoTask(player), team: player.team, score: this.scores.get(id) ?? null }))
    this.saveRound(entries.map(({ id }) => id))
    const verdicts = settleLayout(layout, entries, stake)
    const winner = entries.find(({ id }) => verdicts.get(id)!.gained > 0)?.team
    for (const [id, player] of players) {
      const verdict = verdicts.get(id) ?? settleBet(player.bet, winner, this.mustDoTask(player))
      player.assign(verdict)
      player.points += verdict.gained
      this.rememberDrink(player)
    }
    for (const id of winnersOf(verdicts)) players.get(id)!.won = true
    // Sabotaże tej rundy już zadziałały, teraz zwycięzcy wybierają nowe.
    this.state.hits.clear()
    this.enterPhase('result')
  }

  /** Do statystyk gier, bez imion. */
  private saveRound(ids: string[]) {
    const { round, gameId: game, layout, difficulty, players } = this.state
    const match = this.opinions.matchNumber
    this.dziennik.round({
      id: `${this.evening}/${match}/${round}`,
      evening: this.evening,
      match,
      round,
      game,
      version: VERSION,
      at: new Date(),
      dev: this.devRound,
      layout,
      difficulty,
      players: ids.length,
      atTable: this.connected().length,
      durationMs: Math.max(0, Date.now() - this.phaseSince - this.countdownMs),
      scores: ids.map((id) => ({
        team: players.get(id)!.team,
        handicap: players.get(id)!.handicap,
        score: this.scores.get(id) ?? null,
      })),
    })
  }

  private handleDev(client: Client, action: Partial<DevAction>) {
    if (action.akcja === 'wejdz') {
      const verdict = checkCode(action.kod, client.auth?.from ?? '')
      if (verdict === 'ok') this.devs.add(client.sessionId)
      return this.replyDev(client, verdict)
    }
    const by = this.idOf(client)
    if (!by || !this.devs.has(client.sessionId)) return this.replyDev(client, 'zly')
    if (action.akcja === 'plan') {
      const plan = cleanPlan(action.plan, this.games)
      this.plan = plan ? { ...plan, by } : undefined
      this.planUsed = false
    }
    if (action.akcja === 'boty' && Number.isInteger(action.ile)) this.setBots(action.ile!)
    if (action.akcja === 'dalej') this.skipPhase()
    if (action.akcja === 'podium' && this.state.phase !== 'lobby') this.enterPhase('podium')
    this.replyDev(client, 'ok')
  }

  private replyDev(client: Client, wynik: DevMessage['wynik']) {
    const { by: _, ...plan } = this.plan ?? { by: '' }
    client.send('dev', { wynik, plan: wynik === 'ok' && this.plan ? (plan as Plan) : null } satisfies DevMessage)
  }

  private skipPhase() {
    const { phase, round, rounds } = this.state
    if (phase === 'wheel' || phase === 'play') this.devRound = true
    if (phase === 'wheel') return this.startPlay()
    if (phase === 'play') {
      this.sampleScores(() => true)
      return this.finishRound()
    }
    if (phase === 'result' && round >= rounds) return this.enterPhase('podium')
    if (this.connected().length < MIN_PLAYERS) return
    if (phase === 'result') this.startRound()
    else this.startEvening()
  }

  /** Plan, na który starczy osób. Inaczej czeka na następną rundę. */
  private fittingPlan(here: number) {
    const { plan } = this
    const game = this.games.find(({ id }) => id === plan?.gra)
    if (!plan || !game) return
    const layouts = layoutsFor(game, here).filter((layout) => !plan.uklad || layout === plan.uklad)
    return layouts.length ? { ...plan, draw: { game, layout: pick(layouts), again: false } } : undefined
  }

  private bots() {
    return [...this.state.players.values()].filter((player) => isBot(player.sessionId))
  }

  private setBots(count: number) {
    const { players, phase } = this.state
    const bots = [...players].filter(([, player]) => isBot(player.sessionId)).map(([id]) => id)
    const wanted = Math.max(0, Math.min(count, MAX_PLAYERS - (players.size - bots.length)))
    if (wanted !== bots.length && (phase === 'wheel' || phase === 'play')) this.devRound = true
    for (const id of bots.slice(wanted)) this.removePlayer(id)
    for (let i = bots.length; i < wanted; i++) {
      const taken = [...players.values()].map((p) => p.name)
      this.addPlayer(uniqueName(BOT_NAMES.find((name) => !taken.includes(name)) ?? 'Bot', taken), false)
    }
    if (wanted < bots.length) this.afterLeaving()
  }

  /** Wynik podobny do tych, które już są, bo skalę zna tylko minigra. */
  private sampleScores(who: (player: Player) => boolean) {
    const known = [...this.scores.values()]
    const middle = known.reduce((sum, score) => sum + score, 0) / known.length
    for (const [id, player] of this.state.players) {
      if (!player.playing || this.scores.has(id) || !who(player)) continue
      this.scores.set(id, known.length ? middle + (Math.random() - 0.5) * Math.max(1, Math.abs(middle)) : Math.random() * 100)
    }
  }

  /** Udawani gracze odrabiają kary, potwierdzają je i rozdają. Sabotaże odpuszczają, bo ustawia je plan. */
  private botsReact() {
    const { players, gift, round, rounds, phase } = this.state
    if (phase !== 'result' || !this.bots().length) return
    for (const { id, action, target } of todosOf([...players], gift, round >= rounds)) {
      const client = { sessionId: players.get(id)!.sessionId } as Client
      if (!isBot(client.sessionId)) continue
      if (action === 'claim') this.messages.claim(client)
      if (action === 'confirm') this.messages.confirm(client, target)
      if (action === 'sabotage') this.messages.sabotage(client, 'skip')
      if (action === 'give') this.messages.give(client, pick([...players].filter(([, p]) => !p.gives))[0])
    }
    this.botTimer = setTimeout(() => this.botsReact(), this.botMs)
  }

  private mustDoTask({ noAlcohol, justDrank }: Player) {
    return getsTask(this.state.shots, noAlcohol, justDrank)
  }

  private rememberDrink(player: Player) {
    if (hasPenalty(player)) player.justDrank = player.shots > 0
  }

  private chooseSabotage(client: Client, choice: unknown) {
    const { phase, round, rounds, players, hits } = this.state
    const [id, winner] = [...players].find(([, player]) => player.sessionId === client.sessionId) ?? []
    if (phase !== 'result' || round >= rounds || !id || !winner?.won) return
    if (choice === null || choice === 'skip') {
      winner.picked = choice === 'skip'
      return void hits.delete(id)
    }
    const { target, sabotage } = (choice ?? {}) as Partial<Hit>
    if (typeof target !== 'string' || !players.has(target)) return
    if (!sabotage || !SABOTAGES.some((known) => known.id === sabotage)) return
    if (!canHit(hits, id, target, sabotage)) return
    hits.set(id, new HitState().assign({ target, sabotage, by: winner.name }))
    winner.picked = true
  }

  private keepHits(keep: (hit: Hit) => boolean) {
    const { hits } = this.state
    for (const [id, hit] of [...hits]) if (!keep(hit)) hits.delete(id)
  }

  private backToLobby() {
    for (const player of this.state.players.values()) player.playing = false
    this.state.hits.clear()
    this.state.round = 0
    this.enterPhase('lobby')
  }

  private playerOf(client: Client) {
    return [...this.state.players.values()].find((p) => p.sessionId === client.sessionId)
  }

  private idOf(client: Client) {
    return [...this.state.players].find(([, player]) => player.sessionId === client.sessionId)?.[0]
  }

  private freeColors() {
    const taken = new Set([...this.state.players.values()].map((p) => p.color))
    return COLORS.map((_, i) => i).filter((i) => !taken.has(i))
  }

  private removePlayer(id: string) {
    this.state.players.delete(id)
    this.keepHits((hit) => hit.target !== id)
    for (const [key, playerId] of this.seats) if (playerId === id) this.seats.delete(key)
  }

  private closeWhenEmpty() {
    clearTimeout(this.emptyTimer)
    const online = [...this.state.players.values()].some((p) => p.sessionId && !isBot(p.sessionId))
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
