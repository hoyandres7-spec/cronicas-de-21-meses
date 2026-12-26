export const HITSTOP = {
  bossHit: 0.05,
  playerHit: 0.055,
  armorBreak: 0.058,
  shield: 0.04,
} as const

export const MAX_FLOATERS = 24

export interface FloatingNumber {
  text: string
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  life: number
  total: number
  color: string
  size: number
}

export interface FloaterSpec {
  text: string
  x: number
  y: number
  color: string
  vx?: number
  vy?: number
  gravity?: number
  life?: number
  size?: number
}

/** Sistema ligero de números de daño/curación y avisos flotantes en coordenadas de arena. */
export class FloatingNumbers {
  private readonly items: FloatingNumber[] = []

  get active(): number {
    return this.items.length
  }

  get list(): readonly FloatingNumber[] {
    return this.items
  }

  spawn(spec: FloaterSpec): void {
    if (this.items.length >= MAX_FLOATERS) this.items.shift()
    const total = spec.life ?? 0.92
    this.items.push({
      text: spec.text,
      x: spec.x,
      y: spec.y,
      vx: spec.vx ?? 0,
      vy: spec.vy ?? -50,
      gravity: spec.gravity ?? 120,
      life: total,
      total,
      color: spec.color,
      size: spec.size ?? 13,
    })
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const f = this.items[i]
      if (!f) continue
      f.life -= dt
      if (f.life <= 0) {
        this.items.splice(i, 1)
        continue
      }
      f.vy += f.gravity * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
    }
  }

  clear(): void {
    this.items.length = 0
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.items.length === 0) return
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const f of this.items) {
      const age = 1 - f.life / f.total
      const pop = age < 0.16 ? 1.32 - (age / 0.16) * 0.32 : 1
      const alpha = age > 0.65 ? Math.max(0, (1 - age) / 0.35) : 1
      ctx.save()
      ctx.translate(f.x, f.y)
      ctx.scale(pop, pop)
      ctx.globalAlpha = alpha
      ctx.font = `bold ${f.size}px "Trebuchet MS", "Segoe UI", sans-serif`
      ctx.lineJoin = 'round'
      ctx.lineWidth = 3.2
      ctx.strokeStyle = '#080c20'
      ctx.strokeText(f.text, 0, 0)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, 0, 0)
      ctx.restore()
    }
    ctx.restore()
  }
}

/** Calcula la intensidad de destello blanco de impacto en el jefe (0..1). */
export function bossWhiteFlash(flash: number): number {
  if (flash <= 0.35) return 0
  return Math.min(0.92, (flash - 0.35) * 1.45)
}
