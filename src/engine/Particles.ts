import type { Size, Vec2 } from '../types/game'

export type ParticleKind = 'dust' | 'rain' | 'spark' | 'petal' | 'snow' | 'glint'

interface Style {
  life: number; vx: number; vy: number; spread: number; gravity: number; sway: number
  size: number; colors: readonly string[]; glow: boolean
}

const STYLES: Record<ParticleKind, Style> = {
  dust: { life: 5, vx: 4, vy: -3, spread: 6, gravity: 0, sway: 5, size: 1, colors: ['#b9c3e2', '#8d98bd'], glow: false },
  rain: { life: 0.7, vx: -60, vy: 420, spread: 20, gravity: 0, sway: 0, size: 1, colors: ['#8fb4d8', '#6d93bd'], glow: false },
  spark: { life: 0.8, vx: 0, vy: -30, spread: 45, gravity: 70, sway: 0, size: 2, colors: ['#ffd98f', '#f49a5a'], glow: true },
  petal: { life: 6, vx: 14, vy: 20, spread: 8, gravity: 0, sway: 18, size: 3, colors: ['#e59a8b', '#f1b9ac'], glow: false },
  snow: { life: 5, vx: -8, vy: 32, spread: 9, gravity: 0, sway: 12, size: 2, colors: ['#eaf4ff', '#b8d6f2'], glow: false },
  glint: { life: 1, vx: 0, vy: -12, spread: 70, gravity: 0, sway: 0, size: 3, colors: ['#fff4d0', '#f4c66a'], glow: true },
}

interface Particle extends Vec2 {
  kind: ParticleKind; vx: number; vy: number; life: number; total: number; phase: number; color: string
}

/** Partículas con memoria fija: si no queda sitio, la emisión se descarta. */
export class Particles {
  /** De 0 a 1; reduce la emisión para quien prefiere menos movimiento. */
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
    for (; due >= 1; due--) {
      const falls = STYLES[kind].vy > 0
      const x = view.x + (this.random() * 1.3 - 0.15) * size.w
      const y = view.y + (falls ? this.random() * 1.1 - 0.3 : this.random()) * size.h
      this.emit(kind, x, y)
    }
    this.pending.set(kind, due)
  }

  update(dt: number): void {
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
      p.x += (p.vx + Math.sin(p.phase + p.life * 2) * style.sway) * dt
      p.y += p.vy * dt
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
      ctx.globalAlpha = Math.min(1, age * 3, (1 - age) * 8 + 0.1)
      ctx.fillStyle = p.color
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      if (p.kind === 'rain') ctx.fillRect(x, y, 1, 9)
      else if (p.kind === 'glint') {
        const arm = Math.ceil(age * style.size)
        ctx.fillRect(x - arm, y, arm * 2 + 1, 1)
        ctx.fillRect(x, y - arm, 1, arm * 2 + 1)
      } else if (p.kind === 'petal') {
        ctx.fillRect(x, y, Math.sin(p.phase + p.life * 4) > 0 ? 3 : 2, 2)
      } else ctx.fillRect(x, y, style.size, style.size)
    }
    ctx.restore()
  }
}
