import type { Size, Vec2 } from '../types/game'
import type { Scene } from './Scene'

const WORLD: Size = { w: 1600, h: 1000 }
const CELL = 32

interface Firefly { x: number; y: number; phase: number; speed: number; radius: number }

/** Ruido determinista en [0, 1): el mismo punto siempre se dibuja igual. */
export function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  return [canvas, ctx]
}

function paintGarden(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(WORLD.w, WORLD.h)
  ctx.fillStyle = '#17263a'
  ctx.fillRect(0, 0, WORLD.w, WORLD.h)
  const greens = ['#17263a', '#18283b', '#17273a', '#18273b']
  for (let y = 0; y * CELL < WORLD.h; y++) {
    for (let x = 0; x * CELL < WORLD.w; x++) {
      const n = hash(x, y)
      ctx.fillStyle = greens[Math.floor(n * greens.length)] ?? '#17263a'
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL)
      ctx.fillStyle = '#2b4a55'
      for (let i = 0; i < 4; i++) {
        const gx = x * CELL + Math.floor(hash(x * 7 + i, y) * CELL)
        const gy = y * CELL + Math.floor(hash(x, y * 7 + i) * CELL)
        ctx.fillRect(gx, gy, 1, 3)
      }
    }
  }
  // Sendero que recorre el jardín.
  for (let x = -20; x < WORLD.w + 20; x += 13) {
    const y = pathY(x)
    const n = hash(x, 3)
    ctx.fillStyle = n > 0.5 ? '#3a4156' : '#333a50'
    ctx.beginPath()
    ctx.ellipse(x, y + (n - 0.5) * 34, 11 + n * 5, 7 + n * 3, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Arbustos en flor, de arriba abajo para que se superpongan bien.
  for (let i = 0; i < 210; i++) {
    const x = hash(i, 11) * WORLD.w
    const y = (i / 210) * WORLD.h
    if (Math.abs(y - pathY(x)) < 62) continue
    const r = 13 + hash(i, 5) * 15
    ctx.fillStyle = 'rgba(6,10,24,.45)'
    ctx.beginPath()
    ctx.ellipse(x, y + r * 0.7, r * 1.15, r * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
    for (const [dx, dy, size, color] of [
      [0, 0, 1, '#16343b'], [-0.35, -0.3, 0.72, '#1f484a'], [0.3, -0.42, 0.55, '#2b5b55'],
    ] as const) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x + dx * r, y + dy * r, r * size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = i % 3 === 0 ? '#e59a8b' : '#a9b7dd'
    for (let j = 0; j < 4; j++) {
      ctx.fillRect(Math.round(x + (hash(i, j) - 0.5) * r * 1.4), Math.round(y - hash(j, i) * r), 2, 2)
    }
  }
  return canvas
}

const pathY = (x: number): number => WORLD.h / 2 + Math.sin(x / 210) * 150

function paintGlow(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,214,140,.85)')
  g.addColorStop(0.25, 'rgba(244,170,90,.32)')
  g.addColorStop(1, 'rgba(244,150,80,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return canvas
}

/** Jardín nocturno que recorre una luz guía. */
export class NightGardenScene implements Scene {
  readonly world = WORLD
  readonly focus: Vec2 = { x: 300, y: pathY(300) }
  private time = 0
  private readonly backdrop = paintGarden()
  private readonly glow = paintGlow()
  private readonly fireflies: Firefly[] = Array.from({ length: 130 }, (_, i) => ({
    x: hash(i, 21) * WORLD.w,
    y: hash(i, 22) * WORLD.h,
    phase: hash(i, 23) * Math.PI * 2,
    speed: 0.4 + hash(i, 24) * 0.8,
    radius: 8 + hash(i, 25) * 22,
  }))

  update(dt: number): void {
    this.time += dt
    this.focus.x = WORLD.w / 2 - Math.cos(this.time * 0.08) * (WORLD.w / 2 - 300)
    this.focus.y = pathY(this.focus.x)
  }

  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    ctx.drawImage(this.backdrop, 0, 0)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const pulse = 210 + Math.sin(this.time * 2) * 10
    ctx.drawImage(this.glow, this.focus.x - pulse / 2, this.focus.y - pulse / 2, pulse, pulse)
    for (const f of this.fireflies) {
      const a = this.time * f.speed + f.phase
      const x = f.x + Math.cos(a) * f.radius
      const y = f.y + Math.sin(a * 1.4) * f.radius
      if (x < view.x - 16 || y < view.y - 16 || x > view.x + size.w + 16 || y > view.y + size.h + 16) continue
      ctx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(a * 2.2))
      ctx.drawImage(this.glow, x - 13, y - 13, 26, 26)
      ctx.fillStyle = '#ffe6ae'
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2)
    }
    ctx.restore()
    ctx.fillStyle = '#fff4d0'
    ctx.beginPath()
    ctx.arc(this.focus.x, this.focus.y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
}
