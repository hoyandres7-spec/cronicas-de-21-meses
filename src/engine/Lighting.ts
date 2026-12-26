import type { Size, Vec2 } from '../types/game'
import { makeCanvas } from './canvas'

export interface Light extends Vec2 {
  radius: number
  /** Componentes RGB, por ejemplo `255,200,120`. */
  tint: string
  intensity: number
  /** Fuerza del tinte sobre lo iluminado; 0.3 si se omite. */
  glow?: number
  /** Si existe, la luz es un cono orientado (linterna). Ángulos en radianes. */
  cone?: { angle: number; spread: number }
}

const RESOLUTION = 0.5
const SPRITE = 256

/** Descarta luces cuyo alcance no toca la vista. */
export function lightVisible(light: Light, view: Vec2, size: Size): boolean {
  return light.x + light.radius > view.x && light.y + light.radius > view.y &&
    light.x - light.radius < view.x + size.w && light.y - light.radius < view.y + size.h
}

/** Indica si una luz alcanza un punto; lo usan las pistas ocultas. */
export function illuminates(light: Light, point: Vec2): boolean {
  const dx = point.x - light.x
  const dy = point.y - light.y
  if (Math.hypot(dx, dy) > light.radius) return false
  if (!light.cone) return true
  const difference = Math.atan2(dy, dx) - light.cone.angle
  return Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference))) <= light.cone.spread / 2
}

/** Capa de oscuridad con recortes de luz, a media resolución. */
export class Lighting {
  private readonly layer: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  /** Degradados ya pintados, uno por color y apertura: evita crearlos en cada frame. */
  private readonly sprites = new Map<string, HTMLCanvasElement>()

  constructor() {
    ;[this.layer, this.ctx] = makeCanvas(1, 1)
  }

  render(
    target: CanvasRenderingContext2D, view: Vec2, size: Size, ambient: { color: string; darkness: number },
    lights: readonly Light[],
  ): void {
    const w = Math.ceil(size.w * RESOLUTION) + 1
    const h = Math.ceil(size.h * RESOLUTION) + 1
    if (this.layer.width !== w || this.layer.height !== h) {
      this.layer.width = w
      this.layer.height = h
    }
    const visible = lights.filter((light) => lightVisible(light, view, size))
    const { ctx } = this
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, w, h)
    ctx.globalAlpha = ambient.darkness
    ctx.fillStyle = ambient.color
    ctx.fillRect(0, 0, w, h)
    ctx.setTransform(RESOLUTION, 0, 0, RESOLUTION, -view.x * RESOLUTION, -view.y * RESOLUTION)
    ctx.globalCompositeOperation = 'destination-out'
    for (const light of visible) this.stamp(ctx, light, '0,0,0', light.intensity)

    target.save()
    target.imageSmoothingEnabled = true
    target.drawImage(this.layer, view.x, view.y, w / RESOLUTION, h / RESOLUTION)
    target.globalCompositeOperation = 'lighter'
    // De día las luces apenas tiñen la escena.
    const daylight = Math.min(1, ambient.darkness / 0.5)
    for (const light of visible) this.stamp(target, light, light.tint, light.intensity * (light.glow ?? 0.3) * daylight)
    target.restore()
  }

  private stamp(ctx: CanvasRenderingContext2D, light: Light, tint: string, alpha: number): void {
    const { x, y, radius, cone } = light
    ctx.save()
    ctx.globalAlpha = Math.min(1, alpha)
    ctx.translate(x, y)
    if (cone) ctx.rotate(cone.angle)
    ctx.drawImage(this.sprite(tint, cone?.spread), -radius, -radius, radius * 2, radius * 2)
    ctx.restore()
  }

  private sprite(tint: string, spread?: number): HTMLCanvasElement {
    const key = `${tint}/${spread ?? 'full'}`
    const cached = this.sprites.get(key)
    if (cached) return cached
    const [canvas, ctx] = makeCanvas(SPRITE, SPRITE)
    const half = SPRITE / 2
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
    for (const [stop, alpha] of [[0, 1], [0.3, 0.75], [0.65, 0.26], [1, 0]] as const) {
      gradient.addColorStop(stop, `rgba(${tint},${alpha})`)
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, SPRITE, SPRITE)
    if (spread !== undefined) {
      // Máscara angular con bordes difusos, apuntando a la derecha.
      const mask = ctx.createConicGradient(Math.PI, half, half)
      const edge = spread / 2 / (Math.PI * 2)
      mask.addColorStop(0.5 - edge, 'rgba(0,0,0,0)')
      mask.addColorStop(0.5 - edge * 0.35, 'rgba(0,0,0,1)')
      mask.addColorStop(0.5 + edge * 0.35, 'rgba(0,0,0,1)')
      mask.addColorStop(0.5 + edge, 'rgba(0,0,0,0)')
      ctx.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = mask
      ctx.fillRect(0, 0, SPRITE, SPRITE)
    }
    this.sprites.set(key, canvas)
    return canvas
  }
}
