import css from './noc.module.css'

export type Mood = 'think' | 'talk' | 'wow' | 'sad' | 'glad'

const BROWS: Record<Mood, string> = {
  think: 'M146 88Q156 82 166 88M194 84Q204 76 216 82',
  talk: 'M144 84Q156 76 168 84M192 84Q204 76 216 84',
  wow: 'M142 74Q156 64 168 74M192 74Q204 64 218 74',
  sad: 'M144 90L166 80M194 80L216 90',
  glad: 'M144 82Q156 72 168 82M192 82Q204 72 216 82',
}
const MOUTHS: Record<Mood, string> = {
  think: 'M170 154Q180 151 190 154',
  talk: 'M168 150H192Q190 163 180 163T168 150Z',
  wow: 'M168 150H192Q192 166 180 166T168 150Z',
  sad: 'M168 160Q180 150 192 160',
  glad: 'M160 150H200Q196 166 180 166T160 150Z',
}
const FACE = 'M124 104Q120 162 180 166 240 162 236 104 236 54 180 52 124 54 124 104Z'
const BERET = 'M104 74Q96 38 148 28 210 14 250 44 270 62 246 78 180 62 116 82 106 84 104 74Z'
const COAT = 'M88 262Q86 178 140 162H220Q274 178 272 262Z'
const SCARF = 'M132 158Q180 184 228 158L233 179Q180 206 127 179Z'
const MUG = 'M-22-50H22L19 2H-19Z'

/** Filozof przy ladzie. Tło jest osobno w `Tlo.tsx`, a tu ruszają się tylko transformacje. */
export const Filozof = ({ mood }: { mood: Mood }) => (
  <svg className={css.filozof} viewBox="62 4 236 206" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs>
      <clipPath id="noc-dol">
        <path d="M-600-600H960V210H-600Z" />
      </clipPath>
      {[['twarz', FACE], ['beret', BERET], ['plaszcz', COAT], ['szalik', SCARF], ['kufel', MUG]].map(([id, d]) => (
        <clipPath key={id} id={`noc-${id}`}>
          <path d={d} />
        </clipPath>
      ))}
    </defs>
    <g clipPath="url(#noc-dol)">
      <g className={css.kontur}>
        <path d={COAT} fill="#4a5d8c" />
        <path className={css.cien} clipPath="url(#noc-plaszcz)" d="M226 150Q250 200 238 270H290V150Z" />
        <path className={css.blik} d="M103 206Q108 188 122 179" />
        <path d="M150 164L180 214 210 164Z" fill="#fff" />
        <path d="M204 184L219 240 193 236 188 190Z" fill="#b3200c" />
        <path d={SCARF} fill="#d92b12" />
        <path className={css.cien} clipPath="url(#noc-szalik)" d="M124 172Q180 198 236 168V210H124Z" />
      </g>
      <g className={`${css.head} ${mood === 'talk' ? css.talks : ''}`}>
        <g className={css.kontur}>
          <path d="M124 112Q110 112 112 98T126 92M236 112Q250 112 248 98T234 92" fill="#f0a07c" />
          <path d={FACE} fill="#f0a07c" />
          <path className={css.cien} clipPath="url(#noc-twarz)" d="M214 40Q228 130 176 170H250V40ZM110 60H250V80Q180 70 110 92Z" />
          <path d={FACE} fill="none" />
          <path d="M122 92Q124 118 134 122L132 86ZM238 92Q236 118 226 122L228 86Z" fill="var(--metal)" />
          <path d="M180 24Q178 12 188 10" fill="none" strokeWidth="7" />
          <path d={BERET} fill="#1e9c4d" />
          <path clipPath="url(#noc-beret)" fill="#14753a" stroke="none" d="M100 78Q190 54 236 26L280 50 250 90 100 96Z" />
          <path d={BERET} fill="none" />
          <path className={css.blik} d="M119 53Q126 43 144 39M155 36h3" />
        </g>
        {[156, 204].map((x) => (
          <g key={x} transform={`translate(${x} 102) scale(${mood === 'wow' ? 1.3 : 1})`}>
            <g className={css.blink}>
              <circle r="11" fill="#fff" stroke="var(--ink)" strokeWidth="4" />
              <circle className={css.pupil} r="5" fill="var(--ink)" />
            </g>
          </g>
        ))}
        <g className={css.kontur}>
          <path d={BROWS[mood]} fill="none" strokeWidth="7" />
          <path d="M172 112Q162 130 180 131 198 130 188 112" fill="#e07f5c" strokeWidth="4" />
          <path className={css.blik} d="M175 121v1" />
          <path className={mood === 'talk' ? css.mouth : ''} strokeWidth="4" d={MOUTHS[mood]} fill={MOUTHS[mood].endsWith('Z') ? '#7a1408' : 'none'} />
          <path d="M180 134Q160 122 140 140 146 152 164 148 176 146 180 138 184 146 196 148 214 152 220 140 200 122 180 134Z" fill="var(--metal)" strokeWidth="4" />
        </g>
      </g>
    </g>

    {/* Świeczka po lewej i kufel po prawej stoją na ladzie */}
    <g transform="translate(88 207)">
      <ellipse cx="5" cy="1" rx="24" ry="4" fill="var(--ink)" opacity="0.3" />
      <path className={css.smoke} d="M0-54q-9-9 0-18t0-18" />
      <g className={css.kontur} style={{ strokeWidth: 3 }}>
        <path className={css.flame} d="M0-55Q13-39 0-31-13-39 0-55Z" fill="#ffc928" />
        <path d="M0-32V-26" />
        <path d="M-8-26H8V-6H-8Z" fill="var(--foam)" />
        <path d="M-16-8H16L12 1H-12Z" fill="var(--metal-dark)" />
      </g>
      <path className={css.blik} style={{ strokeWidth: 3 }} d="M-3-20V-13" />
    </g>
    <g transform="translate(256 207)">
      <ellipse cx="9" cy="2" rx="34" ry="5" fill="var(--ink)" opacity="0.3" />
      <path d="M20-40H28Q37-40 37-31V-21Q37-12 28-12H20" fill="none" stroke="var(--ink)" strokeWidth="15" />
      <path d="M20-40H28Q37-40 37-31V-21Q37-12 28-12H20" fill="none" stroke="var(--metal)" strokeWidth="6" />
      <g className={css.kontur}>
        <path d={MUG} fill="var(--beer)" />
        <path clipPath="url(#noc-kufel)" fill="var(--beer-dark)" stroke="none" d="M9-60H30V10H6Z" />
        <path d={MUG} fill="none" />
        <path className={css.blik} d="M-12-30V-10" />
        <path d="M-26-48Q-30-62-16-62-8-72 2-64 14-72 20-62 32-60 26-48 16-40 8-46-4-38-12-45-22-40-26-48Z" fill="var(--foam)" />
      </g>
    </g>
  </svg>
)
