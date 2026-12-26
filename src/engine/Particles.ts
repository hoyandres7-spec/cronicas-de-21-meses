import type { BiomeId } from '../store/save'
import type { Size, Vec2 } from '../types/game'

export type ParticleKind =
  | 'dust'
  | 'rain'
  | 'spark'
  | 'petal'
  | 'snow'
  | 'glint'
  | 'firefly'
  | 'leaf'
  | 'crystal'
  | 'ember'
  | 'projector'
  | 'goldSpark'

export interface WeatherEntry {
  readonly kind: ParticleKind
  readonly rate: number
}

interface Style {
  life: number
  vx: number
  vy: number
  spread: number
  gravity: number
  sway: number
  size: number
  colors: readonly string[]
  glow: boolean
  bob?: number
}

const STYLES: Record<ParticleKind, Style> = {
  dust: { life: 5, vx: 4, vy: -3, spread: 6, gravity: 0, sway: 5, size: 1, colors: ['#b9c3e2', '#8d98bd'], glow: false },
  rain: { life: 0.7, vx: -60, vy: 420, spread: 20, gravity: 0, sway: 0, size: 1, colors: ['#8fb4d8', '#6d93bd'], glow: false },
  spark: { life: 0.8, vx: 0, vy: -30, spread: 45, gravity: 70, sway: 0, size: 2, colors: ['#ffd98f', '#f49a5a'], glow: true },
  petal: {
    life: 6, vx: 14, vy: 20, spread: 8, gravity: 0, sway: 18, size: 3,
    colors: ['#ffeff3', '#f9a2b2', '#f47e91', '#f7c1ab'], glow: false,
  },
  snow: { life: 5, vx: -8, vy: 32, spread: 9, gravity: 0, sway: 12, size: 2, colors: ['#eaf4ff', '#b8d6f2'], glow: false },
  glint: { life: 1, vx: 0, vy: -12, spread: 70, gravity: 0, sway: 0, size: 3, colors: ['#fff4d0', '#f4c66a'], glow: true },
  firefly: {
    life: 6.5, vx: 0, vy: -3, spread: 10, gravity: 0, sway: 14, size: 2,
    colors: ['#ffe88c', '#d5f27d', '#ffd463'], glow: true, bob: 6,
  },
  leaf: {
    life: 6.5, vx: 16, vy: 22, spread: 9, gravity: 0, sway: 22, size: 4,
    colors: ['#4b8c30', '#6ba836', '#d88824', '#d95836'], glow: false,
  },
  crystal: {
    life: 4.5, vx: -6, vy: 20, spread: 7, gravity: 0, sway: 10, size: 3,
    colors: ['#eaf9ff', '#9be2ff', '#c9f3ff'], glow: true,
  },
  ember: {
    life: 3.2, vx: 6, vy: -34, spread: 14, gravity: -9, sway: 16, size: 2,
    colors: ['#ff4a1c', '#ff7b24', '#ffd85c'], glow: true,
  },
  projector: {
    life: 6.5, vx: 6, vy: -2, spread: 5, gravity: 0, sway: 8, size: 2,
    colors: ['#fff1cf', '#e8d1ff', '#f7d996'], glow: true, bob: 3,
  },
  goldSpark: {
    life: 4.2, vx: 0, vy: -26, spread: 9, gravity: -4, sway: 12, size: 2,
    colors: ['#fff1a8', '#f5c64f', '#ffd978'], glow: true,
  },
}

/** Presets atmosféricos por bioma con emisión acotada a la reserva fija de memoria. */
export const BIOME_PARTICLE_PRESETS: Record<BiomeId, readonly WeatherEntry[]> = {
  campus: [
    { kind: 'firefly', rate: 6 },
    { kind: 'petal', rate: 3 },
    { kind: 'dust', rate: 4 },
  ],
  fruteria: [
    { kind: 'petal', rate: 7 },
    { kind: 'leaf', rate: 7 },
    { kind: 'dust', rate: 3 },
  ],
  clima: [
    { kind: 'snow', rate: 18 },
    { kind: 'crystal', rate: 6 },
  ],
  cine: [
    { kind: 'projector', rate: 12 },
    { kind: 'dust', rate: 5 },
  ],
  santuario: [
    { kind: 'goldSpark', rate: 10 },
    { kind: 'petal', rate: 4 },
  ],
}

export const CLIMA_HOT_WEATHER: readonly WeatherEntry[] = [
  { kind: 'ember', rate: 14 },
  { kind: 'dust', rate: 8 },
]

export const SANTUARIO_HOT_WEATHER: readonly WeatherEntry[] = [
  { kind: 'goldSpark', rate: 8 },
  { kind: 'ember', rate: 6 },
]

/** Devuelve el preset atmosférico correspondiente al bioma y clima activo. */
export function biomeWeatherPreset(
  biome: BiomeId,
  climate: 'frio' | 'calor' | null = null,
): readonly WeatherEntry[] {
  if (biome === 'clima' && climate === 'calor') return CLIMA_HOT_WEATHER
  if (biome === 'santuario' && climate === 'calor') return SANTUARIO_HOT_WEATHER
  return BIOME_PARTICLE_PRESETS[biome]
}

interface Particle extends Vec2 {
  kind: ParticleKind
  vx: number
  vy: number
  life: number
  total: number
  phase: number
  color: string
}

/** Partículas con memoria fija: si no queda sitio, la emisión se descarta. */
export class Particles {
  /** De 0 a 1; reduce la emisión y la oscilación para quien prefiere menos movimiento. */
  density = 1
  private readonly pool: Particle[]
  private readonly random: () => number
  private count = 0
  private readonly pending = new Map<ParticleKind, number>()

  constructor(capacity = 600, random: () => number = Math.random) {
    this.random = random
    this.pool = Array.from({ length: capacity }, () => ({
      kind: 'dust', x: 0, y: 0, vx: 0, vy: 0, life: 0, total: 1, phase: 0, color: '#fff',
    }))
  }

  get active(): number {
    return this.count
  }

  get capacity(): number {
    return this.pool.length
  }

  emit(kind: ParticleKind, x: number, y: number, amount = 1): void {
    const style = STYLES[kind]
    const spread = () => (this.random() * 2 - 1) * style.spread
    for (let i = 0; i < amount; i++) {
      const p = this.pool[this.count]
      if (!p) return
      p.kind = kind
      p.x = x
      p.y = y
      p.vx = style.vx + spread()
      p.vy = style.vy + spread()
      p.total = p.life = style.life * (0.7 + this.random() * 0.6)
      p.phase = this.random() * Math.PI * 2
      p.color = style.colors[Math.floor(this.random() * style.colors.length)] ?? '#fff'
      this.count++
    }
  }

  /** Clima continuo alrededor de la vista, a `rate` partículas por segundo. */
  ambient(kind: ParticleKind, rate: number, dt: number, view: Vec2, size: Size): void {
    let due = (this.pending.get(kind) ?? 0) + rate * this.density * dt
    const style = STYLES[kind]
    const falls = style.vy > 0
    const rises = style.vy < -15
    for (; due >= 1; due--) {
      const x = view.x + (this.random() * 1.3 - 0.15) * size.w
      const y = view.y + (
        falls ? this.random() * 1.1 - 0.3
          : rises ? 0.15 + this.random() * 1.05
            : this.random()
      ) * size.h
      this.emit(kind, x, y)
    }
    this.pending.set(kind, due)
  }

  /** Emite un conjunto completo de partículas atmosféricas respetando `density`. */
  ambientPreset(preset: readonly WeatherEntry[], dt: number, view: Vec2, size: Size): void {
    for (const entry of preset) this.ambient(entry.kind, entry.rate, dt, view, size)
  }

  update(dt: number): void {
    const motionScale = Math.max(0.35, Math.min(1, this.density))
    for (let i = 0; i < this.count; ) {
      const p = this.pool[i]
      if (!p) break
      p.life -= dt
      if (p.life <= 0) {
        // Se intercambia con la última activa para no mover el arreglo.
        const last = this.pool[--this.count]
        if (last) {
          this.pool[i] = last
          this.pool[this.count] = p
        }
        continue
      }
      const style = STYLES[p.kind]
      p.vy += style.gravity * dt
      p.x += (p.vx + Math.sin(p.phase + p.life * 2) * style.sway * motionScale) * dt
      p.y += (p.vy + (style.bob ? Math.cos(p.phase + p.life * 2.1) * style.bob * motionScale : 0)) * dt
      i++
    }
  }

  /** `glowing` separa lo que brilla, que se pinta sobre la oscuridad. */
  render(ctx: CanvasRenderingContext2D, glowing: boolean): void {
    ctx.save()
    for (let i = 0; i < this.count; i++) {
      const p = this.pool[i]
      if (!p) break
      const style = STYLES[p.kind]
      if (style.glow !== glowing) continue
      const age = p.life / p.total
      const alpha = Math.min(1, age * 3, (1 - age) * 8 + 0.1)
      ctx.globalAlpha = alpha
      ctx.fillStyle = p.color
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      if (p.kind === 'rain') {
        ctx.fillRect(x, y, 1, 5)
        ctx.fillRect(x - 1, y + 4, 1, 5)
      } else if (p.kind === 'glint') {
        const arm = Math.ceil(age * style.size)
        ctx.fillRect(x - arm, y, arm * 2 + 1, 1)
        ctx.fillRect(x, y - arm, 1, arm * 2 + 1)
        ctx.fillStyle = '#fffbe8'
        ctx.fillRect(x, y, 1, 1)
      } else if (p.kind === 'petal') {
        const wide = Math.sin(p.phase + p.life * 4) > 0
        ctx.fillRect(x, y, wide ? 3 : 2, wide ? 2 : 3)
        ctx.globalAlpha = alpha * 0.6
        ctx.fillRect(x + (wide ? 2 : 1), y + (wide ? 1 : 2), 1, 1)
      } else if (p.kind === 'leaf') {
        const tilt = Math.sin(p.phase + p.life * 3.1) * 0.75
        const rx = Math.sin(p.phase + p.life * 4.6) > -0.3 ? 3.5 : 2.5
        ctx.fillStyle = '#2d3f1d'
        ctx.globalAlpha = alpha * 0.45
        ctx.beginPath()
        ctx.ellipse(p.x, p.y + 0.8, rx, 1.6, tilt, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = p.color
        ctx.globalAlpha = alpha
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, rx, 1.6, tilt, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#2e4a1f'
        ctx.globalAlpha = alpha * 0.65
        ctx.fillRect(x, y, 1, 1)
      } else if (p.kind === 'firefly') {
        const wave = 0.5 + 0.5 * Math.sin(p.phase + p.life * 3.6)
        const pulse = 0.25 + 0.75 * wave * wave
        ctx.globalAlpha = alpha * pulse * 0.24
        ctx.fillRect(x - 2, y - 2, 5, 5)
        ctx.globalAlpha = alpha * pulse
        ctx.fillRect(x, y, 2, 2)
        ctx.fillStyle = '#fffbe0'
        ctx.fillRect(x, y, 1, 1)
      } else if (p.kind === 'crystal') {
        const pulse = 0.45 + 0.55 * Math.sin(p.phase + p.life * 5.2)
        const arm = pulse > 0.65 ? 2 : 1
        ctx.globalAlpha = alpha * pulse * 0.85
        ctx.fillRect(x - arm, y, arm * 2 + 1, 1)
        ctx.fillRect(x, y - arm, 1, arm * 2 + 1)
        ctx.fillStyle = '#ffffff'
        ctx.globalAlpha = alpha * pulse
        ctx.fillRect(x, y, 1, 1)
      } else if (p.kind === 'ember') {
        const flicker = 0.65 + 0.35 * Math.sin(p.phase + p.life * 11)
        // Halo rojizo-ámbar + brasa con punta incandescente legible sobre arena cálida.
        ctx.fillStyle = '#ff4318'
        ctx.globalAlpha = alpha * flicker * 0.34
        ctx.fillRect(x - 2, y - 2, 5, 5)
        ctx.fillStyle = p.color
        ctx.globalAlpha = alpha * flicker
        const s = age > 0.3 ? 2 : 1
        ctx.fillRect(x, y, s, s)
        ctx.globalAlpha = alpha * flicker * 0.55
        ctx.fillRect(x, y + 2, 1, 2)
        if (age > 0.35) {
          ctx.fillStyle = '#fff7c8'
          ctx.globalAlpha = alpha * flicker
          ctx.fillRect(x, y, 1, 1)
        }
      } else if (p.kind === 'projector') {
        const shimmer = 0.45 + 0.55 * Math.sin(p.phase + p.life * 2.6)
        ctx.globalAlpha = alpha * shimmer * 0.14
        ctx.fillRect(x - 1, y - 1, 3, 3)
        ctx.globalAlpha = alpha * shimmer * 0.58
        ctx.fillRect(x, y, p.phase > Math.PI ? 2 : 1, 1)
      } else if (p.kind === 'goldSpark') {
        const twinkle = 0.5 + 0.5 * Math.sin(p.phase + p.life * 6.2)
        // Estela descendente sutil para reforzar la sensación de ascenso.
        ctx.globalAlpha = alpha * twinkle * 0.35
        ctx.fillRect(x, y + 2, 1, 2)
        ctx.globalAlpha = alpha * twinkle * 0.24
        ctx.fillRect(x - 2, y - 2, 5, 5)
        ctx.globalAlpha = alpha * twinkle
        ctx.fillRect(x, y, 2, 2)
        if (twinkle > 0.78) {
          ctx.fillRect(x - 1, y, 4, 1)
          ctx.fillRect(x, y - 1, 1, 4)
        }
        ctx.fillStyle = '#fffbe0'
        ctx.fillRect(x, y, 1, 1)
      } else if (p.kind === 'snow') {
        ctx.fillRect(x, y, style.size, style.size)
        if (p.phase > Math.PI) {
          ctx.fillStyle = '#ffffff'
          ctx.globalAlpha = alpha * 0.75
          ctx.fillRect(x, y, 1, 1)
        }
      } else if (p.kind === 'spark') {
        ctx.fillRect(x, y, style.size, style.size)
        ctx.globalAlpha = alpha * 0.45
        ctx.fillRect(Math.round(p.x - p.vx * 0.03), Math.round(p.y - p.vy * 0.03), 1, 1)
      } else {
        ctx.fillRect(x, y, style.size, style.size)
      }
    }
    ctx.restore()
  }
}
