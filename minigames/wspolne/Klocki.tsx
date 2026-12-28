import { type ReactNode } from 'react'
import css from './klocki.module.css'

/** Wynik gry. Zawsze w lewym górnym rogu pod paskiem. */
export const Tabliczka = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className={css.tabliczka}>
    <span className={css.label}>{label}</span>
    {children}
  </div>
)

/** Co zrobić. Jedna na dole ekranu, gra chowa ją po pierwszym dobrym ruchu. */
export const Podpowiedz = ({ children }: { children: ReactNode }) => <p className={css.podpowiedz}>{children}</p>

export type Ton = 'good' | 'bad' | 'ok'

const BURST = Array.from({ length: 32 }, (_, i) => {
  const angle = (i / 32) * 2 * Math.PI
  const radius = i % 2 ? 74 : i % 4 ? 100 : 90
  return `${(Math.cos(angle) * radius * 1.35).toFixed(1)},${(Math.sin(angle) * radius * 0.62).toFixed(1)}`
}).join(' ')

/** Trafienie albo pudło: napis na rozbryzgu. Nowy `key` odtwarza go od nowa, `znika` chowa go po chwili. */
export const Okrzyk = ({ ton = 'ok', znika, children }: { ton?: Ton; znika?: boolean; children: ReactNode }) => (
  <div className={`${css.okrzyk} ${css[ton]} ${znika ? css.znika : ''}`}>
    <svg viewBox="-150 -72 300 144" aria-hidden="true">
      <polygon className={css.obwodka} points={BURST} />
      <polygon className={css.plama} points={BURST} />
    </svg>
    <span>{children}</span>
  </div>
)

/** Klasa krótkiego wstrząsu całej sceny po pudle. */
export const wstrzas = css.wstrzas!
