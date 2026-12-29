import type { Level } from '../shared/round.ts'
import { BREAK_CHOICES, LEVEL_CHOICES, ROUND_CHOICES, SHOT_CHOICES, type Breaks, type Settings, type Shots } from '../shared/settings.ts'
import { send, type GameConnection } from './session.ts'
import css from './ustawienia.module.css'

const SHOTS: Record<Shots, [string, string]> = {
  spaced: ['Co kilka rund', 'Kto wypił szota, przy następnej przegranej dostaje zadanie.'],
  every: ['Każda przegrana', 'Pechowiec może wypić kilka szotów pod rząd.'],
  none: ['Bez szotów', 'Za przegraną są tylko zadania.'],
}
const BREAKS: Record<Breaks, string> = { short: 'Krótkie', long: 'Dłuższe' }
const LEVELS: Record<Level, [string, string]> = {
  rising: ['Rosnący', 'Zaczyna się łatwo, a ostatnia gra jest ledwo wykonalna.'],
  easy: ['Łatwy', 'Spokojnie przez cały wieczór.'],
  medium: ['Średni', 'Od pierwszej gry trzeba się postarać.'],
  hard: ['Trudny', 'Ostro od początku, dla wprawionych.'],
}

interface Props {
  room: GameConnection
  settings: Settings
  /** Imię gospodarza, gdy to nie ten telefon. Reszta stołu widzi ustawienia, ale ich nie zmienia. */
  host?: string
}

export function Ustawienia({ room, settings, host }: Props) {
  const change = (next: Partial<Settings>) => send(room, 'settings', next)
  const option = (key: string, label: string, on: boolean, next: Partial<Settings>) => (
    <button key={key} type="button" aria-pressed={on} disabled={host !== undefined} onClick={() => change(next)}>
      {label}
    </button>
  )
  return (
    <section className={`card ${css.settings}`}>
      <h2>Ustawienia wieczoru</h2>
      {host !== undefined && <p className={css.hint}>Zmienia je {host}.</p>}
      <h3>Ile gier</h3>
      <div className={css.options}>{ROUND_CHOICES.map((n) => option(String(n), String(n), n === settings.rounds, { rounds: n }))}</div>
      <h3>Poziom trudności</h3>
      <div className={`${css.options} ${css.four}`}>
        {LEVEL_CHOICES.map((id) => option(id, LEVELS[id][0], id === settings.level, { level: id }))}
      </div>
      <p className={css.hint}>{LEVELS[settings.level][1]}</p>
      <h3>Szoty</h3>
      <div className={css.options}>{SHOT_CHOICES.map((id) => option(id, SHOTS[id][0], id === settings.shots, { shots: id }))}</div>
      <p className={css.hint}>{SHOTS[settings.shots][1]}</p>
      <h3>Pojedynki</h3>
      <div className={css.options}>
        {option('tak', 'Czasem', settings.duels, { duels: true })}
        {option('nie', 'Wcale', !settings.duels, { duels: false })}
      </div>
      <h3>Przerwy między grami</h3>
      <div className={css.options}>{BREAK_CHOICES.map((id) => option(id, BREAKS[id], id === settings.breaks, { breaks: id }))}</div>
    </section>
  )
}
