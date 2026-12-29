import { createHash, timingSafeEqual } from 'node:crypto'

const MIN_LENGTH = 12
const MAX_MISTAKES = 5
const BLOCK_MS = 10 * 60_000

const mistakes = new Map<string, { count: number; until: number }>()
const hash = (text: string) => createHash('sha256').update(text).digest()

/** Sprawdza kod trybu dev ze zmiennej DEV_CODE. Bez niej, albo z za krótką, tryb dev jest zamknięty. */
export function checkCode(code: unknown, from: string): 'ok' | 'zly' | 'blokada' {
  const now = Date.now()
  for (const [key, { until }] of mistakes) if (until <= now) mistakes.delete(key)
  const count = mistakes.get(from)?.count ?? 0
  if (count >= MAX_MISTAKES) return 'blokada'
  const right = process.env.DEV_CODE ?? ''
  if (right.length >= MIN_LENGTH && typeof code === 'string' && timingSafeEqual(hash(code), hash(right))) {
    mistakes.delete(from)
    return 'ok'
  }
  mistakes.set(from, { count: count + 1, until: now + BLOCK_MS })
  return 'zly'
}
