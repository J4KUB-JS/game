import css from './noc.module.css'

export type Mood = 'think' | 'talk' | 'wow' | 'sad' | 'glad'

const BROWS: Record<Mood, string> = {
  think: 'M146 88Q156 82 166 88M194 84Q204 76 216 82',
  talk: 'M144 84Q156 76 168 84M192 84Q204 76 216 84',
  wow: 'M142 72Q156 62 168 72M192 72Q204 62 218 72',
  sad: 'M144 90L166 80M194 80L216 90',
  glad: 'M144 82Q156 72 168 82M192 82Q204 72 216 82',
}
const MOUTHS: Record<Mood, string> = {
  think: 'M170 153Q180 150 190 153',
  talk: 'M168 150H192Q190 163 180 163T168 150Z',
  wow: 'M168 150H192Q192 166 180 166T168 150Z',
  sad: 'M168 160Q180 150 192 160',
  glad: 'M160 150H200Q196 166 180 166T160 150Z',
}
const STARS = [[24, 30], [120, 22], [250, 20], [20, 120], [106, 96], [262, 118], [340, 130]] as const
const HOURS = 'M0-26V-21M26 0H21M0 26V21M-26 0H-21'

/** Bar o drugiej w nocy. Tło stoi w osobnym rysunku, a ruszają się tylko transformacje. */
export function Filozof({ mood }: { mood: Mood }) {
  const frame = { viewBox: '0 0 360 250', preserveAspectRatio: 'xMidYMax meet', stroke: '#17120e', strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  return (
    <div className={css.scene} aria-hidden="true">
      <svg {...frame} className={css.back}>
        <g stroke="none">
          <circle cx="66" cy="66" r="25" fill="#fff2b8" />
          <circle cx="77" cy="59" r="22" fill="#141a3a" />
          {STARS.map(([x, y], i) => (
            <circle key={x} cx={x} cy={y} r={1.5 + (i % 3) * 0.7} fill="#fff" />
          ))}
          <path d="M150-300L-10 250H370L210-300Z" fill="#ffc928" opacity="0.13" />
        </g>
        <circle cx="312" cy="62" r="33" fill="#fff" />
        <path d="M293 40Q300 34 308 34" stroke="#cfe3ea" />
        <g transform="translate(312 62)">
          <path d={HOURS} strokeWidth="3" />
          <path d="M0 0L13-7.5" strokeWidth="6" />
          <path d="M0 0V-20" />
        </g>
      </svg>
      <svg {...frame}>
        <path className={css.smoke} d="M286 176q-14-13 0-26t0-26" fill="none" stroke="#cfd6ff" strokeWidth="5" />
        <path d="M92 262Q88 176 140 162H220Q272 176 268 262Z" fill="#3b4a6b" />
        <path d="M150 164L180 214 210 164Z" fill="#fff" />
        <path d="M132 158Q180 184 228 158L232 178Q180 204 128 178Z" fill="#d92b12" />
        <path d="M206 184L218 236 194 232 190 190Z" fill="#d92b12" />
        <g className={`${css.head} ${mood === 'talk' ? css.talks : ''}`}>
          <path d="M124 104Q120 162 180 166 240 162 236 104 236 54 180 52 124 54 124 104Z" fill="#f0a07c" />
          <path d="M124 112Q110 112 112 98T126 92M236 112Q250 112 248 98T234 92" fill="#f0a07c" />
          <path d="M122 92Q124 118 134 122L132 86ZM238 92Q236 118 226 122L228 86Z" fill="#c9cdd6" />
          <path d="M104 74Q96 38 148 28 210 14 250 44 270 62 246 78 180 62 116 82 106 84 104 74Z" fill="#1e9c4d" />
          <path d="M124 52Q136 42 152 40" fill="none" stroke="#fff" strokeWidth="5" opacity="0.5" />
          <path d="M180 24Q178 12 188 10" fill="none" strokeWidth="6" />
          {[156, 204].map((x) => (
            <g key={x} transform={`translate(${x} 102) scale(${mood === 'wow' ? 1.35 : 1})`}>
              <g className={css.blink}>
                <circle r="11" fill="#fff" />
                <circle className={css.pupil} r="5" fill="#17120e" stroke="none" />
              </g>
            </g>
          ))}
          <path d={BROWS[mood]} fill="none" strokeWidth="7" />
          <path d="M172 112Q162 130 180 131 198 130 188 112" fill="#e88a68" />
          <path className={mood === 'talk' ? css.mouth : ''} d={MOUTHS[mood]} fill={MOUTHS[mood].endsWith('Z') ? '#7a1408' : 'none'} />
          <path d="M180 134Q160 122 140 140 146 152 164 148 176 146 180 138 184 146 196 148 214 152 220 140 200 122 180 134Z" fill="#c9cdd6" />
        </g>
        <path d="M-600 232H960V1400H-600Z" fill="#8a4a24" />
        <path d="M-600 232H960V244H-600Z" fill="#c98a4b" />
        <g transform="translate(286 236)">
          <ellipse cx="6" cy="4" rx="34" ry="5" fill="#17120e" stroke="none" opacity="0.35" />
          <path d="M20-40H30Q40-40 40-30V-22Q40-12 30-12H20" fill="none" strokeWidth="13" />
          <path d="M20-40H30Q40-40 40-30V-22Q40-12 30-12H20" fill="none" stroke="#fff" strokeWidth="6" />
          <path d="M-22-50H22L19 2H-19Z" fill="#f29a1f" />
          <path d="M-12-32V-8" stroke="#ffd98a" strokeWidth="5" />
          <path d="M-26-48Q-30-62-16-62-8-72 2-64 14-72 20-62 32-60 26-48 16-40 8-46-4-38-12-45-22-40-26-48Z" fill="#fff" />
        </g>
      </svg>
    </div>
  )
}
