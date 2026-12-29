// Osiem superataków. Siła i chwile trafień są te same (SUPER_CIOSY w walka.ts), a cała reszta jest inna.
// Układ: (0,0) na ziemi pod trafionym, x rośnie w stronę od atakującego.

import { INK, elipsa, figura, kolo, ogranicz, tusz, wielokat, type Plotno, type Punkt } from '../wozkowisko/pedzel.ts'
import { malujWojownika, type Poza } from './postac.ts'
import { SUPER_CIOSY } from './walka.ts'

export const ULTY: { nazwa: string; tlo: [string, string] }[] = [
  { nazwa: 'Do dna!', tlo: ['#0b2a8a', '#ffb52e'] },
  { nazwa: 'Korek w kosmos!', tlo: ['#160a3c', '#d92b12'] },
  { nazwa: 'Fala piany!', tlo: ['#0b5f86', '#9fe8ff'] },
  { nazwa: 'Sto ząbków!', tlo: ['#17120e', '#ffd21f'] },
  { nazwa: 'Wstrząśnij tym!', tlo: ['#5b0a45', '#ff4fa0'] },
  { nazwa: 'Do słoika!', tlo: ['#0c3b1c', '#b6e04a'] },
  { nazwa: 'Deszcz winogron!', tlo: ['#1d0a45', '#a64dff'] },
  { nazwa: 'Epoka lodowcowa!', tlo: ['#063a5c', '#5ff0ea'] },
]
const KONIEC = SUPER_CIOSY.at(-1)!
const HUK: Poza = { x: 0, y: 0, kat: 0, sx: 1, sy: 1, przod: [52, -70, 2], tyl: [-46, -70, 2], nogaP: [24, 0], nogaT: [-24, 0], mina: 'effort' }

/** Stałe losowanie dla kawałka numer `n`, żeby nic nie migało między klatkami. */
const los = (n: number) => Math.abs((Math.sin(n * 127.1) * 43758.5) % 1)
const odcinek = (t: number, a: number, b: number) => ogranicz((t - a) / (b - a))

/** Pasy w barwach ultu za walczącymi. Układ ekranu. */
export function tloUltu(g: Plotno, i: number, W: number, H: number, zegar: number, a: number, spokoj: boolean) {
  const [ciemny, jasny] = ULTY[i]!.tlo
  g.save()
  g.globalAlpha = a
  g.fillStyle = ciemny
  g.fillRect(-W, -H * 2, W * 2, H * 4)
  g.globalAlpha = a * 0.34
  const R = W + H
  for (let n = 0; n < 11; n++) {
    const kat = (n / 11) * 6.283 + (spokoj ? 0 : zegar / 70)
    wielokat(g, [[0, -H * 0.2], [Math.cos(kat) * R, Math.sin(kat) * R], [Math.cos(kat + 0.3) * R, Math.sin(kat + 0.3) * R]] as Punkt[], jasny)
  }
  g.restore()
}

/** Kawałki lecące z miejsca wybuchu. */
function odlamki(g: Plotno, t: number, ile: number, kolory: string[], r: number, y = -90) {
  const s = t - KONIEC
  if (s < 0 || s > 34) return
  for (let n = 0; n < ile; n++) {
    const kat = los(n) * 6.283
    const v = 5 + los(n + 50) * 13
    g.save()
    g.translate(Math.cos(kat) * v * s, y + Math.sin(kat) * v * s + 0.35 * s * s)
    g.rotate(s * (los(n + 9) - 0.5) * 0.5)
    g.globalAlpha = 1 - s / 34
    const q = r * (0.5 + los(n + 3))
    wielokat(g, [[-q, -q * 0.6], [q * 0.7, -q], [q, q * 0.5], [-q * 0.3, q]] as Punkt[], INK)
    wielokat(g, [[-q * 0.72, -q * 0.42], [q * 0.5, -q * 0.74], [q * 0.74, q * 0.34], [-q * 0.22, q * 0.72]] as Punkt[], kolory[n % kolory.length]!)
    g.restore()
  }
}

function ogon(g: Plotno, dl: number, r: number, zegar: number) {
  for (const [q, c] of [[1.15, INK], [1, '#ff5a1f'], [0.68, '#ffc928'], [0.36, '#fff']] as const) {
    const L = dl * q * (0.9 + Math.sin(zegar * 1.3 + q * 5) * 0.1)
    wielokat(g, [[0, -r * q], [-L * 0.6, -r * q * 0.7], [-L, 0], [-L * 0.55, r * q * 0.6], [0, r * q]] as Punkt[], c)
  }
}

function korek(g: Plotno, q: number) {
  g.scale(q, q)
  tusz(g, 5)
  figura(g, 'M-34-17H6V17H-34ZM6-25H26Q36 0 26 25H6Z', '#d9a066')
  figura(g, 'M-28-10h7M-14 6h8M-24 9h5M12-12h7M14 8h6', null)
}

function kapsel(g: Plotno, r: number) {
  g.beginPath()
  for (let n = 0; n < 40; n++) {
    const a = (n / 40) * 6.283
    const d = n % 2 ? r * 0.82 : r
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d)
  }
  g.closePath()
  g.fillStyle = '#2a2430'
  g.fill()
  tusz(g, r * 0.07)
  g.strokeStyle = '#fff'
  g.stroke()
  kolo(g, 0, 0, r * 0.66, '#ffd21f', false)
  kolo(g, 0, 0, r * 0.57, INK, false)
  g.lineWidth = 1
  wielokat(g, [[0, -r * 0.46], [r * 0.13, -r * 0.13], [r * 0.46, 0], [r * 0.13, r * 0.13], [0, r * 0.46], [-r * 0.13, r * 0.13], [-r * 0.46, 0], [-r * 0.13, -r * 0.13]] as Punkt[], '#ffd21f')
}

function piesc(g: Plotno, q: number) {
  g.scale(q, q)
  tusz(g, 5)
  for (const [x, y, r] of [[-62, 6, 26], [-84, -10, 22], [-90, 20, 24], [-40, -14, 18], [-42, 22, 17]] as const) kolo(g, x, y, r, '#fff')
  figura(g, 'M-30-30H12Q30-30 30-14V16Q30 32 12 32H-30Q-44 0-30-30Z', '#fff')
  figura(g, 'M30-12H4M31 2H4M30 16H4M-6-30Q-20-44-30-30', null)
}

const ULT: ((g: Plotno, t: number, zegar: number) => void)[] = [
  // Kufel: zalewa ekran piwem, a na koniec spada sam, tylko dziesięć razy większy
  (g, t, zegar) => {
    const h = 165 * odcinek(t, 2, 26) * (1 - odcinek(t, KONIEC + 2, KONIEC + 20))
    const przod = -620 + 1300 * odcinek(t, 0, 16)
    if (h > 2) {
      const fala = (x: number) => -h - Math.sin(x / 46 + zegar / 5) * 13 - 90 * Math.exp(-(((x - przod) / 90) ** 2))
      const P: Punkt[] = [[-900, 160]]
      for (let x = -900; x <= przod; x += 30) P.push([x, fala(x)])
      P.push([przod + 24, 160])
      g.globalAlpha = 0.72
      wielokat(g, P, '#f29a1f')
      g.globalAlpha = 1
      tusz(g, 5)
      for (let x = -870; x <= przod; x += 38) kolo(g, x, fala(x) - 3, 21 + los(x) * 9, '#fff')
      for (let x = -870; x <= przod; x += 38) kolo(g, x, fala(x) + 5, 19, '#fff', false)
      for (let n = 0; n < 22; n++) {
        const x = los(n) * 900 - 500
        if (x < przod) kolo(g, x, -((zegar * (1 + los(n + 7)) * 2 + n * 40) % Math.max(20, h - 10)), 3 + los(n + 2) * 5, '#ffe9a8', false)
      }
    }
    const spada = odcinek(t, 54, KONIEC)
    if (spada > 0) {
      const po = Math.max(0, t - KONIEC)
      const plask = Math.exp(-po / 4) * +(po > 0)
      g.save()
      g.globalAlpha = 1 - odcinek(po, 14, 28)
      g.translate(0, 30 - 900 * (1 - spada) ** 1.5)
      g.rotate((1 - spada) * -0.5)
      g.scale(2 * (1 + plask * 0.25), 2 * (1 - plask * 0.3))
      malujWojownika(g, 0, HUK, false, null)
      g.restore()
    }
    odlamki(g, t, 18, ['#fff', '#f29a1f'], 17)
  },
  // Butelka: seria z korków jak z karabinu, a potem korek wielkości rakiety
  (g, t, zegar) => {
    for (const k of SUPER_CIOSY.slice(0, 7)) {
      const p = (t - k + 7) / 7
      if (p < 0 || p > 2.6) continue
      g.save()
      const y = -86 + (los(k) - 0.5) * 70
      g.translate(p <= 1 ? -210 * (1 - p) : (p - 1) * 150, p <= 1 ? y : y - (p - 1) * 90 + (p - 1) ** 2 * 90)
      g.rotate(p <= 1 ? 0 : p * 5)
      if (p <= 1) ogon(g, 110, 13, zegar)
      korek(g, 0.85)
      g.restore()
    }
    const p = odcinek(t, 52, KONIEC)
    if (p > 0 && t < KONIEC + 26) {
      g.save()
      g.translate(p < 1 ? -900 * (1 - p) ** 1.3 - 40 : (t - KONIEC) * 42, -92 + Math.sin(zegar * 1.7) * 3)
      ogon(g, 480, 64, zegar)
      korek(g, 3)
      g.restore()
    }
    odlamki(g, t, 20, ['#ff5a1f', '#ffc928', '#fff'], 16)
  },
  // Piana: ze wszystkich stron wyskakują pięści z piany, na koniec klaśnięcie dwiema wielkimi
  (g, t) => {
    tusz(g, 5)
    const chmura = odcinek(t, 0, 14) * (1 - odcinek(t, KONIEC + 4, KONIEC + 24))
    for (let n = 0; n < 26; n++) kolo(g, (n - 13) * 44, 24 + los(n) * 14, (30 + los(n + 4) * 42) * chmura, '#fff')
    for (let n = 0; n < 26; n++) kolo(g, (n - 13) * 44, 30 + los(n) * 14, (28 + los(n + 4) * 40) * chmura, '#e6f8ff', false)
    SUPER_CIOSY.slice(0, 7).forEach((k, n) => {
      const p = (t - k + 6) / 6
      if (p < 0 || p > 2.6) return
      const kat = [0.2, 2.9, 1.2, -2.6, 0.7, 2.2, -0.5][n]!
      const d = p < 1 ? 330 * (1 - p) ** 1.5 + 44 : 44 + (p - 1) * 120
      g.save()
      g.translate(-Math.cos(kat) * d, -88 + Math.sin(kat) * d)
      g.rotate(-kat)
      g.globalAlpha = 1 - odcinek(p, 1.5, 2.6)
      piesc(g, 1.5)
      g.restore()
    })
    const p = odcinek(t, 50, KONIEC)
    if (p > 0 && t < KONIEC + 26)
      for (const bok of [-1, 1]) {
        g.save()
        const zamach = p < 0.6 ? 330 + Math.sin((p / 0.6) * 1.57) * 60 : 390 - 320 * ((p - 0.6) / 0.4) ** 2
        g.translate(bok * (zamach + Math.max(0, t - KONIEC - 8) * 16), -100)
        g.scale(-bok, 1)
        piesc(g, 2.7)
        g.restore()
      }
    odlamki(g, t, 24, ['#fff', '#9fe8ff'], 20)
  },
  // Kapsel: piła tarczowa jeździ w tę i z powrotem, a na koniec tnie ekran od góry
  (g, t, zegar) => {
    if (t < 50) {
      const x = Math.cos(((t - 8) / 12) * Math.PI) * 190
      g.save()
      g.translate(t < 8 ? -500 + t * 86 : x, -84 + Math.sin(t / 5) * 26)
      g.rotate(zegar * 0.9)
      kapsel(g, 74)
      g.restore()
      if (Math.abs(x) < 90)
        for (let n = 0; n < 9; n++) {
          const a = los(n + Math.floor(zegar)) * 6.283
          wielokat(g, [[Math.cos(a) * 30, -84 + Math.sin(a) * 30], [Math.cos(a) * 170, -84 + Math.sin(a) * 170], [Math.cos(a + 0.09) * 40, -84 + Math.sin(a + 0.09) * 40]] as Punkt[], n % 2 ? '#fff' : '#ffd21f')
        }
    }
    const p = odcinek(t, 54, KONIEC)
    if (p > 0) {
      const po = t - KONIEC
      if (po >= 0) {
        // Rozcięcie przez cały ekran
        const w = 60 * Math.exp(-po / 7)
        wielokat(g, [[-w - 8, -900], [w + 8, -900], [w * 0.4, 260], [-w * 0.4, 260]] as Punkt[], INK)
        wielokat(g, [[-w, -900], [w, -900], [w * 0.3, 260], [-w * 0.3, 260]] as Punkt[], '#fff')
      }
      if (po < 24) {
        g.save()
        g.globalAlpha = 1 - odcinek(po, 12, 24)
        g.translate(0, po < 0 ? -90 - 800 * (1 - p) ** 1.4 : -90 + Math.min(70, po * 9))
        g.rotate(-zegar * 0.7)
        kapsel(g, 150)
        g.restore()
      }
    }
    odlamki(g, t, 18, ['#ffd21f', '#fff'], 14)
  },
  // Koktajl: zamyka rywala w szejkerze i trzęsie, ile wlezie
  (g, t, zegar) => {
    if (t >= KONIEC + 3) return odlamki(g, t, 34, ['#ff4fa0', '#ffe45c', '#fff', '#c9d6e2'], 20)
    const zamkniety = odcinek(t, 0, 7)
    const trzesie = t > 7 && t < 48 ? 1 : 0
    const skok = odcinek(t, 48, 62)
    g.save()
    g.translate(Math.sin(zegar * 1.6) * 24 * trzesie, 14 - Math.abs(Math.sin(zegar * 0.8)) * 66 * trzesie - (t < 62 ? 330 * Math.sin(skok * 1.57) : 330 * (1 - odcinek(t, 62, KONIEC) ** 2)))
    g.rotate(Math.sin(zegar * 1.1) * 0.42 * trzesie + (t < KONIEC ? skok * 6.283 * odcinek(t, 48, 70) : 0))
    tusz(g, 7)
    figura(g, 'M-74-112H74L56 6Q0 18-56 6Z', '#c9d6e2')
    figura(g, 'M-58-100H-34L-30 2-46 0Z', '#fff', false)
    figura(g, 'M42-100H62L48 2 38 4Z', '#8fa3b5', false)
    figura(g, 'M-66-76H66L63-54H-63Z', '#ff4fa0')
    g.translate(0, -420 * (1 - zamkniety))
    figura(g, 'M-78-112Q-74-176-34-190V-212Q0-226 34-212V-190Q74-176 78-112Z', '#dfe8f0')
    figura(g, 'M-60-122Q-56-164-26-176L-16-172Q-40-150-42-122Z', '#fff', false)
    g.restore()
    if (trzesie)
      for (let n = 0; n < 7; n++) {
        const a = los(n + Math.floor(zegar / 2)) * 6.283
        kolo(g, Math.cos(a) * 150, -120 + Math.sin(a) * 110, 7 + los(n) * 9, n % 2 ? '#ff4fa0' : '#ffe45c')
      }
  },
  // Ogórek: słoik, zalewa, przyprawy, zakrętka i wybuch
  (g, t, zegar) => {
    if (t >= KONIEC + 2) return odlamki(g, t, 38, ['#dffbe8', '#b6e04a', '#fff', '#4aa336'], 20)
    const spada = odcinek(t, 0, 7)
    const drzy = t > 60 ? Math.sin(zegar * 2.2) * (t - 60) * 0.7 : 0
    g.save()
    g.translate(drzy, 16 - 520 * (1 - spada) ** 2)
    const poziom = 165 * odcinek(t, 7, 34)
    g.save()
    g.beginPath()
    g.roundRect(-88, -196, 176, 200, 26)
    g.clip()
    g.fillStyle = '#a9d83a99'
    g.fillRect(-90, -poziom + Math.sin(zegar / 5) * 4, 180, poziom + 20)
    for (let n = 0; n < 14; n++) kolo(g, (los(n) - 0.5) * 160, -((zegar * (1.5 + los(n + 3)) + n * 31) % Math.max(12, poziom)), 3 + los(n + 1) * 6, '#f2ffd0', false)
    SUPER_CIOSY.slice(0, 7).forEach((k, n) => {
      // Każde trafienie to kolejna przyprawa wrzucona do środka
      if (t < k - 4) return
      const y = Math.min(-14 - los(n) * 60, -260 + (t - k + 4) * 32)
      g.save()
      g.translate((n - 3) * 22, y)
      g.rotate(n + zegar / 40)
      tusz(g, 4)
      if (n % 3 === 0) figura(g, 'M-14 0Q-14-16 0-16 14-16 14 0 14 12 0 14-14 12-14 0ZM0-16V-26', '#fff')
      else if (n % 3 === 1) figura(g, 'M0-26Q6-10 20-8 8-2 10 12 0 2-10 12-8-2-20-8-6-10 0-26Z', '#4aa336')
      else figura(g, 'M-20-4Q0-18 22 2 4 14-20-4Z', '#d92b12')
      g.restore()
    })
    g.restore()
    g.fillStyle = '#ffffff30'
    g.beginPath()
    g.roundRect(-88, -196, 176, 200, 26)
    g.fill()
    tusz(g, 7)
    g.stroke()
    g.fillStyle = '#ffffffaa'
    g.beginPath()
    g.roundRect(-70, -170, 15, 130, 8)
    g.fill()
    const wieko = odcinek(t, 46, 58)
    if (wieko > 0) {
      g.translate(0, -300 * (1 - wieko) ** 2 - (t > 60 ? Math.abs(drzy) * 0.6 : 0))
      figura(g, 'M-84-226H84V-192H-84Z', '#d92b12')
      figura(g, 'M-60-224V-194M-36-224V-194M-12-224V-194M12-224V-194M36-224V-194M60-224V-194', null)
    }
    if (t > 58) {
      // Pęknięcia tuż przed wybuchem
      tusz(g, 5)
      g.strokeStyle = '#fff'
      figura(g, 'M-50-60L-20-90-34-116 2-140M60-40L30-70 48-100 20-120', null)
    }
    g.restore()
  },
  // Winogrono: grad płonących winogron i cała kiść na finał
  (g, t, zegar) => {
    SUPER_CIOSY.slice(0, 7).forEach((k, n) => {
      const p = (t - k + 12) / 12
      if (p < 0 || p > 1) return
      g.save()
      const cel = (los(n) - 0.5) * 70
      g.translate(cel - 420 * (1 - p), -80 - 460 * (1 - p))
      g.rotate(0.83)
      ogon(g, 170, 27, zegar + n)
      tusz(g, 5)
      kolo(g, 0, 0, 27, '#7a2be0')
      kolo(g, 5, -9, 8, '#d9b8ff', false)
      g.restore()
    })
    const p = odcinek(t, 48, KONIEC)
    if (p > 0 && p < 1) {
      g.save()
      g.translate(-760 * (1 - p) ** 1.2, -90 - 720 * (1 - p) ** 1.2)
      g.rotate(0.76)
      ogon(g, 560, 150, zegar)
      tusz(g, 9)
      for (const [x, y] of [[-70, -62], [-70, 0], [-70, 62], [0, -34], [0, 34], [62, 0]] as const) {
        kolo(g, x, y, 48, '#7a2be0')
        kolo(g, x + 14, y - 15, 12, '#d9b8ff', false)
      }
      g.restore()
    }
    const po = t - KONIEC
    if (po >= 0 && po < 26)
      // Słup ognia po uderzeniu
      for (const [q, c] of [[1, INK], [0.88, '#ff5a1f'], [0.6, '#ffc928'], [0.3, '#fff']] as const) {
        const w = 150 * q * (1 - po / 26)
        wielokat(g, [[-w * 1.5, 20], [-w * 0.6, -300], [-w * 0.8, -900], [w * 0.8, -900], [w * 0.6, -300], [w * 1.5, 20]] as Punkt[], c)
      }
    odlamki(g, t, 22, ['#7a2be0', '#a64dff', '#ffc928'], 22)
  },
  // Kostka: kolce lodu z ziemi, zamrożenie i sopel, który wszystko rozbija
  (g, t, zegar) => {
    const lod = (x: number, h: number, w: number, k: number) => {
      wielokat(g, [[x - w - 5, 24], [x + k - 3, -h - 14], [x + k + 3, -h - 14], [x + w + 5, 24]] as Punkt[], INK)
      wielokat(g, [[x - w, 22], [x + k, -h], [x + w, 22]] as Punkt[], '#7fe9f2')
      wielokat(g, [[x - w * 0.6, 20], [x + k, -h + 8], [x - w * 0.05, 20]] as Punkt[], '#f2ffff')
    }
    if (t < KONIEC + 2) {
      SUPER_CIOSY.slice(0, 7).forEach((k, n) => {
        const p = odcinek(t, k - 4, k)
        if (p > 0) lod((n % 2 ? 1 : -1) * (34 + n * 13), (105 + los(n) * 80) * p, 24, (n % 2 ? -1 : 1) * 30)
      })
      const mroz = odcinek(t, 40, 50)
      if (mroz > 0) {
        g.globalAlpha = mroz * 0.82
        tusz(g, 7)
        figura(g, 'M-76 22L-88-96-54-178 22-194 80-140 86-30 70 22Z', '#a8f4fa')
        g.globalAlpha = mroz
        figura(g, 'M-66-92L-42-162-22-168-44-88-50-20Z', '#fff', false)
        if (t > 58) figura(g, 'M10-194L-6-140 18-106-10-60 8-20M18-106L60-86', null)
      }
    }
    const p = odcinek(t, 56, KONIEC)
    if (p > 0 && p < 1) {
      g.save()
      g.translate(0, -190 - 760 * (1 - p) ** 1.3)
      wielokat(g, [[-74, -330], [74, -330], [3, 12], [-3, 12]] as Punkt[], INK)
      wielokat(g, [[-64, -324], [64, -324], [0, 0]] as Punkt[], '#7fe9f2')
      wielokat(g, [[-46, -324], [-8, -324], [-4, -30]] as Punkt[], '#fff')
      g.restore()
    }
    for (let n = 0; n < 16; n++) elipsa(g, ((los(n) * 900 + zegar * 3) % 900) - 450, -((los(n + 8) * 500 - zegar * 2) % 500 + 500) % 500, 4, 4, '#ffffffcc', false)
    odlamki(g, t, 40, ['#7fe9f2', '#f2ffff', '#2fd3c9'], 24)
  },
]

/** Rysuje ult gracza `i` w kroku `t`. */
export function malujUlt(g: Plotno, i: number, t: number, zegar: number) {
  g.save()
  g.lineJoin = g.lineCap = 'round'
  ULT[i]!(g, t, zegar)
  g.restore()
  g.globalAlpha = 1
}
