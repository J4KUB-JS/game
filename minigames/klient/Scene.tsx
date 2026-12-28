import { memo, type ReactNode } from 'react'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { INTRO_MS, type Fight, type Side } from './logic.ts'
import { blow, bossPose, clamp, fade, gone, heroPose, mix, rising } from './ruch.ts'
import css from './klient.module.css'

export const WIDTH = 360
export const HEIGHT = 600
/** Miejsca na rysunku: stopy bossa, stopy gracza i środek tułowia bossa. */
export const BOSS = { x: 180, y: 400 }
export const HERO = { x: 180, y: 528 }
export const CHEST = { x: 180, y: 292 }
const SIZE = 0.86

export interface Bit {
  kind: 'chip' | 'dot' | 'soul' | 'dust' | 'ring' | 'text'
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  age: number
  life: number
  text?: string
}
/** Pęknięcie podłogi po ciosie. */
export interface Crack {
  id: number
  side: Side
  at: number
}

interface Props {
  fight: Fight
  bits: Bit[]
  cracks: Crack[]
  /** Kolory gracza. */
  bg: string
  ink: string
  /** Kamera: przesunięcie, zbliżenie i jak mocno buja się lampa. */
  view: { x: number; y: number; zoom: number; lamp: number; jolt: number }
  teach: boolean
}

const BOTTLES = ['#1e9c4d', '#d92b12', '#ffc928', '#ff3c8e', '#2ed3cb']
const spots = [0, 1].flatMap((side) => Array.from({ length: 8 }, (_, i) => ({ side, i, x: side ? 294 + i * 25 : 60 - i * 25 })))
const shelf = (y: number, shift: number) => (
  <>
    {spots.map(({ side, i, x }) => (
      <g key={x}>
        <path d={`M${x - 8} ${y}V${y - 34}Q${x - 8} ${y - 42} ${x - 4} ${y - 46}V${y - 60}H${x + 4}V${y - 46}Q${x + 8} ${y - 42} ${x + 8} ${y - 34}V${y}Z`} fill={BOTTLES[(i + shift + side) % 5]} />
        <path d={`M${x - 3} ${y - 32}V${y - 10}`} stroke="#fff" strokeWidth={3} opacity={0.45} />
      </g>
    ))}
  </>
)
const shelves = [shelf(222, 0), shelf(322, 2)]
const plank = (y: number) => <path d={`M-600 ${y}H80V${y + 10}H-600ZM280 ${y}H960V${y + 10}H280Z`} fill="var(--wood-dark)" stroke="var(--ink)" strokeWidth={3} />
/** Ściana i podłoga stoją na osobnej warstwie, więc walka nie każe rysować ich od nowa. */
const Room = memo(function Room() {
  return (
    <svg className={`${css.svg} ${css.still}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <path d="M-600-600H960V402H-600Z" fill="var(--wall)" />
      {Array.from({ length: 20 }, (_, i) => (
        <path key={i} d={`M${-600 + i * 80}-600h40V402h-40Z`} fill="var(--wall-dark)" />
      ))}
      <path d="M-600 372H960V402H-600Z" fill="var(--wall-dark)" stroke="var(--ink)" strokeWidth={3} />
      <path d="M-600 402H960V1300H-600Z" fill="var(--wood-deep)" />
      <clipPath id="klient-podloga">
        <path d="M-600 402H960V1300H-600Z" />
      </clipPath>
      <g clipPath="url(#klient-podloga)" stroke="var(--ink)" strokeWidth={4} opacity={0.35}>
        {[-620, -390, -170, 40, 250, 460, 700, 960].map((x) => (
          <path key={x} d={`M180 190L${x} 1100`} />
        ))}
      </g>
      <path d="M-600 402H960" stroke="var(--ink)" strokeWidth={5} />
      <ellipse cx={180} cy={492} rx={196} ry={88} fill="var(--light)" opacity={0.16} />
    </svg>
  )
})
const Shelves = memo(function Shelves() {
  return (
    <>
      {[222, 322].map((y, i) => (
        <g key={y}>
          {shelves[i]}
          {plank(y)}
        </g>
      ))}
    </>
  )
})
const helm = 'M-36-300H36L44-212H-44Z'
const collar = 'M-52-204Q-60-222-42-222-32-234-18-224-4-234 10-224 24-234 36-223 58-224 52-204 44-190 28-197 12-186-2-196-18-186-30-196-46-190-52-204Z'
const legs = (
  <>
    <path d="M-52-60H-8V0H-62Q-62-16-52-22ZM52-60H8V0H62Q62-16 52-22Z" fill="var(--metal-dark)" />
    <path d="M-54-26H-8M54-26H8M-50-44H-8M50-44H8" strokeWidth={3} />
  </>
)
const pauldrons = (
  <>
    <path d="M-52-190Q-94-196-96-152-72-140-48-154ZM52-190Q94-196 96-152 72-140 48-154Z" fill="var(--metal)" />
    <path d="M-86-178Q-74-184-60-182M86-178Q74-184 60-182" stroke="#fff" strokeWidth={5} />
    <circle cx={-76} cy={-162} r={5} fill="var(--ink)" />
    <circle cx={76} cy={-162} r={5} fill="var(--ink)" />
  </>
)
const hammer = (
  <>
    <path d="M0 30V-118" strokeWidth={18} />
    <path d="M0 28V-116" stroke="var(--wood)" strokeWidth={10} />
    <path d="M-56-172Q0-186 56-172Q66-140 56-108Q0-94-56-108Q-66-140-56-172Z" fill="var(--wood-deep)" />
    <path d="M-52-150Q0-162 52-150M-52-128Q0-118 52-128" strokeWidth={3} opacity={0.6} />
    <path d="M-34-176Q-42-140-34-104M34-176Q42-140 34-104" strokeWidth={16} />
    <path d="M-34-175Q-42-140-34-105M34-175Q42-140 34-105" stroke="var(--metal)" strokeWidth={8} />
    <circle cy={-140} r={9} fill="var(--ink)" />
  </>
)
const opener = (
  <>
    <path d="M0 8V-58" strokeWidth={14} />
    <path d="M0 6V-56" stroke="var(--metal)" strokeWidth={7} />
    <path d="M-15-60Q-15-86 0-86T15-60Q6-54 0-63-6-54-15-60Z" fill="var(--metal)" />
    <path d="M-7-68Q-7-78 1-79" stroke="#fff" strokeWidth={4} />
    <path d="M-11-4H11" strokeWidth={10} />
  </>
)

const polar = (angle: number, r: number) => `${Math.sin((angle * Math.PI) / 180) * r} ${-Math.cos((angle * Math.PI) / 180) * r}`

function Boss({ fight }: { fight: Fight }) {
  const pose = bossPose(fight)
  const { ms, attack } = fight
  const angry = fight.rageAt !== null
  const life = fight.hp / fight.rules.hp
  const hurt = fade(ms, fight.hitAt, 170)
  const way = [1, -1, 0.3][blow(fight)] ?? 1
  const armed = attack !== null && !attack.landed
  const r = (pose.hammer * Math.PI) / 180
  const grip = [-8, -52].map((y) => ({ x: -Math.sin(r) * y * pose.reach, y: -128 + Math.cos(r) * y * pose.reach }))
  if (grip[0]!.x > grip[1]!.x) grip.reverse()
  const wave = (n: number) => Math.sin(ms / 230 + n) * 5 - Math.min(20, pose.lean * 1.2)
  const level = mix(-216, -290, life)
  const look = heroPose(fight).x / 106
  const blink = ms % 2900 < 110 ? 0.15 : 1
  const eyes = angry || armed ? '#ff3b1f' : '#fff'
  const glint = armed ? clamp(1 - Math.abs(attack.hit - ms - 190) / 90) : 0
  const flat = clamp(-pose.y / 330)

  return (
    <>
      <ellipse cx={BOSS.x + pose.x * 0.2} cy={BOSS.y + 4} rx={92 * (1 - flat * 0.5)} ry={19 * (1 - flat * 0.5)} fill="var(--ink)" opacity={0.45} stroke="none" />
      <g
        transform={`translate(${BOSS.x + pose.x + way * hurt * 8} ${BOSS.y + pose.y}) rotate(${pose.lean * 0.5 + way * hurt * 3}) scale(${SIZE * (1 + pose.squash * 0.6 + hurt * 0.03)} ${SIZE * (1 - pose.squash - hurt * 0.04)})`}
        strokeWidth={5.5}
      >
        <path d={`M-62-190Q-122-70 ${-98 + wave(0)} 2L${-62 + wave(1)}-14 ${-30 + wave(2)} 4 ${wave(3)}-12 ${30 + wave(4)} 4 ${62 + wave(5)}-14 ${98 + wave(6)} 2Q122-70 62-190Z`} fill="#8c1c2b" />
        {legs}
        <g transform={`rotate(${Math.min(5, pose.lean * 0.35)} 0 -60)`}>
          <path d="M-56-196Q-88-124-56-50H56Q88-124 56-196Z" fill="var(--wood-dark)" />
          <path d="M-24-196Q-38-124-24-50M24-196Q38-124 24-50" fill="none" strokeWidth={3} />
          <path d="M-60-176Q-70-124-58-70" fill="none" stroke="var(--wood)" strokeWidth={5} />
          <path d="M-63-178H63L68-158H-68Z" fill="var(--metal)" />
          <path d="M-68-90H68L62-68H-62Z" fill="var(--metal)" transform={life < 0.4 ? 'rotate(9 -60 -80) translate(0 7)' : undefined} />
          <circle cy={-124} r={20} fill="var(--bg)" />
          <path d="M-8-133H6V-114H-8ZM6-129H11Q14-124 11-119H6" fill="#fff" strokeWidth={3} />
          {/* Im mniej życia, tym więcej pęknięć, a z beczki leje się piwo. */}
          {life < 0.75 && <path d="M34-150L24-136 36-128 28-112" fill="none" strokeWidth={5} />}
          {life < 0.5 && <path d="M-46-152L-34-138-46-126-36-110-44-100" fill="none" strokeWidth={5} />}
          {life < 0.6 && !fight.won && <Leak x={29} y={-112} ms={ms} way={1} />}
          {life < 0.3 && !fight.won && <Leak x={-40} y={-104} ms={ms + 300} way={-1} />}
          <g transform={`rotate(${pose.head + way * hurt * 9} 0 -205)`}>
            <path d="M-40-280H-52Q-68-280-68-262V-248Q-68-232-52-232H-38" fill="none" strokeWidth={18} />
            <path d="M-40-280H-52Q-68-280-68-262V-248Q-68-232-52-232H-38" fill="none" stroke="#e8f4f8" strokeWidth={9} />
            <path d={helm} fill="#cfe3ea" />
            <g clipPath="url(#klient-kufel)" stroke="none">
              <path d={`M-60 ${level}Q-30 ${level + Math.sin(ms / 130) * 5} 0 ${level}T60 ${level}V-200H-60Z`} fill={angry ? '#ef5a1c' : 'var(--beer)'} />
              <path d={`M-60 ${level}Q-30 ${level + Math.sin(ms / 130) * 5} 0 ${level}T60 ${level}`} fill="none" stroke="#fff" strokeWidth={8} />
              {[-22, 2, 24].map((x, i) => {
                const part = ((ms / (angry ? 420 : 1100) + i * 0.37) % 1) ** 1.2
                return <circle key={x} cx={x + Math.sin(ms / 200 + i) * 3} cy={mix(-214, level + 6, part)} r={3.5} fill="#fff" opacity={0.75} />
              })}
            </g>
            <path d={helm} fill="none" />
            <path d="M-20-292V-262M20-292V-262" stroke="#fff" strokeWidth={6} opacity={0.6} />
            <path d="M-34-254H34L30-232H-30Z" fill="var(--ink)" />
            {fight.won ? (
              <path d="M-20-249L-9-237M-9-249L-20-237M9-249L20-237M20-249L9-237" stroke="#fff" />
            ) : (
              <g fill={eyes} stroke="none" transform={`translate(${look * 5 + pose.head * 0.2} -243) scale(1 ${blink})`}>
                <path d={angry || armed ? 'M-23-6L-6 1V6H-20ZM23-6L6 1V6H20Z' : 'M-21-5H-7V5H-21ZM21-5H7V5H21Z'} />
              </g>
            )}
            <path d={collar} fill={angry ? '#ffd9c9' : '#fff'} />
          </g>
          {pauldrons}
        </g>
        {pose.smear !== null && (
          <path
            d={`M${polar(pose.smear, 85 * pose.reach)}A${85 * pose.reach} ${85 * pose.reach} 0 0 ${pose.hammer > pose.smear ? 1 : 0} ${polar(pose.hammer, 85 * pose.reach)}L${polar(pose.hammer, 178 * pose.reach)}A${178 * pose.reach} ${178 * pose.reach} 0 0 ${pose.hammer > pose.smear ? 0 : 1} ${polar(pose.smear, 150 * pose.reach)}Z`}
            transform="translate(0 -128)"
            fill="#fff"
            opacity={0.55}
            stroke="none"
          />
        )}
        {grip.map(({ x, y }, i) => {
          const shoulder = i ? 70 : -70
          const d = `M${shoulder}-154Q${(x + shoulder * 1.5) / 2} ${(y - 140) / 2 + 14} ${x} ${y}`
          return (
            <g key={i} fill="none">
              <path d={d} strokeWidth={30} />
              <path d={d} stroke="var(--metal-dark)" strokeWidth={21} />
            </g>
          )
        })}
        <g transform={`translate(0 -128) rotate(${pose.hammer}) scale(${pose.reach})`}>
          {hammer}
          {glint > 0 && <path d="M0-58Q6-6 58 0 6 6 0 58-6 6-58 0-6-6 0-58Z" transform={`translate(0 -140) rotate(${glint * 50}) scale(${glint * 1.35})`} fill="#fff" strokeWidth={3} />}
        </g>
        {grip.map(({ x, y }, i) => (
          <circle key={i} cx={x} cy={y} r={14} fill="var(--metal)" />
        ))}
      </g>
    </>
  )
}

function Leak({ x, y, ms, way }: { x: number; y: number; ms: number; way: number }) {
  const far = 34 + Math.sin(ms / 90) * 5
  const d = `M${x} ${y}Q${x + way * far} ${y - 6} ${x + way * (far + 12)} -18`
  return (
    <g fill="none">
      <path d={d} strokeWidth={13} />
      <path d={d} stroke="var(--beer)" strokeWidth={6} />
      <path d={d} stroke="#ffe2a0" strokeWidth={3} strokeDasharray="7 13" strokeDashoffset={-ms / 9} />
    </g>
  )
}

function moodOf(fight: Fight): Mood {
  if (fight.diedAt !== null) return 'hit'
  if (fight.won) return 'happy'
  if (fight.roll || heroPose(fight).swing > 0) return 'effort'
  return fight.attack && !fight.attack.landed ? 'scared' : 'ok'
}

function Hero({ fight, bg, ink, ghost }: { fight: Fight; bg: string; ink: string; ghost?: boolean }) {
  const pose = heroPose(fight)
  const { ms } = fight
  const flap = (n: number) => Math.sin(ms / 170 + n) * 2.5 + pose.drag
  const rise = rising(fight)
  const away = gone(fight)
  const weak = fight.stamina < 30 && fight.diedAt === null
  if (away >= 1) return null
  return (
    <g transform={`translate(${HERO.x + pose.x} ${HERO.y})`} opacity={ghost ? 1 : 1 - away}>
      {!ghost && <ellipse cy={3} rx={36 * pose.shadow} ry={10 * pose.shadow} fill="var(--ink)" opacity={0.45} stroke="none" />}
      <g transform={`translate(0 ${pose.y + rise * 10}) rotate(${pose.turn} 0 -46) scale(${pose.sx * (1 + rise * 0.2)} ${pose.sy * (1 - rise * 0.6)})`}>
        {/* Peleryna za plecami, tarcza i otwieracz w rękach. */}
        <path d={`M-24-72Q-46-34 ${-45 + flap(0)} ${-9 - pose.lift}L${-20 + flap(1)} ${-17 - pose.lift} ${flap(2)} ${-6 - pose.lift} ${20 + flap(3)} ${-17 - pose.lift} ${45 + flap(4)} ${-9 - pose.lift}Q46-34 24-72Z`} fill={bg} strokeWidth={5} />
        <svg className={css.hero} x={-44} y={-98} width={88} height={106} overflow="visible" stroke="none">
          <Postac bg={bg} ink={ink} mood={moodOf(fight)} />
        </svg>
        <g transform={`translate(${pose.sword < -30 ? -36 : 38} -34) rotate(${pose.sword})`}>{opener}</g>
        <circle cx={-39} cy={-28} r={16} fill="var(--wood-dark)" />
        <circle cx={-39} cy={-28} r={8} fill="var(--bg)" />
        {weak && !fight.roll && !ghost && [0, 1].map((i) => {
          const part = (ms / 620 + i / 2) % 1
          return <path key={i} d="M0-8Q6 2 0 6-6 2 0-8Z" transform={`translate(${(i ? 1 : -1) * (42 + part * 10)} ${-96 + part * part * 34})`} fill="#7fd6ff" strokeWidth={3} opacity={1 - part * part} />
        })}
      </g>
    </g>
  )
}

/** Czerwone pole pod ciosem. Gdy się wypełni, młot spada. */
function Zone({ fight }: { fight: Fight }) {
  const { attack, ms } = fight
  if (!attack || (attack.landed && ms > attack.hit + 140)) return null
  const part = clamp((ms - attack.at) / (attack.hit - attack.at))
  const rx = attack.side === 0 ? 84 : 118
  return (
    <g transform={`translate(${HERO.x + attack.side * 62} ${HERO.y - 10})`} opacity={attack.landed ? fade(ms, attack.hit, 140) : clamp(part * 7)} stroke="none">
      <ellipse rx={rx} ry={40} fill="#d92b12" fillOpacity={0.4} stroke="#ff6a4a" strokeWidth={5} />
      <ellipse rx={rx * part} ry={40 * part} fill="#ff3b1f" fillOpacity={0.8} />
    </g>
  )
}

const CRACK = 'M0 0L-26-9-44-4-70-14M0 0L-18 12-40 15-52 25M0 0L22-10 46-9 64-17M0 0L24 9 40 20 68 21M0 0L4-16-4-26M0 0L-2 18 8 30'

function Slash({ fight }: { fight: Fight }) {
  const swing = heroPose(fight).swing
  if (swing < 0.3) return null
  const kind = blow(fight)
  const part = (1 - swing) / 0.7
  const grow = 0.75 + part * 0.5
  const d = 'M-96 46Q22 50 98-66 48 92-96 46Z'
  return (
    <g transform={`translate(${CHEST.x} ${CHEST.y}) ${kind === 2 ? 'rotate(48) scale(1.25)' : kind === 1 ? 'scale(-1 1)' : ''} rotate(${mix(-22, 20, part)}) scale(${grow})`} opacity={clamp(1.6 - part * 1.6)}>
      <path d={d} fill={kind === 2 ? 'var(--bg)' : '#fff'} strokeWidth={5} />
    </g>
  )
}

function Bits({ bits }: { bits: Bit[] }) {
  return bits.map((bit, i): ReactNode => {
    const part = bit.age / bit.life
    const at = `translate(${bit.x} ${bit.y})`
    switch (bit.kind) {
      case 'chip':
        return <rect key={i} x={-bit.size / 2} y={-bit.size / 2} width={bit.size} height={bit.size} transform={`${at} rotate(${bit.age * 0.6 * Math.sign(bit.vx)})`} fill={bit.color} strokeWidth={2.5} opacity={clamp(3 - part * 3)} />
      case 'dot':
        return <circle key={i} r={bit.size * (1 - part * 0.5)} transform={at} fill={bit.color} strokeWidth={2.5} opacity={clamp(3 - part * 3)} />
      case 'dust':
        return <circle key={i} r={bit.size * (0.5 + part)} transform={at} fill={bit.color} stroke="none" opacity={0.75 * (1 - part)} />
      case 'soul':
        return <path key={i} d="M0-14Q8-3 5 4 0 9-5 4-8-3 0-14Z" transform={`${at} scale(${bit.size / 9})`} fill={bit.color} strokeWidth={3} opacity={clamp(part * 8)} />
      case 'ring':
        return <ellipse key={i} rx={bit.size * (0.2 + part)} ry={bit.size * (0.2 + part) * 0.34} transform={at} fill="none" stroke={bit.color} strokeWidth={10 * (1 - part)} opacity={1 - part} />
      case 'text':
        return (
          <text key={i} className={css.gain} transform={`${at} scale(${1 + clamp(1 - part * 6) * 0.7})`} fontSize={bit.size} fill={bit.color} opacity={clamp(3 - part * 3)}>
            {bit.text}
          </text>
        )
    }
  })
}

export function Scene({ fight, bits, cracks, bg, ink, view, teach }: Props) {
  const { ms, clock, attack } = fight
  const swing = Math.sin(clock / 330) * view.lamp
  const rage = fight.rageAt === null ? 0 : clamp((ms - fight.rageAt) / 600)
  const ghosts = fight.roll ? [50, 100].filter((late) => ms - fight.roll!.at > late) : []
  const crit = ms < fight.riposte && !fight.won
  return (
    <div className={css.camera} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
      <Room />
      <svg className={`${css.svg} ${css.still}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ transform: `translateY(${-Math.abs(Math.sin(view.jolt * 7)) * view.jolt * 11}px)` }} aria-hidden="true">
        <Shelves />
      </svg>
      <svg className={css.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} stroke="var(--ink)" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
        <clipPath id="klient-kufel">
          <path d={helm} />
        </clipPath>
        <g stroke="none" fill={rage ? '#ff5a3c' : 'var(--light)'} transform={`rotate(${swing} 180 -300)`}>
          <path d="M160-300L10 420H350L200-300Z" opacity={0.12} />
          <path d="M170-300L92 420H268L190-300Z" opacity={0.12} />
        </g>
        {/* Kurz w świetle lampy. */}
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={70 + ((i * 83) % 220) + Math.sin(clock / 1300 + i * 2) * 16} cy={390 - ((clock / (45 + i * 6) + i * 61) % 330)} r={1.6 + (i % 3)} fill={rage ? '#ff9a6a' : '#ffe9a8'} opacity={0.55} stroke="none" />
        ))}
        {cracks.map((crack) => (
          <path key={crack.id} d={CRACK} transform={`translate(${HERO.x + crack.side * 74} ${HERO.y - 8}) scale(${crack.side === 0 ? 1.5 : 1.15})`} fill="none" strokeWidth={5} opacity={clamp(3 - (ms - crack.at) / 900)} />
        ))}
        <Zone fight={fight} />
        <Boss fight={fight} />
        {crit && (
          <g transform={`translate(${CHEST.x} ${CHEST.y + 10}) rotate(${clock / 9})`} fill="none">
            <circle r={44 + Math.sin(clock / 60) * 4} strokeWidth={13} strokeDasharray="46 22" />
            <circle r={44 + Math.sin(clock / 60) * 4} stroke="var(--bg)" strokeWidth={7} strokeDasharray="46 22" />
          </g>
        )}
        <Slash fight={fight} />
        {fight.lost > 0 && (
          <g transform={`translate(${HERO.x} ${HERO.y - 62 + Math.sin(clock / 200) * 4}) scale(${1 + Math.sin(clock / 140) * 0.08})`} opacity={fight.diedAt === null ? 1 : gone(fight)}>
            <ellipse cy={8} rx={44} ry={13} fill="#3ee0a0" opacity={0.5} stroke="none" />
            <path d="M0-48Q22-18 15-5 8 6 0 6-8 6-15-5-22-18 0-48Z" fill="#8dffcf" />
            <path d="M0-24Q8-10 5-4 0 2-5-4-8-10 0-24Z" fill="#fff" stroke="none" />
          </g>
        )}
        {rising(fight) > 0 && <path d={`M${HERO.x - 34} ${HERO.y}L${HERO.x - 20}-100H${HERO.x + 20}L${HERO.x + 34} ${HERO.y}Z`} fill="#ffc928" opacity={rising(fight) * 0.6} stroke="none" />}
        {ghosts.map((late) => (
          <g key={late} opacity={late === 50 ? 0.4 : 0.2}>
            <Hero fight={{ ...fight, ms: ms - late }} bg={bg} ink={ink} ghost />
          </g>
        ))}
        <Hero fight={fight} bg={bg} ink={ink} />
        {teach &&
          attack &&
          !attack.landed &&
          !fight.roll &&
          ([-1, 1] as const)
            .filter((side) => side !== attack.side)
            .map((side) => (
              <g key={side} transform={`translate(${HERO.x + side * (104 + Math.sin(clock / 80) * 9)} ${HERO.y - 50}) scale(${side} 1)`} fill="none">
                <path d="M-42 0H24M2-26L30 0 2 26" strokeWidth={26} />
                <path d="M-42 0H24M2-26L30 0 2 26" stroke="#3ecf5b" strokeWidth={14} />
              </g>
            ))}
        <Bits bits={bits} />
      </svg>
    </div>
  )
}

/** Czy trwa jeszcze wejście bossa z jego nazwą. */
export const isIntro = (fight: Fight) => fight.ms < INTRO_MS + 250
