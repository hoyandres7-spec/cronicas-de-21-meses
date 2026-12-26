import { ellipse } from '../engine/canvas'
import { hash } from '../engine/random'
import type { Element } from './hazards'
import type { BossId } from './schema'

export type BossState = 'idle' | 'hurt' | 'charge' | 'defeat'

export interface BossLook {
  time: number
  stance?: Element | null
  /** De 0 a 1: cuánto falta para resolver el combate. */
  resolve?: number
  /** Estado animado opcional para combate (por defecto `idle`). */
  state?: BossState
  /** Intensidad de 0 a 1 del destello de daño o carga. */
  flash?: number
}

function drawSpark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.lineTo(x + r * 0.28, y - r * 0.28)
  ctx.lineTo(x + r, y)
  ctx.lineTo(x + r * 0.28, y + r * 0.28)
  ctx.lineTo(x, y + r)
  ctx.lineTo(x - r * 0.28, y + r * 0.28)
  ctx.lineTo(x - r, y)
  ctx.lineTo(x - r * 0.28, y - r * 0.28)
  ctx.closePath()
  ctx.fill()
}

/** Dibuja al jefe con los pies en el origen; mide unos 64 píxeles de alto. */
export function drawBoss(ctx: CanvasRenderingContext2D, id: BossId, look: BossLook): void {
  const state = look.state ?? 'idle'
  const flash = Math.max(0, Math.min(1, look.flash ?? 0))

  ctx.save()
  if (state === 'hurt') {
    const shake = Math.sin(look.time * 55) * 2.4 * Math.max(0.35, flash)
    ctx.translate(shake, -1.5 * flash)
    ctx.rotate(-0.045 * Math.max(0.35, flash))
  } else if (state === 'charge') {
    const pulse = 1 + Math.sin(look.time * 16) * 0.035
    ctx.scale(pulse, 1 / Math.sqrt(pulse))
  } else if (state === 'defeat') {
    ctx.translate(0, 2.5)
  }

  const resolved = {
    time: look.time,
    stance: look.stance ?? 'calor',
    resolve: look.resolve ?? 1,
    state,
    flash,
  }
  if (id === 'aduana') drawGuardian(ctx, resolved)
  else if (id === 'nino') drawNino(ctx, resolved)
  else drawEcho(ctx, resolved)

  // Destello sutil al recibir daño o argumento certero.
  if (state === 'hurt' && flash > 0.05) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(0, -34, 4, 0, -34, 34)
    g.addColorStop(0, `rgba(255,244,210,${0.48 * flash})`)
    g.addColorStop(1, 'rgba(255,210,160,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, -34, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    drawSpark(ctx, -18, -46, 5.5 * flash, '#fff7dc')
    drawSpark(ctx, 20, -28, 4 * flash, '#ffd98f')
  }

  ctx.restore()
}

function drawGuardian(
  ctx: CanvasRenderingContext2D,
  { time, resolve = 1, state = 'idle', flash = 0 }: Required<Pick<BossLook, 'time' | 'resolve' | 'state' | 'flash'>>,
): void {
  const charging = state === 'charge'
  const hurt = state === 'hurt'
  const defeat = state === 'defeat'
  const bob = defeat ? 1.5 : Math.round(Math.sin(time * (charging ? 6 : 2.1)) * (charging ? 1.6 : 1.1))
  const lift = defeat ? 14 : charging ? -10 - Math.round(Math.abs(Math.sin(time * 12)) * 4) : Math.round(Math.sin(time * 2.8) * 3)

  // Sombra suave y aura de carga en el sello.
  ellipse(ctx, 'rgba(8,12,32,.44)', 0, 0, 22, 5.5)
  if (charging) {
    const a = 0.25 + 0.2 * Math.sin(time * 14) + flash * 0.2
    const aura = ctx.createRadialGradient(17, -56 + bob + lift, 2, 17, -56 + bob + lift, 22)
    aura.addColorStop(0, `rgba(255,105,115,${a + 0.25})`)
    aura.addColorStop(1, 'rgba(255,95,107,0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(17, -56 + bob + lift, 22, 0, Math.PI * 2)
    ctx.fill()
  } else if (defeat) {
    const aura = ctx.createRadialGradient(0, -34, 4, 0, -34, 34)
    aura.addColorStop(0, 'rgba(244,198,106,0.22)')
    aura.addColorStop(1, 'rgba(244,198,106,0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(0, -34, 34, 0, Math.PI * 2)
    ctx.fill()
  }

  // Pantalones y botas lustradas
  ctx.fillStyle = '#181c36'
  ctx.fillRect(-10, -21, 8, 19)
  ctx.fillRect(2, -21, 8, 19)
  ctx.fillStyle = '#2b335c'
  ctx.fillRect(-9, -20, 3, 16)
  ctx.fillRect(3, -20, 3, 16)
  ctx.fillStyle = '#0c0e1f'
  ctx.fillRect(-12, -5, 11, 5)
  ctx.fillRect(1, -5, 11, 5)
  ctx.fillStyle = '#3b4269'
  ctx.fillRect(-10, -4, 5, 1.5)
  ctx.fillRect(3, -4, 5, 1.5)

  // Faldón y chaqueta entallada con solapas y banda
  ctx.fillStyle = '#232c59'
  ctx.fillRect(-14, -45 + bob, 28, 29)
  ctx.fillStyle = '#364487'
  ctx.fillRect(-14, -45 + bob, 10, 29)
  ctx.fillStyle = '#4c5dad'
  ctx.fillRect(-13, -44 + bob, 3, 25)
  // Banda ceremonial diagonal
  ctx.strokeStyle = '#c9414a'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(-11, -43 + bob)
  ctx.lineTo(10, -22 + bob)
  ctx.stroke()
  // Camisa y corbata
  ctx.fillStyle = '#f3f0ff'
  ctx.fillRect(-3.5, -45 + bob, 7, 10)
  ctx.fillStyle = '#c9414a'
  ctx.fillRect(-1.5, -44 + bob, 3, 9)
  // Cinturón con hebilla dorada
  ctx.fillStyle = '#12152b'
  ctx.fillRect(-14, -25 + bob, 28, 3.5)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(-3, -25.5 + bob, 6, 4.5)
  ctx.fillStyle = '#fff0c2'
  ctx.fillRect(-1.5, -24 + bob, 3, 1.5)
  // Charreteras con flecos y botones
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(-18, -46 + bob, 9, 4.5)
  ctx.fillRect(9, -46 + bob, 9, 4.5)
  ctx.fillStyle = '#b98338'
  ctx.fillRect(-18, -41.5 + bob, 9, 2)
  ctx.fillRect(9, -41.5 + bob, 9, 2)
  ctx.fillStyle = '#ffe9a8'
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(5, -39 + i * 4.5 + bob, 2.2, 2.2)
    ctx.fillRect(-7, -39 + i * 4.5 + bob, 2.2, 2.2)
  }

  // Brazo izquierdo sosteniendo libreta de manifiesto
  ctx.fillStyle = '#232c59'
  ctx.fillRect(-20, -43 + bob, 6.5, 20)
  ctx.fillStyle = '#e0a98a'
  ctx.fillRect(-20, -24 + bob, 6.5, 5)
  ctx.fillStyle = '#6b4735'
  ctx.fillRect(-25, -28 + bob, 9, 12)
  ctx.fillStyle = '#f0e0c0'
  ctx.fillRect(-24, -26 + bob, 7, 8)
  ctx.fillStyle = '#8a6855'
  ctx.fillRect(-23, -24 + bob, 5, 1)
  ctx.fillRect(-23, -21 + bob, 4, 1)

  // Brazo derecho con el gran sello aduanero
  ctx.fillStyle = '#364487'
  ctx.fillRect(13.5, -46 + bob + lift * 0.65, 6.5, 15)
  ctx.fillStyle = '#e0a98a'
  ctx.fillRect(13.5, -51 + bob + lift, 6.5, 6)
  // Mango torneado y sello con tinta roja brillante
  ctx.fillStyle = '#5c3626'
  ctx.fillRect(14.5, -59 + bob + lift, 4.5, 9)
  ctx.fillStyle = '#8c543a'
  ctx.fillRect(10.5, -63 + bob + lift, 12.5, 5.5)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(10.5, -63 + bob + lift, 12.5, 1.5)
  ctx.fillStyle = charging ? '#ff5f6b' : '#b83b45'
  ctx.fillRect(11.5, -58 + bob + lift, 10.5, 2)

  // Cabeza, gorra y bigote expresivo
  ctx.save()
  ctx.translate(0, -51 + bob)
  if (defeat) ctx.rotate(0.08)
  ctx.fillStyle = '#c88c6e'
  ctx.fillRect(-8.5, -8, 17, 16.5)
  ctx.fillStyle = '#e3ad8d'
  ctx.fillRect(-7.5, -8, 15, 15)
  // Cejas / ojos según estado
  ctx.fillStyle = '#2a1719'
  if (hurt) {
    ctx.fillRect(-6, -3, 4, 1.5)
    ctx.fillRect(2, -3, 4, 1.5)
  } else if (defeat) {
    ctx.strokeStyle = '#2a1719'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-6, -2.5)
    ctx.quadraticCurveTo(-4, -5, -2, -2.5)
    ctx.moveTo(2, -2.5)
    ctx.quadraticCurveTo(4, -5, 6, -2.5)
    ctx.stroke()
  } else {
    ctx.fillRect(-5.5, -3.5, 3, resolve < 0.4 ? 1.5 : 3.2)
    ctx.fillRect(2.5, -3.5, 3, resolve < 0.4 ? 1.5 : 3.2)
    ctx.fillStyle = '#fff'
    ctx.fillRect(-5, -3.2, 1, 1)
    ctx.fillRect(3, -3.2, 1, 1)
    if (charging) {
      ctx.strokeStyle = '#2d1914'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(-7, -6)
      ctx.lineTo(-2, -4.5)
      ctx.moveTo(7, -6)
      ctx.lineTo(2, -4.5)
      ctx.stroke()
    }
  }
  // Gran bigote clásico
  ctx.fillStyle = '#472820'
  ctx.fillRect(-7.5, 2, 15, 3.2)
  ctx.fillRect(-10, 0, 3.5, 3.5)
  ctx.fillRect(6.5, 0, 3.5, 3.5)
  if (defeat) {
    ctx.fillStyle = '#b0444b'
    ctx.fillRect(-2.5, 5.5, 5, 1.5)
  }
  // Gorra inclinada con emblema dorado
  ctx.save()
  if (defeat) ctx.rotate(-0.14)
  if (hurt) ctx.rotate(0.18)
  ctx.fillStyle = '#151933'
  ctx.fillRect(-12, -17.5, 24, 9.5)
  ctx.fillStyle = '#2b3566'
  ctx.fillRect(-10.5, -16.5, 21, 5)
  ctx.fillStyle = '#0c0f24'
  ctx.fillRect(-10, -9, 20, 3)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(-3, -15.5, 6, 5.5)
  ctx.fillStyle = '#fff3c4'
  ctx.fillRect(-1, -14, 2, 2.5)
  ctx.restore()
  ctx.restore()

  if (defeat) {
    drawSpark(ctx, -16, -66 + Math.sin(time * 3) * 2, 3.5, '#f4c66a')
    drawSpark(ctx, 18, -56 + Math.cos(time * 3.4) * 2, 3, '#fff0c2')
  }
}

function drawNino(
  ctx: CanvasRenderingContext2D,
  { time, stance = 'calor', state = 'idle', flash = 0 }: Required<Pick<BossLook, 'time' | 'stance' | 'state' | 'flash'>>,
): void {
  const hot = stance !== 'frio'
  const charging = state === 'charge'
  const hurt = state === 'hurt'
  const defeat = state === 'defeat'
  const [deep, dark, mid, light] = defeat
    ? ['#475680', '#7090b8', '#c9d8f0', '#fff4dc']
    : hot
      ? ['#6e1d1a', '#b8412f', '#ef8a3c', '#ffe29c']
      : ['#16355e', '#2f65a6', '#72bde8', '#eefaff']

  const floatY = defeat ? 4 + Math.sin(time * 1.8) * 1.8 : Math.sin(time * (charging ? 6 : 2.6)) * 2.5

  // Sombra y reflejo elemental
  ellipse(ctx, hot && !defeat ? 'rgba(180,70,35,0.28)' : 'rgba(60,130,200,0.26)', 0, 0, 26, 6.5)
  ellipse(ctx, 'rgba(8,12,32,.35)', 0, 0, 18, 4.5)

  ctx.save()
  ctx.translate(0, floatY)

  // Halo elemental pulsante detrás del espíritu
  const haloR = (charging ? 40 : 34) + Math.sin(time * (charging ? 14 : 3.5)) * 3
  const halo = ctx.createRadialGradient(0, -34, 6, 0, -34, haloR)
  halo.addColorStop(0, hot && !defeat ? 'rgba(255,165,70,0.38)' : 'rgba(130,215,255,0.34)')
  halo.addColorStop(1, 'rgba(255,165,70,0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, -34, haloR, 0, Math.PI * 2)
  ctx.fill()

  const spin = time * (charging ? 3.2 : defeat ? 0.5 : hot ? 1.5 : -0.9)
  const orbitCount = 10
  // Pasada trasera de la órbita elemental
  for (let i = 0; i < orbitCount; i++) {
    const a = (i / orbitCount) * Math.PI * 2 + spin
    if (Math.sin(a) >= 0) continue
    const ox = Math.cos(a) * (charging ? 31 : 27)
    const oy = -34 + Math.sin(a) * 14
    ellipse(ctx, deep, ox, oy, 6.5, 6.5)
    ellipse(ctx, mid, ox - 1, oy - 1, 3.8, 3.8)
  }

  // Cuerpo multicapa de tormenta
  ellipse(ctx, deep, 0, -34, 24.5, 26)
  ellipse(ctx, dark, 0, -34, 22, 23.5)
  const core = ctx.createRadialGradient(-3, -38, 2, 0, -32, 21)
  core.addColorStop(0, light)
  core.addColorStop(0.55, mid)
  core.addColorStop(1, dark)
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.ellipse(0, -33, 18, 19.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Corona dinámica: llamas onduladas o carámbanos cristalinos
  for (let i = -2; i <= 2; i++) {
    const h = (charging ? 18 : 13) + Math.abs(Math.sin(time * (charging ? 12 : 6) + i * 1.4)) * 7 - Math.abs(i) * 2
    ctx.fillStyle = i % 2 === 0 ? light : mid
    ctx.beginPath()
    if (hot && !defeat) {
      ctx.moveTo(i * 7 - 4, -52)
      ctx.quadraticCurveTo(i * 7 + Math.sin(time * 8 + i) * 3, -55 - h, i * 7 + 4, -52)
    } else {
      ctx.moveTo(i * 7 - 3.5, -52)
      ctx.lineTo(i * 7, -56 - h)
      ctx.lineTo(i * 7 + 3.5, -52)
    }
    ctx.closePath()
    ctx.fill()
  }

  // Pasada delantera de la órbita elemental
  for (let i = 0; i < orbitCount; i++) {
    const a = (i / orbitCount) * Math.PI * 2 + spin
    if (Math.sin(a) < 0) continue
    const ox = Math.cos(a) * (charging ? 31 : 27)
    const oy = -34 + Math.sin(a) * 14
    if (hot && !defeat) {
      ellipse(ctx, mid, ox, oy, 4.5, 4.5)
      ellipse(ctx, light, ox - 1, oy - 1, 2.2, 2.2)
    } else {
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.moveTo(ox, oy - 4.5)
      ctx.lineTo(ox + 3.2, oy)
      ctx.lineTo(ox, oy + 4.5)
      ctx.lineTo(ox - 3.2, oy)
      ctx.closePath()
      ctx.fill()
    }
  }

  // Ojos y boca expresivos
  ctx.fillStyle = '#1b1730'
  if (hurt) {
    ctx.fillRect(-11, -39, 6, 2)
    ctx.fillRect(5, -39, 6, 2)
    ellipse(ctx, '#1b1730', 0, -26, 4.5, 4)
  } else if (defeat) {
    ctx.strokeStyle = '#25314d'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-11, -37)
    ctx.quadraticCurveTo(-7.5, -42, -4, -37)
    ctx.moveTo(4, -37)
    ctx.quadraticCurveTo(7.5, -42, 11, -37)
    ctx.stroke()
    ctx.strokeStyle = '#25314d'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-4, -27)
    ctx.quadraticCurveTo(0, -23, 4, -27)
    ctx.stroke()
  } else {
    ctx.fillRect(-10.5, -40, 5.5, 7.5)
    ctx.fillRect(5, -40, 5.5, 7.5)
    ctx.fillStyle = '#fff'
    ctx.fillRect(-9.5, -39, 2.2, 2.5)
    ctx.fillRect(6, -39, 2.2, 2.5)
    if (charging) {
      ctx.strokeStyle = '#1b1730'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-12, -43)
      ctx.lineTo(-4, -40.5)
      ctx.moveTo(12, -43)
      ctx.lineTo(4, -40.5)
      ctx.stroke()
    }
    ctx.fillStyle = '#1b1730'
    ctx.fillRect(-5.5, -27, 11, charging ? 6 : hot ? 4.5 : 2.5)
  }

  if (charging && flash > 0.1) {
    drawSpark(ctx, -18, -50, 4 * flash, light)
    drawSpark(ctx, 19, -46, 3.5 * flash, light)
  }
  ctx.restore()
}

function drawEcho(
  ctx: CanvasRenderingContext2D,
  { time, resolve = 1, state = 'idle', flash = 0 }: Required<Pick<BossLook, 'time' | 'resolve' | 'state' | 'flash'>>,
): void {
  const defeat = state === 'defeat'
  const hurt = state === 'hurt'
  const charging = state === 'charge'
  const light = defeat ? 1 : 1 - resolve
  const step = Math.floor(time * (charging ? 18 : 10))
  const hover = Math.sin(time * 2.2) * 2.2

  // Sombra espectral y ondas armónicas de fondo
  ellipse(ctx, light > 0.5 ? 'rgba(244,198,106,0.22)' : 'rgba(90,70,150,0.28)', 0, 0, 20, 5.5)

  ctx.save()
  ctx.translate(0, hover)

  // Halo armónico pulsante
  const waveCount = defeat ? 3 : charging ? 3 : 2
  for (let i = 0; i < waveCount; i++) {
    const p = ((time * (charging ? 1.8 : 0.7) + i / waveCount) % 1)
    const r = 14 + p * (charging ? 34 : 30)
    ctx.strokeStyle = light > 0.55 || defeat
      ? `rgba(244,198,106,${(1 - p) * 0.45})`
      : `rgba(170,145,235,${(1 - p) * 0.4})`
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(0, -34, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Silueta de estática fracturada que se convierte en luz dorada
  for (let row = 0; row < 15; row++) {
    const width = row < 5 ? 9 + row : 15 + Math.sin(row * 0.9) * 2.5
    const jitterScale = hurt ? 16 : charging ? 11 : 10 * resolve
    const slip = !defeat && hash(row, step) > 0.68 ? (hash(step, row) - 0.5) * jitterScale : 0
    for (let col = -2; col <= 2; col++) {
      const n = hash(col + 9, row + (!defeat && hash(row, step) > 0.58 ? step : 0))
      if (hurt && col === -2) ctx.fillStyle = 'rgba(130,220,255,0.85)'
      else if (hurt && col === 2) ctx.fillStyle = 'rgba(255,190,110,0.85)'
      else if (n < light) ctx.fillStyle = n < light * 0.45 ? '#fff5d6' : '#f4c66a'
      else ctx.fillStyle = n > 0.7 ? '#8872ba' : '#2a1e47'
      ctx.fillRect((col * width) / 2.5 - width / 5 + slip, -62 + row * 4, width / 2.5 + 1, 4.1)
    }
  }

  // Ojos luminosos expresivos
  const eyeColor = light > 0.58 || defeat ? '#5a2c2a' : '#efe6ff'
  if (defeat) {
    ctx.strokeStyle = eyeColor
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(-8, -48)
    ctx.quadraticCurveTo(-5, -52, -2, -48)
    ctx.moveTo(2, -48)
    ctx.quadraticCurveTo(5, -52, 8, -48)
    ctx.stroke()
  } else if (hurt) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-8, -49, 5, 2)
    ctx.fillRect(3, -49, 5, 2)
  } else {
    ctx.fillStyle = eyeColor
    ctx.fillRect(-7.5, -50.5, 4.5, charging ? 6 : 5)
    ctx.fillRect(3, -50.5, 4.5, charging ? 6 : 5)
  }

  // Notas musicales orbitando en profundidad (rotas en sombra, intactas en luz)
  const speed = charging ? 2.4 : defeat ? 0.65 : 0.95
  for (let i = 0; i < 4; i++) {
    const a = time * speed + (i * Math.PI) / 2
    const x = Math.cos(a) * 32
    const y = -34 + Math.sin(a) * 16 - (defeat ? Math.abs(Math.sin(time * 2 + i)) * 6 : 0)
    const noteColor = light > 0.45 || defeat ? '#f4c66a' : '#b4a0de'
    ctx.fillStyle = noteColor
    ellipse(ctx, noteColor, x + 2, y + 2, 3, 2.3)
    ctx.fillRect(x + 4, y - 9, 1.8, 11)
    ctx.fillRect(x + 4, y - 9, 4.5, 2)
    if (light < 0.45 && !defeat) {
      ctx.fillStyle = '#241a3d'
      ctx.fillRect(x + 3.5, y - 4.5, 3, 2.2)
    }
  }

  if (charging && flash > 0.1) {
    drawSpark(ctx, -20, -48, 4 * flash, '#e8dcff')
    drawSpark(ctx, 20, -24, 3.8 * flash, '#c7b3f2')
  }
  ctx.restore()
}
