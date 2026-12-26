import { ellipse } from '../engine/canvas'
import { hash } from '../engine/random'
import type { Element } from './hazards'
import type { BossId } from './schema'

export interface BossLook { time: number; stance?: Element | null; /** De 0 a 1: cuánto falta para resolver el combate. */ resolve?: number }

/** Dibuja al jefe con los pies en el origen; mide unos 64 píxeles de alto. */
export function drawBoss(ctx: CanvasRenderingContext2D, id: BossId, look: BossLook): void {
  if (id === 'aduana') drawGuardian(ctx, look)
  else if (id === 'nino') drawNino(ctx, look)
  else drawEcho(ctx, look)
}

function drawGuardian(ctx: CanvasRenderingContext2D, { time, resolve = 1 }: BossLook): void {
  const bob = Math.round(Math.sin(time * 2))
  ellipse(ctx, 'rgba(8,12,32,.4)', 0, 0, 20, 5)
  ctx.fillStyle = '#1c2140'
  ctx.fillRect(-9, -20, 7, 18)
  ctx.fillRect(2, -20, 7, 18)
  ctx.fillStyle = '#0f1226'
  ctx.fillRect(-11, -4, 10, 4)
  ctx.fillRect(1, -4, 10, 4)
  // Chaqueta entallada con botones y charreteras doradas.
  ctx.fillStyle = '#2f3a72'
  ctx.fillRect(-13, -44 + bob, 26, 27)
  ctx.fillStyle = '#41509a'
  ctx.fillRect(-13, -44 + bob, 8, 27)
  ctx.fillStyle = '#f3f0ff'
  ctx.fillRect(-3, -44 + bob, 6, 9)
  ctx.fillStyle = '#c9414a'
  ctx.fillRect(-1, -43 + bob, 3, 8)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(-17, -45 + bob, 8, 4)
  ctx.fillRect(9, -45 + bob, 8, 4)
  for (let i = 0; i < 3; i++) ctx.fillRect(5, -33 + i * 5 + bob, 2, 2)
  // Brazo con el sello en alto.
  const lift = Math.round(Math.sin(time * 3) * 3)
  ctx.fillStyle = '#2f3a72'
  ctx.fillRect(-19, -42 + bob, 6, 19)
  ctx.fillRect(13, -46 + bob + lift, 6, 14)
  ctx.fillStyle = '#e0a98a'
  ctx.fillRect(13, -51 + bob + lift, 6, 6)
  ctx.fillRect(-19, -23 + bob, 6, 5)
  ctx.fillStyle = '#7a4a35'
  ctx.fillRect(14, -58 + bob + lift, 4, 8)
  ctx.fillRect(10, -61 + bob + lift, 12, 5)
  // Cabeza, gorra y bigote.
  ctx.fillStyle = '#e0a98a'
  ctx.fillRect(-8, -59 + bob, 16, 16)
  ctx.fillStyle = '#1c2140'
  ctx.fillRect(-11, -68 + bob, 22, 9)
  ctx.fillRect(-9, -60 + bob, 18, 3)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(-2, -66 + bob, 4, 5)
  ctx.fillStyle = '#2a1719'
  ctx.fillRect(-5, -54 + bob, 3, resolve < 0.4 ? 1 : 3)
  ctx.fillRect(2, -54 + bob, 3, resolve < 0.4 ? 1 : 3)
  ctx.fillStyle = '#4a2a22'
  ctx.fillRect(-7, -49 + bob, 14, 3)
  ctx.fillRect(-9, -51 + bob, 3, 3)
  ctx.fillRect(6, -51 + bob, 3, 3)
}

function drawNino(ctx: CanvasRenderingContext2D, { time, stance = 'calor' }: BossLook): void {
  const hot = stance !== 'frio'
  const [dark, mid, light] = hot ? ['#b8412f', '#ef8a3c', '#ffd98f'] : ['#2f5f9a', '#6fb4e0', '#e6f7ff']
  ellipse(ctx, 'rgba(8,12,32,.35)', 0, 0, 22, 5)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + time * (hot ? 1.4 : -0.8)
    const r = 25 + Math.sin(time * 4 + i * 2) * 4
    ellipse(ctx, dark ?? '', Math.cos(a) * r * 0.8, -34 + Math.sin(a) * r * 0.8, 8, 8)
  }
  ellipse(ctx, dark ?? '', 0, -34, 23, 25)
  ellipse(ctx, mid ?? '', 0, -33, 18, 20)
  ellipse(ctx, light ?? '', 0, -28, 10, 11)
  // Corona: llamas con calor, carámbanos con frío.
  for (let i = -2; i <= 2; i++) {
    const h = 12 + Math.abs(Math.sin(time * 6 + i)) * 7 - Math.abs(i) * 2
    ctx.fillStyle = i % 2 ? mid ?? '' : light ?? ''
    ctx.fillRect(i * 7 - 2, -55 - h, 5, h)
  }
  ctx.fillStyle = '#1b1730'
  ctx.fillRect(-10, -40, 5, 7)
  ctx.fillRect(5, -40, 5, 7)
  ctx.fillStyle = '#fff'
  ctx.fillRect(-9, -39, 2, 2)
  ctx.fillRect(6, -39, 2, 2)
  ctx.fillStyle = '#1b1730'
  ctx.fillRect(-5, -27, 10, hot ? 5 : 2)
}

function drawEcho(ctx: CanvasRenderingContext2D, { time, resolve = 1 }: BossLook): void {
  const light = 1 - resolve
  const step = Math.floor(time * 10)
  ellipse(ctx, 'rgba(8,12,32,.35)', 0, 0, 18, 5)
  // Silueta de estática que se vuelve luz.
  for (let row = 0; row < 15; row++) {
    const width = row < 5 ? 9 + row : 15 + Math.sin(row) * 2
    const slip = hash(row, step) > 0.75 ? (hash(step, row) - 0.5) * 12 * resolve : 0
    for (let col = -2; col <= 2; col++) {
      const n = hash(col + 9, row + (hash(row, step) > 0.6 ? step : 0))
      ctx.fillStyle = n < light ? (n < light * 0.4 ? '#fff4d0' : '#f4c66a') : n > 0.7 ? '#7d6aa8' : '#2c2147'
      ctx.fillRect((col * width) / 2.5 - width / 5 + slip, -62 + row * 4, width / 2.5 + 1, 4)
    }
  }
  ctx.fillStyle = light > 0.6 ? '#5a2c2a' : '#e8dcff'
  ctx.fillRect(-7, -50, 4, 5)
  ctx.fillRect(3, -50, 4, 5)
  ctx.fillStyle = light > 0.5 ? '#f4c66a' : '#a896d0'
  for (let i = 0; i < 4; i++) {
    const a = time * 0.9 + (i * Math.PI) / 2
    const x = Math.cos(a) * 30
    const y = -34 + Math.sin(a) * 16
    ctx.fillRect(x, y, 5, 4)
    ctx.fillRect(x + 4, y - 9, 2, 10)
    // Notas rotas mientras la sombra resiste.
    if (light < 0.5) {
      ctx.fillStyle = '#2c2147'
      ctx.fillRect(x + 4, y - 5, 2, 2)
      ctx.fillStyle = '#a896d0'
    }
  }
}
