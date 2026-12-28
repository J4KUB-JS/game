import { useEffect, useState, type ReactNode } from 'react'
import { activeSabotages, type SabotageId } from '../../shared/sabotage.ts'
import css from './sabotage.module.css'
import { thumbPath } from './thumb.ts'

const THUMB_STAY_MS = 3000

interface Props {
  sabotages?: SabotageId[]
  seed: number
  children: ReactNode
}

/** Pole gry pod paskiem czasu razem z sabotażami. Minigra w środku nic o nich nie wie. */
export function SabotageLayer({ sabotages, seed, children }: Props) {
  const active = activeSabotages(sabotages)
  const layer = (id: SabotageId, name: string | undefined) => (active.includes(id) ? `${css.layer} ${name}` : css.layer)

  // Warstwy są zawsze te same, zmieniają się tylko klasy: włączenie sabotażu nie zaczyna minigry od nowa.
  return (
    <div className={css.field}>
      <div className={layer('trzesawka', css.shakeX)}>
        <div className={layer('trzesawka', css.shakeY)}>
          <div className={layer('lustro', css.mirror)}>{children}</div>
        </div>
      </div>
      {active.includes('kciuk') && <Thumb seed={seed} />}
    </div>
  )
}

function Thumb({ seed }: { seed: number }) {
  const [path] = useState(() => thumbPath(seed))
  const [step, setStep] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setStep((s) => s + 1), THUMB_STAY_MS)
    return () => clearInterval(timer)
  }, [])

  const { x, y, angle } = path[step % path.length]!
  return (
    <div className={css.thumb} style={{ transform: `translate(${x}%, ${y}%) rotate(${angle}deg)` }} aria-hidden="true">
      <svg viewBox="0 0 200 900">
        <path
          className={css.skin}
          d="M22 910C22 700 34 560 26 440C20 340 10 250 10 130C10 50 46 8 100 8C154 8 190 50 190 130C190 250 180 340 174 440C166 560 178 700 178 910Z"
        />
        <path className={css.nail} d="M52 130C52 70 72 40 100 40C128 40 148 70 148 130V168C148 196 126 206 100 206C74 206 52 196 52 168Z" />
        <path className={css.crease} d="M62 392Q100 376 138 392M54 422Q100 404 146 422M66 450Q100 438 134 450" />
      </svg>
    </div>
  )
}
