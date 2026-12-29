/** Zadania zamiast szotów. Krótkie, do zrobienia przy stole, bez rekwizytów i bez ryzyka. */
export const TASKS = [
  'Mów szeptem do końca następnej rundy.',
  'Powiedz komplement każdej osobie przy stole.',
  'Zanuć piosenkę, aż ktoś ją zgadnie.',
  'Udawaj kelnera i zapytaj każdego, co podać.',
  'Skomentuj następną rundę jak mecz piłki nożnej.',
  'Opowiedz suchara. Jak nikt się nie zaśmieje, opowiedz drugiego.',
  'Udawaj zwierzę, aż ktoś je zgadnie.',
  'Wymyśl toast i wygłoś go na stojąco.',
  'Powiedz trzy razy szybko: „stół z powyłamywanymi nogami”.',
  'Zrób najpoważniejszą minę na 15 sekund. Reszta rozśmiesza.',
  'Zareklamuj najbliższy przedmiot jak w telezakupach.',
  'Mów jak robot do końca następnej rundy.',
  'Zatańcz na siedząco przez 10 sekund.',
  'Wymień pięć rodzajów sera w 10 sekund.',
  'Przedstaw osobę po lewej jak gwiazdę wieczoru.',
]

/** Ile sekund trwa zadanie, jeśli jest na czas. */
export function taskSeconds(task: string): number | null {
  const found = /(\d+) sekund/.exec(task)
  return found ? Number(found[1]) : null
}
