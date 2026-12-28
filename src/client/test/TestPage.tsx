import { useEffect, useRef, useState } from 'react'
import { minigames } from '../../../minigames/index.ts'
import { COLORS, MAX_PLAYERS } from '../../shared/config.ts'
import type { Layout, Minigame, MinigamePlayer } from '../../shared/minigame.ts'
import { MAX_SABOTAGES, SABOTAGES, toggleSabotage, type SabotageId } from '../../shared/sabotage.ts'
import { MinigameStage } from '../MinigameStage.tsx'

const NAMES = ['Ty', 'Ola', 'Bartek', 'Zosia', 'Wojtek', 'Kasia', 'Tomek', 'Ania']
const LAYOUTS: Record<Layout, { name: string; size?: number }> = {
  ffa: { name: 'każdy na każdego' },
  duel: { name: '1 na 1', size: 2 },
  '2v2': { name: '2 na 2', size: 4 },
  '1vRest': { name: 'jeden na resztę' },
}
const TICK_MS = 50

interface Setup {
  id: string
  layout: Layout
  count: number
  meIndex: number
  difficulty: number
  handicap: number
  sabotages: SabotageId[]
}

function makePlayers({ layout, count }: Setup): MinigamePlayer[] {
  return Array.from({ length: LAYOUTS[layout].size ?? count }, (_, i) => ({
    id: `p${i + 1}`,
    name: NAMES[i]!,
    bg: COLORS[i]!.bg,
    ink: COLORS[i]!.ink,
    team: layout === '2v2' ? i % 2 : layout === '1vRest' ? Math.min(i, 1) : i,
  }))
}

/** Odpala jedną minigrę bez pokoju: /?test=<id>. Pozostali gracze są udawani i nic nie robią. */
export function TestPage() {
  const [setup, setSetup] = useState<Setup>(() => {
    const wanted = new URLSearchParams(window.location.search).get('test')
    const game = minigames.find((g) => g.id === wanted) ?? minigames[0]!
    return { id: game.id, layout: game.layouts[0]!, count: 4, meIndex: 0, difficulty: 3, handicap: 0, sabotages: [] }
  })
  const [run, setRun] = useState<{ seed: number } | null>(null)
  const [result, setResult] = useState<string | null>(null)

  const game = minigames.find((g) => g.id === setup.id)!
  const players = makePlayers(setup)
  const me = players[Math.min(setup.meIndex, players.length - 1)]!
  const change = (patch: Partial<Setup>) => setSetup({ ...setup, ...patch })

  if (run) {
    const props = {
      game,
      me,
      players,
      seed: run.seed,
      difficulty: setup.difficulty,
      handicap: setup.handicap,
      sabotages: setup.sabotages,
      onResult: (text: string) => {
        setResult(text)
        setRun(null)
      },
    }
    return game.server ? <SharedRun {...props} /> : <LocalRun {...props} />
  }

  return (
    <main>
      <h1 className="title">Próba minigry</h1>
      {result && (
        <p className="result" role="status">
          {result}
        </p>
      )}
      <button
        type="button"
        className="primary"
        onClick={() => setRun({ seed: Math.floor(Math.random() * 2 ** 31) })}
      >
        {result ? 'Jeszcze raz' : 'Graj'}
      </button>
      <label>
        Minigra
        <select
          value={setup.id}
          onChange={(e) => {
            const next = minigames.find((g) => g.id === e.target.value)!
            window.history.replaceState(null, '', `/?test=${next.id}`)
            setResult(null)
            change({ id: next.id, layout: next.layouts[0]! })
          }}
        >
          {minigames.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Trudność: {setup.difficulty}
        <input type="range" min={1} max={10} value={setup.difficulty} onChange={(e) => change({ difficulty: +e.target.value })} />
      </label>
      <label>
        Utrudnienie lidera: {setup.handicap}
        <input type="range" min={0} max={1} step={0.1} value={setup.handicap} onChange={(e) => change({ handicap: +e.target.value })} />
      </label>
      <h2>Sabotaże, najwyżej {MAX_SABOTAGES} naraz</h2>
      {SABOTAGES.map(({ id, name, description }) => {
        const on = setup.sabotages.includes(id)
        return (
          <label key={id} className="toggle">
            <input
              type="checkbox"
              style={{ flex: 'none' }}
              checked={on}
              disabled={!on && setup.sabotages.length >= MAX_SABOTAGES}
              onChange={() => change({ sabotages: toggleSabotage(setup.sabotages, id) })}
            />
            <span>
              {name}: <span style={{ fontWeight: 400 }}>{description}</span>
            </span>
          </label>
        )
      })}
      <label>
        Układ
        <select value={setup.layout} onChange={(e) => change({ layout: e.target.value as Layout })}>
          {game.layouts.map((layout) => (
            <option key={layout} value={layout}>
              {LAYOUTS[layout].name}
            </option>
          ))}
        </select>
      </label>
      {!LAYOUTS[setup.layout].size && (
        <label>
          Liczba graczy: {setup.count}
          <input type="range" min={setup.layout === '1vRest' ? 3 : 2} max={MAX_PLAYERS} value={setup.count} onChange={(e) => change({ count: +e.target.value })} />
        </label>
      )}
      <label>
        Grasz jako
        <select value={players.indexOf(me)} onChange={(e) => change({ meIndex: +e.target.value })}>
          {players.map((p, i) => (
            <option key={p.id} value={i}>
              {p.name}, drużyna {p.team}
            </option>
          ))}
        </select>
      </label>
    </main>
  )
}

interface RunProps {
  game: Minigame
  me: MinigamePlayer
  players: MinigamePlayer[]
  seed: number
  difficulty: number
  handicap: number
  sabotages: SabotageId[]
  onResult(text: string): void
}

const noop = () => {}

function LocalRun({ onResult, ...props }: RunProps) {
  return (
    <MinigameStage
      {...props}
      send={noop}
      onEnd={(score) => onResult(score === null ? 'Czas minął bez wyniku: ostatnie miejsce' : `Wynik: ${score}`)}
    />
  )
}

/** Udaje serwer: liczy wspólny stan w przeglądarce, tak jak później zrobi to pokój. */
function SharedRun({ onResult, ...props }: RunProps) {
  const { game, me, players, difficulty, seed } = props
  const logic = game.server!
  const [state, setState] = useState(() => logic.init(players, difficulty, seed))
  const live = useRef(state)
  const started = useRef(false)

  useEffect(() => {
    // Czas biegnie dopiero po odliczaniu 3, 2, 1.
    const wait = setTimeout(() => (started.current = true), 3000)
    const loop = setInterval(() => {
      if (!started.current) return
      live.current = logic.tick(live.current, TICK_MS)
      setState(live.current)
      const scores = logic.scores(live.current)
      if (!scores) return
      clearInterval(loop)
      onResult(players.map((p) => `${p.name}: ${scores[p.id]}`).join(', '))
    }, TICK_MS)
    return () => {
      clearTimeout(wait)
      clearInterval(loop)
    }
  }, [])

  return (
    <MinigameStage
      {...props}
      state={state}
      // Przez JSON, bo tak samo przejdzie później przez sieć.
      send={(input) => (live.current = logic.input(live.current, me.id, JSON.parse(JSON.stringify(input))))}
      onEnd={() => {
        const scores = logic.scores(live.current)
        onResult(scores ? players.map((p) => `${p.name}: ${scores[p.id]}`).join(', ') : 'Czas minął, a scores() nadal zwraca null')
      }}
    />
  )
}
