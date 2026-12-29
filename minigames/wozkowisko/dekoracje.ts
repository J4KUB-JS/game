// Dekoracje toru: niebo i wszystko, co stoi przy drodze. Rysowane raz do małych płócien, potem tylko kopiowane.

import { INK, type Rzecz } from './plan.ts'

/** Szerokość jednego powtórzenia nieba. */
export const NIEBO = 720

export interface Obraz {
  w: number
  h: number
  /** Ile pikseli płótna na jednostkę rysunku. */
  o: number
  /** Rysuje się przy pierwszym użyciu. */
  plotno(): HTMLCanvasElement
}

export interface Warstwa {
  plotno: HTMLCanvasElement
  h: number
}

type Trojka = [number, number, number]

/** Element z listy powtarzanej w kółko. */
const zKolei = <T>(lista: readonly T[], i: number) => lista[i % lista.length]!

export function stworzDekoracje() {
  // Pędzel aktualnie rysowanego obrazka
  let g!: CanvasRenderingContext2D
  const kroj = getComputedStyle(document.documentElement).getPropertyValue('--display').trim() || 'sans-serif'
  const czekaja: { gotowe: HTMLCanvasElement | null; napis: boolean; plotno(): HTMLCanvasElement }[] = []

  const nowe = (w: number, h: number) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    g = c.getContext('2d')!
    return c
  }
  /** Punkt (0,0) rysunku to miejsce, w którym rzecz stoi na ziemi. `zNapisem`: do powtórki, gdy dojdzie krój pisma. */
  const obraz = (w: number, h: number, o: number, rysuj: () => void, zNapisem = false): Obraz => {
    const wpis = {
      gotowe: null as HTMLCanvasElement | null,
      napis: zNapisem,
      plotno() {
        if (wpis.gotowe) return wpis.gotowe
        const c = nowe(w * o, h * o)
        g.scale(o, o)
        g.translate(w / 2, h - 16)
        g.lineJoin = g.lineCap = 'round'
        g.strokeStyle = INK
        g.lineWidth = 4
        rysuj()
        return (wpis.gotowe = c)
      },
    }
    czekaja.push(wpis)
    return { w, h, o, plotno: wpis.plotno }
  }
  const odbite = (rysuj: () => void) => () => {
    g.scale(-1, 1)
    rysuj()
  }
  const ksztalt = (d: string, kolor?: string, obrys = true) => {
    const p = new Path2D(d)
    if (kolor) {
      g.fillStyle = kolor
      g.fill(p)
    }
    if (obrys) g.stroke(p)
  }
  const pole = (a: number, b: number, w: number, h: number, kolor: string, obrys = true) => {
    g.fillStyle = kolor
    g.fillRect(a, b, w, h)
    if (obrys) g.strokeRect(a, b, w, h)
  }
  const kolo = (a: number, b: number, r: number, kolor: string, obrys = true, ry = r) => {
    g.fillStyle = kolor
    g.beginPath()
    g.ellipse(a, b, r, ry, 0, 0, 7)
    g.fill()
    if (obrys) g.stroke()
  }
  const cien = (w: number) => kolo(0, 2, w, '#17120e55', false, w * 0.13)
  const napis = (t: string, a: number, b: number, px: number, kolor: string, obrys = 0) => {
    g.font = `400 ${px}px ${kroj}`
    g.textAlign = 'center'
    g.fillStyle = kolor
    if (obrys) {
      const w = g.lineWidth
      g.lineWidth = obrys
      g.strokeText(t, a, b)
      g.lineWidth = w
    }
    g.fillText(t, a, b)
  }
  /** Neonowy napis: poświata z trzech płaskich obrysów. */
  const neon = (t: string, a: number, b: number, px: number, kolor: string) => {
    g.save()
    g.font = `400 ${px}px ${kroj}`
    g.textAlign = 'center'
    g.strokeStyle = kolor
    for (const [w, al] of [
      [0.5, 0.13],
      [0.32, 0.2],
      [0.16, 1],
    ] as const) {
      g.globalAlpha = al
      g.lineWidth = px * w
      g.strokeText(t, a, b)
    }
    g.fillStyle = '#fff'
    g.fillText(t, a, b)
    g.restore()
  }

  const lampa = () => {
    cien(26)
    ksztalt('M-14 0V-14H14V0Z', '#3a4066')
    g.lineWidth = 15
    ksztalt('M0-10V-300Q0-326-26-326H-66')
    g.lineWidth = 7
    g.strokeStyle = '#8b96b8'
    ksztalt('M0-10V-300Q0-326-26-326H-66')
    g.strokeStyle = INK
    g.lineWidth = 4
    kolo(-78, -312, 40, '#ffe9a822', false)
    kolo(-78, -312, 26, '#ffe9a844', false)
    ksztalt('M-104-332H-52V-318L-60-310H-96L-104-318Z', '#5a648c')
    ksztalt('M-98-312H-58L-64-302H-92Z', '#fff6cf')
  }
  const lampaP = obraz(250, 370, 1, lampa)
  const lampaL = obraz(250, 370, 1, odbite(lampa))
  const auto =
    (c: string, c2: string, van = false) =>
    () => {
      cien(98)
      pole(-80, -14, 28, 16, INK, false)
      pole(52, -14, 28, 16, INK, false)
      if (van) {
        ksztalt('M-86-12V-128Q-86-144-68-144H68Q86-144 86-128V-12Z', c)
        ksztalt('M-86-12V-40H86V-12Z', c2, false)
        ksztalt('M-62-128H62V-88H-62Z', '#2b3570')
        ksztalt('M-56-124H-20L-44-92H-56Z', '#7f9be0', false)
        ksztalt('M0-128V-14')
        pole(-82, -70, 14, 26, '#ff5a3c')
        pole(68, -70, 14, 26, '#ff5a3c')
        pole(-24, -34, 48, 15, '#fff')
      } else {
        ksztalt('M-84-12V-50Q-82-64-66-68L-50-104Q-46-112-36-112H36Q46-112 50-104L66-68Q82-64 84-50V-12Z', c)
        ksztalt('M-82-14V-32H82V-14Z', c2, false)
        ksztalt('M-52-70L-40-100H40L52-70Z', '#2b3570')
        ksztalt('M-44-74L-35-97H-14L-26-74Z', '#7f9be0', false)
        ksztalt('M-80-54H-54V-39H-80ZM80-54H54V-39H80Z', '#ff5a3c')
        ksztalt('M-24-42H24V-25H-24Z', '#fff')
        g.lineWidth = 3
        ksztalt('M-84-20H84')
        g.lineWidth = 4
        ksztalt('M-60-68H60')
      }
    }
  const auta = [
    ['#4f6be0', '#3850b8'],
    ['#d1476f', '#a83457'],
    ['#2fa89c', '#238078'],
    ['#e08a35', '#b86a22'],
    ['#c9cfe6', '#98a0c4'],
  ].map(([a, b]) => obraz(200, 136, 1.2, auto(a!, b!)))
  auta.push(obraz(200, 170, 1.2, auto('#f2f2fa', '#c4c8e2', true)))
  const wiata = obraz(
    210,
    190,
    1.2,
    () => {
      cien(94)
      ksztalt('M-78 0V-136M78 0V-136')
      for (let i = 2; i >= 0; i--) {
        g.save()
        g.translate(i * 17 - 17, -i * 7)
        ksztalt('M-46-64H46L34-22H-34Z', zKolei(['#cfd9ea', '#aebbd4', '#8b99ba'], i))
        g.lineWidth = 2.5
        ksztalt('M-24-64L-18-22M0-64V-22M24-64L18-22M-42-44H42')
        g.lineWidth = 4
        ksztalt('M-34-22L-38-6H38L34-22')
        kolo(-34, -3, 6, INK, false)
        kolo(34, -3, 6, INK, false)
        g.restore()
      }
      ksztalt('M-92-132L-78-164H78L92-132Z', '#1f3bff')
      ksztalt('M-92-132H92V-122H-92Z', '#1429b8')
      napis('WÓZKI', 0, -138, 24, '#fff')
    },
    true,
  )
  const sznur = obraz(260, 120, 1.2, () => {
    cien(116)
    for (let i = 5; i >= 0; i--) {
      const o = i * 22 - 66
      ksztalt(`M${o - 44}-80H${o + 30}L${o + 20}-28H${o - 30}Z`, i % 2 ? '#aebbd4' : '#cfd9ea')
      g.lineWidth = 2.5
      ksztalt(`M${o - 38}-56H${o + 24}M${o - 20}-80L${o - 14}-28M${o + 6}-80L${o + 3}-28`)
      g.lineWidth = 4
      ksztalt(`M${o + 30}-80L${o + 44}-92`)
      kolo(o - 24, -10, 8, INK, false)
      kolo(o + 16, -10, 8, INK, false)
      ksztalt(`M${o - 26}-28V-12M${o + 16}-28V-12`)
    }
  })
  const drzewo = obraz(150, 200, 1.2, () => {
    cien(46)
    ksztalt('M-9 0V-60H9V0Z', '#7a4632')
    ksztalt('M-52-62Q-70-100-38-120-36-168 6-164 48-168 46-124 70-98 50-64 0-44-52-62Z', '#1f6e52')
    ksztalt('M-40-80Q-52-102-26-116-26-152 6-152 24-152 28-140 4-140-4-112-26-100-24-78Z', '#38a06c', false)
  })
  const sosna = obraz(140, 240, 1.2, () => {
    cien(44)
    ksztalt('M-8 0V-40H8V0Z', '#6b3a2a')
    for (const [y, w] of [
      [-36, 56],
      [-88, 44],
      [-138, 32],
    ] as const) {
      ksztalt(`M0${y - 74}L${w} ${y}Q0 ${y + 16} ${-w} ${y}Z`, '#1a5a52')
      ksztalt(`M-2${y - 64}L${-w * 0.8} ${y - 4}L${-w * 0.3} ${y}Z`, '#2f8a6c', false)
    }
  })
  const strzalka = () => {
    cien(50)
    pole(-44, -70, 9, 70, '#8b96b8')
    pole(35, -70, 9, 70, '#8b96b8')
    ksztalt('M-66-152H66V-62H-66Z', '#ffc928')
    ksztalt('M-64-74H64V-64H-64Z', '#d99a10', false)
    g.lineWidth = 15
    ksztalt('M-38-134L-10-107-38-80M4-134L32-107 4-80')
    g.lineWidth = 4
  }
  const strzalkaP = obraz(150, 180, 1.2, strzalka)
  const strzalkaL = obraz(150, 180, 1.2, odbite(strzalka))
  // Sklep: punkt orientacyjny przy starcie
  const sklep = obraz(
    560,
    360,
    2,
    () => {
      cien(262)
      ksztalt('M-262 0V-210H262V0Z', '#4a3578')
      ksztalt('M-262 0V-24H262V0Z', '#33235a', false)
      for (const a of [-236, -112, 112]) {
        ksztalt(`M${a}-10V-138H${a + 112}V-10Z`, '#ffe9a8')
        ksztalt(`M${a + 4}-60H${a + 108}V-14H${a + 4}Z`, '#ffc75e', false)
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 2; j++)
            pole(a + 10 + i * 19, -124 + j * 40, 13, 22, zKolei(['#d92b12', '#2fd3c9', '#1f3bff', '#ff3d8b', '#1e9c4d'], i + j * 2), false)
        g.lineWidth = 3
        ksztalt(`M${a + 4}-98H${a + 108}M${a + 4}-58H${a + 108}`)
        g.lineWidth = 4
        ksztalt(`M${a + 56}-138V-10`)
      }
      ksztalt('M8-6V-142H104V-6Z', '#fff6cf')
      ksztalt('M56-142V-6')
      for (let i = 0; i < 14; i++)
        ksztalt(
          `M${-270 + i * 38.6}-172H${-270 + (i + 1) * 38.6}V-142Q${-270 + (i + 0.5) * 38.6}-126 ${-270 + i * 38.6}-142Z`,
          i % 2 ? '#fff' : '#d92b12',
        )
      ksztalt('M-278-300H278V-176H-278Z', '#1f3bff')
      ksztalt('M-274-192H274V-180H-274Z', '#1429b8', false)
      g.lineWidth = 3
      g.strokeStyle = '#ffc928'
      g.strokeRect(-268, -290, 536, 100)
      neon('NOCNY 24H', 0, -214, 80, '#ff3d8b')
    },
    true,
  )
  const kebab = obraz(
    300,
    320,
    1.7,
    () => {
      cien(126)
      ksztalt('M-116 0V-150H116V0Z', '#d92b12')
      ksztalt('M-116 0V-34H116V0Z', '#a51d0a', false)
      ksztalt('M-98-54V-138H98V-54Z', '#ffe9a8')
      ksztalt('M-86-60Q-80-130-62-130T-40-60Z', '#a8481c')
      ksztalt('M-76-66Q-72-120-62-122L-60-66Z', '#d3702f', false)
      ksztalt('M-63-142V-54')
      ksztalt('M10-56Q6-96 34-96T58-56Z', '#fff')
      kolo(34, -108, 16, '#f0a07c')
      ksztalt('M16-114Q18-136 34-136T52-114Z', '#fff')
      ksztalt('M24-104Q34-96 44-104')
      ksztalt('M-108-56H108V-42H-108Z', '#ffc928')
      for (let i = 0; i < 8; i++)
        ksztalt(`M${-128 + i * 32}-176H${-96 + i * 32}V-146Q${-112 + i * 32}-130 ${-128 + i * 32}-146Z`, i % 2 ? '#fff' : '#1e9c4d')
      ksztalt('M-90-176V-196M90-176V-196')
      ksztalt('M-128-282H128V-194H-128Z', '#2a1a4a')
      neon('KEBAB', 0, -236, 46, '#ff7a1f')
      napis('U ZBYCHA', 0, -206, 22, '#ffe45c')
    },
    true,
  )
  const szyld = (t: string, c: string, obrazek: () => void) => () => {
    cien(40)
    pole(-10, -150, 20, 150, '#5a648c')
    ksztalt('M-104-270H104V-146H-104Z', '#1c1440')
    g.lineWidth = 4
    g.strokeStyle = c
    g.strokeRect(-95, -261, 190, 106)
    g.strokeStyle = INK
    neon(t, 0, -176, t.length > 5 ? 34 : 48, c)
    obrazek()
  }
  const neony = [
    obraz(
      240,
      310,
      1.5,
      szyld('DYSKO', '#ff3d8b', () => {
        g.save()
        g.translate(0, -238)
        for (let i = 0; i < 5; i++) {
          g.fillStyle = zKolei(['#2fd3c9', '#ffc928', '#ff3d8b', '#fff', '#8fe06a'], i)
          g.fillRect(-60 + i * 26, -6, 14, 14)
        }
        g.restore()
      }),
      true,
    ),
    obraz(
      240,
      310,
      1.5,
      szyld('KRĘGLE', '#2fd3c9', () => {
        for (const a of [-34, 0, 34]) {
          kolo(a, -222, 8, '#fff', false, 11)
          kolo(a, -238, 5, '#fff', false)
          pole(a - 4, -231, 8, 3, '#d92b12', false)
        }
      }),
      true,
    ),
    obraz(
      240,
      310,
      1.5,
      szyld('BAR', '#ffc928', () => {
        neon('ZAMKNIĘTY', 0, -232, 20, '#d92b12')
      }),
      true,
    ),
  ]
  const tablica = (a: string, b: string, c: string, c2: string, f: string) => () => {
    cien(90)
    pole(-70, -110, 12, 110, '#8b96b8')
    pole(58, -110, 12, 110, '#8b96b8')
    ksztalt('M-128-230H128V-104H-128Z', c)
    ksztalt('M-125-122H125V-107H-125Z', c2, false)
    napis(a, 0, -178, 34, f)
    napis(b, 0, -138, b.length > 10 ? 25 : 34, f)
  }
  const tablice = [
    tablica('ZWROT WÓZKA', '2 ZŁOTE', '#ffc928', '#d99a10', INK),
    tablica('PIEROGI', '2 + 1 GRATIS', '#d92b12', '#a51d0a', '#fff'),
    tablica('TU BYŁ', 'WOJTEK', '#fff', '#c4c8e2', '#1f3bff'),
  ].map((f) => obraz(280, 250, 1.4, f, true))
  const myjnia = obraz(
    420,
    250,
    1.4,
    () => {
      cien(196)
      ksztalt('M-196 0V-150H196V0Z', '#3fb4d8')
      ksztalt('M-196 0V-26H196V0Z', '#2a86aa', false)
      for (const a of [-170, 14]) {
        ksztalt(`M${a} 0V-118H${a + 156}V0Z`, '#152046')
        for (let i = 0; i < 6; i++)
          ksztalt(
            `M${a + 4 + i * 25}-116H${a + 29 + i * 25}V-46Q${a + 16 + i * 25}-34 ${a + 4 + i * 25}-46Z`,
            i % 2 ? '#ff3d8b' : '#1f3bff',
          )
      }
      ksztalt('M-208-222H208V-146H-208Z', '#fff')
      ksztalt('M-204-160H204V-149H-204Z', '#c4c8e2', false)
      neon('MYJNIA', 0, -164, 56, '#1f9bd8')
      for (const [a, b, r] of [
        [-170, -200, 13],
        [-150, -182, 8],
        [168, -190, 14],
        [146, -206, 8],
      ] as const)
        kolo(a, b, r, '#bff0ff')
    },
    true,
  )
  const blok = (c: string, c2: string, s: number) => () => {
    cien(120)
    ksztalt('M-120 0V-330H120V0Z', c)
    ksztalt('M60 0V-330H118V-2Z', c2, false)
    ksztalt('M-128-342H128V-326H-128Z', c2)
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 6; i++) {
        const q = (i * 7 + j * 5 + s * 3 + i * j) % 7
        pole(-104 + i * 37, -308 + j * 39, 22, 20, q < 2 ? '#ffc928' : q == 2 ? '#ffe9a8' : q == 3 ? '#8fd4ff' : '#2b2a5e', false)
        if (i % 3 == 1) pole(-108 + i * 37, -291 + j * 39, 30, 9, i % 2 ? '#d1476f' : '#2fa89c', false)
      }
  }
  const bloki = [
    obraz(270, 370, 1.2, blok('#7a75b8', '#5f5a9c', 1)),
    obraz(270, 370, 1.2, blok('#b87a8c', '#955f74', 2)),
    obraz(270, 370, 1.2, blok('#5f8fae', '#497392', 4)),
  ]
  // Kibice: dwie pozy każdej grupki
  const kibice = (s: number, up: boolean) => () => {
    cien(96)
    ;[-66, -22, 24, 68].forEach((a, i) => {
      const c = zKolei(['#ff3d8b', '#ffc928', '#2fd3c9', '#f2f2fa', '#7a2be0', '#1e9c4d', '#f29a1f', '#d92b12'], i * 3 + s * 2),
        y = ((i + s) % 2) * -10,
        u = up == i % 2 > 0
      g.save()
      g.translate(a, y)
      g.lineWidth = 14
      const m = u ? 'M-18-62L-34-112M18-62L34-112' : 'M-18-62L-36-40M18-62L32-104'
      ksztalt(m)
      g.strokeStyle = c
      g.lineWidth = 7
      ksztalt(m)
      g.strokeStyle = INK
      g.lineWidth = 4
      ksztalt('M-22 8V-52Q-22-74 0-74T22-52V8Z', c)
      kolo(0, -90, 17, zKolei(['#f0a07c', '#e8b48c', '#c98258'], i + s))
      ksztalt('M-17-94Q-18-114 0-114T17-94Z', zKolei(['#6b3a2a', '#17120e', '#ffe45c', '#d92b12'], i + s * 3))
      kolo(0, -82, u ? 5 : 3, '#7a1408', false)
      if (i == s % 4) {
        if (s % 2) (pole(24, -128, 16, 24, '#ffc928'), pole(24, -132, 16, 7, '#fff', false))
        else {
          ksztalt('M-2-172H70V-134H-2Z', '#fff')
          napis('DAWAJ!', 34, -145, 17, '#d92b12')
        }
      }
      g.restore()
    })
  }
  const tlum = [0, 1, 2, 3].flatMap((s) => [obraz(230, 200, 1.2, kibice(s, false), true), obraz(230, 200, 1.2, kibice(s, true), true)])
  const pacholek = obraz(60, 70, 1.2, () => {
    cien(24)
    ksztalt('M-22 0V-8H22V0Z', '#d9601a')
    ksztalt('M-15-8L-4-48H4L15-8Z', '#ff7a1f')
    ksztalt('M-11-22L-8-34H8L11-22Z', '#fff', false)
  })
  // Brama startu, wskaźnik zjazdu i girlanda wiszą nad drogą
  const brama = (t: string, c: string, c2: string, szach: string, tc: string) => () => {
    for (const e of [-1, 1]) {
      ksztalt(`M${e * 250 - 9} 0V-300H${e * 250 + 9}V0Z`, '#8b96b8')
      pole(e * 250 + 2, -298, 5, 296, '#6a759a', false)
      ksztalt(`M${e * 250 - 20} 0V-16H${e * 250 + 20}V0Z`, '#ffc928')
    }
    ksztalt('M-272-344H272V-250H-272Z', c)
    ksztalt('M-269-272H269V-262H-269Z', c2, false)
    for (let i = 0; i < 34; i++)
      for (let j = 0; j < 2; j++) pole(-270 + (i * 540) / 34, -264 + j * 6, 540 / 34, 6, (i + j) % 2 ? szach : INK, false)
    ksztalt('M-272-344H272V-250H-272Z')
    for (let i = 0; i < 17; i++) kolo(-256 + i * 32, -348, 6, zKolei(['#ffe45c', '#fff'], i))
    napis(t, 0, -284, 50, tc, 12)
  }
  const start = obraz(570, 380, 1.6, brama('WÓZKOWISKO', '#d92b12', '#a51d0a', '#fff', '#fff'), true)
  const zjazd = obraz(570, 380, 1.4, brama('UWAGA, Z GÓRKI!', '#1f3bff', '#1429b8', '#ffc928', '#ffc928'), true)
  const tabliczka = obraz(
    570,
    380,
    1.4,
    () => {
      ksztalt('M-190-120H190V-20H-190Z', '#ffc928')
      ksztalt('M-187-34H187V-23H-187Z', '#d99a10', false)
      napis('GARAŻ -1', 36, -52, 60, INK)
      pole(-176, -106, 66, 66, '#1f3bff')
      napis('P', -143, -54, 54, '#fff')
    },
    true,
  )
  const girlanda = obraz(700, 520, 1.2, () => {
    for (const e of [-1, 1]) {
      ksztalt(`M${e * 330 - 6} 0V-470H${e * 330 + 6}V0Z`, '#7a4632')
      kolo(e * 330, -474, 10, '#ffc928')
    }
    const Y = (t: number) => -464 + 240 * t * (1 - t)
    ksztalt(Array.from({ length: 21 }, (_, i) => (i ? 'L' : 'M') + (-330 + 33 * i) + ' ' + Y(i / 20)).join(''))
    for (let i = 1; i < 16; i++) {
      const t = i / 16,
        a = -330 + 660 * t,
        c = zKolei(['#ffe45c', '#ff3d8b', '#2fd3c9', '#ff7a1f'], i)
      kolo(a, Y(t) + 12, 19, c + '44', false)
      kolo(a, Y(t) + 12, 9, c)
    }
  })

  // Niebo, dalekie miasto i bliskie domy. Szew jest niewidoczny, bo każda warstwa ma szerokość NIEBO.
  const niebo = ((): [Warstwa, Warstwa, Warstwa] => {
    let ziarno = 7
    const q = () => (ziarno = (ziarno * 16807) % 2147483647) / 2147483647
    const warstwa = (h: number, rysuj: () => void): Warstwa => {
      const plotno = nowe(NIEBO * 1.5, h * 1.5)
      g.scale(1.5, 1.5)
      rysuj()
      return { plotno, h }
    }
    const niebo = warstwa(420, () => {
      const l = g.createLinearGradient(0, 0, 0, 420)
      l.addColorStop(0, '#0b0f33')
      l.addColorStop(0.45, '#251f63')
      l.addColorStop(0.8, '#5b3a8e')
      l.addColorStop(1, '#a04c8c')
      g.fillStyle = l
      g.fillRect(0, 0, NIEBO, 420)
      for (let i = 0; i < 70; i++) {
        g.fillStyle = i % 4 ? '#c9c6ff' : '#fff'
        const r = 1 + q() * 1.8
        g.fillRect(q() * NIEBO, q() * 300, r, r)
      }
      // Poświata księżyca, tarcza, cień i kratery
      g.fillStyle = '#fff2b80f'
      g.beginPath()
      g.arc(150, 268, 74, 0, 7)
      g.fill()
      g.fillStyle = '#fff2b81c'
      g.beginPath()
      g.arc(150, 268, 56, 0, 7)
      g.fill()
      g.fillStyle = '#fff2b8'
      g.beginPath()
      g.arc(150, 268, 38, 0, 7)
      g.fill()
      g.fillStyle = '#ecd685'
      g.beginPath()
      g.arc(150, 268, 38, -0.6, 2.2)
      g.arc(138, 258, 38, 1.75, -0.15, true)
      g.fill()
      for (const [X, Y, r] of [
        [136, 256, 7],
        [160, 274, 5],
        [142, 284, 4],
      ] as const) {
        g.beginPath()
        g.arc(X, Y, r, 0, 7)
        g.fill()
      }
      // Chmury powtórzone po bokach, żeby szew nieba był niewidoczny
      for (const [X, Y, w] of [
        [330, 190, 70],
        [520, 250, 90],
        [40, 310, 80],
        [640, 200, 50],
        [230, 292, 60],
      ].flatMap(([a, b, w]) => [
        [a, b, w],
        [a! - NIEBO, b, w],
        [a! + NIEBO, b, w],
      ]) as Trojka[]) {
        g.fillStyle = '#4d3f96'
        g.beginPath()
        g.ellipse(X, Y, w, 9, 0, 0, 7)
        g.ellipse(X - w * 0.2, Y - 9, w * 0.45, 11, 0, 0, 7)
        g.fill()
        g.fillStyle = '#7059b4'
        g.beginPath()
        g.ellipse(X - w * 0.25, Y - 14, w * 0.32, 5, 0, 0, 7)
        g.fill()
      }
    })
    const dal = warstwa(150, () => {
      g.fillStyle = '#43347f'
      let X = 0
      while (X < NIEBO) {
        const w = Math.min(NIEBO - X, 26 + q() * 44),
          h = 36 + q() * 56
        g.fillRect(X, 150 - h, w + 1, h)
        X += w
      }
      // Wieża telewizyjna i komin
      g.fillRect(404, 20, 7, 130)
      g.beginPath()
      g.ellipse(407.5, 58, 15, 8, 0, 0, 7)
      g.fill()
      g.fillRect(600, 48, 15, 102)
      g.fillStyle = '#d92b12'
      g.fillRect(600, 60, 15, 8)
      g.fillRect(600, 80, 15, 8)
      for (const [X, Y] of [
        [407.5, 18],
        [607, 46],
      ] as const) {
        g.fillStyle = '#ff5a3c44'
        g.beginPath()
        g.arc(X, Y, 8, 0, 7)
        g.fill()
        g.fillStyle = '#ff7a5c'
        g.beginPath()
        g.arc(X, Y, 3.5, 0, 7)
        g.fill()
      }
    })
    const domy = warstwa(110, () => {
      let X = 0
      while (X < NIEBO) {
        const w = Math.min(NIEBO - X, 44 + q() * 50),
          h = 34 + q() * 52
        g.fillStyle = '#292462'
        g.fillRect(X, 110 - h, w + 1, h)
        g.fillStyle = '#352e78'
        g.fillRect(X, 110 - h, w + 1, 5)
        g.fillStyle = '#211c52'
        g.fillRect(X + w - 8, 110 - h, 9, h)
        for (let i = X + 7; i < X + w - 14; i += 10)
          for (let j = 110 - h + 12; j < 96; j += 12)
            if (q() < 0.42) {
              g.fillStyle = ['#ffc928', '#ffe9a8', '#ff9a5c', '#8fd4ff'][(q() * 3.3) | 0]!
              g.fillRect(i, j, 5, 7)
            }
        X += w
      }
      g.fillStyle = '#1d3a55'
      for (let i = 0; i < NIEBO; i += 24) {
        g.beginPath()
        g.ellipse(i + 12, 110, 18, 10 + q() * 9, 0, 0, 7)
        g.fill()
      }
    })
    return [niebo, dal, domy]
  })()

  const przyklad = `20px ${kroj}`
  if (!document.fonts.check(przyklad, 'WÓZKŁ'))
    document.fonts.load(przyklad, 'WÓZKŁ').then(
      () => {
        for (const w of czekaja) if (w.napis) w.gotowe = null
      },
      () => {},
    )

  return {
    niebo,
    /** Każda nazwa z planu ma listę odmian. */
    rzeczy: {
      auto: auta,
      blok: bloki,
      brama: [start],
      drzewo: [drzewo],
      girlanda: [girlanda],
      kebab: [kebab],
      kibice: tlum,
      lampaL: [lampaL],
      lampaP: [lampaP],
      myjnia: [myjnia],
      neon: neony,
      pacholek: [pacholek],
      sklep: [sklep],
      sosna: [sosna],
      strzalkaL: [strzalkaL],
      strzalkaP: [strzalkaP],
      sznur: [sznur],
      tablica: tablice,
      wiata: [wiata],
      zjazd: [zjazd],
    } satisfies Record<Rzecz, Obraz[]>,
    tabliczka,
    /** Rysuje jeden obrazek na zapas, żeby żaden nie zatrzymał gry w trakcie wyścigu. */
    dorysuj() {
      czekaja.find((w) => !w.gotowe)?.plotno()
    },
  }
}
