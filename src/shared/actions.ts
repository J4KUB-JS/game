import { isBot } from './dev.ts'

/**
 * Co stół ma zrobić po rundzie, zanim ruszy dalej: przegrany odrabia karę, zwycięzca ją potwierdza,
 * wybiera sabotaż i komu rozdaje. Tak samo liczy to serwer i telefon.
 */

interface Person {
  sessionId: string
  shots: number
  hasTask: boolean
  gives: boolean
  won: boolean
  claimed: boolean
  confirmed: boolean
  picked: boolean
}

export type Action = 'give' | 'sabotage' | 'claim' | 'confirm'
export interface Todo {
  /** Na kogo czeka stół. */
  id: string
  action: Action
  /** confirm: czyją karę ma potwierdzić. */
  target?: string
}

export const hasPenalty = (person: Pick<Person, 'shots' | 'hasTask'>) => person.shots > 0 || person.hasTask

/** Kto może potwierdzić karę tej osoby: zwycięzca, a gdy go nie ma przy stole, dowolna inna osoba. */
export function witnessesOf(people: [string, Person][], target: string): string[] {
  const others = people.filter(([id, person]) => id !== target && person.sessionId)
  const winners = others.filter(([, person]) => person.won)
  return (winners.length ? winners : others).map(([id]) => id)
}

/** Zostało do zrobienia. Na rozłączonych nikt nie czeka. */
export function todosOf(people: [string, Person][], gift: string, isLastRound: boolean): Todo[] {
  const here = people.filter(([, person]) => person.sessionId)
  const todos: Todo[] = []
  // Zwycięzcy rozdają razem jedną karę, więc wystarczy, że wybierze jeden.
  if (!gift) for (const [id, person] of here) if (person.gives) todos.push({ id, action: 'give' })
  if (!isLastRound) for (const [id, person] of here) if (person.won && !person.picked) todos.push({ id, action: 'sabotage' })
  for (const [id, person] of here) {
    if (!hasPenalty(person) || person.confirmed) continue
    if (!person.claimed) todos.push({ id, action: 'claim' })
    else for (const witness of witnessesOf(people, id)) todos.push({ id: witness, action: 'confirm', target: id })
  }
  return todos
}

/** Ustawienia pokoju zmienia pierwsza obecna prawdziwa osoba, czyli zwykle ta, która go założyła. */
export const hostOf = (people: Iterable<[string, Pick<Person, 'sessionId'>]>) =>
  [...people].find(([, person]) => person.sessionId && !isBot(person.sessionId))?.[0]
