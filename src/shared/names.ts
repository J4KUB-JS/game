import { MAX_NAME_LENGTH } from './config.ts'

/** Zwraca imię gotowe do pokazania albo pusty tekst, gdy nic z niego nie zostało. */
export function cleanName(value: unknown): string {
  if (typeof value !== 'string') return ''
  const text = value.replace(/[\p{C}\s]+/gu, ' ').trim()
  return Array.from(text).slice(0, MAX_NAME_LENGTH).join('').trim()
}

/** Druga Ola przy stole zostaje „Ola 2”. */
export function uniqueName(name: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  if (!used.has(name.toLowerCase())) return name
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`
    const base = Array.from(name).slice(0, MAX_NAME_LENGTH - suffix.length).join('').trim()
    if (!used.has((base + suffix).toLowerCase())) return base + suffix
  }
}
