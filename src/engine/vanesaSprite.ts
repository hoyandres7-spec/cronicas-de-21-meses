import type { Vec2 } from '../types/game'
import type { Facing, Pose } from './Player'

const C = {
  ink: '#1a1114',
  // Castaño oscuro con cálidos matices cobrizos/caoba (luz natural y de interior).
  hairVoid: '#1e0f0d',
  hairDeep: '#2e1612',
  hair: '#4d251b',
  hairAuburn: '#7a3b24',
  hairCopper: '#a95835',
  // Piel cálida con contorno suave y rubor rosado-terracota.
  skin: '#e8bfa4',
  skinLight: '#f3d4bc',
  skinShade: '#c69075',
  blush: 'rgba(205, 102, 96, 0.38)',
  // Ojos oscuros almendrados con delineado sutil.
  eye: '#1c1213',
  iris: '#4f2d23',
  spec: '#fff7eb',
  // Labios definidos tono rojo ladrillo / vino suave.
  lipDeep: '#7f1f21',
  lip: '#a82f2d',
  lipLight: '#d15c56',
  // Chaqueta negra de cuero con brillo satinado y cierres plateados.
  jacketDeep: '#101219',
  jacket: '#1b1e28',
  jacketMid: '#2a2f3e',
  jacketSheen: '#525970',
  silver: '#a8b1c7',
  top: '#2d2430',
  // Cadenita dorada fina y bufanda dorada suave.
  gold: '#f0c464',
  goldLight: '#ffebae',
  scarfDeep: '#bd8133',
  scarf: '#f4c66a',
  scarfLight: '#ffebae',
  jeansDeep: '#212a46',
  jeans: '#313f66',
  jeansLight: '#4e6091',
  bootDeep: '#0f0c14',
  boot: '#1e1726',
  bootLight: '#443a50',
} as const

export interface SpriteFrame { facing: Facing; pose: Pose; stride: number; time: number }

interface RibbonPoint {
  x: number
  y: number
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

function fillStrokeRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  lineWidth = 1.5,
): void {
  drawRoundedRect(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  if (lineWidth > 0) {
    ctx.strokeStyle = C.ink
    ctx.lineWidth = lineWidth
    ctx.stroke()
  }
}

function drawSoftContactShadow(ctx: CanvasRenderingContext2D, walkAmt: number, bob: number): void {
  const rx = 19.5 + walkAmt * 2.5 - bob * 0.5
  const ry = 8 + walkAmt * 0.5
  ctx.save()
  ctx.translate(0, -2)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
  g.addColorStop(0, 'rgba(8, 10, 24, 0.38)')
  g.addColorStop(0.62, 'rgba(8, 10, 24, 0.18)')
  g.addColorStop(1, 'rgba(8, 10, 24, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Dibuja un rizo / onda en espiral para dar textura rizada orgánica al cabello. */
function drawCurlHighlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  amp: number,
  color: string,
  width: number,
  phase = 0,
): void {
  const steps = Math.max(2, Math.round(height / 8))
  const dy = height / steps
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y)
  for (let i = 0; i < steps; i++) {
    const dir = (i % 2 === 0 ? 1 : -1) * (phase >= 0 ? 1 : -1)
    const cy = y + i * dy + dy * 0.5
    const ey = y + (i + 1) * dy
    ctx.quadraticCurveTo(x + amp * dir, cy, x + amp * 0.25 * dir, ey)
  }
  ctx.stroke()
}

/** Cadena articulada determinista para los extremos de la bufanda (sin estado global). */
function buildScarfChain(
  ax: number,
  ay: number,
  segments: number,
  segLen: number,
  baseAngle: number,
  drag: number,
  time: number,
  stride: number,
  walking: boolean,
  phaseOffset: number,
): RibbonPoint[] {
  const pts: RibbonPoint[] = [{ x: ax, y: ay }]
  let px = ax
  let py = ay
  for (let i = 1; i <= segments; i++) {
    const wave = Math.sin(time * 2.7 + phaseOffset - i * 0.72) * (0.1 + i * 0.045)
    const walkWave = walking ? Math.sin(stride - i * 0.65 + phaseOffset) * (0.14 + i * 0.06) : 0
    const sway = (wave + walkWave) * (0.85 + Math.abs(drag) * 0.35)
    const angle = baseAngle + drag * (0.09 * i) + sway
    px += Math.sin(angle) * segLen
    py += Math.cos(angle) * segLen
    pts.push({ x: px, y: py })
  }
  return pts
}

function drawScarfTail(
  ctx: CanvasRenderingContext2D,
  pts: readonly RibbonPoint[],
  widthStart: number,
  widthEnd: number,
  shaded = false,
): void {
  if (pts.length < 2) return
  const left: RibbonPoint[] = []
  const right: RibbonPoint[] = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!
    const prev = pts[Math.max(0, i - 1)]!
    const next = pts[Math.min(pts.length - 1, i + 1)]!
    const tx = next.x - prev.x
    const ty = next.y - prev.y
    const len = Math.hypot(tx, ty) || 1
    const nx = -ty / len
    const ny = tx / len
    const t = i / (pts.length - 1)
    const half = (widthStart + (widthEnd - widthStart) * t) / 2
    left.push({ x: p.x + nx * half, y: p.y + ny * half })
    right.push({ x: p.x - nx * half, y: p.y - ny * half })
  }

  ctx.beginPath()
  ctx.moveTo(left[0]!.x, left[0]!.y)
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i]!.x, left[i]!.y)
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i]!.x, right[i]!.y)
  ctx.closePath()

  const first = pts[0]!
  const last = pts[pts.length - 1]!
  const grad = ctx.createLinearGradient(first.x, first.y, last.x, last.y)
  if (shaded) {
    grad.addColorStop(0, C.scarfDeep)
    grad.addColorStop(0.55, '#dfa84a')
    grad.addColorStop(1, C.scarfDeep)
  } else {
    grad.addColorStop(0, C.scarfLight)
    grad.addColorStop(0.45, C.scarf)
    grad.addColorStop(1, '#dfa442')
  }
  ctx.fillStyle = grad
  ctx.fill()
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 1.3
  ctx.lineJoin = 'round'
  ctx.stroke()

  const tipPrev = pts[pts.length - 2]!
  const dx = last.x - tipPrev.x
  const dy = last.y - tipPrev.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux
  ctx.strokeStyle = shaded ? C.scarfDeep : C.scarfLight
  ctx.lineWidth = 1.15
  ctx.lineCap = 'round'
  for (const offset of [-widthEnd * 0.3, 0, widthEnd * 0.3]) {
    const sx = last.x + px * offset
    const sy = last.y + py * offset
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx + ux * 2.9, sy + uy * 2.9)
    ctx.stroke()
  }
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number): void {
  if (r <= 0.2 || alpha <= 0.02) return
  const inner = r * 0.24
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = `rgba(255, 246, 206, ${alpha})`
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(inner * 0.4, -inner * 0.4, r, 0)
  ctx.quadraticCurveTo(inner * 0.4, inner * 0.4, 0, r)
  ctx.quadraticCurveTo(-inner * 0.4, inner * 0.4, -r, 0)
  ctx.quadraticCurveTo(-inner * 0.4, -inner * 0.4, 0, -r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawInteractSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const pulse = 0.72 + Math.sin(time * 12) * 0.28
  const glowR = 12 * pulse
  const glow = ctx.createRadialGradient(x, y, 0.5, x, y, glowR)
  glow.addColorStop(0, `rgba(255, 242, 194, ${0.52 * pulse})`)
  glow.addColorStop(0.5, `rgba(244, 198, 106, ${0.22 * pulse})`)
  glow.addColorStop(1, 'rgba(244, 198, 106, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, glowR, 0, Math.PI * 2)
  ctx.fill()

  drawFourPointStar(ctx, x, y, 4.8 * pulse, 0.92 * pulse)
  drawFourPointStar(
    ctx,
    x + Math.cos(time * 6.5) * 6.5,
    y - 4.5 + Math.sin(time * 7) * 2.5,
    2.5 * (0.65 + 0.35 * Math.cos(time * 14)),
    0.85,
  )
  drawFourPointStar(
    ctx,
    x - 5.5 + Math.sin(time * 5.2) * 2,
    y + 3.2 + Math.cos(time * 8) * 2,
    1.8 * (0.65 + 0.35 * Math.sin(time * 16 + 1)),
    0.72,
  )
}

function drawBootFront(ctx: CanvasRenderingContext2D, cx: number, bottomY: number, lift: number, dark: boolean): void {
  const topY = bottomY - 9 - lift * 0.14
  drawRoundedRect(ctx, cx - 5.4, bottomY - 2.6, 10.8, 2.8, 1.4)
  ctx.fillStyle = C.bootDeep
  ctx.fill()

  drawRoundedRect(ctx, cx - 5.2, topY, 10.4, bottomY - topY - 1.1, 2.4)
  ctx.fillStyle = dark ? '#18121f' : C.boot
  ctx.fill()
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 1.4
  ctx.stroke()

  ctx.fillStyle = dark ? '#30263b' : C.bootLight
  drawRoundedRect(ctx, cx - 3.2, topY + 2.3, 4.4, 1.9, 0.9)
  ctx.fill()
}

function drawBootBack(ctx: CanvasRenderingContext2D, cx: number, bottomY: number, lift: number, dark: boolean): void {
  const solePeek = Math.min(3.8, lift * 0.48)
  drawRoundedRect(ctx, cx - 5, bottomY - 9, 10, 9, 2.3)
  ctx.fillStyle = dark ? '#17111e' : C.boot
  ctx.fill()
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 1.4
  ctx.stroke()

  if (solePeek > 0.6) {
    drawRoundedRect(ctx, cx - 4.4, bottomY - solePeek, 8.8, solePeek, 1.4)
    ctx.fillStyle = '#33283c'
    ctx.fill()
  } else {
    ctx.fillStyle = C.bootDeep
    ctx.fillRect(cx - 4.4, bottomY - 2.1, 8.8, 2)
  }
}

/** Ojo almendrado oscuro con delineado fino alado. */
function drawAlmondEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  blink: boolean,
  dir: -1 | 1,
  side = false,
): void {
  const w = side ? 4.3 : 4.7
  if (blink) {
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - w * 0.48, cy + 0.6)
    ctx.quadraticCurveTo(cx, cy + 1.9, cx + w * 0.48, cy + 0.4)
    if (side) ctx.lineTo(cx + w * 0.72, cy - 0.5)
    else ctx.lineTo(cx + dir * w * 0.66, cy - 0.4)
    ctx.stroke()
    return
  }

  // Esclera almendrada
  ctx.fillStyle = '#f8f1ed'
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.5, cy + 0.2)
  ctx.quadraticCurveTo(cx, cy - 2.6, cx + w * 0.52, cy - 0.2)
  ctx.quadraticCurveTo(cx, cy + 2.3, cx - w * 0.5, cy + 0.2)
  ctx.closePath()
  ctx.fill()

  // Iris y pupila oscuros
  const ix = side ? cx + 0.55 : cx
  ctx.fillStyle = C.iris
  ctx.beginPath()
  ctx.ellipse(ix, cy + 0.05, side ? 1.5 : 1.75, 1.9, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = C.eye
  ctx.beginPath()
  ctx.ellipse(ix, cy, side ? 1.05 : 1.15, 1.25, 0, 0, Math.PI * 2)
  ctx.fill()

  // Delineado superior con colita alada sutil
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 1.55
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.5, cy + 0.1)
  ctx.quadraticCurveTo(cx, cy - 2.9, cx + w * 0.52, cy - 0.2)
  if (side) {
    ctx.lineTo(cx + w * 0.78, cy - 1.4)
  } else {
    ctx.moveTo(cx + dir * w * 0.45, cy - 0.3)
    ctx.lineTo(cx + dir * w * 0.74, cy - 1.5)
  }
  ctx.stroke()

  // Brillo especular
  ctx.fillStyle = C.spec
  ctx.beginPath()
  ctx.arc(ix - 0.65, cy - 0.7, 0.85, 0, Math.PI * 2)
  ctx.fill()
}

/** Labios esculpidos en tono rojo ladrillo / vino suave. */
function drawSculptedLips(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.fillStyle = C.lip
  ctx.beginPath()
  ctx.moveTo(cx - 3.3, cy)
  ctx.quadraticCurveTo(cx - 1.3, cy - 1.3, cx, cy - 0.45)
  ctx.quadraticCurveTo(cx + 1.3, cy - 1.3, cx + 3.3, cy)
  ctx.quadraticCurveTo(cx + 1.5, cy + 2.1, cx, cy + 2.1)
  ctx.quadraticCurveTo(cx - 1.5, cy + 2.1, cx - 3.3, cy)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = C.lipDeep
  ctx.lineWidth = 0.75
  ctx.beginPath()
  ctx.moveTo(cx - 2.7, cy + 0.15)
  ctx.quadraticCurveTo(cx, cy + 0.65, cx + 2.7, cy + 0.15)
  ctx.stroke()

  ctx.fillStyle = C.lipLight
  ctx.beginPath()
  ctx.ellipse(cx, cy + 1.15, 1.35, 0.55, 0, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * Dibuja a Vanesa en pixel-art / ilustración 2D de alta definición
 * fiel a su cabello largo rizado castaño cobrizo con raya al medio, ojos almendrados
 * con delineado fino, labios rojo ladrillo, chaqueta negra de cuero y cadenita dorada.
 * Mantiene la firma `(ctx, x, y, { facing, pose, stride, time })` y el origen entre los pies.
 */
export function drawVanesa(ctx: CanvasRenderingContext2D, x: number, y: number, frame: SpriteFrame): void {
  const { facing, pose, stride, time } = frame
  const walking = pose === 'walk'
  const interacting = pose === 'interact'

  const sinS = Math.sin(stride)
  const cosS = Math.cos(stride)
  const walkAmt = walking ? 1 : 0

  const breath = Math.sin(time * 2.1)
  const breathHead = Math.sin(time * 2.1 - 0.48)
  const bob = walking ? -Math.abs(cosS) * 2.0 : breath * 0.72
  const headBob = walking ? -Math.abs(Math.cos(stride - 0.32)) * 1.8 : breathHead * 0.52

  const hairSway = walking ? Math.sin(stride - 0.7) * 2.5 : Math.sin(time * 1.4) * 1.05
  const hairLagY = walking ? Math.cos(stride * 2 - 0.6) * 1.5 : breathHead * 0.45
  const torsoTilt = walking ? cosS * 0.03 : Math.sin(time * 1.05) * 0.008
  const breeze = Math.sin(time * 1.75) * 0.55
  const blink = !walking && time % 3.85 < 0.14

  ctx.save()
  ctx.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2)
  ctx.scale(0.5, 0.5)

  drawSoftContactShadow(ctx, walkAmt, bob)

  if (facing === 'left') ctx.scale(-1, 1)
  if (facing === 'down') drawFront()
  else if (facing === 'up') drawBack()
  else drawSide()

  ctx.restore()

  function drawFront(): void {
    const leftSwing = walking ? sinS : 0
    const rightSwing = walking ? -sinS : 0
    const leftLift = Math.max(0, leftSwing) * 5.2
    const rightLift = Math.max(0, rightSwing) * 5.2
    const b = bob
    const hb = headBob

    // 1. Melena larga rizada cayendo por detrás de los hombros (rizos definidos).
    ctx.save()
    ctx.translate(hairSway * 0.25, hb + hairLagY * 0.32)
    ctx.beginPath()
    ctx.moveTo(-12, -72)
    ctx.quadraticCurveTo(-18.5, -63, -17.5 - hairSway * 0.15, -54)
    ctx.quadraticCurveTo(-20.2 - hairSway * 0.25, -47, -17.8 - hairSway * 0.45, -40)
    ctx.quadraticCurveTo(-20.4 - hairSway * 0.65, -34, -15.6 - hairSway * 0.8, -28)
    ctx.quadraticCurveTo(-10 - hairSway * 0.5, -24.5, -6, -29)
    ctx.lineTo(6, -29)
    ctx.quadraticCurveTo(10 - hairSway * 0.5, -24.5, 15.6 - hairSway * 0.8, -28)
    ctx.quadraticCurveTo(20.4 - hairSway * 0.65, -34, 17.8 - hairSway * 0.45, -40)
    ctx.quadraticCurveTo(20.2 - hairSway * 0.25, -47, 17.5 - hairSway * 0.15, -54)
    ctx.quadraticCurveTo(18.5, -63, 12, -72)
    ctx.closePath()
    const backGrad = ctx.createLinearGradient(0, -72, 0, -25)
    backGrad.addColorStop(0, C.hair)
    backGrad.addColorStop(0.55, C.hairDeep)
    backGrad.addColorStop(1, C.hairVoid)
    ctx.fillStyle = backGrad
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.55
    ctx.stroke()

    drawCurlHighlight(ctx, -14.8, -56, 25, 2.2, C.hairAuburn, 1.35, -1)
    drawCurlHighlight(ctx, 14.8, -56, 25, 2.2, C.hairAuburn, 1.35, 1)
    drawCurlHighlight(ctx, -16.5, -46, 15, 1.8, C.hairCopper, 0.9, 1)
    drawCurlHighlight(ctx, 16.5, -46, 15, 1.8, C.hairCopper, 0.9, -1)
    ctx.restore()

    // 2. Piernas y botas.
    fillStrokeRounded(ctx, -11.2, -28 + b * 0.4, 9.2, 22 - b * 0.4 - leftLift * 0.65, 2.8, C.jeans, 1.45)
    ctx.fillStyle = C.jeansLight
    ctx.fillRect(-9, -23 + b * 0.4, 2.6, Math.max(4, 12 - leftLift * 0.5))
    drawBootFront(ctx, -6.6, -leftLift * 0.9, leftLift, false)

    fillStrokeRounded(ctx, 2, -28 + b * 0.4, 9.2, 22 - b * 0.4 - rightLift * 0.65, 2.8, C.jeansDeep, 1.45)
    ctx.fillStyle = C.jeans
    ctx.fillRect(4.4, -23 + b * 0.4, 2.6, Math.max(4, 12 - rightLift * 0.5))
    drawBootFront(ctx, 6.6, -rightLift * 0.9, rightLift, true)

    // 3. Chaqueta negra de cuero, brazos y bufanda ligera con física.
    ctx.save()
    ctx.translate(0, -34 + b)
    ctx.rotate(torsoTilt)
    ctx.translate(0, 34 - b)

    // Brazo izquierdo
    ctx.save()
    ctx.translate(-13.6, -44 + b)
    ctx.rotate(walking ? -leftSwing * 0.14 : -0.04 + breeze * 0.03)
    fillStrokeRounded(ctx, -4.2, -1, 7.2, 19.2, 3.4, C.jacketDeep, 1.45)
    ctx.strokeStyle = C.jacketSheen
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-2.5, 2)
    ctx.lineTo(-2.6, 13)
    ctx.stroke()
    fillStrokeRounded(ctx, -3.7, 16.2, 6.2, 5, 2.4, C.skin, 1.15)
    ctx.restore()

    // Brazo derecho (extendido con destello al interactuar)
    let sparkleAt: RibbonPoint | null = null
    ctx.save()
    ctx.translate(13.6, -44 + b)
    if (interacting) {
      ctx.rotate(-0.55)
      fillStrokeRounded(ctx, -3, -1, 7.4, 21.8, 3.4, C.jacketMid, 1.45)
      ctx.strokeStyle = C.jacketSheen
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(1.8, 2)
      ctx.lineTo(1.8, 16)
      ctx.stroke()
      fillStrokeRounded(ctx, -2.6, 18.8, 6.8, 5.4, 2.5, C.skin, 1.15)
      sparkleAt = { x: 13.6 + Math.sin(0.55) * 23, y: -44 + b + Math.cos(0.55) * 23 }
    } else {
      ctx.rotate(walking ? -rightSwing * 0.14 : 0.04)
      fillStrokeRounded(ctx, -3, -1, 7.2, 19.2, 3.4, C.jacket, 1.45)
      ctx.strokeStyle = C.jacketSheen
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(1.8, 2)
      ctx.lineTo(1.8, 13)
      ctx.stroke()
      fillStrokeRounded(ctx, -2.5, 16.2, 6.2, 5, 2.4, C.skin, 1.15)
    }
    ctx.restore()

    // Cuerpo de la chaqueta de cuero con solapas y cierre plateado
    const flare = walking ? Math.abs(sinS) * 1.1 : breath * 0.3
    ctx.beginPath()
    ctx.moveTo(-13, -45.5 + b)
    ctx.quadraticCurveTo(0, -47 + b, 13, -45.5 + b)
    ctx.lineTo(12.8 + flare, -23.5 + b)
    ctx.quadraticCurveTo(0, -21.8 + b, -12.8 - flare, -23.5 + b)
    ctx.closePath()
    const jGrad = ctx.createLinearGradient(-13, -46 + b, 13, -22 + b)
    jGrad.addColorStop(0, C.jacketMid)
    jGrad.addColorStop(0.45, C.jacket)
    jGrad.addColorStop(1, C.jacketDeep)
    ctx.fillStyle = jGrad
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.55
    ctx.stroke()

    // Escote interior que deja ver la piel y la cadenita dorada
    ctx.beginPath()
    ctx.moveTo(-5.4, -46.2 + b)
    ctx.lineTo(5.4, -46.2 + b)
    ctx.lineTo(3.2, -37 + b)
    ctx.lineTo(-3.2, -37 + b)
    ctx.closePath()
    ctx.fillStyle = C.top
    ctx.fill()

    // Triángulo de piel en cuello/escote superior
    ctx.beginPath()
    ctx.moveTo(-4.8, -46.5 + b)
    ctx.lineTo(4.8, -46.5 + b)
    ctx.lineTo(0, -39.5 + b)
    ctx.closePath()
    ctx.fillStyle = C.skin
    ctx.fill()

    // Solapas biker y brillo de cuero
    ctx.fillStyle = C.jacketMid
    ctx.beginPath()
    ctx.moveTo(-5.2, -45.8 + b)
    ctx.lineTo(-10.5, -42.5 + b)
    ctx.lineTo(-4.8, -36 + b)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(5.2, -45.8 + b)
    ctx.lineTo(10.5, -42.5 + b)
    ctx.lineTo(4.8, -36 + b)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = C.jacketSheen
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-11, -43.5 + b)
    ctx.lineTo(-11.4, -27 + b)
    ctx.stroke()

    // Cierre diagonal plateado y broches
    ctx.strokeStyle = C.silver
    ctx.lineWidth = 1.15
    ctx.beginPath()
    ctx.moveTo(-2.5, -36 + b)
    ctx.lineTo(2.2, -23.5 + b)
    ctx.stroke()
    for (const [bx, by] of [[-7.2, -42.2], [7.2, -42.2], [-5.5, -37.2]] as const) {
      ctx.fillStyle = C.silver
      ctx.fillRect(bx, by + b, 1.3, 1.3)
    }

    // Bufanda dorada suelta sobre el hombro + colas con física simple (sin tapar la cadenita)
    const drag = walking ? 0.85 : 0.1
    const tailLong = buildScarfChain(-8.2, -42.5 + b, 4, 4.3, -0.14, drag, time, stride, walking, 0.25)
    const tailShort = buildScarfChain(-5.2, -42.8 + b, 3, 3.6, 0.14, drag * 0.75, time, stride, walking, 1.5)
    drawScarfTail(ctx, tailShort, 4.4, 3.6, true)
    drawScarfTail(ctx, tailLong, 5.2, 4.0, false)
    // Pliegue dorado en el hombro izquierdo
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.2
    ctx.fillStyle = C.scarf
    ctx.beginPath()
    ctx.moveTo(-11.8, -45.6 + b)
    ctx.quadraticCurveTo(-8.2, -47.5 + b, -4.4, -44.8 + b)
    ctx.quadraticCurveTo(-4.8, -41.5 + b, -8.5, -41.4 + b)
    ctx.quadraticCurveTo(-11.5, -42 + b, -11.8, -45.6 + b)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = C.scarfLight
    drawRoundedRect(ctx, -10.3, -45.6 + b, 4.4, 1.6, 0.8)
    ctx.fill()

    // Cadenita dorada fina y dije pequeño en el escote
    ctx.strokeStyle = C.gold
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(-4, -46.2 + b)
    ctx.quadraticCurveTo(0, -40.8 + b, 4, -46.2 + b)
    ctx.stroke()
    ctx.fillStyle = C.goldLight
    ctx.beginPath()
    ctx.arc(0, -42.2 + b, 1.15, 0, Math.PI * 2)
    ctx.fill()

    ctx.restore()

    // 4. Cuello y rostro fiel a sus facciones (óvalo fino, cejas arqueadas, delineado, labios rojo ladrillo).
    ctx.save()
    ctx.translate(0, hb)
    ctx.rotate(torsoTilt * 0.4)

    fillStrokeRounded(ctx, -3.4, -52.5, 6.8, 6.6, 2, C.skinShade, 1.15)
    ctx.fillStyle = C.skin
    ctx.fillRect(-2.4, -51, 4.8, 4.8)

    // Rostro ovalado esculpido
    ctx.beginPath()
    ctx.moveTo(-11.2, -65.5)
    ctx.bezierCurveTo(-11.2, -74.8, 11.2, -74.8, 11.2, -65.5)
    ctx.bezierCurveTo(11.1, -56, 7.6, -50.6, 0, -49.2)
    ctx.bezierCurveTo(-7.6, -50.6, -11.1, -56, -11.2, -65.5)
    ctx.closePath()
    const faceGrad = ctx.createRadialGradient(-1, -63, 2, 0, -61, 14)
    faceGrad.addColorStop(0, C.skinLight)
    faceGrad.addColorStop(0.68, C.skin)
    faceGrad.addColorStop(1, C.skinShade)
    ctx.fillStyle = faceGrad
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.45
    ctx.stroke()

    // Rubor alto en pómulos
    ctx.fillStyle = C.blush
    ctx.beginPath()
    ctx.ellipse(-7.1, -57.2, 2.7, 1.35, -0.15, 0, Math.PI * 2)
    ctx.ellipse(7.1, -57.2, 2.7, 1.35, 0.15, 0, Math.PI * 2)
    ctx.fill()

    // Cejas finas y arqueadas
    ctx.strokeStyle = C.hairDeep
    ctx.lineWidth = 1.15
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-8.2, -64.2)
    ctx.quadraticCurveTo(-5.2, -66.5, -2.6, -64.5)
    ctx.moveTo(2.6, -64.5)
    ctx.quadraticCurveTo(5.2, -66.5, 8.2, -64.2)
    ctx.stroke()

    // Ojos almendrados oscuros con delineado fino
    drawAlmondEye(ctx, -5.2, -60.2, blink, -1)
    drawAlmondEye(ctx, 5.2, -60.2, blink, 1)

    // Nariz fina y sombreado sutil en la punta
    ctx.strokeStyle = C.skinShade
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(0, -60.2)
    ctx.lineTo(-0.4, -56.4)
    ctx.quadraticCurveTo(0.2, -55.5, 1.1, -56.3)
    ctx.stroke()

    // Labios rojo ladrillo definidos
    drawSculptedLips(ctx, 0, -53)

    // 5. Cabello frontal: raya al medio, frente despejada y cortinas rizadas castaño cobrizo.
    const curlShift = hairSway * 0.45
    // Lado izquierdo
    ctx.beginPath()
    ctx.moveTo(0, -75.4)
    ctx.bezierCurveTo(-9, -76.4, -15, -71, -15.6, -61.5)
    ctx.quadraticCurveTo(-17.8 - curlShift * 0.2, -54, -14.8 - curlShift * 0.4, -46.5)
    ctx.quadraticCurveTo(-16.2 - curlShift * 0.55, -40.5, -12.6 - curlShift * 0.65, -36.5)
    ctx.quadraticCurveTo(-9.5 - curlShift * 0.4, -41.5, -10.4, -50.5)
    ctx.quadraticCurveTo(-8.8, -58.5, -9.2, -65.2)
    ctx.quadraticCurveTo(-5.8, -71, 0, -73.8)
    ctx.closePath()
    const sideL = ctx.createLinearGradient(-15, -75, -8, -37)
    sideL.addColorStop(0, C.hairAuburn)
    sideL.addColorStop(0.32, C.hair)
    sideL.addColorStop(1, C.hairDeep)
    ctx.fillStyle = sideL
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.45
    ctx.stroke()

    // Lado derecho
    ctx.beginPath()
    ctx.moveTo(0, -75.4)
    ctx.bezierCurveTo(9, -76.4, 15, -71, 15.6, -61.5)
    ctx.quadraticCurveTo(17.8 - curlShift * 0.2, -54, 14.8 - curlShift * 0.4, -46.5)
    ctx.quadraticCurveTo(16.2 - curlShift * 0.55, -40.5, 12.6 - curlShift * 0.65, -36.5)
    ctx.quadraticCurveTo(9.5 - curlShift * 0.4, -41.5, 10.4, -50.5)
    ctx.quadraticCurveTo(8.8, -58.5, 9.2, -65.2)
    ctx.quadraticCurveTo(5.8, -71, 0, -73.8)
    ctx.closePath()
    const sideR = ctx.createLinearGradient(15, -75, 8, -37)
    sideR.addColorStop(0, C.hairAuburn)
    sideR.addColorStop(0.32, C.hair)
    sideR.addColorStop(1, C.hairDeep)
    ctx.fillStyle = sideR
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.45
    ctx.stroke()

    // Reflejos cobrizos y rizos que enmarcan el rostro
    ctx.strokeStyle = C.hairCopper
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-8.8, -71.2)
    ctx.quadraticCurveTo(-4.5, -74.5, -1.6, -73.2)
    ctx.moveTo(1.6, -73.2)
    ctx.quadraticCurveTo(4.5, -74.5, 8.8, -71.2)
    ctx.stroke()

    drawCurlHighlight(ctx, -12.8 - curlShift * 0.2, -60, 20, 1.9, C.hairCopper, 1.15, 1)
    drawCurlHighlight(ctx, 12.8 - curlShift * 0.2, -60, 20, 1.9, C.hairCopper, 1.15, -1)

    ctx.restore()

    if (sparkleAt) drawInteractSparkle(ctx, sparkleAt.x, sparkleAt.y, time)
  }

  function drawBack(): void {
    const leftSwing = walking ? sinS : 0
    const rightSwing = walking ? -sinS : 0
    const leftLift = Math.max(0, leftSwing) * 5.2
    const rightLift = Math.max(0, rightSwing) * 5.2
    const flare = walking ? Math.abs(sinS) * 1.2 : breath * 0.3
    const b = bob
    const hb = headBob

    // 1. Piernas y suelas al caminar.
    fillStrokeRounded(ctx, -11.2, -28 + b * 0.4, 9.2, 22 - b * 0.4 - leftLift * 0.65, 2.8, C.jeansDeep, 1.45)
    drawBootBack(ctx, -6.6, -leftLift * 0.9, leftLift, true)
    fillStrokeRounded(ctx, 2, -28 + b * 0.4, 9.2, 22 - b * 0.4 - rightLift * 0.65, 2.8, C.jeans, 1.45)
    drawBootBack(ctx, 6.6, -rightLift * 0.9, rightLift, false)

    // 2. Chaqueta negra de cuero y brazos (como en la foto de espaldas).
    ctx.save()
    ctx.translate(0, -34 + b)
    ctx.rotate(torsoTilt)
    ctx.translate(0, 34 - b)

    ctx.save()
    ctx.translate(-13.6, -44 + b)
    ctx.rotate(walking ? leftSwing * 0.14 : -0.04)
    fillStrokeRounded(ctx, -4.2, -1, 7.2, 19.2, 3.4, C.jacketDeep, 1.45)
    ctx.strokeStyle = C.jacketSheen
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-2.8, 2)
    ctx.lineTo(-2.8, 12)
    ctx.stroke()
    fillStrokeRounded(ctx, -3.7, 16.2, 6.2, 4.8, 2.4, C.skinShade, 1.15)
    ctx.restore()

    let sparkleAt: RibbonPoint | null = null
    ctx.save()
    ctx.translate(13.6, -44 + b)
    if (interacting) {
      ctx.rotate(-2.35)
      fillStrokeRounded(ctx, -3, -1, 7.4, 21.8, 3.4, C.jacketMid, 1.45)
      ctx.strokeStyle = C.jacketSheen
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(1.8, 2)
      ctx.lineTo(1.8, 16)
      ctx.stroke()
      fillStrokeRounded(ctx, -2.6, 18.8, 6.6, 5.2, 2.5, C.skin, 1.15)
      sparkleAt = { x: 13.6 + Math.sin(2.35) * 23, y: -44 + b + Math.cos(2.35) * 23 }
    } else {
      ctx.rotate(walking ? rightSwing * 0.14 : 0.04)
      fillStrokeRounded(ctx, -3, -1, 7.2, 19.2, 3.4, C.jacket, 1.45)
      ctx.strokeStyle = C.jacketSheen
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(1.8, 2)
      ctx.lineTo(1.8, 12)
      ctx.stroke()
      fillStrokeRounded(ctx, -2.5, 16.2, 6.2, 4.8, 2.4, C.skinShade, 1.15)
    }
    ctx.restore()

    ctx.beginPath()
    ctx.moveTo(-13, -45.5 + b)
    ctx.quadraticCurveTo(0, -47 + b, 13, -45.5 + b)
    ctx.lineTo(13 + flare, -23.5 + b)
    ctx.quadraticCurveTo(0, -21.8 + b, -13 - flare, -23.5 + b)
    ctx.closePath()
    const jBack = ctx.createLinearGradient(-13, -46 + b, 13, -22 + b)
    jBack.addColorStop(0, C.jacketMid)
    jBack.addColorStop(0.5, C.jacket)
    jBack.addColorStop(1, C.jacketDeep)
    ctx.fillStyle = jBack
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.55
    ctx.stroke()

    // Costuras de espalda de la chaqueta de cuero
    ctx.strokeStyle = C.jacketSheen
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(-10.8, -28 + b)
    ctx.lineTo(10.8, -28 + b)
    ctx.stroke()

    // Punta de bufanda dorada asomando discretamente bajo el hombro izquierdo
    const drag = walking ? 0.85 : 0.1
    const peekTail = buildScarfChain(-10.4, -42.2 + b, 3, 4.2, -0.34, -drag * 0.45, time, stride, walking, 0.35)
    drawScarfTail(ctx, peekTail, 4.8, 3.8, false)
    ctx.restore()

    // 3. Cascada libre y voluminosa de rizos castaño-cobrizos cayendo sobre la chaqueta negra.
    ctx.save()
    ctx.translate(hairSway * 0.3, hb)
    ctx.beginPath()
    ctx.moveTo(0, -76.2)
    ctx.bezierCurveTo(13.5, -76, 16, -66, 16.2 + hairSway * 0.1, -57)
    ctx.quadraticCurveTo(19.6 + hairSway * 0.25, -50, 17.4 + hairSway * 0.4, -43)
    ctx.quadraticCurveTo(19.8 + hairSway * 0.65, -36, 15.8 + hairSway * 0.85, -30 + hairLagY * 0.4)
    ctx.quadraticCurveTo(12.2 + hairSway * 0.8, -24 + hairLagY, 7.6 + hairSway * 0.65, -26.5 + hairLagY)
    ctx.quadraticCurveTo(4.2 + hairSway * 0.55, -21 + hairLagY, 0.2 + hairSway * 0.45, -25.2 + hairLagY)
    ctx.quadraticCurveTo(-3.6 + hairSway * 0.55, -21.2 + hairLagY, -7.8 + hairSway * 0.65, -26.2 + hairLagY)
    ctx.quadraticCurveTo(-12.2 + hairSway * 0.8, -23.8 + hairLagY, -16 + hairSway * 0.85, -30 + hairLagY * 0.4)
    ctx.quadraticCurveTo(-19.8 + hairSway * 0.65, -36, -17.4 + hairSway * 0.4, -43)
    ctx.quadraticCurveTo(-19.6 + hairSway * 0.25, -50, -16.2 + hairSway * 0.1, -57)
    ctx.bezierCurveTo(-16, -66, -13.5, -76, 0, -76.2)
    ctx.closePath()
    const hairBackGrad = ctx.createLinearGradient(0, -76, 0, -22)
    hairBackGrad.addColorStop(0, C.hairAuburn)
    hairBackGrad.addColorStop(0.28, C.hair)
    hairBackGrad.addColorStop(0.75, C.hairDeep)
    hairBackGrad.addColorStop(1, C.hairVoid)
    ctx.fillStyle = hairBackGrad
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.55
    ctx.stroke()

    // Múltiples espirales y destellos cobrizos (fiel a la foto de espaldas)
    ctx.strokeStyle = C.hairCopper
    ctx.lineWidth = 1.9
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-8.8, -68)
    ctx.quadraticCurveTo(0, -72.8, 8.8, -68)
    ctx.stroke()

    // Capas orgánicas de rizos y sombras (evita líneas paralelas rígidas).
    drawCurlHighlight(ctx, -12.6 + hairSway * 0.25, -57, 17, 2.3, C.hairVoid, 1.8, -1)
    drawCurlHighlight(ctx, 11.4 + hairSway * 0.25, -61, 18, 2.1, C.hairVoid, 1.7, 1)
    drawCurlHighlight(ctx, -2.6 + hairSway * 0.16, -54, 21, 2.0, C.hairVoid, 1.6, 1)
    drawCurlHighlight(ctx, -11.5 + hairSway * 0.26, -63, 19, 2.5, C.hairAuburn, 1.7, -1)
    drawCurlHighlight(ctx, -6.2 + hairSway * 0.22, -52, 23, 2.8, C.hairAuburn, 1.5, 1)
    drawCurlHighlight(ctx, 1.6 + hairSway * 0.18, -64, 21, 2.3, C.hairAuburn, 1.6, -1)
    drawCurlHighlight(ctx, 7.6 + hairSway * 0.22, -55, 22, 2.7, C.hairAuburn, 1.55, 1)
    drawCurlHighlight(ctx, -14.2 + hairSway * 0.3, -44, 13, 1.8, C.hairCopper, 1.15, 1)
    drawCurlHighlight(ctx, -4.4 + hairSway * 0.24, -46, 14, 2.2, C.hairCopper, 1.1, -1)
    drawCurlHighlight(ctx, 3.8 + hairSway * 0.24, -50, 15, 2.1, C.hairCopper, 1.15, 1)
    drawCurlHighlight(ctx, 12.6 + hairSway * 0.3, -47, 13, 1.9, C.hairCopper, 1.05, -1)

    // Raya sutil en la coronilla
    ctx.strokeStyle = C.hairVoid
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, -75.4)
    ctx.lineTo(0, -69)
    ctx.stroke()
    ctx.restore()

    if (sparkleAt) drawInteractSparkle(ctx, sparkleAt.x, sparkleAt.y, time)
  }

  function drawSide(): void {
    const strideSin = walking ? sinS : 0
    const backSwing = -strideSin
    const frontSwing = strideSin
    const backLift = Math.max(0, Math.cos(stride - 0.5)) * (walking ? 3.8 : 0)
    const frontLift = Math.max(0, -Math.cos(stride - 0.5)) * (walking ? 3.8 : 0)
    const b = bob
    const hb = headBob

    // 1. Brazo trasero
    if (!interacting) {
      ctx.save()
      ctx.translate(-1, -43 + b)
      ctx.rotate(walking ? frontSwing * 0.36 : 0.04)
      fillStrokeRounded(ctx, -3.2, -1, 6.6, 18.8, 3.2, C.jacketDeep, 1.4)
      fillStrokeRounded(ctx, -2.8, 15.8, 5.8, 4.6, 2.2, C.skinShade, 1.1)
      ctx.restore()
    }

    // 2. Pierna trasera
    ctx.save()
    ctx.translate(-1, -27 + b * 0.35)
    ctx.rotate(backSwing * 0.38)
    fillStrokeRounded(ctx, -4.2, -1, 8.4, 22 - backLift * 0.4, 3, C.jeansDeep, 1.45)
    drawRoundedRect(ctx, -4.4, 17 - backLift * 0.4, 12.6, 8.5, 2.7)
    ctx.fillStyle = '#18121f'
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.fillStyle = C.bootDeep
    ctx.fillRect(-4, 23.6 - backLift * 0.4, 11.8, 1.9)
    ctx.restore()

    // 3. Melena rizada castaño-cobriza cayendo por la espalda en perfil
    const drag = walking ? 1 : 0
    ctx.save()
    ctx.translate(-3 - drag * 0.5, hb + hairLagY * 0.35)
    const whip = hairSway * 0.85 + drag * 2.8
    ctx.beginPath()
    ctx.moveTo(2, -73)
    ctx.bezierCurveTo(-10, -73.5, -13.8, -62, -13.6 - drag * 0.4, -52)
    ctx.quadraticCurveTo(-16.2 - whip * 0.35, -45, -13.8 - whip * 0.55, -38)
    ctx.quadraticCurveTo(-15 - whip * 0.85, -31.5, -9 - whip * 0.75, -26.8)
    ctx.quadraticCurveTo(-3.6 - whip * 0.35, -30.5, -2, -39)
    ctx.lineTo(-1.2, -49)
    ctx.closePath()
    const sideHairBack = ctx.createLinearGradient(-14, -73, -2, -27)
    sideHairBack.addColorStop(0, C.hairAuburn)
    sideHairBack.addColorStop(0.35, C.hair)
    sideHairBack.addColorStop(1, C.hairVoid)
    ctx.fillStyle = sideHairBack
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.55
    ctx.stroke()
    drawCurlHighlight(ctx, -9.8 - whip * 0.15, -60, 27, 2.2, C.hairAuburn, 1.35, 1)
    drawCurlHighlight(ctx, -6.2 - whip * 0.25, -52, 21, 1.8, C.hairCopper, 1.0, -1)
    ctx.restore()

    // 4. Chaqueta negra de cuero + brillo satinado + correa
    ctx.save()
    ctx.translate(0, -34 + b)
    ctx.rotate(walking ? 0.05 + cosS * 0.02 : breath * 0.008)
    ctx.translate(0, 34 - b)

    const tailSwing = walking ? Math.abs(sinS) * 1.4 : 0
    ctx.beginPath()
    ctx.moveTo(-8.6, -45.2 + b)
    ctx.quadraticCurveTo(0, -47 + b, 8.8, -45.2 + b)
    ctx.lineTo(9.4 + tailSwing * 0.3, -23.5 + b)
    ctx.quadraticCurveTo(0, -21.5 + b, -10.5 - tailSwing, -23.5 + b)
    ctx.closePath()
    const jSide = ctx.createLinearGradient(-10, -45 + b, 10, -22 + b)
    jSide.addColorStop(0, C.jacketDeep)
    jSide.addColorStop(0.5, C.jacket)
    jSide.addColorStop(1, C.jacketMid)
    ctx.fillStyle = jSide
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.55
    ctx.stroke()

    ctx.strokeStyle = C.jacketSheen
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(4.2, -43 + b)
    ctx.lineTo(6.2, -28 + b)
    ctx.stroke()
    ctx.fillStyle = C.silver
    ctx.fillRect(5.2, -31.5 + b, 1.4, 1.4)
    ctx.restore()

    // 5. Pierna delantera
    ctx.save()
    ctx.translate(1.5, -27 + b * 0.35)
    ctx.rotate(frontSwing * 0.4)
    fillStrokeRounded(ctx, -4.2, -1, 8.4, 22 - frontLift * 0.4, 3, C.jeans, 1.45)
    ctx.fillStyle = C.jeansLight
    ctx.fillRect(-0.8, 3, 2.5, Math.max(4, 12 - frontLift * 0.3))
    drawRoundedRect(ctx, -4.4, 17 - frontLift * 0.4, 13.2, 8.7, 2.7)
    ctx.fillStyle = C.boot
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.fillStyle = C.bootLight
    drawRoundedRect(ctx, 1.4, 19.2 - frontLift * 0.4, 4.6, 1.9, 0.9)
    ctx.fill()
    ctx.fillStyle = C.bootDeep
    ctx.fillRect(-4, 23.8 - frontLift * 0.4, 12.4, 1.9)
    ctx.restore()

    // 6. Bufanda dorada ligera ondeando hacia atrás con física simple
    const sideTail = buildScarfChain(-6.4, -44 + b, 4, 4.5, -0.96 - drag * 0.34, -drag * 0.38, time, stride, walking, 0.4)
    drawScarfTail(ctx, sideTail, 5.4, 4.2, false)
    fillStrokeRounded(ctx, -9.2, -48.6 + b, 17.6, 6.2, 3, C.scarf, 1.35)
    ctx.fillStyle = C.scarfLight
    drawRoundedRect(ctx, -6.2, -47.6 + b, 9.8, 1.9, 0.9)
    ctx.fill()

    // 7. Brazo delantero (o extendido con destello al interactuar)
    let sparkleAt: RibbonPoint | null = null
    ctx.save()
    ctx.translate(1.5, -43 + b)
    if (interacting) {
      ctx.rotate(-1.5)
      fillStrokeRounded(ctx, -3.3, -1, 7.2, 21.4, 3.2, C.jacketMid, 1.45)
      ctx.strokeStyle = C.jacketSheen
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(1.5, 2)
      ctx.lineTo(1.5, 16)
      ctx.stroke()
      fillStrokeRounded(ctx, -2.8, 18.2, 6.6, 5.2, 2.5, C.skin, 1.15)
      sparkleAt = { x: 24.4, y: -41.4 + b }
    } else {
      ctx.rotate(walking ? backSwing * 0.38 : -0.04)
      fillStrokeRounded(ctx, -3.3, -1, 7.1, 19, 3.2, C.jacketMid, 1.45)
      ctx.strokeStyle = C.jacketSheen
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(1.4, 2)
      ctx.lineTo(1.4, 13)
      ctx.stroke()
      fillStrokeRounded(ctx, -2.8, 16, 6.2, 4.8, 2.4, C.skin, 1.15)
    }
    ctx.restore()

    // 8. Cabeza y perfil refinado (nariz delicada, delineado alado, labio rojo ladrillo).
    ctx.save()
    ctx.translate(0, hb)
    fillStrokeRounded(ctx, -2.8, -52.5, 6.2, 5.2, 2, C.skinShade, 1.15)

    ctx.beginPath()
    ctx.moveTo(-8.5, -65.5)
    ctx.bezierCurveTo(-8.2, -74.6, 9.5, -74.6, 10.6, -64.4)
    ctx.lineTo(12.3, -58.4)
    ctx.quadraticCurveTo(12.5, -56.9, 10.7, -56.3)
    ctx.quadraticCurveTo(11.3, -52.5, 7.8, -50.1)
    ctx.quadraticCurveTo(-1.8, -49.2, -8.5, -56)
    ctx.closePath()
    ctx.fillStyle = C.skin
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.45
    ctx.stroke()

    ctx.fillStyle = C.blush
    ctx.beginPath()
    ctx.ellipse(6, -56.8, 2.6, 1.25, 0, 0, Math.PI * 2)
    ctx.fill()

    // Ceja arqueada y ojo almendrado con delineado fino
    ctx.strokeStyle = C.hairDeep
    ctx.lineWidth = 1.15
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(4.2, -64.5)
    ctx.quadraticCurveTo(7.4, -66.2, 9.6, -64.2)
    ctx.stroke()
    drawAlmondEye(ctx, 6.7, -60.2, blink, 1, true)

    // Labio rojo ladrillo en perfil
    ctx.fillStyle = C.lip
    ctx.beginPath()
    ctx.moveTo(8, -53.2)
    ctx.quadraticCurveTo(10.5, -54.2, 10.9, -52.8)
    ctx.quadraticCurveTo(9.8, -51.4, 8, -53.2)
    ctx.closePath()
    ctx.fill()

    // Cortina frontal rizada con frente despejada (sin flequillo recto ni broche)
    ctx.beginPath()
    ctx.moveTo(-11.2, -62)
    ctx.bezierCurveTo(-13.2, -76.8, 8.8, -77.6, 9.8, -68.8)
    ctx.quadraticCurveTo(6.2, -70.4, 2.2, -69)
    ctx.quadraticCurveTo(0.2, -63.5, -1, -55.8)
    ctx.quadraticCurveTo(-2.5 - hairSway * 0.25, -47, -5.8 - hairSway * 0.5, -40.5)
    ctx.quadraticCurveTo(-10.5 - hairSway * 0.35, -44.5, -10.8 - hairSway * 0.2, -52)
    ctx.quadraticCurveTo(-12.6, -57, -11.2, -62)
    ctx.closePath()
    const frontSideHair = ctx.createLinearGradient(0, -76, -6, -40)
    frontSideHair.addColorStop(0, C.hairAuburn)
    frontSideHair.addColorStop(0.35, C.hair)
    frontSideHair.addColorStop(1, C.hairDeep)
    ctx.fillStyle = frontSideHair
    ctx.fill()
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.strokeStyle = C.hairCopper
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-6.8, -70.8)
    ctx.quadraticCurveTo(-1, -74.5, 5.2, -71.8)
    ctx.stroke()
    drawCurlHighlight(ctx, -5.2 - hairSway * 0.2, -58, 17, 1.8, C.hairCopper, 1.1, -1)
    ctx.restore()

    if (sparkleAt) drawInteractSparkle(ctx, sparkleAt.x, sparkleAt.y, time)
  }
}

/** Sombra que se alarga en sentido contrario a la luz más cercana. */
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, lights: readonly Vec2[]): void {
  let dx = 0
  let dy = 0
  let best = 150
  for (const light of lights) {
    const distance = Math.hypot(x - light.x, y - light.y)
    if (distance >= best) continue
    best = distance
    dx = (x - light.x) / Math.max(distance, 1)
    dy = (y - light.y) / Math.max(distance, 1)
  }
  const strength = 1 - best / 150
  const stretch = strength * 11
  ctx.save()
  ctx.fillStyle = `rgba(6,10,24,${0.34 + strength * 0.2})`
  ctx.translate(x + dx * stretch, y - 2 + dy * stretch * 0.6)
  ctx.rotate(Math.atan2(dy * 0.6, dx))
  ctx.beginPath()
  ctx.ellipse(0, 0, 9 + stretch, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
