import css from './game.module.css'

export function ShotGlass() {
  return (
    <svg className={css.mug} viewBox="0 0 34 34" aria-hidden="true" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
      <path d="M6 5h22l-4 25H10Z" fill="#fff" />
      <path d="M7.6 13h18.8l-2 12.5H9.6Z" fill="#f29a1f" />
      <path d="M12 9v6" stroke="#fff" strokeLinecap="round" />
    </svg>
  )
}
