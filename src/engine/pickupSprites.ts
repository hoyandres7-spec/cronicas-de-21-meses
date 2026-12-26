import type { Loot } from '../store/gameStore'
import { ellipse } from './canvas'

const INK = '#1d141c'

/** Paleta de halo sutil según el tipo de hallazgo. */
function haloColor(loot: Loot): string {
  if (loot.type === 'mamoncillo') return 'rgba(169,200,106,'
  if (loot.type === 'fragment') return 'rgba(244,198,106,'
  if (loot.id === 'cafe') return 'rgba(226,178,128,'
  if (loot.id === 'helado') return 'rgba(245,198,184,'
  if (loot.id === 'pasta') return 'rgba(244,186,112,'
  if (loot.id === 'pasiflora') return 'rgba(176,142,232,'
  return 'rgba(229,138,126,'
}

/** Sutil acento prismático para distinguir los 21 fragmentos sin romper el dorado base. */
const FRAGMENT_GLINTS = ['#fff4d0', '#ffe4b5', '#d9f0ff', '#f5d9ff', '#dff7e2'] as const

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  if (r <= 0.3) return
  const inner = r * 0.25
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x + inner * 0.4, y - inner * 0.4, x + r, y)
  ctx.quadraticCurveTo(x + inner * 0.4, y + inner * 0.4, x, y + r)
  ctx.quadraticCurveTo(x - inner * 0.4, y + inner * 0.4, x - r, y)
  ctx.quadraticCurveTo(x - inner * 0.4, y - inner * 0.4, x, y - r)
  ctx.closePath()
  ctx.fill()
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const cr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + cr, y)
  ctx.lineTo(x + w - cr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr)
  ctx.lineTo(x + w, y + h - cr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h)
  ctx.lineTo(x + cr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr)
  ctx.lineTo(x, y + cr)
  ctx.quadraticCurveTo(x, y, x + cr, y)
  ctx.closePath()
}

function drawSteam(ctx: CanvasRenderingContext2D, cx: number, topY: number, time: number, count: number): void {
  ctx.strokeStyle = 'rgba(235,240,255,0.68)'
  ctx.lineWidth = 1.2
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const phase = (time * 1.4 + i * 0.7) % 1
    const ox = (i - (count - 1) / 2) * 3.8 + Math.sin(time * 3.2 + i * 2) * 1.1
    const sy = topY - phase * 5.5
    ctx.globalAlpha = (1 - phase) * 0.8
    ctx.beginPath()
    ctx.moveTo(cx + ox, sy + 4)
    ctx.quadraticCurveTo(cx + ox - 1.4, sy + 2, cx + ox + 1.2, sy)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/**
 * Dibuja los hallazgos del suelo con siluetas icónicas, flotación suave,
 * brillo periódico y halo sutil acorde a cada objeto.
 */
export function drawPickup(ctx: CanvasRenderingContext2D, loot: Loot, x: number, y: number, time: number): void {
  const bob = Math.sin(time * 2.8 + x * 0.08)
  const cx = Math.round(x)
  const cy = Math.round(y - 9 + bob * 2.4)
  const pulse = 0.82 + Math.sin(time * 3.6 + x * 0.13) * 0.18
  const isFragment = loot.type === 'fragment'

  ctx.save()

  // Sombra proyectada que se contrae al elevarse el objeto.
  const shadowScale = 1 - bob * 0.14
  ellipse(ctx, `rgba(6,10,24,${0.38 - bob * 0.06})`, cx, y + 4, (isFragment ? 8.5 : 7.5) * shadowScale, 3 * shadowScale)

  // Halo radial suave y pulsante detrás de la silueta.
  const haloR = (isFragment ? 17 : 13.5) * pulse
  const halo = ctx.createRadialGradient(cx, cy - 1, 1, cx, cy - 1, haloR)
  const base = haloColor(loot)
  halo.addColorStop(0, `${base}${isFragment ? 0.48 : 0.34})`)
  halo.addColorStop(0.55, `${base}${isFragment ? 0.18 : 0.12})`)
  halo.addColorStop(1, `${base}0)`)
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(cx, cy - 1, haloR, 0, Math.PI * 2)
  ctx.fill()

  if (loot.type === 'mamoncillo') {
    // Racimo tropical con hoja curva y frutos brillantes.
    ctx.strokeStyle = '#5c3f2e'
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx, cy - 10)
    ctx.quadraticCurveTo(cx - 1, cy - 5, cx - 4, cy - 1)
    ctx.moveTo(cx, cy - 8)
    ctx.quadraticCurveTo(cx + 2, cy - 5, cx + 4, cy - 1)
    ctx.moveTo(cx, cy - 7)
    ctx.lineTo(cx, cy + 3)
    ctx.stroke()
    // Hoja fresca
    ctx.fillStyle = '#4f8539'
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(cx, cy - 9)
    ctx.quadraticCurveTo(cx + 7, cy - 12, cx + 8, cy - 6)
    ctx.quadraticCurveTo(cx + 3, cy - 5, cx, cy - 9)
    ctx.fill()
    ctx.stroke()
    // Tres frutos
    for (const [dx, dy] of [[-4.2, -1], [4.2, -1], [0, 3.2]] as const) {
      ctx.fillStyle = '#3f6831'
      ctx.strokeStyle = INK
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx + dx, cy + dy, 4.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ellipse(ctx, '#73a84a', cx + dx - 0.6, cy + dy - 0.8, 3.1, 2.8)
      ellipse(ctx, '#b9de73', cx + dx - 1.3, cy + dy - 1.5, 1.5, 1.2)
    }
  } else if (loot.type === 'fragment') {
    const glint = FRAGMENT_GLINTS[Math.abs(loot.id - 1) % FRAGMENT_GLINTS.length] ?? '#fff4d0'
    ctx.save()
    ctx.translate(cx, cy - 1)
    ctx.rotate(Math.sin(time * 1.6 + loot.id) * 0.18)

    // Anillo orbital sutil
    ctx.strokeStyle = 'rgba(255,238,180,0.45)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.ellipse(0, 0, 9.5, 3.8, -0.35, 0, Math.PI * 2)
    ctx.stroke()

    // Prisma cristalino facetado
    ctx.beginPath()
    ctx.moveTo(0, -11.5)
    ctx.lineTo(6.8, -1)
    ctx.lineTo(0, 10.5)
    ctx.lineTo(-6.8, -1)
    ctx.closePath()
    const crystal = ctx.createLinearGradient(-6, -10, 6, 10)
    crystal.addColorStop(0, glint)
    crystal.addColorStop(0.45, '#f4c66a')
    crystal.addColorStop(1, '#c98732')
    ctx.fillStyle = crystal
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.1
    ctx.stroke()

    // Faceta superior-izquierda iluminada
    ctx.fillStyle = glint
    ctx.beginPath()
    ctx.moveTo(0, -10)
    ctx.lineTo(0, -1)
    ctx.lineTo(-5.2, -1)
    ctx.closePath()
    ctx.fill()
    // Núcleo de luz
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(0, -4.5)
    ctx.lineTo(2.4, -1)
    ctx.lineTo(0, 2.5)
    ctx.lineTo(-2.4, -1)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Destellos orbitales de Fragmento de Tiempo
    const tw = 0.55 + Math.abs(Math.sin(time * 4.5 + loot.id)) * 0.45
    drawSparkle(ctx, cx + Math.cos(time * 2.2) * 9.5, cy - 5 + Math.sin(time * 2.2) * 4, 3.2 * tw, '#fff7dc')
    drawSparkle(ctx, cx - Math.cos(time * 1.9 + 1) * 8.5, cy + 3, 2.2 * (1.2 - tw * 0.4), glint)
  } else if (loot.id === 'cafe') {
    drawSteam(ctx, cx - 1, cy - 7, time, 2)
    // Asa
    ctx.strokeStyle = INK
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.arc(cx + 4.8, cy + 0.5, 3.2, -Math.PI * 0.5, Math.PI * 0.5)
    ctx.stroke()
    ctx.strokeStyle = '#f3f0ff'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(cx + 4.8, cy + 0.5, 3.2, -Math.PI * 0.5, Math.PI * 0.5)
    ctx.stroke()
    // Taza cerámica redondeada
    drawRoundedRect(ctx, cx - 6.5, cy - 4.5, 11.5, 10, 3)
    const cup = ctx.createLinearGradient(cx - 6, cy - 4, cx + 5, cy + 5)
    cup.addColorStop(0, '#fffcff')
    cup.addColorStop(0.6, '#e8e4f5')
    cup.addColorStop(1, '#c3bbd6')
    ctx.fillStyle = cup
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.1
    ctx.stroke()
    // Borde superior y café aromático con espuma
    ellipse(ctx, '#4f2c1f', cx - 0.8, cy - 4, 5.2, 2.2)
    ctx.strokeStyle = '#d9b58d'
    ctx.lineWidth = 0.85
    ctx.beginPath()
    ctx.arc(cx - 1.2, cy - 4, 2, 0.2, Math.PI * 1.2)
    ctx.stroke()
  } else if (loot.id === 'helado') {
    // Cono barquillo texturizado
    ctx.beginPath()
    ctx.moveTo(cx - 5.2, cy - 1)
    ctx.lineTo(cx + 5.2, cy - 1)
    ctx.lineTo(cx, cy + 9)
    ctx.closePath()
    ctx.fillStyle = '#cf9458'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.05
    ctx.stroke()
    ctx.strokeStyle = '#996439'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(cx - 3.2, cy + 1)
    ctx.lineTo(cx + 1.8, cy + 5.5)
    ctx.moveTo(cx + 3.2, cy + 1)
    ctx.lineTo(cx - 1.8, cy + 5.5)
    ctx.stroke()
    // Tres bolas pastel (fresa, pistacho y vainilla)
    for (const [dx, dy, col, hi] of [
      [-3, -2.5, '#e8958f', '#f7c5c0'],
      [3.2, -2.5, '#a6cc6c', '#d5ebaa'],
      [0, -6.2, '#f7e1b0', '#fff7e0'],
    ] as const) {
      ctx.fillStyle = col
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.95
      ctx.beginPath()
      ctx.arc(cx + dx, cy + dy, 4.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ellipse(ctx, hi, cx + dx - 1.1, cy + dy - 1.3, 1.5, 1.1)
    }
  } else if (loot.id === 'pasta') {
    drawSteam(ctx, cx, cy - 7, time, 2)
    // Plato hondo de porcelana
    ctx.fillStyle = '#e2ddef'
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.ellipse(cx, cy + 2.5, 9.8, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ellipse(ctx, '#ffffff', cx, cy + 1.5, 8.6, 3.8)
    // Fideos dorados entrelazados
    ellipse(ctx, '#e8ad4a', cx, cy + 1, 6.8, 3.2)
    ctx.strokeStyle = '#ffde8a'
    ctx.lineWidth = 1.1
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - 4.8, cy + 1.5)
    ctx.quadraticCurveTo(cx - 1.2, cy - 2.2, cx + 1.8, cy + 1.2)
    ctx.quadraticCurveTo(cx + 4, cy + 2.2, cx + 5.2, cy + 0.2)
    ctx.stroke()
    // Salsa de tomate y hoja de albahaca
    ellipse(ctx, '#c94c44', cx, cy - 0.6, 3.2, 2.2)
    ellipse(ctx, '#ea796c', cx - 0.9, cy - 1.2, 1.1, 0.8)
    ctx.fillStyle = '#4e823d'
    ctx.beginPath()
    ctx.ellipse(cx + 2.6, cy - 2.6, 2.5, 1.3, -0.55, 0, Math.PI * 2)
    ctx.fill()
  } else if (loot.id === 'pasiflora') {
    // Frasco boticario violeta con gotero y etiqueta
    drawRoundedRect(ctx, cx - 2.4, cy - 10.5, 4.8, 4, 1.2)
    ctx.fillStyle = '#2b3352'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.95
    ctx.stroke()
    ctx.fillStyle = '#c5cfe8'
    ctx.fillRect(cx - 3, cy - 6.8, 6, 2)
    // Cuerpo de vidrio
    drawRoundedRect(ctx, cx - 5, cy - 4.8, 10, 12.2, 2.8)
    const vial = ctx.createLinearGradient(cx - 5, cy - 4, cx + 5, cy + 7)
    vial.addColorStop(0, '#a682d9')
    vial.addColorStop(0.55, '#724ea3')
    vial.addColorStop(1, '#4c3073')
    ctx.fillStyle = vial
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.05
    ctx.stroke()
    // Etiqueta crema con gotita
    ctx.fillStyle = '#f0e6ff'
    ctx.fillRect(cx - 3.6, cy + 0.2, 7.2, 4.8)
    ctx.fillStyle = '#724ea3'
    ctx.beginPath()
    ctx.moveTo(cx, cy + 1)
    ctx.quadraticCurveTo(cx + 1.8, cy + 3.2, cx, cy + 4.3)
    ctx.quadraticCurveTo(cx - 1.8, cy + 3.2, cx, cy + 1)
    ctx.fill()
    // Brillo de cristal
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fillRect(cx - 3.4, cy - 3.5, 1.5, 3)
  } else {
    // Bolsa roja de mercado con asas
    ctx.strokeStyle = '#963b3b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(cx, cy - 4.2, 3.6, Math.PI, 0)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - 5.6, cy - 4.2)
    ctx.lineTo(cx + 5.6, cy - 4.2)
    ctx.lineTo(cx + 6.8, cy + 7.2)
    ctx.quadraticCurveTo(cx, cy + 8.6, cx - 6.8, cy + 7.2)
    ctx.closePath()
    const bag = ctx.createLinearGradient(cx - 6, cy - 4, cx + 6, cy + 8)
    bag.addColorStop(0, '#dc695c')
    bag.addColorStop(1, '#a6413e')
    ctx.fillStyle = bag
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.05
    ctx.stroke()
    ctx.strokeStyle = '#f4b3a8'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(cx - 4.2, cy - 0.5)
    ctx.lineTo(cx + 4.2, cy - 0.5)
    ctx.moveTo(cx - 4.6, cy + 3.2)
    ctx.lineTo(cx + 4.6, cy + 3.2)
    ctx.stroke()
  }

  // Brillo flotante sutil común para objetos (más marcado en fragmentos).
  if (!isFragment) {
    const gleam = Math.max(0, Math.sin(time * 3.1 + x * 0.25))
    if (gleam > 0.35) {
      drawSparkle(ctx, cx + 6.2, cy - 5.5, (gleam - 0.35) * 4.2, 'rgba(255,248,218,0.92)')
    }
  }

  ctx.restore()
}
