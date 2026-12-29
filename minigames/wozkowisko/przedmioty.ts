import { INK, KROJ, elipsa, figura, kolo, linie, tusz, type Plotno } from './pedzel.ts'
import type { Przedmiot } from './typy.ts'

// Rzeczy na torze stoją w punkcie (0,0) na ziemi i rosną do góry. `drobne` to szczegóły, których z daleka i tak nie widać.

const MUNDUR = '#2f3a66'
const SKORA = '#f0a07c'

function cien(g: Plotno, r: number) {
  g.fillStyle = '#17120e66'
  g.beginPath()
  g.ellipse(0, 0, r, r * 0.17, 0, 0, 7)
  g.fill()
}

/** Torba z niespodzianką podskakuje i spłaszcza się przy lądowaniu. */
export function malujTorbe(g: Plotno, now: number, calm: boolean, drobne: boolean) {
  const t = calm ? 0 : now / 230
  const skok = Math.abs(Math.sin(t)) * 13
  const przysiad = calm ? 0 : Math.max(0, 0.13 - skok * 0.02)
  cien(g, 36 - skok * 0.6)
  elipsa(g, 0, -42 - skok, 50, 50, '#fff2a82e', false)
  g.translate(0, -skok)
  g.scale(1 + przysiad, 1 - przysiad)
  g.rotate(calm ? 0 : Math.sin(t * 0.5) * 0.09)
  tusz(g, 5)
  if (drobne) {
    // Bagietka i butelka
    figura(g, 'M14-60L20-96Q28-104 36-94L32-58Z', '#d98a3d')
    g.lineWidth = 3
    figura(g, 'M21-88L31-84M20-78L30-74', null)
    g.lineWidth = 5
    figura(g, 'M-32-58V-84L-28-92V-102H-18V-92L-14-84V-58Z', '#1e9c4d')
  }
  tusz(g, 12)
  figura(g, 'M-20-60Q-22-88 0-88T20-60', null)
  g.strokeStyle = '#ffe45c'
  g.lineWidth = 5
  figura(g, 'M-20-60Q-22-88 0-88T20-60', null)
  tusz(g, 5)
  figura(g, 'M-31-64L-17-59 0-64 17-59 31-64Q42-30 36-4 18 4 0 0-18 4-36-4-42-30-31-64Z', '#ffc928')
  figura(g, 'M31-62Q41-30 35-5 28-2 20-1 32-28 22-58Z', '#e08f12', false)
  if (drobne) figura(g, 'M-27-54Q-34-32-31-14L-26-15Q-28-34-21-52Z', '#fff', false)
  g.fillStyle = '#fff'
  g.font = `50px ${KROJ}`
  g.textAlign = 'center'
  g.lineWidth = 11
  g.strokeText('?', 0, -13)
  g.fillText('?', 0, -13)
}

/** Rozlane piwo z przewróconym kuflem. */
export function malujKaluze(g: Plotno, drobne: boolean) {
  g.save()
  g.scale(1.75, 0.72)
  tusz(g)
  figura(g, 'M-40 4Q-46-9-24-10-18-24 4-19 26-27 30-10 50-6 40 8 24 21 2 16-26 22-40 4Z', '#fff')
  figura(g, 'M-33 3Q-36-6-19-7-14-18 4-14 21-20 24-7 41-4 32 5 20 15 2 11-22 16-33 3Z', '#f29a1f', false)
  figura(g, 'M-22 0Q-20-7-8-8L-6-5Q-16-4-22 0ZM8 7Q20 7 24 1L18 2Q14 5 8 7Z', '#ffd76a', false)
  if (drobne) {
    kolo(g, -27, 8, 4, '#fff', false)
    kolo(g, 33, -3, 4.5, '#fff', false)
    kolo(g, 12, -1, 3, '#fff', false)
    kolo(g, 20, -15, 4, '#fff', false)
  }
  g.restore()
  g.save()
  g.translate(-6, -6)
  g.rotate(-0.16)
  tusz(g, 11)
  figura(g, 'M-24-14Q-24-34-6-32', null)
  g.lineWidth = 4
  g.strokeStyle = '#dfe9ff'
  figura(g, 'M-24-14Q-24-34-6-32', null)
  tusz(g)
  figura(g, 'M-34-14Q-34-18-30-18L20-22Q26-10 20 4L-30 2Q-34 2-34-2Z', '#cfe0ff')
  figura(g, 'M-14-13L20-16Q23-8 20 0L-6-1Z', '#f29a1f', false)
  elipsa(g, 20, -9, 6, 13, '#fff')
  if (drobne) linie(g, '#fff', 3.5, [[-26, -12, -12, -13]])
  g.restore()
}

/** Ząbkowany brzeg kapsla, spłaszczony, bo leci na płask. */
function brzegKapsla(g: Plotno, r: number, splaszczenie: number, dy: number, obrot: number) {
  g.beginPath()
  for (let i = 0; i <= 32; i++) {
    const kat = (i / 32) * 2 * Math.PI + obrot
    const promien = r * (i % 2 ? 1 : 0.87)
    g.lineTo(Math.cos(kat) * promien, Math.sin(kat) * promien * splaszczenie + dy)
  }
}

export function malujKapsel(g: Plotno, now: number, calm: boolean) {
  const obrot = calm ? 0 : now / 70
  cien(g, 30)
  g.translate(0, -34 + (calm ? 0 : Math.sin(now / 90) * 3))
  g.rotate(calm ? -0.12 : Math.sin(now / 110) * 0.16 - 0.1)
  if (!calm)
    linie(g, '#ffffff99', 5, [
      [-52, 4, -64, 22],
      [52, -2, 64, 16],
      [-30, 22, -36, 42],
      [30, 18, 36, 38],
    ])
  tusz(g, 5)
  brzegKapsla(g, 47, 0.62, 11, obrot * 0.4)
  g.fillStyle = '#8f1a0a'
  g.fill()
  g.stroke()
  brzegKapsla(g, 43, 0.6, 0, obrot * 0.4)
  g.fillStyle = '#ff3b1f'
  g.fill()
  g.lineWidth = 4
  g.stroke()
  elipsa(g, 0, -4, 31, 18, '#ffe45c')
  g.save()
  g.translate(0, -4)
  g.scale(1, 0.58)
  g.rotate(obrot)
  figura(g, 'M0-24L6-8 23-7 10 4 14 20 0 11-14 20-10 4-23-7-6-8Z', '#d92b12', false)
  g.restore()
  linie(g, '#fff', 4, [[-33, -10, -24, -17, -14, -21]])
}

/** Biegnący ochroniarz z latarką i pałką. */
export function malujOchroniarza(g: Plotno, now: number, calm: boolean, drobne: boolean) {
  const krok = calm ? 0.7 : Math.sin(now / 75)
  const skok = calm ? 0 : Math.abs(Math.cos(now / 75)) * 9
  const zamach = calm ? 0 : krok * 9
  cien(g, 46)
  g.fillStyle = '#fff2a840'
  g.beginPath()
  g.moveTo(-54, -168 - skok)
  g.lineTo(-130, -250)
  g.lineTo(-30, -275)
  g.fill()
  g.translate(0, -skok)
  g.rotate(calm ? 0 : krok * 0.05)
  for (const e of [-1, 1]) {
    const unies = Math.max(0, e * krok) * 26
    const stopa = [e * 17, -10 - unies + skok] as const
    const noga = [e * 15, -52, e * (24 + unies * 0.2), -30 - unies * 0.4, ...stopa]
    linie(g, INK, 22, [noga])
    linie(g, MUNDUR, 13, [noga])
    tusz(g)
    elipsa(g, stopa[0] + e * 3, stopa[1] + 4, 12, 8, INK)
  }
  for (const reka of [
    [-36, -112, -62, -122, -54, -146 - zamach],
    [36, -112, 64, -124, 56, -152 + zamach],
  ]) {
    linie(g, INK, 24, [reka])
    linie(g, MUNDUR, 15, [reka])
  }
  g.save()
  g.translate(56, -154 + zamach)
  g.rotate(0.5 - krok * 0.25)
  tusz(g, 5)
  figura(g, 'M-6 8V-52Q0-60 6-52V8Z', '#3a3f5c')
  kolo(g, 0, 0, 10, SKORA)
  g.restore()
  g.save()
  g.translate(-54, -148 - zamach)
  g.rotate(-0.35)
  tusz(g)
  figura(g, 'M-6 10V-12L-12-26H12L6-12V10Z', '#ff5a3c')
  elipsa(g, 0, -26, 12, 4, '#fff2a8')
  kolo(g, 0, 0, 10, SKORA)
  g.restore()
  // Szafa w kamizelce
  tusz(g, 5)
  figura(g, 'M-34-124Q-52-120-50-96-46-60-32-44 0-34 32-44 46-60 50-96 52-120 34-124 0-132-34-124Z', '#d7f03a')
  figura(g, 'M34-122Q51-118 48-94 45-62 32-46 22-42 14-41 32-76 24-125Z', '#9bb312', false)
  figura(g, 'M-36-62Q0-48 36-62L32-50Q0-38-32-50Z', '#e9eefb', false)
  figura(g, 'M-47-106H47V-78H-47Z', INK, false)
  g.fillStyle = '#fff'
  g.font = `18px ${KROJ}`
  g.textAlign = 'center'
  g.fillText('OCHRONA', 0, -86)
  // Głowa z profilu: wąs i wrzask
  tusz(g, 5)
  figura(g, 'M-20-128Q-26-160 2-162 24-160 25-146L33-138 26-134Q28-120 14-116-14-112-20-128Z', SKORA)
  kolo(g, -9, -134, 4.5, '#d97f58', false)
  figura(g, 'M9-128Q22-132 29-126 26-110 9-116Z', '#7a1408', drobne)
  figura(g, 'M8-134Q24-142 35-130 22-126 8-126Z', '#6b3a2a')
  kolo(g, 15, -142, 5.5, '#fff', false)
  kolo(g, 17, -141, 3, INK, false)
  figura(g, 'M7-150L23-145', null)
  figura(g, 'M-24-150Q-30-178 0-178 24-178 24-156L42-152Q42-146 34-146L-22-148Z', MUNDUR)
  figura(g, 'M-4-174L6-172 5-162H-2L-7-168Z', '#ffc928', drobne)
}

/** Przedmiot w ręce w chwili użycia, środkiem w (0,0), wysoki na około 90. */
export function malujDoReki(g: Plotno, co: Przedmiot) {
  g.lineJoin = g.lineCap = 'round'
  // Biała obwódka odcina go od nieba
  const brzeg = (d: string) => {
    g.strokeStyle = '#fff'
    g.lineWidth = 17
    figura(g, d, null)
    tusz(g, 5)
  }
  if (co === 'kapsel') {
    kolo(g, 0, 0, 52, '#fff', false)
    tusz(g, 5)
    brzegKapsla(g, 46, 1, 0, 0)
    g.fillStyle = '#ff3b1f'
    g.fill()
    g.stroke()
    kolo(g, 0, 0, 29, '#ffe45c')
    figura(g, 'M0-22L6-7 21-6 9 4 13 18 0 10-13 18-9 4-21-6-6-7Z', '#d92b12', false)
    linie(g, '#fff', 5, [[-31, -12, -24, -23, -14, -30]])
  } else if (co === 'ochrona') {
    g.scale(0.58, 0.58)
    g.translate(0, 95)
    malujOchroniarza(g, 0, true, true)
  } else if (co === 'piwo') {
    brzeg('M-28-32H20V42H-28ZM20-18H38Q46-18 46-8V16Q46 26 38 26H20')
    tusz(g, 13)
    figura(g, 'M20-16H36Q43-16 43-8V14Q43 22 36 22H20', null)
    g.lineWidth = 5
    g.strokeStyle = '#dfe9ff'
    figura(g, 'M20-16H36Q43-16 43-8V14Q43 22 36 22H20', null)
    tusz(g, 5)
    figura(g, 'M-28-30H20V36Q20 42 14 42H-22Q-28 42-28 36Z', '#f29a1f')
    linie(g, '#ffd76a', 6, [
      [-15, -8, -15, 26],
      [2, -8, 2, 26],
    ])
    tusz(g, 5)
    figura(g, 'M-34-26Q-40-42-24-44-16-56-2-49 14-56 20-43 32-38 25-25 16-16 8-22-2-12-12-21-24-14-34-26Z', '#fff')
  } else {
    brzeg('M-22-22L22-30 28 4 4 48Z')
    figura(g, 'M-20-16Q-24-38-8-38-4-52 8-46 24-50 20-26Z', '#1e9c4d')
    figura(g, 'M-14-18Q0-34 16-26L10-12-10-8Z', '#a8481c')
    kolo(g, 4, -34, 7, '#d92b12')
    figura(g, 'M-21-16L21-26 28 4 4 48Z', '#e8b45c')
    g.lineWidth = 4
    figura(g, 'M-14 2L24-8M-6 20L18 13', null)
  }
}

/** Łup w koszu, po jednym na postać. Zero na dnie, szerokość około 80. */
export const LUPY: ((g: Plotno) => void)[] = [
  function skrzynkaButelek(g) {
    for (const [x, wyzej, kolor] of [
      [-27, 0, '#1e9c4d'],
      [-9, 6, '#8a4a1f'],
      [10, 2, '#1e9c4d'],
      [28, 8, '#8a4a1f'],
    ] as const) {
      g.save()
      g.translate(x, -wyzej)
      figura(g, 'M-8-20V-50L-4-60V-72H4V-60L8-50V-20Z', kolor)
      figura(g, 'M-5-77H5V-69H-5Z', '#ffe45c')
      g.restore()
    }
    figura(g, 'M-39-34H39L36 0H-36Z', '#f2b21f')
  },
  function znakDrogowy(g) {
    g.rotate(0.16)
    figura(g, 'M-4 0V-50H4V0Z', '#9fb0c8')
    figura(g, 'M-41-46Q-46-50-43-56L-4-120Q0-125 4-120L43-56Q46-50 41-46Z', '#d92b12')
    figura(g, 'M-27-57L0-102 27-57Z', '#ffe45c', false)
    g.lineWidth = 7
    figura(g, 'M0-88V-75M0-65V-64.5', null)
  },
  function gumowaKaczka(g) {
    figura(g, 'M-40-26Q-46-52-34-50-20-38 0-40 6-46 4-54L36-52Q48-34 42-18 34 2 0 2-34 2-40-26Z', '#ffd91f')
    kolo(g, 20, -72, 25, '#ffd91f')
    figura(g, 'M40-76Q56-82 64-72 60-62 41-62Z', '#ff7a1f')
    kolo(g, 27, -80, 5.5, INK, false)
    figura(g, 'M-22-24Q-4-36 14-22 0-6-22-24Z', '#ffb01f')
    linie(g, '#fff', 4.5, [[4, -76, 7, -85, 13, -90]])
  },
  function grillZKielbasa(g) {
    figura(g, 'M-42-34Q-42 2 0 2T42-34Z', '#d92b12')
    elipsa(g, 0, -36, 43, 13, '#4a4f63')
    for (const [x, y] of [
      [-20, -40],
      [14, -42],
      [2, -31],
    ] as const) {
      elipsa(g, x, y, 16, 7, '#c4552b', true, -0.2)
      linie(g, '#ffb27a', 3, [[x - 9, y, x + 3, y - 3]])
      tusz(g)
    }
  },
  function dmuchanyFlaming(g) {
    tusz(g, 21)
    figura(g, 'M24-22Q46-46 32-66 20-84 32-100', null)
    g.lineWidth = 12
    g.strokeStyle = '#ffa3c9'
    figura(g, 'M24-22Q46-46 32-66 20-84 32-100', null)
    tusz(g)
    figura(g, 'M-44-26Q-58-44-48-54-30-52-24-42 10-54 38-34 46-4 2 2-40 2-44-26Z', '#ffa3c9')
    kolo(g, 33, -102, 14, '#ffa3c9')
    figura(g, 'M44-108Q64-104 61-88L54-86Q53-95 43-95Z', INK)
    kolo(g, 36, -105, 3.2, INK, false)
  },
  function roslinaZKlatkiSchodowej(g) {
    for (const [obrot, skala] of [
      [-1.1, 1.1],
      [1.1, 1.1],
      [-0.55, 1.4],
      [0.6, 1.4],
      [0, 1.55],
    ] as const) {
      g.save()
      g.translate(0, -26)
      g.rotate(obrot)
      g.scale(skala, skala)
      figura(g, 'M0-62Q-18-50-16-34L-7-33-14-26Q-8-18 0-14 8-18 14-26L7-33 16-34Q18-50 0-62Z', '#b7e04a')
      figura(g, 'M0-20V-48', null)
      g.restore()
    }
    figura(g, 'M-27-30H27L20 0H-20Z', '#d9703a')
    figura(g, 'M-31-37H31V-27H-31Z', '#e88650')
  },
  function glosnikImprezowy(g) {
    figura(g, 'M-36-92Q-36-98-30-98H30Q36-98 36-92V0H-36Z', '#3a3f5c')
    kolo(g, 0, -34, 24, '#8b96b8')
    kolo(g, 0, -34, 13, INK, false)
    kolo(g, 0, -76, 13.5, '#ffc928')
    kolo(g, 0, -76, 5, INK, false)
  },
  function pacholekDrogowy(g) {
    figura(g, 'M-28-8L-8-104Q0-109 8-104L28-8Z', '#ff7a1f')
    figura(g, 'M-22-38L-16-64H16L22-38Q0-32-22-38Z', '#fff')
    figura(g, 'M-42-10H42V2H-42Z', '#ff7a1f')
  },
]
