import type { Vec2 } from '../types/game'
import type { Facing, Pose } from './Player'

const C = {
  hair: '#3a2320', hairLight: '#6b4336', skin: '#e3ad8d', skinShade: '#bf836a',
  coat: '#2b2e40', coatShade: '#1c1e2c', coatLight: '#666d8c', scarf: '#f4c66a',
  jeans: '#38456f', jeansShade: '#2a3355', boot: '#1d1a2b', eye: '#1b1420', lip: '#b0444b',
}

export interface SpriteFrame { facing: Facing; pose: Pose; stride: number; time: number }

/** Dibuja a Vanesa con el origen en el centro de sus pies. Mide unos 22×40 px. */
export function drawVanesa(ctx: CanvasRenderingContext2D, x: number, y: number, frame: SpriteFrame): void {
  const { facing, pose, stride, time } = frame
  const walking = pose === 'walk'
  const swing = walking ? Math.round(Math.sin(stride) * 3) : 0
  const bob = walking ? Math.round(Math.abs(Math.cos(stride))) : Math.sin(time * 2.2) > 0.4 ? 1 : 0
  const blink = !walking && time % 3.7 < 0.12

  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  if (facing === 'left') ctx.scale(-1, 1)
  const box = (color: string, bx: number, by: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(bx, by, w, h)
  }
  if (facing === 'down') drawFront()
  else if (facing === 'up') drawBack()
  else drawSide()
  ctx.restore()

  function curls(points: readonly (readonly [number, number])[]): void {
    for (const [cx, cy] of points) box(C.hair, cx, cy + bob, 2, 3)
  }

  function legs(): void {
    const left = Math.max(0, swing)
    const right = Math.max(0, -swing)
    box(C.jeans, -6, -13, 5, 10 - left)
    box(C.jeansShade, 1, -13, 5, 10 - right)
    box(C.boot, -6, -4 - left, 5, 4)
    box(C.boot, 1, -4 - right, 5, 4)
  }

  function drawFront(): void {
    const b = bob
    box(C.hair, -8, -36 + b, 16, 18)
    legs()
    box(C.coat, -7, -23 + b, 14, 13 - b)
    box(C.coatShade, 4, -23 + b, 3, 13 - b)
    box(C.coatLight, -1, -18 + b, 1, 8 - b)
    // Al interactuar, un brazo se extiende hacia quien mira.
    const reach = pose === 'interact' ? 3 : 0
    box(C.coatShade, -10, -22 + b + swing * 0.5, 3, 9)
    box(C.skin, -10, -13 + b + swing * 0.5, 3, 2)
    box(C.coat, 7, -22 + b - swing * 0.5, 3, 9 + reach)
    box(C.skin, 7, -13 + b + reach - swing * 0.5, 3, 2 + (reach ? 1 : 0))
    box(C.scarf, -5, -24 + b, 10, 3)
    box(C.scarf, -4, -21 + b, 3, 4)
    box(C.skin, -6, -34 + b, 12, 10)
    box(C.skinShade, -6, -25 + b, 12, 1)
    box(C.hair, -7, -38 + b, 14, 5)
    box(C.hair, -8, -36 + b, 3, 14)
    box(C.hair, 5, -36 + b, 3, 14)
    box(C.hair, -5, -33 + b, 5, 2)
    curls([[-9, -31], [-9, -25], [8, -31], [8, -25]])
    box(C.hairLight, -4, -37 + b, 6, 1)
    box(C.hairLight, -7, -28 + b, 1, 4)
    box(C.hairLight, 6, -30 + b, 1, 4)
    box(C.eye, -4, -30 + b + (blink ? 1 : 0), 2, blink ? 1 : 3)
    box(C.eye, 2, -30 + b + (blink ? 1 : 0), 2, blink ? 1 : 3)
    box(C.lip, -1, -26 + b, 2, 1)
  }

  function drawBack(): void {
    const b = bob
    legs()
    box(C.coat, -7, -23 + b, 14, 13 - b)
    box(C.coatShade, -7, -12, 14, 2)
    const reach = pose === 'interact' ? 4 : 0
    box(C.coatShade, -10, -22 + b + swing * 0.5, 3, 9)
    box(C.skin, -10, -13 + b + swing * 0.5, 3, 2)
    box(C.coatShade, 7, -22 + b - reach - swing * 0.5, 3, 9)
    box(C.skin, 7, (reach ? -28 : -13) + b - swing * 0.5, 3, 2)
    box(C.scarf, -5, -24 + b, 10, 2)
    box(C.hair, -8, -36 + b, 16, 20)
    box(C.hair, -6, -38 + b, 12, 24)
    curls([[-9, -32], [-9, -26], [-9, -20], [8, -29], [8, -23], [-4, -15], [2, -15]])
    for (let i = 0; i < 4; i++) {
      box(C.hairLight, -5 + (i % 2), -35 + i * 5 + b, 2, 3)
      box(C.hairLight, 3 - (i % 2), -33 + i * 5 + b, 1, 3)
    }
  }

  function drawSide(): void {
    const b = bob
    box(C.jeansShade, -3 - swing, -13, 5, 10)
    box(C.boot, -3 - swing, -4, 7, 4)
    box(C.jeans, -2 + swing, -13, 5, 10)
    box(C.boot, -2 + swing, -4, 7, 4)
    box(C.hair, -8, -34 + b, 7, 19)
    box(C.coat, -5, -23 + b, 10, 13 - b)
    box(C.coatShade, -5, -23 + b, 3, 13 - b)
    box(C.scarf, -4, -24 + b, 9, 3)
    if (pose === 'interact') {
      box(C.coatLight, 1, -21 + b, 9, 4)
      box(C.skin, 10, -21 + b, 3, 3)
    } else {
      box(C.coatLight, -1 - swing, -21 + b, 4, 8)
      box(C.skin, -1 - swing, -13 + b, 4, 2)
    }
    box(C.skin, -4, -34 + b, 10, 10)
    box(C.skin, 6, -30 + b, 1, 3)
    box(C.hair, -7, -38 + b, 12, 5)
    box(C.hair, -7, -36 + b, 6, 16)
    box(C.hair, 3, -35 + b, 3, 2)
    curls([[-9, -31], [-9, -25], [-9, -19]])
    box(C.hairLight, -6, -29 + b, 1, 4)
    box(C.hairLight, -5, -23 + b, 1, 4)
    box(C.hairLight, -4, -37 + b, 6, 1)
    box(C.eye, 3, -30 + b + (blink ? 1 : 0), 2, blink ? 1 : 3)
    box(C.lip, 4, -26 + b, 2, 1)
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
