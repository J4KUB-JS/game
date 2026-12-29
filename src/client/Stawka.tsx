import type { Stake } from '../shared/round.ts'
import css from './game.module.css'
import { Mug } from './Result.tsx'

/** Rysunek stawki na polu koła. */
export function Stawka({ stake }: { stake: Stake }) {
  if (stake === 'sip') return <Icons count={1} />
  if (stake === 'twoSips') return <Icons count={2} />
  return (
    <svg className={css.stakeIcon} viewBox="0 0 34 34" aria-hidden="true" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      {stake === 'task' ? (
        <>
          <path d="M6 4h22v26H6Z" fill="#fff" />
          <path d="M11 11h12M11 17h12M11 23h7" />
        </>
      ) : (
        <>
          <path d="M5 14h24v16H5Z" fill="var(--red)" />
          <path d="M3 9h28v7H3Z" fill="var(--red)" />
          <path d="M17 9v21M17 9q-9 0-7-5 4-3 7 5 3-8 7-5 2 5-7 5" fill="var(--light)" />
        </>
      )}
    </svg>
  )
}

const Icons = ({ count }: { count: number }) => (
  <span className={css.stakeMugs}>
    {Array.from({ length: count }, (_, i) => (
      <Mug key={i} />
    ))}
  </span>
)
