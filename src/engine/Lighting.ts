import type { BiomeId } from '../store/save'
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
  /** Amplitud de parpadeo orgánico (0 = fija, ~0.1 farol, ~0.16 vela). */
  flicker?: number
  /** Semilla determinista para desfasar el parpadeo entre luces. */
  seed?: number
}

export interface LightingOptions {
  /** Tiempo de simulación en segundos para parpadeo y ondas térmicas. */
  time?: number
  /** Clima activo para modulación dramática de temperatura de color. */
  climate?: 'frio' | 'calor' | null
  /** Bioma actual (activa la distorsión térmica en `clima` en modo calor). */
  biome?: BiomeId
  /** Si es true, atenúa las ondas de distorsión térmica (reduce motion). */
  reducedMotion?: boolean
  /** Si es true (calidad Media), omite los gradientes pesados de distorsión térmica. */
  liteEffects?: boolean
}

const RESOLUTION = 0.5
const SPRITE = 256

/**
 * Parpadeo orgánico no repetitivo usando tres armónicos inconmensurables.
 * Emula la respiración viva de faroles cálidos y velas del Santuario.
 */
export function organicFlicker(time: number, seed = 0, amount = 0.08): number {
  if (amount <= 0) return 1
  const a = Math.sin(time * 5.7 + seed * 1.9) * 0.5
  const b = Math.sin(time * 13.1 + seed * 4.3) * 0.32
  const c = Math.sin(time * 23.7 + seed * 7.1) * 0.18
  return Math.max(0.55, 1 + (a + b + c) * amount)
}

function isWarmTint(tint: string): boolean {
  const [r = 0, , b = 0] = tint.split(',').map(Number)
  return r > b + 30
}

/** Perfil de temperatura atmosférica según bioma y clima. */
export function temperatureOverlay(
  biome: BiomeId | undefined,
  climate: 'frio' | 'calor' | null | undefined,
): { tint: string; edgeTint: string; shimmer: boolean } | null {
  if (biome === 'clima') {
    if (climate === 'frio') {
      return {
        tint: 'rgba(92,168,242,0.16)',
        edgeTint: 'rgba(180,228,255,0.18)',
        shimmer: false,
      }
    }
    if (climate === 'calor') {
      return {
        tint: 'rgba(255,142,46,0.22)',
        edgeTint: 'rgba(255,214,120,0.22)',
        shimmer: true,
      }
    }
  }
  if (biome === 'santuario' && climate === 'calor') {
    return {
      tint: 'rgba(255,145,78,0.12)',
      edgeTint: 'rgba(255,198,130,0.12)',
      shimmer: false,
    }
  }
  return null
}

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

/**
 * Capa de oscuridad con recortes de luz suaves, parpadeo orgánico para faroles/velas,
 * cono de linterna con atenuación realista y contraste térmico dramático en `clima`.
 */
export class Lighting {
  private readonly layer: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  /** Degradados prerenderizados por color y apertura de cono. */
  private readonly sprites = new Map<string, HTMLCanvasElement>()
  private readonly visible: Light[] = []
  private readonly flickers: number[] = []
  private readonly coreLight: Light = { x: 0, y: 0, radius: 0, tint: '', intensity: 0, cone: { angle: 0, spread: 0 } }

  constructor() {
    ;[this.layer, this.ctx] = makeCanvas(1, 1)
  }

  render(
    target: CanvasRenderingContext2D,
    view: Vec2,
    size: Size,
    ambient: { color: string; darkness: number },
    lights: readonly Light[],
    options: LightingOptions = {},
  ): void {
    const time = options.time ?? 0
    const w = Math.ceil(size.w * RESOLUTION) + 1
    const h = Math.ceil(size.h * RESOLUTION) + 1
    if (this.layer.width !== w || this.layer.height !== h) {
      this.layer.width = w
      this.layer.height = h
    }

    const { visible, flickers } = this
    visible.length = 0
    flickers.length = 0
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i]
      if (!light || !lightVisible(light, view, size)) continue
      visible.push(light)
      flickers.push(organicFlicker(time, light.seed ?? light.x * 0.031 + light.y * 0.017, light.flicker ?? 0))
    }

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

    for (let i = 0; i < visible.length; i++) {
      const light = visible[i]!
      const f = flickers[i]!
      const radius = light.radius * (1 + (f - 1) * 0.35)
      this.stamp(ctx, light, '0,0,0', light.intensity * f, radius)
    }

    target.save()
    target.imageSmoothingEnabled = true
    target.drawImage(this.layer, view.x, view.y, w / RESOLUTION, h / RESOLUTION)

    // Resplandor aditivo con núcleos cálidos y atenuación realista en el cono.
    target.globalCompositeOperation = 'lighter'
    const daylight = Math.min(1, ambient.darkness / 0.5)
    for (let i = 0; i < visible.length; i++) {
      const light = visible[i]!
      const f = flickers[i]!
      const radius = light.radius * (1 + (f - 1) * 0.42)
      const glow = (light.glow ?? 0.3) * daylight * f
      this.stamp(target, light, light.tint, light.intensity * glow, radius)
      // Haz central más concentrado en la linterna (atenuación realista).
      if (light.cone) {
        const core = this.coreLight
        core.x = light.x
        core.y = light.y
        core.cone!.angle = light.cone.angle
        core.cone!.spread = light.cone.spread * 0.52
        this.stamp(target, core, '255,246,222', light.intensity * glow * 0.55, radius * 0.88)
      } else if ((light.flicker ?? 0) > 0.05) {
        // Núcleo incandescente cálido para faroles y velas; los tonos fríos conservan su matiz.
        const warm = isWarmTint(light.tint)
        const coreTint = warm ? '255,198,96' : light.tint
        this.stamp(target, light, coreTint, light.intensity * glow * (warm ? 0.58 : 0.34), radius * 0.38)
      }
    }

    // Temperatura dramática en `clima` (azul gélido vs. ámbar abrasador + distorsión térmica).
    const temp = temperatureOverlay(options.biome, options.climate)
    if (temp) {
      this.renderTemperature(
        target,
        view,
        size,
        temp,
        time,
        options.reducedMotion === true || options.liteEffects === true,
      )
    }

    target.restore()
  }

  private renderTemperature(
    target: CanvasRenderingContext2D,
    view: Vec2,
    size: Size,
    temp: { tint: string; edgeTint: string; shimmer: boolean },
    time: number,
    reducedMotion: boolean,
  ): void {
    // Baño atmosférico global (sumado suavemente sobre la escena).
    target.globalCompositeOperation = 'source-over'
    target.globalAlpha = 1
    target.fillStyle = temp.tint
    target.fillRect(view.x, view.y, size.w, size.h)

    // Gradiente direccional superior/inferior para acentuar el contraste térmico.
    const wash = target.createLinearGradient(0, view.y, 0, view.y + size.h)
    wash.addColorStop(0, temp.edgeTint)
    wash.addColorStop(0.55, 'rgba(0,0,0,0)')
    wash.addColorStop(1, temp.shimmer ? 'rgba(255,108,34,0.16)' : 'rgba(60,128,215,0.12)')
    target.fillStyle = wash
    target.fillRect(view.x, view.y, size.w, size.h)

    if (!temp.shimmer || reducedMotion) return

    // Ondas suaves de distorsión térmica ascendentes (espejismo de calor).
    target.save()
    target.globalCompositeOperation = 'screen'
    target.lineCap = 'round'
    const bandCount = 5
    for (let i = 0; i < bandCount; i++) {
      const progress = (time * 0.22 + i / bandCount) % 1
      const baseY = view.y + size.h * (1 - progress * 1.1)
      const alpha = Math.sin(progress * Math.PI) * 0.12
      const span = size.w * (0.48 + (i % 3) * 0.18)
      const drift = Math.sin(time * 0.65 + i * 2.1) * size.w * 0.14
      const startX = view.x + (size.w - span) * 0.5 + drift
      const endX = startX + span
      const step = Math.max(16, span / 10)
      const haze = target.createLinearGradient(startX, 0, endX, 0)
      haze.addColorStop(0, 'rgba(255,210,122,0)')
      haze.addColorStop(0.5, `rgba(255,218,136,${alpha})`)
      haze.addColorStop(1, 'rgba(255,210,122,0)')
      const outer = target.createLinearGradient(startX, 0, endX, 0)
      outer.addColorStop(0, 'rgba(255,168,78,0)')
      outer.addColorStop(0.5, `rgba(255,176,88,${alpha * 0.6})`)
      outer.addColorStop(1, 'rgba(255,168,78,0)')

      target.beginPath()
      for (let x = startX; x <= endX + step * 0.5; x += step) {
        const clampedX = Math.min(x, endX)
        const wave = Math.sin(clampedX * 0.022 + time * 4 + i * 1.9) * 5
        if (x === startX) target.moveTo(clampedX, baseY + wave)
        else target.lineTo(clampedX, baseY + wave)
      }
      target.strokeStyle = outer
      target.lineWidth = 20 + (i % 2) * 6
      target.stroke()
      target.strokeStyle = haze
      target.lineWidth = 7 + (i % 2) * 3
      target.stroke()
    }
    target.restore()
  }

  private stamp(
    ctx: CanvasRenderingContext2D,
    light: Light,
    tint: string,
    alpha: number,
    radius = light.radius,
  ): void {
    const { x, y, cone } = light
    ctx.save()
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha))
    ctx.translate(x, y)
    if (cone) ctx.rotate(cone.angle)
    ctx.drawImage(this.sprite(tint, cone?.spread), -radius, -radius, radius * 2, radius * 2)
    ctx.restore()
  }

  private sprite(tint: string, spread?: number): HTMLCanvasElement {
    const key = `${tint}/${spread !== undefined ? spread.toFixed(2) : 'full'}`
    const cached = this.sprites.get(key)
    if (cached) return cached
    const [canvas, ctx] = makeCanvas(SPRITE, SPRITE)
    const half = SPRITE / 2
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
    // Curva suave inspirada en atenuación inversa al cuadrado (sin bordes duros).
    const stops: readonly (readonly [number, number])[] = spread !== undefined
      ? [[0, 1], [0.16, 0.9], [0.34, 0.68], [0.54, 0.4], [0.74, 0.16], [0.9, 0.04], [1, 0]]
      : [[0, 1], [0.22, 0.84], [0.45, 0.52], [0.68, 0.24], [0.86, 0.07], [1, 0]]
    for (const [stop, alpha] of stops) {
      gradient.addColorStop(stop, `rgba(${tint},${alpha})`)
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, SPRITE, SPRITE)
    if (spread !== undefined) {
      // Penumbra angular ultra suave apuntando hacia la derecha (+X).
      const mask = ctx.createConicGradient(Math.PI, half, half)
      const halfEdge = spread / 2 / (Math.PI * 2)
      mask.addColorStop(Math.max(0, 0.5 - halfEdge * 1.18), 'rgba(0,0,0,0)')
      mask.addColorStop(Math.max(0, 0.5 - halfEdge * 0.72), 'rgba(0,0,0,0.45)')
      mask.addColorStop(Math.max(0, 0.5 - halfEdge * 0.35), 'rgba(0,0,0,0.92)')
      mask.addColorStop(0.5, 'rgba(0,0,0,1)')
      mask.addColorStop(Math.min(1, 0.5 + halfEdge * 0.35), 'rgba(0,0,0,0.92)')
      mask.addColorStop(Math.min(1, 0.5 + halfEdge * 0.72), 'rgba(0,0,0,0.45)')
      mask.addColorStop(Math.min(1, 0.5 + halfEdge * 1.18), 'rgba(0,0,0,0)')
      ctx.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = mask
      ctx.fillRect(0, 0, SPRITE, SPRITE)
    }
    this.sprites.set(key, canvas)
    return canvas
  }
}
